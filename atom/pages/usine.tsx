// Recette : TrackingBoard (conteneurs suivis par environnement ; ici en grille conteneur × environnement, comme OneApp)
import { Row, Text } from "@alfred/kit";
import { isExampleMode, shell, useAsync, usePageContext } from "@alfred/sdk";
import { useEffect, useState } from "react";
import { ExternalLink, FileText, RefreshCw, SquareTerminal } from "lucide-react";
import { Button, EmptyState, DropdownMenu, Page, SearchInput, BadgeDot, Table, type TableColumn } from "socle-ui";
import { FenetreConsole, FenetreJournal } from "../lib/deploiement";
import { LecteursEtats } from "../lib/lecteur";
import { useResumeAtom } from "../lib/source";
import { useEtatAtom } from "../lib/etats";
import { environnementsAvec } from "../lib/environnements";
import {
  type Cellule,
  cibleConteneurs,
  cibleDeploiement,
  etatCase,
  imageLigne,
  type Ligne,
  lireCible,
  lireUsine,
  santeEnv,
  versionAttendue,
} from "../lib/usine";

/**
 * Usine, comme celle de OneApp : une ligne par conteneur, regroupés par pile, une colonne par environnement. Un clic
 * sur une case ouvre son menu : voir les logs, ouvrir une console (chacun dans sa fenêtre), ouvrir l’application. * Ouverte par `shell.openWindow("usine", { params })`, la page est une de ces fenêtres.
 */
export default function UsinePage() {
  const contexte = usePageContext();
  // Le contexte de la page (grille, ou fenêtre d’un outil) arrive au premier rendu : aucune donnée n’est attendue ici.
  if (!contexte) return null;
  const cible = lireCible(contexte.params);
  if (contexte.params) {
    if (!cible)
      return (
        <Page>
          <EmptyState title="Impossible d’ouvrir les outils de déploiement." />
        </Page>
      );
    return cible.outil === "logs" ? <FenetreJournal cible={cible} /> : <FenetreConsole cible={cible} />;
  }
  return <Grille />;
}

/** Abonnement aux conteneurs d’un environnement ; ne dessine rien : un changement fait recalculer la grille. */
function SuiviEnv({ instance, onChange }: { instance: string; onChange: () => void }) {
  const conteneurs = useEtatAtom<unknown>(cibleConteneurs(instance));
  const valeur = conteneurs.data;
  useEffect(() => {
    if (valeur !== undefined) onChange();
  }, [valeur]);
  return null;
}

