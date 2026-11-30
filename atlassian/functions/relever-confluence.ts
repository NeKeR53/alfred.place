import { db, functions, shell } from "@alfred/sdk";
import { comptes, releverComptes } from "../lib/releve";

/** Ajoute au compteur de Confluence les notifications qui viennent d’arriver, et prévient. */
export default async function ({ notifier = true }: { notifier?: boolean }) {
  const resultat = await releverComptes(await comptes("confluence"), "confluence", async (compte) => {
    const { nonLues } = await functions.call<{ nonLues: number | null }>("compter-notifications-confluence", {
      instance: compte.id,
    });
    const actuel = nonLues ?? 0;
    const marque = `releve.confluence.${compte.id}.nonLues`;
    const [avant] = await db.query<{ valeur: string }>("SELECT valeur FROM atlassian_reglages WHERE cle = ?", [marque]);
    await db.execute(
      "INSERT INTO atlassian_reglages (cle, valeur) VALUES (?, ?) ON CONFLICT(cle) DO UPDATE SET valeur = excluded.valeur",
      [marque, String(actuel)],
    );
    const ecart = avant ? Math.max(0, actuel - Number(avant.valeur)) : 0;
    if (ecart > 0 && notifier) {
      await shell.notify({
        title: ecart === 1 ? "Une nouvelle notification Confluence" : `${ecart} nouvelles notifications Confluence`,
        description: `${actuel} non lue${actuel > 1 ? "s" : ""} au total sur ${compte.label}.`,
        tone: "info",
      });
    }
    return { total: actuel, nouveaux: ecart };
  });
  return { nonLues: resultat.total, nouvelles: resultat.nouveaux, erreurs: resultat.erreurs };
}
