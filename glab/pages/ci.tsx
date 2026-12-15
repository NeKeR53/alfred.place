// Recette : ListDetail
import { useState } from "react";
import { FolderGit2, RefreshCw } from "lucide-react";
import { notifyActionError, useAlfredState } from "@alfred/sdk";
import { ListPage, Workspace, type ListPageColumn } from "socle-ui";
import { useChoixProjet } from "../lib/choix-projet";
import { STATUTS_CI } from "../lib/statuts";
import type { PipelineResume } from "../lib/types";
import { BoutonsPipeline, VuePipeline } from "../lib/vues-glab";

type Ligne = Omit<PipelineResume, "id"> & { id: string; pid: number; numero: string; origine: string };

const SOURCES: Record<string, string> = {
  push: "Envoi de code",
  merge_request_event: "Merge request",
  schedule: "Planifié",
  web: "Lancé à la main",
  api: "API",
  trigger: "Déclencheur",
  pipeline: "Autre pipeline",
};

const COLONNES: ListPageColumn<Ligne>[] = [
  { id: "numero", label: "Pipeline", type: "code" },
  { id: "statut", label: "État", type: "status", statuses: STATUTS_CI },
  { id: "ref", label: "Branche", type: "code" },
  { id: "sha", label: "Commit", type: "code" },
  { id: "origine", label: "Origine" },
  { id: "creeLe", label: "Lancé", type: "relative" },
  { id: "duree", label: "Durée", type: "duration" },
];

export default function Ci() {
  const { projet, changer } = useChoixProjet("glab-ci-projet");
  const pipelines = useAlfredState<{ pipelines: PipelineResume[] }>(projet ? "pipelines" : null, { params: { projet } });
  const [ouverts, setOuverts] = useState<number[]>([]);
  const [actif, setActif] = useState<number | null>(null);

  const lignes: Ligne[] | undefined = projet
    ? pipelines.data?.pipelines.map((p) => ({
        ...p,
        id: String(p.id),
        pid: p.id,
        numero: String(p.id),
        origine: SOURCES[p.source] ?? p.source,
      }))
    : [];
  const ouvrir = (id: number) => {
    setOuverts((o) => (o.includes(id) ? o : [...o, id]));
    setActif(id);
  };
  const fermer = (id: number) => {
    const reste = ouverts.filter((x) => x !== id);
    setOuverts(reste);
    if (actif === id) setActif(reste[reste.length - 1] ?? null);
  };
  const courant = actif != null && ouverts.includes(actif) && projet ? actif : null;
  const tous = pipelines.data?.pipelines ?? [];
  const enEchec = tous.filter((p) => p.statut === "echec").length;
  const enCours = tous.filter((p) => p.statut === "en-cours").length;

  return (
    <Workspace id="glab-ci">
      <Workspace.Zone placement="center" label="Pipelines" header={false}>
        <ListPage<Ligne>
          title="CI GitLab"
          description={projet ? `Les 20 derniers pipelines de ${projet}` : "Aucun projet choisi"}
          rows={lignes}
          columns={COLONNES}
          pagination={{ mode: "pages", pageSize: 25, pageSizes: true }}
          itemName={{ one: "pipeline", other: "pipelines" }}
          summary={[enCours > 0 && `${enCours} en cours`, enEchec > 0 && `${enEchec} en échec`]}
          selectedId={courant != null ? String(courant) : null}
          onSelect={(l) => (l ? ouvrir(l.pid) : setActif(null))}
          onOpen={(l) => ouvrir(l.pid)}
          search={{ label: "les pipelines" }}
          filters={[
            { id: "statut", label: "État", allLabel: "Tous les états", options: Object.entries(STATUTS_CI).map(([id, s]) => ({ id, label: s.label })) },
            {
              id: "ref",
              label: "Branche",
              allLabel: "Toutes branches",
              options: [...new Set(tous.map((p) => p.ref))].map((r) => ({ id: r, label: r })),
            },
          ]}
          empty={{
            title: projet ? "Aucun pipeline" : "Aucun projet",
            description: projet ? "Ce projet n’a lancé aucun pipeline récemment." : "Choisissez un projet GitLab pour voir sa CI.",
          }}
          actions={[
            { id: "projet", label: "Changer de projet", icon: <FolderGit2 size={16} />, primary: true, onPress: changer },
            { id: "actualiser", kind: "refresh", label: "Actualiser", icon: <RefreshCw size={16} />, onPress: pipelines.refresh },
          ]}
          isLoading={pipelines.refreshing}
          hasError={Boolean(pipelines.error)}
          updatedAt={pipelines.checkedAt}
          onRetry={() => void pipelines.refresh()}
          onActionError={notifyActionError}
        />
      </Workspace.Zone>
      {courant != null && projet ? (
        <Workspace.Zone
          placement="right"
          label="Pipelines ouverts"
          display="fixed"
          defaultSize={640}
          tabs={ouverts.map((id) => ({ id: String(id), label: `Pipeline ${id}`, closable: true }))}
          selectedTab={String(courant)}
          onTabChange={(id) => setActif(Number(id))}
          onTabClose={(id) => fermer(Number(id))}
          actions={<BoutonsPipeline key={courant} projet={projet} id={courant} />}
        >
          <VuePipeline key={courant} projet={projet} id={courant} />
        </Workspace.Zone>
      ) : null}
    </Workspace>
  );
}
