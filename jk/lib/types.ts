// Formes des états des modules GitLab (glab), Jenkins (jk) et Atlassian (atls).

export type StatutCi = "succes" | "echec" | "en-cours" | "en-attente" | "annule" | "ignore" | "manuel" | "inconnu";

export interface Commentaire {
  auteur: string;
  date: string | null;
  texte: string;
}

// Un projet suivi (table projets_suivis).
export interface ProjetSuivi {
  id: string;
  nom: string;
  gitlab: string | null;
  jira: string | null;
  confluence: string | null;
  bitbucket: string | null;
  jenkins: string | null;
}

// ----- GitLab -----
export interface ResumeGitlab {
  projet: string;
  url: string;
  mrOuvertes: number;
  ticketsOuverts: number;
  pipelinesEnCours: number;
  dernierPipeline: { id: number; statut: StatutCi; ref: string; majLe: string | null; url: string } | null;
}
export interface MrResume {
  iid: number;
  titre: string;
  auteur: string | null;
  source: string;
  cible: string;
  etat: string;
  brouillon: boolean;
  majLe: string | null;
  url: string;
}
export interface MrDetail extends MrResume {
  description: string | null;
  creeLe: string | null;
  pipeline: { id: number; statut: StatutCi } | null;
  commentaires: Commentaire[];
}
export interface TicketGitlab {
  iid: number;
  titre: string;
  etat: string;
  labels: string[];
  assigne: string | null;
  auteur: string | null;
  majLe: string | null;
  url: string;
}
export interface TicketGitlabDetail extends TicketGitlab {
  creeLe: string | null;
  description: string | null;
  commentaires: Commentaire[];
}
export interface PipelineResume {
  id: number;
  statut: StatutCi;
  ref: string;
  sha: string;
  source: string;
  creeLe: string | null;
  duree: number | null;
  url: string;
}
export interface PipelineDetail extends Omit<PipelineResume, "source"> {
  jobs: { id: number; nom: string; etape: string; statut: StatutCi; duree: number | null; url: string }[];
}
export interface JournalJob {
  job: number;
  nom: string;
  statut: StatutCi;
  texte: string;
  tronque: boolean;
}

// ----- Jenkins -----
export interface JobJenkins {
  nom: string;
  libelle: string;
  url: string;
  statut: StatutCi;
  dernierNumero: number | null;
  dernierLe: string | null;
  duree: number | null;
}
export interface ExecutionJenkins {
  numero: number;
  statut: StatutCi;
  debut: string | null;
  duree: number | null;
  url: string;
  cause: string | null;
}
export interface ExecutionJenkinsDetail extends ExecutionJenkins {
  job: string;
  parametres: { nom: string; valeur: string }[];
  etapes: { nom: string; statut: StatutCi; duree: number | null }[];
}
export interface JournalJenkins {
  job: string;
  numero: number;
  texte: string;
  tronque: boolean;
  enCours: boolean;
}

// ----- Atlassian -----
export interface TicketJira {
  cle: string;
  titre: string;
  statut: string;
  categorie: "a-faire" | "en-cours" | "termine";
  type: string;
  priorite: string | null;
  assigne: string | null;
  rapporteur: string | null;
  majLe: string | null;
  url: string;
  projet: string;
}
export interface TicketJiraDetail extends TicketJira {
  creeLe: string | null;
  description: string | null;
  commentaires: Commentaire[];
}
export interface PageConfluence {
  id: string;
  titre: string;
  espace: string;
  majLe: string | null;
  auteur: string | null;
  url: string;
  extrait?: string | null;
}
export interface PageConfluenceDetail extends PageConfluence {
  version: number;
  contenu: string;
}
export interface PullRequest {
  id: number;
  titre: string;
  auteur: string | null;
  source: string;
  cible: string;
  etat: string;
  majLe: string | null;
  url: string;
  relecteurs: { nom: string; approuve: boolean }[];
}
export interface PullRequestDetail extends PullRequest {
  description: string | null;
  creeLe: string | null;
  commentaires: Commentaire[];
}

// ----- Ce qu'on ouvre à droite -----
export type Cible =
  | { type: "projet"; id: string }
  | { type: "tickets-projet"; id: string }
  | { type: "revues-projet"; id: string }
  | { type: "ci-projet"; id: string }
  | { type: "docs-projet"; id: string }
  | { type: "ticket-gitlab"; projet: string; iid: number }
  | { type: "merge-request"; projet: string; iid: number }
  | { type: "pipeline-gitlab"; projet: string; id: number; job?: number }
  | { type: "execution-jenkins"; job: string; numero: number }
  | { type: "ticket-jira"; cle: string }
  | { type: "page-confluence"; id: string }
  | { type: "pull-request"; projet: string; depot: string; id: number }
  | { type: "liste"; titre?: string; elements: Cible[] };

export function cleDe(c: Cible): string {
  switch (c.type) {
    case "projet":
    case "tickets-projet":
    case "revues-projet":
    case "ci-projet":
    case "docs-projet":
      return `${c.type}:${c.id}`;
    case "ticket-gitlab":
    case "merge-request":
      return `${c.type}:${c.projet}:${c.iid}`;
    case "pipeline-gitlab":
      return `${c.type}:${c.projet}:${c.id}`;
    case "execution-jenkins":
      return `${c.type}:${c.job}:${c.numero}`;
    case "ticket-jira":
      return `${c.type}:${c.cle}`;
    case "page-confluence":
      return `${c.type}:${c.id}`;
    case "pull-request":
      return `${c.type}:${c.projet}/${c.depot}:${c.id}`;
    case "liste":
      return `liste:${c.elements.map(cleDe).join(",")}`;
  }
}

export function libelleCourt(c: Cible, projets?: ProjetSuivi[]): string {
  const nom = (id: string) => projets?.find((p) => p.id === id)?.nom ?? "Projet";
  switch (c.type) {
    case "projet":
      return nom(c.id);
    case "tickets-projet":
      return `Tickets · ${nom(c.id)}`;
    case "revues-projet":
      return `Revues · ${nom(c.id)}`;
    case "ci-projet":
      return `CI · ${nom(c.id)}`;
    case "docs-projet":
      return `Doc · ${nom(c.id)}`;
    case "ticket-gitlab":
      return `#${c.iid} ${dernier(c.projet)}`;
    case "merge-request":
      return `!${c.iid} ${dernier(c.projet)}`;
    case "pipeline-gitlab":
      return `Pipeline ${c.id}`;
    case "execution-jenkins":
      return `${dernier(c.job)} #${c.numero}`;
    case "ticket-jira":
      return c.cle;
    case "page-confluence":
      return `Page ${c.id}`;
    case "pull-request":
      return `PR ${c.id} ${c.depot}`;
    case "liste":
      return c.titre ?? `${c.elements.length} éléments`;
  }
}

function dernier(chemin: string): string {
  const morceaux = chemin.split("/");
  return morceaux[morceaux.length - 1] ?? chemin;
}

// La JQL et la CQL d'un projet suivi.
export const jqlDuProjet = (cle: string) =>
  `project = "${cle}" AND resolution = Unresolved ORDER BY updated DESC`;
export const cqlDuProjet = (espace: string) =>
  `space = "${espace}" AND type = page ORDER BY lastmodified DESC`;

export function decouperDepot(depot: string | null): { projet: string; depot: string } | null {
  if (!depot) return null;
  const [projet, nom] = depot.split("/");
  return projet && nom ? { projet, depot: nom } : null;
}
