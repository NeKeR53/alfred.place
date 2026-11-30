import { ai, db } from "@alfred/sdk";

export interface PointEntree {
  id: string;
  nom: string;
  description: string;
  dossier: string;
  actif: boolean;
}

export interface MessageAClasser {
  id: string;
  objet?: string;
  expediteur?: string;
  expediteurAdresse?: string;
  extrait?: string;
}

/** `classe` : sûr ; `douteux` : à trancher par l’utilisateur ; `aucun` : hors de tous les points d’entrée. */
export type StatutClassement = "classe" | "douteux" | "aucun";

export interface Classement {
  id: string;
  point: string | null;
  nom: string | null;
  certitude: number;
  statut: StatutClassement;
}

/** Sous ce degré de certitude, le message reste à trier par l’utilisateur. */
export const SEUIL = 0.8;
const AUCUN = "Aucun de ces sujets";

export async function lirePoints(actifsSeulement = false): Promise<PointEntree[]> {
  const lignes = await db.query<{ id: string; nom: string; description: string; dossier: string; actif: number }>(
    `SELECT id, nom, description, dossier, actif FROM outlook_points_entree
     ${actifsSeulement ? "WHERE actif = 1" : ""} ORDER BY nom COLLATE NOCASE`,
  );
  return lignes.map((ligne) => ({ ...ligne, actif: ligne.actif === 1 }));
}

/** Empreinte de la liste active : un classement fait avec une autre liste est refait. */
export function signature(points: PointEntree[]): string {
  const texte = points.map((point) => `${point.id}|${point.nom}|${point.description}`).join("\n");
  let empreinte = 5381;
  for (let i = 0; i < texte.length; i += 1) empreinte = ((empreinte * 33) ^ texte.charCodeAt(i)) >>> 0;
  return `${points.length}-${empreinte.toString(36)}`;
}

function messageInstallation(erreur: unknown): Error {
  const texte = erreur instanceof Error ? erreur.message : String(erreur);
  if (/install/i.test(texte)) {
    return new Error(
      "Le tri par point d’entrée a besoin des décisions locales : installez-les dans Réglages, Général, rubrique « Décisions locales ».",
    );
  }
  return erreur instanceof Error ? erreur : new Error(texte);
}

/** Classe chaque message dans un point d’entrée actif, en une seule décision prise sur l’ordinateur. */
export async function classerMessages(messages: MessageAClasser[]): Promise<Classement[]> {
  const points = await lirePoints(true);
  if (points.length === 0 || messages.length === 0) return [];
  const empreinte = signature(points);
  const parNom = new Map(points.map((point) => [point.nom, point]));
  const parId = new Map(points.map((point) => [point.id, point]));

  const resultats: Classement[] = [];
  for (const message of messages) {
    const [connu] = await db.query<{ point_id: string | null; certitude: number; statut: StatutClassement }>(
      "SELECT point_id, certitude, statut FROM outlook_classements WHERE message_id = ? AND signature = ?",
      [message.id, empreinte],
    );
    if (connu) {
      resultats.push({
        id: message.id,
        point: connu.point_id,
        nom: connu.point_id ? (parId.get(connu.point_id)?.nom ?? null) : null,
        certitude: connu.certitude,
        statut: connu.statut,
      });
      continue;
    }

    let reponse: { choice: string; confidence: number };
    try {
      reponse = (await ai.decide({
        text: {
          expediteur: `${message.expediteur ?? ""} <${message.expediteurAdresse ?? ""}>`,
          objet: message.objet ?? "",
          debut: (message.extrait ?? "").slice(0, 2500),
        },
        question: "À quel point d’entrée ce courriel appartient-il ?",
        choices: [
          ...points.map((point) => ({ label: point.nom, description: point.description || point.nom })),
          { label: AUCUN, description: "le courriel ne relève d’aucune de ces catégories" },
        ],
      })) as { choice: string; confidence: number };
    } catch (erreur) {
      throw messageInstallation(erreur);
    }

    const point = parNom.get(reponse.choice) ?? null;
    const statut: StatutClassement = reponse.confidence < SEUIL ? "douteux" : point ? "classe" : "aucun";
    const classement: Classement = {
      id: message.id,
      point: point?.id ?? null,
      nom: point?.nom ?? null,
      certitude: Math.round(reponse.confidence * 100) / 100,
      statut,
    };
    await db.execute(
      `INSERT OR REPLACE INTO outlook_classements (message_id, point_id, certitude, statut, signature, classe_le)
       VALUES (?, ?, ?, ?, ?, datetime('now'))`,
      [message.id, classement.point, classement.certitude, statut, empreinte],
    );
    resultats.push(classement);
  }
  return resultats;
}

/**
 * Classements déjà faits pour ces messages, avec les points d’entrée actuels (base du module seulement : rien n’est
 * jugé ici). Un message absent n’est pas encore classé : le classement est un geste (`classer-messages`).
 */
export async function classementsConnus(ids: readonly string[]): Promise<Map<string, Classement>> {
  const connus = new Map<string, Classement>();
  const points = await lirePoints(true);
  if (points.length === 0 || ids.length === 0) return connus;
  const empreinte = signature(points);
  const parId = new Map(points.map((point) => [point.id, point]));
  for (let i = 0; i < ids.length; i += 200) {
    const tranche = ids.slice(i, i + 200);
    const lignes = await db.query<{ message_id: string; point_id: string | null; certitude: number; statut: StatutClassement }>(
      `SELECT message_id, point_id, certitude, statut FROM outlook_classements
       WHERE signature = ? AND message_id IN (${tranche.map(() => "?").join(", ")})`,
      [empreinte, ...tranche],
    );
    for (const ligne of lignes)
      connus.set(ligne.message_id, {
        id: ligne.message_id,
        point: ligne.point_id,
        nom: ligne.point_id ? (parId.get(ligne.point_id)?.nom ?? null) : null,
        certitude: ligne.certitude,
        statut: ligne.statut,
      });
  }
  return connus;
}

export interface Analyse {
  id: string;
  hameconnage: boolean;
  indesirable?: boolean;
  urgent: boolean;
  reponseAttendue: boolean;
}

/** Lectures locales déjà faites de ces messages (base du module seulement). Juger est un geste (`analyser-messages`). */
export async function analysesConnues(ids: readonly string[]): Promise<Map<string, Analyse>> {
  const connues = new Map<string, Analyse>();
  for (let i = 0; i < ids.length; i += 200) {
    const tranche = ids.slice(i, i + 200);
    if (!tranche.length) break;
    const lignes = await db.query<{ id: string; hameconnage: number; indesirable: number; urgent: number; reponse_attendue: number }>(
      `SELECT id, hameconnage, indesirable, urgent, reponse_attendue FROM outlook_analyses WHERE id IN (${tranche.map(() => "?").join(", ")})`,
      [...tranche],
    );
    for (const l of lignes)
      connues.set(l.id, {
        id: l.id,
        hameconnage: l.hameconnage === 1,
        indesirable: l.indesirable === 1,
        urgent: l.urgent === 1,
        reponseAttendue: l.reponse_attendue === 1,
      });
  }
  return connues;
}
