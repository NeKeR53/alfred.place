import { useAlfredState } from "@alfred/sdk";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

export interface DossierOutlook {
  id: string;
  nom: string;
  parent?: string;
  profondeur: number;
  nonLus?: number;
  total?: number;
}

export interface CompteOutlook {
  id: string;
  label: string;
  default?: boolean;
}

export interface EtatComptes {
  comptes: CompteOutlook[];
  pret: boolean;
  profil: { nom: string; adresse: string } | null;
}

/** Comptes Outlook du poste, suivis en direct, et si l’application répond. */
export function useComptesOutlook() {
  const comptes = useAlfredState<EtatComptes>("comptes");
  const pret = comptes.data?.pret === true;
  const indisponible = (Boolean(comptes.error) && !comptes.data) || (comptes.data !== undefined && !pret);
  return { comptes, pret, indisponible };
}

/** Dossiers d’un compte (vide : le compte par défaut), suivis seulement quand Outlook répond. */
export function useDossiersOutlook(pret: boolean, compte = "") {
  const dossiers = useAlfredState<{ boite: string; dossiers: DossierOutlook[] }>(pret ? "dossiers" : null, {
    params: { compte },
  });
  // Calculés une fois par valeur de l’état : les listes qui en dépendent ne se redessinent pas pour rien.
  const { liste, noms, options } = useMemo(() => {
    const liste = dossiers.data?.dossiers ?? [];
    const noms: Record<string, string> = {};
    for (const dossier of liste) noms[dossier.id] = dossier.nom;
    const options = liste.map((dossier) => ({
      id: dossier.id,
      label: `${"— ".repeat(dossier.profondeur)}${dossier.nom}`,
    }));
    return { liste, noms, options };
  }, [dossiers.data]);
  return { dossiers, liste, noms, options, boite: dossiers.data?.boite ?? "" };
}

export interface PageMessages<Message> {
  messages: Message[];
  /** Page pleine : il y a sans doute une suite. */
  suivant: boolean;
}

/**
 * Une page de messages, suivie en direct (état « messages », liste d’entités « message ») : chaque message est rangé
 * une fois, et la fiche, le marquage lu ou un déplacement le mettent à jour partout. `actif` faux : rien n’est suivi.
 */
export function usePageMessages<Message>(
  actif: boolean,
  params: { compte: string; dossier?: string; recherche?: string; expediteur?: string; nonLus?: boolean; debut: number; limite: number },
) {
  const { limite } = params;
  return useAlfredState<Message[], PageMessages<Message>>(actif ? "messages" : null, {
    params,
    select: (liste) => ({ messages: liste, suivant: liste.length >= limite }),
  });
}

/**
 * Lit un état partagé pour un geste (un aperçu, une image d’un message) : la promesse se résout à l’arrivée de sa
 * valeur, gardée ou lue par Alfred. Les demandes passent une à une ; deux demandes identiques n’en font qu’une.
 * Aucune lecture n’est appelée par la page : elle s’abonne à l’état le temps d’avoir sa valeur.
 */
export function useLectureEtat<Valeur>(etat: string): (params: Record<string, unknown>) => Promise<Valeur> {
  type Demande = { cle: string; params: Record<string, unknown>; resoudre: (v: Valeur) => void; rejeter: (e: Error) => void };
  const file = useRef<Demande[]>([]);
  const [courante, setCourante] = useState<{ cle: string; params: Record<string, unknown> } | null>(null);
  const lu = useAlfredState<Valeur>(courante ? etat : null, { params: courante?.params });
  useEffect(() => {
    const tete = file.current[0];
    if (!courante || !tete || tete.cle !== courante.cle) return;
    if (lu.data === undefined && !lu.error) return;
    const servies = file.current.filter((d) => d.cle === tete.cle);
    file.current = file.current.filter((d) => d.cle !== tete.cle);
    for (const d of servies) {
      if (lu.data !== undefined) d.resoudre(lu.data);
      else d.rejeter(lu.error ?? new Error("Lecture impossible"));
    }
    const suivante = file.current[0];
    setCourante(suivante ? { cle: suivante.cle, params: suivante.params } : null);
  }, [courante, lu.data, lu.error]);
  return useCallback(
    (params: Record<string, unknown>) =>
      new Promise<Valeur>((resoudre, rejeter) => {
        const cle = JSON.stringify(params);
        file.current.push({ cle, params, resoudre, rejeter });
        if (file.current.length === 1) setCourante({ cle, params });
      }),
    [],
  );
}

/** Contenu d’une pièce jointe (état partagé « piece-jointe » : lu une fois, puis gardé), pour un geste. */
export function usePieceJointe(): (message: string, piece: string) => Promise<string | null> {
  const lire = useLectureEtat<{ piece?: { dataUrl?: string | null } | null }>("piece-jointe");
  return useCallback(async (message: string, piece: string) => (await lire({ message, piece }))?.piece?.dataUrl ?? null, [lire]);
}
