// Jugements locaux gardés en base (risque d’une pull request, règles d’un ticket) : leur lecture, partagée par les
// fonctions qui jugent et par les pages qui les montrent. Une page lit seulement ce qui est gardé ; juger est un
// geste, ou la relève planifiée (relever-bitbucket).
import { db } from "@alfred/sdk";
import { correspond, lireTags, type Regle, type TicketRegle } from "./regles";

export interface PrAJuger {
  cle: string;
  titre: string;
  description?: string;
  source?: string;
  cible?: string;
  misAJour?: number | null;
}
export interface RisquePr {
  cle: string;
  niveau: string;
  confiance: number;
  aVerifier: boolean;
}

/** Ce qui fait rejuger une pull request : son titre ou sa date de mise à jour. */
export const empreintePr = (pr: Pick<PrAJuger, "titre" | "misAJour">) => `${pr.titre}|${pr.misAJour ?? ""}`;

/** Risques déjà jugés, encore valables, de ces pull requests. */
export async function risquesConnus(instance: string, prs: readonly PrAJuger[]): Promise<Map<string, RisquePr>> {
  const connus = new Map<string, RisquePr>();
  for (const pr of prs) {
    const [ligne] = await db.query<{ empreinte: string; niveau: string; confiance: number }>(
      "SELECT empreinte, niveau, confiance FROM atlassian_risque_pr WHERE instance = ? AND cle = ?",
      [instance, pr.cle],
    );
    if (ligne && ligne.empreinte === empreintePr(pr))
      connus.set(pr.cle, { cle: pr.cle, niveau: ligne.niveau, confiance: ligne.confiance, aVerifier: ligne.confiance < 0.8 });
  }
  return connus;
}

/** Ce qui fait reposer la question d’une règle : le ticket ou la règle ont changé. */
export const empreinteRegle = (regle: Pick<Regle, "maj_le">, ticket: Pick<TicketRegle, "misAJour">) => `${ticket.misAJour ?? ""}|${regle.maj_le}`;

/** Réponse déjà donnée, encore valable, à la question d’une règle sur un ticket. */
export async function decisionConnue(regle: Regle, instance: string, ticket: TicketRegle) {
  const [connue] = await db.query<{ empreinte: string; oui: number; confiance: number }>(
    "SELECT empreinte, oui, confiance FROM atlassian_regles_decisions WHERE regle = ? AND instance = ? AND cle = ?",
    [regle.id, instance, ticket.cle],
  );
  return connue && connue.empreinte === empreinteRegle(regle, ticket) ? { oui: connue.oui === 1, confiance: connue.confiance } : undefined;
}

export const lireReglesActives = (seule?: string) =>
  db.query<Regle>(
    seule ? "SELECT * FROM atlassian_regles WHERE id = ?" : "SELECT * FROM atlassian_regles WHERE active = 1 ORDER BY nom",
    seule ? [seule] : [],
  );

export interface ReglesTicket {
  cle: string;
  regles: Array<{ id: string; nom: string; action: string; aVerifier: boolean }>;
}

/**
 * Règles auxquelles chaque ticket correspond : les critères d’abord, puis la question de la règle s’il y en a une.
 * `trancher` répond à une question (rend `undefined` si la réponse n’est pas connue : le ticket reste « à juger »).
 */
export async function reglesDesTickets(
  regles: readonly Regle[],
  instance: string,
  moi: string | null,
  tickets: readonly TicketRegle[],
  trancher: (regle: Regle, instance: string, ticket: TicketRegle) => Promise<{ oui: boolean; confiance: number } | undefined>,
) {
  const resultats = new Map<string, ReglesTicket>();
  const aJuger: TicketRegle[] = [];
  for (const ticket of tickets) {
    const trouvees: ReglesTicket["regles"] = [];
    let incomplet = false;
    for (const regle of regles) {
      if (!correspond(ticket, lireTags(regle.criteres), moi)) continue;
      let aVerifier = false;
      if (regle.question.trim()) {
        const reponse = await trancher(regle, instance, ticket);
        if (!reponse) {
          incomplet = true;
          continue;
        }
        if (!reponse.oui) continue;
        aVerifier = reponse.confiance < 0.8;
      }
      trouvees.push({ id: regle.id, nom: regle.nom, action: regle.action, aVerifier });
    }
    if (incomplet) aJuger.push(ticket);
    else resultats.set(ticket.cle, { cle: ticket.cle, regles: trouvees });
  }
  return { resultats, aJuger };
}
