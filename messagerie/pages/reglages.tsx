// Recette : Réglages (Page sans largeur et PageSection, réglages appliqués tout de suite)
//
// Chargement : les réglages et les règles se lisent dans la base du module (`useAsync`) ; chaque changement s’écrit
// tout de suite, puis la valeur se relit. En cas d’échec, l’ancienne valeur revient et l’erreur s’affiche.
import { db, notifyActionError, useAsync } from "@alfred/sdk";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { List, Page, PageSection, Select, Stack, Toggle, useOpenForm, type FormValues } from "socle-ui";
import { ICONE } from "../lib/mails";

interface Regle {
  id: number;
  nom: string;
  champ: string;
  contient: string;
  action: string;
  valeur: string;
  active: number;
}

const CHAMPS = [
  { id: "de", label: "L’expéditeur" },
  { id: "objet", label: "L’objet" },
  { id: "texte", label: "Le texte du mail" },
];
const ACTIONS = [
  { id: "urgent", label: "Le marquer urgent" },
  { id: "important", label: "Le marquer important" },
  { id: "normal", label: "Le marquer normal" },
  { id: "faible", label: "Le marquer faible" },
  { id: "suivre", label: "Le suivre" },
  { id: "archiver", label: "L’archiver" },
];
const CONSERVATION = [
  { id: "7", label: "7 jours" },
  { id: "30", label: "30 jours" },
  { id: "90", label: "3 mois" },
  { id: "365", label: "1 an" },
  { id: "0", label: "Toujours les garder" },
];

const actionDe = (r: Regle) => (r.action === "priorite" ? r.valeur : r.action);
const decrire = (r: Regle) =>
  `Si ${CHAMPS.find((c) => c.id === r.champ)?.label.toLowerCase() ?? r.champ} contient « ${r.contient} » : ${
    ACTIONS.find((a) => a.id === actionDe(r))?.label.toLowerCase() ?? r.action
  }`;

