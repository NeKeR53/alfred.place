// Enregistrements de réunion. Le cœur d’Alfred enregistre en arrière-plan (micro et son de l’ordinateur), transcrit et
// sépare les voix (`meetings`). Le module regroupe ses réunions en un enregistrement par réunion : chaque reprise après
// un arrêt ajoute une partie, et tout se lit comme un seul enregistrement (durée, direct, personnes, analyses).
import { ai, db, type MeetingDetail, meetings } from "@alfred/sdk";
import type { StatusMap } from "socle-ui";

export interface Enregistrement {
  id: string;
  titre: string;
  evenementId: string | null;
  creeLe: string;
  finPrevue: string | null;
  parties: string[];
  analyses: number;
}

export interface Analyse {
  id: string;
  type: string;
  titre: string;
  contenu: string;
  creeLe: string;
}

export const ETATS: StatusMap = {
  recording: { label: "En cours", tone: "danger" },
  importing: { label: "Import", tone: "running" },
  transcribing: { label: "Transcription", tone: "running" },
  diarizing: { label: "Voix en cours de séparation", tone: "running" },
  ready: { label: "Prêt", tone: "success" },
  failed: { label: "Échec", tone: "danger" },
};

/** Un niveau RMS (0 à 1) en pourcentage lisible : la parole tourne autour de 0,05. */
export const volume = (rms: number | undefined) => Math.min(100, Math.round(Math.sqrt(rms ?? 0) * 140));

export const message = (erreur: unknown) => (erreur instanceof Error ? erreur.message : String(erreur));

/** Les enregistrements, du plus récent au plus ancien, avec l’identifiant de chacune de leurs parties. */
export async function listerEnregistrements(): Promise<Enregistrement[]> {
  const lignes = await db.query<{
    id: string;
    titre: string;
    evenement_id: string | null;
    cree_le: string;
    fin_prevue: string | null;
    parties: string | null;
    analyses: number;
  }>(
    `SELECT e.id, e.titre, e.evenement_id, e.cree_le, e.fin_prevue,
            (SELECT group_concat(meeting_id, ',') FROM (SELECT meeting_id FROM messagerie_parties p WHERE p.enregistrement_id = e.id ORDER BY ordre)) AS parties,
            (SELECT COUNT(*) FROM messagerie_analyses a WHERE a.enregistrement_id = e.id) AS analyses
       FROM messagerie_enregistrements e ORDER BY e.cree_le DESC LIMIT 500`,
  );
  return lignes.map((l) => ({
    id: l.id,
    titre: l.titre,
    evenementId: l.evenement_id,
    creeLe: l.cree_le,
    finPrevue: l.fin_prevue,
    parties: l.parties ? l.parties.split(",") : [],
    analyses: Number(l.analyses),
  }));
}

/**
 * Démarre un enregistrement : une nouvelle réunion, ou la reprise d’un enregistrement existant (`reprendre`), qui
 * ajoute une partie. Le cœur n’enregistre qu’une réunion à la fois.
 */
export async function demarrer(options: {
  titre: string;
  reprendre?: string;
  evenementId?: string | null;
  finPrevue?: string | null;
  participants?: number | null;
}): Promise<string> {
  const info = await meetings.start(options.titre, options.participants ?? undefined);
  let id = options.reprendre;
  if (!id) {
    id = `enr-${Date.now().toString(36)}`;
    await db.execute(
      "INSERT INTO messagerie_enregistrements (id, titre, evenement_id, cree_le, fin_prevue) VALUES (?, ?, ?, ?, ?)",
      [id, options.titre, options.evenementId ?? null, info.createdAt, options.finPrevue ?? null],
    );
  } else {
    // Une reprise rouvre le rappel de fin de réunion.
    await db.execute("UPDATE messagerie_enregistrements SET rappel_envoye = 0 WHERE id = ?", [id]);
  }
  await db.execute(
    "INSERT INTO messagerie_parties (meeting_id, enregistrement_id, ordre) VALUES (?, ?, (SELECT COALESCE(MAX(ordre), 0) + 1 FROM messagerie_parties WHERE enregistrement_id = ?))",
    [info.id, id, id],
  );
  return id;
}

