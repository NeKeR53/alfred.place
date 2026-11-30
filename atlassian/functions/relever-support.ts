import { functions } from "@alfred/sdk";
import { comptes, nouveaux, prevenir, releverComptes } from "../lib/releve";
import type { DemandeListe } from "../lib/support";

/** Ajoute au compteur du support les nouvelles demandes et les délais qui viennent d’être dépassés, et prévient. */
export default async function ({ notifier = true }: { notifier?: boolean }) {
  let ouvertes = 0;
  let enRetard = 0;
  const resultat = await releverComptes(await comptes("jira"), "support", async (compte) => {
    const { demandes } = await functions.call<{ demandes: DemandeListe[] }>("lister-demandes-ouvertes", {
      instance: compte.id,
      limite: 100,
    });
    ouvertes += demandes.length;
    const retard = demandes.filter((demande) => demande.sla?.depasse);
    enRetard += retard.length;

    const recues = await nouveaux("support", compte.id, demandes);
    const depassees = await nouveaux("support-retard", compte.id, retard);
    if (notifier) {
      const parCle = new Map(demandes.map((demande) => [demande.cle, demande]));
      await prevenir(recues, {
        un: (d) => `Nouvelle demande de support, ${d.cle}`,
        plusieurs: (n) => `${n} nouvelles demandes de support`,
        detail: (d) => `${parCle.get(d.cle)?.client ?? "Un client"} : ${d.titre}`,
      });
      await prevenir(depassees, {
        un: (d) => `Délai dépassé sur la demande ${d.cle}`,
        plusieurs: (n) => `${n} demandes ont dépassé leur délai`,
      });
    }
    // Une demande nouvelle et déjà en retard ne compte qu’une fois.
    const cles = new Set([...recues, ...depassees].map((demande) => demande.cle));
    return { total: demandes.length, nouveaux: cles.size };
  });
  return { ouvertes, enRetard, nouvelles: resultat.nouveaux, erreurs: resultat.erreurs };
}
