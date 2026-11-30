// Recette : aucune (chronologie des tickets par personne, comme OneApp : aucune recette n’a de diagramme de Gantt)
import { ProjetVue } from "./projet";

/** Planning du projet, onglet fixe de Projet : les tickets sur une chronologie, par personne ou par produit. */
export default function PlanningPage() {
  return <ProjetVue vue="planning" />;
}
