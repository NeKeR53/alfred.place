import { db } from "@alfred/sdk";
import type { Mail, Priorite } from "../lib/types";

/** Un mail lu en entier, avec son corps HTML ; « mail » vaut null s’il n’existe plus. Ne le marque pas comme lu. */
export default async function (input: { id: string }): Promise<{ mail: Mail | null }> {
  const [l] = await db.query<Record<string, string | number | null>>(
    "SELECT id, dossier, de, a, cc, objet, apercu, html, date, lu, suivi, piece_jointe, priorite FROM messagerie_mails WHERE id = ?",
    [input.id],
  );
  if (!l) return { mail: null };
  return {
    mail: {
      id: String(l.id),
      dossier: String(l.dossier),
      de: String(l.de),
      a: String(l.a),
      cc: String(l.cc),
      objet: String(l.objet),
      apercu: String(l.apercu),
      html: String(l.html),
      date: String(l.date),
      lu: l.lu === 1,
      suivi: l.suivi === 1,
      pieceJointe: l.piece_jointe === 1,
      priorite: (l.priorite as Priorite | null) ?? null,
    },
  };
}
