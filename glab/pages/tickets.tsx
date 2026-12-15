// Recette : TriageQueue
import { useState } from "react";
import { FolderGit2, RefreshCw } from "lucide-react";
import { notifyActionError, useAlfredState } from "@alfred/sdk";
import { ListPage, Workspace, type ListPageColumn } from "socle-ui";
import { useChoixProjet } from "../lib/choix-projet";
import type { TicketGitlab } from "../lib/types";
import { BoutonsTicketGitlab, VueTicketGitlab } from "../lib/vues-glab";

type Ligne = TicketGitlab & { id: string; numero: string };

const COLONNES: ListPageColumn<Ligne>[] = [
  { id: "numero", label: "N°", type: "code" },
  { id: "titre", label: "Titre" },
  { id: "labels", label: "Labels", type: "tags" },
  { id: "assigne", label: "Assigné" },
  { id: "auteur", label: "Auteur" },
  { id: "majLe", label: "Mis à jour", type: "relative" },
];

export default function Tickets() {
  const { projet, changer } = useChoixProjet("glab-tickets-projet");
  const tickets = useAlfredState<{ tickets: TicketGitlab[] }>(projet ? "tickets" : null, { params: { projet } });
  const [ouverts, setOuverts] = useState<number[]>([]);
  const [actif, setActif] = useState<number | null>(null);

  const lignes: Ligne[] | undefined = projet
    ? tickets.data?.tickets.map((t) => ({ ...t, id: String(t.iid), numero: `#${t.iid}` }))
    : [];
  const ouvrir = (iid: number) => {
    setOuverts((o) => (o.includes(iid) ? o : [...o, iid]));
    setActif(iid);
  };
  const fermer = (iid: number) => {
    const reste = ouverts.filter((x) => x !== iid);
    setOuverts(reste);
    if (actif === iid) setActif(reste[reste.length - 1] ?? null);
  };
  const courant = actif != null && ouverts.includes(actif) && projet ? actif : null;
  const sansAssigne = (tickets.data?.tickets ?? []).filter((t) => !t.assigne).length;

  return (
    <Workspace id="glab-tickets">
      <Workspace.Zone placement="center" label="Tickets" header={false}>
        <ListPage<Ligne>
          title="Tickets GitLab"
          description={projet ? `Tickets ouverts de ${projet}` : "Aucun projet choisi"}
          rows={lignes}
          columns={COLONNES}
          pagination={{ mode: "pages", pageSize: 25, pageSizes: true }}
          itemName={{ one: "ticket ouvert", other: "tickets ouverts" }}
          summary={[sansAssigne > 0 && `${sansAssigne} sans assigné`]}
          selectedId={courant != null ? String(courant) : null}
          onSelect={(l) => (l ? ouvrir(l.iid) : setActif(null))}
          onOpen={(l) => ouvrir(l.iid)}
          search={{ label: "les tickets" }}
          filters={[
            {
              id: "assigne",
              label: "Assigné",
              allLabel: "Tous les assignés",
              options: [...new Set((lignes ?? []).map((l) => l.assigne).filter(Boolean) as string[])].map((a) => ({ id: a, label: a })),
            },
          ]}
          empty={{
            title: projet ? "Aucun ticket ouvert" : "Aucun projet",
            description: projet ? "Ce projet n’a aucun ticket ouvert." : "Choisissez un projet GitLab pour voir ses tickets.",
          }}
          actions={[
            { id: "projet", label: "Changer de projet", icon: <FolderGit2 size={16} />, primary: true, onPress: changer },
            { id: "actualiser", kind: "refresh", label: "Actualiser", icon: <RefreshCw size={16} />, onPress: tickets.refresh },
          ]}
          isLoading={tickets.refreshing}
          hasError={Boolean(tickets.error)}
          updatedAt={tickets.checkedAt}
          onRetry={() => void tickets.refresh()}
          onActionError={notifyActionError}
        />
      </Workspace.Zone>
      {courant != null && projet ? (
        <Workspace.Zone
          placement="right"
          label="Tickets ouverts"
          display="fixed"
          defaultSize={560}
          tabs={ouverts.map((iid) => ({ id: String(iid), label: `#${iid}`, closable: true }))}
          selectedTab={String(courant)}
          onTabChange={(id) => setActif(Number(id))}
          onTabClose={(id) => fermer(Number(id))}
          actions={<BoutonsTicketGitlab key={courant} projet={projet} iid={courant} />}
        >
          <VueTicketGitlab key={courant} projet={projet} iid={courant} />
        </Workspace.Zone>
      ) : null}
    </Workspace>
  );
}
