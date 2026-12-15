import { useAlfredState } from "@alfred/sdk";
import { Badge, FormattedValue, List, LogViewer, Stack, Text } from "socle-ui";
import { statutCi } from "./statuts";
import type { ExecutionJenkins, ExecutionJenkinsDetail, JournalJenkins } from "./types";
import { BoutonsElement, Element, EnTete, Faits, Quand, Trait, type Lecture } from "./vues-commun";

export const useExecution = (job: string, numero: number) =>
  useAlfredState<ExecutionJenkinsDetail>("jk/execution", { params: { job, numero } });
export const useExecutions = (job: string | null) =>
  useAlfredState<{ job: string; executions: ExecutionJenkins[] }>(job ? "jk/executions" : null, { params: { job } });
const useJournal = (job: string, numero: number) => useAlfredState<JournalJenkins>("jk/journal", { params: { job, numero } });

const dernier = (chemin: string) => chemin.split("/").pop() ?? chemin;

export function JournalJenkinsVue({ job, numero }: { job: string; numero: number }) {
  const j = useJournal(job, numero);
  return (
    <LogViewer
      label={`Journal de ${dernier(job)} n° ${numero}`}
      lines={j.data ? j.data.texte.split("\n") : undefined}
      loading={j.loading}
      live={Boolean(j.data?.enCours)}
      levels
      defaultErrorsOpen={j.data ? !j.data.enCours : false}
      timestamps={false}
      status={j.data?.tronque ? "Début du journal coupé" : undefined}
    />
  );
}

export function VueExecution({ job, numero, avecEnTete = true }: { job: string; numero: number; avecEnTete?: boolean }) {
  const e = useExecution(job, numero);
  const d = e.data;
  const s = statutCi(d?.statut);
  return (
    <Element
      lecture={e as Lecture}
      enTete={
        avecEnTete ? (
          <EnTete repere={`Jenkins · ${job}`} titre={`Exécution n° ${numero}`} badges={d ? [{ label: s.label, tone: s.tone }] : []} />
        ) : (
          <Stack direction="row" gap={8} align="center">
            <Text weight="strong">{`Exécution n° ${numero}`}</Text>
            {d ? <Badge tone={s.tone}>{s.label}</Badge> : null}
          </Stack>
        )
      }
    >
      {d ? (
        <Stack gap={24}>
          <Faits
            items={[
              { label: "Début", value: <Quand date={d.debut} /> },
              { label: "Durée", value: d.duree != null ? <FormattedValue type="duration" value={d.duree} /> : <Text tone="muted">En cours</Text> },
              { label: "Déclenchée par", value: <Text>{d.cause ?? "—"}</Text> },
              ...d.parametres.map((p) => ({ label: p.nom, value: <Text>{p.valeur}</Text> })),
            ]}
          />
          {d.etapes.length > 0 ? (
            <Stack gap={8}>
              <Text weight="strong">Étapes</Text>
              <List
                items={d.etapes.map((et, i) => ({
                  id: `${i}`,
                  title: et.nom,
                  meta: et.duree != null ? `${Math.round(et.duree)} s` : undefined,
                  status: statutCi(et.statut),
                }))}
                selectionMode="none"
                dividers={false}
              />
            </Stack>
          ) : null}
          <Trait />
          <JournalJenkinsVue job={job} numero={numero} />
        </Stack>
      ) : null}
    </Element>
  );
}

export function BoutonsExecution({ job, numero }: { job: string; numero: number }) {
  const e = useExecution(job, numero);
  return <BoutonsElement url={e.data?.url} lecture={e as Lecture} service="Jenkins" />;
}