export default function Reglages() {
  const openForm = useOpenForm();
  const reglages = useAsync(
    async () =>
      Object.fromEntries(
        (await db.query<{ cle: string; valeur: string }>("SELECT cle, valeur FROM messagerie_reglages")).map((r) => [r.cle, r.valeur]),
      ),
    [],
  );
  const regles = useAsync(() => db.query<Regle>("SELECT * FROM messagerie_regles ORDER BY id"), []);
  const valeur = (cle: string, defaut: string) => reglages.data?.[cle] ?? defaut;
  const ecrire = (cle: string, v: string) =>
    db
      .execute("INSERT INTO messagerie_reglages (cle, valeur) VALUES (?, ?) ON CONFLICT(cle) DO UPDATE SET valeur = excluded.valeur", [cle, v])
      .then(() => reglages.reload())
      .catch((e: unknown) => {
        reglages.reload();
        notifyActionError({ label: "Enregistrer le réglage" }, e);
      });

  const editer = (r?: Regle) =>
    openForm({
      title: r ? "Modifier la règle" : "Nouvelle règle",
      description: "Une règle passe avant l’avis de l’IA. La première règle qui correspond l’emporte.",
      fields: [
        { type: "text", name: "nom", label: "Nom", isRequired: true },
        { type: "select", name: "champ", label: "Si", options: CHAMPS, isRequired: true },
        { type: "text", name: "contient", label: "Contient", isRequired: true, description: "Sans tenir compte des majuscules." },
        { type: "select", name: "action", label: "Alors", options: ACTIONS, isRequired: true },
      ],
      initialValues: (r
        ? { nom: r.nom, champ: r.champ, contient: r.contient, action: actionDe(r) }
        : { champ: "de", action: "faible" }) as FormValues,
      submitLabel: r ? "Enregistrer" : "Ajouter",
      onSubmit: async (v) => {
        const choix = String(v.action);
        const priorite = ["urgent", "important", "normal", "faible"].includes(choix);
        const valeurs = [String(v.nom).trim(), String(v.champ), String(v.contient).trim(), priorite ? "priorite" : choix, priorite ? choix : ""];
        if (r)
          await db.execute("UPDATE messagerie_regles SET nom = ?, champ = ?, contient = ?, action = ?, valeur = ? WHERE id = ?", [...valeurs, r.id]);
        else await db.execute("INSERT INTO messagerie_regles (nom, champ, contient, action, valeur) VALUES (?, ?, ?, ?, ?)", valeurs);
        regles.reload();
      },
    });

  const etatReglages = reglages.data === undefined ? (reglages.error ? "error" : "loading") : "ready";
  const etatRegles = regles.data === undefined ? (regles.error ? "error" : "loading") : "ready";
  return (
    <Page>
      <PageSection
        title="Tri des mails"
        description="Alfred classe les nouveaux mails par urgence : vos règles d’abord, puis l’IA locale."
        state={etatReglages}
        onRetry={reglages.reload}
      >
        <Toggle
          description="Sans IA locale installée, un tri par mots-clés prend le relais."
          isSelected={valeur("tri_auto", "1") === "1"}
          onChange={(oui) => void ecrire("tri_auto", oui ? "1" : "0")}
        >
          Trier avec l’IA
        </Toggle>
      </PageSection>
      <PageSection
        title="Règles de tri"
        description="Elles s’appliquent avant l’IA, dans l’ordre de la liste."
        state={etatRegles}
        onRetry={regles.reload}
        actions={[{ id: "ajouter", label: "Nouvelle règle", icon: <Plus {...ICONE} />, onPress: () => editer() }]}
        empty={regles.data?.length === 0 ? { title: "Aucune règle", description: "L’IA trie seule tous les mails." } : undefined}
      >
        <List
          label="Règles de tri"
          lines="two"
          items={(regles.data ?? []).map((r) => ({ id: String(r.id), title: r.nom, subtitle: decrire(r) }))}
          itemToggle={(item) => {
            const r = regles.data?.find((x) => String(x.id) === item.id);
            return r
              ? {
                  label: `Activer ${r.nom}`,
                  isSelected: r.active === 1,
                  onChange: (oui) =>
                    void db
                      .execute("UPDATE messagerie_regles SET active = ? WHERE id = ?", [oui ? 1 : 0, r.id])
                      .then(() => regles.reload(), (e: unknown) => notifyActionError({ label: `Activer ${r.nom}` }, e)),
                }
              : undefined;
          }}
          itemActions={(item) => {
            const r = regles.data?.find((x) => String(x.id) === item.id);
            return r
              ? [
                  { icon: <Pencil {...ICONE} />, label: `Modifier ${r.nom}`, onPress: () => void editer(r) },
                  {
                    icon: <Trash2 {...ICONE} />,
                    label: `Supprimer ${r.nom}`,
                    onPress: () =>
                      void db.execute("DELETE FROM messagerie_regles WHERE id = ?", [r.id]).then(() => regles.reload(), (e: unknown) => notifyActionError({ label: `Supprimer ${r.nom}` }, e)),
                  },
                ]
              : [];
          }}
        />
      </PageSection>
      <PageSection title="Enregistrements" description="Le son, la transcription et les analyses des réunions." state={etatReglages} onRetry={reglages.reload}>
        <Stack gap={16}>
        <Select
          label="Supprimer automatiquement après"
          description="Un enregistrement en cours n’est jamais supprimé."
          options={CONSERVATION}
          value={valeur("conservation_jours", "30")}
          onChange={(id) => (id ? void ecrire("conservation_jours", id) : undefined)}
        />
        <Toggle
          description="Une notification propose d’arrêter l’enregistrement quand la réunion se termine."
          isSelected={valeur("rappel_fin", "1") === "1"}
          onChange={(oui) => void ecrire("rappel_fin", oui ? "1" : "0")}
        >
          Rappel de fin de réunion
        </Toggle>
        </Stack>
      </PageSection>
    </Page>
  );
}
