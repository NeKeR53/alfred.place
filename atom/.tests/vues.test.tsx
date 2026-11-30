// Tests des vues du Projet (kanban, planning, équipes, calendrier), propres au module : lancés avec le vitest
// d’Alfred (voir vitest.config.mjs à côté), hors de `check` (dossier caché).
import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Plus } from "lucide-react";
import { describe, expect, it, vi } from "vitest";
import { Board, type BoardColumn, BoardEffortChip, BoardPersonChip, boardIcons } from "../lib/vues/tableau";
import { MonthCalendar, monthDays } from "../lib/vues/calendrier";
import { SideNav, SideNavHeader } from "../lib/vues/equipes";
import { LoadMeter, Timeline, TimelineBacklog, type TimelineItem } from "../lib/vues/planning";

const columns = (onRank = vi.fn()): BoardColumn[] => [
  {
    id: "reserve",
    label: "Tickets disponibles",
    icon: boardIcons.pool,
    appearance: "pool",
    keyboard: false,
    count: "1",
    action: { label: "Nouveau ticket", icon: Plus, onClick: vi.fn() },
    cards: [
      { id: "A-1", label: "A-1 Disponible", code: "A-1", meta: "Atom", title: "Disponible", note: "Sans responsable" },
    ],
    empty: "Aucun ticket disponible.",
  },
  {
    id: "todo",
    label: "À faire",
    count: "2 · 3 j",
    cards: [
      {
        id: "A-2",
        label: "A-2 Premier",
        code: "A-2",
        title: "Premier",
        movable: true,
        footerEnd: "2 j",
        rank: { value: 1, total: 2, label: "Ordre A-2", onChange: onRank },
      },
      { id: "A-3", label: "A-3 Second", code: "A-3", title: "Second", movable: true },
    ],
    empty: "Déposer un ticket ici.",
  },
  { id: "doing", label: "En cours", count: "0", cards: [], empty: "Déposer un ticket ici." },
  {
    id: "done",
    label: "Terminé",
    count: "",
    cards: [],
    empty: "Les tickets terminés sont chargés à la demande.",
    more: [{ label: "Charger les tickets terminés", onClick: vi.fn() }],
  },
];

describe("Board", () => {
  it("affiche les colonnes, la réserve bordée, les compteurs, la raison et les états vides", () => {
    render(<Board label="Kanban" columns={columns()} onMove={vi.fn()} hint="Glisser les cartes" />);
    const pool = screen.getByRole("region", { name: "Tickets disponibles" });
    expect(pool).toHaveClass("atom-board__column--pool");
    expect(within(pool).getByText("Sans responsable")).toBeInTheDocument();
    expect(within(pool).getByRole("button", { name: "Nouveau ticket" })).toBeInTheDocument();
    expect(within(screen.getByRole("region", { name: "À faire" })).getByText("2 · 3 j")).toBeInTheDocument();
    expect(screen.getAllByText("Déposer un ticket ici.")).toHaveLength(1);
    expect(screen.getByRole("button", { name: "Charger les tickets terminés" })).toBeInTheDocument();
    expect(screen.getByText("Glisser les cartes")).toBeInTheDocument();
  });

  it("saisit une carte au clavier, change de colonne et la dépose", async () => {
    const user = userEvent.setup();
    const onMove = vi.fn();
    render(<Board label="Kanban" columns={columns()} onMove={onMove} />);
    const handle = screen.getByRole("button", { name: "Déplacer A-2 : Espace, puis flèches et Entrée" });
    handle.focus();
    await user.keyboard(" ");
    expect(handle).toHaveAttribute("aria-pressed", "true");
    // La réserve ne reçoit rien au clavier : à gauche d’« À faire », on reste dans « À faire ».
    await user.keyboard("{ArrowLeft}{ArrowRight}");
    expect(screen.getByRole("region", { name: "En cours" })).toHaveClass("is-drop");
    await user.keyboard("{Enter}");
    expect(onMove).toHaveBeenCalledWith("A-2", "doing");
  });

  it("change le rang « # » en quittant le champ, et ignore un rang hors limites", async () => {
    const user = userEvent.setup();
    const onRank = vi.fn();
    render(<Board label="Kanban" columns={columns(onRank)} onMove={vi.fn()} />);
    const rank = screen.getByRole("textbox", { name: "Ordre A-2" });
    await user.clear(rank);
    await user.type(rank, "5{Enter}");
    expect(onRank).not.toHaveBeenCalled();
    expect(rank).toHaveValue("1");
    await user.clear(rank);
    await user.type(rank, "2{Enter}");
    expect(onRank).toHaveBeenCalledWith(2);
  });

  it("pastilles de personne et de durée : choix, saisie validée, saisie invalide rétablie", async () => {
    const user = userEvent.setup();
    const onPerson = vi.fn();
    const onEffort = vi.fn();
    render(
      <>
        <BoardPersonChip
          label="Responsable A-2"
          value="lea"
          options={[
            { value: "lea", label: "Léa Martin" },
            { value: "hugo", label: "Hugo Bernard" },
          ]}
          onChange={onPerson}
        />
        <BoardEffortChip label="Estimation A-2" value={2} onChange={onEffort} />
      </>,
    );
    expect(screen.getByText("LM")).toBeInTheDocument();
    await user.selectOptions(screen.getByRole("combobox", { name: "Responsable A-2" }), "hugo");
    expect(onPerson).toHaveBeenCalledWith("hugo");
    const effort = screen.getByRole("textbox", { name: "Estimation A-2" });
    await user.clear(effort);
    await user.type(effort, "3.5{Enter}");
    expect(onEffort).toHaveBeenCalledWith(3.5);
    await user.clear(effort);
    await user.type(effort, "1,3");
    fireEvent.blur(effort);
    expect(effort).toHaveValue("2");
    await user.clear(effort);
    await user.type(effort, "4,5{Enter}");
    expect(onEffort).toHaveBeenCalledWith(4.5);
  });
});

