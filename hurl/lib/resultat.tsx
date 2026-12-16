// Une exécution : ce qu’elle a donné par fichier et par requête, puis le détail de chaque vérification en échec.
import { Alert, Badge, Code, EmptyState, FormattedValue, ProgressBar, Stack, Table, type TableColumn, Text } from "socle-ui";
import { type Execution, STATUTS } from "./hurl";

interface Ligne {
  id: string;
  requete: string;
  fichier: string;
  code: number | null;
  dureeMs: number;
  ok: boolean;
  [cle: string]: unknown;
}

const COLONNES: TableColumn[] = [
  { id: "requete", label: "Requête", width: 200, grow: true },
  { id: "code", label: "Réponse", width: 80, align: "end" },
  { id: "dureeMs", label: "Durée", width: 80, align: "end" },
  { id: "ok", label: "État", width: 90 },
];

/** Sous la seconde, en millisecondes : c’est l’ordre de grandeur d’une requête. */
export const duree = (ms: number) => (ms < 1000 ? `${ms} ms` : <FormattedValue type="duration" durationUnit="ms" value={ms} />);

/** Le fichier lu sur l’entrée standard s’appelle « - ». */
const nomDe = (fichier: string) => (fichier === "-" ? "Requête écrite ici" : fichier);

const chemin = (url: string) => url.replace(/^https?:\/\/[^/]+/, "") || url;

export function Resultat({ execution, compte }: { execution: Execution | undefined; compte: (id: string | null) => string }) {
  if (!execution)
    return <EmptyState size="compact" title="Jamais lancé" description="Lancez ce test pour voir ses requêtes et ses vérifications." />;
  const requetes = execution.fichiers.flatMap((f) => f.requetes);
  const echecs = execution.fichiers.flatMap((f) =>
    f.requetes.flatMap((r) => r.echecs.map((texte, rang) => ({ cle: `${f.nom}:${r.ligne}:${rang}`, lieu: `${nomDe(f.nom)}, ligne ${r.ligne}`, texte }))),
  );
  const lignes: Ligne[] = execution.fichiers.flatMap((f) =>
    f.requetes.map((r) => ({
      id: `${f.nom}:${r.ligne}`,
      requete: r.url ? `${r.methode} ${chemin(r.url)}` : `Ligne ${r.ligne}`,
      fichier: nomDe(f.nom),
      code: r.code,
      dureeMs: r.dureeMs,
      ok: r.ok,
    })),
  );
  return (
    <Stack gap={16}>
      <Stack direction="row" gap={12} align="center" wrap>
        <Badge tone={STATUTS[execution.statut].tone}>{STATUTS[execution.statut].label}</Badge>
        <Text size="meta" tone="muted">
          <FormattedValue type="datetime" value={execution.debut} />
        </Text>
        <Text size="meta" tone="muted">{compte(execution.compte)}</Text>
        {execution.dureeMs === null ? null : (
          <Text size="meta" tone="muted">
            {duree(execution.dureeMs)}
          </Text>
        )}
        {requetes.length ? (
          <Text size="meta" tone="muted">{`Requêtes réussies : ${requetes.filter((r) => r.ok).length} sur ${requetes.length}`}</Text>
        ) : null}
      </Stack>
      {execution.statut === "en-cours" ? <ProgressBar label="Les requêtes partent" tone="running" /> : null}
      {execution.statut === "interrompu" ? (
        <Alert tone="warning">La page a été fermée avant la fin. Relancez ce test pour avoir son résultat.</Alert>
      ) : null}
      {execution.erreur ? (
        <Stack gap={8}>
          <Text weight="strong">Le test n’a pas pu se dérouler</Text>
          <Code block wrap label="Erreur de hurl">
            {execution.erreur}
          </Code>
        </Stack>
      ) : null}
      {echecs.map((e) => (
        <Stack key={e.cle} gap={8}>
          <Text weight="strong">{e.lieu}</Text>
          <Code block label={`Échec, ${e.lieu}`}>
            {e.texte}
          </Code>
        </Stack>
      ))}
      {lignes.length ? (
        <Table<Ligne>
          label="Requêtes"
          storageId="hurl-requetes"
          density="compact"
          selectionMode="none"
          columns={COLONNES}
          rows={lignes}
          {...(execution.fichiers.length > 1 ? { groupBy: (l: Ligne) => l.fichier } : {})}
          renderCell={(l, colonne) => {
            if (colonne === "ok") return <Badge tone={l.ok ? "success" : "danger"}>{l.ok ? "Réussi" : "En échec"}</Badge>;
            if (colonne === "dureeMs") return duree(l.dureeMs);
            return l[colonne as "requete"] ?? "—";
          }}
        />
      ) : null}
    </Stack>
  );
}
