// Recette : ListDetail
import { useState } from "react";
import { RefreshCw } from "lucide-react";
import { notifyActionError, useAlfredState } from "@alfred/sdk";
import { List, ListPage, Stack, Text, Workspace, type ListPageColumn } from "socle-ui";
import { STATUTS_CI, statutCi } from "../lib/statuts";
import type { JobJenkins } from "../lib/types";
import { Quand } from "../lib/vues-commun";
import { BoutonsExecution, VueExecution, useExecutions } from "../lib/vues-jk";

type Ligne = JobJenkins & { id: string; dossier: string };

const COLONNES: ListPageColumn<Ligne>[] = [
  { id: "libelle", label: "Job" },
  { id: "statut", label: "État", type: "status", statuses: STATUTS_CI },
  { id: "dossier", label: "Dossier" },
  { id: "dernierNumero", label: "N°", type: "number" },
  { id: "dernierLe", label: "Lancée", type: "relative" },
  { id: "duree", label: "Durée", type: "duration" },
];

function JobOuvert({ job }: { job: string }) {
  const executions = useExecutions(job);
  const [choisie, setChoisie] = useState<number | null>(null);
  const liste = executions.data?.executions ?? [];
  const numero = choisie ?? liste[0]?.numero ?? null;
  return (
    <Stack padding={24} gap={24}>
      <Stack gap={8}>
        <Text size="meta" tone="muted">{`Jenkins · ${job}`}</Text>
        <Text size="title" weight="strong">{job.split("/").pop() ?? job}</Text>
      </Stack>
      <Stack gap={8}>
        <Text weight="strong">Exécutions récentes</Text>
        <List
          items={liste.slice(0, 8).map((x) => ({
            id: String(x.numero),
            title: `n° ${x.numero}`,
            subtitle: x.cause ?? undefined,
            meta: <Quand date={x.debut} />,
            status: statutCi(x.statut),
          }))}
          selectionMode="single"
          label={`Exécutions de ${job}`}
          selectedKeys={numero != null ? [String(numero)] : []}
          onSelectionChange={(cles: Iterable<string | number>) => {
            const premier = [...cles][0];
            if (premier != null) setChoisie(Number(premier));
          }}
          onAction={(id: string) => setChoisie(Number(id))}
          dividers={false}
        />
      </Stack>
      {numero != null ? <VueExecution key={numero} job={job} numero={numero} avecEnTete={false} /> : null}
    </Stack>
  );
}

function BoutonsJob({ job }: { job: string }) {
  const executions = useExecutions(job);
  const numero = executions.data?.executions[0]?.numero;
  return numero != null ? <BoutonsExecution job={job} numero={numero} /> : null;
}

export default function Ci() {
  const jobs = useAlfredState<{ jobs: JobJenkins[] }>("jobs");
  const [ouverts, setOuverts] = useState<string[]>([]);
  const [actif, setActif] = useState<string | null>(null);

  const lignes: Ligne[] | undefined = jobs.data?.jobs.map((j) => ({
    ...j,
    id: j.nom,
    dossier: j.nom.split("/").slice(0, -1).join("/") || "—",
  }));
  const enEchec = lignes?.filter((l) => l.statut === "echec").length ?? 0;
  const enCours = lignes?.filter((l) => l.statut === "en-cours").length ?? 0;

  const ouvrir = (nom: string) => {
    setOuverts((o) => (o.includes(nom) ? o : [...o, nom]));
    setActif(nom);
  };
  const fermer = (nom: string) => {
    const reste = ouverts.filter((c) => c !== nom);
    setOuverts(reste);
    if (actif === nom) setActif(reste[reste.length - 1] ?? null);
  };
  const courant = actif && ouverts.includes(actif) ? actif : null;

  return (
    <Workspace id="jk-ci">
      <Workspace.Zone placement="center" label="Jobs" header={false}>
        <ListPage<Ligne>
          title="CI Jenkins"
          description="Jobs, dernière exécution et journaux"
          rows={lignes}
          columns={COLONNES}
          summary={[enEchec ? `${enEchec} en échec` : null, enCours ? `${enCours} en cours` : null]}
          pagination={{ mode: "pages", pageSize: 25, pageSizes: true }}
          itemName={{ one: "job", other: "jobs" }}
          selectedId={courant}
          onSelect={(l) => (l ? ouvrir(l.nom) : setActif(null))}
          onOpen={(l) => ouvrir(l.nom)}
          search={{ label: "les jobs" }}
          filters={[
            { id: "statut", label: "État", allLabel: "Tous les états", options: Object.entries(STATUTS_CI).map(([id, s]) => ({ id, label: s.label })) },
            { id: "dossier", label: "Dossier", allLabel: "Tous les dossiers", options: [...new Set((lignes ?? []).map((l) => l.dossier))].map((d) => ({ id: d, label: d })) },
          ]}
          empty={{ title: "Aucun job", description: "Reliez votre serveur Jenkins avec « jk auth login » sur ce poste." }}
          actions={[{ id: "actualiser", kind: "refresh", label: "Actualiser", icon: <RefreshCw size={16} />, onPress: jobs.refresh }]}
          isLoading={jobs.refreshing}
          hasError={Boolean(jobs.error)}
          updatedAt={jobs.checkedAt}
          onRetry={() => void jobs.refresh()}
          onActionError={notifyActionError}
        />
      </Workspace.Zone>
      {courant ? (
        <Workspace.Zone
          placement="right"
          label="Jobs ouverts"
          display="fixed"
          defaultSize={640}
          tabs={ouverts.map((n) => ({ id: n, label: n.split("/").slice(-2).join(" · "), closable: true }))}
          selectedTab={courant}
          onTabChange={(id) => setActif(String(id))}
          onTabClose={(id) => fermer(String(id))}
          actions={<BoutonsJob job={courant} />}
        >
          <JobOuvert key={courant} job={courant} />
        </Workspace.Zone>
      ) : null}
    </Workspace>
  );
}

