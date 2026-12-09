// Recette : ListDetail (panneau de droite : la fiche de la réunion choisie dans la page « reunions »)
//
// Chargement : la fiche se lit à la sélection. Les passages transcrits s’ajoutent en direct, sans relecture ; le
// niveau sonore et l’avancement arrivent par `useMeetingsLive` ; un autre changement relit la fiche.
import {
  files,
  type MeetingDetail,
  meetings,
  notifyActionError,
  shell,
  useAsync,
  useMeetingsLive,
  useSelection,
} from "@alfred/sdk";
import { Mic } from "lucide-react";
import { useState } from "react";
import {
  type Action,
  Alert,
  BulletList,
  type DetailSection,
  Drawer,
  List,
  ProgressBar,
  Stack,
  Text,
  useOpenForm,
} from "socle-ui";
import { ETATS, horloge, message, paragraphes, rediger, volume } from "../lib/reunions";

type Passage = MeetingDetail["segments"][number];

function Transcription({ reunion }: { reunion: MeetingDetail }) {
  if (reunion.segments.length === 0) return undefined;
  return (
    <Stack gap={12}>
      {paragraphes(reunion).map((paragraphe) => (
        <Stack key={paragraphe.cle} gap={4}>
          <Text size="meta" tone="muted">
            {paragraphe.qui ? `${paragraphe.qui} · ${horloge(paragraphe.debut)}` : horloge(paragraphe.debut)}
          </Text>
          <Text>{paragraphe.texte}</Text>
        </Stack>
      ))}
    </Stack>
  );
}

function CompteRendu({ reunion }: { reunion: MeetingDetail }) {
  const compteRendu = reunion.summary;
  if (!compteRendu) return undefined;
  return (
    <Stack gap={12}>
      <Text>{compteRendu.summary}</Text>
      {compteRendu.decisions.length ? (
        <Stack gap={4}>
          <Text weight="medium">Décisions</Text>
          <BulletList
            label="Décisions"
            items={compteRendu.decisions.map((decision, rang) => ({ key: String(rang), content: decision }))}
          />
        </Stack>
      ) : null}
      {compteRendu.actions.length ? (
        <Stack gap={4}>
          <Text weight="medium">Actions</Text>
          <BulletList
            label="Actions"
            items={compteRendu.actions.map((action, rang) => ({
              key: String(rang),
              content: [action.owner, action.task].filter(Boolean).join(" : ") + (action.due ? ` (${action.due})` : ""),
            }))}
          />
        </Stack>
      ) : null}
    </Stack>
  );
}

async function exporter(reunion: MeetingDetail, format: "docx" | "pdf" | "md") {
  const fichier = await meetings.export(reunion.id, format);
  if (await files.export(fichier.id))
    await shell.notify({ title: "Réunion exportée", description: fichier.name, tone: "success" });
}

