// Types partagés par les pages et les fonctions : le contrat des données de la messagerie.
// Une source branchée plus tard (un skill, un connecteur) rend ces mêmes formes : voir BRANCHER.md.
import type { StatusMap } from "socle-ui";

/** Adresse de l’utilisateur dans les données d’exemple. */
export const MOI = "moi@exemple.fr";

export type Priorite = "urgent" | "important" | "normal" | "faible";

/** Un mail vu dans une liste. */
export interface ResumeMail {
  id: string;
  dossier: string;
  de: string;
  a: string;
  cc: string;
  objet: string;
  apercu: string;
  date: string;
  lu: boolean;
  suivi: boolean;
  pieceJointe: boolean;
  priorite: Priorite | null;
}

/** Un mail lu en entier : le résumé et son corps HTML. */
export interface Mail extends ResumeMail {
  html: string;
}

export interface Dossier {
  id: string;
  nom: string;
  icone: string;
  nonLus: number;
  total: number;
}

export type Reponse = "accepted" | "declined" | "tentative" | "needsAction";

export interface Participant {
  nom: string;
  email: string;
  /** Présence demandée par l’organisateur. */
  role: "obligatoire" | "facultatif";
  reponse: Reponse;
}

export interface Evenement {
  id: string;
  titre: string;
  debut: string;
  fin: string;
  lieu: string;
  visio: string;
  description: string;
  organisateur: string;
  participants: Participant[];
  relanceLe: string | null;
}

export interface Agenda {
  moi: string;
  evenements: Evenement[];
}

export interface Contact {
  nom: string;
  email: string;
}

export interface Creneau {
  id: string;
  debut: string;
  fin: string;
  /** Participants facultatifs pris à ce moment-là. */
  facultatifsAbsents: string[];
}

export const PRIORITES: StatusMap = {
  urgent: { label: "Urgent", tone: "danger" },
  important: { label: "Important", tone: "warning" },
  normal: { label: "Normal", tone: "info" },
  faible: { label: "Faible", tone: "neutral" },
};

export const REPONSES: StatusMap = {
  accepted: { label: "Accepté", tone: "success" },
  declined: { label: "Refusé", tone: "danger" },
  tentative: { label: "Peut-être", tone: "warning" },
  needsAction: { label: "Sans réponse", tone: "pending" },
};

/** Le nom d’une adresse « Nom <adresse> », sinon l’adresse. */
export function nom(adresse: string): string {
  const trouve = /^\s*"?([^"<]+?)"?\s*</.exec(adresse);
  return trouve ? trouve[1].trim() : adresse.trim();
}

/** L’adresse seule d’un « Nom <adresse> ». */
export function adresse(texte: string): string {
  const trouve = /<([^>]+)>/.exec(texte);
  return (trouve ? trouve[1] : texte).trim().toLowerCase();
}

export const raccourcir = (texte: string, taille: number) =>
  texte.length > taille ? `${texte.slice(0, taille - 1).trimEnd()}…` : texte;

/** Ma réponse à une réunion, ou null si je l’organise. */
export function maReponse(e: Evenement, moi: string): Reponse | null {
  if (e.organisateur === moi) return null;
  return e.participants.find((p) => p.email === moi)?.reponse ?? "needsAction";
}

/** Les invités (hors moi) qui n’ont pas répondu. */
export const sansReponse = (e: Evenement, moi: string) =>
  e.participants.filter((p) => p.email !== moi && p.reponse === "needsAction");
