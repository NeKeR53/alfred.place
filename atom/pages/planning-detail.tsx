// Panneau de l’onglet Planning de Projet : la fiche du ticket ouvert ou celle d’une personne des équipes
// (lib/fiche-projet.tsx, la même pour les trois onglets).
import { usePageContext } from "@alfred/sdk";
import { Drawer } from "socle-ui";
import { useFichePersonne, useFicheTicket } from "../lib/fiche-projet";
import type { SelectionProjet } from "../lib/projet";

export default function PlanningDetail() {
  const selection = usePageContext()?.selection as SelectionProjet | null | undefined;
  // Le panneau n’existe qu’avec un élément choisi : rien à montrer sans lui.
  if (!selection) return null;
  return selection.kind === "member" ? (
    <Personne key={selection.member.id} selection={selection} />
  ) : (
    <Ticket key={selection.source.key} selection={selection} />
  );
}

function Ticket({ selection }: { selection: Extract<SelectionProjet, { kind: "ticket" }> }) {
  return <Drawer {...useFicheTicket({ selection })} />;
}

function Personne({ selection }: { selection: Extract<SelectionProjet, { kind: "member" }> }) {
  return <Drawer {...useFichePersonne({ selection })} />;
}
