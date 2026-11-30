/**
 * Lecture des états des jobs pour les fonctions (surveiller-echecs). Les pages ne l’importent pas :
 * elles s’abonnent à l’état « etats-jobs ».
 */
import { functions } from "@alfred/sdk";
import { type Carte, cleEtat, type EtatJob } from "./tableau";

/** États de toutes les cartes, lus compte par compte. */
export async function lireEtats(cartes: Carte[]): Promise<Map<string, EtatJob>> {
  const parCompte = new Map<string, string[]>();
  for (const carte of cartes) parCompte.set(carte.instance, [...(parCompte.get(carte.instance) ?? []), carte.job]);
  const etats = new Map<string, EtatJob>();
  await Promise.all(
    [...parCompte].map(async ([instance, jobs]) => {
      const { jobs: lus } = await functions.call<{ jobs: EtatJob[] }>("lire-etats-jobs", {
        ...(instance ? { instance } : {}),
        jobs: [...new Set(jobs)],
      });
      for (const etat of lus) etats.set(cleEtat(instance, etat.chemin), etat);
    }),
  );
  return etats;
}
