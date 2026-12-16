// Recette : ListDetail (les enregistrements dans un tableau ; l’enregistrement choisi s’ouvre dans le panneau de droite :
// la réécoute, puis Récapitulatif, Transcription et Personnes)
//
// Chargement : la liste lit la base du module et les réunions du cœur (`meetings.list`), puis se relit à chaque
// changement annoncé par le cœur (`useMeetingsLive`). Un enregistrement ouvert lit ses parties ; les passages transcrits
// s’ajoutent en direct sans relecture. Le son se lit par tranches, au clic seulement.
import { db, meetings, notifyActionError, useAsync, usePageState } from "@alfred/sdk";
import { CircleStop, Mic } from "lucide-react";
import { useState } from "react";
import {
  Badge,
  EmptyState,
  FormattedValue,
  Page,
  SearchInput,
  SegmentedControl,
  Skeleton,
  Stack,
  Table,
  type TableColumn,
  Text,
  useOpenForm,
  Workspace,
} from "socle-ui";
import { Icones } from "../lib/boutons";
import { type EnregistrementLu, Recapitulatif, Resume, Transcription, useEnregistrement } from "../lib/enregistrement-complet";
import { Personnes } from "../lib/enregistrement-ouvert";
import { demarrer, type Enregistrement, ETATS } from "../lib/enregistrements";
import { gesteRenommer, gestesEnregistrement, type LigneEnregistrement, useEnregistrements } from "../lib/enregistrements-liste";
import { ICONE } from "../lib/mails";
import { usePanneau } from "../lib/panneau";

/** L’essentiel et les gestes d’abord, visibles dans la moitié gauche ; les trois compteurs ensuite. */
const COLONNES: TableColumn[] = [
  { id: "titre", label: "Réunion", width: 140, grow: true },
  { id: "creeLe", label: "Date", width: 160 },
  { id: "dureeMs", label: "Durée", width: 84, align: "end" },
  { id: "etat", label: "État", width: 90 },
  { id: "gestes", label: "Actions", width: 78 },
  { id: "enregistrements", label: "Enregistrements", width: 135, align: "end" },
  { id: "personnes", label: "Participants", width: 110, align: "end" },
  { id: "analyses", label: "Analyses", width: 95, align: "end" },
];

/** Saisie d’un nouvel enregistrement, pour une réunion sans préavis. */
function nouveau(openForm: ReturnType<typeof useOpenForm>, apres: (id: string) => void) {
  return openForm({
    title: "Nouvel enregistrement",
    description: "L’enregistrement continue en arrière-plan, même si vous changez de page.",
    fields: [
      { type: "text", name: "titre", label: "Titre", isRequired: true, defaultValue: "Réunion" },
      {
        type: "number",
        name: "participants",
        label: "Nombre de personnes",
        description: "Facultatif : les voix se séparent mieux quand il est connu.",
        min: 1,
        max: 20,
      },
    ],
    submitLabel: "Enregistrer",
    onSubmit: async (v) => {
      const titre = String(v.titre ?? "Réunion").trim() || "Réunion";
      apres(await demarrer({ titre, participants: typeof v.participants === "number" ? v.participants : null }));
    },
  });
}