function Fiche({ id }: { id: string }) {
  const lue = useAsync(() => meetings.get(id), [id]);
  // Passages arrivés en direct depuis la dernière lecture.
  const [arrives, setArrives] = useState<Passage[]>([]);
  const [avancement, setAvancement] = useState<number | undefined>();
  const [redaction, setRedaction] = useState(false);
  const openForm = useOpenForm();
  const direct = useMeetingsLive((evenement) => {
    const contenu = evenement.payload;
    if (evenement.name === "segment" && contenu?.id === id && contenu.segment) {
      const passage = contenu.segment;
      setArrives((liste) => [...liste, passage]);
    } else if (evenement.name === "changed" && (!contenu || contenu.id === id)) {
      if (contenu?.progress !== undefined) setAvancement(contenu.progress);
      else {
        lue.reload();
        setArrives([]);
      }
    }
  });
  const niveau = direct.levels[id];

  if (!lue.data) return <Drawer isLoading={!lue.error} hasError={Boolean(lue.error)} onRetry={lue.reload} />;
  const connus = new Set(lue.data.segments.map((passage) => passage.idx));
  const reunion: MeetingDetail = {
    ...lue.data,
    segments: [...lue.data.segments, ...arrives.filter((passage) => !connus.has(passage.idx))],
  };

  const occupee = reunion.status !== "ready" && reunion.status !== "failed";
  const aDuTexte = reunion.segments.length > 0;
  const rienAExporter = aDuTexte ? {} : { disabledReason: "Rien à exporter pour l’instant." };
  const renommer = () =>
    openForm({
      title: "Renommer la réunion",
      fields: [{ type: "text", name: "titre", label: "Titre", isRequired: true, defaultValue: reunion.title }],
      submitLabel: "Enregistrer",
      onSubmit: async (valeurs) => {
        await meetings.rename(reunion.id, String(valeurs.titre).trim());
        lue.reload();
      },
    });
  const nommer = (locuteur: MeetingDetail["speakers"][number]) =>
    openForm({
      title: `Nommer ${locuteur.name}`,
      fields: [
        {
          type: "text",
          name: "nom",
          label: "Nom",
          isRequired: true,
          defaultValue: locuteur.named ? locuteur.name : "",
        },
        {
          type: "checkbox",
          name: "reconnaitre",
          label: "Reconnaître cette voix",
          description: "Alfred nommera cette voix tout seul dans les prochaines réunions.",
          defaultValue: true,
        },
      ],
      submitLabel: "Enregistrer",
      onSubmit: async (valeurs) => {
        await meetings.nameSpeaker(
          reunion.id,
          locuteur.speaker,
          String(valeurs.nom).trim(),
          valeurs.reconnaitre !== false,
        );
        lue.reload();
      },
    });
  const rediger_ = () => {
    setRedaction(true);
    return rediger(reunion)
      .then(() => lue.reload())
      .finally(() => setRedaction(false));
  };
  const actions: Action[] = [
    { id: "renommer", label: "Renommer…", onPress: renommer },
    { id: "docx", label: "Exporter en Word…", onPress: () => exporter(reunion, "docx"), ...rienAExporter },
    { id: "pdf", label: "Exporter en PDF…", onPress: () => exporter(reunion, "pdf"), ...rienAExporter },
    { id: "md", label: "Exporter en Markdown…", onPress: () => exporter(reunion, "md"), ...rienAExporter },
    {
      id: "separer",
      label: "Séparer les voix de nouveau",
      onPress: () => meetings.diarize(reunion.id).then(() => lue.reload()),
      ...(occupee ? { disabledReason: "Un traitement est déjà en cours." } : {}),
    },
    {
      id: "supprimer",
      label: "Supprimer…",
      danger: true,
      confirm: {
        title: `Supprimer « ${reunion.title} » ?`,
        message: "L’enregistrement et sa transcription partent à la corbeille.",
        confirmLabel: "Supprimer",
      },
      onPress: () => meetings.remove(reunion.id),
      ...(reunion.status === "recording" ? { disabledReason: "Arrêtez d’abord l’enregistrement." } : {}),
    },
  ];

  const enDirect: DetailSection[] =
    reunion.status === "recording" || reunion.status === "importing" || reunion.status === "diarizing"
      ? [
          {
            id: "direct",
            title: reunion.status === "recording" ? "Enregistrement" : ETATS[reunion.status].label,
            fields: niveau
              ? [{ id: "ecoule", label: "Durée", value: niveau.elapsedMs, type: "duration", durationUnit: "ms" }]
              : [],
            content:
              reunion.status === "recording" ? (
                <Stack gap={8}>
                  <ProgressBar label="Micro" value={volume(niveau?.mic)} showValue={false} tone="running" />
                  {niveau?.system !== undefined ? (
                    <ProgressBar
                      label="Son de l’ordinateur"
                      value={volume(niveau.system)}
                      showValue={false}
                      tone="running"
                    />
                  ) : null}
                </Stack>
              ) : reunion.status === "diarizing" ? (
                <ProgressBar
                  label="Séparation des voix"
                  value={avancement === undefined ? undefined : Math.round(avancement * 100)}
                  tone="running"
                />
              ) : (
                <ProgressBar label="Lecture du fichier" tone="running" />
              ),
          },
        ]
      : [];
  const avis = [
    reunion.error,
    ...(reunion.notice?.split("\n") ?? []),
    direct.error ? message(direct.error) : null,
  ].filter(Boolean) as string[];
  const sections: DetailSection[] = [
    {
      id: "reunion",
      title: "Réunion",
      fields: [
        { id: "date", label: "Date", value: reunion.createdAt, type: "datetime" },
        { id: "duree", label: "Durée", value: reunion.durationMs, type: "duration", durationUnit: "ms" },
      ],
    },
    ...enDirect,
    ...(avis.length
      ? [
          {
            id: "avis",
            title: "À savoir",
            summary: { label: String(avis.length), tone: reunion.error ? "danger" : "warning" } as const,
            content: (
              <Stack gap={8}>
                {avis.map((texte) => (
                  <Alert key={texte} tone={texte === reunion.error ? "danger" : "warning"}>
                    {texte}
                  </Alert>
                ))}
              </Stack>
            ),
          },
        ]
      : []),
    {
      id: "compte-rendu",
      title: "Compte rendu",
      empty: aDuTexte ? "Pas encore de compte rendu." : "Le compte rendu se rédige à partir de la transcription.",
      actions: [
        {
          id: "rediger",
          label: reunion.summary ? "Rédiger de nouveau" : "Rédiger le compte rendu",
          onPress: rediger_,
          ...(aDuTexte ? {} : { disabledReason: "La réunion n’a pas encore de transcription." }),
          ...(redaction ? { isDisabled: true } : {}),
        },
      ],
      content: redaction ? (
        <ProgressBar label="Rédaction du compte rendu" tone="running" />
      ) : reunion.summary ? (
        <CompteRendu reunion={reunion} />
      ) : undefined,
    },
    {
      id: "locuteurs",
      title: "Locuteurs",
      summary: reunion.speakers.length ? String(reunion.speakers.length) : undefined,
      empty: occupee ? "Les voix se séparent à la fin de l’enregistrement." : "Aucune voix séparée.",
      content: reunion.speakers.length ? (
        <List
          label="Locuteurs"
          dividers={false}
          selectionMode="none"
          items={reunion.speakers.map((locuteur) => ({
            id: String(locuteur.speaker),
            title: locuteur.name,
            subtitle: locuteur.voice ? "Voix reconnue" : locuteur.named ? "Nommé" : "À nommer",
            meta: horloge(locuteur.speechMs),
          }))}
          itemActions={(element) => {
            const locuteur = reunion.speakers.find((un) => String(un.speaker) === element.id);
            return locuteur
              ? [
                  {
                    icon: <Mic size={16} aria-hidden="true" />,
                    label: `Nommer ${element.title}`,
                    onPress: () => nommer(locuteur),
                  },
                ]
              : [];
          }}
        />
      ) : undefined,
    },
    {
      id: "transcription",
      title: "Transcription",
      summary: aDuTexte ? String(reunion.segments.length) : undefined,
      empty:
        reunion.status === "recording"
          ? "Les premières phrases arrivent dans quelques secondes."
          : "Aucune parole transcrite.",
      content: aDuTexte ? <Transcription reunion={reunion} /> : undefined,
    },
  ];

  return (
    <Drawer
      header={{
        title: reunion.title,
        status: ETATS[reunion.status],
        actions,
      }}
      sections={sections}
      hasError={Boolean(lue.error)}
      onRetry={lue.reload}
      onActionError={(action, erreur) => notifyActionError(action, erreur)}
    />
  );
}

export default function Reunion() {
  const selection = useSelection<{ id: string } | null>();
  // Sans réunion choisie, le panneau n’existe pas (la page le ferme) : rien à dessiner.
  if (!selection?.id) return null;
  return <Fiche key={selection.id} id={selection.id} />;
}
