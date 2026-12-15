// Recette : aucune (vue de conversation : un seul élément, celui de `data` ; Alfred lui donne son onglet)
import { MessageSquare } from "lucide-react";
import { conversation, notifyActionError, useConversationView } from "@alfred/sdk";
import { Button, EmptyState, IconButton, Stack, Workspace } from "socle-ui";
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
// `liste` : ancienne forme, encore dans des conversations enregistrées. Un élément a maintenant son propre onglet.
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

const demander = (texte: string) =>
  void conversation
    .send(texte)
    .catch((err: unknown) => notifyActionError({ id: "demander", label: "Demander à Alfred" }, err));

export default function Apercu() {
  const { data } = useConversationView<Donnees>();
  if (data?.type === "liste")
    return (
      <EmptyState
        title="Chaque élément a maintenant son onglet"
        description="Cet aperçu regroupe plusieurs éléments. Alfred peut les rouvrir, un onglet chacun."
        action={
          <Button
            variant="primary"
            onPress={() => demander(`Rouvre chacun de ces éléments dans son propre onglet, puis ferme l’onglet atls/apercu : ${JSON.stringify(data.elements)}`)}
          >
            Ouvrir un onglet par élément
          </Button>
        }
        size="compact"
      />
    );
  if (!data?.type)
    return (
      <EmptyState
        title="Rien à montrer"
        description="Demandez à Alfred un ticket Jira, une page Confluence ou une pull request : ils s’ouvrent ici."
        size="compact"
      />
    );
  const element = data;
  const cle = cleDe(element);
  return (
    <Workspace id="atls-apercu">
      <Workspace.Zone
        placement="center"
        label="Aperçu Atlassian"
        title={libelleDe(element)}
        actions={
          <Stack direction="row" gap={4}>
            <IconButton
              icon={<MessageSquare size={16} />}
              label="Demander à Alfred"
              onPress={() => demander(questionDe(element))}
            />
            <Boutons key={cle} e={element} />
          </Stack>
        }
      >
        <Vue key={cle} e={element} />
      </Workspace.Zone>
    </Workspace>
  );
}
