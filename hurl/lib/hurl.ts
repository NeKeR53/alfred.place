// Les tests enregistrés et leurs exécutions : base du module, lancement de hurl et lecture de ses résultats.
import { cli, db } from "@alfred/sdk";

export interface Test {
  id: string;
  nom: string;
  /** Dossier accordé ; `null` : une requête écrite ici. */
  dossier: string | null;
  dossierNom: string;
  fichiers: string;
  texte: string | null;
  compte: string | null;
  entete: boolean;
  variables: Record<string, string>;
  derniere: { statut: Statut; debut: string; dureeMs: number | null } | null;
}

export type Statut = "en-cours" | "reussi" | "echec" | "erreur" | "interrompu";

export interface Requete {
  ligne: number;
  methode: string;
  url: string;
  code: number | null;
  dureeMs: number;
  ok: boolean;
  echecs: string[];
}

export interface Fichier {
  nom: string;
  ok: boolean;
  dureeMs: number;
  requetes: Requete[];
}

export interface Execution {
  id: string;
  compte: string | null;
  debut: string;
  dureeMs: number | null;
  statut: Statut;
  fichiers: Fichier[];
  erreur: string | null;
  sortie: string;
}

export const STATUTS: Record<Statut, { label: string; tone: "running" | "success" | "danger" | "warning" | "neutral" }> = {
  "en-cours": { label: "En cours", tone: "running" },
  reussi: { label: "Réussi", tone: "success" },
  echec: { label: "En échec", tone: "danger" },
  erreur: { label: "Erreur", tone: "warning" },
  interrompu: { label: "Interrompu", tone: "neutral" },
};

/** Délai d’un lancement, en secondes : le plus long que permet Alfred. */
const DELAI = 600;
const SORTIE_MAX = 100_000;
const GARDEES = 50;

/** Exécutions lancées par cette page. « En cours » dans la base sans y être : la page a été fermée avant la fin. */
const enRoute = new Set<string>();
const statutLu = (statut: string, id: string): Statut => (statut === "en-cours" && !enRoute.has(id) ? "interrompu" : (statut as Statut));

export async function listerTests(): Promise<Test[]> {
  const lignes = await db.query<Record<string, string | number | null>>(
    `SELECT t.*, e.id AS execution, e.statut, e.debut, e.duree_ms FROM hurl_tests t
     LEFT JOIN hurl_executions e ON e.id = (SELECT id FROM hurl_executions WHERE test_id = t.id ORDER BY debut DESC LIMIT 1)
     ORDER BY t.nom COLLATE NOCASE`,
  );
  return lignes.map((l) => ({
    id: String(l.id),
    nom: String(l.nom),
    dossier: l.dossier as string | null,
    dossierNom: String(l.dossier_nom),
    fichiers: String(l.fichiers),
    texte: l.texte as string | null,
    compte: l.compte as string | null,
    entete: l.entete === 1,
    variables: JSON.parse(String(l.variables)) as Record<string, string>,
    derniere: l.statut
      ? { statut: statutLu(String(l.statut), String(l.execution)), debut: String(l.debut), dureeMs: l.duree_ms as number | null }
      : null,
  }));
}

export async function listerExecutions(test: string): Promise<Execution[]> {
  const lignes = await db.query<Record<string, string | number | null>>(
    "SELECT * FROM hurl_executions WHERE test_id = ? ORDER BY debut DESC LIMIT ?",
    [test, GARDEES],
  );
  return lignes.map((l) => ({
    id: String(l.id),
    compte: l.compte as string | null,
    debut: String(l.debut),
    dureeMs: l.duree_ms as number | null,
    statut: statutLu(String(l.statut), String(l.id)),
    fichiers: JSON.parse(String(l.fichiers)) as Fichier[],
    erreur: l.erreur as string | null,
    sortie: String(l.sortie),
  }));
}

export type Saisie = Omit<Test, "id" | "derniere">;

