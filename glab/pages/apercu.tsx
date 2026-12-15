// Recette : aucune (vue de conversation : un seul élément, celui de `data` ; Alfred lui donne son onglet)
import { MessageSquare } from "lucide-react";
import { conversation, notifyActionError, useConversationView } from "@alfred/sdk";
import { Button, EmptyState, IconButton, Stack, Workspace } from "socle-ui";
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
// `liste` : ancienne forme, encore dans des conversations enregistrées. Un élément a maintenant son propre onglet.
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
            onPress={() => demander(`Rouvre chacun de ces éléments dans son propre onglet, puis ferme l’onglet glab/apercu : ${JSON.stringify(data.elements)}`)}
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
        description="Demandez à Alfred un ticket, une merge request, un pipeline ou un fichier GitLab : il s’ouvre ici."
        size="compact"
      />
    );
  const element = data;
  const cle = cleDe(element);
  return (
    <Workspace id="glab-apercu">
      <Workspace.Zone
        placement="center"
        label="Aperçu GitLab"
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
