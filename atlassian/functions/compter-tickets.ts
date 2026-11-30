import { client } from "@alfred/sdk";
import { aucunCompte } from "../lib/comptes-api";
import { erreurAtlassian } from "../lib/jira-api";
import { conditionsRecherche, type RechercheTickets } from "../lib/recherche-tickets";

/**
 * Nombre total de tickets d’une recherche (état « nombre-tickets ») : une demande sans aucun ticket rendu. Chaque
 * lecture de la liste (« lister-tickets ») le publie aussi : cette lecture ne sert qu’au premier abonnement.
 */
export default async function (entree: RechercheTickets & { instance?: string }) {
  if (await aucunCompte("jira")) return { total: 0 };
  const reponse = await client("jira", { instance: entree.instance }).get<{ total?: number }>("/rest/api/2/search", {
    jql: conditionsRecherche(entree).join(" AND "),
    maxResults: 0,
    fields: "key",
  });
  if (!reponse.ok) erreurAtlassian("Jira", reponse);
  return { total: reponse.body?.total ?? 0 };
}
