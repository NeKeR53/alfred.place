import { client, states } from "@alfred/sdk";
import { aucunCompte } from "../lib/comptes-api";
import { erreurAtlassian, urlTicket } from "../lib/jira-api";
import { conditionsRecherche, type RechercheTickets } from "../lib/recherche-tickets";

interface Entree extends RechercheTickets {
  instance?: string;
  debut?: number;
  limite?: number;
}

interface TicketJira {
  key: string;
  id: string;
  self?: string;
  fields?: {
    summary?: string;
    description?: string | null;
    status?: { name?: string; statusCategory?: { key?: string; name?: string } };
    assignee?: { displayName?: string; name?: string; accountId?: string };
    reporter?: { displayName?: string };
    priority?: { name?: string };
    issuetype?: { name?: string };
    project?: { key?: string; name?: string };
    duedate?: string | null;
    updated?: string;
    labels?: string[];
  };
}

const ORDRES: Record<string, string> = {
  maj: "updated DESC",
  priorite: "priority DESC, updated DESC",
  echeance: "duedate ASC, updated DESC",
  creation: "created DESC",
};

/** Liste les tickets d’un compte Jira, filtrés par une recherche structurée. */
export default async function (entree: Entree) {
  const debut = Math.max(0, entree.debut ?? 0);
  const limite = Math.min(100, Math.max(1, entree.limite ?? 50));
  if (await aucunCompte("jira")) return { tickets: [], total: 0, debut, limite };

  const conditions = conditionsRecherche(entree);
  const jql = `${conditions.join(" AND ")} ORDER BY ${ORDRES[entree.tri ?? "maj"] ?? ORDRES.maj}`;
  const reponse = await client("jira", { instance: entree.instance }).get<{
    issues?: TicketJira[];
    total?: number;
  }>("/rest/api/2/search", {
    jql,
    startAt: debut,
    maxResults: limite,
    fields: "summary,description,status,assignee,reporter,priority,issuetype,project,duedate,updated,labels",
  });
  if (!reponse.ok) erreurAtlassian("Jira", reponse);

  const tickets = (reponse.body?.issues ?? []).map((issue) => {
    const champs = issue.fields ?? {};
    const assigneId = champs.assignee?.name ?? champs.assignee?.accountId ?? null;
    return {
      cle: issue.key,
      id: issue.id,
      instance: entree.instance ?? null,
      titre: champs.summary ?? "(sans titre)",
      description: typeof champs.description === "string" ? champs.description.slice(0, 2000) : "",
      projet: champs.project?.key ?? "",
      projetNom: champs.project?.name ?? "",
      type: champs.issuetype?.name ?? "",
      statut: champs.status?.name ?? "",
      statutCategorie: champs.status?.statusCategory?.key ?? "new",
      assigne: champs.assignee?.displayName ?? "Non assigné",
      assigneId,
      rapporteur: champs.reporter?.displayName ?? "",
      priorite: champs.priority?.name ?? "",
      echeance: champs.duedate ?? null,
      etiquettes: champs.labels ?? [],
      misAJour: champs.updated ?? null,
      url: urlTicket(issue.self, issue.key),
    };
  });

  const total = reponse.body?.total ?? tickets.length;
  // Le nombre total suit la liste : l’état « nombre-tickets » a les mêmes filtres, sans la pagination.
  const { instance, debut: _debut, limite: _limite, ...filtres } = entree;
  await states.publish("nombre-tickets", { total }, { params: filtres, ...(instance ? { instance } : {}) }).catch(() => undefined);
  return { tickets, total, debut, limite };
}
