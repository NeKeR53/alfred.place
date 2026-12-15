import { useState } from "react";
import { useAlfredState } from "@alfred/sdk";
import { Code, FormattedValue, LogViewer, Stack, Text } from "socle-ui";
import { statutCi, libelleEtat, tonEtat } from "./statuts";
import type { JournalJob, MrDetail, PipelineDetail, TicketGitlabDetail } from "./types";
import { BoutonsElement, Commentaires, Element, EnTete, Faits, Personne, Quand, Texte, Trait, type Lecture } from "./vues-commun";

export const useTicketGitlab = (projet: string, iid: number) => useAlfredState<TicketGitlabDetail>("ticket", { params: { projet, iid } });
export const useMergeRequest = (projet: string, iid: number) => useAlfredState<MrDetail>("merge-request", { params: { projet, iid } });
export const usePipeline = (projet: string, id: number) => useAlfredState<PipelineDetail>("pipeline", { params: { projet, id } });
export const useFichierGitlab = (projet: string, ref: string, chemin: string) =>
  useAlfredState<{ chemin: string; contenu: string; taille: number; binaire: boolean }>("fichier", { params: { projet, ref, chemin } });
const useJournalJob = (projet: string, job: number | null) =>
  useAlfredState<JournalJob>(job != null ? "journal-job" : null, { params: { projet, job } });

export function VueTicketGitlab({ projet, iid }: { projet: string; iid: number }) {
  const t = useTicketGitlab(projet, iid);
  const d = t.data;
  return (
    <Element
      lecture={t as Lecture}
      enTete={
        <EnTete
          repere={`${projet} · ticket #${iid}`}
          titre={d?.titre}
          badges={d ? [{ label: libelleEtat(d.etat), tone: tonEtat(d.etat) }, ...d.labels.map((l) => ({ label: l, tone: "neutral" as const }))] : []}
        />
      }
    >
      {d ? (
        <Stack gap={24}>
          <Faits
            items={[
              { label: "Assigné", value: <Personne nom={d.assigne} /> },
              { label: "Auteur", value: <Personne nom={d.auteur} /> },
              { label: "Créé", value: <Quand date={d.creeLe} /> },
              { label: "Mis à jour", value: <Quand date={d.majLe} /> },
            ]}
          />
          <Trait />
          <Texte markdown={d.description} vide="Pas de description." />
          <Trait />
          <Commentaires liste={d.commentaires ?? []} />
        </Stack>
      ) : null}
    </Element>
  );
}
export function BoutonsTicketGitlab({ projet, iid }: { projet: string; iid: number }) {
  const t = useTicketGitlab(projet, iid);
  return <BoutonsElement url={t.data?.url} lecture={t as Lecture} service="GitLab" />;
}

export function VueMergeRequest({ projet, iid }: { projet: string; iid: number }) {
  const mr = useMergeRequest(projet, iid);
  const d = mr.data;
  const p = d?.pipeline ? statutCi(d.pipeline.statut) : null;
  return (
    <Element
      lecture={mr as Lecture}
      enTete={
        <EnTete
          repere={`${projet} · merge request !${iid}`}
          titre={d?.titre}
          badges={
            d
              ? [
                  { label: d.brouillon ? "Brouillon" : libelleEtat(d.etat), tone: d.brouillon ? "pending" : tonEtat(d.etat) },
                  ...(p ? [{ label: `Pipeline : ${p.label.toLowerCase()}`, tone: p.tone }] : []),
                ]
              : []
          }
        />
      }
    >
      {d ? (
        <Stack gap={24}>
          <Faits
            items={[
              { label: "Auteur", value: <Personne nom={d.auteur} /> },
              { label: "Branches", value: <Text>{`${d.source} → ${d.cible}`}</Text> },
              { label: "Créée", value: <Quand date={d.creeLe} /> },
              { label: "Mise à jour", value: <Quand date={d.majLe} /> },
            ]}
          />
          <Trait />
          <Texte markdown={d.description} vide="Pas de description." />
          <Trait />
          <Commentaires liste={d.commentaires ?? []} />
        </Stack>
      ) : null}
    </Element>
  );
}
export function BoutonsMergeRequest({ projet, iid }: { projet: string; iid: number }) {
  const mr = useMergeRequest(projet, iid);
  return <BoutonsElement url={mr.data?.url} lecture={mr as Lecture} service="GitLab" />;
}

