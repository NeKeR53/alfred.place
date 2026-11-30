import { functions, notifyActionError, useAsync } from "@alfred/sdk";
import { useState } from "react";

/**
 * Jugements locaux (lecture, classement) des messages affichés : la page lit ceux qui sont gardés en base (`lire`, base
 * du module seulement), tout de suite et sans rien lancer. Juger ce qui manque est un geste (`juger`), par petits lots
 * pour ne pas engorger le modèle de décision ; la relève planifiée juge les derniers messages arrivés.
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
