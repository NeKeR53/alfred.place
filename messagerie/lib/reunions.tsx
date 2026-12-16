// Les gestes d’une réunion (répondre, lancer, enregistrer, arrêter, relancer, supprimer), partagés par le tableau du
// calendrier et par la réunion ouverte ; et la réunion ouverte elle-même, dans la même mise en page qu’un mail.
import { db, functions, meetings, shell } from "@alfred/sdk";
import { AudioLines, Check, CircleHelp, CircleStop, Mail, Mic, Trash2, Video, X } from "lucide-react";
import {
  Badge,
  DescriptionList,
  FormattedValue,
  HtmlContent,
  List,
  type OpenFormFunction,
  Separator,
  Stack,
  type StatusMap,
  Text,
  useOpenForm,
} from "socle-ui";
import { type Geste, Icones, MICRO_ROUGE } from "./boutons";
import type { EnCours } from "./enregistrement-en-cours";
import { demarrer } from "./enregistrements";
import { heure, leJour } from "./heure";
import { ICONE } from "./mails";
import { type Evenement, maReponse, REPONSES, sansReponse } from "./types";

export const finie = (e: Evenement) => new Date(e.fin).getTime() < Date.now();

/** Ma réponse, telle qu’elle se lit dans le tableau. */
export const MA_REPONSE: StatusMap = {
  ...REPONSES,
  needsAction: { label: "À répondre", tone: "pending" },
  organise: { label: "J’organise", tone: "info" },
};

export const nomOrganisateur = (e: Evenement, moi: string) =>
  e.organisateur === moi ? "Vous" : (e.participants.find((p) => p.email === e.organisateur)?.nom ?? e.organisateur);

/** Lance l’enregistrement de la réunion, ou le reprend s’il existe déjà. */
async function enregistrer(e: Evenement) {
  const deja = await db.query<{ id: string }>(
    "SELECT id FROM messagerie_enregistrements WHERE evenement_id = ? ORDER BY cree_le DESC LIMIT 1",
    [e.id],
  );
  await demarrer({
    titre: e.titre,
    reprendre: deja[0]?.id,
    evenementId: e.id,
    finPrevue: e.fin,
    participants: e.participants.filter((p) => p.reponse !== "declined").length || null,
  });
}

const repondreA = (e: Evenement, reponse: "accepted" | "tentative" | "declined") =>
  functions.call("repondre-invitation", { id: e.id, reponse });

/** Présent ou absent, en un geste ; rien pour une réunion finie ou que j’organise. */
export function gestesReponse(e: Evenement, moi: string): Geste[] {
  const reponse = maReponse(e, moi);
  if (reponse === null || finie(e)) return [];
  return [
    { id: "present", label: "Je serai présent", icon: <Check {...ICONE} />, choisi: reponse === "accepted", onPress: () => repondreA(e, "accepted") },
    { id: "absent", label: "Je serai absent", icon: <X {...ICONE} />, choisi: reponse === "declined", onPress: () => repondreA(e, "declined") },
  ];
}

/** Lancer la réunion, puis l’enregistrer ; pendant l’enregistrement, le même bouton l’arrête. */
export function gestesReunion(e: Evenement, enCours: EnCours | null, relire: () => void): Geste[] {
  const celleCi = enCours?.evenementId === e.id;
  return [
    {
      id: "lancer",
      label: "Lancer la réunion",
      icon: <Video {...ICONE} />,
      onPress: () => shell.openExternal(e.visio),
      ...(finie(e) ? { disabledReason: "La réunion est finie." } : e.visio ? {} : { disabledReason: "Cette réunion n’a pas de lien de visio." }),
    },
    celleCi
      ? {
          id: "arreter",
          label: "Arrêter l’enregistrement",
          icon: MICRO_ROUGE,
          onPress: () => meetings.stop().then(relire),
        }
      : {
          id: "enregistrer",
          label: "Enregistrer la réunion",
          icon: <Mic {...ICONE} />,
          onPress: () => enregistrer(e).then(relire),
          ...(enCours ? { disabledReason: `« ${enCours.titre} » s’enregistre déjà.` } : {}),
        },
  ];
}

export function gesteSupprimer(e: Evenement): Geste {
  return {
    id: "supprimer",
    label: "Supprimer la réunion",
    icon: <Trash2 {...ICONE} />,
    confirm: { title: `Supprimer « ${e.titre} » ?`, message: "La réunion est annulée pour tous les invités.", confirmLabel: "Supprimer" },
    onPress: () => functions.call("supprimer-reunion", { id: e.id }),
  };
}