// Un pipeline : ses jobs à droite du journal, le journal du job choisi.
export function VuePipeline({ projet, id, job }: { projet: string; id: number; job?: number }) {
  const p = usePipeline(projet, id);
  const d = p.data;
  const [choisi, setChoisi] = useState<number | null>(job ?? null);
  const parDefaut = d?.jobs.find((j) => j.statut === "echec") ?? d?.jobs[d.jobs.length - 1];
  const jobCourant = choisi ?? parDefaut?.id ?? null;
  const journal = useJournalJob(projet, jobCourant);
  const s = statutCi(d?.statut);
  return (
    <Element
      lecture={p as Lecture}
      enTete={<EnTete repere={`${projet} · pipeline ${id}`} titre={d ? `Pipeline sur ${d.ref}` : undefined} badges={d ? [{ label: s.label, tone: s.tone }] : []} />}
    >
      {d ? (
        <Stack gap={24}>
          <Faits
            items={[
              { label: "Commit", value: <Code>{d.sha}</Code> },
              { label: "Lancé", value: <Quand date={d.creeLe} /> },
              { label: "Durée", value: d.duree != null ? <FormattedValue type="duration" value={d.duree} /> : <Text tone="muted">En cours</Text> },
            ]}
          />
          <LogViewer
            label={`Journal du job ${d.jobs.find((j) => j.id === jobCourant)?.nom ?? ""}`}
            lines={journal.data ? journal.data.texte.split("\n") : undefined}
            loading={journal.loading}
            live={journal.data?.statut === "en-cours"}
            levels
            timestamps={false}
            defaultErrorsOpen={journal.data?.statut === "echec"}
            status={journal.data?.tronque ? "Début du journal coupé" : undefined}
            sources={[
              {
                label: "Jobs",
                items: d.jobs.map((j) => ({
                  id: String(j.id),
                  label: `${j.etape} · ${j.nom}`,
                  meta: j.duree != null ? `${Math.round(j.duree)} s` : undefined,
                  status: statutCi(j.statut),
                })),
                selectedId: jobCourant != null ? String(jobCourant) : undefined,
                onSelect: (idJob: string) => setChoisi(Number(idJob)),
              },
            ]}
          />
        </Stack>
      ) : null}
    </Element>
  );
}
export function BoutonsPipeline({ projet, id }: { projet: string; id: number }) {
  const p = usePipeline(projet, id);
  return <BoutonsElement url={p.data?.url} lecture={p as Lecture} service="GitLab" />;
}

export function ContenuFichier({ chemin, contenu, binaire }: { chemin: string; contenu: string; binaire: boolean }) {
  if (binaire) return <Text tone="muted">Fichier binaire : ouvrez-le dans GitLab.</Text>;
  return chemin.toLowerCase().endsWith(".md") ? <Texte markdown={contenu} vide="Fichier vide." /> : <Code block label={chemin}>{contenu}</Code>;
}

export function VueFichierGitlab({ projet, ref, chemin }: { projet: string; ref: string; chemin: string }) {
  const f = useFichierGitlab(projet, ref, chemin);
  return (
    <Element lecture={f as Lecture} enTete={<EnTete repere={`${projet}${ref ? ` · ${ref}` : ""}`} titre={chemin} />}>
      {f.data ? <ContenuFichier chemin={chemin} contenu={f.data.contenu} binaire={f.data.binaire} /> : null}
    </Element>
  );
}
