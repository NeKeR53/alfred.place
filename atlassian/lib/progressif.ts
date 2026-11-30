import { functions, notifyActionError, useAsync } from "@alfred/sdk";
import { useState } from "react";
import { empreintePr, type PrAJuger, type RisquePr, risquesConnus } from "./jugements";

/**
 * Jugements locaux (risque, règles) d’éléments affichés : la page lit ceux qui sont gardés en base (`lire`, base du
 * module seulement), tout de suite et sans rien lancer. Juger ce qui manque est un geste (`juger`), par petits lots
 * pour ne pas engorger le modèle de décision ; la relève planifiée en juge aussi une partie.
 */
export function useJugementsGardes<Resultat, Element>(options: {
  /** Ce qui identifie les éléments affichés et leur version : la lecture repart quand elle change. */
  signature: string;
  lire: () => Promise<{ resultats: Map<string, Resultat>; aJuger: Element[] }>;
  /** Fonction qui juge (et garde) un lot. */
  fonction: string;
  entree: (lot: Element[]) => Record<string, unknown>;
  taille?: number;
}) {
  const [version, setVersion] = useState(0);
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<Error | null>(null);
  // biome-ignore lint/correctness/useExhaustiveDependencies: la signature résume les éléments et leur version.
  const gardes = useAsync(options.lire, [options.signature, version]);
  const aJuger = gardes.data?.aJuger ?? [];
  const juger = async () => {
    const taille = options.taille ?? 5;
    setEnCours(true);
    setErreur(null);
    try {
      for (let debut = 0; debut < aJuger.length; debut += taille) {
        await functions.call(options.fonction, options.entree(aJuger.slice(debut, debut + taille)));
        setVersion((n) => n + 1);
      }
    } catch (e) {
      setErreur(e as Error);
      notifyActionError({ label: "Juger" }, e);
    } finally {
      setEnCours(false);
      setVersion((n) => n + 1);
    }
  };
  return {
    resultats: gardes.data?.resultats ?? new Map<string, Resultat>(),
    aJuger: aJuger.length,
    juger,
    enCours,
    erreur: erreur ?? gardes.error ?? null,
  };
}

/** Risque des pull requests affichées : ceux qui sont gardés, et « Évaluer le risque » pour les autres. */
export function useRisquesPr(
  instance: string,
  prs: ReadonlyArray<{ id: number | string; projet: string; depot: string; titre: string; description?: string; source?: string; cible?: string; misAJour?: number | null }>,
) {
  const elements: PrAJuger[] = prs.map((pr) => ({
    cle: `${pr.projet}/${pr.depot}/${pr.id}`,
    titre: pr.titre,
    description: pr.description,
    source: pr.source,
    cible: pr.cible,
    misAJour: pr.misAJour,
  }));
  return useJugementsGardes<RisquePr, PrAJuger>({
    signature: JSON.stringify([instance, elements.map((e) => [e.cle, empreintePr(e)])]),
    lire: async () => {
      const resultats = await risquesConnus(instance, elements);
      return { resultats, aJuger: elements.filter((e) => !resultats.has(e.cle)) };
    },
    fonction: "evaluer-risque-pr",
    entree: (lot) => ({ instance, prs: lot }),
  });
}
