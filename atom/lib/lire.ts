// Les données des connecteurs, pour le code partagé par les pages et les fonctions d’Atom : l’état partagé `etat`
// (« module/etat ») que la lecture `lecture` alimente.
// - Dans une fonction d’Atom (calcul d’un état d’Atom), la lecture du fournisseur est appelée : elle alimente son
//   état partagé, pour toutes les pages.
// - Dans une page, `lib/lecteur.tsx` remplace ce lecteur : la page s’abonne à l’état le temps d’avoir sa valeur, elle
//   ne lit jamais le service elle-même.
// En démonstration, la réponse fictive de la lecture (lib/source.ts).
import { functions } from "./source";

/** `frais` : une valeur lue après la demande. `extraire` : la valeur de l’état dans la sortie de la lecture (un état
 * de liste garde `items` ; la page reçoit déjà la liste). */
export type OptionsLecture = { frais?: boolean; extraire?: (sortie: unknown) => unknown };

export type Lire = <T = unknown>(etat: string, lecture: string, entree?: Record<string, unknown>, options?: OptionsLecture) => Promise<T>;

let lecteur: Lire = async <T,>(_etat: string, lecture: string, entree: Record<string, unknown> = {}, options: OptionsLecture = {}) => {
  const sortie = await functions.call<unknown>(lecture, entree);
  return (options.extraire ? options.extraire(sortie) : sortie) as T;
};

/** Remplace le lecteur (une page : l’abonnement à l’état). */
export function definirLecteur(nouveau: Lire) {
  lecteur = nouveau;
}

export const etats = {
  lire: (<T,>(etat: string, lecture: string, entree: Record<string, unknown> = {}, options: OptionsLecture = {}) =>
    lecteur<T>(etat, lecture, entree, options)) as Lire,
};
