// Recette : ListDetail
import { useState } from "react";
import { ArrowUp, ExternalLink, RefreshCw, X } from "lucide-react";
import { notifyActionError, useAlfredState } from "@alfred/sdk";
import { IconButton, List, ListPage, Select, Skeleton, Stack, Text, Workspace, type ListPageColumn } from "socle-ui";
import type { MrResume } from "../lib/types";
import { Quand, Trait, ouvrirLien } from "../lib/vues-commun";
import { BoutonsMergeRequest, ContenuFichier, VueMergeRequest } from "../lib/vues-glab";

interface Projet {
  chemin: string;
  nom: string;
  description: string | null;
  brancheDefaut: string | null;
  majLe: string | null;
  ticketsOuverts: number;
  etoiles: number;
  visibilite: string;
  url: string;
}
type Ligne = Projet & { id: string; groupe: string };

const VISIBILITES = {
  private: { label: "Privé", tone: "neutral" as const },
  internal: { label: "Interne", tone: "info" as const },
  public: { label: "Public", tone: "success" as const },
};

const COLONNES: ListPageColumn<Ligne>[] = [
  { id: "nom", label: "Projet" },
  { id: "groupe", label: "Groupe" },
  { id: "description", label: "Description" },
  { id: "brancheDefaut", label: "Branche", type: "code" },
  { id: "visibilite", label: "Visibilité", type: "status", statuses: VISIBILITES },
  { id: "ticketsOuverts", label: "Tickets", type: "number" },
  { id: "majLe", label: "Dernière activité", type: "relative" },
];

type Onglet = { id: string; type: "projet"; projet: string } | { id: string; type: "mr"; projet: string; iid: number };

function Depot({ projet, ouvrirMr }: { projet: Projet; ouvrirMr: (iid: number) => void }) {
  const [ref, setRef] = useState(projet.brancheDefaut ?? "");
  const [dossier, setDossier] = useState("");
  const [fichier, setFichier] = useState<string | null>(null);
  const params = { projet: projet.chemin };
  const branches = useAlfredState<{ branches: { nom: string; defaut: boolean }[] }>("branches", { params });
  const fichiers = useAlfredState<{ fichiers: { nom: string; chemin: string; type: "dossier" | "fichier" }[] }>("fichiers", {
    params: { projet: projet.chemin, ref, chemin: dossier },
  });
  const liste = fichiers.data?.fichiers ?? [];
  const readme = !fichier ? liste.find((f) => f.type === "fichier" && f.nom.toLowerCase() === "readme.md")?.chemin ?? null : null;
  const aLire = fichier ?? readme;
  const lu = useAlfredState<{ contenu: string; binaire: boolean }>(aLire ? "fichier" : null, { params: { projet: projet.chemin, ref, chemin: aLire } });
  const mrs = useAlfredState<{ mergeRequests: MrResume[] }>("merge-requests", { params });
  const commits = useAlfredState<{ commits: { sha: string; titre: string; auteur: string | null; date: string | null }[] }>("commits", {
    params: { projet: projet.chemin, ref },
  });
  const options = (branches.data?.branches ?? []).map((b) => ({ id: b.nom, label: b.defaut ? `${b.nom} (par défaut)` : b.nom }));
  if (ref && !options.some((o) => o.id === ref)) options.unshift({ id: ref, label: ref });

  return (
    <Stack padding={24} gap={24}>
      <Stack gap={8}>
        <Text size="meta" tone="muted">{projet.chemin}</Text>
        <Text size="title" weight="strong">{projet.nom}</Text>
        {projet.description ? <Text tone="muted">{projet.description}</Text> : null}
      </Stack>
      <Stack direction="row" gap={12} align="end">
        <Select
          label="Branche"
          isRequired
          options={options}
          value={ref || null}
          onChange={(id) => {
            setRef(id ?? "");
            setDossier("");
            setFichier(null);
          }}
        />
        {dossier ? (
          <IconButton
            icon={<ArrowUp size={16} />}
            label="Dossier parent"
            onPress={() => {
              setDossier(dossier.split("/").slice(0, -1).join("/"));
              setFichier(null);
            }}
          />
        ) : null}
      </Stack>
      <Text weight="strong">{dossier ? `Fichiers de ${dossier}` : "Fichiers"}</Text>
      <List
        label={`Fichiers de ${dossier || "la racine"}`}
        items={liste.map((f) => ({ id: f.chemin, title: f.type === "dossier" ? `${f.nom}/` : f.nom, meta: f.type === "dossier" ? "Dossier" : undefined }))}
        selectionMode="single"
        selectedKeys={fichier ? [fichier] : []}
        onSelectionChange={(cles: Iterable<string | number>) => {
          const id = [...cles][0];
          const f = liste.find((x) => x.chemin === id);
          if (!f) return;
          if (f.type === "dossier") {
            setDossier(f.chemin);
            setFichier(null);
          } else setFichier(f.chemin);
        }}
      />
      {aLire ? (
        <Stack gap={12}>
          <Stack direction="row" gap={8} align="center" justify="between">
            <Text weight="strong">{aLire}</Text>
            {fichier ? <IconButton icon={<X size={16} />} label="Fermer le fichier" onPress={() => setFichier(null)} /> : null}
          </Stack>
          {lu.data ? <ContenuFichier chemin={aLire} contenu={lu.data.contenu} binaire={lu.data.binaire} /> : <Skeleton width="80%" height={16} />}
        </Stack>
      ) : null}
      <Trait />
      <Stack gap={8}>
        <Text weight="strong">{`Merge requests ouvertes (${mrs.data?.mergeRequests.length ?? "…"})`}</Text>
        <List
          label="Merge requests ouvertes"
          lines="two"
          items={(mrs.data?.mergeRequests ?? []).map((m) => ({
            id: String(m.iid),
            title: `!${m.iid} ${m.titre}`,
            subtitle: `${m.auteur ?? "—"} · ${m.source} → ${m.cible}`,
            status: m.brouillon ? { label: "Brouillon", tone: "pending" as const } : { label: "Ouverte", tone: "info" as const },
          }))}
          selectionMode="none"
          onAction={(id: string | number) => ouvrirMr(Number(id))}
        />
      </Stack>
      <Stack gap={8}>
        <Text weight="strong">Derniers commits</Text>
        <List
          label="Derniers commits"
          items={(commits.data?.commits ?? []).slice(0, 10).map((c) => ({
            id: c.sha,
            title: c.titre,
            subtitle: `${c.sha} · ${c.auteur ?? "—"}`,
            meta: <Quand date={c.date} />,
          }))}
          selectionMode="none"
        />
      </Stack>
    </Stack>
  );
}

