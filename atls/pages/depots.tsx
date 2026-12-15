// Recette : ListDetail
import { useState } from "react";
import { ArrowUp, ExternalLink, RefreshCw, X } from "lucide-react";
import { notifyActionError, useAlfredState } from "@alfred/sdk";
import { Code, IconButton, List, ListPage, Select, Skeleton, Stack, Text, Workspace, type ListPageColumn } from "socle-ui";
import type { PullRequest } from "../lib/types";
import { Quand, Texte, Trait, ouvrirLien } from "../lib/vues-commun";
import { BoutonsPullRequest, VuePullRequest } from "../lib/vues-atls";

interface Depot {
  cle: string;
  projet: string;
  nom: string;
  url: string;
  brancheDefaut: string | null;
}
type Ligne = Depot & { id: string };

const COLONNES: ListPageColumn<Ligne>[] = [
  { id: "nom", label: "Dépôt" },
  { id: "projet", label: "Projet", type: "code" },
  { id: "brancheDefaut", label: "Branche", type: "code" },
];

type Onglet = { id: string; type: "depot"; cle: string } | { id: string; type: "pr"; projet: string; depot: string; pr: number };

function ContenuFichier({ chemin, contenu, binaire }: { chemin: string; contenu: string; binaire: boolean }) {
  if (binaire) return <Text tone="muted">Fichier binaire : ouvrez-le dans Bitbucket.</Text>;
  return chemin.toLowerCase().endsWith(".md") ? <Texte markdown={contenu} vide="Fichier vide." /> : <Code block label={chemin}>{contenu}</Code>;
}

function VueDepot({ depot, ouvrirPr }: { depot: Depot; ouvrirPr: (id: number) => void }) {
  const [ref, setRef] = useState(depot.brancheDefaut ?? "");
  const [dossier, setDossier] = useState("");
  const [fichier, setFichier] = useState<string | null>(null);
  const base = { projet: depot.projet, depot: depot.nom };
  const branches = useAlfredState<{ branches: { nom: string; defaut: boolean }[] }>("branches", { params: base });
  const fichiers = useAlfredState<{ elements: { nom: string; chemin: string; type: "dossier" | "fichier" }[] }>("fichiers", {
    params: { ...base, ref, chemin: dossier },
  });
  const liste = fichiers.data?.elements ?? [];
  const readme = !fichier ? liste.find((f) => f.type === "fichier" && f.nom.toLowerCase() === "readme.md")?.chemin ?? null : null;
  const aLire = fichier ?? readme;
  const lu = useAlfredState<{ contenu: string; binaire: boolean }>(aLire ? "fichier" : null, { params: { ...base, ref, chemin: aLire } });
  const prs = useAlfredState<{ pullRequests: PullRequest[] }>("pull-requests", { params: base });
  const commits = useAlfredState<{ commits: { id: string; court: string; message: string; auteur: string | null; date: string | null }[] }>("commits", {
    params: { ...base, ref },
  });
  const options = (branches.data?.branches ?? []).map((b) => ({ id: b.nom, label: b.defaut ? `${b.nom} (par défaut)` : b.nom }));
  if (ref && !options.some((o) => o.id === ref)) options.unshift({ id: ref, label: ref });

  return (
    <Stack padding={24} gap={24}>
      <Stack gap={8}>
        <Text size="meta" tone="muted">{`Bitbucket · ${depot.projet}`}</Text>
        <Text size="title" weight="strong">{depot.nom}</Text>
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
      {fichiers.data ? (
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
      ) : (
        <Skeleton width="60%" height={16} />
      )}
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
        <Text weight="strong">{`Pull requests ouvertes (${prs.data?.pullRequests.length ?? "…"})`}</Text>
        <List
          label="Pull requests ouvertes"
          lines="two"
          items={(prs.data?.pullRequests ?? []).map((p) => ({
            id: String(p.id),
            title: p.titre,
            subtitle: `PR ${p.id} · ${p.auteur ?? "—"} · ${p.source} → ${p.cible}`,
            status: p.relecteurs.some((r) => r.approuve) ? { label: "Approuvée", tone: "success" as const } : { label: "Ouverte", tone: "info" as const },
          }))}
          selectionMode="none"
          onAction={(id: string | number) => ouvrirPr(Number(id))}
        />
      </Stack>
      <Stack gap={8}>
        <Text weight="strong">Derniers commits</Text>
        <List
          label="Derniers commits"
          lines="two"
          items={(commits.data?.commits ?? []).slice(0, 10).map((c) => ({
            id: c.id,
            title: c.message,
            subtitle: `${c.court} · ${c.auteur ?? "—"}`,
            meta: <Quand date={c.date} />,
          }))}
          selectionMode="none"
        />
      </Stack>
    </Stack>
  );
}

