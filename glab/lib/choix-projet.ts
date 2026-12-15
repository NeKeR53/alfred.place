import { useAlfredState, usePageState } from "@alfred/sdk";
import { useOpenForm } from "socle-ui";

// Le projet GitLab affiché par une page : choisi par l’utilisateur, sinon le plus récemment actif.
export function useChoixProjet(cle: string) {
  const projets = useAlfredState<{ projets: { chemin: string; nom: string }[] }>("projets");
  const [choisi, setChoisi] = usePageState<string | null>(cle, null);
  const projet = choisi ?? projets.data?.projets[0]?.chemin ?? null;
  const openForm = useOpenForm();

  const changer = () =>
    openForm({
      title: "Choisir un projet",
      fields: [
        {
          type: "combobox",
          name: "projet",
          label: "Projet GitLab",
          description: "Chemin groupe/projet",
          items: (projets.data?.projets ?? []).map((p) => ({ id: p.chemin, label: p.chemin })),
          allowsCustomValue: true,
          isRequired: true,
        },
      ],
      initialValues: { projet },
      submitLabel: "Afficher",
      onSubmit: async (v) => {
        const p = String(v.projet ?? "").trim();
        if (!p) return { errors: { projet: "Choisissez un projet." } };
        setChoisi(p);
      },
    });

  return { projet, changer };
}
