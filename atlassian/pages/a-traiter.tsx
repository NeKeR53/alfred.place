// Recette : TriageQueue (revues demandées, traitées une à une)
import { RefreshCw } from "lucide-react";
import { useState } from "react";
import { Page, PageSection } from "socle-ui";
import { useEtat } from "../lib/etat";
import { useRisquesPr } from "../lib/progressif";
import { ListePrs, type Pr, useCompteBitbucket } from "../lib/bitbucket-commun";
import { PullRequestModale } from "../lib/pull-request-modale";
import { useNouveautesVues } from "../lib/nouveautes";

/** Onglet « À traiter » : les pull requests où l’on vous demande une revue, tous dépôts confondus. */
export default function ATraiterBitbucket() {
  useNouveautesVues("bitbucket");
  const { compte, attente, enAttente, selecteur } = useCompteBitbucket();
  const [prOuverte, setPrOuverte] = useState<Pr | null>(null);

  const prs = useEtat<{ prs: Pr[] }>(
    "pull-requests",
    compte ? { instance: compte, etat: "OPEN", role: "INCOMING", limite: 50 } : null,
  );
  const liste = prs.data?.prs ?? [];

  // Risque de chaque pull request, jugé sur l’ordinateur : les jugements gardés tout de suite (la relève en fait une
  // partie), « Évaluer le risque » pour les autres.
  const risques = useRisquesPr(compte, liste);

  if (attente) return attente;

  return (
    <Page
      toolbar={selecteur ?? undefined}
      actions={[{ id: "actualiser", label: "Actualiser", icon: <RefreshCw size={16} />, onPress: () => prs.reload() }]}
    >
      <PageSection
        title="Revues demandées"
        state={prs.error && !prs.data ? "error" : (prs.loading || enAttente) && !prs.data ? "loading" : "ready"}
        onRetry={prs.reload}
        actions={
          risques.aJuger
            ? [{ id: "risque", label: `Évaluer le risque (${risques.aJuger})`, isDisabled: risques.enCours, onPress: risques.juger }]
            : undefined
        }
      >
        <ListePrs
          prs={liste}
          risques={risques.resultats}
          avecDepot
          onOuvrir={setPrOuverte}
        />
      </PageSection>
      {prOuverte ? (
        <PullRequestModale
          instance={compte}
          cible={prOuverte}
          risque={risques.resultats.get(`${prOuverte.projet}/${prOuverte.depot}/${prOuverte.id}`)}
          onClose={() => setPrOuverte(null)}
          onChange={prs.reload}
        />
      ) : null}
    </Page>
  );
}
