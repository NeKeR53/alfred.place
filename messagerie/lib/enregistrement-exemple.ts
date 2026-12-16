// La transcription de l’enregistrement d’exemple (migration 0002) : deux parties, trois voix dont une à nommer.
// Les vrais enregistrements viennent du cœur d’Alfred (`meetings`) ; un exemple n’a pas de son.
import { type MeetingDetail, type MeetingInfo, meetings } from "@alfred/sdk";

export const estExemple = (partie: string) => partie.startsWith("exemple-");

const PAROLES: Record<string, [debut: number, fin: number, locuteur: number, texte: string][]> = {
  "exemple-1": [
    [2_000, 21_000, 0, "Bonjour à tous. On a trente minutes pour revoir le budget du premier trimestre."],
    [21_500, 48_000, 0, "Je commence par les licences : on dépasse la prévision de douze pour cent, surtout à cause des nouveaux postes."],
    [49_000, 83_000, 1, "Oui, j’ai compté trop large en novembre. Je peux refaire le tableau d’ici jeudi, avec les postes réellement ouverts."],
    [84_000, 112_000, 2, "Est-ce qu’on peut aussi demander un devis à deux autres fournisseurs ? On n’a pas comparé depuis deux ans."],
  ],
  "exemple-2": [
    [1_000, 26_000, 0, "On reprend. Camille demande les deux devis pour vendredi, et Julien refait le tableau."],
    [27_000, 52_000, 1, "Ça me va. Pour la formation, je propose de garder l’enveloppe telle quelle."],
    [53_000, 74_000, 0, "D’accord. On valide le budget final lundi. Merci à tous."],
  ],
};
const NOMS = ["Camille Martin", "Julien Petit", "Locuteur 3"];
const DUREES: Record<string, number> = { "exemple-1": 114_000, "exemple-2": 76_000 };

function exemple(id: string, creeLe: string): MeetingDetail {
  const paroles = PAROLES[id] ?? [];
  const debut = new Date(new Date(creeLe).getTime() + (id === "exemple-2" ? 300_000 : 0)).toISOString();
  return {
    id,
    title: "Exemple : revue du budget",
    createdAt: debut,
    source: "record",
    status: "ready",
    error: null,
    notice: null,
    durationMs: DUREES[id] ?? 0,
    language: "fr",
    diarized: true,
    progress: null,
    participants: 3,
    people: [],
    segments: paroles.map(([startMs, endMs, speaker, text], idx) => ({ idx, startMs, endMs, text, speaker })),
    speakers: [0, 1, 2]
      .map((speaker) => ({
        speaker,
        name: NOMS[speaker],
        named: speaker < 2,
        voice: null,
        speechMs: paroles.filter((p) => p[2] === speaker).reduce((t, p) => t + p[1] - p[0], 0),
      }))
      .filter((s) => s.speechMs > 0),
    summary: null,
    transcript: "",
  };
}

/** Une partie lue : du cœur d’Alfred, ou de l’exemple. */
export const lirePartie = (id: string, creeLe: string): Promise<MeetingDetail> =>
  estExemple(id) ? Promise.resolve(exemple(id, creeLe)) : meetings.get(id);

/** Les informations courtes des parties d’exemple, à côté de `meetings.list()`. */
export const infoExemple = (id: string, creeLe: string): MeetingInfo => {
  const { segments, speakers, summary: _s, transcript: _t, ...reste } = exemple(id, creeLe);
  return { ...reste, segments: segments.length, speakers: speakers.length };
};