/** Les enregistrements ; un clic ouvre l’enregistrement dans le panneau de droite, à la place du précédent. */
export default function Enregistrements() {
  const openForm = useOpenForm();
  const [cherche, setCherche] = useState("");
  const { lignes, enCours, enLecture, erreur, reessayer, recharger } = useEnregistrements();
  const conservation = useAsync(
    () => db.query<{ valeur: string }>("SELECT valeur FROM messagerie_reglages WHERE cle = 'conservation_jours'"),
    [],
  );
  const jours = Number(conservation.data?.[0]?.valeur ?? 30);
  const mots = cherche.toLowerCase();
  const vues = (lignes ?? []).filter((l) => !mots || l.titre.toLowerCase().includes(mots));
  const panneau = usePanneau(lignes?.map((l) => l.id), vues[0]?.id);
  const { courant } = panneau;
  const ouverte = lignes?.find((l) => l.id === courant);

  const cellule = (l: LigneEnregistrement, colonne: string) => {
    if (colonne === "gestes") return <Icones gestes={gestesEnregistrement(l, Boolean(enCours), recharger)} sujet={l.titre} />;
    if (colonne === "etat") return <Badge tone={ETATS[l.etat].tone}>{ETATS[l.etat].label}</Badge>;
    if (colonne === "creeLe") return <FormattedValue type="datetime" value={l.creeLe} />;
    if (colonne === "dureeMs") return <FormattedValue type="duration" durationUnit="ms" value={l.dureeMs} />;
    return l[colonne as "titre"] ?? "—";
  };

  return (
    <Workspace id="messagerie-enregistrements-moitie">
      <Workspace.Zone placement="center" label="Enregistrements" header={false}>
        <Page
          fill
          toolbar={<SearchInput label="les enregistrements" onChange={(c) => setCherche(c.text)} />}
          actions={[
            enCours
              ? {
                  id: "arreter",
                  label: "Arrêter l’enregistrement",
                  icon: <CircleStop {...ICONE} />,
                  primary: true,
                  onPress: () => meetings.stop().then(recharger),
                }
              : {
                  id: "nouveau",
                  label: "Nouvel enregistrement",
                  icon: <Mic {...ICONE} />,
                  primary: true,
                  onPress: () =>
                    nouveau(openForm, (id) => {
                      recharger();
                      panneau.montrer(id);
                    }),
                },
          ]}
          onActionError={notifyActionError}
          footer={
            <Text size="meta" tone="muted">
              {jours > 0 ? `Un enregistrement se supprime seul après ${jours} jours.` : "Les enregistrements sont gardés sans limite."}
            </Text>
          }
        >
          {lignes?.length === 0 && !erreur ? (
            <EmptyState
              title="Aucun enregistrement"
              description="Lancez l’enregistrement d’une réunion depuis le calendrier, ou d’une réunion sans préavis ici."
            />
          ) : (
            <Table<LigneEnregistrement>
              label="Enregistrements"
              storageId="messagerie-enregistrements-moitie"
              columns={COLONNES}
              rows={vues}
              renderCell={cellule}
              searchTerms={mots ? [cherche] : []}
              selectedKeys={courant ? [courant] : []}
              onSelectionChange={(cles) => {
                const id = [...cles][0];
                if (id !== undefined) panneau.montrer(String(id));
              }}
              onAction={(id) => panneau.montrer(String(id))}
              isLoading={enLecture}
              hasError={Boolean(erreur)}
              onRetry={reessayer}
            />
          )}
        </Page>
      </Workspace.Zone>
      {courant ? (
        <Workspace.Zone
          placement="right"
          label="Enregistrement"
          title={ouverte?.titre ?? "Enregistrement"}
          display="fixed"
          defaultSize={panneau.moitie}
          actions={
            ouverte ? (
              <Icones
                key={courant}
                sujet={ouverte.titre}
                gestes={[gesteRenommer(openForm, ouverte.e, recharger), ...gestesEnregistrement(ouverte, Boolean(enCours), recharger)]}
              />
            ) : undefined
          }
        >
          {ouverte ? (
            <Ouvert key={courant} e={ouverte.e} />
          ) : (
            <Stack padding={16}>
              <Skeleton shape="rect" height={220} />
            </Stack>
          )}
        </Workspace.Zone>
      ) : null}
    </Workspace>
  );
}

/** L’enregistrement dans le panneau : la réécoute en tête, puis ses trois volets. */
function Ouvert({ e }: { e: Enregistrement }) {
  const openForm = useOpenForm();
  const r = useEnregistrement(e.id, `${e.titre}|${e.parties.join(",")}`);
  const [volet, setVolet] = usePageState<string>("volet", "recapitulatif");

  const nommer = (g: EnregistrementLu["gens"][number]) =>
    openForm({
      title: `Nommer ${g.nom}`,
      fields: [
        { type: "text", name: "nom", label: "Nom", isRequired: true, defaultValue: g.nomme ? g.nom : "" },
        {
          type: "checkbox",
          name: "retenir",
          label: "Reconnaître cette voix",
          description: "Alfred la nommera seul dans les prochaines réunions.",
          defaultValue: true,
        },
      ],
      submitLabel: "Nommer",
      onSubmit: async (v) => {
        await meetings.nameSpeaker(g.partie, g.locuteur, String(v.nom).trim(), v.retenir !== false);
        r.rechargerParties();
      },
    });
  const nbAnalyses = r.analyses.data?.length ?? 0;

  return (
    <Stack gap={0}>
      <Stack gap={12} padding={16}>
        <Resume r={r} />
        <Stack direction="row">
          <SegmentedControl
            label="Vue de l’enregistrement"
            options={[
              { value: "recapitulatif", label: "Récapitulatif", ...(nbAnalyses ? { meta: nbAnalyses } : {}) },
              { value: "transcription", label: "Transcription" },
              { value: "personnes", label: "Personnes", ...(r.gens.length ? { meta: r.gens.length } : {}) },
            ]}
            value={volet}
            onChange={setVolet}
          />
        </Stack>
      </Stack>
      {volet === "personnes" ? (
        <Personnes gens={r.gens} exemple={r.exemple} enregistre={r.enregistre} onNommer={nommer} />
      ) : volet === "transcription" ? (
        <Stack gap={16} padding={16}>
          <Transcription r={r} />
        </Stack>
      ) : (
        <Recapitulatif r={r} />
      )}
    </Stack>
  );
}
