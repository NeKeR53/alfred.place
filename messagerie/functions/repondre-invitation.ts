import { db } from "@alfred/sdk";
import { MOI, type Participant } from "../lib/types";

/** Répond à une invitation : accepted, tentative ou declined. */
export default async function (input: { id: string; reponse: "accepted" | "tentative" | "declined" }) {
  if (!["accepted", "tentative", "declined"].includes(input.reponse)) throw new Error("Réponse inconnue.");
  const [ligne] = await db.query<{ participants: string }>("SELECT participants FROM messagerie_evenements WHERE id = ?", [input.id]);
  if (!ligne) throw new Error("Cette réunion n’existe plus.");
  const participants = JSON.parse(ligne.participants) as Participant[];
  const moi = participants.find((p) => p.email === MOI);
  if (moi) moi.reponse = input.reponse;
  else participants.push({ nom: "Vous", email: MOI, role: "obligatoire", reponse: input.reponse });
  await db.execute("UPDATE messagerie_evenements SET participants = ? WHERE id = ?", [JSON.stringify(participants), input.id]);
  return { id: input.id, reponse: input.reponse };
}
