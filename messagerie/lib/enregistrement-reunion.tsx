// L’onglet Enregistrement d’une réunion ouverte dans le calendrier : le direct pendant la réunion ; ensuite la
// réécoute, le récapitulatif, puis la transcription.
import { db, useAsync } from "@alfred/sdk";
import { Alert, EmptyState, Separator, Skeleton, Stack, Text } from "socle-ui";
import { Recapitulatif, Resume, Transcription, useEnregistrement } from "./enregistrement-complet";
import type { EnCours } from "./enregistrement-en-cours";
import { BandeEnregistrement, finie } from "./reunions";
import type { Evenement } from "./types";

/** L’enregistrement d’une réunion, ou null. La réunion d’exemple sur le budget montre l’enregistrement d’exemple. */
async function enregistrementDe(evenement: string): Promise<string | null> {
  const [lie] = await db.query<{ id: string }>(
    "SELECT id FROM messagerie_enregistrements WHERE evenement_id = ? ORDER BY cree_le DESC LIMIT 1",
    [evenement],
  );
  if (lie) return lie.id;
  if (!/^exemple-.*-budget$/.test(evenement)) return null;
  const [exemple] = await db.query<{ id: string }>("SELECT id FROM messagerie_enregistrements WHERE id = 'exemple'");
  return exemple?.id ?? null;
}

export function EnregistrementReunion({ e, enCours, relire }: { e: Evenement; enCours: EnCours | null; relire: () => void }) {
  const celleCi = enCours?.evenementId === e.id ? enCours : null;
  const lien = useAsync(() => enregistrementDe(e.id), [e.id, celleCi?.id ?? ""]);
  if (lien.data) return <Contenu key={lien.data} id={lien.data} celleCi={celleCi} relire={relire} />;
  return (
    <Stack gap={16} padding={16}>
      {lien.error ? (
        <Alert tone="danger" title="L’enregistrement n’a pas pu être lu" action={{ label: "Réessayer", onPress: lien.reload }}>
          {lien.error.message}
        </Alert>
      ) : lien.data === null ? (
        <EmptyState
          size="compact"
          title="Pas d’enregistrement"
          description={
            finie(e)
              ? "Cette réunion n’a pas été enregistrée."
              : "Lancez-le avec le micro, sur la ligne de la réunion. Le direct puis le récapitulatif s’affichent ici."
          }
        />
      ) : (
        <Skeleton shape="rect" height={160} />
      )}
    </Stack>
  );
}

function Contenu({ id, celleCi, relire }: { id: string; celleCi: EnCours | null; relire: () => void }) {
  const r = useEnregistrement(id, celleCi ? "en-cours" : "");
  return (
    <Stack gap={0}>
      <Stack gap={16} padding={16}>
        {celleCi ? <BandeEnregistrement enCours={celleCi} relire={relire} /> : null}
        <Resume r={r} />
      </Stack>
      <Separator />
      {celleCi ? null : (
        <>
          <Recapitulatif r={r} />
          <Separator />
        </>
      )}
      <Stack gap={16} padding={16}>
        <Text as="h3">Transcription</Text>
        <Transcription r={r} />
      </Stack>
    </Stack>
  );
}
