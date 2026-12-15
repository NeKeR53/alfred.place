// Recette : aucune (vue de conversation : un onglet par élément GitLab que l’agent montre)
import { useEffect, useState } from "react";
import { MessageSquare } from "lucide-react";
import { conversation, notifyActionError, useConversationView } from "@alfred/sdk";
import { EmptyState, IconButton, Stack, Workspace } from "socle-ui";
import {
  BoutonsMergeRequest,
  BoutonsPipeline,
  BoutonsTicketGitlab,
  VueFichierGitlab,
  VueMergeRequest,
  VuePipeline,
  VueTicketGitlab,
} from "../lib/vues-glab";

type Element =
  | { type: "ticket-gitlab"; projet: string; iid: number }
  | { type: "merge-request"; projet: string; iid: number }
  | { type: "pipeline-gitlab"; projet: string; id: number; job?: number }
  | { type: "fichier-gitlab"; projet: string; ref?: string; chemin: string };
type Donnees = Element | { type: "liste"; elements: Element[] };

const cleDe = (e: Element) => {
  switch (e.type) {
    case "ticket-gitlab":
    case "merge-request":
      return `${e.type}:${e.projet}:${e.iid}`;
    case "pipeline-gitlab":
      return `${e.type}:${e.projet}:${e.id}`;
    default:
      return `${e.type}:${e.projet}:${e.ref ?? ""}:${e.chemin}`;
  }
};

const libelleDe = (e: Element) => {
  switch (e.type) {
    case "ticket-gitlab":
      return `#${e.iid}`;
    case "merge-request":
      return `!${e.iid}`;
    case "pipeline-gitlab":
      return `Pipeline ${e.id}`;
    default:
      return e.chemin.split("/").pop() ?? e.chemin;
  }
};

const questionDe = (e: Element) => {
  const projet = e.projet.split("/").pop() ?? e.projet;
  switch (e.type) {
    case "ticket-gitlab":
      return `Résume le ticket GitLab #${e.iid} de ${projet} et propose les prochaines étapes.`;
    case "merge-request":
      return `Relis la merge request !${e.iid} de ${projet} et dis-moi ce qui bloque.`;
    case "pipeline-gitlab":
      return `Explique pourquoi le pipeline ${e.id} de ${projet} a ce résultat, à partir de son journal.`;
    default:
      return `Explique le fichier ${e.chemin} de ${projet}.`;
  }
};

function Vue({ e }: { e: Element }) {
  switch (e.type) {
    case "ticket-gitlab":
      return <VueTicketGitlab projet={e.projet} iid={e.iid} />;
    case "merge-request":
      return <VueMergeRequest projet={e.projet} iid={e.iid} />;
    case "pipeline-gitlab":
      return <VuePipeline projet={e.projet} id={e.id} job={e.job} />;
    default:
      return <VueFichierGitlab projet={e.projet} ref={e.ref ?? ""} chemin={e.chemin} />;
  }
}

function Boutons({ e }: { e: Element }) {
  switch (e.type) {
    case "ticket-gitlab":
      return <BoutonsTicketGitlab projet={e.projet} iid={e.iid} />;
    case "merge-request":
      return <BoutonsMergeRequest projet={e.projet} iid={e.iid} />;
    case "pipeline-gitlab":
      return <BoutonsPipeline projet={e.projet} id={e.id} />;
    default:
      return null;
  }
}

export default function Apercu() {
  const { data } = useConversationView<Donnees>();
  const [ouverts, setOuverts] = useState<Element[]>([]);
  const [actif, setActif] = useState<string | null>(null);

  // Chaque envoi de l’agent remplace les onglets : un par élément d’une liste.
  const empreinte = data ? JSON.stringify(data) : "";
  useEffect(() => {
    if (!data || !data.type) return;
    const elements = data.type === "liste" ? data.elements : [data];
    setOuverts(elements);
    setActif(elements.length ? cleDe(elements[0]) : null);
  }, [empreinte]); // eslint-disable-line react-hooks/exhaustive-deps

  const fermer = (cle: string) => {
    const reste = ouverts.filter((e) => cleDe(e) !== cle);
    setOuverts(reste);
    if (actif === cle) setActif(reste.length ? cleDe(reste[reste.length - 1]) : null);
  };
  const courant = ouverts.find((e) => cleDe(e) === actif) ?? null;

  return (
    <Workspace id="glab-apercu">
      <Workspace.Zone
        placement="center"
        label="Aperçu GitLab"
        tabs={ouverts.map((e) => ({ id: cleDe(e), label: libelleDe(e), closable: true }))}
        selectedTab={actif ?? undefined}
        onTabChange={(id) => setActif(String(id))}
        onTabClose={(id) => fermer(String(id))}
        actions={
          courant ? (
            <Stack direction="row" gap={4}>
              <IconButton
                icon={<MessageSquare size={16} />}
                label="Demander à Alfred"
                onPress={() =>
                  void conversation
                    .send(questionDe(courant))
                    .catch((err: unknown) => notifyActionError({ id: "demander", label: "Demander à Alfred" }, err))
                }
              />
              <Boutons key={actif ?? ""} e={courant} />
            </Stack>
          ) : undefined
        }
      >
        {courant ? (
          <Vue key={actif ?? ""} e={courant} />
        ) : (
          <EmptyState
            title="Rien à montrer"
            description="Demandez à Alfred un ticket, une merge request, un pipeline ou un fichier GitLab : il s’ouvre ici."
            size="compact"
          />
        )}
      </Workspace.Zone>
    </Workspace>
  );
}
