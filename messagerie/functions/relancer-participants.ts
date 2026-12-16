import { db } from "@alfred/sdk";
import { MOI, type Participant } from "../lib/types";

/**
 * Écrit aux invités qui n’ont pas répondu à une réunion que l’utilisateur organise, pour savoir s’ils viendront.
 * `message` : le texte du mail (un texte par défaut sinon). Données d’exemple : le mail est rangé dans « Envoyés ».
 */
export default async function (input: { id: string; message?: string }) {
  const [r] = await db.query<{ titre: string; debut: string; organisateur: string; participants: string }>(
    "SELECT titre, debut, organisateur, participants FROM messagerie_evenements WHERE id = ?",
    [input.id],
  );
  if (!r) throw new Error("Cette réunion n’existe plus.");
  if (r.organisateur !== MOI) throw new Error("Seul l’organisateur relance les invités.");
  const muets = (JSON.parse(r.participants) as Participant[]).filter((p) => p.email !== MOI && p.reponse === "needsAction");
  if (muets.length === 0) return { relances: 0 };
  const texte = (input.message ?? "").trim() || `Bonjour,\n\nPouvez-vous me dire si vous serez présent à « ${r.titre} » ?\n\nMerci.`;
  const maintenant = new Date().toISOString();
  await db.execute(
    `INSERT INTO messagerie_mails (id, dossier, de, a, objet, apercu, html, date, lu) VALUES (?, 'envoyes', ?, ?, ?, ?, ?, ?, 1)`,
    [
      `rel-${Date.now().toString(36)}`,
      `Vous <${MOI}>`,
      muets.map((p) => p.email).join(", "),
      `Serez-vous présent ? ${r.titre}`,
      texte.slice(0, 160),
      `<p>${texte.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/\n/g, "<br>")}</p>`,
      maintenant,
    ],
  );
  await db.execute("UPDATE messagerie_evenements SET relance_le = ? WHERE id = ?", [maintenant, input.id]);
  return { relances: muets.length };
}
