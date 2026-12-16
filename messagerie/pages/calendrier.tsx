// Recette : ListDetail (les réunions d’aujourd’hui et de demain dans un tableau, une ligne par réunion ; la réunion
// choisie s’ouvre dans le panneau de droite : Détail, Enregistrement. Les créneaux d’une nouvelle réunion aussi.)
//
// Chargement : le tableau suit l’état « evenements » (dernière valeur gardée, relue en arrière-plan) ; les créneaux
// suivent l’état « creneaux » des invités choisis. L’enregistrement en cours se lit à part : il n’attend pas l’agenda.
// Les gestes passent par les fonctions d’écriture, qui font relire ces états.
import { notifyActionError, shell, useAlfredState, usePageState } from "@alfred/sdk";
import { CalendarPlus, RefreshCw } from "lucide-react";
import { Badge, EmptyState, Page, SegmentedControl, Skeleton, Stack, Table, type TableColumn, useOpenForm, Workspace } from "socle-ui";
import { Icones } from "../lib/boutons";
import { type EnCours, useEnregistrementEnCours } from "../lib/enregistrement-en-cours";
import { EnregistrementReunion } from "../lib/enregistrement-reunion";
import { plage } from "../lib/heure";
import { ICONE } from "../lib/mails";
import { Creneaux, type Demande, GestesCreneaux, saisirReunion } from "../lib/nouvelle-reunion";
import { usePanneau } from "../lib/panneau";
import {
  BandeEnregistrement,
  gesteSupprimer,
  GestesReunionOuverte,
  gestesReponse,
  gestesReunion,
  MA_REPONSE,
  nomOrganisateur,
  ReunionOuverte,
} from "../lib/reunions";
import { type Agenda, type Contact, type Evenement, maReponse } from "../lib/types";

interface LigneReunion {
  id: string;
  e: Evenement;
  qui: string;
  titre: string;
  horaire: string;
}

/**
 * Une ligne par réunion : qui la demande, le sujet, quand, puis les gestes. Ils passent avant ma réponse, pour que le
 * micro reste visible dans la moitié gauche ; ma réponse se lit aussi sur les boutons « Présent ? ».
 */
const COLONNES: TableColumn[] = [
  { id: "qui", label: "Demandée par", width: 112 },
  { id: "titre", label: "Sujet", width: 110, grow: true },
  { id: "horaire", label: "Horaire", width: 110 },
  { id: "gestes", label: "Réunion", width: 104 },
  { id: "repondre", label: "Présent ?", width: 80 },
  { id: "reponse", label: "Ma réponse", width: 100 },
];

const VOLETS = [
  { value: "detail", label: "Détail" },
  { value: "enregistrement", label: "Enregistrement" },
];

/** Dans le panneau de droite, à la place d’une réunion : les créneaux de celle qu’on prépare. */
const NOUVELLE = "nouvelle-reunion";

const jourDe = (iso: string) => new Date(iso).toDateString();

