// Recette : ListDetail (les réunions en liste ; la réunion choisie s’ouvre dans le panneau « reunion »)
//
// Chargement : la liste s’affiche dès sa lecture, puis se relit à chaque changement annoncé par le cœur
// (`useMeetingsLive`). La recherche dans les transcriptions part après la saisie, en valeur différée ; son échec se
// dit, et les titres restent cherchés dans la liste.
import {
  type MeetingHit,
  type MeetingInfo,
  meetings,
  notifyActionError,
  shell,
  useAsync,
  useMeetingsLive,
  usePageState,
} from "@alfred/sdk";
import { CircleStop, Mic, Settings2, Upload } from "lucide-react";
import { useDeferredValue, useEffect, useState } from "react";
import { type Action, ListPage, type ListPageColumn } from "socle-ui";
import { Reglages } from "../lib/reglages";
import { ETATS, message } from "../lib/reunions";

interface Ligne {
  id: string;
  title: string;
  createdAt: string;
  durationMs: number;
  speakers: number | null;
  status: string;
  found: string | null;
  [key: string]: unknown;
}

const icone = { size: 16, "aria-hidden": true } as const;

/** Recherche dans les transcriptions et les comptes rendus : le passage trouvé de chaque réunion. */
function useRecherche(texte: string): Map<string, MeetingHit> | undefined {
  const cherche = useDeferredValue(texte.trim());
  const trouves = useAsync(
    () => (cherche.length < 2 ? Promise.resolve([] as MeetingHit[]) : meetings.search(cherche)),
    [cherche],
  );
  useEffect(() => {
    if (trouves.error)
      void shell.notify({
        title: "Recherche dans les transcriptions impossible",
        description: message(trouves.error),
        tone: "error",
      });
  }, [trouves.error]);
  if (cherche !== texte.trim() || !trouves.data) return undefined;
  const parReunion = new Map<string, MeetingHit>();
  for (const trouve of trouves.data) if (!parReunion.has(trouve.meeting)) parReunion.set(trouve.meeting, trouve);
  return parReunion;
}

function lignes(liste: MeetingInfo[] | undefined, trouves: Map<string, MeetingHit> | undefined): Ligne[] | undefined {
  return liste?.map((reunion) => {
    const trouve = trouves?.get(reunion.id);
    return {
      id: reunion.id,
      title: reunion.title,
      createdAt: reunion.createdAt,
      durationMs: reunion.durationMs,
      speakers: reunion.diarized ? reunion.speakers : null,
      status: reunion.status,
      found: trouve && trouve.kind !== "title" ? trouve.snippet.replace(/[[\]]/g, "") : null,
    };
  });
}

export default function Reunions() {
  const liste = useAsync(() => meetings.list(), []);
  const direct = useMeetingsLive((evenement) => {
    // Un passage transcrit ne change pas la liste ; le reste (état, titre, voix, perte d’événements) la relit.
    if (evenement.name === "changed" && !evenement.payload?.models && !evenement.payload?.voices) liste.reload();
  });
  const [choisie, setChoisie] = usePageState<string | null>("choisie", null);
  const [texte, setTexte] = useState("");
  const [reglages, setReglages] = useState(false);
  const trouves = useRecherche(texte);

  const choisir = (id: string | null) => {
    setChoisie(id);
    void shell.publish(id ? { id } : null);
    void shell.setPanelVisible(Boolean(id));
  };
  // La réunion choisie a disparu (supprimée) : le panneau se ferme.
  useEffect(() => {
    if (choisie && liste.data && !liste.data.some((reunion) => reunion.id === choisie)) {
      setChoisie(null);
      void shell.publish(null);
      void shell.setPanelVisible(false);
    }
  }, [choisie, liste.data, setChoisie]);

  const enCours = liste.data?.find((reunion) => reunion.status === "recording");
  const colonnes: ListPageColumn<Ligne>[] = [
    { id: "title", label: "Titre", required: true },
    { id: "createdAt", label: "Date", type: "datetime" },
    { id: "durationMs", label: "Durée", type: "duration", durationUnit: "ms" },
    { id: "speakers", label: "Locuteurs", type: "number" },
    { id: "status", label: "État", type: "status", statuses: ETATS },
    ...(trouves?.size ? [{ id: "found", label: "Passage trouvé" }] : []),
  ];
  const importer = async () => {
    const creees = await meetings.pick();
    liste.reload();
    if (creees.length) choisir(creees[creees.length - 1].id);
  };
  const actions: Action[] = [
    enCours
      ? {
          id: "arreter",
          label: "Arrêter l’enregistrement",
          icon: <CircleStop {...icone} />,
          primary: true,
          confirm: {
            title: "Arrêter l’enregistrement ?",
            message: "La transcription se termine, puis les voix se séparent.",
            confirmLabel: "Arrêter",
          },
          onPress: () => meetings.stop().then(() => liste.reload()),
        }
      : {
          id: "enregistrer",
          label: "Enregistrer",
          icon: <Mic {...icone} />,
          primary: true,
          onPress: () =>
            meetings.start().then((reunion) => {
              liste.reload();
              choisir(reunion.id);
            }),
        },
    { id: "importer", label: "Importer un enregistrement…", icon: <Upload {...icone} />, onPress: importer },
    {
      id: "reglages",
      label: "Réglages des réunions…",
      icon: <Settings2 {...icone} />,
      onPress: () => setReglages(true),
    },
  ];
  const erreur = liste.error ?? direct.error;

  return (
    <>
      <ListPage<Ligne>
        title="Réunions"
        description="Enregistrez une réunion ou importez un fichier : Alfred transcrit, sépare les voix et rédige le compte rendu."
        storageId="reunions"
        rows={lignes(liste.data, trouves)}
        columns={colonnes}
        itemName={{ one: "réunion", other: "réunions" }}
        search={{
          label: "les réunions et leurs transcriptions",
          // Une réunion trouvée dans sa transcription reste affichée : la recherche du cœur l’a choisie.
          text: (ligne) => `${ligne.title} ${trouves?.has(ligne.id) ? texte : ""}`,
        }}
        onStateChange={(etat) => {
          if (etat.query !== texte) setTexte(etat.query);
        }}
        selectedId={choisie}
        onSelect={(ligne) => choisir(ligne?.id ?? null)}
        actions={actions}
        empty={{
          title: "Aucune réunion",
          description: "Lancez un enregistrement, ou importez le fichier audio d’une réunion passée.",
        }}
        isLoading={liste.refreshing && liste.data !== undefined}
        hasError={Boolean(erreur)}
        onRetry={() => {
          liste.reload();
          if (direct.error) direct.retry();
        }}
        onActionError={notifyActionError}
      />
      {reglages ? <Reglages onClose={() => setReglages(false)} /> : null}
    </>
  );
}
