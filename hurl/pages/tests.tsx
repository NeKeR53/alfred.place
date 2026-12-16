// Recette : ListDetail (les tests dans un tableau ; celui choisi montre son résultat, sa sortie et son historique dans
// la zone droite)
//
// Chargement : les tests et les exécutions viennent de la base du module, les comptes de leur liste locale. Aucun
// programme ni réseau à l’ouverture : hurl part au clic, et la ligne passe « En cours » tout de suite.
import { client, folders, notifyActionError, useAsync, usePageState } from "@alfred/sdk";
import { FilePenLine, FolderOpen, FolderPlus, ListChecks, Pencil, Play, Trash2, UserRoundCog } from "lucide-react";
import { useState } from "react";
import {
  Alert,
  Badge,
  EmptyState,
  type FormField,
  FormattedValue,
  LogViewer,
  Page,
  SearchInput,
  Stack,
  Table,
  type TableColumn,
  TextArea,
  useOpenForm,
  Workspace,
} from "socle-ui";
import { Barre, type Geste, Icones } from "../lib/boutons";
import {
  ecrireVariables,
  enregistrer,
  type Execution,
  lancer,
  lireVariables,
  listerExecutions,
  listerTests,
  type Saisie,
  STATUTS,
  supprimer,
  type Test,
} from "../lib/hurl";
import { duree, Resultat } from "../lib/resultat";

const ICONE = { size: 16, "aria-hidden": true } as const;
const SANS_COMPTE = "-";
const MODELE = "GET {{base_url}}/\nHTTP 200\n";

interface Ligne {
  id: string;
  nom: string;
  fichiers: string;
  compte: string;
  [cle: string]: unknown;
}

const COLONNES: TableColumn[] = [
  { id: "nom", label: "Test", width: 150, grow: true },
  { id: "fichiers", label: "Fichiers", width: 170, grow: true },
  { id: "compte", label: "Compte", width: 140 },
  { id: "etat", label: "Résultat", width: 105 },
  { id: "debut", label: "Lancé", width: 120 },
  { id: "dureeMs", label: "Durée", width: 80, align: "end" },
  { id: "gestes", label: "Actions", width: 140 },
];

const COLONNES_HISTORIQUE: TableColumn[] = [
  { id: "debut", label: "Lancé", width: 140, grow: true },
  { id: "compte", label: "Compte", width: 110 },
  { id: "requetes", label: "Requêtes", width: 80, align: "end" },
  { id: "dureeMs", label: "Durée", width: 80, align: "end" },
  { id: "statut", label: "Résultat", width: 105 },
];

