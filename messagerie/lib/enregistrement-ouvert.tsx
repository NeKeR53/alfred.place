// Les morceaux d’un enregistrement ouvert : une prise de parole, les analyses, les personnes reconnues.
import { meetings, playVoiceSample } from "@alfred/sdk";
import { Mail, Pencil, Play, Plus, Trash2, Volume2 } from "lucide-react";
import { Alert, Avatar, EmptyState, FormattedValue, IconButton, ProgressBar, Separator, Stack, Text } from "socle-ui";
import { Markdown } from "socle-ui/markdown";
import { Barre, Icones } from "./boutons";
import { type Analyse, type Paragraphe, type personnes, TYPES_ANALYSE } from "./enregistrements";
import { heure } from "./heure";
import type { Lecteur } from "./lecteur";
import { ICONE } from "./mails";

type Personne = ReturnType<typeof personnes>[number];

/** Une prise de parole : qui, à quelle heure, tout ce qu’il dit ; le bouton réécoute à partir de là. */
export function Prise({ p, lecteur }: { p: Paragraphe; lecteur: Lecteur }) {
  return (
    <Stack gap={4}>
      <Stack direction="row" gap={8} align="center">
        <Text weight="strong">{p.qui || "Voix à identifier"}</Text>
        <Text size="meta" tone="muted">
          {heure(p.heure)}
        </Text>
        {lecteur.raison ? null : (
          <IconButton icon={<Play {...ICONE} />} label={`Réécouter à partir de ${heure(p.heure)}`} onPress={() => lecteur.jouer(p.depuisMs)} />
        )}
      </Stack>
      <Text>{p.texte}</Text>
    </Stack>
  );
}

export function Analyses({
  liste,
  erreur,
  onReessayer,
  enCours,
  sansTexte,
  onNouvelle,
  onMail,
  onSupprimer,
}: {
  liste: Analyse[];
  erreur: Error | undefined;
  onReessayer: () => void;
  enCours: boolean;
  sansTexte: boolean;
  onNouvelle: () => void;
  onMail: (contenu: string) => void;
  onSupprimer: (a: Analyse) => Promise<void>;
}) {
  return (
    <Stack gap={16} padding={16}>
      <Barre
        sujet="les analyses"
        gestes={[
          {
            id: "nouvelle",
            label: "Nouvelle analyse",
            icon: <Plus {...ICONE} />,
            onPress: onNouvelle,
            ...(sansTexte ? { disabledReason: "La réunion n’a pas encore de transcription." } : enCours ? { disabledReason: "Une analyse est en cours." } : {}),
          },
        ]}
      />
      {enCours ? <ProgressBar label="Alfred lit la transcription" tone="running" /> : null}
      {erreur ? (
        <Alert tone="danger" title="Les analyses n’ont pas pu être lues" action={{ label: "Réessayer", onPress: onReessayer }}>
          {erreur.message}
        </Alert>
      ) : null}
      {liste.length === 0 && !enCours && !erreur ? (
        <EmptyState size="compact" title="Aucune analyse" description="Demandez un compte rendu, une liste de tâches ou un mail de suivi." />
      ) : null}
      {liste.map((a, rang) => (
        <Stack key={a.id} gap={12}>
          {rang > 0 ? <Separator /> : null}
          <Stack direction="row" gap={8} align="center" justify="between">
            <Stack gap={0}>
              <Text weight="strong">{TYPES_ANALYSE.find((t) => t.id === a.type)?.label ?? a.titre}</Text>
              <Text size="meta" tone="muted">
                <FormattedValue type="relative" value={a.creeLe} />
              </Text>
            </Stack>
            <Icones
              sujet={a.titre}
              gestes={[
                { id: "mail", label: "Envoyer par mail", icon: <Mail {...ICONE} />, onPress: () => onMail(a.contenu) },
                {
                  id: "supprimer",
                  label: "Supprimer l’analyse",
                  icon: <Trash2 {...ICONE} />,
                  confirm: { title: `Supprimer « ${a.titre} » ?`, message: "L’analyse ne pourra pas être récupérée.", confirmLabel: "Supprimer" },
                  onPress: () => onSupprimer(a),
                },
              ]}
            />
          </Stack>
          <Markdown headingLevel={3}>{a.contenu}</Markdown>
        </Stack>
      ))}
    </Stack>
  );
}

/** Les personnes trouvées : leur temps de parole, un extrait de leur voix, et leur nom à donner ou à corriger. */
export function Personnes({
  gens,
  exemple,
  enregistre,
  onNommer,
}: {
  gens: Personne[];
  exemple: boolean;
  enregistre: boolean;
  onNommer: (g: Personne) => void;
}) {
  const inactif = exemple ? { disabledReason: "C’est un exemple." } : {};
  return (
    <Stack gap={16} padding={16}>
      {gens.length === 0 ? (
        <EmptyState
          size="compact"
          title="Aucune voix séparée"
          description={enregistre ? "Les voix apparaissent au fil de l’enregistrement." : "Alfred n’a pas distingué de voix."}
        />
      ) : null}
      {gens.map((g) => (
        <Stack key={g.nom} direction="row" gap={12} align="center" justify="between">
          <Stack direction="row" gap={12} align="center">
            <Avatar name={g.nom} />
            <Stack gap={0}>
              <Text weight="strong">{g.nom}</Text>
              <Text size="meta" tone="muted">
                {g.nomme ? "A parlé " : "À nommer, a parlé "}
                <FormattedValue type="duration" durationUnit="ms" value={g.paroleMs} />
              </Text>
            </Stack>
          </Stack>
          <Icones
            sujet={g.nom}
            gestes={[
              {
                id: "ecouter",
                label: "Écouter sa voix",
                icon: <Volume2 {...ICONE} />,
                onPress: async () => void playVoiceSample(await meetings.voiceSample(g.partie, g.locuteur)),
                ...inactif,
              },
              { id: "nommer", label: g.nomme ? "Corriger le nom" : "Donner un nom", icon: <Pencil {...ICONE} />, onPress: () => onNommer(g), ...inactif },
            ]}
          />
        </Stack>
      ))}
    </Stack>
  );
}