/** Supprime un enregistrement : ses parties partent à la corbeille, ses analyses avec lui. */
export async function supprimer(enregistrement: Enregistrement): Promise<void> {
  for (const partie of enregistrement.parties) await meetings.remove(partie).catch(() => undefined);
  await db.execute("DELETE FROM messagerie_enregistrements WHERE id = ?", [enregistrement.id]);
}

export interface Paragraphe {
  cle: string;
  qui: string;
  /** Heure réelle du début de la prise de parole. */
  heure: string;
  texte: string;
  /** Où elle commence dans l’enregistrement entier, pour la réécoute. */
  depuisMs: number;
}

/** Le nom d’un locuteur dans une partie ; les noms donnés suivent la personne d’une partie à l’autre. */
function nomDe(partie: MeetingDetail, locuteur: number | null): string {
  if (locuteur === null) return "";
  return partie.speakers.find((s) => s.speaker === locuteur)?.name ?? `Locuteur ${locuteur + 1}`;
}

/**
 * Le direct de toutes les parties, à la suite : les passages consécutifs d’une même personne forment un paragraphe,
 * daté de l’heure où elle a commencé à parler. Les reprises ne se voient pas.
 */
export function paragraphes(parties: MeetingDetail[]): Paragraphe[] {
  const sortie: Paragraphe[] = [];
  let dernier: Paragraphe | null = null;
  let avant = 0;
  for (const partie of parties) {
    const depart = new Date(partie.createdAt).getTime();
    for (const passage of partie.segments) {
      const qui = nomDe(partie, passage.speaker);
      if (dernier && dernier.qui === qui) {
        dernier.texte = `${dernier.texte} ${passage.text.trim()}`;
        continue;
      }
      dernier = {
        cle: `${partie.id}-${passage.idx}`,
        qui,
        heure: new Date(depart + passage.startMs).toISOString(),
        texte: passage.text.trim(),
        depuisMs: avant + passage.startMs,
      };
      sortie.push(dernier);
    }
    avant += partie.durationMs;
  }
  return sortie;
}

/** Les personnes détectées sur toutes les parties : une par nom, avec son temps de parole. */
export function personnes(parties: MeetingDetail[]) {
  const parNom = new Map<string, { nom: string; nomme: boolean; paroleMs: number; partie: string; locuteur: number }>();
  for (const partie of parties) {
    for (const s of partie.speakers) {
      const deja = parNom.get(s.name);
      if (deja) deja.paroleMs += s.speechMs;
      else parNom.set(s.name, { nom: s.name, nomme: s.named, paroleMs: s.speechMs, partie: partie.id, locuteur: s.speaker });
    }
  }
  return [...parNom.values()].sort((a, b) => b.paroleMs - a.paroleMs);
}

