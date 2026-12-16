// Une nouvelle réunion : la saisie, puis ses 10 prochains créneaux libres dans le panneau de droite du calendrier.
import { functions, shell, useAlfredState } from "@alfred/sdk";
import { CalendarPlus, ChevronLeft, ChevronRight, Pencil } from "lucide-react";
import { EmptyState, FormattedValue, type FormValues, type OpenFormFunction, Stack, Table, type TableColumn, Text, useOpenForm } from "socle-ui";
import { Icones } from "./boutons";
import { heure, leJour, plage } from "./heure";
import { ICONE } from "./mails";
import type { Contact, Creneau } from "./types";

export interface Demande {
  titre: string;
  description: string;
  duree: number;
  obligatoires: string;
  facultatifs: string;
  debut: string;
}

/** Les adresses d’un champ à choix multiple, en une chaîne « a, b ». */
const adresses = (valeur: unknown) =>
  (Array.isArray(valeur) ? valeur : String(valeur ?? "").split(","))
    .map((e) => String(e).trim())
    .filter(Boolean)
    .join(", ");

const enListe = (texte: string) => texte.split(",").map((e) => e.trim()).filter(Boolean);

/** Saisie d’une nouvelle réunion ; `chercher` montre ses créneaux. */
export function saisirReunion(ouvrir: OpenFormFunction, contacts: Contact[], chercher: (d: Demande) => void, initial?: FormValues) {
  const items = contacts.map((c) => ({ id: c.email, label: `${c.nom} <${c.email}>` }));
  return ouvrir({
    title: "Nouvelle réunion",
    description: "Alfred cherche les 10 prochains créneaux où vous et les invités obligatoires êtes libres.",
    fields: [
      { type: "text", name: "titre", label: "Titre", isRequired: true },
      { type: "textarea", name: "description", label: "Description", minRows: 3 },
      {
        type: "select",
        name: "duree",
        label: "Durée",
        defaultValue: "30",
        options: [
          { id: "15", label: "15 min" },
          { id: "30", label: "30 min" },
          { id: "45", label: "45 min" },
          { id: "60", label: "1 h" },
          { id: "90", label: "1 h 30" },
          { id: "120", label: "2 h" },
        ],
      },
      { type: "combobox", name: "obligatoires", label: "Invités obligatoires", description: "Leur agenda décide des créneaux. Une adresse inconnue se tape en entier.", items, selectionMode: "multiple", allowsCustomValue: true },
      { type: "combobox", name: "facultatifs", label: "Invités facultatifs", description: "Ils sont invités, mais leur agenda ne bloque pas.", items, selectionMode: "multiple", allowsCustomValue: true },
      { type: "text", name: "debut", label: "À partir du", description: "Date au format AAAA-MM-JJ ; aujourd’hui si vide." },
    ],
    initialValues: initial,
    submitLabel: "Chercher les créneaux",
    onSubmit: (v) =>
      chercher({
        titre: String(v.titre ?? "").trim(),
        description: String(v.description ?? ""),
        duree: Number(v.duree ?? 30),
        obligatoires: adresses(v.obligatoires),
        facultatifs: adresses(v.facultatifs),
        debut: String(v.debut ?? "").trim(),
      }),
  });
}

const useCreneaux = (d: Demande) =>
  useAlfredState<{ creneaux: Creneau[] }>("creneaux", {
    params: { obligatoires: d.obligatoires, facultatifs: d.facultatifs, duree: d.duree, debut: d.debut },
  });