export async function enregistrer(id: string | null, t: Saisie): Promise<string> {
  const cle = id ?? crypto.randomUUID();
  await db.execute(
    `INSERT INTO hurl_tests (id, nom, dossier, dossier_nom, fichiers, texte, compte, entete, variables) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT (id) DO UPDATE SET nom = excluded.nom, dossier = excluded.dossier, dossier_nom = excluded.dossier_nom,
       fichiers = excluded.fichiers, texte = excluded.texte, compte = excluded.compte, entete = excluded.entete, variables = excluded.variables`,
    [cle, t.nom, t.dossier, t.dossierNom, t.fichiers, t.texte, t.compte, t.entete, JSON.stringify(t.variables)],
  );
  return cle;
}

export const supprimer = (id: string) => db.execute("DELETE FROM hurl_tests WHERE id = ?", [id]);

/** `nom=valeur`, une par ligne ; une ligne sans `=` ou au nom invalide est une erreur dite. */
export function lireVariables(texte: string): Record<string, string> {
  const variables: Record<string, string> = {};
  for (const ligne of texte.split("\n").map((l) => l.trim()).filter(Boolean)) {
    const egal = ligne.indexOf("=");
    const nom = ligne.slice(0, egal).trim();
    if (egal < 1 || !/^[A-Za-z][\w-]*$/.test(nom)) throw new Error(`Variable illisible : « ${ligne} ». Écrivez nom=valeur, une par ligne.`);
    variables[nom] = ligne.slice(egal + 1).trim();
  }
  return variables;
}

export const ecrireVariables = (variables: Record<string, string>) =>
  Object.entries(variables)
    .map(([nom, valeur]) => `${nom}=${valeur}`)
    .join("\n");

const listeFichiers = (texte: string) => texte.split("\n").map((l) => l.trim()).filter(Boolean);

