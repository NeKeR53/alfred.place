// Recette : TriageQueue (messages qui arrivent, lus et rangés un par un)
import { Notice, Row, Stack, Text } from "@alfred/kit";
import {
  ai,
  badge,
  db,
  functions,
  notifyActionError,
  shell,
  useAsync,
  usePageState,
} from "@alfred/sdk";
import { Bot, ChevronLeft, ChevronRight, RefreshCw, SquarePen } from "lucide-react";
import { useEffect, useState } from "react";
import {
  Avatar,
  Page,
  PageSection,
  SearchInput,
  Select,
  type StatusMap,
  Table,
  type TableColumn,
  SegmentedControl,
  useOpenForm,
} from "socle-ui";
import { badge as pastille, discret, quand, raisonIndisponible } from "../lib/affichage";
import { type Analyse, analysesConnues, type Classement, classementsConnus, lirePoints } from "../lib/points";
import { usePageMessages, useComptesOutlook, useDossiersOutlook } from "../lib/etats";
import { useJugementsGardes } from "../lib/progressif";

interface Message {
  id: string;
  objet: string;
  expediteur: string;
  expediteurAdresse: string;
  destinataires: string[];
  recu: string | null;
  lu: boolean;
  brouillon: boolean;
  pieces: boolean;
  extrait: string;
  important: boolean;
  url: string | null;
}

interface Ligne extends Message {
  etat: "lu" | "non_lu" | "brouillon";
}

const ETATS: StatusMap = {
  non_lu: { label: "Non lu", tone: "warning" },
  lu: { label: "Lu", tone: "neutral" },
  brouillon: { label: "Brouillon", tone: "neutral" },
};

const TAILLE = 40;
/** Messages parcourus, au plus, quand la vue est filtrée par point d’entrée. */
const BALAYAGE = 300;
const DOUTEUX = "__douteux";
const AUCUN = "__aucun";

function correspondAuPoint(filtre: string, classement: Classement): boolean {
  if (filtre === DOUTEUX) return classement.statut === "douteux";
  if (filtre === AUCUN) return classement.statut === "aucun";
  return classement.statut === "classe" && classement.point === filtre;
}