/** Dans l’en-tête du panneau : changer de semaine, ou revoir la demande. */
export function GestesCreneaux({ demande, chercher }: { demande: Demande; chercher: (d: Demande) => void }) {
  const openForm = useOpenForm();
  const contacts = useAlfredState<Contact[]>("contacts");
  const premier = useCreneaux(demande).data?.creneaux[0];
  const semaine = (decalage: number) => {
    const base = premier ? new Date(premier.debut) : demande.debut ? new Date(`${demande.debut}T00:00`) : new Date();
    const lundi = new Date(base.getFullYear(), base.getMonth(), base.getDate() - ((base.getDay() + 6) % 7) + 7 * decalage);
    const debut = `${lundi.getFullYear()}-${String(lundi.getMonth() + 1).padStart(2, "0")}-${String(lundi.getDate()).padStart(2, "0")}`;
    chercher({ ...demande, debut });
  };
  return (
    <Icones
      sujet={demande.titre}
      gestes={[
        { id: "precedente", label: "Semaine précédente", icon: <ChevronLeft {...ICONE} />, onPress: () => semaine(-1) },
        { id: "suivante", label: "Semaine suivante", icon: <ChevronRight {...ICONE} />, onPress: () => semaine(1) },
        {
          id: "modifier",
          label: "Modifier la demande",
          icon: <Pencil {...ICONE} />,
          onPress: () =>
            saisirReunion(openForm, contacts.data ?? [], chercher, {
              ...demande,
              duree: String(demande.duree),
              obligatoires: enListe(demande.obligatoires),
              facultatifs: enListe(demande.facultatifs),
            }),
        },
      ]}
    />
  );
}

interface Ligne {
  id: string;
  c: Creneau;
  absents: string;
}

const COLONNES: TableColumn[] = [
  { id: "jour", label: "Jour", width: 110 },
  { id: "horaire", label: "Horaire", width: 112 },
  { id: "gestes", label: "Choisir", width: 70 },
];
/** Seulement avec des invités facultatifs. */
const ABSENTS: TableColumn = { id: "absents", label: "Facultatifs pris", width: 120 };

/** Les créneaux libres ; le bouton de la ligne crée la réunion et envoie les invitations. */
export function Creneaux({ demande, onCree }: { demande: Demande; onCree: () => void }) {
  const contacts = useAlfredState<Contact[]>("contacts");
  const creneaux = useCreneaux(demande);
  const nomDe = (email: string) => contacts.data?.find((c) => c.email === email)?.nom ?? email;
  const lignes: Ligne[] = (creneaux.data?.creneaux ?? []).map((c) => ({ id: c.id, c, absents: c.facultatifsAbsents.map(nomDe).join(", ") }));
  const invites = [...enListe(demande.obligatoires), ...enListe(demande.facultatifs)].map(nomDe).join(", ");
  const choisir = async (c: Creneau) => {
    await functions.call("creer-reunion", {
      titre: demande.titre,
      description: demande.description,
      debut: c.debut,
      fin: c.fin,
      obligatoires: demande.obligatoires,
      facultatifs: demande.facultatifs,
    });
    await shell.notify({ title: "Réunion créée", description: `${demande.titre}, ${leJour(c.debut)} à ${heure(c.debut)}. Les invitations sont parties.`, tone: "success" });
    onCree();
  };
  return (
    <Stack gap={16} padding={16}>
      <Text size="meta" tone="muted">{`${demande.duree} min, ${invites ? `avec ${invites}` : "sans invité"}`}</Text>
      {creneaux.data && lignes.length === 0 && !creneaux.error ? (
        <EmptyState
          size="compact"
          title="Aucun créneau libre"
          description="Essayez une autre semaine, une durée plus courte ou moins d’invités obligatoires."
        />
      ) : (
        <Table<Ligne>
          label="Créneaux libres"
          storageId="messagerie-creneaux-panneau"
          columns={demande.facultatifs ? [...COLONNES, ABSENTS] : COLONNES}
          rows={lignes}
          renderCell={(l, colonne) =>
            colonne === "jour" ? (
              <FormattedValue type="date" value={l.c.debut} />
            ) : colonne === "horaire" ? (
              plage(l.c)
            ) : colonne === "absents" ? (
              l.absents || "—"
            ) : (
              <Icones
                sujet={`${leJour(l.c.debut)} à ${heure(l.c.debut)}`}
                gestes={[{ id: "choisir", label: "Créer la réunion à ce créneau", icon: <CalendarPlus {...ICONE} />, onPress: () => choisir(l.c) }]}
              />
            )
          }
          isLoading={creneaux.refreshing}
          hasError={Boolean(creneaux.error)}
          updatedAt={creneaux.checkedAt}
          onRetry={() => void creneaux.refresh()}
        />
      )}
    </Stack>
  );
}
