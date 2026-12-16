// L’enregistrement en cours, vu de toutes les pages : quelle réunion, depuis combien de temps.
// Chargement : lu une fois, puis relu à chaque changement annoncé par le cœur ; la durée arrive en direct.
import { db, meetings, useAsync, useMeetingsLive } from "@alfred/sdk";

export interface EnCours {
  /** L’enregistrement du module. */
  id: string;
  titre: string;
  evenementId: string | null;
  dureeMs: number;
}

export function useEnregistrementEnCours(): { enCours: EnCours | null; relire: () => void } {
  const lu = useAsync(async () => {
    const partie = await meetings.recording();
    if (!partie) return null;
    const [e] = await db.query<{ id: string; titre: string; evenement_id: string | null }>(
      "SELECT e.id, e.titre, e.evenement_id FROM messagerie_enregistrements e JOIN messagerie_parties p ON p.enregistrement_id = e.id WHERE p.meeting_id = ?",
      [partie],
    );
    return e ? { id: e.id, titre: e.titre, evenementId: e.evenement_id, partie } : null;
  }, []);
  const direct = useMeetingsLive((evenement) => {
    const p = evenement.name === "changed" ? evenement.payload : undefined;
    if (evenement.name === "changed" && p?.progress === undefined && !p?.speakers && !p?.models && !p?.voices) lu.reload();
  });
  if (!lu.data) return { enCours: null, relire: lu.reload };
  return {
    enCours: {
      id: lu.data.id,
      titre: lu.data.titre,
      evenementId: lu.data.evenementId,
      dureeMs: direct.levels[lu.data.partie]?.elapsedMs ?? 0,
    },
    relire: lu.reload,
  };
}
