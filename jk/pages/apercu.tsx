// Recette : aucune (vue de conversation : un onglet par exécution Jenkins que l’agent montre)
import { useEffect, useState } from "react";
import { MessageSquare } from "lucide-react";
import { conversation, notifyActionError, useConversationView } from "@alfred/sdk";
import { EmptyState, IconButton, Stack, Workspace } from "socle-ui";
import { BoutonsExecution, VueExecution } from "../lib/vues-jk";

type Element = { type: "execution-jenkins"; job: string; numero: number };
type Donnees = Element | { type: "liste"; elements: Element[] };

const cleDe = (e: Element) => `${e.job}#${e.numero}`;
const libelleDe = (e: Element) => `${e.job.split("/").pop() ?? e.job} #${e.numero}`;

export default function Apercu() {
  const { data } = useConversationView<Donnees>();
  const [ouverts, setOuverts] = useState<Element[]>([]);
  const [actif, setActif] = useState<string | null>(null);

  // Chaque envoi de l’agent remplace les onglets : un par exécution d’une liste.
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
    <Workspace id="jk-apercu">
      <Workspace.Zone
        placement="center"
        label="Aperçu Jenkins"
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
                    .send(`Explique pourquoi l’exécution n° ${courant.numero} de ${courant.job} a ce résultat, à partir de son journal.`)
                    .catch((err: unknown) => notifyActionError({ id: "demander", label: "Demander à Alfred" }, err))
                }
              />
              <BoutonsExecution key={actif ?? ""} job={courant.job} numero={courant.numero} />
            </Stack>
          ) : undefined
        }
      >
        {courant ? (
          <VueExecution key={actif ?? ""} job={courant.job} numero={courant.numero} />
        ) : (
          <EmptyState
            title="Rien à montrer"
            description="Demandez à Alfred une exécution Jenkins : son état, ses étapes et son journal s’ouvrent ici."
            size="compact"
          />
        )}
      </Workspace.Zone>
    </Workspace>
  );
}