/** Les réunions d’aujourd’hui et de demain ; un clic ouvre la réunion dans le panneau de droite. */
export default function Calendrier() {
  const openForm = useOpenForm();
  const agenda = useAlfredState<Agenda>("evenements", { params: { jours: 2 } });
  const contacts = useAlfredState<Contact[]>("contacts");
  const { enCours, relire } = useEnregistrementEnCours();
  const [volet, setVolet] = usePageState<string>("volet", "detail");
  const [demande, setDemande] = usePageState<Demande | null>("demande", null);
  const moi = agenda.data?.moi ?? "";
  const tous = agenda.data?.evenements ?? [];
  const panneau = usePanneau(agenda.data ? [...tous.map((e) => e.id), ...(demande ? [NOUVELLE] : [])] : undefined, tous[0]?.id);
  const { courant } = panneau;
  const ouverte = tous.find((e) => e.id === courant);
  const preparee = courant === NOUVELLE ? demande : null;
  const lignes: LigneReunion[] = tous.map((e) => ({ id: e.id, e, qui: nomOrganisateur(e, moi), titre: e.titre, horaire: plage(e) }));

  /** La réunion remplace celle du panneau de droite. */
  const ouvrir = (id: string, sur = "detail") => {
    panneau.montrer(id);
    setVolet(sur);
  };
  const chercher = (d: Demande) => {
    setDemande(d);
    panneau.montrer(NOUVELLE);
  };
  /** Le direct s’ouvre dans le panneau de sa réunion ; sans réunion au calendrier, la page Enregistrements le montre. */
  const voirDirect = (d: EnCours) =>
    d.evenementId && tous.some((e) => e.id === d.evenementId)
      ? ouvrir(d.evenementId, "enregistrement")
      : shell.navigate("messagerie/enregistrements");
  const cellule = (l: LigneReunion, colonne: string) => {
    if (colonne === "reponse") {
      const r = MA_REPONSE[maReponse(l.e, moi) ?? "organise"];
      return <Badge tone={r.tone}>{r.label}</Badge>;
    }
    if (colonne === "repondre") return <Icones sujet={l.titre} gestes={gestesReponse(l.e, moi)} />;
    if (colonne === "gestes")
      return (
        <Icones
          sujet={l.titre}
          gestes={[
            ...gestesReunion(l.e, enCours, relire),
            ...(l.e.organisateur === moi ? [gesteSupprimer(l.e)] : []),
          ]}
        />
      );
    return String(l[colonne as "qui" | "titre" | "horaire"]);
  };

  return (
    <Workspace id="messagerie-calendrier-moitie">
      <Workspace.Zone placement="center" label="Calendrier" header={false}>
        <Page
          fill
          toolbar={enCours ? <BandeEnregistrement enCours={enCours} relire={relire} avecTitre onDirect={() => voirDirect(enCours)} /> : undefined}
          actions={[
            {
              id: "nouvelle",
              label: "Nouvelle réunion",
              icon: <CalendarPlus {...ICONE} />,
              primary: true,
              onPress: () => saisirReunion(openForm, contacts.data ?? [], chercher),
            },
            { id: "actualiser", kind: "refresh", label: "Actualiser", icon: <RefreshCw {...ICONE} />, onPress: () => agenda.refresh().then(() => undefined) },
          ]}
          onActionError={notifyActionError}
        >
          {agenda.data && tous.length === 0 && !agenda.error ? (
            <EmptyState title="Aucune réunion aujourd’hui ni demain" description="Créez-en une avec « Nouvelle réunion »." />
          ) : (
            <Table<LigneReunion>
              label="Réunions d’aujourd’hui et de demain"
              storageId="messagerie-reunions-moitie"
              columns={COLONNES}
              rows={lignes}
              renderCell={cellule}
              groupBy={(l) => (jourDe(l.e.debut) === new Date().toDateString() ? "Aujourd’hui" : "Demain")}
              selectedKeys={ouverte ? [ouverte.id] : []}
              onSelectionChange={(cles) => {
                const id = [...cles][0];
                if (id !== undefined) ouvrir(String(id));
              }}
              onAction={(id) => ouvrir(String(id))}
              isLoading={agenda.refreshing || (agenda.data === undefined && !agenda.error)}
              hasError={Boolean(agenda.error)}
              updatedAt={agenda.checkedAt}
              onRetry={() => void agenda.refresh()}
            />
          )}
        </Page>
      </Workspace.Zone>
      {preparee ? (
        <Workspace.Zone
          placement="right"
          label="Nouvelle réunion"
          title={preparee.titre}
          display="fixed"
          defaultSize={panneau.moitie}
          actions={<GestesCreneaux demande={preparee} chercher={chercher} />}
        >
          <Creneaux demande={preparee} onCree={() => setDemande(null)} />
        </Workspace.Zone>
      ) : courant ? (
        <Workspace.Zone
          placement="right"
          label="Réunion"
          title={ouverte?.titre ?? "Réunion"}
          display="fixed"
          defaultSize={panneau.moitie}
          actions={ouverte ? <GestesReunionOuverte key={courant} e={ouverte} moi={moi} /> : undefined}
        >
          {ouverte ? (
            <Stack gap={0}>
              <Stack direction="row" padding={{ x: 16, top: 12 }}>
                <SegmentedControl label="Vue de la réunion" options={VOLETS} value={volet} onChange={setVolet} />
              </Stack>
              {volet === "enregistrement" ? (
                <EnregistrementReunion key={courant} e={ouverte} enCours={enCours} relire={relire} />
              ) : (
                <ReunionOuverte key={courant} e={ouverte} moi={moi} enCours={enCours} relire={relire} onDirect={() => setVolet("enregistrement")} />
              )}
            </Stack>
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
