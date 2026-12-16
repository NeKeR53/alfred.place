import { db } from "@alfred/sdk";
import { nomDe } from "../lib/agenda-exemple";
import { MOI, type Participant } from "../lib/types";

const liste = (texte: string | undefined) =>
  (texte ?? "")
    .split(/[,;\s]+/)
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);

/** Crée une réunion organisée par l’utilisateur et invite les participants (obligatoires, facultatifs). */
export default async function (input: {
  titre: string;
  description?: string;
  debut: string;
  fin: string;
  lieu?: string;
  obligatoires?: string;
  facultatifs?: string;
}) {
  const titre = (input.titre ?? "").trim();
  if (!titre) throw new Error("Donnez un titre à la réunion.");
  if (!(new Date(input.fin).getTime() > new Date(input.debut).getTime())) throw new Error("La fin doit suivre le début.");
  const obligatoires = liste(input.obligatoires);
  const participants: Participant[] = [
    { nom: "Vous", email: MOI, role: "obligatoire", reponse: "accepted" },
    ...obligatoires.map((email) => ({ nom: nomDe(email), email, role: "obligatoire" as const, reponse: "needsAction" as const })),
    ...liste(input.facultatifs)
      .filter((e) => !obligatoires.includes(e))
      .map((email) => ({ nom: nomDe(email), email, role: "facultatif" as const, reponse: "needsAction" as const })),
  ];
  const id = `reu-${Date.now().toString(36)}`;
  await db.execute(
    `INSERT INTO messagerie_evenements (id, titre, debut, fin, lieu, visio, description, organisateur, participants)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [id, titre, input.debut, input.fin, input.lieu ?? "", `https://visio.exemple.fr/${id}`, input.description ?? "", MOI, JSON.stringify(participants)],
  );
  return { id };
}
