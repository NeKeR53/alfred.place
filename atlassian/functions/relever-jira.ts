import { functions } from "@alfred/sdk";
import { comptes, nouveaux, prevenir, releverComptes } from "../lib/releve";

/** Ajoute au compteur de Jira les tickets qui viennent de vous être assignés, et prévient. */
export default async function ({ notifier = true }: { notifier?: boolean }) {
  const resultat = await releverComptes(await comptes("jira"), "jira", async (compte) => {
    const { tickets, total } = await functions.call<{ tickets: Array<{ cle: string; titre: string }>; total: number }>(
      "lister-tickets",
      { instance: compte.id, vue: "mes", tri: "maj", debut: 0, limite: 100 },
    );
    const recus = await nouveaux("jira-assignes", compte.id, tickets);
    if (notifier) {
      await prevenir(recus, {
        un: (t) => `Ticket ${t.cle} assigné à vous`,
        plusieurs: (n) => `${n} nouveaux tickets vous sont assignés`,
      });
    }
    return { total, nouveaux: recus.length };
  });
  return { assignes: resultat.total, nouveaux: resultat.nouveaux, erreurs: resultat.erreurs };
}
