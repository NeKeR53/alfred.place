// Recette : aucune (vue de conversation : un seul élément, celui de `data` ; Alfred lui donne son onglet)
import { MessageSquare } from "lucide-react";
import { conversation, notifyActionError, useConversationView } from "@alfred/sdk";
import { Button, EmptyState, IconButton, Stack, Workspace } from "socle-ui";
import { BoutonsExecution, VueExecution } from "../lib/vues-jk";

type Element = { type: "execution-jenkins"; job: string; numero: number };
// `liste` : ancienne forme, encore dans des conversations enregistrées. Un élément a maintenant son propre onglet.
type Donnees = Element | { type: "liste"; elements: Element[] };

const cleDe = (e: Element) => `${e.job}#${e.numero}`;
const libelleDe = (e: Element) => `${e.job.split("/").pop() ?? e.job} #${e.numero}`;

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
            onPress={() => demander(`Rouvre chacun de ces éléments dans son propre onglet, puis ferme l’onglet jk/apercu : ${JSON.stringify(data.elements)}`)}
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
        description="Demandez à Alfred une exécution Jenkins : son état, ses étapes et son journal s’ouvrent ici."
        size="compact"
      />
    );
  const element = data;
  const cle = cleDe(element);
  return (
    <Workspace id="jk-apercu">
      <Workspace.Zone
        placement="center"
        label="Aperçu Jenkins"
        title={libelleDe(element)}
        actions={
          <Stack direction="row" gap={4}>
            <IconButton
              icon={<MessageSquare size={16} />}
              label="Demander à Alfred"
              onPress={() => demander(`Explique pourquoi l’exécution n° ${element.numero} de ${element.job} a ce résultat, à partir de son journal.`)}
            />
            <BoutonsExecution key={cle} job={element.job} numero={element.numero} />
          </Stack>
        }
      >
        <VueExecution key={cle} job={element.job} numero={element.numero} />
      </Workspace.Zone>
    </Workspace>
  );
}
