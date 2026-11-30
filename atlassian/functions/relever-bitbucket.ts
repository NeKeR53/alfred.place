import { functions } from "@alfred/sdk";
import { comptes, nouveaux, prevenir, releverComptes } from "../lib/releve";

interface Pr {
  id: number;
  projet: string;
  depot: string;
  titre: string;
  auteur: string;
  description?: string;
  source?: string;
  cible?: string;
  misAJour?: number | null;
}

/** Pull requests jugées par relève, au plus : un jugement déjà gardé ne coûte rien, un nouveau prend une seconde. */
const RISQUES_PAR_RELEVE = 10;

/** Ajoute au compteur de Bitbucket les pull requests qui viennent d’arriver en relecture, et prévient. */
export default async function ({ notifier = true }: { notifier?: boolean }) {
  const { total, nouveaux: arrivees, erreurs } = await releverComptes(await comptes("bitbucket"), "bitbucket", async (compte) => {
    const { prs } = await functions.call<{ prs: Pr[] }>("lister-prs", {
      instance: compte.id,
      etat: "OPEN",
      role: "INCOMING",
      limite: 50,
    });
    const elements = prs.map((pr) => ({ cle: `${pr.projet}/${pr.depot}#${pr.id}`, titre: pr.titre, auteur: pr.auteur }));
    const recues = await nouveaux("bitbucket-a-relire", compte.id, elements);
    if (notifier) {
      const parCle = new Map(elements.map((element) => [element.cle, element]));
      await prevenir(recues, {
        un: () => "Une pull request attend votre relecture",
        plusieurs: (n) => `${n} pull requests attendent votre relecture`,
        detail: (e) => `${parCle.get(e.cle)?.auteur ?? "Quelqu’un"} : ${e.titre}`,
      });
    }
    // Risque des pull requests à relire, jugé sur l’ordinateur et gardé : « À traiter » le montre tout de suite.
    const aJuger = prs.slice(0, RISQUES_PAR_RELEVE).map((pr) => ({
      cle: `${pr.projet}/${pr.depot}/${pr.id}`,
      titre: pr.titre,
      description: pr.description,
      source: pr.source,
      cible: pr.cible,
      misAJour: pr.misAJour,
    }));
    for (let debut = 0; debut < aJuger.length; debut += 5) {
      await functions.call("evaluer-risque-pr", { instance: compte.id, prs: aJuger.slice(debut, debut + 5) }).catch(() => undefined);
    }
    return { total: prs.length, nouveaux: recues.length };
  });
  return { aRelire: total, nouvelles: arrivees, erreurs };
}
