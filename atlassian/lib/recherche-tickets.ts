import { echapperJql } from "./jira-api";

/** Recherche structurée de tickets : les filtres de l’état « tickets » (et de « nombre-tickets »), sans pagination. */
export interface RechercheTickets {
  texte?: string;
  projet?: string;
  statuts?: string[];
  assignes?: string[];
  priorites?: string[];
  types?: string[];
  etiquettes?: string[];
  vue?: "ouverts" | "mes" | "tous";
  tri?: "maj" | "priorite" | "echeance" | "creation";
}

/** Conditions JQL d’une recherche (sans tri) : la même pour la liste et pour son nombre total. */
export function conditionsRecherche(entree: RechercheTickets): string[] {
  const conditions: string[] = [];
  if (entree.projet) conditions.push(`project = ${echapperJql(entree.projet)}`);
  if (entree.texte?.trim()) conditions.push(`text ~ ${echapperJql(entree.texte.trim())}`);
  if (entree.statuts?.length) conditions.push(`status IN (${entree.statuts.map(echapperJql).join(", ")})`);
  if (entree.priorites?.length) conditions.push(`priority IN (${entree.priorites.map(echapperJql).join(", ")})`);
  if (entree.types?.length) conditions.push(`issuetype IN (${entree.types.map(echapperJql).join(", ")})`);
  if (entree.etiquettes?.length) conditions.push(`labels IN (${entree.etiquettes.map(echapperJql).join(", ")})`);
  if (entree.vue === "ouverts" || entree.vue === "mes") conditions.push("resolution = EMPTY");
  if (entree.vue === "mes") conditions.push("assignee = currentUser()");
  if (entree.assignes?.length) {
    const valeurs = entree.assignes.map((assigne) => (assigne.toLowerCase() === "moi" ? "currentUser()" : echapperJql(assigne)));
    conditions.push(`assignee IN (${valeurs.join(", ")})`);
  }
  if (conditions.length === 0) conditions.push("created >= 1970-01-01");

  return conditions;
}
