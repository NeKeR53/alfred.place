// Tests de la page Réunions, lancés avec le vitest d’Alfred (voir vitest.config.mjs à côté), hors de `check`
// (dossier caché). Le cadre parle à Alfred par `postMessage` : ici, personne ne répond, ou une fausse coquille.
import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import Reunion from "../pages/reunion";
import Reunions from "../pages/reunions";

type Requete = { alfred: string; kind: string; id: string; method: string; params: Record<string, unknown> };

/** Une fausse coquille : répond aux méthodes connues ; les autres restent sans réponse. */
function coquille(reponses: Record<string, (params: Record<string, unknown>) => unknown>) {
  const ecouter = (event: MessageEvent) => {
    const requete = event.data as Requete;
    if (requete?.kind !== "request") return;
    const repondre = reponses[requete.method];
    if (!repondre) return;
    const result = repondre(requete.params);
    if (result === undefined) return;
    window.dispatchEvent(
      new MessageEvent("message", {
        data: { alfred: requete.alfred, kind: "response", id: requete.id, result },
        source: window,
      }),
    );
  };
  window.addEventListener("message", ecouter);
  return () => window.removeEventListener("message", ecouter);
}

let arreter: (() => void) | undefined;
afterEach(() => {
  arreter?.();
  arreter = undefined;
});

describe("Réunions", () => {
  it("s’affiche quand Alfred ne répond jamais : titre, actions, attente de la liste", async () => {
    render(<Reunions />);
    expect(await screen.findByRole("button", { name: /Enregistrer/ })).toBeInTheDocument();
    expect(screen.getAllByText("Réunions").length).toBeGreaterThan(0);
    expect(screen.queryByText("Aucune réunion")).not.toBeInTheDocument();
  });

  it("le panneau ne dessine rien sans réunion choisie, même sans réponse", () => {
    const { container } = render(<Reunion />);
    expect(container).toBeEmptyDOMElement();
  });

  it("montre les réunions lues, puis attend les événements sans relire", async () => {
    let lectures = 0;
    arreter = coquille({
      "meetings.list": () => {
        lectures += 1;
        return [
          {
            id: "r1",
            title: "Point d’équipe",
            createdAt: "2026-12-08T09:00:00Z",
            source: "import",
            status: "ready",
            error: null,
            notice: null,
            durationMs: 77_000,
            language: "fr",
            diarized: true,
            segments: 12,
            speakers: 3,
            progress: null,
          },
        ];
      },
      // Premier appel : le curseur seul ; ensuite, l’attente ne finit jamais.
      "meetings.watch": (params) => (params.after === 0 ? { cursor: 5, events: [], levels: {}, lost: false } : undefined),
    });
    render(<Reunions />);
    expect(await screen.findByText("Point d’équipe")).toBeInTheDocument();
    expect(lectures).toBe(1);
  });
});
