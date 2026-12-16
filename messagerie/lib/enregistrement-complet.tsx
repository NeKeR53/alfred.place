// Un enregistrement lu en entier (parties, direct, voix, analyses) et ses blocs, partagés par la page Enregistrements
// et par l’onglet Enregistrement d’une réunion du calendrier.
//
// Chargement : les parties et les analyses se lisent dans la base et le cœur d’Alfred ; les passages transcrits
// s’ajoutent en direct sans relecture.
import { db, type MeetingDetail, useAlfredState, useAsync, useMeetingsLive } from "@alfred/sdk";
import { useState } from "react";
import { Alert, Badge, EmptyState, FormattedValue, ProgressBar, Skeleton, Stack, Text, useOpenForm } from "socle-ui";
import { estExemple, lirePartie } from "./enregistrement-exemple";
import { Analyses, Prise } from "./enregistrement-ouvert";
import { analyser, ETATS, listerAnalyses, listerEnregistrements, message, paragraphes, personnes, TYPES_ANALYSE, volume } from "./enregistrements";
import { BarreLecture, useLecteur } from "./lecteur";
import { formulaireMail } from "./mails";
import type { Agenda } from "./types";

type Passage = MeetingDetail["segments"][number];

/** `cle` change quand une partie s’ajoute ailleurs (reprise depuis le calendrier) : l’enregistrement se relit. */
export function useEnregistrement(id: string, cle = "") {
  const openForm = useOpenForm();
  const enregistrement = useAsync(async () => (await listerEnregistrements()).find((e) => e.id === id) ?? null, [id, cle]);
  const e = enregistrement.data;
  const parties = useAsync(
    () => (e ? Promise.all(e.parties.map((p) => lirePartie(p, e.creeLe))) : Promise.resolve([] as MeetingDetail[])),
    [e?.parties.join(",") ?? ""],
  );
  const analyses = useAsync(() => listerAnalyses(id), [id]);
  const agenda = useAlfredState<Agenda>(e?.evenementId ? "evenements" : null, { params: { jours: 2 } });
  const [arrives, setArrives] = useState<Record<string, Passage[]>>({});
  const [enAnalyse, setEnAnalyse] = useState(false);
  const direct = useMeetingsLive((evenement) => {
    if (!e) return;
    const p = evenement.payload;
    if (evenement.name === "segment" && p?.id && p.segment && e.parties.includes(p.id)) {
      const { id: partie, segment } = p;
      setArrives((avant) => ({ ...avant, [partie]: [...(avant[partie] ?? []), segment] }));
    } else if (evenement.name === "changed") {
      if ((!p?.id || e.parties.includes(p.id)) && p?.progress === undefined) {
        parties.reload();
        setArrives({});
      }
    }
  });

  // Les parties lues, et les passages arrivés depuis.
  const lues: MeetingDetail[] = (parties.data ?? []).map((p) => {
    const connus = new Set(p.segments.map((s) => s.idx));
    return { ...p, segments: [...p.segments, ...(arrives[p.id] ?? []).filter((s) => !connus.has(s.idx))] };
  });
  const lecteur = useLecteur(lues);
  const derniere = lues[lues.length - 1];
  const niveau = derniere ? direct.levels[derniere.id] : undefined;
  const texte = paragraphes(lues);

  const nouvelleAnalyse = (avant?: () => void) =>
    openForm({
      title: "Nouvelle analyse",
      description: "Alfred lit toute la transcription de la réunion, reprises comprises.",
      fields: [
        {
          type: "select",
          name: "type",
          label: "Analyse",
          isRequired: true,
          defaultValue: "compte-rendu",
          options: TYPES_ANALYSE.map((t) => ({ id: t.id, label: t.label })),
        },
        {
          type: "textarea",
          name: "demande",
          label: "Précision",
          description: "Facultatif : « insiste sur le budget », « quelles questions reste-t-il ? ».",
          minRows: 2,
        },
      ],
      submitLabel: "Analyser",
      onSubmit: async (v) => {
        if (!e) return;
        avant?.();
        setEnAnalyse(true);
        try {
          await analyser(e, lues, String(v.type ?? "compte-rendu"), String(v.demande ?? ""));
          analyses.reload();
        } finally {
          setEnAnalyse(false);
        }
      },
    });

  const reunion = agenda.data?.evenements.find((x) => x.id === e?.evenementId);
  const ecrireMail = (contenu: string) =>
    formulaireMail(openForm, {
      titre: "Mail de suivi",
      a: reunion ? reunion.participants.filter((p) => p.email !== agenda.data?.moi).map((p) => p.email).join(", ") : "",
      objet: `Suivi : ${e?.titre ?? "réunion"}`,
      corps: contenu,
    });

  return {
    e,
    texte,
    lecteur,
    derniere,
    analyses,
    enAnalyse,
    nouvelleAnalyse,
    ecrireMail,
    enregistre: derniere?.status === "recording",
    exemple: lues.some((p) => estExemple(p.id)),
    gens: personnes(lues),
    micro: volume(niveau?.mic),
    dureeMs: lues.slice(0, -1).reduce((t, p) => t + p.durationMs, 0) + Math.max(derniere?.durationMs ?? 0, niveau?.elapsedMs ?? 0),
    avis: [...lues.flatMap((p) => [p.error, ...(p.notice?.split("\n") ?? [])]), direct.error ? message(direct.error) : null].filter(
      Boolean,
    ) as string[],
    erreur: enregistrement.error ?? parties.error,
    partiesLues: parties.data !== undefined,
    relit: parties.refreshing && parties.data !== undefined,
    rechargerParties: parties.reload,
    recharger: () => {
      enregistrement.reload();
      parties.reload();
    },
  };
}