export default function Tests() {
  const openForm = useOpenForm();
  const [cherche, setCherche] = useState("");
  const [choisi, setChoisi] = usePageState<string | null>("choisi", null);
  const [onglet, setOnglet] = usePageState<string>("onglet", "resultat");
  const [execution, setExecution] = useState<string | null>(null);
  const [brouillon, setBrouillon] = useState<{ id: string; texte: string } | null>(null);
  const tests = useAsync(listerTests, []);
  const executions = useAsync(() => (choisi ? listerExecutions(choisi) : Promise.resolve([] as Execution[])), [choisi]);
  const comptes = useAsync(() => client("api").instances(), []);

  const test = tests.data?.find((t) => t.id === choisi);
  const nomCompte = (id: string | null) => (id ? (comptes.data?.find((c) => c.id === id)?.label ?? id) : "Sans compte");
  const recharger = () => {
    tests.reload();
    executions.reload();
  };
  const choisir = (id: string | null) => {
    setChoisi(id);
    setExecution(null);
    if (onglet === "requete") setOnglet("resultat");
  };

  const garderBrouillon = async (t: Test): Promise<Test> => {
    if (brouillon?.id !== t.id || brouillon.texte === t.texte) return t;
    const ecrit = { ...t, texte: brouillon.texte };
    await enregistrer(t.id, ecrit);
    return ecrit;
  };
  const partir = async (t: Test, compte: string | null) => {
    const pret = await garderBrouillon(t);
    setChoisi(t.id);
    setExecution(null);
    setOnglet("resultat");
    await lancer(pret, compte, recharger);
    recharger();
  };
  const toutLancer = async () => {
    for (const t of (tests.data ?? []).filter((x) => x.derniere?.statut !== "en-cours")) {
      await lancer(await garderBrouillon(t), t.compte, recharger);
      recharger();
    }
  };

  /** Champ « Compte », avec les comptes d’aujourd’hui : l’utilisateur vient peut-être d’en ajouter un. */
  const champCompte = async (choix?: string | null): Promise<FormField> => {
    comptes.reload();
    const { liste, aide } = await client("api")
      .instances()
      .then(
        (liste) => ({ liste, aide: "Les comptes s’ajoutent dans Réglages → Modules → Hurl. L’adresse du compte est la variable base_url." }),
        // Sans aucun compte, Alfred refuse la lecture et dit où en ajouter un.
        (e: unknown) => ({ liste: [], aide: e instanceof Error ? e.message : String(e) }),
      );
    return {
      type: "select",
      name: "compte",
      label: "Compte",
      isRequired: true,
      description: aide,
      defaultValue: (choix === undefined ? liste[0]?.id : choix) ?? SANS_COMPTE,
      options: [{ id: SANS_COMPTE, label: "Sans compte" }, ...liste.map((c) => ({ id: c.id, label: c.label }))],
    };
  };
  const lireCompte = (valeur: unknown) => (valeur && valeur !== SANS_COMPTE ? String(valeur) : null);

  const saisir = async (titre: string, bouton: string, id: string | null, t: Saisie) => {
    const champs: FormField[] = [
      { type: "text", name: "nom", label: "Nom", isRequired: true, defaultValue: t.nom },
      ...(t.dossier === null
        ? []
        : [
            {
              type: "textarea" as const,
              name: "fichiers",
              label: "Fichiers",
              description: "Un fichier ou un motif par ligne, depuis le dossier. **/*.hurl prend tous les tests.",
              minRows: 2,
              isRequired: true,
              defaultValue: t.fichiers,
            },
          ]),
      await champCompte(id === null ? undefined : t.compte),
      {
        type: "checkbox",
        name: "entete",
        label: "Ajouter l’authentification à chaque requête",
        description: "Sinon, vos fichiers la placent avec {{authorization}}, {{token}}, {{username}} ou {{password}}.",
        defaultValue: t.entete,
      },
      {
        type: "textarea",
        name: "variables",
        label: "Variables",
        description: "Une par ligne, nom=valeur. Jamais de mot de passe ici : il va dans un compte.",
        minRows: 2,
        defaultValue: ecrireVariables(t.variables),
      },
    ];
    return openForm({
      title: titre,
      ...(t.dossier === null ? {} : { description: `Dossier : ${t.dossierNom}` }),
      fields: champs,
      submitLabel: bouton,
      onSubmit: async (v) => {
        const cle = await enregistrer(id, {
          ...t,
          nom: String(v.nom ?? "").trim(),
          fichiers: String(v.fichiers ?? t.fichiers).trim(),
          compte: lireCompte(v.compte),
          entete: v.entete !== false,
          variables: lireVariables(String(v.variables ?? "")),
        });
        if (id === null) {
          setChoisi(cle);
          setExecution(null);
          setOnglet(t.dossier === null ? "requete" : "resultat");
        }
        recharger();
      },
    });
  };
  const ajouterDossier = async () => {
    const dossier = await folders.pick({ title: "Dossier de vos tests .hurl" });
    if (!dossier) return;
    await saisir("Nouveau dossier de tests", "Ajouter", null, {
      nom: dossier.label,
      dossier: dossier.id,
      dossierNom: dossier.path,
      fichiers: "**/*.hurl",
      texte: null,
      compte: null,
      entete: true,
      variables: {},
    });
  };
  const ecrireRequete = () =>
    saisir("Nouvelle requête", "Créer", null, {
      nom: "",
      dossier: null,
      dossierNom: "",
      fichiers: "",
      texte: MODELE,
      compte: null,
      entete: true,
      variables: {},
    });

  const gestes = (t: Test): Geste[] => {
    const occupe = t.derniere?.statut === "en-cours" ? { disabledReason: "Ce test est en cours." } : {};
    return [
      { id: "lancer", label: "Lancer", icon: <Play {...ICONE} />, primary: true, onPress: () => partir(t, t.compte), ...occupe },
      {
        id: "lancer-avec",
        label: "Lancer avec un autre compte",
        icon: <UserRoundCog {...ICONE} />,
        onPress: async () => {
          const v = await openForm({
            title: `Lancer « ${t.nom} »`,
            fields: [await champCompte(t.compte)],
            submitLabel: "Lancer",
          });
          if (v) await partir(t, lireCompte(v.compte));
        },
        ...occupe,
      },
      { id: "modifier", label: "Modifier", icon: <Pencil {...ICONE} />, onPress: async () => saisir("Modifier le test", "Enregistrer", t.id, await garderBrouillon(t)) },
      {
        id: "supprimer",
        label: "Supprimer",
        icon: <Trash2 {...ICONE} />,
        confirm: {
          title: `Supprimer « ${t.nom} » ?`,
          message: t.dossier === null ? "La requête et son historique sont perdus." : "Son historique est perdu. Les fichiers .hurl restent dans leur dossier.",
          confirmLabel: "Supprimer",
        },
        onPress: async () => {
          await supprimer(t.id);
          if (choisi === t.id) choisir(null);
          // L’accord du dossier part avec le dernier test qui s’en sert.
          if (t.dossier && !tests.data?.some((x) => x.id !== t.id && x.dossier === t.dossier)) await folders.forget(t.dossier);
          tests.reload();
        },
      },
    ];
  };

  const mots = cherche.trim().toLowerCase();
  const lignes: Ligne[] = (tests.data ?? [])
    .map((t) => ({
      id: t.id,
      nom: t.nom,
      fichiers: t.dossier === null ? "Requête écrite ici" : `${t.dossierNom.split(/[\\/]/).pop() ?? ""} · ${t.fichiers.split("\n").join(", ")}`,
      compte: nomCompte(t.compte),
      test: t,
    }))
    .filter((l) => !mots || `${l.nom} ${l.fichiers} ${l.compte}`.toLowerCase().includes(mots));
  const cellule = (l: Ligne, colonne: string) => {
    const t = l.test as Test;
    if (colonne === "gestes") return <Icones gestes={gestes(t)} sujet={t.nom} />;
    if (colonne === "etat") return t.derniere ? <Badge tone={STATUTS[t.derniere.statut].tone}>{STATUTS[t.derniere.statut].label}</Badge> : "—";
    if (colonne === "debut") return t.derniere ? <FormattedValue type="relative" value={t.derniere.debut} /> : "—";
    if (colonne === "dureeMs") return t.derniere?.dureeMs == null ? "—" : duree(t.derniere.dureeMs);
    return l[colonne as "nom"];
  };

  const historique = executions.data ?? [];
  const montree = historique.find((e) => e.id === execution) ?? historique[0];
  const vue = onglet === "requete" && test?.dossier !== null ? "resultat" : onglet;

  return (
    <Workspace id="hurl-tests">
      <Workspace.Zone placement="center" label="Tests" header={false}>
        <Page
          fill
          toolbar={<SearchInput label="les tests" onChange={(c) => setCherche(c.text)} />}
          actions={[
            { id: "dossier", label: "Ajouter un dossier", icon: <FolderPlus {...ICONE} />, primary: true, onPress: ajouterDossier },
            { id: "requete", label: "Écrire une requête", icon: <FilePenLine {...ICONE} />, onPress: ecrireRequete },
            ...(tests.data && tests.data.length > 1
              ? [{ id: "tout", label: "Tout lancer", icon: <ListChecks {...ICONE} />, onPress: toutLancer }]
              : []),
          ]}
          onActionError={notifyActionError}
        >
          {tests.data?.length === 0 && !tests.error ? (
            <EmptyState
              title="Aucun test"
              description="Ajoutez un dossier qui contient des fichiers .hurl, ou écrivez une requête ici. Les comptes de vos API s’ajoutent dans Réglages → Modules → Hurl."
            />
          ) : (
            <Table<Ligne>
              label="Tests"
              storageId="hurl-tests"
              columns={COLONNES}
              rows={lignes}
              renderCell={cellule}
              searchTerms={mots ? [mots] : []}
              selectedKeys={choisi ? [choisi] : []}
              onSelectionChange={(cles) => {
                const l = lignes.find((x) => cles.has(x.id));
                if (l && l.id !== choisi) choisir(l.id);
              }}
              isLoading={tests.refreshing}
              hasError={Boolean(tests.error)}
              onRetry={tests.reload}
            />
          )}
        </Page>
      </Workspace.Zone>
      {test ? (
        <Workspace.Zone
          placement="right"
          label={test.nom}
          display="fixed"
          defaultSize={560}
          tabs={[
            ...(test.dossier === null ? [{ id: "requete", label: "Requête" }] : []),
            { id: "resultat", label: "Résultat" },
            { id: "sortie", label: "Sortie" },
            { id: "historique", label: "Historique", ...(historique.length ? { meta: historique.length } : {}) },
          ]}
          selectedTab={vue}
          onTabChange={(id) => setOnglet(String(id))}
        >
          <Stack gap={16} padding={16}>
            <Barre
              sujet={test.nom}
              gestes={[
                ...gestes(test).slice(0, 2),
                ...(test.dossier
                  ? [{ id: "ouvrir", label: "Ouvrir le dossier", icon: <FolderOpen {...ICONE} />, onPress: () => folders.open(test.dossier ?? "") }]
                  : []),
              ]}
            />
            {executions.error ? (
              <Alert tone="danger" title="Les résultats n’ont pas pu être lus" action={{ label: "Réessayer", onPress: executions.reload }}>
                {executions.error.message}
              </Alert>
            ) : null}
            {vue === "requete" ? (
              <TextArea
                key={test.id}
                label="Requête"
                description="Au format Hurl. {{base_url}} est l’adresse du compte. Enregistrée quand vous quittez le champ."
                isCode
                isRequired
                minRows={14}
                maxRows={30}
                value={brouillon?.id === test.id ? brouillon.texte : (test.texte ?? "")}
                onChange={(texte) => setBrouillon({ id: test.id, texte })}
                onBlur={() => {
                  garderBrouillon(test)
                    .then(() => tests.reload())
                    .catch((e: unknown) => notifyActionError({ label: "Enregistrer la requête" }, e));
                }}
              />
            ) : null}
            {vue === "resultat" && executions.data ? <Resultat execution={montree} compte={nomCompte} /> : null}
            {vue === "sortie" ? (
              montree?.sortie ? (
                <LogViewer appearance="flat" label="Sortie de hurl" lines={montree.sortie.split("\n")} />
              ) : (
                <EmptyState size="compact" title="Aucune sortie" description="La sortie complète de hurl s’affiche ici après un lancement." />
              )
            ) : null}
            {vue === "historique" ? (
              <Table<Execution & Record<string, unknown>>
                label="Historique"
                storageId="hurl-historique"
                density="compact"
                columns={COLONNES_HISTORIQUE}
                rows={historique as (Execution & Record<string, unknown>)[]}
                selectedKeys={montree ? [montree.id] : []}
                onSelectionChange={(cles) => {
                  const e = historique.find((x) => cles.has(x.id));
                  if (!e) return;
                  setExecution(e.id);
                  setOnglet("resultat");
                }}
                renderCell={(e, colonne) => {
                  if (colonne === "debut") return <FormattedValue type="datetime" value={e.debut} />;
                  if (colonne === "compte") return nomCompte(e.compte);
                  if (colonne === "statut") return <Badge tone={STATUTS[e.statut].tone}>{STATUTS[e.statut].label}</Badge>;
                  if (colonne === "dureeMs") return e.dureeMs === null ? "—" : duree(e.dureeMs);
                  const requetes = e.fichiers.flatMap((f) => f.requetes);
                  return requetes.length ? `${requetes.filter((r) => r.ok).length}/${requetes.length}` : "—";
                }}
                isLoading={executions.refreshing}
              />
            ) : null}
          </Stack>
        </Workspace.Zone>
      ) : null}
    </Workspace>
  );
}
