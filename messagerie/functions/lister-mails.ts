import { db } from "@alfred/sdk";
import type { Priorite, ResumeMail } from "../lib/types";

interface Ligne {
  id: string;
  dossier: string;
  de: string;
  a: string;
  cc: string;
  objet: string;
  apercu: string;
  date: string;
  lu: number;
  suivi: number;
  piece_jointe: number;
  priorite: string | null;
}

/** Les mails d’un dossier, du plus récent au plus ancien. « suivis » : les mails suivis, hors corbeille. */
export default async function (input: { dossier?: string; max?: number }): Promise<ResumeMail[]> {
  const dossier = input.dossier || "reception";
  const max = Math.min(Math.max(Math.trunc(input.max ?? 200), 1), 500);
  const filtre = dossier === "suivis" ? "suivi = 1 AND dossier <> 'corbeille'" : "dossier = ?";
  const lignes = await db.query<Ligne>(
    `SELECT id, dossier, de, a, cc, objet, apercu, date, lu, suivi, piece_jointe, priorite
       FROM messagerie_mails WHERE ${filtre} ORDER BY date DESC LIMIT ${max}`,
    dossier === "suivis" ? [] : [dossier],
  );
  return lignes.map((l) => ({
    id: l.id,
    dossier: l.dossier,
    de: l.de,
    a: l.a,
    cc: l.cc,
    objet: l.objet,
    apercu: l.apercu,
    date: l.date,
    lu: l.lu === 1,
    suivi: l.suivi === 1,
    pieceJointe: l.piece_jointe === 1,
    priorite: (l.priorite as Priorite | null) ?? null,
  }));
}
