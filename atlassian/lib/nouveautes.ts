import { badge } from "@alfred/sdk";
import { useEffect } from "react";

/**
 * Le compteur d’une section compte les nouveautés arrivées depuis la dernière visite.
 * Chaque onglet de la section le remet à zéro quand il s’affiche.
 */
export function useNouveautesVues(page: "jira" | "bitbucket" | "confluence" | "support") {
  useEffect(() => {
    const vider = () => {
      badge.clear({ page }).catch(() => undefined);
    };
    vider();
    const surVisibilite = () => {
      if (document.visibilityState === "visible") vider();
    };
    document.addEventListener("visibilitychange", surVisibilite);
    return () => document.removeEventListener("visibilitychange", surVisibilite);
  }, [page]);
}
