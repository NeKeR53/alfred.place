// Les enregistrements et leurs gestes, pour la ligne du tableau et l’en-tête du panneau : lus dans la base du module et
// dans les réunions du cœur, puis relus à chaque changement annoncé par le cœur.
import { db, type MeetingInfo, meetings, useAsync, useMeetingsLive } from "@alfred/sdk";
import { Mic, Pencil, Trash2 } from "lucide-react";
import type { OpenFormFunction } from "socle-ui";
import { type Geste, MICRO_ROUGE } from "./boutons";
import { estExemple, infoExemple } from "./enregistrement-exemple";
import { demarrer, type Enregistrement, listerEnregistrements, supprimer } from "./enregistrements";
import { ICONE } from "./mails";

/** L’état d’un enregistrement : celui de sa dernière partie. */
function etatDe(e: Enregistrement, infos: Map<string, MeetingInfo>): MeetingInfo["status"] {
  const derniere = infos.get(e.parties[e.parties.length - 1] ?? "");
  return derniere?.status ?? "failed";
}

const dureeDe = (e: Enregistrement, infos: Map<string, MeetingInfo>) =>
  e.parties.reduce((total, p) => total + (infos.get(p)?.durationMs ?? 0), 0);

export interface LigneEnregistrement {
  id: string;
  e: Enregistrement;
  titre: string;
  creeLe: string;
  dureeMs: number;
  enregistrements: number;
  personnes: number | null;
  analyses: number;
  etat: MeetingInfo["status"];
  [cle: string]: unknown;
}

export function useEnregistrements() {
  const enregistrements = useAsync(() => listerEnregistrements(), []);
  const infos = useAsync(() => meetings.list(), []);
  const direct = useMeetingsLive((evenement) => {
    if (evenement.name === "changed" && !evenement.payload?.models && !evenement.payload?.voices) {
      infos.reload();
      enregistrements.reload();
    }
  });
  const parId = new Map((infos.data ?? []).map((i) => [i.id, i]));
  for (const e of enregistrements.data ?? []) for (const p of e.parties) if (estExemple(p)) parId.set(p, infoExemple(p, e.creeLe));
  const recharger = () => {
    enregistrements.reload();
    infos.reload();
  };
  const lignes: LigneEnregistrement[] | undefined =
    enregistrements.data && infos.data
      ? enregistrements.data.map((e) => {
          const parties = e.parties.map((p) => parId.get(p)).filter(Boolean) as MeetingInfo[];
          return {
            id: e.id,
            e,
            titre: e.titre,
            creeLe: e.creeLe,
            dureeMs: dureeDe(e, parId) + (direct.levels[e.parties[e.parties.length - 1] ?? ""]?.elapsedMs ?? 0),
            enregistrements: e.parties.length,
            personnes: parties.some((p) => p.speakers > 0) ? Math.max(...parties.map((p) => p.speakers)) : null,
            analyses: e.analyses,
            etat: etatDe(e, parId),
          };
        })
      : undefined;
  return {
    lignes,
    enCours: lignes?.find((l) => l.etat === "recording"),
    enLecture: enregistrements.refreshing || infos.refreshing,
    erreur: enregistrements.error ?? infos.error ?? direct.error,
    reessayer: () => {
      recharger();
      if (direct.error) direct.retry();
    },
    recharger,
  };
}

/** Reprendre ou arrêter, puis supprimer : sur la ligne de la liste et en tête du panneau. */
export function gestesEnregistrement({ e, etat }: LigneEnregistrement, occupe: boolean, recharger: () => void): Geste[] {
  return [
    etat === "recording"
      ? { id: "arreter", label: "Arrêter l’enregistrement", icon: MICRO_ROUGE, onPress: () => meetings.stop().then(recharger) }
      : {
          id: "reprendre",
          label: "Reprendre l’enregistrement",
          icon: <Mic {...ICONE} />,
          onPress: () => demarrer({ titre: e.titre, reprendre: e.id }).then(recharger),
          ...(e.parties.some(estExemple)
            ? { disabledReason: "C’est un exemple." }
            : occupe
              ? { disabledReason: "Un enregistrement est déjà en cours." }
              : {}),
        },
    {
      id: "supprimer",
      label: "Supprimer",
      icon: <Trash2 {...ICONE} />,
      confirm: {
        title: `Supprimer « ${e.titre} » ?`,
        message: "Le son, la transcription et les analyses partent à la corbeille.",
        confirmLabel: "Supprimer",
      },
      onPress: () => supprimer(e).then(recharger),
      ...(etat === "recording" ? { disabledReason: "Arrêtez d’abord l’enregistrement." } : {}),
    },
  ];
}

export function gesteRenommer(ouvrir: OpenFormFunction, e: Enregistrement, recharger: () => void): Geste {
  return {
    id: "renommer",
    label: "Renommer",
    icon: <Pencil {...ICONE} />,
    onPress: () => {
      void ouvrir({
        title: "Renommer l’enregistrement",
        fields: [{ type: "text", name: "titre", label: "Titre", isRequired: true, defaultValue: e.titre }],
        submitLabel: "Renommer",
        onSubmit: async (v) => {
          await db.execute("UPDATE messagerie_enregistrements SET titre = ? WHERE id = ?", [String(v.titre ?? "").trim(), e.id]);
          recharger();
        },
      });
    },
  };
}
