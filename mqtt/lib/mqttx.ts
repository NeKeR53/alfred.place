// Appels à MQTTX CLI (skill mqttx-cli) avec un compte de broker : Alfred pose l’adresse, l’identifiant et le mot de
// passe du compte dans un fichier d’options temporaire (`--load-options`), jamais dans la page ni dans les arguments.
import { cli, client } from "@alfred/sdk";

export interface Broker {
  id: string;
  label: string;
  default: boolean;
}

export type Qos = 0 | 1 | 2;

export const QOS_OPTIONS = [
  { id: "0", label: "0 · au plus une fois" },
  { id: "1", label: "1 · au moins une fois" },
  { id: "2", label: "2 · exactement une fois" },
];

/** Les comptes de broker (nom seulement : ni adresse ni secret). */
export async function brokers(): Promise<Broker[]> {
  return client("broker").instances();
}

/** Options du choix d’un broker, le compte de la page (ou celui par défaut) en premier. */
export function brokerOptions(list: Broker[]): { id: string; label: string }[] {
  return list.map((broker) => ({ id: broker.id, label: broker.label }));
}

export function defaultBroker(list: Broker[], chosen?: string): string | undefined {
  return list.find((broker) => broker.id === chosen)?.id ?? list.find((broker) => broker.default)?.id ?? list[0]?.id;
}

/**
 * L’erreur que dit MQTTX, sans son symbole : sa dernière ligne « Error » (« ✖ Error: Connection refused: Not
 * authorized »), sinon un avertissement du broker (« ⚠ »), sinon un échec (« ✖ Connection closed »).
 */
export function erreurDe(sortie: string): string | undefined {
  const lignes = sortie
    .split("\n")
    .map((texte) => texte.trim())
    .reverse();
  const ligne = [/error/i, /^⚠/, /^✖/].map((forme) => lignes.find((texte) => forme.test(texte))).find(Boolean);
  return ligne?.replace(/^[✖⚠]\s*/, "").replace(/^Error:\s*/i, "");
}

/**
 * Publie un message. MQTTX peut finir en erreur avec le code 0 : seul « Message published » prouve l’envoi (au QoS
 * choisi, le broker a accusé réception ; un abonné ne l’a pas forcément traité).
 */
export async function publier(options: { broker: string; topic: string; payload: string; qos: Qos; retain: boolean }) {
  const args = ["pub", "-t", options.topic, "-q", String(options.qos), "--stdin", "--reconnect-period", "0"];
  if (options.retain) args.push("--retain");
  const sortie = await cli("mqttx", args, { account: options.broker, stdin: options.payload, timeout: 30 });
  const texte = `${sortie.stdout}\n${sortie.stderr}`;
  if (!/Message published/i.test(texte)) {
    throw new Error(erreurDe(texte) ?? `MQTTX n’a pas confirmé l’envoi (code ${sortie.code ?? "?"}).`);
  }
}

export interface Recu {
  topic: string;
  payload: string;
  qos: number;
  retain: boolean;
}

/**
 * Lit la sortie `--output-mode clean` de `mqttx sub` : des objets JSON à la suite, chacun sur plusieurs lignes (ni
 * JSONL, ni tableau). Rend les messages complets et le `reste`, début d’un objet pas encore arrivé (au fil de l’eau,
 * il se complète au morceau suivant).
 */
export function extraire(sortie: string): { recus: Recu[]; reste: string } {
  const recus: Recu[] = [];
  let profondeur = 0;
  let debut = -1;
  let fin = 0;
  let chaine = false;
  let echappe = false;
  for (let i = 0; i < sortie.length; i++) {
    const c = sortie[i];
    if (chaine) {
      if (echappe) echappe = false;
      else if (c === "\\") echappe = true;
      else if (c === '"') chaine = false;
      continue;
    }
    if (c === '"') chaine = true;
    else if (c === "{") {
      if (profondeur === 0) debut = i;
      profondeur++;
    } else if (c === "}" && profondeur > 0) {
      profondeur--;
      if (profondeur === 0 && debut >= 0) {
        fin = i + 1;
        try {
          const objet = JSON.parse(sortie.slice(debut, i + 1)) as {
            topic?: string;
            payload?: unknown;
            packet?: { qos?: number; retain?: boolean };
          };
          if (typeof objet.topic === "string") {
            recus.push({
              topic: objet.topic,
              payload: typeof objet.payload === "string" ? objet.payload : JSON.stringify(objet.payload ?? ""),
              qos: objet.packet?.qos ?? 0,
              retain: Boolean(objet.packet?.retain),
            });
          }
        } catch {
          // Objet illisible : ignoré, les autres messages restent.
        }
        debut = -1;
      }
    }
  }
  return { recus, reste: profondeur > 0 && debut >= 0 ? sortie.slice(debut) : sortie.slice(fin).trimStart() };
}

/** Tous les messages complets d’une sortie entière ; un objet coupé par l’arrêt de l’écoute est ignoré. */
export function lireFlux(sortie: string): Recu[] {
  return extraire(sortie).recus;
}

/**
 * Écoute un topic (jokers + et # permis) au plus `secondes`. La sortie arrive au fil de l’eau dans le canal `canal`
 * (`useChannel("mqtt:<canal>")`), erreurs comprises (`stream: "stderr"`) ; fermer ce canal arrête l’écoute. Rend la
 * cause d’un arrêt que personne n’a demandé.
 */
export async function ecouter(options: { broker: string; topic: string; qos: Qos; secondes: number; canal: string }): Promise<string | undefined> {
  const args = ["sub", "-t", options.topic, "-q", String(options.qos), "--output-mode", "clean", "--reconnect-period", "0"];
  const sortie = await cli("mqttx", args, { account: options.broker, stopAfter: options.secondes, channel: options.canal });
  // Arrêt voulu (bouton, page fermée) ou durée écoulée.
  if (sortie.stopped) return undefined;
  return erreurDe(sortie.stderr) ?? (await causeArret(options.broker, sortie.code));
}

/**
 * En mode clean, MQTTX s’arrête sans un mot (connexion refusée, broker absent ou qui coupe : code 0 ; abonnement
 * refusé : code 1). Une connexion d’essai, elle, dit pourquoi le broker refuse.
 */
async function causeArret(broker: string, code: number | null): Promise<string> {
  const essai = await cli("mqttx", ["conn", "--reconnect-period", "0"], { account: broker, stopAfter: 3 });
  const texte = `${essai.stdout}\n${essai.stderr}`;
  const connecte = /✔\s*Connected/i.test(texte);
  if (!connecte) return erreurDe(texte) ?? "Le broker ne répond pas.";
  return code ? "Le broker a refusé l’abonnement à ce topic." : "Le broker a fermé la connexion.";
}
