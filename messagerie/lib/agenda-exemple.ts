// Agenda d’exemple, pour les fonctions seulement : des réunions fictives autour d’aujourd’hui, et les plages occupées
// des personnes pour chercher des créneaux. À remplacer par la vraie source (voir BRANCHER.md).
import { db } from "@alfred/sdk";
import { type Contact, type Evenement, MOI, type Participant } from "./types";

export const CONTACTS: Contact[] = [
  { nom: "Camille Martin", email: "camille.martin@exemple.fr" },
  { nom: "Julien Petit", email: "julien.petit@exemple.fr" },
  { nom: "Sarah Bernard", email: "sarah.bernard@exemple.fr" },
  { nom: "Léa Moreau", email: "lea.moreau@exemple.fr" },
  { nom: "Marc Dubois", email: "marc.dubois@atlas.exemple" },
  { nom: "Thomas Leroy", email: "thomas.leroy@exemple.fr" },
  { nom: "Inès Garcia", email: "ines.garcia@exemple.fr" },
];

const nomDe = (email: string) => (email === MOI ? "Vous" : (CONTACTS.find((c) => c.email === email)?.nom ?? email));

const p = (email: string, reponse: Participant["reponse"], role: Participant["role"] = "obligatoire"): Participant => ({
  nom: nomDe(email),
  email,
  role,
  reponse,
});

const [CAMILLE, JULIEN, SARAH, LEA, MARC, THOMAS, INES] = CONTACTS.map((c) => c.email);

interface Modele {
  cle: string;
  jour: number;
  debut: string;
  fin: string;
  titre: string;
  organisateur: string;
  lieu?: string;
  visio?: string;
  description: string;
  participants: Participant[];
}

const VISIO = "https://visio.exemple.fr/";

const MODELES: Modele[] = [
  {
    cle: "point",
    jour: 0,
    debut: "08:30",
    fin: "09:00",
    titre: "Point quotidien de l’équipe",
    organisateur: CAMILLE,
    visio: `${VISIO}point-equipe`,
    description: "Tour de table : hier, aujourd’hui, points bloquants.",
    participants: [p(CAMILLE, "accepted"), p(MOI, "accepted"), p(JULIEN, "accepted"), p(SARAH, "accepted", "facultatif")],
  },
  {
    cle: "budget",
    jour: 0,
    debut: "10:00",
    fin: "11:00",
    titre: "Revue du budget T1",
    organisateur: MOI,
    lieu: "Salle Atlas",
    visio: `${VISIO}revue-budget`,
    description:
      "<p>Ordre du jour :</p><ol><li>Chiffres du trimestre</li><li>Arbitrages</li><li>Calendrier</li></ol><p>Merci de lire le tableur avant la réunion.</p>",
    participants: [
      p(MOI, "accepted"),
      p(CAMILLE, "accepted"),
      p(JULIEN, "needsAction"),
      p(THOMAS, "needsAction"),
      p(SARAH, "declined", "facultatif"),
    ],
  },
  {
    cle: "entretien",
    jour: 0,
    debut: "14:00",
    fin: "14:45",
    titre: "Entretien candidat : développeur",
    organisateur: SARAH,
    visio: `${VISIO}entretien-dev`,
    description: "Entretien technique, 45 minutes. Grille d’évaluation envoyée par mail.",
    participants: [p(SARAH, "accepted"), p(MOI, "needsAction"), p(INES, "accepted", "facultatif")],
  },
  {
    cle: "atelier",
    jour: 0,
    debut: "16:30",
    fin: "17:30",
    titre: "Atelier : nouvelle offre",
    organisateur: JULIEN,
    lieu: "Salle Horizon",
    description: "Structure de l’offre, tarifs, prochaines étapes.",
    participants: [p(JULIEN, "accepted"), p(MOI, "tentative"), p(CAMILLE, "accepted"), p(LEA, "accepted", "facultatif")],
  },
  {
    cle: "copil",
    jour: 1,
    debut: "09:00",
    fin: "10:30",
    titre: "Comité de pilotage",
    organisateur: MOI,
    lieu: "Salle du conseil",
    visio: `${VISIO}copil`,
    description: "Avancement des projets, risques, décisions à prendre.",
    participants: [
      p(MOI, "accepted"),
      p(CAMILLE, "accepted"),
      p(MARC, "needsAction"),
      p(INES, "tentative"),
      p(THOMAS, "needsAction", "facultatif"),
    ],
  },
  {
    cle: "cafe",
    jour: 1,
    debut: "12:30",
    fin: "13:00",
    titre: "Café avec Léa",
    organisateur: LEA,
    lieu: "Cafétéria",
    description: "Idées pour le projet.",
    participants: [p(LEA, "accepted"), p(MOI, "accepted")],
  },
  {
    cle: "demo",
    jour: 1,
    debut: "15:00",
    fin: "16:00",
    titre: "Démo client Atlas",
    organisateur: MARC,
    visio: `${VISIO}demo-atlas`,
    description: "Démonstration : rapports, export comptable, droits par équipe.",
    participants: [p(MARC, "accepted"), p(MOI, "needsAction"), p(JULIEN, "accepted", "facultatif")],
  },
];

