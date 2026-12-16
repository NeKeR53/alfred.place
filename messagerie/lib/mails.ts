// Gestes sur les mails, partagés par la liste et par le mail ouvert : écrire, répondre, transférer, ranger.
// Chaque geste passe par une fonction d’écriture du module : ses `touches` font relire les états affichés.
import { ai, functions } from "@alfred/sdk";
import type { OpenFormFunction } from "socle-ui";
import { adresse, MOI, nom, type ResumeMail } from "./types";

type OuvrirFormulaire = OpenFormFunction;
export type Mode = "repondre" | "repondre-tous" | "transferer";

const ICONE = { size: 16, "aria-hidden": true } as const;
export { ICONE };

export const modifier = (ids: string[], action: string, priorite?: string | null) =>
  functions.call("modifier-mails", { ids, action, ...(priorite !== undefined ? { priorite } : {}) });

const prefixe = (objet: string, p: string) => (objet.toLowerCase().startsWith(p.toLowerCase()) ? objet : `${p} ${objet}`);

/** Destinataires d’une réponse : l’expéditeur, et pour « répondre à tous » les autres destinataires, sans moi. */
function destinataires(mail: ResumeMail, mode: Mode): { a: string; cc: string } {
  if (mode === "transferer") return { a: "", cc: "" };
  const expediteur = adresse(mail.de);
  if (mode === "repondre") return { a: expediteur, cc: "" };
  const autres = (texte: string) =>
    texte
      .split(",")
      .map((t) => adresse(t))
      .filter((e) => e && e !== MOI && e !== expediteur);
  return { a: [expediteur, ...autres(mail.a)].join(", "), cc: autres(mail.cc).join(", ") };
}

/** Texte cité sous une réponse ou un transfert. */
function citation(mail: ResumeMail, mode: Mode): string {
  const date = new Date(mail.date).toLocaleString("fr-FR", { dateStyle: "long", timeStyle: "short" });
  return mode === "transferer"
    ? `\n\n---------- Message transféré ----------\nDe : ${mail.de}\nDate : ${date}\nObjet : ${mail.objet}\n\n${mail.apercu}`
    : `\n\nLe ${date}, ${nom(mail.de)} a écrit :\n> ${mail.apercu}`;
}

/** Le formulaire d’écriture : nouveau mail, réponse ou transfert, pré-rempli. */
export function formulaireMail(
  ouvrir: OuvrirFormulaire,
  options: { titre: string; a?: string; cc?: string; objet?: string; corps?: string; reponseA?: string | null },
) {
  ouvrir({
    title: options.titre,
    fields: [
      { type: "text", name: "a", label: "À", isRequired: true, defaultValue: options.a ?? "", description: "Adresses séparées par des virgules." },
      { type: "text", name: "cc", label: "Cc", defaultValue: options.cc ?? "" },
      { type: "text", name: "objet", label: "Objet", defaultValue: options.objet ?? "" },
      { type: "textarea", name: "corps", label: "Message", isRequired: true, minRows: 8, defaultValue: options.corps ?? "" },
    ],
    submitLabel: "Envoyer",
    onSubmit: async (v) => {
      await functions.call("envoyer-mail", {
        a: String(v.a ?? ""),
        cc: String(v.cc ?? ""),
        objet: String(v.objet ?? ""),
        corps: String(v.corps ?? ""),
        reponseA: options.reponseA ?? null,
      });
    },
  });
}

const TITRES: Record<Mode, string> = {
  repondre: "Répondre",
  "repondre-tous": "Répondre à tous",
  transferer: "Transférer",
};

/** Ouvre la réponse, la réponse à tous ou le transfert d’un mail ; `corps` : un brouillon déjà rédigé. */
export function repondre(ouvrir: OuvrirFormulaire, mail: ResumeMail, mode: Mode, corps = "") {
  formulaireMail(ouvrir, {
    titre: `${TITRES[mode]} : ${mail.objet || "(sans objet)"}`,
    ...destinataires(mail, mode),
    objet: prefixe(mail.objet, mode === "transferer" ? "Tr :" : "Re :"),
    corps: corps + citation(mail, mode),
    reponseA: mode === "transferer" ? null : mail.id,
  });
}

/** Alfred rédige la réponse d’après ce que l’utilisateur veut dire, puis le formulaire s’ouvre pré-rempli. */
export function repondreAvecAlfred(ouvrir: OuvrirFormulaire, mail: ResumeMail & { html?: string }) {
  ouvrir({
    title: "Répondre avec l’aide d’Alfred",
    fields: [
      {
        type: "textarea",
        name: "intention",
        label: "Ce que vous voulez répondre",
        description: "Quelques mots suffisent : « d’accord pour jeudi, je préparerai les chiffres ».",
        isRequired: true,
        minRows: 3,
      },
      {
        type: "select",
        name: "ton",
        label: "Ton",
        defaultValue: "cordial",
        options: [
          { id: "cordial", label: "Cordial" },
          { id: "formel", label: "Formel" },
          { id: "direct", label: "Direct et court" },
        ],
      },
    ],
    submitLabel: "Rédiger",
    onSubmit: async (v) => {
      const brouillon = await ai.oneShot<{ corps: string }>({
        instruction:
          "Rédige en français la réponse à ce mail, d’après l’intention de l’utilisateur et le ton demandé. Rends seulement le corps du mail, avec une formule d’appel et une signature courte « Vous ». N’invente aucun fait.",
        context: {
          mail: { de: mail.de, objet: mail.objet, texte: (mail.html ?? mail.apercu).replace(/<[^>]+>/g, " ") },
          intention: String(v.intention ?? ""),
          ton: String(v.ton ?? "cordial"),
        },
        schema: {
          type: "object",
          properties: { corps: { type: "string" } },
          required: ["corps"],
          additionalProperties: false,
        },
      });
      repondre(ouvrir, mail, "repondre", brouillon.corps);
    },
  });
}

