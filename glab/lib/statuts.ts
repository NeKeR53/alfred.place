import type { StatutCi, TicketJira } from "./types";

type Ton = "neutral" | "pending" | "info" | "success" | "warning" | "danger" | "running";

export const STATUTS_CI: Record<StatutCi, { label: string; tone: Ton }> = {
  succes: { label: "Réussi", tone: "success" },
  echec: { label: "En échec", tone: "danger" },
  "en-cours": { label: "En cours", tone: "running" },
  "en-attente": { label: "En attente", tone: "pending" },
  annule: { label: "Annulé", tone: "neutral" },
  ignore: { label: "Ignoré", tone: "neutral" },
  manuel: { label: "Manuel", tone: "pending" },
  inconnu: { label: "Inconnu", tone: "neutral" },
};

export const statutCi = (s: StatutCi | string | null | undefined) =>
  STATUTS_CI[(s ?? "inconnu") as StatutCi] ?? STATUTS_CI.inconnu;

export const TONS_JIRA: Record<TicketJira["categorie"], Ton> = {
  "a-faire": "pending",
  "en-cours": "info",
  termine: "success",
};

export function tonEtat(etat: string): Ton {
  const e = etat.toLowerCase();
  if (e === "opened" || e === "open" || e === "ouvert") return "info";
  if (e === "merged" || e === "fusionnée" || e === "closed" || e === "fermé") return "success";
  if (e === "declined" || e === "refusée") return "danger";
  return "neutral";
}

export function libelleEtat(etat: string): string {
  const e = etat.toLowerCase();
  if (e === "opened" || e === "open") return "Ouvert";
  if (e === "merged") return "Fusionnée";
  if (e === "closed") return "Fermé";
  if (e === "declined") return "Refusée";
  if (e === "locked") return "Verrouillé";
  return etat;
}