export default function Depots() {
  const projets = useAlfredState<{ projets: Projet[] }>("projets");
  const [onglets, setOnglets] = useState<Onglet[]>([]);
  const [actif, setActif] = useState<string | null>(null);

  const lignes: Ligne[] | undefined = projets.data?.projets.map((p) => ({
    ...p,
    id: p.chemin,
    groupe: p.chemin.split("/").slice(0, -1).join("/"),
  }));
  const ajouter = (o: Onglet) => {
    setOnglets((l) => (l.some((x) => x.id === o.id) ? l : [...l, o]));
    setActif(o.id);
  };
  const fermer = (id: string) => {
    const reste = onglets.filter((o) => o.id !== id);
    setOnglets(reste);
    if (actif === id) setActif(reste[reste.length - 1]?.id ?? null);
  };
  const courant = onglets.find((o) => o.id === actif) ?? null;
  const projetCourant = courant ? projets.data?.projets.find((p) => p.chemin === courant.projet) : undefined;

  return (
    <Workspace id="glab-depots">
      <Workspace.Zone placement="center" label="Projets" header={false}>
        <ListPage<Ligne>
          title="Dépôts GitLab"
          description="Vos projets, du plus récemment actif au moins actif"
          rows={lignes}
          columns={COLONNES}
          pagination={{ mode: "pages", pageSize: 25, pageSizes: true }}
          itemName={{ one: "projet", other: "projets" }}
          selectedId={courant?.type === "projet" ? courant.projet : null}
          onSelect={(l) => (l ? ajouter({ id: `projet:${l.chemin}`, type: "projet", projet: l.chemin }) : setActif(null))}
          onOpen={(l) => ajouter({ id: `projet:${l.chemin}`, type: "projet", projet: l.chemin })}
          search={{ label: "les projets" }}
          filters={[
            { id: "groupe", label: "Groupe", allLabel: "Tous les groupes", options: [...new Set((lignes ?? []).map((l) => l.groupe))].map((g) => ({ id: g, label: g })) },
            { id: "visibilite", label: "Visibilité", allLabel: "Toutes visibilités", options: Object.entries(VISIBILITES).map(([id, v]) => ({ id, label: v.label })) },
          ]}
          empty={{ title: "Aucun projet", description: "Reliez votre compte avec « glab auth login » sur ce poste." }}
          actions={[{ id: "actualiser", kind: "refresh", label: "Actualiser", icon: <RefreshCw size={16} />, onPress: projets.refresh }]}
          isLoading={projets.refreshing}
          hasError={Boolean(projets.error)}
          updatedAt={projets.checkedAt}
          onRetry={() => void projets.refresh()}
          onActionError={notifyActionError}
        />
      </Workspace.Zone>
      {courant ? (
        <Workspace.Zone
          placement="right"
          label="Éléments ouverts"
          display="fixed"
          defaultSize={640}
          tabs={onglets.map((o) => ({
            id: o.id,
            label: o.type === "projet" ? o.projet.split("/").pop() ?? o.projet : `!${o.iid}`,
            closable: true,
          }))}
          selectedTab={courant.id}
          onTabChange={(id) => setActif(String(id))}
          onTabClose={(id) => fermer(String(id))}
          actions={
            courant.type === "mr" ? (
              <BoutonsMergeRequest projet={courant.projet} iid={courant.iid} />
            ) : (
              <IconButton icon={<ExternalLink size={16} />} label="Ouvrir dans GitLab" onPress={() => ouvrirLien(projetCourant?.url)} />
            )
          }
        >
          {courant.type === "mr" ? (
            <VueMergeRequest key={courant.id} projet={courant.projet} iid={courant.iid} />
          ) : projetCourant ? (
            <Depot
              key={courant.id}
              projet={projetCourant}
              ouvrirMr={(iid) => ajouter({ id: `mr:${courant.projet}:${iid}`, type: "mr", projet: courant.projet, iid })}
            />
          ) : null}
        </Workspace.Zone>
      ) : null}
    </Workspace>
  );
}
