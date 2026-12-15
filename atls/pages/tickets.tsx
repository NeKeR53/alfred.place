// Recette : TriageQueue
import { useState } from "react";
import { Filter, RefreshCw } from "lucide-react";
import { notifyActionError, useAlfredState } from "@alfred/sdk";
import { ListPage, Workspace, useOpenForm, type ListPageColumn } from "socle-ui";
import { TONS_JIRA } from "../lib/statuts";
import type { TicketJira } from "../lib/types";
import { BoutonsTicketJira, VueTicketJira } from "../lib/vues-atls";

const FILTRES = [
  { id: "miens", label: "Mes tickets ouverts", jql: "assignee = currentUser() AND resolution = Unresolved ORDER BY updated DESC" },
  { id: "signales", label: "Signalés par moi", jql: "reporter = currentUser() AND resolution = Unresolved ORDER BY updated DESC" },
  { id: "semaine", label: "Mis à jour cette semaine", jql: "updated >= -7d ORDER BY updated DESC" },
  { id: "libre", label: "Filtre JQL libre", jql: "" },
];

const STATUTS = {
  "a-faire": { label: "À faire", tone: TONS_JIRA["a-faire"] },
  "en-cours": { label: "En cours", tone: TONS_JIRA["en-cours"] },
  termine: { label: "Terminé", tone: TONS_JIRA.termine },
};

type Ligne = TicketJira & { id: string };

const COLONNES: ListPageColumn<Ligne>[] = [
  { id: "cle", label: "Clé", type: "code" },
  { id: "titre", label: "Titre" },
  { id: "categorie", label: "État", type: "status", statuses: STATUTS },
  { id: "statut", label: "Statut" },
  { id: "type", label: "Type" },
  { id: "priorite", label: "Priorité" },
  { id: "assigne", label: "Assigné" },
  { id: "majLe", label: "Mis à jour", type: "relative" },
];

export default function Tickets() {
  const [filtre, setFiltre] = useState(FILTRES[0]);
  const [jqlLibre, setJqlLibre] = useState("");
  const jql = filtre.id === "libre" ? jqlLibre : filtre.jql;
  const tickets = useAlfredState<{ tickets: TicketJira[] }>(jql ? "tickets" : null, { params: { jql } });
  const [ouverts, setOuverts] = useState<string[]>([]);
  const [actif, setActif] = useState<string | null>(null);
  const openForm = useOpenForm();

  const lignes: Ligne[] | undefined = tickets.data?.tickets.map((t) => ({ ...t, id: t.cle }));

  const ouvrir = (cle: string) => {
    setOuverts((o) => (o.includes(cle) ? o : [...o, cle]));
    setActif(cle);
  };
  const fermer = (cle: string) => {
    const reste = ouverts.filter((c) => c !== cle);
    setOuverts(reste);
    if (actif === cle) setActif(reste[reste.length - 1] ?? null);
  };

  const choisirFiltre = () =>
    openForm({
      title: "Filtre des tickets",
      fields: [
        { type: "select", name: "filtre", label: "Filtre", options: FILTRES.map((f) => ({ id: f.id, label: f.label })), isRequired: true },
        { type: "textarea", name: "jql", label: "Requête JQL", description: "Pour le filtre libre. Exemple : project = PORTAIL AND status = \"En cours\"", minRows: 2 },
      ],
      initialValues: { filtre: filtre.id, jql: jqlLibre || filtre.jql },
      submitLabel: "Appliquer",
      onSubmit: async (v) => {
        const choisi = FILTRES.find((f) => f.id === v.filtre) ?? FILTRES[0];
        if (choisi.id === "libre") {
          const texte = String(v.jql ?? "").trim();
          if (!texte) return { errors: { jql: "Écrivez une requête JQL." } };
          setJqlLibre(texte);
        }
        setFiltre(choisi);
      },
    });

  const courant = actif && ouverts.includes(actif) ? actif : null;

  return (
    <Workspace id="atls-tickets">
      <Workspace.Zone placement="center" label="Tickets" header={false}>
        <ListPage<Ligne>
          title="Tickets Jira"
          description={filtre.id === "libre" ? jqlLibre || "Aucune requête" : filtre.label}
          rows={jql ? lignes : []}
          columns={COLONNES}
          pagination={{ mode: "pages", pageSize: 25, pageSizes: true }}
          itemName={{ one: "ticket", other: "tickets" }}
          selectedId={courant}
          onSelect={(l) => (l ? ouvrir(l.cle) : setActif(null))}
          onOpen={(l) => ouvrir(l.cle)}
          search={{ label: "les tickets" }}
          filters={[
            { id: "categorie", label: "État", allLabel: "Tous les états", options: Object.entries(STATUTS).map(([id, s]) => ({ id, label: s.label })) },
            { id: "type", label: "Type", allLabel: "Tous les types", options: [...new Set((lignes ?? []).map((l) => l.type))].map((t) => ({ id: t, label: t })) },
          ]}
          empty={{ title: "Aucun ticket", description: "Aucun ticket ne correspond à ce filtre." }}
          actions={[
            { id: "filtre", label: "Changer de filtre", icon: <Filter size={16} />, primary: true, onPress: choisirFiltre },
            { id: "actualiser", kind: "refresh", label: "Actualiser", icon: <RefreshCw size={16} />, onPress: tickets.refresh },
          ]}
          isLoading={tickets.refreshing}
          hasError={Boolean(tickets.error)}
          updatedAt={tickets.checkedAt}
          onRetry={() => void tickets.refresh()}
          onActionError={notifyActionError}
        />
      </Workspace.Zone>
      {courant ? (
        <Workspace.Zone
          placement="right"
          label="Tickets ouverts"
          display="fixed"
          defaultSize={560}
          tabs={ouverts.map((c) => ({ id: c, label: c, closable: true }))}
          selectedTab={courant}
          onTabChange={(id) => setActif(String(id))}
          onTabClose={(id) => fermer(String(id))}
          actions={<BoutonsTicketJira cle={courant} />}
        >
          <VueTicketJira key={courant} cle={courant} />
        </Workspace.Zone>
      ) : null}
    </Workspace>
  );
}