/** Arguments de hurl. Un motif (`*`, `?`, `[…]`) passe par `--glob` ; un nom qui commence par un tiret par `./`. */
export function arguments_(test: Test): string[] {
  const args = ["--test", "--json", "--no-color", "--error-format", "long"];
  for (const [nom, valeur] of Object.entries(test.variables)) args.push("--variable", `${nom}=${valeur}`);
  if (test.dossier === null) return args;
  const fichiers = listeFichiers(test.fichiers);
  for (const fichier of fichiers.length ? fichiers : ["**/*.hurl"]) {
    if (/[*?[]/.test(fichier)) args.push("--glob", fichier);
  }
  for (const fichier of fichiers) if (!/[*?[]/.test(fichier)) args.push(fichier.startsWith("-") ? `./${fichier}` : fichier);
  return args;
}

/** Erreurs écrites par hurl sur stderr : leur texte, leur fichier et leur ligne. */
function erreursDe(stderr: string): { texte: string; fichier: string; ligne: number }[] {
  const erreurs: { texte: string; fichier: string; ligne: number }[] = [];
  let bloc: string[] | null = null;
  const finir = () => {
    if (!bloc) return;
    const texte = bloc.join("\n").trimEnd();
    const lieu = texte.match(/--> (.+):(\d+):\d+/);
    erreurs.push({ texte, fichier: lieu?.[1] ?? "", ligne: Number(lieu?.[2] ?? 0) });
    bloc = null;
  };
  for (const ligne of stderr.split("\n")) {
    if (ligne.startsWith("error: ")) {
      finir();
      bloc = [ligne.slice(7)];
    } else if (bloc && (ligne === "" || /^(Success|Failure) /.test(ligne))) finir();
    else bloc?.push(ligne);
  }
  finir();
  return erreurs;
}

interface EntreeHurl {
  line: number;
  time: number;
  asserts: { success: boolean; message?: string }[];
  calls: { request: { method: string; url: string }; response: { status: number } }[];
}

/** Résultat par fichier, depuis le JSON de hurl (un objet par ligne) ; les erreurs d’exécution viennent de stderr. */
export function lireResultat(stdout: string, stderr: string): Fichier[] {
  const erreurs = erreursDe(stderr);
  return stdout
    .split("\n")
    .filter((ligne) => ligne.startsWith("{"))
    .map((ligne) => {
      const f = JSON.parse(ligne) as { filename: string; success: boolean; time: number; entries: EntreeHurl[] };
      return {
        nom: f.filename,
        ok: f.success,
        dureeMs: f.time,
        requetes: f.entries.map((e, rang) => {
          const suivante = f.entries[rang + 1]?.line ?? Number.POSITIVE_INFINITY;
          const appel = e.calls[e.calls.length - 1];
          const asserts = e.asserts.filter((a) => !a.success).map((a) => a.message ?? "Vérification en échec");
          // Sans vérification en échec, l’erreur (adresse, connexion, variable absente) n’est que sur stderr.
          const echecs = asserts.length
            ? asserts
            : erreurs.filter((x) => x.fichier === f.filename && x.ligne >= e.line && x.ligne < suivante).map((x) => x.texte);
          return {
            ligne: e.line,
            methode: appel?.request.method ?? "",
            url: appel?.request.url ?? "",
            code: appel?.response.status ?? null,
            dureeMs: e.time,
            ok: echecs.length === 0,
            echecs,
          };
        }),
      };
    })
    .sort((a, b) => Number(a.ok) - Number(b.ok) || a.nom.localeCompare(b.nom));
}

const messageDe = (e: unknown) => (e instanceof Error ? e.message : String(e));

/** Lance un test avec un compte (ou sans), et garde son résultat. Un test en échec est un résultat, pas une erreur. */
export async function lancer(test: Test, compte: string | null, demarre: () => void): Promise<void> {
  const id = crypto.randomUUID();
  const debut = new Date();
  enRoute.add(id);
  try {
    await db.execute("INSERT INTO hurl_executions (id, test_id, compte, debut, statut) VALUES (?, ?, ?, ?, 'en-cours')", [
      id,
      test.id,
      compte,
      debut.toISOString(),
    ]);
    demarre();
    let fichiers: Fichier[] = [];
    let statut: Statut = "erreur";
    let erreur: string | null = null;
    let code: number | null = null;
    let sortie = "";
    try {
      const rendu = await cli("hurl", arguments_(test), {
        timeout: DELAI,
        ...(compte ? { account: compte, ...(test.entete ? {} : { skipEnv: ["HURL_HEADER"] }) } : {}),
        ...(test.dossier === null ? { stdin: test.texte ?? "" } : { cwd: { folder: test.dossier } }),
      });
      code = rendu.code;
      sortie = rendu.stderr.length > SORTIE_MAX ? `${rendu.stderr.slice(0, SORTIE_MAX)}\n… (sortie coupée)` : rendu.stderr.trimEnd();
      fichiers = lireResultat(rendu.stdout, rendu.stderr);
      // 3 : erreur pendant l’exécution ; 4 : vérification en échec. 1 et 2 : options ou fichier illisibles.
      if (code === 0 && fichiers.some((f) => f.requetes.length)) statut = "reussi";
      else if (code === 0) erreur = "Aucune requête à lancer.";
      else if (fichiers.some((f) => !f.ok)) statut = "echec";
      if (!erreur && (statut === "erreur" || code === 1 || code === 2))
        erreur = erreursDe(rendu.stderr).map((e) => e.texte).join("\n\n") || rendu.stderr.trim() || `hurl s’est arrêté (code ${code ?? "inconnu"}).`;
    } catch (e) {
      statut = "erreur";
      erreur = messageDe(e);
    }
    await db.execute("UPDATE hurl_executions SET duree_ms = ?, statut = ?, code = ?, fichiers = ?, erreur = ?, sortie = ? WHERE id = ?", [
      Date.now() - debut.getTime(),
      statut,
      code,
      JSON.stringify(fichiers),
      erreur,
      sortie,
      id,
    ]);
    await db.execute(
      "DELETE FROM hurl_executions WHERE test_id = ?1 AND id NOT IN (SELECT id FROM hurl_executions WHERE test_id = ?1 ORDER BY debut DESC LIMIT ?2)",
      [test.id, GARDEES],
    );
  } finally {
    enRoute.delete(id);
  }
}