const dates = ["2026-11-16", "2026-11-17", "2026-11-18", "2026-11-19", "2026-11-20", "2026-11-21", "2026-11-22"];
const items: TimelineItem[] = [
  { kind: "band", id: "b", label: "Atom" },
  {
    kind: "person",
    id: "lea",
    personId: "lea",
    name: "Léa Martin",
    load: 90,
    days: dates.map((date, index) => ({
      status: index === 1 ? "absence" : index > 4 ? "non-working" : "available",
      title: date,
    })),
    bars: [
      {
        id: "h",
        key: "A-1",
        column: 0,
        span: 1,
        offset: 0,
        duration: 1,
        history: true,
        label: "•",
        ariaLabel: "Ouvrir A-1 · Travail antérieur",
      },
      {
        id: "r",
        key: "A-2",
        column: 2,
        span: 2,
        offset: 0.5,
        duration: 1.5,
        label: "2",
        ariaLabel: "Ouvrir A-2",
        onOpen: vi.fn(),
      },
    ],
  },
  { kind: "empty", id: "e", text: "Aucune personne planifiée sur ce produit." },
];

describe("Timeline", () => {
  it("dessine en-têtes, jours, barres placées au jour près, charge, légende et ligne du jour", async () => {
    const user = userEvent.setup();
    const onPrevious = vi.fn();
    const onZoom = vi.fn();
    render(
      <Timeline
        label="Planning"
        period={{ label: "16 nov. – 22 nov. 2026", onPrevious, onToday: vi.fn(), onNext: vi.fn() }}
        zoom={{
          label: "Période visible",
          value: 7,
          levels: [
            { value: 7, label: "1 sem." },
            { value: 14, label: "2 sem." },
          ],
          onChange: onZoom,
        }}
        dates={dates}
        today="2026-11-20"
        firstColumn="Personnes"
        items={items}
        onShift={vi.fn()}
      />,
    );
    expect(screen.getByText("Personnes")).toBeInTheDocument();
    expect(screen.getByText("16 nov.")).toBeInTheDocument();
    expect(screen.getByText("20")).toHaveAttribute("aria-current", "date");
    expect(screen.getByRole("img", { name: "Aujourd’hui, 20 nov." })).toBeInTheDocument();
    expect(screen.getByRole("meter", { name: "Charge de Léa Martin" })).toBeInTheDocument();
    expect(screen.getByText("90 %").parentElement).toHaveClass("is-high");
    const bar = screen.getByRole("button", { name: "Ouvrir A-2" });
    expect(bar).toHaveStyle({ gridColumn: "3 / span 2" });
    expect(screen.getByRole("button", { name: "Ouvrir A-1 · Travail antérieur" })).toHaveClass(
      "atom-timeline__bar--history",
    );
    expect(document.querySelectorAll(".atom-timeline__slot.is-absence")).toHaveLength(1);
    expect(document.querySelectorAll(".atom-timeline__slot.is-non-working")).toHaveLength(2);
    expect(screen.getByText("Aucune personne planifiée sur ce produit.")).toBeInTheDocument();
    expect(within(screen.getByRole("list", { name: "Légende du planning" })).getAllByRole("listitem")).toHaveLength(6);
    await user.click(screen.getByRole("button", { name: "Période précédente" }));
    expect(onPrevious).toHaveBeenCalled();
    await user.click(screen.getByRole("radio", { name: "2 sem." }));
    expect(onZoom).toHaveBeenCalledWith(14);
  });

  it("colonne à planifier : répartition, choix d’une personne et dépôt sur une ligne", async () => {
    const user = userEvent.setup();
    const onAssign = vi.fn();
    const onAuto = vi.fn();
    const onDrop = vi.fn();
    render(
      <Timeline
        label="Planning"
        aside={
          <TimelineBacklog
            title="À planifier"
            count={1}
            description="Glissez un ticket."
            action={{ label: "Répartir selon la charge", onClick: onAuto }}
            dragType="application/x-test"
            empty="Tous les tickets ont une personne attribuée."
            items={[
              {
                id: "A-9",
                code: "A-9",
                title: "Sans personne",
                effort: "2 j",
                assign: {
                  label: "Attribuer A-9 à",
                  placeholder: "Attribuer à…",
                  options: [{ value: "lea", label: "Léa Martin" }],
                  onChange: onAssign,
                },
              },
            ]}
          />
        }
        period={{ label: "", onPrevious: vi.fn(), onToday: vi.fn(), onNext: vi.fn() }}
        zoom={{ label: "Période visible", value: 7, levels: [], onChange: vi.fn() }}
        dates={dates}
        today="2026-11-20"
        firstColumn="Personnes"
        items={items}
        onShift={vi.fn()}
        rowDrop={{ type: "application/x-test", onDrop }}
      />,
    );
    expect(screen.getByRole("heading", { name: "À planifier · 1" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Répartir selon la charge" }));
    expect(onAuto).toHaveBeenCalled();
    await user.selectOptions(screen.getByRole("combobox", { name: "Attribuer A-9 à" }), "lea");
    expect(onAssign).toHaveBeenCalledWith("lea");
    const track = document.querySelector('[data-person="lea"]') as HTMLElement;
    const data = { types: ["application/x-test"], getData: () => "A-9", dropEffect: "" };
    fireEvent.dragOver(track, { dataTransfer: data });
    expect(track).toHaveClass("is-drop-target");
    fireEvent.drop(track, { dataTransfer: data });
    expect(onDrop).toHaveBeenCalledWith("lea", "A-9");
  });

  it("jauge de charge dépassée", () => {
    render(<LoadMeter value={120} label="Charge" />);
    expect(screen.getByText("120 %").parentElement).toHaveClass("is-over");
  });
});

describe("MonthCalendar et SideNav", () => {
  it("complète les semaines du lundi au dimanche", () => {
    const days = monthDays("2026-11-01");
    expect(days[0]).toEqual({ date: "2026-10-26", inMonth: false });
    expect(days.length % 7).toBe(0);
    expect(days.at(-1)?.date).toBe("2026-12-06");
  });

  it("bascule un jour, désactive les jours non travaillés", async () => {
    const user = userEvent.setup();
    const onToggle = vi.fn();
    render(
      <MonthCalendar
        legend="Absences"
        month="2026-11-01"
        state={(date) =>
          date === "2026-11-17"
            ? "marked"
            : new Date(`${date}T12:00:00Z`).getUTCDay() % 6 === 0
              ? "non-working"
              : "available"
        }
        dayLabel={(date, state) => `${date} ${state}`}
        onToggle={onToggle}
      />,
    );
    expect(screen.getByRole("button", { name: "2026-11-17 marked" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "2026-11-22 non-working" })).toBeDisabled();
    await user.click(screen.getByRole("button", { name: "2026-11-18 available" }));
    expect(onToggle).toHaveBeenCalledWith("2026-11-18");
  });

  it("liste à gauche : choix, création par saisie, Échap renonce", async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    const onCreate = vi.fn();
    render(
      <SideNav
        label="Équipes"
        items={[
          { id: "a", label: "Portail", count: 2 },
          { id: "b", label: "Traitements", count: 0 },
        ]}
        selected="a"
        onSelect={onSelect}
        create={{
          label: "+ Nouvelle équipe",
          field: "Nom de l’équipe",
          placeholder: "Nom",
          submit: "Ajouter l’équipe",
          onCreate,
        }}
      >
        <SideNavHeader title="Portail" end={<span>fin</span>} />
      </SideNav>,
    );
    expect(screen.getByRole("button", { name: /Portail/ })).toHaveAttribute("aria-pressed", "true");
    await user.click(screen.getByRole("button", { name: /Traitements/ }));
    expect(onSelect).toHaveBeenCalledWith("b");
    await user.click(screen.getByRole("button", { name: "+ Nouvelle équipe" }));
    await user.type(screen.getByRole("textbox", { name: "Nom de l’équipe" }), "Socle{Enter}");
    expect(onCreate).toHaveBeenCalledWith("Socle");
    await user.click(screen.getByRole("button", { name: "+ Nouvelle équipe" }));
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("textbox", { name: "Nom de l’équipe" })).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Portail" })).toBeInTheDocument();
  });
});