const deux = (n: number) => String(n).padStart(2, "0");
export const jourIso = (d: Date) => `${d.getFullYear()}-${deux(d.getMonth() + 1)}-${deux(d.getDate())}`;

/** « 2026-12-15 » et « 10:30 » en date ISO (heure locale). */
function instant(jour: Date, heure: string): string {
  const [h, m] = heure.split(":").map(Number);
  const d = new Date(jour.getFullYear(), jour.getMonth(), jour.getDate(), h, m);
  return d.toISOString();
}

/**
 * Écrit dans la table les réunions d’exemple d’aujourd’hui et de demain, si elles n’y sont pas encore : une réponse
 * donnée, une suppression ou une relance restent ainsi d’une lecture à l’autre.
 */
export async function semerExemples(): Promise<void> {
  const aujourdhui = new Date();
  for (const m of MODELES) {
    const jour = new Date(aujourdhui.getFullYear(), aujourdhui.getMonth(), aujourdhui.getDate() + m.jour);
    await db.execute(
      `INSERT OR IGNORE INTO messagerie_evenements
         (id, titre, debut, fin, lieu, visio, description, organisateur, participants)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        `exemple-${jourIso(jour)}-${m.cle}`,
        m.titre,
        instant(jour, m.debut),
        instant(jour, m.fin),
        m.lieu ?? "",
        m.visio ?? "",
        m.description,
        m.organisateur,
        JSON.stringify(m.participants),
      ],
    );
  }
}

interface LigneEvenement {
  id: string;
  titre: string;
  debut: string;
  fin: string;
  lieu: string;
  visio: string;
  description: string;
  organisateur: string;
  participants: string;
  relance_le: string | null;
}

/** Les réunions non supprimées entre deux instants, par heure de début. */
export async function evenementsEntre(debut: Date, fin: Date): Promise<Evenement[]> {
  const lignes = await db.query<LigneEvenement>(
    `SELECT id, titre, debut, fin, lieu, visio, description, organisateur, participants, relance_le
       FROM messagerie_evenements
      WHERE supprime = 0 AND fin > ? AND debut < ?
      ORDER BY debut`,
    [debut.toISOString(), fin.toISOString()],
  );
  return lignes.map((l) => ({
    id: l.id,
    titre: l.titre,
    debut: l.debut,
    fin: l.fin,
    lieu: l.lieu,
    visio: l.visio,
    description: l.description,
    organisateur: l.organisateur,
    participants: JSON.parse(l.participants) as Participant[],
    relanceLe: l.relance_le,
  }));
}

/** Petit hachage stable : les plages occupées fictives d’une personne restent les mêmes d’un appel à l’autre. */
function hachage(texte: string): number {
  let h = 2166136261;
  for (let i = 0; i < texte.length; i += 1) {
    h ^= texte.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/**
 * Plages occupées fictives d’une personne un jour donné, en demi-heures depuis minuit (18 = 9 h). Environ une demi-heure
 * sur quatre est prise, comme un agenda chargé sans être plein.
 */
export function occupationFictive(email: string, jour: Date): Set<number> {
  const prises = new Set<number>();
  for (let demi = 18; demi < 36; demi += 1) {
    if (hachage(`${email}|${jourIso(jour)}|${demi}`) % 4 === 0) prises.add(demi);
  }
  return prises;
}

export { nomDe };
