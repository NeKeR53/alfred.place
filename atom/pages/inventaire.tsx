// Recette : ListDetail (les références d’un composant, en arbre ; une référence se modifie dans sa fenêtre)
import { Button, EmptyState, Page, PageSection, SearchInput, type Action } from "socle-ui";
import { shell, useAsync, usePageContext, usePageState } from "@alfred/sdk";
import { RefreshCw } from "lucide-react";
import { useState } from "react";
import { environnementsAvec } from "../lib/environnements";
import { LecteursEtats } from "../lib/lecteur";
import { useResumeAtom } from "../lib/source";
import { Inventaire } from "./secrets";

/**
 * Inventaire, onglet fixe de Secrets : les références OpenBao d’un composant, dans un environnement. Ouvert depuis la
 * vue d’ensemble sur un composant (`views.open` avec `cible`), il montre celui-là.
 */
export default function InventairePage() {
  const contexte = usePageContext();
  const cibleOuverte = typeof contexte?.view?.params?.cible === "string" ? contexte.view.params.cible : "";
  // L’onglet fixe retient son composant ; un onglet ouvert sur un composant part de celui-là.
  const [cibleRetenue, setCibleRetenue] = usePageState<string>("inventaire.cible", "");
  const [cibleVue, setCibleVue] = useState("");
  const enVue = Boolean(cibleOuverte);
  const cible = enVue ? cibleVue || cibleOuverte : cibleRetenue;
  const setCibleChoisie = enVue ? setCibleVue : setCibleRetenue;
  const [actualisation, setActualisation] = useState(0);
  const [requete, setRequete] = useState("");
  useResumeAtom((demo) => (demo ? "" : "Lus dans OpenBao, jamais enregistrés par Alfred"));
  const envs = useAsync(() => environnementsAvec("openbao"), []);
  const liste = envs.data ?? [];

  const actualiser: Action = { id: "actualiser", label: "Actualiser (F5)", icon: <RefreshCw size={16} />, onPress: () => setActualisation((n) => n + 1) };
  const barre = <SearchInput label="les variables et emplacements" onChange={({ text }) => setRequete(text)} />;
  // Barre et recherche tout de suite : seul le bloc attend la liste des environnements, la première fois.
  if (envs.error || !envs.data)
    return (
      <Page toolbar={barre} actions={[actualiser]}>
        <LecteursEtats />
        <PageSection title="Références" state={envs.error ? "error" : "loading"} onRetry={envs.reload}>
          {null}
        </PageSection>
      </Page>
    );
  if (!liste.length)
    return (
      <Page>
        <EmptyState
          title="Aucun coffre de secrets"
          description="Associez une connexion OpenBao à un environnement pour consulter les secrets ici."
          action={
            <Button variant="primary" onPress={() => void shell.navigate("atom/atom")}>
              Ouvrir les environnements
            </Button>
          }
        />
      </Page>
    );
  return (
    <Inventaire
      envs={liste}
      requete={requete}
      actualisation={actualisation}
      actualiser={actualiser}
      barre={barre}
      cible={cible}
      onCibleChange={setCibleChoisie}
    />
  );
}