/** La transcription de toutes les parties, une ligne par paragraphe : « [hh:mm] Personne : texte ». */
export function transcription(parties: MeetingDetail[]): string {
  return paragraphes(parties)
    .map((p) => {
      const d = new Date(p.heure);
      const heure = `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
      return `[${heure}] ${p.qui || "Inconnu"} : ${p.texte}`;
    })
    .join("\n");
}

export const TYPES_ANALYSE: { id: string; label: string; consigne: string }[] = [
  {
    id: "compte-rendu",
    label: "Compte rendu",
    consigne:
      "Rédige le compte rendu de la réunion : sujets traités, échanges importants, conclusions. Sections en titres Markdown, phrases courtes.",
  },
  {
    id: "taches",
    label: "Tâches à faire",
    consigne:
      "Liste les tâches décidées, en tableau Markdown : tâche, responsable, échéance. Une tâche sans responsable ni échéance dit « à préciser ».",
  },
  {
    id: "decisions",
    label: "Décisions et points ouverts",
    consigne: "Liste les décisions prises, puis les questions restées ouvertes, en deux listes Markdown.",
  },
  {
    id: "mail",
    label: "Mail de suivi",
    consigne:
      "Rédige le mail de suivi à envoyer aux participants : remerciement, résumé en trois points, décisions, prochaines étapes. Formule d’appel et signature « Vous ». Texte simple, sans titre Markdown.",
  },
  {
    id: "libre",
    label: "Question libre",
    consigne: "Réponds à la demande de l’utilisateur à partir de la transcription.",
  },
];

const PARTIE_MAX = 90_000;

/** Découpe une longue transcription en parties de 90 000 signes au plus, entre deux lignes. */
function decouper(texte: string): string[] {
  const morceaux: string[] = [];
  let courant = "";
  for (const ligne of texte.split("\n")) {
    if (courant && courant.length + ligne.length + 1 > PARTIE_MAX) {
      morceaux.push(courant);
      courant = "";
    }
    courant = courant ? `${courant}\n${ligne}` : ligne;
  }
  if (courant) morceaux.push(courant);
  return morceaux;
}

const SCHEMA = {
  type: "object",
  properties: { titre: { type: "string" }, contenu: { type: "string" } },
  required: ["titre", "contenu"],
  additionalProperties: false,
};

/**
 * Lance une analyse sur toute la transcription (toutes les parties) et la garde. Une très longue réunion est résumée
 * par morceaux, puis l’analyse porte sur ces résumés.
 */
export async function analyser(
  enregistrement: Enregistrement,
  parties: MeetingDetail[],
  type: string,
  demande: string,
): Promise<void> {
  const texte = transcription(parties);
  if (!texte.trim()) throw new Error("L’enregistrement n’a pas encore de transcription.");
  const modele = TYPES_ANALYSE.find((t) => t.id === type) ?? TYPES_ANALYSE[TYPES_ANALYSE.length - 1];
  const morceaux = decouper(texte);
  let matiere: unknown = texte;
  if (morceaux.length > 1) {
    const resumes: string[] = [];
    for (const [rang, morceau] of morceaux.entries()) {
      const r = await ai.oneShot<{ titre: string; contenu: string }>({
        instruction: `Résume fidèlement cette partie (${rang + 1} sur ${morceaux.length}) d’une longue réunion, en français, sans rien inventer : qui a dit quoi, décisions, tâches.`,
        context: morceau,
        schema: SCHEMA,
      });
      resumes.push(r.contenu);
    }
    matiere = { resumesDesParties: resumes };
  }
  const resultat = await ai.oneShot<{ titre: string; contenu: string }>({
    instruction: `${modele.consigne} Écris en français, en Markdown. N’invente rien : une information absente reste absente. « titre » : un titre court pour cette analyse.`,
    context: { reunion: enregistrement.titre, demande: demande || undefined, transcription: matiere },
    schema: SCHEMA,
  });
  await db.execute("INSERT INTO messagerie_analyses (enregistrement_id, type, titre, contenu) VALUES (?, ?, ?, ?)", [
    enregistrement.id,
    modele.id,
    resultat.titre || modele.label,
    resultat.contenu,
  ]);
}

export async function listerAnalyses(enregistrement: string): Promise<Analyse[]> {
  const lignes = await db.query<{ id: number; type: string; titre: string; contenu: string; cree_le: string }>(
    "SELECT id, type, titre, contenu, cree_le FROM messagerie_analyses WHERE enregistrement_id = ? ORDER BY id DESC",
    [enregistrement],
  );
  return lignes.map((l) => ({ id: String(l.id), type: l.type, titre: l.titre, contenu: l.contenu, creeLe: l.cree_le }));
}
