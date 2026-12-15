// Recette : aucune (vue de conversation : un onglet par élément Jira, Confluence ou Bitbucket que l’agent montre)
import { useEffect, useState } from "react";
import { MessageSquare } from "lucide-react";
import { conversation, notifyActionError, useConversationView } from "@alfred/sdk";
import { EmptyState, IconButton, Stack, Workspace } from "socle-ui";
import {
  BoutonsPageConfluence,
  BoutonsPullRequest,
  BoutonsTicketJira,
  VuePageConfluence,
  VuePullRequest,
  VueTicketJira,
} from "../lib/vues-atls";

type Element =
  | { type: "ticket-jira"; cle: string }
  | { type: "page-confluence"; id: string; titre?: string }
  | { type: "pull-request"; projet: string; depot: string; id: number };
type Donnees = Element | { type: "liste"; elements: Element[] };

const cleDe = (e: Element) => {
  switch (e.type) {
    case "ticket-jira":
      return `jira:${e.cle}`;
    case "page-confluence":
      return `page:${e.id}`;
    default:
      return `pr:${e.projet}/${e.depot}:${e.id}`;
  }
};

const libelleDe = (e: Element) => {
  switch (e.type) {
    case "ticket-jira":
      return e.cle;
    case "page-confluence":
      return e.titre ? (e.titre.length > 24 ? `${e.titre.slice(0, 23)}…` : e.titre) : `Page ${e.id}`;
    default:
      return `PR ${e.id}`;
  }
};

const questionDe = (e: Element) => {
  switch (e.type) {
    case "ticket-jira":
      return `Résume le ticket Jira ${e.cle} et propose les prochaines étapes.`;
    case "page-confluence":
      return `Résume la page Confluence ${e.titre ? `« ${e.titre} »` : e.id}.`;
    default:
      return `Relis la pull request ${e.id} de ${e.projet}/${e.depot} et dis-moi ce qui bloque.`;
  }
};

function Vue({ e }: { e: Element }) {
  switch (e.type) {
    case "ticket-jira":
      return <VueTicketJira cle={e.cle} />;
    case "page-confluence":
      return <VuePageConfluence id={e.id} />;
    default:
      return <VuePullRequest projet={e.projet} depot={e.depot} id={e.id} />;
  }
}

function Boutons({ e }: { e: Element }) {
  switch (e.type) {
    case "ticket-jira":
      return <BoutonsTicketJira cle={e.cle} />;
    case "page-confluence":
      return <BoutonsPageConfluence id={e.id} />;
    default:
      return <BoutonsPullRequest projet={e.projet} depot={e.depot} id={e.id} />;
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
    <Workspace id="atls-apercu">
      <Workspace.Zone
        placement="center"
        label="Aperçu Atlassian"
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
            description="Demandez à Alfred un ticket Jira, une page Confluence ou une pull request : ils s’ouvrent ici."
            size="compact"
          />
        )}
      </Workspace.Zone>
    </Workspace>
  );
}
