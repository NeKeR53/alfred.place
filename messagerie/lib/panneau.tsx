// Le panneau de droite des pages de la messagerie : toujours affiché, sur la moitié de la page, à côté du tableau
// (demande d’Alexandre, 2026-12-15). Rien à ouvrir ni à fermer, donc aucun bouton ; un clic change l’élément montré.
import { usePageContext, usePageState, views } from "@alfred/sdk";
import { useEffect, useRef, useState } from "react";

/** La moitié de la page, tenue à jour quand la fenêtre change ; le filet entre les deux se déplace à la souris. */
function useMoitie(): number {
  const [largeur, setLargeur] = useState(() => window.innerWidth);
  useEffect(() => {
    const mesurer = () => setLargeur(window.innerWidth);
    mesurer();
    window.addEventListener("resize", mesurer);
    return () => window.removeEventListener("resize", mesurer);
  }, []);
  return Math.max(360, Math.round(largeur / 2));
}

/**
 * L’élément choisi dans la liste. Il y en a toujours un quand la liste n’est pas vide : le premier à l’arrivée, et
 * quand l’élément choisi disparaît (archivé, supprimé).
 */
export function usePanneau(ids: readonly string[] | undefined, premier: string | undefined) {
  const [element, setElement] = usePageState<string | null>("actif", null);
  const moitie = useMoitie();
  // Un élément montré avant d’être dans la liste (un enregistrement qui vient d’être lancé).
  const attendu = useRef<string | null>(null);
  const present = element !== null && (ids?.includes(element) ?? true);
  useEffect(() => {
    if (!ids) return;
    if (present) attendu.current = null;
    else if (element === null || attendu.current !== element) {
      if ((premier ?? null) !== element) setElement(premier ?? null);
    }
  }, [ids, present, element, premier, setElement]);

  // Un onglet du haut laissé par une ancienne version se ferme seul.
  const onglet = usePageContext()?.view?.id;
  useEffect(() => {
    if (onglet) void views.close(onglet);
  }, [onglet]);

  return {
    courant: element,
    moitie,
    /** L’élément remplace le précédent. */
    montrer: (id: string) => {
      attendu.current = id;
      setElement(id);
    },
  };
}
