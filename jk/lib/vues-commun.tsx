import type { ReactNode } from "react";
import { ExternalLink, RefreshCw } from "lucide-react";
import { notifyActionError, shell } from "@alfred/sdk";
import { Alert, Avatar, Badge, DescriptionList, FormattedValue, IconButton, Separator, Skeleton, Stack, Text } from "socle-ui";
import { Markdown } from "socle-ui/markdown";
import type { Commentaire } from "./types";

type Ton = "neutral" | "pending" | "info" | "success" | "warning" | "danger" | "running";

export interface Lecture {
  data?: unknown;
  loading: boolean;
  refreshing: boolean;
  error?: Error;
  checkedAt?: Date;
  refresh: () => Promise<void>;
}

export const ouvrirLien = (url: string | null | undefined) => {
  if (url) void shell.openExternal(url).catch((e: unknown) => notifyActionError({ id: "ouvrir", label: "Ouvrir" }, e));
};

// Boutons de l’en-tête d’une zone : ouvrir chez le service, relire.
export function BoutonsElement({ url, lecture, service }: { url?: string | null; lecture?: Lecture; service: string }) {
  return (
    <Stack direction="row" gap={4}>
      {lecture ? (
        <IconButton icon={<RefreshCw size={16} />} label="Actualiser" isPending={lecture.refreshing} onPress={() => void lecture.refresh()} />
      ) : null}
      <IconButton
        icon={<ExternalLink size={16} />}
        label={`Ouvrir dans ${service}`}
        isDisabled={!url}
        onPress={() => ouvrirLien(url)}
      />
    </Stack>
  );
}

// En-tête d’un élément ouvert : repère, titre, états.
export function EnTete({ repere, titre, badges }: { repere: string; titre?: string; badges?: { label: string; tone: Ton }[] }) {
  return (
    <Stack gap={8}>
      <Text size="meta" tone="muted">{repere}</Text>
      {titre ? <Text size="title" weight="strong">{titre}</Text> : <Skeleton width="70%" height={24} />}
      {badges && badges.length > 0 ? (
        <Stack direction="row" gap={8} wrap>
          {badges.map((b, i) => (
            <Badge key={`${b.label}-${i}`} tone={b.tone}>{b.label}</Badge>
          ))}
        </Stack>
      ) : null}
    </Stack>
  );
}

export function Faits({ items }: { items: { label: string; value: ReactNode }[] }) {
  return <DescriptionList label="Informations" items={items} />;
}

export const Personne = ({ nom }: { nom: string | null | undefined }) =>
  nom ? (
    <Stack direction="row" gap={8} align="center">
      <Avatar name={nom} size="sm" />
      <Text>{nom}</Text>
    </Stack>
  ) : (
    <Text tone="muted">Personne</Text>
  );

export const Quand = ({ date }: { date: string | null | undefined }) =>
  date ? <FormattedValue type="relative" value={date} /> : <Text tone="muted">—</Text>;

export function Texte({ markdown, vide }: { markdown: string | null | undefined; vide: string }) {
  return markdown && markdown.trim() ? <Markdown>{markdown}</Markdown> : <Text tone="muted">{vide}</Text>;
}

export function Commentaires({ liste }: { liste: Commentaire[] }) {
  return (
    <Stack gap={16}>
      <Text weight="strong">{liste.length === 0 ? "Aucun commentaire" : liste.length === 1 ? "1 commentaire" : `${liste.length} commentaires`}</Text>
      {liste.map((c, i) => (
        <Stack key={i} gap={8}>
          <Stack direction="row" gap={8} align="center">
            <Avatar name={c.auteur || "?"} size="sm" />
            <Text weight="medium">{c.auteur || "Inconnu"}</Text>
            <Text size="meta" tone="muted">
              <Quand date={c.date} />
            </Text>
          </Stack>
          <Markdown>{c.texte}</Markdown>
        </Stack>
      ))}
    </Stack>
  );
}

// Un élément ouvert : en-tête, puis le corps qui attend sa donnée.
export function Element({ lecture, children, enTete }: { lecture: Lecture; enTete: ReactNode; children: ReactNode }) {
  return (
    <Stack padding={24} gap={24}>
      {enTete}
      {lecture.error ? (
        <Alert tone={lecture.data ? "warning" : "danger"} action={{ label: "Réessayer", onPress: () => void lecture.refresh() }}>
          {lecture.data ? "Lecture impossible : les informations affichées peuvent être anciennes." : `Lecture impossible : ${lecture.error.message}`}
        </Alert>
      ) : null}
      {lecture.data ? (
        children
      ) : lecture.error ? null : (
        <Stack gap={12}>
          <Skeleton width="100%" height={16} />
          <Skeleton width="90%" height={16} />
          <Skeleton width="60%" height={16} />
        </Stack>
      )}
    </Stack>
  );
}

export const Trait = () => <Separator />;
