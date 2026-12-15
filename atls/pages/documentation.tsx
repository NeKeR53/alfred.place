// Recette : ListDetail
import { useState } from "react";
import { RefreshCw, Search } from "lucide-react";
import { notifyActionError, useAlfredState, usePageState } from "@alfred/sdk";
import { ListPage, Workspace, useOpenForm, type ListPageColumn } from "socle-ui";
import type { PageConfluence } from "../lib/types";
import { BoutonsPageConfluence, VuePageConfluence } from "../lib/vues-atls";

type Ligne = PageConfluence & { auteurNom: string };

interface Recherche {
  mode: "recentes" | "espace" | "texte";
  espace: string;
  texte: string;
}

const echapper = (t: string) => t.replace(/\\/g, "\\\\").replace(/"/g, '\\"');

function cqlDe(r: Recherche): string | null {
  if (r.mode === "espace") return r.espace ? `space = "${echapper(r.espace)}" AND type = page ORDER BY lastmodified DESC` : null;
  if (r.mode === "texte") return r.texte ? `text ~ "${echapper(r.texte)}" AND type = page ORDER BY lastmodified DESC` : null;
  return "type = page AND lastmodified >= now(\"-7d\") ORDER BY lastmodified DESC";
}

function libelleDe(r: Recherche, espaces: { cle: string; nom: string }[]): string {
  if (r.mode === "espace") return `Espace ${espaces.find((e) => e.cle === r.espace)?.nom ?? r.espace}`;
  if (r.mode === "texte") return `Pages qui contiennent « ${r.texte} »`;
  return "Pages modifiées cette semaine";
}

const COLONNES: ListPageColumn<Ligne>[] = [
  { id: "titre", label: "Page" },
  { id: "espace", label: "Espace", type: "code" },
  { id: "extrait", label: "Extrait" },
  { id: "auteurNom", label: "Auteur" },
  { id: "majLe", label: "Modifiée", type: "relative" },
];

export default function Documentation() {
  const [recherche, setRecherche] = usePageState<Recherche>("atls-doc-recherche", { mode: "recentes", espace: "", texte: "" });
  const espaces = useAlfredState<{ espaces: { cle: string; nom: string }[] }>("espaces");
  const cql = cqlDe(recherche);
  const pages = useAlfredState<{ pages: PageConfluence[] }>(cql ? "pages" : null, { params: { cql } });
  const [ouverts, setOuverts] = useState<PageConfluence[]>([]);
  const [actif, setActif] = useState<string | null>(null);
  const openForm = useOpenForm();
  const listeEspaces = espaces.data?.espaces ?? [];

  const lignes: Ligne[] | undefined = cql ? pages.data?.pages.map((p) => ({ ...p, auteurNom: p.auteur ?? "—" })) : [];
  const ouvrir = (p: PageConfluence) => {
    setOuverts((o) => (o.some((x) => x.id === p.id) ? o : [...o, p]));
    setActif(p.id);
  };
  const fermer = (id: string) => {
    const reste = ouverts.filter((x) => x.id !== id);
    setOuverts(reste);
    if (actif === id) setActif(reste[reste.length - 1]?.id ?? null);
  };
  const courant = ouverts.find((p) => p.id === actif) ?? null;

  const chercher = () =>
    openForm({
      title: "Chercher dans la documentation",
      fields: [
        {
          type: "radio",
          name: "mode",
          label: "Afficher",
          options: [
            { value: "recentes", label: "Les pages modifiées cette semaine" },
            { value: "espace", label: "Toutes les pages d’un espace" },
            { value: "texte", label: "Les pages qui contiennent un texte" },
          ],
          isRequired: true,
        },
        { type: "select", name: "espace", label: "Espace", options: listeEspaces.map((e) => ({ id: e.cle, label: `${e.nom} (${e.cle})` })) },
        { type: "text", name: "texte", label: "Texte à chercher", placeholder: "paiement par carte" },
      ],
      initialValues: { ...recherche },
      submitLabel: "Chercher",
      onSubmit: async (v) => {
        const mode = (v.mode as Recherche["mode"]) ?? "recentes";
        const espace = String(v.espace ?? "");
        const texte = String(v.texte ?? "").trim();
        if (mode === "espace" && !espace) return { errors: { espace: "Choisissez un espace." } };
        if (mode === "texte" && !texte) return { errors: { texte: "Écrivez le texte à chercher." } };
        setRecherche({ mode, espace, texte });
      },
    });

  return (
    <Workspace id="atls-documentation">
      <Workspace.Zone placement="center" label="Pages" header={false}>
        <ListPage<Ligne>
          title="Documentation Confluence"
          description={libelleDe(recherche, listeEspaces)}
          rows={lignes}
          columns={COLONNES}
          pagination={{ mode: "pages", pageSize: 25, pageSizes: true }}
          itemName={{ one: "page", other: "pages" }}
          selectedId={courant?.id ?? null}
          onSelect={(l) => (l ? ouvrir(l) : setActif(null))}
          onOpen={(l) => ouvrir(l)}
          search={{ label: "les pages" }}
          filters={[
            {
              id: "espace",
              label: "Espace",
              allLabel: "Tous les espaces",
              options: [...new Set((lignes ?? []).map((l) => l.espace))].map((e) => ({ id: e, label: e })),
            },
          ]}
          empty={{ title: "Aucune page", description: "Aucune page ne correspond à cette recherche." }}
          actions={[
            { id: "chercher", label: "Chercher", icon: <Search size={16} />, primary: true, onPress: chercher },
            { id: "actualiser", kind: "refresh", label: "Actualiser", icon: <RefreshCw size={16} />, onPress: pages.refresh },
          ]}
          isLoading={pages.refreshing}
          hasError={Boolean(pages.error)}
          updatedAt={pages.checkedAt}
          onRetry={() => void pages.refresh()}
          onActionError={notifyActionError}
        />
      </Workspace.Zone>
      {courant ? (
        <Workspace.Zone
          placement="right"
          label="Pages ouvertes"
          display="fixed"
          defaultSize={600}
          tabs={ouverts.map((p) => ({ id: p.id, label: p.titre.length > 28 ? `${p.titre.slice(0, 27)}…` : p.titre, closable: true }))}
          selectedTab={courant.id}
          onTabChange={(id) => setActif(String(id))}
          onTabClose={(id) => fermer(String(id))}
          actions={<BoutonsPageConfluence key={courant.id} id={courant.id} />}
        >
          <VuePageConfluence key={courant.id} id={courant.id} />
        </Workspace.Zone>
      ) : null}
    </Workspace>
  );
}
