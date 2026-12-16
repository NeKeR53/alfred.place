import { ai, db } from "@alfred/sdk";
import type { Priorite } from "../lib/types";

interface Regle {
  champ: string;
  contient: string;
  action: string;
  valeur: string;
}

interface Ligne {
  id: string;
  de: string;
  objet: string;
  apercu: string;
}

const MOTS_URGENTS = /urgent|action requise|avant (demain|ce soir|vendredi|jeudi)|asap|immédiat|relance/i;
const MOTS_FAIBLES = /newsletter|lettre|promo|offre|-\d+ ?%|désinscri|nouveautés/i;

/** Avis sans modèle : quelques mots qui disent l’urgence ou le peu d’intérêt. */
function avisSimple(m: Ligne): Priorite {
  const texte = `${m.de} ${m.objet} ${m.apercu}`;
  if (MOTS_URGENTS.test(texte)) return "urgent";
  if (MOTS_FAIBLES.test(texte)) return "faible";
  return /\?|merci de|peux-tu|pouvez-vous|valider/i.test(texte) ? "important" : "normal";
}

/** L’avis de la décision locale ; sans modèle installé, l’avis simple. */
async function avis(m: Ligne): Promise<{ priorite: Priorite; parIa: boolean }> {
  try {
    const { choice, confidence } = await ai.decide({
      text: { expediteur: m.de, objet: m.objet, apercu: m.apercu },
      question: "Quelle est la priorité de ce mail pour son destinataire ?",
      choices: {
        urgent: "demande une action rapide, aujourd’hui ou demain",
        important: "demande une réponse ou une action, sans urgence",
        normal: "information utile, rien à faire",
        faible: "publicité, lettre d’information, notification automatique",
      },
    });
    return confidence >= 0.5 ? { priorite: choice as Priorite, parIa: true } : { priorite: avisSimple(m), parIa: false };
  } catch {
    return { priorite: avisSimple(m), parIa: false };
  }
}

/**
 * Trie les mails de la boîte de réception : les règles d’abord (priorité, archivage, suivi), puis l’IA pour la
 * priorité des autres. `tous` : retrie aussi les mails déjà triés.
 */
export default async function (input: { tous?: boolean }) {
  const regles = await db.query<Regle>(
    "SELECT champ, contient, action, valeur FROM messagerie_regles WHERE active = 1 ORDER BY id",
  );
  const mails = await db.query<Ligne>(
    `SELECT id, de, objet, apercu FROM messagerie_mails WHERE dossier = 'reception'${input.tous ? "" : " AND priorite IS NULL"}`,
  );
  let parRegle = 0;
  let parIa = 0;
  let simples = 0;
  for (const m of mails) {
    const texte: Record<string, string> = { de: m.de, objet: m.objet, texte: `${m.objet} ${m.apercu}` };
    const regle = regles.find((r) => (texte[r.champ] ?? "").toLowerCase().includes(r.contient.toLowerCase()));
    if (regle?.action === "archiver") {
      await db.execute("UPDATE messagerie_mails SET dossier = 'archives' WHERE id = ?", [m.id]);
      parRegle += 1;
      continue;
    }
    if (regle?.action === "suivre") await db.execute("UPDATE messagerie_mails SET suivi = 1 WHERE id = ?", [m.id]);
    if (regle?.action === "priorite" && regle.valeur) {
      await db.execute("UPDATE messagerie_mails SET priorite = ? WHERE id = ?", [regle.valeur, m.id]);
      parRegle += 1;
      continue;
    }
    const resultat = await avis(m);
    await db.execute("UPDATE messagerie_mails SET priorite = ? WHERE id = ?", [resultat.priorite, m.id]);
    if (resultat.parIa) parIa += 1;
    else simples += 1;
  }
  return { tries: mails.length, parRegle, parIa, simples };
}
