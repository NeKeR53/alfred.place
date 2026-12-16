// Le mail ouvert dans le panneau de droite : l’en-tête du panneau porte son objet, puis ses gestes en icônes ; dessous,
// l’expéditeur, les destinataires, la date et le message.
import { shell, useAlfredState } from "@alfred/sdk";
import { Archive, ArchiveRestore, Forward, MailOpen, Mail as MailFerme, Reply, ReplyAll, Star, StarOff, Trash2, WandSparkles } from "lucide-react";
import { Alert, DescriptionList, EmptyState, FormattedValue, HtmlContent, type OpenFormFunction, Separator, Skeleton, Stack, useOpenForm } from "socle-ui";
import { type Geste, Icones } from "./boutons";
import { ICONE, modifier, repondre, repondreAvecAlfred } from "./mails";
import { adresse, type Mail, MOI, nom, type ResumeMail } from "./types";

/** Ranger un mail : Archiver et Supprimer, les deux toujours visibles (liste et mail ouvert). */
export function rangement(mail: ResumeMail): Geste[] {
  const corbeille = mail.dossier === "corbeille";
  return [
    corbeille || mail.dossier === "archives"
      ? { id: "restaurer", label: "Remettre en réception", icon: <ArchiveRestore {...ICONE} />, onPress: () => modifier([mail.id], "restaurer") }
      : { id: "archiver", label: "Archiver", icon: <Archive {...ICONE} />, onPress: () => modifier([mail.id], "archiver") },
    {
      id: "supprimer",
      label: corbeille ? "Supprimer définitivement" : "Supprimer",
      icon: <Trash2 {...ICONE} />,
      onPress: () => modifier([mail.id], "supprimer"),
      ...(corbeille
        ? { confirm: { title: `Supprimer « ${mail.objet || "ce mail"} » ?`, message: "Il ne pourra pas être récupéré.", confirmLabel: "Supprimer" } }
        : {}),
    },
  ];
}

const ouvrirLien = (url: string) => {
  if (/^(https?:|mailto:)/i.test(url)) void shell.openExternal(url);
};

function gestes(ouvrir: OpenFormFunction, mail: Mail): Geste[] {
  return [
    { id: "repondre", label: "Répondre", icon: <Reply {...ICONE} />, onPress: () => repondre(ouvrir, mail, "repondre") },
    { id: "repondre-tous", label: "Répondre à tous", icon: <ReplyAll {...ICONE} />, onPress: () => repondre(ouvrir, mail, "repondre-tous") },
    { id: "transferer", label: "Transférer", icon: <Forward {...ICONE} />, onPress: () => repondre(ouvrir, mail, "transferer") },
    ...rangement(mail),
    { id: "alfred", label: "Répondre avec Alfred", icon: <WandSparkles {...ICONE} />, onPress: () => repondreAvecAlfred(ouvrir, mail) },
    mail.suivi
      ? { id: "ne-plus-suivre", label: "Ne plus suivre", icon: <StarOff {...ICONE} />, onPress: () => modifier([mail.id], "ne-plus-suivre") }
      : { id: "suivre", label: "Suivre", icon: <Star {...ICONE} />, onPress: () => modifier([mail.id], "suivre") },
    mail.lu
      ? { id: "non-lu", label: "Marquer comme non lu", icon: <MailFerme {...ICONE} />, onPress: () => modifier([mail.id], "non-lu") }
      : { id: "lu", label: "Marquer comme lu", icon: <MailOpen {...ICONE} />, onPress: () => modifier([mail.id], "lu") },
  ];
}

/** Les noms d’une liste d’adresses, « moi » compris. */
const lisible = (texte: string) =>
  texte
    .split(",")
    .map((t) => (adresse(t) === MOI ? "moi" : nom(t)))
    .filter(Boolean)
    .join(", ");

/**
 * Les gestes du mail ouvert, en tête du panneau ; le même état que le contenu, lu une seule fois. Archivé ou supprimé,
 * il quitte la liste : la page montre alors le premier mail.
 */
export function GestesMail({ id }: { id: string }) {
  const openForm = useOpenForm();
  const mail = useAlfredState<{ mail: Mail | null }>("mail", { params: { id } }).data?.mail;
  return <Icones sujet={mail?.objet || "ce mail"} gestes={mail ? gestes(openForm, mail) : []} />;
}

export function MailOuvert({ id }: { id: string }) {
  const lu = useAlfredState<{ mail: Mail | null }>("mail", { params: { id } });
  const mail = lu.data?.mail;
  if (lu.data && !mail)
    return (
      <Stack padding={16}>
        <EmptyState size="compact" title="Mail introuvable" description="Il a peut-être été supprimé." />
      </Stack>
    );
  if (!mail)
    return (
      <Stack gap={16} padding={16}>
        {lu.error ? (
          <Alert tone="danger" title="Le mail n’a pas pu être lu" action={{ label: "Réessayer", onPress: () => void lu.refresh() }}>
            {lu.error.message}
          </Alert>
        ) : (
          <>
            <Skeleton width="60%" />
            <Skeleton shape="rect" height={220} />
          </>
        )}
      </Stack>
    );
  const expediteur = nom(mail.de);
  const courriel = adresse(mail.de);
  return (
    <Stack gap={16} padding={16}>
      {lu.error ? (
        <Alert tone="warning" action={{ label: "Réessayer", onPress: () => void lu.refresh() }}>
          Ce mail n’a pas pu être relu : c’est la dernière version connue.
        </Alert>
      ) : null}
      <DescriptionList
        label="En-tête du mail"
        items={[
          // Un long objet est coupé dans l’en-tête du panneau : il se lit en entier ici.
          ...(mail.objet.length > 45 ? [{ label: "Objet", value: mail.objet }] : []),
          { label: "De", value: courriel === expediteur.toLowerCase() ? courriel : `${expediteur} <${courriel}>` },
          { label: "À", value: lisible(mail.a) },
          ...(mail.cc ? [{ label: "Cc", value: lisible(mail.cc) }] : []),
          { label: "Envoyé le", value: <FormattedValue type="datetime" value={mail.date} /> },
        ]}
      />
      <Separator />
      <HtmlContent label={`Message de ${expediteur}`} html={mail.html} onLink={ouvrirLien} />
    </Stack>
  );
}