export type EnregistrementLu = ReturnType<typeof useEnregistrement>;

/** L’état, la date, la durée, les voix ; puis le micro pendant l’enregistrement, la réécoute ensuite. */
export function Resume({ r }: { r: EnregistrementLu }) {
  return (
    <>
      <Stack direction="row" gap={12} align="center" wrap>
        {r.derniere ? <Badge tone={ETATS[r.derniere.status].tone}>{ETATS[r.derniere.status].label}</Badge> : null}
        <Text size="meta" tone="muted">
          <FormattedValue type="datetime" value={r.e?.creeLe ?? null} />
        </Text>
        <Text size="meta" tone="muted">
          <FormattedValue type="duration" durationUnit="ms" value={r.dureeMs} />
        </Text>
        <Text size="meta" tone="muted">{`${r.gens.length} personne${r.gens.length > 1 ? "s" : ""}`}</Text>
      </Stack>
      {r.enregistre ? <ProgressBar label="Micro" value={r.micro} showValue={false} tone="running" /> : <BarreLecture lecteur={r.lecteur} />}
      {r.erreur ? (
        <Alert tone="danger" title="L’enregistrement n’a pas pu être lu" action={{ label: "Réessayer", onPress: r.recharger }}>
          {message(r.erreur)}
        </Alert>
      ) : null}
      {r.avis.map((t) => (
        <Alert key={t} tone="warning">
          {t}
        </Alert>
      ))}
    </>
  );
}

export function Transcription({ r }: { r: EnregistrementLu }) {
  return (
    <>
      {!r.partiesLues && !r.erreur ? <Skeleton shape="rect" height={160} /> : null}
      {r.partiesLues && r.texte.length === 0 ? (
        <EmptyState
          size="compact"
          title={r.enregistre ? "À l’écoute" : "Aucune parole transcrite"}
          description={r.enregistre ? "Les premières phrases arrivent dans quelques secondes." : "Rien n’a été transcrit."}
        />
      ) : null}
      {r.texte.map((p) => (
        <Prise key={p.cle} p={p} lecteur={r.lecteur} />
      ))}
    </>
  );
}

/** Le compte rendu et les autres analyses, avec de quoi en demander une nouvelle. */
export function Recapitulatif({ r, avantAnalyse }: { r: EnregistrementLu; avantAnalyse?: () => void }) {
  return (
    <Analyses
      liste={r.analyses.data ?? []}
      erreur={r.analyses.error}
      onReessayer={r.analyses.reload}
      enCours={r.enAnalyse}
      sansTexte={r.texte.length === 0}
      onNouvelle={() => r.nouvelleAnalyse(avantAnalyse)}
      onMail={r.ecrireMail}
      onSupprimer={async (a) => {
        await db.execute("DELETE FROM messagerie_analyses WHERE id = ?", [Number(a.id)]);
        r.analyses.reload();
      }}
    />
  );
}
