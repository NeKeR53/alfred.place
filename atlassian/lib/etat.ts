import { states, useAlfredState } from "@alfred/sdk";
import { useCallback, useEffect, useRef, useState } from "react";
import { lireEtatAbonne } from "./lecteur";

/** Ce qu’une page reçoit d’un état partagé du module : la valeur, et de quoi la relire. */
export interface Lecture<T> {
  data: T | undefined;
  loading: boolean;
  /** Une lecture tourne (la première comprise) : la valeur affichée reste. */
  refreshing: boolean;
  error: Error | null;
  /** Relit la valeur auprès du service (après une écriture, ou sur « Actualiser »). */
  reload: () => void;
}

type Brut = {
  data?: unknown;
  loading?: boolean;
  refreshing?: boolean;
  error?: unknown;
  refresh?: (() => unknown) | null;
};

function enErreur(erreur: unknown): Error | null {
  if (!erreur) return null;
  if (erreur instanceof Error) return erreur;
  const message = (erreur as { message?: unknown })?.message;
  return new Error(typeof message === "string" ? message : String(erreur));
}

/** Les paramètres sans les champs vides, pour qu’une même lecture garde la même clé. */
function nettoyer(params: Record<string, unknown>): Record<string, unknown> {
  const propres: Record<string, unknown> = {};
  for (const [cle, valeur] of Object.entries(params)) {
    if (valeur === undefined || valeur === null || valeur === "") continue;
    propres[cle] = valeur;
  }
  return propres;
}

type Abonnement = (
  nom: string | null,
  options?: { params?: Record<string, unknown>; key?: string; instance?: string },
) => Brut;

/**
 * S’abonne à un état partagé du module « atlassian » : la page reçoit la valeur courante, puis chaque changement.
 * `params` à `null` : rien n’est lu (pas de compte, pas d’élément ouvert…). `instance` choisit le compte : il range
 * la valeur et ses objets dans la portée de ce compte (il n’est pas un paramètre de l’état).
 */
export function useEtat<T>(etat: string, params: Record<string, unknown> | null = {}): Lecture<T> {
  const actif = params !== null;
  const { instance, ...autres } = params ?? {};
  const compte = typeof instance === "string" && instance ? instance : undefined;
  const lu = (useAlfredState as unknown as Abonnement)(
    actif ? `atlassian/${etat}` : null,
    actif ? { params: nettoyer(autres), ...(compte ? { instance: compte } : {}) } : undefined,
  );
  return {
    data: actif ? (lu.data as T | undefined) : undefined,
    loading: actif ? Boolean(lu.loading) : false,
    refreshing: actif ? Boolean(lu.refreshing) : false,
    error: actif ? enErreur(lu.error) : null,
    reload: () => {
      if (actif && typeof lu.refresh === "function") void lu.refresh();
    },
  };
}

/**
 * Un objet seul d’une entité du module (« ticket » par sa clé) : le même objet que dans les listes, mis à jour
 * partout à la fois. Connu par une liste seulement, il est lu une fois en entier (`complet` dit si c’est fait).
 */
export function useEntite<T extends object>(
  entite: string,
  cle: string | null | undefined,
  instance: string | undefined,
  complet: (objet: T) => boolean,
): Lecture<T> {
  const lu = (useAlfredState as unknown as Abonnement)(cle ? `atlassian/${entite}` : null, {
    ...(cle ? { key: cle } : {}),
    ...(instance ? { instance } : {}),
  });
  const objet = cle ? (lu.data as T | undefined) : undefined;
  const incomplet = Boolean(objet) && !complet(objet as T);
  const relire = lu.refresh;
  useEffect(() => {
    if (incomplet && typeof relire === "function") void relire();
  }, [incomplet, cle, relire]);
  return {
    data: objet,
    loading: cle ? Boolean(lu.loading) : false,
    refreshing: cle ? Boolean(lu.refreshing) : false,
    error: cle ? enErreur(lu.error) : null,
    reload: () => {
      if (cle && typeof relire === "function") void relire();
    },
  };
}

/**
 * Lit une fois un état partagé du module, pour un geste (un formulaire qui s’ouvre, un contexte pour l’IA) : la
 * valeur déjà connue sert telle quelle ; sinon la page s’abonne à l’état le temps d’avoir sa valeur (Alfred la lit,
 * une fois pour toutes les pages). La fenêtre qui lit ainsi monte `<LecteursEtats />` (lib/lecteur.tsx).
 */
export async function lireEtat<T>(etat: string, params: Record<string, unknown>): Promise<T> {
  const { instance, ...autres } = params;
  const compte = typeof instance === "string" && instance ? instance : undefined;
  const lecture = await states.get<T>(`atlassian/${etat}`, { params: nettoyer(autres), ...(compte ? { instance: compte } : {}) });
  if (!lecture.empty && lecture.value !== null) return lecture.value as T;
  return lireEtatAbonne<T>(`atlassian/${etat}`, { ...nettoyer(autres), ...(compte ? { instance: compte } : {}) });
}

/**
 * Source d’un champ de recherche (`loadItems` d’un `ComboBox`) tirée d’un état partagé : le texte tapé devient le
 * paramètre `champ` de l’état. La demande du champ se résout à l’arrivée de la valeur pour ce texte (gardée, ou lue
 * par Alfred) : une même recherche n’est lue qu’une fois pour toutes les pages, et rien ne part sans texte.
 */
export function useRechercheEtat<T, Item>(
  etat: string,
  base: Record<string, unknown> | null,
  champ: string,
  versItems: (valeur: T) => Item[],
): (texte: string, signal?: AbortSignal) => Promise<Item[]> {
  const [texte, setTexte] = useState<string | null>(null);
  const lu = useEtat<T>(etat, base && texte !== null ? { ...base, [champ]: texte } : null);
  const attente = useRef<{ texte: string; resoudre: (items: Item[]) => void; rejeter: (erreur: Error) => void } | null>(null);
  const conversion = useRef(versItems);
  conversion.current = versItems;
  useEffect(() => {
    const demande = attente.current;
    if (!demande || demande.texte !== texte) return;
    if (lu.data !== undefined) {
      attente.current = null;
      demande.resoudre(conversion.current(lu.data));
    } else if (lu.error) {
      attente.current = null;
      demande.rejeter(lu.error);
    }
  }, [texte, lu.data, lu.error]);
  return useCallback((demandee: string, signal?: AbortSignal) => {
    attente.current?.rejeter(new DOMException("Recherche remplacée", "AbortError"));
    return new Promise<Item[]>((resoudre, rejeter) => {
      attente.current = { texte: demandee, resoudre, rejeter };
      signal?.addEventListener("abort", () => {
        if (attente.current?.texte === demandee) attente.current = null;
        rejeter(new DOMException("Recherche abandonnée", "AbortError"));
      });
      setTexte(demandee);
    });
  }, []);
}
