import { db } from "@alfred/sdk";
import type { Dossier } from "../lib/types";

/** Les dossiers de la messagerie, avec le nombre de mails et de non-lus de chacun. « suivis » regroupe les mails suivis. */
export default async function (): Promise<Dossier[]> {
  const comptes = await db.query<{ dossier: string; total: number; non_lus: number }>(
    "SELECT dossier, COUNT(*) AS total, SUM(CASE WHEN lu = 0 THEN 1 ELSE 0 END) AS non_lus FROM messagerie_mails GROUP BY dossier",
  );
  const [suivis] = await db.query<{ total: number; non_lus: number }>(
    "SELECT COUNT(*) AS total, SUM(CASE WHEN lu = 0 THEN 1 ELSE 0 END) AS non_lus FROM messagerie_mails WHERE suivi = 1 AND dossier <> 'corbeille'",
  );
  const de = (id: string) => comptes.find((c) => c.dossier === id);
  const dossier = (id: string, nom: string, icone: string): Dossier => ({
    id,
    nom,
    icone,
    total: Number(de(id)?.total ?? 0),
    nonLus: Number(de(id)?.non_lus ?? 0),
  });
  return [
    dossier("reception", "Boîte de réception", "inbox"),
    { id: "suivis", nom: "Suivis", icone: "star", total: Number(suivis?.total ?? 0), nonLus: Number(suivis?.non_lus ?? 0) },
    dossier("envoyes", "Envoyés", "send"),
    dossier("archives", "Archives", "archive"),
    dossier("corbeille", "Corbeille", "trash-2"),
  ];
}
