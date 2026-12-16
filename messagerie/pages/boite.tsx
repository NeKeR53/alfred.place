// Recette : TriageQueue (tableau d’une ligne par mail, Archiver et Supprimer toujours visibles sur la ligne)
//
// Chargement : la liste suit l’état « mails » du dossier choisi (dernière valeur gardée, relue en arrière-plan) ; les
// dossiers et leurs non-lus suivent l’état « dossiers ». Un mail ouvert suit l’état « mail » de son identifiant. Rien
// n’est lu à l’ouverture par une fonction ; les gestes passent par les fonctions d’écriture, qui font relire ces états.
import {
  badge,
  functions,
  menu,
  notifyActionError,
  shell,
  useAlfredState,
  usePageContext,
  usePageState,
} from "@alfred/sdk";
import { ArrowDownWideNarrow, ListFilter, ListRestart, PenLine, RefreshCw } from "lucide-react";
import { useDeferredValue, useEffect, useState } from "react";
import {
  Badge,
  DropdownMenu,
  EmptyState,
  FormattedValue,
  IconButton,
  Page,
  SearchInput,
  Table,
  type TableColumn,
  Text,
  useOpenForm,
  Workspace,
} from "socle-ui";
import { Icones } from "../lib/boutons";
import { GestesMail, MailOuvert, rangement } from "../lib/mail-ouvert";
import { formulaireMail, ICONE, modifier } from "../lib/mails";
import { usePanneau } from "../lib/panneau";
import { type Dossier, type Mail, nom, PRIORITES, raccourcir, type ResumeMail } from "../lib/types";

interface Ligne extends ResumeMail {
  correspondant: string;
  [cle: string]: unknown;
}

/** Une ligne par mail : qui, le sujet, la priorité, quand, puis Archiver et Supprimer. */
const COLONNES: TableColumn[] = [
  { id: "correspondant", label: "De", width: 130, sortable: true },
  { id: "objet", label: "Sujet", width: 130, grow: true, sortable: true },
  { id: "priorite", label: "Priorité", width: 92, sortable: true },
  { id: "date", label: "Reçu", width: 114, sortable: true },
  { id: "gestes", label: "Actions", width: 78 },
];

const RANG: Record<string, number> = { urgent: 0, important: 1, normal: 2, faible: 3 };
const comparer = (a: Ligne, b: Ligne, colonne: string) =>
  colonne === "date"
    ? a.date.localeCompare(b.date)
    : colonne === "priorite"
      ? (RANG[a.priorite ?? ""] ?? 4) - (RANG[b.priorite ?? ""] ?? 4)
      : String(a[colonne]).localeCompare(String(b[colonne]), "fr");

const FILTRES = [
  { id: "tous", label: "Tous les mails" },
  { id: "non_lu", label: "Non lus" },
  { id: "suivi", label: "Suivis" },
  ...["urgent", "important", "normal", "faible"].map((id) => ({ id, label: PRIORITES[id].label })),
];
const garde = (l: Ligne, filtre: string) =>
  filtre === "tous" || (filtre === "non_lu" ? !l.lu : filtre === "suivi" ? l.suivi : l.priorite === filtre);

/** Un mail non lu se lit en gras, comme dans une messagerie. */
function cellule(l: Ligne, colonne: string) {
  if (colonne === "gestes") return <Icones gestes={rangement(l)} sujet={l.objet || "ce mail"} />;
  if (colonne === "priorite") {
    const p = l.priorite ? PRIORITES[l.priorite] : null;
    return p ? <Badge tone={p.tone}>{p.label}</Badge> : null;
  }
  if (colonne === "date") return <FormattedValue type="relative" value={l.date} />;
  const texte = colonne === "objet" ? l.objet || "(sans objet)" : l.correspondant;
  return l.lu ? texte : <Text as="span" weight="strong" truncate>{texte}</Text>;
}

const NOMS: Record<string, string> = {
  reception: "Boîte de réception",
  suivis: "Suivis",
  envoyes: "Envoyés",
  archives: "Archives",
  corbeille: "Corbeille",
};

