/**
 * Rapports d’échec des builds Jenkins : lecture en base, analyse du log par l’IA, compteur du menu.
 * Partagé par les fonctions et les pages. L’analyse d’un log, qui lit Jenkins, est dans `analyse.ts` : seules les
 * fonctions l’importent (une page ne lit pas un service, elle s’abonne à ses états).
 */
import { badge, db } from "@alfred/sdk";

export type Ton = "neutral" | "warning" | "success" | "danger";

export interface Rapport {
  id: string;
  instance: string;
  job: string;
  build: number;
  resultat: string | null;
  fini_le: string | null;
  url: string | null;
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
  tests: "Tests",
  dependances: "Dépendances",
  configuration: "Configuration",
  infrastructure: "Infrastructure",
  reseau: "Réseau",
  droits: "Droits d’accès",
  donnees: "Données",
  delai: "Délai dépassé",
  autre: "Autre",
};

export const CERTITUDES: Record<string, { label: string; tone: Ton }> = {
  elevee: { label: "Cause certaine", tone: "success" },
  moyenne: { label: "Cause probable", tone: "warning" },
  faible: { label: "Cause supposée", tone: "neutral" },
};

const COLONNES =
  "id, instance, job, build, resultat, fini_le, url, statut, titre, cause, resume, categorie, certitude, pistes, lignes, erreur, lu, cree_le, analyse_le";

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

export const cleRapport = (instance: string, job: string) => `${instance}\u0000${job}`;

export async function lireRapports(): Promise<Rapport[]> {
  const lignes = await db.query<Ligne>(`SELECT ${COLONNES} FROM jenkins_analyses ORDER BY cree_le DESC LIMIT 500`);
  return lignes.map(enRapport);
}

export async function lireRapport(id: string): Promise<Rapport | null> {
  const [ligne] = await db.query<Ligne>(`SELECT ${COLONNES} FROM jenkins_analyses WHERE id = ?`, [id]);
  return ligne ? enRapport(ligne) : null;
}

/** Dernier rapport de chaque job (instance et chemin), pour les cartes du tableau. */
export async function derniersRapports(): Promise<Map<string, Rapport>> {
  const rapports = await lireRapports();
  const parJob = new Map<string, Rapport>();
  for (const rapport of rapports) {
    const cle = cleRapport(rapport.instance, rapport.job);
    const actuel = parJob.get(cle);
    if (!actuel || rapport.build > actuel.build) parJob.set(cle, rapport);
  }
  return parJob;
}

/** Pastille de l’onglet Échecs : rapports prêts que l’utilisateur n’a pas encore ouverts. */
export async function recompterNonLus(): Promise<number> {
  const [{ total }] = await db.query<{ total: number }>(
    "SELECT COUNT(*) AS total FROM jenkins_analyses WHERE lu = 0 AND statut = 'prete'",
  );
  await badge.set(total, { page: "echecs" });
  return total;
}

export async function marquerLu(id: string) {
  await db.execute("UPDATE jenkins_analyses SET lu = 1 WHERE id = ? AND lu = 0", [id]);
  await recompterNonLus();
}

export async function toutMarquerLu() {
  await db.execute("UPDATE jenkins_analyses SET lu = 1 WHERE lu = 0");
  await recompterNonLus();
}

export async function supprimerRapport(id: string) {
  await db.execute("DELETE FROM jenkins_analyses WHERE id = ?", [id]);
  await recompterNonLus();
}

export async function supprimerRapportsLus() {
  await db.execute("DELETE FROM jenkins_analyses WHERE lu = 1");
  await recompterNonLus();
}