function Grille() {
  // La grille vient des états partagés « portainer/conteneurs » : la dernière valeur s’affiche tout de suite, et
  // chaque relecture de Portainer (toutes les minutes, ou « Actualiser ») la met à jour.
  const [version, setVersion] = useState(0);
  const [relire, setRelire] = useState(false);
  const usine = useAsync(() => lireUsine(relire), [version]);
  const instances = useAsync(async () => [...new Set((await environnementsAvec("portainer")).map((env) => env.instance))], []);
  const recalculer = () => {
    setRelire(false);
    setVersion((v) => v + 1);
  };
  const actualiser = () => {
    setRelire(true);
    setVersion((v) => v + 1);
  };
  const [recherche, setRecherche] = useState("");
  const mots = recherche.toLocaleLowerCase("fr").split(/\s+/).filter(Boolean);
  const correspond = (...textes: string[]) => {
    const tout = textes.join(" ").toLocaleLowerCase("fr");
    return mots.every((mot) => tout.includes(mot));
  };
  const donnees = usine.data;
  const envs = donnees?.envs ?? [];
  const toutes = donnees?.lignes ?? [];
  const conteneurs = toutes.reduce((total, ligne) => total + Object.keys(ligne.cellules).length, 0);
  const erreurs = donnees?.erreurs ?? [];
  useResumeAtom(
    donnees && envs.length
      ? [
          `${donnees.piles} pile${donnees.piles > 1 ? "s" : ""} · ${envs.length} environnement${envs.length > 1 ? "s" : ""} · ${conteneurs} conteneur${conteneurs > 1 ? "s" : ""}`,
          // Un Portainer injoignable : ses cases restent vides, la raison est dite ici (pas de bandeau).
          ...erreurs.map((e) => `${e.env.nom} injoignable`),
        ].join(" · ")
      : "",
  );

  const ouvrirOutil = (outil: "logs" | "console", ligne: Ligne, cellule: Cellule) =>
    shell
      .openWindow("usine", {
        params: cibleDeploiement(outil, ligne, cellule),
        key: `${outil}:${cellule.env.instance}:${cellule.conteneur.id}`,
        title: `${outil === "logs" ? "Logs" : "Console"} · ${cellule.conteneur.nom}`,
      })
      .catch((erreur: unknown) =>
        shell.notify({
          title: "Fenêtre de déploiement indisponible",
          description: erreur instanceof Error && erreur.message ? erreur.message : "Impossible d’ouvrir les outils du conteneur.",
          tone: "error",
        }),
      );
  const ouvrirApplication = async (url: string) => {
    if (isExampleMode()) {
      await shell.notify({ title: "Démonstration", description: `L’application serait ouverte à ${url}.`, tone: "info" });
      return;
    }
    await shell.openExternal(url).catch(() => shell.notify({ title: "Ouverture impossible", description: url, tone: "error" }));
  };

  const suivis = (instances.data ?? []).map((instance) => <SuiviEnv key={instance} instance={instance} onChange={recalculer} />);

  if (usine.error && !donnees)
    return (
      <Page>
        <EmptyState
          title="L’usine n’a pas pu être lue"
          description={usine.error.message}
          action={<Button onPress={actualiser}>Réessayer</Button>}
        />
        {suivis}
      </Page>
    );
  if (donnees && (!envs.length || !toutes.length))
    return (
      <Page>
        <EmptyState
          title="Aucun produit déployé"
          description="Associez des environnements Portainer aux composants logiciels pour les suivre ici."
          action={
            <Button variant="primary" onPress={() => void shell.navigate("atom/atom")}>
              Ouvrir les environnements
            </Button>
          }
        />
        {suivis}
      </Page>
    );

  const lignes = toutes
    .filter((ligne) => correspond(ligne.pile, ligne.service, ligne.conteneur))
    .map((ligne) => ({ ...ligne, id: ligne.cle }));

  const colonnes: TableColumn[] = [
    // La colonne principale prend la place restante ; les six environnements tiennent ainsi sur un écran.
    { id: "conteneur", label: "Application · conteneur" },
    ...envs.map((env): TableColumn => {
      const sante = santeEnv(toutes, env.id);
      // Le code suffit à nommer l’environnement : le nom complet resterait coupé dans l’en-tête.
      return { id: env.id, label: [env.code || env.nom, sante.texte].filter(Boolean).join(" · "), width: 140 };
    }),
  ];

  return (
    <Page
      toolbar={<SearchInput label="les produits, composants et conteneurs" onChange={({ text }) => setRecherche(text)} />}
      actions={[{ id: "actualiser", label: "Actualiser", icon: <RefreshCw size={16} />, onPress: actualiser }]}
      footer={
        <Row gap="sm" wrap>
          {/* Légende des cases colorées : une case sans couleur est saine. */}
          <BadgeDot tone="warning" label="Case orange" />
          <Text tone="muted" size="meta" as="span">arrêté, redémarre ou autre version</Text>
          <BadgeDot tone="danger" label="Case rouge" />
          <Text tone="muted" size="meta" as="span">en échec</Text>
        </Row>
      }
    >
      <LecteursEtats />
      {suivis}
      {lignes.length || !donnees ? (
        <Table<Ligne & { id: string }>
          searchTerms={mots}
          label="Usine"
          density="compact"
          selectionMode="none"
          isLoading={!donnees}
          columns={colonnes}
          rows={lignes}
          groupBy={(ligne) => ligne.pile}
          renderCell={(ligne, colonne) => {
            // Une seule ligne : le composant, puis le nom de l’image lancée en gris.
            if (colonne === "conteneur")
              return (
                <Row gap="xs">
                  <Text as="span">{ligne.service}</Text>
                  <Text tone="muted" size="meta" as="span">
                    {imageLigne(ligne)}
                  </Text>
                </Row>
              );
            const cellule = ligne.cellules[colonne];
            const etat = etatCase(cellule, versionAttendue(ligne));
            // Version en gras, puis l’âge du conteneur. L’état ne s’écrit pas : seule la couleur de la case le montre
            // (`cellTone`) ; son nom reste dans le nom du menu de la case, pour les lecteurs d’écran.
            const env = envs.find((e) => e.id === colonne);
            if (!cellule || !env)
              return (
                <Text tone="muted" as="span">
                  —
                </Text>
              );
            return (
              <Row gap="xs">
                <Text weight="strong" as="span">
                  {etat.version}
                </Text>
                {etat.age ? (
                  <Text tone="muted" size="meta" as="span">
                    {etat.age}
                  </Text>
                ) : null}
              </Row>
            );
          }}
          // Comme OneApp : une case en écart (arrêtée, autre version, en échec) prend le ton de son état.
          cellTone={(ligne, colonne) => {
            const cellule = ligne.cellules[colonne];
            if (!cellule) return undefined;
            const etat = etatCase(cellule, versionAttendue(ligne));
            return etat.ecart && (etat.ton === "warning" || etat.ton === "danger") ? etat.ton : undefined;
          }}
          // Comme dans OneApp : un clic sur une case ouvre le menu de ce conteneur dans cet environnement.
          cellMenu={(ligne, colonne) => {
            const cellule = ligne.cellules[colonne];
            const env = envs.find((e) => e.id === colonne);
            if (!cellule || !env) return undefined;
            const etat = etatCase(cellule, versionAttendue(ligne));
            const url = cellule.conteneur.url ?? undefined;
            const present = etat.present;
            // Les options seules, sans titre ni rappel de l’état : la case les montre déjà.
            return {
              label: `Actions pour ${cellule.conteneur.nom} dans ${env.nom} (${etat.libelle})`,
              items: (
                <>
                  <DropdownMenu.Item
                    label="Voir les logs du conteneur"
                    icon={<FileText size={16} />}
                    isDisabled={!present}
                    onAction={() => void ouvrirOutil("logs", ligne, cellule)}
                  />
                  <DropdownMenu.Item
                    label="Ouvrir une console"
                    icon={<SquareTerminal size={16} />}
                    isDisabled={!present || cellule.conteneur.etat !== "running"}
                    onAction={() => void ouvrirOutil("console", ligne, cellule)}
                  />
                  <DropdownMenu.Item
                    label="Ouvrir l’application"
                    icon={<ExternalLink size={16} />}
                    isDisabled={!present || !url}
                    onAction={() => (url ? void ouvrirApplication(url) : undefined)}
                  />
                </>
              ),
            };
          }}
        />
      ) : (
        <EmptyState title="Aucun conteneur trouvé" description="Aucun produit, composant ou conteneur ne correspond à la recherche." />
      )}
    </Page>
  );
}
