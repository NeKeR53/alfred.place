/**
 * Rapports d’échec des exécutions Prefect : lecture en base, analyse des logs par l’IA, compteur du menu.
 * Partagé par les fonctions et les pages. L’analyse des logs, qui lit Prefect, est dans `analyse.ts` : seules les
 * fonctions l’importent (une page ne lit pas un service, elle s’abonne à ses états).
 */
import { badge, db } from "@alfred/sdk";

export type Ton = "neutral" | "warning" | "success" | "danger";

export interface Rapport {
  execution: string;
  instance: string;
  deploiement_id: string | null;
  deploiement: string | null;
  flux: string | null;
  nom: string | null;
  etat: string | null;
  message: string | null;
  fini_le: string | null;
  statut: "en_cours" | "prete" | "erreur";
  titre: string | null;
  cause: string | null;
  resume: string | null;
  categorie: string | null;
  certitude: string | null;
  pistes: string[];
  lignes: string[];
  erreur: string | null;
  lu: boolean;
  cree_le: string;
  analyse_le: string | null;
}

type Ligne = Omit<Rapport, "pistes" | "lignes" | "lu"> & { pistes: string; lignes: string; lu: number };

export const CATEGORIES: Record<string, string> = {
  code: "Code",
  donnees: "Données",
  dependances: "Dépendances",
  configuration: "Configuration",
  infrastructure: "Infrastructure",
  reseau: "Réseau",
  droits: "Droits d’accès",
  delai: "Délai dépassé",
  autre: "Autre",
};

export const CERTITUDES: Record<string, { label: string; tone: Ton }> = {
  elevee: { label: "Cause certaine", tone: "success" },
  moyenne: { label: "Cause probable", tone: "warning" },
  faible: { label: "Cause supposée", tone: "neutral" },
};

const COLONNES =
  "execution, instance, deploiement_id, deploiement, flux, nom, etat, message, fini_le, statut, titre, cause, resume, categorie, certitude, pistes, lignes, erreur, lu, cree_le, analyse_le";

function lireJson(texte: string | null): string[] {
  try {
    const valeur = JSON.parse(texte ?? "[]");
    return Array.isArray(valeur) ? valeur.map(String) : [];
  } catch {
    return [];
  }
}

/** SQLite écrit « AAAA-MM-JJ HH:MM:SS » en temps universel : rendu en ISO pour que les dates s’affichent à l’heure locale. */
const iso = (date: string | null) => (date && !date.includes("T") ? `${date.replace(" ", "T")}Z` : date);

const enRapport = (ligne: Ligne): Rapport => ({
  ...ligne,
  cree_le: iso(ligne.cree_le) ?? ligne.cree_le,
  analyse_le: iso(ligne.analyse_le),
  pistes: lireJson(ligne.pistes),
  lignes: lireJson(ligne.lignes),
  lu: Boolean(ligne.lu),
});

/** Rapports d’un compte (tous si le compte est vide), les plus récents d’abord. */
export async function lireRapports(instance = ""): Promise<Rapport[]> {
  const lignes = await db.query<Ligne>(
    `SELECT ${COLONNES} FROM prefect_analyses WHERE ?1 = '' OR instance = ?1 OR instance = '' ORDER BY cree_le DESC LIMIT 500`,
    [instance],
  );
  return lignes.map(enRapport);
}

export async function lireRapport(execution: string): Promise<Rapport | null> {
  const [ligne] = await db.query<Ligne>(`SELECT ${COLONNES} FROM prefect_analyses WHERE execution = ?`, [execution]);
  return ligne ? enRapport(ligne) : null;
}

/** Rapports indexés par exécution, pour les cartes des déploiements. */
export async function rapportsParExecution(instance = ""): Promise<Map<string, Rapport>> {
  return new Map((await lireRapports(instance)).map((r) => [r.execution, r]));
}

/** Pastille de l’onglet Échecs : rapports prêts que l’utilisateur n’a pas encore ouverts. */
export async function recompterNonLus(): Promise<number> {
  const [{ total }] = await db.query<{ total: number }>(
    "SELECT COUNT(*) AS total FROM prefect_analyses WHERE lu = 0 AND statut = 'prete'",
  );
  await badge.set(total, { page: "echecs" });
  return total;
}

export async function marquerLu(execution: string) {
  await db.execute("UPDATE prefect_analyses SET lu = 1 WHERE execution = ? AND lu = 0", [execution]);
  await recompterNonLus();
}

export async function toutMarquerLu() {
  await db.execute("UPDATE prefect_analyses SET lu = 1 WHERE lu = 0");
  await recompterNonLus();
}

export async function supprimerRapport(execution: string) {
  await db.execute("DELETE FROM prefect_analyses WHERE execution = ?", [execution]);
  await recompterNonLus();
}

export async function supprimerRapportsLus() {
  await db.execute("DELETE FROM prefect_analyses WHERE lu = 1");
  await recompterNonLus();
}
