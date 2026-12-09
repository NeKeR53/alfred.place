// Code partagé par la liste et la fiche : libellés, formats, compte rendu par le modèle.
import { ai, type MeetingDetail, meetings } from "@alfred/sdk";
import type { StatusMap } from "socle-ui";

export const ETATS: StatusMap = {
  recording: { label: "Enregistrement", tone: "danger" },
  importing: { label: "Import", tone: "running" },
  transcribing: { label: "Transcription", tone: "running" },
  diarizing: { label: "Séparation des voix", tone: "running" },
  ready: { label: "Prête", tone: "success" },
  failed: { label: "Échec", tone: "danger" },
};

/** Durée en « h:mm:ss » ou « m:ss ». */
export function horloge(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = String(total % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${s}` : `${m}:${s}`;
}

/** Un niveau RMS (0 à 1) en pourcentage lisible : la parole tourne autour de 0,05. */
export const volume = (rms: number | undefined) => Math.min(100, Math.round(Math.sqrt(rms ?? 0) * 140));

export const message = (error: unknown) => (error instanceof Error ? error.message : String(error));

type Paragraphe = { cle: number; qui: string; debut: number; texte: string };

/** Passages consécutifs d’un même locuteur, réunis en un paragraphe. */
export function paragraphes(reunion: MeetingDetail): Paragraphe[] {
  const noms = new Map(reunion.speakers.map((locuteur) => [locuteur.speaker, locuteur.name]));
  const sortie: Paragraphe[] = [];
  let dernier: { locuteur: number | null; entree: Paragraphe } | null = null;
  for (const passage of reunion.segments) {
    if (dernier && dernier.locuteur === passage.speaker) {
      dernier.entree.texte = `${dernier.entree.texte} ${passage.text}`;
      continue;
    }
    const qui = passage.speaker === null ? "" : (noms.get(passage.speaker) ?? `Locuteur ${passage.speaker + 1}`);
    const entree = { cle: passage.idx, qui, debut: passage.startMs, texte: passage.text };
    sortie.push(entree);
    dernier = { locuteur: passage.speaker, entree };
  }
  return sortie;
}

/** Une partie de transcription envoyée en une fois : loin de la limite du contexte de `ai.oneShot`. */
export const PARTIE = 90_000;

export const SCHEMA_COMPTE_RENDU = {
  type: "object",
  additionalProperties: false,
  required: ["summary", "decisions", "actions"],
  properties: {
    summary: { type: "string", description: "Résumé de la réunion en un à trois paragraphes." },
    decisions: { type: "array", items: { type: "string" }, description: "Décisions prises, une par élément." },
    actions: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["owner", "task", "due"],
        properties: {
          owner: { type: "string", description: "Qui s’en charge ; chaîne vide si personne n’est nommé." },
          task: { type: "string", description: "Ce qu’il faut faire." },
          due: { type: "string", description: "Échéance telle qu’elle est dite ; chaîne vide sinon." },
        },
      },
    },
  },
};

const CONSIGNE =
  "Rédige le compte rendu de cette réunion, en français, à partir de sa transcription (chaque ligne : instant, locuteur, texte). Le résumé dit les sujets traités et les conclusions. Les décisions sont celles qui ont été prises, pas les idées évoquées. Les actions disent qui fait quoi et pour quand, seulement si c’est dit. N’invente rien : une information absente reste absente.";
const CONSIGNE_PARTIE =
  "Voici une partie de la transcription d’une longue réunion. Rédige le compte rendu de cette partie seulement, en français : résumé, décisions prises, actions (qui, quoi, échéance si elle est dite). N’invente rien.";
const CONSIGNE_FUSION =
  "Voici les comptes rendus des parties successives d’une même réunion. Fonds-les en un seul compte rendu, en français : un résumé d’ensemble, les décisions sans doublon, les actions sans doublon (la dernière version d’une action l’emporte). N’invente rien.";

/** Découpe un texte en parties de `taille` signes au plus, entre deux lignes. */
export function decouper(texte: string, taille = PARTIE): string[] {
  const parties: string[] = [];
  let courante = "";
  for (const ligne of texte.split("\n")) {
    if (courante && courante.length + ligne.length + 1 > taille) {
      parties.push(courante);
      courante = "";
    }
    courante = courante ? `${courante}\n${ligne}` : ligne;
  }
  if (courante) parties.push(courante);
  return parties;
}

type CompteRendu = NonNullable<MeetingDetail["summary"]>;

/** Rédige et enregistre le compte rendu ; une longue transcription est résumée par parties, puis fondue. */
export async function rediger(reunion: MeetingDetail): Promise<MeetingDetail> {
  if (!reunion.transcript.trim()) throw new Error("La réunion n’a pas encore de transcription.");
  const demander = (instruction: string, context: unknown) =>
    ai.oneShot<CompteRendu>({ instruction, context, schema: SCHEMA_COMPTE_RENDU });
  const parties = decouper(reunion.transcript);
  let compteRendu: CompteRendu;
  if (parties.length === 1) {
    compteRendu = await demander(CONSIGNE, { titre: reunion.title, transcription: reunion.transcript });
  } else {
    const morceaux: CompteRendu[] = [];
    for (const [rang, partie] of parties.entries()) {
      morceaux.push(
        await demander(CONSIGNE_PARTIE, {
          titre: reunion.title,
          partie: `${rang + 1} sur ${parties.length}`,
          transcription: partie,
        }),
      );
    }
    compteRendu = await demander(CONSIGNE_FUSION, { titre: reunion.title, parties: morceaux });
  }
  return meetings.setSummary(reunion.id, compteRendu);
}