export default function Depots() {
  const depots = useAlfredState<{ depots: Depot[] }>("depots", { params: { projet: "" } });
  const [onglets, setOnglets] = useState<Onglet[]>([]);
  const [actif, setActif] = useState<string | null>(null);

  const lignes: Ligne[] | undefined = depots.data?.depots.map((d) => ({ ...d, id: d.cle }));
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
  const depotCourant = courant?.type === "depot" ? depots.data?.depots.find((d) => d.cle === courant.cle) : undefined;
  const ouvrirDepot = (d: Depot) => ajouter({ id: `depot:${d.cle}`, type: "depot", cle: d.cle });

  return (
    <Workspace id="atls-depots">
      <Workspace.Zone placement="center" label="Dépôts" header={false}>
        <ListPage<Ligne>
          title="Dépôts Bitbucket"
          description="Les dépôts que vous pouvez lire"
          rows={lignes}
          columns={COLONNES}
          pagination={{ mode: "pages", pageSize: 25, pageSizes: true }}
          itemName={{ one: "dépôt", other: "dépôts" }}
          selectedId={courant?.type === "depot" ? courant.cle : null}
          onSelect={(l) => (l ? ouvrirDepot(l) : setActif(null))}
          onOpen={(l) => ouvrirDepot(l)}
          search={{ label: "les dépôts" }}
          filters={[
            {
              id: "projet",
              label: "Projet",
              allLabel: "Tous les projets",
              options: [...new Set((lignes ?? []).map((l) => l.projet))].map((p) => ({ id: p, label: p })),
            },
          ]}
          empty={{ title: "Aucun dépôt", description: "Reliez Bitbucket avec « atls setup » sur ce poste." }}
          actions={[{ id: "actualiser", kind: "refresh", label: "Actualiser", icon: <RefreshCw size={16} />, onPress: depots.refresh }]}
          isLoading={depots.refreshing}
          hasError={Boolean(depots.error)}
          updatedAt={depots.checkedAt}
          onRetry={() => void depots.refresh()}
          onActionError={notifyActionError}
        />
      </Workspace.Zone>
      {courant ? (
        <Workspace.Zone
          placement="right"
          label="Éléments ouverts"
          display="fixed"
          defaultSize={640}
          tabs={onglets.map((o) => ({ id: o.id, label: o.type === "depot" ? o.cle.split("/").pop() ?? o.cle : `PR ${o.pr}`, closable: true }))}
          selectedTab={courant.id}
          onTabChange={(id) => setActif(String(id))}
          onTabClose={(id) => fermer(String(id))}
          actions={
            courant.type === "pr" ? (
              <BoutonsPullRequest key={courant.id} projet={courant.projet} depot={courant.depot} id={courant.pr} />
            ) : (
              <IconButton icon={<ExternalLink size={16} />} label="Ouvrir dans Bitbucket" onPress={() => ouvrirLien(depotCourant?.url)} />
            )
          }
        >
          {courant.type === "pr" ? (
            <VuePullRequest key={courant.id} projet={courant.projet} depot={courant.depot} id={courant.pr} />
          ) : depotCourant ? (
            <VueDepot
              key={courant.id}
              depot={depotCourant}
              ouvrirPr={(pr) =>
                ajouter({ id: `pr:${depotCourant.cle}:${pr}`, type: "pr", projet: depotCourant.projet, depot: depotCourant.nom, pr })
              }
            />
          ) : null}
        </Workspace.Zone>
      ) : null}
    </Workspace>
  );
}
