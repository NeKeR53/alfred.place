import { db } from "@alfred/sdk";
import { MOI } from "../lib/types";

/** Supprime une réunion que l’utilisateur organise ; les invités sont prévenus par le vrai service, une fois branché. */
export default async function (input: { id: string }) {
  const [ligne] = await db.query<{ organisateur: string }>("SELECT organisateur FROM messagerie_evenements WHERE id = ?", [input.id]);
  if (!ligne) throw new Error("Cette réunion n’existe plus.");
  if (ligne.organisateur !== MOI) throw new Error("Seul l’organisateur peut supprimer cette réunion.");
  await db.execute("UPDATE messagerie_evenements SET supprime = 1 WHERE id = ?", [input.id]);
  return { id: input.id };
}
