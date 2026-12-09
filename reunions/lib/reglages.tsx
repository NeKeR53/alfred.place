// Réglages des réunions, en fenêtre : modèle de transcription, langue, son de l’ordinateur, séparation des voix,
// voix connues. Chaque réglage s’applique tout de suite ; un refus du cœur le remet et le dit.
import { type MeetingModels, type MeetingSettings, meetings, shell, useAsync, useMeetingsLive } from "@alfred/sdk";
import { Trash2 } from "lucide-react";
import { useState } from "react";
import { Alert, Button, List, Modal, ProgressBar, Select, Stack, Text, Toggle } from "socle-ui";
import { message } from "./reunions";

const LANGUES = [
  { id: "fr", label: "Français" },
  { id: "en", label: "Anglais" },
  { id: "de", label: "Allemand" },
  { id: "es", label: "Espagnol" },
  { id: "it", label: "Italien" },
  { id: "nl", label: "Néerlandais" },
  { id: "pt", label: "Portugais" },
];

const go = (octets: number) => `${(octets / 1e9).toLocaleString("fr-FR", { maximumFractionDigits: 1 })} Go`;
const mo = (taille: number) => `${Math.round(taille)} Mo`;
const pourcent = (recu: number | null, total: number | null) =>
  recu !== null && total ? Math.round((recu / total) * 100) : undefined;
const echec = (titre: string) => (erreur: unknown) =>
  void shell.notify({ title: titre, description: message(erreur), tone: "error" });

function ModeleTranscription({
  modeles,
  enregistrer,
}: {
  modeles: MeetingModels;
  enregistrer: (r: MeetingSettings) => void;
}) {
  const { transcription, settings } = modeles;
  const choisi = transcription.levels.find((niveau) => niveau.id === settings.model);
  const telechargement = transcription.downloading?.level === settings.model ? transcription.downloading : null;
  const erreur = transcription.error?.level === settings.model ? transcription.error.message : null;
  return (
    <Stack gap={8}>
      <Select
        label="Modèle de transcription"
        isRequired
        description={choisi?.summary}
        value={settings.model}
        options={transcription.levels.map((niveau) => ({
          id: niveau.id,
          label: `${niveau.label}${niveau.installed ? "" : ` (à télécharger, ${go(niveau.bytes)})`}${
            niveau.id === transcription.recommended ? " · conseillé" : ""
          }`,
        }))}
        onChange={(model) => (model ? enregistrer({ ...settings, model }) : undefined)}
      />
      {telechargement ? (
        <ProgressBar label="Téléchargement du modèle" value={pourcent(telechargement.received, telechargement.total)} />
      ) : choisi && !choisi.installed ? (
        <Stack direction="row" gap={8} align="center">
          <Text tone="muted" size="meta">
            Ce modèle n’est pas encore sur ce poste.
          </Text>
          <Button
            size="sm"
            onPress={() => void meetings.downloadModel(settings.model).catch(echec("Téléchargement impossible"))}
          >
            {`Télécharger (${go(choisi.bytes)})`}
          </Button>
        </Stack>
      ) : null}
      {erreur ? <Alert tone="danger">{erreur}</Alert> : null}
    </Stack>
  );
}

function SeparationDesVoix({ modeles }: { modeles: MeetingModels }) {
  const modele = modeles.diarization;
  return (
    <Stack gap={8}>
      <Text weight="medium">Séparation des voix</Text>
      {modele.status === "ready" ? (
        <Text tone="muted" size="meta">
          Modèle installé sur ce poste.
        </Text>
      ) : modele.status === "downloading" ? (
        <ProgressBar label="Téléchargement du modèle" value={pourcent(modele.received, modele.total)} />
      ) : (
        <Stack direction="row" gap={8} align="center">
          <Text tone="muted" size="meta">
            {modele.status === "damaged" ? "Modèle abîmé : à télécharger de nouveau." : "Modèle pas encore installé."}
          </Text>
          <Button
            size="sm"
            onPress={() => void meetings.downloadDiarization().catch(echec("Téléchargement impossible"))}
          >
            {`Télécharger (${mo(modele.sizeMb)})`}
          </Button>
        </Stack>
      )}
      {modele.error ? <Alert tone="danger">{modele.error}</Alert> : null}
    </Stack>
  );
}

