// États partagés lus par Atom (tickets Jira, suivi du temps, assignables…) : la valeur du fournisseur, ou la
// démonstration (lib/demo.ts) en mode « données d’exemple », comme `functions` de lib/source.ts.
import { isExampleMode, useAlfredState, useAsync } from "@alfred/sdk";
import { useEffect } from "react";
import { reponseDemo } from "./demo";
import { etats } from "./lire";

export interface CibleEtat {
  /** État ou entité du fournisseur, « module/nom ». */
  nom: string;
  params?: Record<string, unknown>;
  key?: string;
  instance?: string;
  /** Fonction de lecture qui alimente l’état, et son entrée : elle répond en démonstration et quand l’état est vide. */
  demo: { fonction: string; entree: Record<string, unknown>; extraire?: (reponse: unknown) => unknown };
}

export interface EtatAtom<T> {
  data: T | undefined;
  loading: boolean;
  refreshing: boolean;
  error: Error | undefined;
  refresh: () => Promise<void>;
}

const options = (cible: CibleEtat) => ({
  ...(cible.params ? { params: cible.params } : {}),
  ...(cible.key ? { key: cible.key } : {}),
  ...(cible.instance ? { instance: cible.instance } : {}),
});

function enDemo(cible: CibleEtat): unknown {
  const reponse = reponseDemo(cible.demo.fonction, cible.demo.entree);
  return cible.demo.extraire ? cible.demo.extraire(reponse) : reponse;
}

/**
 * S’abonne à un état partagé d’un module dont Atom dépend : la page reçoit la valeur courante tout de suite, puis
 * chaque changement, sans lire le service elle-même. `cible` nul : rien n’est suivi. `complet` : un objet connu par
 * une liste seulement (sans sa fiche) est lu une fois en entier.
 */
export function useEtatAtom<T>(cible: CibleEtat | null, complet?: (valeur: T) => boolean): EtatAtom<T> {
  const demo = isExampleMode();
  const etat = useAlfredState<T>(cible && !demo ? cible.nom : null, cible ? options(cible) : undefined);
  const cleDemo = cible && demo ? JSON.stringify([cible.demo.fonction, cible.demo.entree]) : "";
  const exemple = useAsync(async () => (cleDemo && cible ? (enDemo(cible) as T) : undefined), [cleDemo]);
  const incomplet = !demo && etat.data !== undefined && complet !== undefined && !complet(etat.data);
  const { refresh } = etat;
  useEffect(() => {
    if (incomplet) void refresh();
  }, [incomplet, refresh]);
  if (demo)
    return {
      data: exemple.data,
      loading: Boolean(cible) && exemple.loading,
      refreshing: exemple.refreshing,
      error: exemple.error,
      refresh: async () => exemple.reload(),
    };
  return { data: etat.data, loading: etat.loading, refreshing: etat.refreshing, error: etat.error, refresh: etat.refresh };
}

/**
 * Lit une fois un état partagé, pour un calcul ou un geste : la valeur déjà connue sert telle quelle (navigation sans
 * attente) ; avec `relire` (F5, après une écriture), une valeur lue après la demande. La page s’abonne à l’état le
 * temps d’avoir sa valeur (`<LecteursEtats />`) : elle ne lit jamais le service elle-même.
 */
export async function lireEtatAtom<T>(cible: CibleEtat, relire = false): Promise<T> {
  const entree = { ...(cible.params ?? {}), ...(cible.instance ? { instance: cible.instance } : {}) };
  return etats.lire<T>(cible.nom, cible.demo.fonction, entree, { frais: relire, extraire: cible.demo.extraire });
}