/** Les mails d’un dossier ; un clic ouvre le mail dans le panneau de droite, à la place du précédent. */
export default function Boite() {
  const contexte = usePageContext();
  const dossier = contexte?.entry?.id ?? "reception";
  const pret = contexte !== undefined;
  const mails = useAlfredState<ResumeMail[]>(pret ? "mails" : null, { params: { dossier } });
  const dossiers = useAlfredState<Dossier[]>("dossiers");
  const openForm = useOpenForm();

  // Les dossiers en entrées du menu, sous Messagerie, avec leurs non-lus ; la boîte de réception est la section elle-même.
  const listeDossiers = dossiers.data;
  useEffect(() => {
    if (!listeDossiers) return;
    void menu.setEntries(
      listeDossiers
        .filter((d) => d.id !== "reception")
        .map((d) => ({ id: d.id, label: d.nom, icon: d.icone, ...(d.nonLus > 0 && d.id !== "corbeille" ? { badge: d.nonLus } : {}) })),
    );
    void badge.set(listeDossiers.find((d) => d.id === "reception")?.nonLus ?? 0);
  }, [listeDossiers]);

  const lignes: Ligne[] | undefined = mails.data?.map((m) => ({
    ...m,
    correspondant: m.dossier === "envoyes" ? `À : ${raccourcir(m.a, 40)}` : nom(m.de),
  }));

  const [cherche, setCherche] = useState("");
  const [filtre, setFiltre] = usePageState<string>("filtre", "tous");
  const [tri, setTri] = useState<{ column: string | number; direction: "ascending" | "descending" }>({ column: "date", direction: "descending" });
  const mots = useDeferredValue(cherche).toLowerCase();
  const vues = lignes
    ?.filter((l) => garde(l, filtre) && (!mots || [l.de, l.a, l.objet, l.apercu].join(" ").toLowerCase().includes(mots)))
    .sort((a, b) => comparer(a, b, String(tri.column)) * (tri.direction === "descending" ? -1 : 1));

  // Le premier mail est choisi d’office, sans être marqué lu : le panneau n’est jamais vide.
  const panneau = usePanneau(pret ? lignes?.map((l) => l.id) : undefined, vues?.[0]?.id);
  const { courant } = panneau;
  const lu = useAlfredState<{ mail: Mail | null }>(courant ? "mail" : null, { params: { id: courant ?? "" } });
  const ouvert = lignes?.find((l) => l.id === courant) ?? lu.data?.mail;

  /** Le mail remplace celui du panneau de droite ; l’ouvrir le marque lu. */
  const ouvrir = (l: Ligne) => {
    panneau.montrer(l.id);
    if (!l.lu) void modifier([l.id], "lu").catch((e: unknown) => notifyActionError({ label: "Marquer comme lu" }, e));
  };
  const trier = (tous: boolean) =>
    functions.call<{ tries: number; parIa: number; simples: number }>("trier-mails", { tous }).then((r) =>
      shell.notify({
        title: r.tries ? `${r.tries} mail${r.tries > 1 ? "s" : ""} trié${r.tries > 1 ? "s" : ""}` : "Rien à trier",
        description: r.simples ? "Décisions locales non installées : tri par mots-clés (Réglages → Modèles d’IA)." : undefined,
        tone: "success",
      }),
    );

  return (
    <Workspace id="messagerie-boite-moitie">
      <Workspace.Zone placement="center" label={NOMS[dossier] ?? "Messages"} header={false}>
        <Page
          fill
          toolbar={
            <>
              <SearchInput label="les mails" onChange={(c) => setCherche(c.text)} />
              <DropdownMenu trigger={<IconButton icon={<ListFilter {...ICONE} {...(filtre === "tous" ? {} : { color: "var(--accent)" })} />} label={`Afficher : ${FILTRES.find((f) => f.id === filtre)?.label ?? "Tous les mails"}`} />}>
                <DropdownMenu.Section selectionMode="single" selectedKeys={[filtre]} onSelectionChange={(cles) => setFiltre(String([...cles][0] ?? "tous"))}>
                  {FILTRES.map((f) => (
                    <DropdownMenu.Item key={f.id} id={f.id} label={f.label} />
                  ))}
                </DropdownMenu.Section>
              </DropdownMenu>
            </>
          }
          actions={[
            {
              id: "nouveau",
              label: "Nouveau mail",
              icon: <PenLine {...ICONE} />,
              primary: true,
              onPress: () => formulaireMail(openForm, { titre: "Nouveau mail" }),
            },
            { id: "trier", label: "Trier avec Alfred", icon: <ArrowDownWideNarrow {...ICONE} />, onPress: () => trier(false) },
            { id: "retrier", label: "Retrier tous les mails", icon: <ListRestart {...ICONE} />, onPress: () => trier(true) },
            {
              id: "actualiser",
              kind: "refresh",
              label: "Actualiser",
              icon: <RefreshCw {...ICONE} />,
              onPress: () => Promise.all([mails.refresh(), dossiers.refresh()]).then(() => undefined),
            },
          ]}
          onActionError={notifyActionError}
        >
          {mails.data && lignes?.length === 0 && !mails.error ? (
            <EmptyState
              title={dossier === "reception" ? "Boîte de réception vide" : `Aucun mail dans ${NOMS[dossier] ?? "ce dossier"}`}
              description="Les nouveaux mails arrivent ici."
            />
          ) : (
            <Table<Ligne>
              label={NOMS[dossier] ?? "Messages"}
              storageId="messagerie-mails-moitie"
              columns={COLONNES}
              rows={vues ?? []}
              renderCell={cellule}
              sortDescriptor={tri}
              onSortChange={setTri}
              searchTerms={mots ? [mots] : []}
              // Choisi d’office et pas encore lu : sans surlignage, pour qu’un simple clic l’ouvre et le marque lu.
              selectedKeys={lignes?.find((l) => l.id === courant)?.lu && courant ? [courant] : []}
              onSelectionChange={(cles) => {
                const l = vues?.find((x) => cles.has(x.id));
                if (l) ouvrir(l);
              }}
              onAction={(id) => {
                const l = vues?.find((x) => x.id === id);
                if (l) ouvrir(l);
              }}
              isLoading={mails.refreshing || !pret}
              hasError={Boolean(mails.error)}
              updatedAt={mails.checkedAt}
              onRetry={() => void mails.refresh()}
            />
          )}
        </Page>
      </Workspace.Zone>
      {courant ? (
        <Workspace.Zone
          placement="right"
          label="Mail"
          title={ouvert ? ouvert.objet || "(sans objet)" : "Mail"}
          display="fixed"
          defaultSize={panneau.moitie}
          actions={<GestesMail key={courant} id={courant} />}
        >
          <MailOuvert key={courant} id={courant} />
        </Workspace.Zone>
      ) : null}
    </Workspace>
  );
}