export default function BoitePage() {
  const [recherche, setRecherche] = usePageState<string>("outlook.boite.recherche", "");
  const openForm = useOpenForm();
  const [dossier, setDossier] = usePageState<string>("outlook.boite.dossier", "");
  const [expediteur, setExpediteur] = usePageState<string>("outlook.boite.expediteur", "");
  const [vue, setVue] = usePageState<string>("outlook.boite.vue", "tous");
  const [point, setPoint] = usePageState<string>("outlook.boite.point", "");
  const [page, setPage] = usePageState<number>("outlook.boite.page", 1);
  const [selection, setSelection] = usePageState<string | null>("outlook.boite.selection", null);

  const { comptes, pret, indisponible } = useComptesOutlook();
  const listeComptes = comptes.data?.comptes ?? [];
  const compte = listeComptes.find((element) => element.default)?.id ?? listeComptes[0]?.id ?? "";

  const preferences = useAsync(
    () => db.query<{ cle: string; valeur: string }>("SELECT cle, valeur FROM outlook_reglages"),
    [],
  );
  function preference(cle: string, defaut: string): string {
    return preferences.data?.find((ligne) => ligne.cle === cle)?.valeur ?? defaut;
  }

  const { dossiers, liste: listeDossiers, options: optionsDossiers, boite } = useDossiersOutlook(
    pret && Boolean(compte),
    compte,
  );

  useEffect(() => {
    if (dossier) return;
    const defaut = preference("dossier_actif", "") || boite;
    if (defaut) setDossier(defaut);
  }, [dossier, preferences.data, boite]);

  // Outlook absent ou fermé : la pastille ne doit pas garder un ancien nombre.
  useEffect(() => {
    if (comptes.error || (comptes.data && !comptes.data.pret)) void badge.clear({ page: "boite-de-reception" });
  }, [comptes.data, comptes.error]);

  useEffect(() => {
    const info = listeDossiers.find((element) => element.id === boite);
    if (info) void badge.set(info.nonLus, { page: "boite-de-reception" });
  }, [listeDossiers, boite]);

  // Un correspondant choisi dans l’onglet Correspondants : filtrer ses messages.
  const [nomChoisi, setNomChoisi] = usePageState<string>("outlook.boite.expediteurNom", "");
  useEffect(() => {
    const choix = preference("expediteur_actif", "");
    if (!choix) return;
    const [adresse, nom] = choix.split("|");
    setExpediteur(adresse);
    setNomChoisi(nom || adresse);
    setPage(1);
    void db.execute("DELETE FROM outlook_reglages WHERE cle = 'expediteur_actif'").then(() => preferences.reload());
  }, [preferences.data]);

  const points = useAsync(() => lirePoints(true), []);
  const listePoints = points.data ?? [];
  const filtrePoint = point && (point === DOUTEUX || point === AUCUN || listePoints.some((p) => p.id === point)) ? point : "";

  // Messages suivis en direct : une page du dossier, ou les derniers messages quand un point d’entrée filtre la vue.
  const actif = pret && Boolean(compte) && Boolean(dossier || boite);
  const criteres = {
    compte,
    dossier: dossier || boite,
    recherche,
    expediteur,
    nonLus: vue === "nonLus",
  };
  const pageSimple = usePageMessages<Message>(actif && !filtrePoint, {
    ...criteres,
    debut: (page - 1) * TAILLE,
    limite: TAILLE,
  });
  const lot1 = usePageMessages<Message>(actif && Boolean(filtrePoint), { ...criteres, debut: 0, limite: 100 });
  const lot2 = usePageMessages<Message>(actif && Boolean(filtrePoint) && Boolean(lot1.data?.suivant), {
    ...criteres,
    debut: 100,
    limite: 100,
  });
  const lot3 = usePageMessages<Message>(actif && Boolean(filtrePoint) && Boolean(lot2.data?.suivant), {
    ...criteres,
    debut: 200,
    limite: 100,
  });
  // Filtre par point d’entrée : les derniers messages déjà classés (base du module) et ceux de ce point. Classer est
  // un geste (choisir le point, ou « Classer ») : ouvrir la page ne lance aucune fonction.
  const derniers = filtrePoint && lot1.data ? [lot1.data, lot2.data, lot3.data].flatMap((lot) => lot?.messages ?? []).slice(0, BALAYAGE) : [];
  const idsDerniers = derniers.map((m) => m.id).join("|");
  const [versionClassements, setVersionClassements] = useState(0);
  const filtres = useAsync(async () => {
    if (!filtrePoint || !lot1.data) return null;
    const connus = await classementsConnus(derniers.map((m) => m.id));
    return {
      trouves: derniers.filter((m) => {
        const c = connus.get(m.id);
        return c !== undefined && correspondAuPoint(filtrePoint, c);
      }),
      aClasser: derniers.filter((m) => !connus.has(m.id)),
    };
    // biome-ignore lint/correctness/useExhaustiveDependencies: les messages comptent par leurs identifiants.
  }, [filtrePoint, idsDerniers, versionClassements]);
  const [classementEnCours, setClassementEnCours] = useState(false);
  /** Classe les messages pas encore classés, par lots de 50, puis relit les classements gardés. */
  const classer = async (messagesAClasser: readonly Message[]) => {
    if (!messagesAClasser.length) return;
    setClassementEnCours(true);
    try {
      for (let i = 0; i < messagesAClasser.length; i += 50) {
        await functions.call("classer-messages", {
          messages: messagesAClasser.slice(i, i + 50).map((m) => ({
            id: m.id,
            objet: m.objet,
            expediteur: m.expediteur,
            expediteurAdresse: m.expediteurAdresse,
            extrait: m.extrait,
          })),
        });
      }
    } catch (erreur) {
      notifyActionError({ label: "Classer les messages" }, erreur);
    } finally {
      setClassementEnCours(false);
      setVersionClassements((n) => n + 1);
    }
  };
  const messages = filtrePoint
    ? {
        data: filtres.data
          ? { messages: filtres.data.trouves.slice((page - 1) * TAILLE, page * TAILLE), suivant: filtres.data.trouves.length > page * TAILLE }
          : undefined,
        loading: lot1.loading || filtres.loading,
        refreshing: lot1.refreshing || filtres.refreshing || classementEnCours,
        error: (lot1.error && !lot1.data ? lot1.error : undefined) ?? filtres.error,
      }
    : {
        data: actif ? pageSimple.data : undefined,
        loading: pageSimple.loading,
        refreshing: pageSimple.refreshing,
        error: pageSimple.error && !pageSimple.data ? pageSimple.error : undefined,
      };
  const relire = () => {
    void dossiers.refresh();
    if (filtrePoint) void Promise.all([lot1.refresh(), lot2.refresh(), lot3.refresh()]);
    else void pageSimple.refresh();
  };

  const lignes: Ligne[] = (messages.data?.messages ?? []).map((message) => ({
    ...message,
    etat: message.brouillon ? "brouillon" : message.lu ? "lu" : "non_lu",
  }));

  // Lecture locale (hameçonnage, urgence, réponse attendue) et point d’entrée de chaque message affiché : ceux qui sont
  // gardés tout de suite ; la relève juge les derniers arrivés, « Analyser et classer » les autres.
  const aJugerMessages = lignes.map((m) => ({
    id: m.id,
    objet: m.objet,
    expediteur: m.expediteur,
    expediteurAdresse: m.expediteurAdresse,
    extrait: m.extrait,
  }));
  const signatureMessages = aJugerMessages.map((m) => m.id).join("|");
  const lecture = useJugementsGardes<Analyse, (typeof aJugerMessages)[number]>({
    signature: signatureMessages,
    lire: async () => {
      const resultats = await analysesConnues(aJugerMessages.map((m) => m.id));
      return { resultats, aJuger: aJugerMessages.filter((m) => !resultats.has(m.id)) };
    },
    fonction: "analyser-messages",
    entree: (lot) => ({ messages: lot }),
    taille: 3,
  });
  const classement = useJugementsGardes<Classement, (typeof aJugerMessages)[number]>({
    signature: `${signatureMessages}#${listePoints.map((p) => p.id + p.nom + p.description).join(",")}`,
    lire: async () => {
      if (listePoints.length === 0) return { resultats: new Map<string, Classement>(), aJuger: [] };
      const resultats = await classementsConnus(aJugerMessages.map((m) => m.id));
      return { resultats, aJuger: aJugerMessages.filter((m) => !resultats.has(m.id)) };
    },
    fonction: "classer-messages",
    entree: (lot) => ({ messages: lot }),
  });

  const expediteurs: Array<{ id: string; label: string }> = [];
  const vus = new Set<string>();
  if (expediteur) {
    vus.add(expediteur);
    expediteurs.push({ id: expediteur, label: nomChoisi || expediteur });
  }
  for (const message of lignes) {
    if (!message.expediteurAdresse || vus.has(message.expediteurAdresse)) continue;
    vus.add(message.expediteurAdresse);
    expediteurs.push({ id: message.expediteurAdresse, label: message.expediteur });
  }

  function choisirDossier(nouveau: string) {
    setDossier(nouveau);
    setSelection(null);
    setPage(1);
    void db.execute(
      `INSERT INTO outlook_reglages (cle, valeur) VALUES ('dossier_actif', ?)
       ON CONFLICT(cle) DO UPDATE SET valeur = excluded.valeur`,
      [nouveau],
    );
  }

  function ouvrir(message: Ligne) {
    setSelection(message.id);
    void shell.publish(message.id);
    void shell.setPanelVisible(true);
    if (!message.lu && preference("marquer_lu_ouverture", "1") === "1") {
      void functions
        .call("marquer-message", { instance: compte, id: message.id, lu: true })
        .catch(() => {});
    }
  }

  function composer() {
    return openForm({
      title: "Nouveau message",
      description: "Écrivez votre message ; la signature enregistrée sera ajoutée.",
      fields: [
        {
          name: "destinataires",
          label: "À",
          isRequired: true,
          placeholder: "prenom@exemple.fr",
          description: "Séparez plusieurs adresses par des virgules.",
        },
        { name: "copies", label: "Copie", placeholder: "prenom@exemple.fr" },
        { name: "objet", label: "Objet", isRequired: true, placeholder: "Votre sujet" },
        { name: "corps", label: "Message", type: "textarea", isRequired: true, placeholder: "Bonjour," },
        { name: "brouillon", label: "Garder en brouillon", type: "checkbox" },
      ],
      submitLabel: "Envoyer",
      onSubmit: async (valeurs) => {
        const entree = {
          instance: compte,
          destinataires: valeurs.destinataires,
          copies: valeurs.copies,
          objet: valeurs.objet,
          corps: valeurs.corps,
          signature: preference("signature", ""),
        };
        if (valeurs.brouillon === true) {
          await functions.call("creer-brouillon", entree);
          await shell.notify({
            title: "Brouillon enregistré",
            description: "Vous le retrouverez dans le dossier Brouillons.",
            tone: "info",
          });
        } else {
          await functions.call("envoyer-message", entree);
          await shell.notify({ title: "Message envoyé", tone: "success" });
        }
      },
    });
  }

  const colonnes: TableColumn[] = [
    { id: "objet", label: "Objet" },
    { id: "expediteur", label: "De", sortable: true },
    { id: "etat", label: "État", width: 120 },
    ...(listePoints.length > 0 ? [{ id: "point", label: "Point d’entrée", width: 140 }] : []),
    { id: "lecture", label: "Signaux", width: 180 },
    { id: "recu", label: "Reçu", align: "end" as const, width: 110, sortable: true },
  ];

  const cellule = (message: Ligne, colonne: string) => {
    switch (colonne) {
      case "objet":
        return message.objet || "(sans objet)";
      case "expediteur":
        return message.expediteur || message.expediteurAdresse;
      case "etat":
        return message.etat === "lu"
          ? message.pieces
            ? pastille("Pièce jointe", "neutral")
            : discret("")
          : pastille(ETATS[message.etat].label, ETATS[message.etat].tone as "warning" | "neutral");
      case "point": {
        const avis = classement.resultats.get(message.id);
        if (!avis) return discret(classement.enCours ? "…" : "");
        if (avis.statut === "douteux") return pastille("À trier", "warning");
        if (avis.statut === "aucun" || !avis.nom) return discret("");
        return pastille(avis.nom, "neutral");
      }
      case "lecture": {
        const avis = lecture.resultats.get(message.id);
        if (!avis) return discret(lecture.enCours ? "…" : "");
        if (!avis.hameconnage && !avis.urgent && !avis.reponseAttendue) return discret("");
        return (
          <Row gap="xs" wrap>
            {avis.hameconnage ? pastille("Hameçonnage ?", "danger") : null}
            {avis.urgent ? pastille("Urgent", "warning") : null}
            {avis.reponseAttendue ? pastille("À répondre", "neutral") : null}
          </Row>
        );
      }
      case "recu":
        return discret(quand(message.recu));
      default:
        return null;
    }
  };

  const videTitre = filtrePoint
    ? "Aucun message pour ce point d’entrée"
    : vue === "nonLus"
      ? "Aucun message non lu"
      : recherche
        ? "Aucun message trouvé"
        : "Aucun message";
  const videTexte = filtrePoint
    ? `Je n’en ai trouvé aucun parmi les ${BALAYAGE} derniers messages de ce dossier.`
    : recherche
      ? "Essayez d’autres mots, ou choisissez un autre dossier."
      : vue === "nonLus"
        ? "Tous les messages de ce dossier ont été lus."
        : "Ce dossier est vide.";

  // Filtres tout de suite, sauf quand Outlook ne répond pas : ils ne serviraient à rien.
  const outils = !indisponible ? (
    <Row gap="sm">
      <SegmentedControl
        label="Messages montrés"
        options={[
          { value: "tous", label: "Tous les messages" },
          { value: "nonLus", label: "Non lus" },
        ]}
        value={vue}
        onChange={(id) => {
          setVue(id);
          setPage(1);
        }}
      />
      <SearchInput
        label="les messages"
        onChange={({ text }) => {
          setRecherche(text.trim());
          setPage(1);
        }}
      />
      {listeDossiers.length > 0 ? (
        <Select
          label="Dossier"
          hideLabel
          width="sm"
          placeholder="Choisir un dossier"
          value={dossier || null}
          options={optionsDossiers}
          onChange={(id) => id && choisirDossier(id)}
        />
      ) : null}
      {listePoints.length > 0 ? (
        <Select
          label="Point d’entrée"
          hideLabel
          width="sm"
          value={filtrePoint || "tous"}
          options={[
            { id: "tous", label: "Tous les points d’entrée" },
            ...listePoints.map((element) => ({ id: element.id, label: element.nom })),
            { id: DOUTEUX, label: "À trier" },
            { id: AUCUN, label: "Hors points d’entrée" },
          ]}
          onChange={(id) => {
            setPoint(!id || id === "tous" ? "" : id);
            setSelection(null);
            setPage(1);
            // Choisir un point classe les derniers messages qui ne le sont pas encore.
            if (id && id !== "tous" && filtres.data?.aClasser.length) void classer(filtres.data.aClasser);
          }}
        />
      ) : null}
      <Select
        label="Expéditeur"
        hideLabel
        width="sm"
        value={expediteur || "tous"}
        options={[{ id: "tous", label: "Tous les expéditeurs" }, ...expediteurs]}
        onChange={(id) => {
          setExpediteur(!id || id === "tous" ? "" : id);
          setPage(1);
        }}
      />
    </Row>
  ) : undefined;

  return (
    <Page
      toolbar={outils}
      actions={[
        { id: "nouveau", label: "Nouveau message", icon: <SquarePen size={16} />, primary: pret, onPress: composer },
        {
          id: "assistant",
          label: "Trier avec l’assistant",
          icon: <Bot size={16} />,
          isDisabled: !pret,
          onPress: () =>
            openForm({
              title: "Trier avec l’assistant",
              description:
                "Dites-moi ce que vous voulez ranger : je lis vos messages, je propose les déplacements et je vous demande votre accord avant chacun.",
              fields: [
                {
                  name: "demande",
                  label: "Votre demande",
                  type: "textarea",
                  isRequired: true,
                  placeholder: "Range les factures dans le dossier Factures et marque les newsletters comme lues.",
                },
              ],
              submitLabel: "Lancer",
              onSubmit: async (v) => {
                await ai.startAgent({
                  title: "Tri de la boîte",
                  instruction: `Aide l’utilisateur à trier sa boîte Outlook. Sa demande : ${v.demande}\nLis les messages, propose les déplacements et ne déplace ou ne marque un message qu’avec son accord. Tu peux aussi créer une règle de tri si c’est utile. Réponds en français.`,
                  functions: ["lister-dossiers", "lister-messages", "lire-message", "deplacer-message", "marquer-message", "enregistrer-regle", "analyser-messages"],
                });
              },
            }),
        },
        {
          id: "actualiser",
          label: "Actualiser",
          icon: <RefreshCw size={16} />,
          onPress: relire,
        },
        {
          id: "precedente",
          label: "Page précédente",
          icon: <ChevronLeft size={16} />,
          isHidden: !pret,
          isDisabled: page === 1,
          onPress: () => setPage(Math.max(1, page - 1)),
        },
        {
          id: "suivante",
          label: "Page suivante",
          icon: <ChevronRight size={16} />,
          isHidden: !pret,
          isDisabled: !messages.data?.suivant,
          onPress: () => setPage(page + 1),
        },
      ]}
      onActionError={notifyActionError}
      footer={
        pret && messages.data && (lignes.length > 0 || page > 1) ? (
          <Text size="meta">
            {`${lignes.length} message${lignes.length > 1 ? "s" : ""} · page ${page}`}
          </Text>
        ) : undefined
      }
    >
      {comptes.loading && !comptes.data ? (
        // Barre et actions tout de suite ; seul ce bloc attend de savoir si Outlook répond, la première fois.
        <PageSection title="Boîte de réception" state="loading">
          {null}
        </PageSection>
      ) : !pret ? (
        <PageSection
          title="Boîte de réception"
          empty={{
            title: "Votre boîte n’est pas encore affichée",
            description: comptes.error || comptes.data ? raisonIndisponible(comptes.error) : "Je cherche Outlook sur ce PC…",
            action: { id: "reessayer", label: "Réessayer", onPress: () => void comptes.refresh() },
          }}
        >
          {null}
        </PageSection>
      ) : (
        <PageSection
          title={listeDossiers.find((element) => element.id === (dossier || boite))?.nom ?? "Messages"}
          state={messages.error || (dossiers.error && !dossiers.data) ? "error" : "ready"}
          onRetry={relire}
          actions={
            filtrePoint && filtres.data?.aClasser.length
              ? [
                  {
                    id: "classer",
                    label: `Classer les nouveaux messages (${filtres.data.aClasser.length})`,
                    isDisabled: classementEnCours,
                    onPress: () => classer(filtres.data?.aClasser ?? []),
                  },
                ]
              : lecture.aJuger || classement.aJuger
                ? [
                    {
                      id: "juger",
                      label: `Analyser et classer (${Math.max(lecture.aJuger, classement.aJuger)})`,
                      isDisabled: lecture.enCours || classement.enCours,
                      onPress: async () => {
                        await lecture.juger();
                        await classement.juger();
                      },
                    },
                  ]
                : undefined
          }
          empty={messages.data && lignes.length === 0 ? { title: videTitre, description: videTexte } : undefined}
        >
          <Stack gap="sm">
            {classement.erreur && !messages.error ? <Notice tone="warning">{classement.erreur.message}</Notice> : null}
            <Table<Ligne>
              label="Messages"
              columns={colonnes}
              rows={lignes}
              renderCell={cellule}
              rowIcon={(message) => <Avatar name={message.expediteur || message.expediteurAdresse || "?"} size="sm" />}
              rowDescription={(message) =>
                message.extrait ? (message.extrait.length > 110 ? `${message.extrait.slice(0, 110)}…` : message.extrait) : undefined
              }
              selectionMode="single"
              selectedKeys={selection ? [selection] : []}
              onSelectionChange={(cles) => {
                const id = [...cles][0];
                const message = lignes.find((element) => element.id === id);
                if (message) ouvrir(message);
              }}
              isLoading={messages.refreshing}
            />
          </Stack>
        </PageSection>
      )}
    </Page>
  );
}
