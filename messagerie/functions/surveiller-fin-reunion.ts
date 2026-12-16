import { db, meetings, shell } from "@alfred/sdk";

/** Durée après laquelle un enregistrement sans réunion prévue fait proposer l’arrêt. */
const SANS_FIN_MS = 2 * 60 * 60 * 1000;

/**
 * Planifiée chaque minute : si l’enregistrement en cours dépasse la fin de sa réunion (ou deux heures sans réunion
 * prévue), propose une fois de l’arrêter par une notification. Rien à faire sans enregistrement en cours.
 */
export default async function () {
  const enCours = await meetings.recording();
  if (!enCours) return { notifie: false };
  const [reglage] = await db.query<{ valeur: string }>("SELECT valeur FROM messagerie_reglages WHERE cle = 'rappel_fin'");
  if (reglage?.valeur === "0") return { notifie: false };
  const [e] = await db.query<{ id: string; titre: string; fin_prevue: string | null; cree_le: string; rappel_envoye: number }>(
    `SELECT e.id, e.titre, e.fin_prevue, e.cree_le, e.rappel_envoye
       FROM messagerie_enregistrements e JOIN messagerie_parties p ON p.enregistrement_id = e.id
      WHERE p.meeting_id = ?`,
    [enCours],
  );
  if (!e || e.rappel_envoye === 1) return { notifie: false };
  const limite = e.fin_prevue ? new Date(e.fin_prevue).getTime() : new Date(e.cree_le).getTime() + SANS_FIN_MS;
  if (Date.now() < limite) return { notifie: false };
  await db.execute("UPDATE messagerie_enregistrements SET rappel_envoye = 1 WHERE id = ?", [e.id]);
  await shell.notify({
    title: e.fin_prevue ? `La réunion « ${e.titre} » est finie` : `« ${e.titre} » s’enregistre depuis deux heures`,
    description: "L’enregistrement continue. Voulez-vous l’arrêter ?",
    tone: "info",
    persistent: true,
    actions: [
      { label: "Arrêter l’enregistrement", function: { id: "arreter-enregistrement" } },
      { label: "Voir l’enregistrement", navigate: "enregistrements" },
    ],
  });
  return { notifie: true };
}
