import { ai, db } from "@alfred/sdk";
import { erreurDecision } from "../lib/ia";
import { decisionConnue, empreinteRegle, lireReglesActives, reglesDesTickets } from "../lib/jugements";
import type { Regle, TicketRegle } from "../lib/regles";

interface Reponse {
  answer?: boolean | string;
  probability?: number;
  confidence?: number;
}

/** Pose la question d’une règle sur un ticket, sur l’ordinateur ; la réponse est gardée tant que rien ne change. */
async function trancher(regle: Regle, instance: string, ticket: TicketRegle) {
  const empreinte = empreinteRegle(regle, ticket);
  const connue = await decisionConnue(regle, instance, ticket);
  if (connue) return connue;

  let reponse: Reponse;
  try {
    const { answers } = (await ai.decide({
      text: {
        ticket: `${ticket.cle} : ${ticket.titre}`,
        type: ticket.type ?? "",
        priorite: ticket.priorite ?? "",
        etat: ticket.statut ?? "",
        etiquettes: (ticket.etiquettes ?? []).join(", "),
        description: (ticket.description ?? "").slice(0, 2500),
      },
      questions: { regle: { type: "yesno", question: regle.question } },
    })) as { answers: Record<string, Reponse> };
    reponse = answers.regle ?? {};
  } catch (erreur) {
    throw erreurDecision(erreur);
  }
  const oui = reponse.answer === true || reponse.answer === "yes" || (reponse.probability ?? 0) > 0.5;
  const confiance = Number(reponse.confidence ?? 0);
  await db.execute(
    `INSERT INTO atlassian_regles_decisions (regle, instance, cle, empreinte, oui, confiance) VALUES (?, ?, ?, ?, ?, ?)
     ON CONFLICT(regle, instance, cle) DO UPDATE SET empreinte = excluded.empreinte, oui = excluded.oui, confiance = excluded.confiance`,
    [regle.id, instance, ticket.cle, empreinte, oui ? 1 : 0, confiance],
  );
  return { oui, confiance };
}

/** Règles actives auxquelles chaque ticket correspond : critères d’abord, puis la question de la règle s’il y en a une. */
export default async function ({
  instance = "",
  moi = null,
  tickets = [],
  regle: seule,
}: {
  instance?: string;
  moi?: string | null;
  tickets?: TicketRegle[];
  regle?: string;
}) {
  const regles = await lireReglesActives(seule);
  const liste = (Array.isArray(tickets) ? tickets : []).slice(0, 10);
  const { resultats } = await reglesDesTickets(regles, instance, moi, liste, trancher);
  return { resultats: liste.flatMap((ticket) => resultats.get(ticket.cle) ?? []) };
}
