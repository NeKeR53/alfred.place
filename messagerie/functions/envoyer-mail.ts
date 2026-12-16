import { db } from "@alfred/sdk";
import { MOI } from "../lib/types";

const echapper = (texte: string) =>
  texte.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/\n/g, "<br>");

/**
 * Envoie un mail. Données d’exemple : il est rangé dans « Envoyés », rien ne part. Branché sur un vrai service, la
 * fonction l’envoie (voir BRANCHER.md).
 */
export default async function (input: { a: string; cc?: string; objet: string; corps: string; reponseA?: string | null }) {
  const a = (input.a ?? "").trim();
  if (!a) throw new Error("Indiquez au moins un destinataire.");
  const id = `env-${Date.now().toString(36)}`;
  const corps = input.corps ?? "";
  await db.execute(
    `INSERT INTO messagerie_mails (id, dossier, de, a, cc, objet, apercu, html, date, lu)
     VALUES (?, 'envoyes', ?, ?, ?, ?, ?, ?, ?, 1)`,
    [id, `Vous <${MOI}>`, a, (input.cc ?? "").trim(), input.objet ?? "", corps.slice(0, 160), `<p>${echapper(corps)}</p>`, new Date().toISOString()],
  );
  return { id };
}
