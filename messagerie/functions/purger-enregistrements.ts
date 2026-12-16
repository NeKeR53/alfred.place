import { db, meetings } from "@alfred/sdk";

/**
 * Planifiée toutes les six heures : supprime les enregistrements plus vieux que la durée de conservation réglée
 * (30 jours par défaut ; 0 : les garder), avec leurs analyses. Un enregistrement en cours n’est jamais supprimé.
 */
export default async function () {
  const [reglage] = await db.query<{ valeur: string }>("SELECT valeur FROM messagerie_reglages WHERE cle = 'conservation_jours'");
  const jours = Number(reglage?.valeur ?? 30);
  if (!(jours > 0)) return { supprimes: 0 };
  const limite = new Date(Date.now() - jours * 86_400_000).toISOString();
  const vieux = await db.query<{ id: string }>("SELECT id FROM messagerie_enregistrements WHERE cree_le < ?", [limite]);
  const enCours = await meetings.recording();
  let supprimes = 0;
  for (const { id } of vieux) {
    const parties = await db.query<{ meeting_id: string }>("SELECT meeting_id FROM messagerie_parties WHERE enregistrement_id = ?", [id]);
    if (parties.some((p) => p.meeting_id === enCours)) continue;
    for (const p of parties) await meetings.remove(p.meeting_id).catch(() => undefined);
    await db.execute("DELETE FROM messagerie_enregistrements WHERE id = ?", [id]);
    supprimes += 1;
  }
  return { supprimes };
}