function relancer(ouvrir: OpenFormFunction, e: Evenement, moi: string) {
  const qui = sansReponse(e, moi).map((p) => p.nom).join(", ");
  ouvrir({
    title: "Relancer les invités sans réponse",
    description: qui,
    fields: [
      {
        type: "textarea",
        name: "message",
        label: "Message",
        minRows: 5,
        defaultValue: `Bonjour,\n\nPouvez-vous me confirmer votre présence à « ${e.titre} », ${leJour(e.debut)} à ${heure(e.debut)} ?\n\nMerci,`,
      },
    ],
    submitLabel: "Envoyer la relance",
    onSubmit: async (v) => {
      await functions.call("relancer-participants", { id: e.id, message: String(v.message ?? "") });
      await shell.notify({ title: "Relance envoyée", description: qui, tone: "success" });
    },
  });
}

/** L’enregistrement en cours : qui s’enregistre, depuis quand, l’arrêt, et le direct s’il n’est pas déjà affiché. */
export function BandeEnregistrement({
  enCours,
  relire,
  avecTitre,
  onDirect,
}: {
  enCours: EnCours;
  relire: () => void;
  avecTitre?: boolean;
  onDirect?: () => unknown;
}) {
  return (
    <Stack direction="row" gap={12} align="center" wrap role="status" aria-label="Enregistrement en cours">
      <Badge tone="danger">{avecTitre ? `Enregistrement : ${enCours.titre}` : "Enregistrement en cours"}</Badge>
      <Text size="meta" tone="muted">
        <FormattedValue type="duration" durationUnit="ms" value={enCours.dureeMs} />
      </Text>
      <Icones
        sujet="l’enregistrement"
        gestes={[
          { id: "arreter", label: "Arrêter l’enregistrement", icon: <CircleStop {...ICONE} />, onPress: () => meetings.stop().then(relire) },
          ...(onDirect ? [{ id: "direct", label: "Voir le direct", icon: <AudioLines {...ICONE} />, onPress: onDirect }] : []),
        ]}
      />
    </Stack>
  );
}

/**
 * Les gestes de la réunion ouverte, dans l’en-tête du panneau : répondre, ou relancer et supprimer si je l’organise.
 * Lancer et enregistrer restent sur la ligne du tableau (demande d’Alexandre, 2026-12-15).
 */
export function GestesReunionOuverte({ e, moi }: { e: Evenement; moi: string }) {
  const openForm = useOpenForm();
  const gestes: Geste[] = [];
  if (maReponse(e, moi) === null) {
    if (sansReponse(e, moi).length && !finie(e))
      gestes.push({ id: "relancer", label: "Relancer les sans-réponse", icon: <Mail {...ICONE} />, onPress: () => relancer(openForm, e, moi) });
    gestes.push(gesteSupprimer(e));
  } else {
    const [present, absent] = gestesReponse(e, moi);
    if (present && absent)
      gestes.push(
        present,
        {
          id: "peut-etre",
          label: "Je serai peut-être présent",
          icon: <CircleHelp {...ICONE} />,
          choisi: maReponse(e, moi) === "tentative",
          onPress: () => repondreA(e, "tentative"),
        },
        absent,
      );
  }
  return <Icones sujet={e.titre} gestes={gestes} />;
}

/** Le détail d’une réunion, dans la même mise en page qu’un mail (titre dans l’en-tête du panneau) : l’essentiel, les participants, le texte. */
export function ReunionOuverte({
  e,
  moi,
  enCours,
  relire,
  onDirect,
}: {
  e: Evenement;
  moi: string;
  enCours: EnCours | null;
  relire: () => void;
  onDirect: () => void;
}) {
  const organisateur = nomOrganisateur(e, moi);
  const presents = e.participants.filter((p) => p.reponse === "accepted").length;
  return (
    <Stack gap={16} padding={16}>
      {enCours?.evenementId === e.id ? <BandeEnregistrement enCours={enCours} relire={relire} onDirect={onDirect} /> : null}
      <DescriptionList
        label="Réunion"
        items={[
          { label: "Début", value: <FormattedValue type="datetime" value={e.debut} /> },
          { label: "Fin", value: <FormattedValue type="datetime" value={e.fin} /> },
          { label: "Organisateur", value: organisateur },
          ...(e.lieu ? [{ label: "Lieu", value: e.lieu }] : []),
          ...(e.relanceLe ? [{ label: "Relance envoyée", value: <FormattedValue type="datetime" value={e.relanceLe} /> }] : []),
        ]}
      />
      <Separator />
      <Stack gap={4}>
        <Text size="meta" tone="muted">{`Participants : ${presents} sur ${e.participants.length} ont accepté`}</Text>
        <List
          label="Participants"
          dividers={false}
          selectionMode="none"
          items={e.participants.map((p) => ({
            id: p.email,
            title: p.email === moi ? "Vous" : p.nom,
            ...(p.role === "facultatif" ? { subtitle: "Facultatif" } : {}),
            status: REPONSES[p.reponse],
          }))}
        />
      </Stack>
      {e.description ? (
        <>
          <Separator />
          <HtmlContent label="Description" html={e.description} onLink={(url) => (/^(https?:|mailto:)/i.test(url) ? void shell.openExternal(url) : undefined)} />
        </>
      ) : null}
    </Stack>
  );
}