function VoixConnues() {
  const voix = useAsync(() => meetings.voices(), []);
  const [oubliees, setOubliees] = useState<string[]>([]);
  useMeetingsLive((evenement) => {
    if (evenement.name === "changed" && (evenement.payload?.voices || !evenement.payload)) voix.reload();
  });
  const oublier = (id: string) => {
    setOubliees((liste) => [...liste, id]);
    meetings
      .forgetVoice(id)
      .then(() => voix.reload())
      .catch((erreur) => {
        setOubliees((liste) => liste.filter((autre) => autre !== id));
        echec("Voix non oubliée")(erreur);
      });
  };
  const visibles = voix.data?.filter((une) => !oubliees.includes(une.id));
  return (
    <Stack gap={8}>
      <Text weight="medium">Voix connues</Text>
      {voix.error ? (
        <Alert tone="danger" action={{ label: "Réessayer", onPress: voix.reload }}>
          {message(voix.error)}
        </Alert>
      ) : null}
      {visibles === undefined ? (
        voix.error ? null : (
          <ProgressBar label="Chargement des voix" />
        )
      ) : visibles.length === 0 ? (
        <Text tone="muted" size="meta">
          Aucune voix connue. Nommez un locuteur dans une réunion pour qu’Alfred le reconnaisse ensuite.
        </Text>
      ) : (
        <List
          label="Voix connues"
          dividers={false}
          selectionMode="none"
          items={visibles.map((une) => ({
            id: une.id,
            title: une.name,
            meta: une.samples > 1 ? `${une.samples} réunions` : "1 réunion",
          }))}
          itemActions={(element) => [
            {
              icon: <Trash2 size={16} aria-hidden="true" />,
              label: `Oublier ${element.title}`,
              onPress: () => oublier(element.id),
            },
          ]}
        />
      )}
    </Stack>
  );
}

export function Reglages({ onClose }: { onClose: () => void }) {
  const modeles = useAsync(() => meetings.models(), []);
  // Réglage choisi, montré avant la réponse du cœur ; effacé quand elle arrive ou qu’il refuse.
  const [choix, setChoix] = useState<MeetingSettings | null>(null);
  useMeetingsLive((evenement) => {
    if (
      evenement.name === "diarization-model" ||
      (evenement.name === "changed" && (evenement.payload?.models || !evenement.payload))
    )
      modeles.reload();
  });
  const enregistrer = (reglages: MeetingSettings) => {
    setChoix(reglages);
    meetings
      .saveSettings(reglages)
      .then(() => modeles.reload())
      .catch(echec("Réglage non enregistré"))
      .finally(() => setChoix(null));
  };
  const affiches = modeles.data && choix ? { ...modeles.data, settings: choix } : modeles.data;
  return (
    <Modal
      isOpen
      title="Réglages des réunions"
      description="La transcription et la séparation des voix tournent sur ce poste, ou sur le service choisi dans les réglages de l’IA."
      onOpenChange={(ouverte) => (ouverte ? undefined : onClose())}
      footer={<Button onPress={onClose}>Fermer</Button>}
    >
      <Stack gap={16}>
        {modeles.error ? (
          <Alert tone="danger" action={{ label: "Réessayer", onPress: modeles.reload }}>
            {message(modeles.error)}
          </Alert>
        ) : null}
        {affiches ? (
          <>
            <ModeleTranscription modeles={affiches} enregistrer={enregistrer} />
            <Select
              label="Langue des réunions"
              isRequired
              value={affiches.settings.language}
              options={LANGUES}
              onChange={(language) => (language ? enregistrer({ ...affiches.settings, language }) : undefined)}
            />
            <Toggle
              isSelected={affiches.settings.systemAudio}
              onChange={(systemAudio) => enregistrer({ ...affiches.settings, systemAudio })}
              description="Les voix des autres participants d’une visioconférence. macOS demande l’accord la première fois."
            >
              Enregistrer aussi le son de l’ordinateur
            </Toggle>
            <SeparationDesVoix modeles={affiches} />
          </>
        ) : modeles.error ? null : (
          <ProgressBar label="Chargement des réglages" />
        )}
        <VoixConnues />
      </Stack>
    </Modal>
  );
}
