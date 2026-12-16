// Les gestes d’un élément, tous visibles : des icônes dans une case de tableau, des boutons à texte en tête d’un
// panneau. Aucun menu « … » (demande d’Alexandre, 2026-12-15). Un geste en cours montre son attente ; un échec se dit.
import { notifyActionError } from "@alfred/sdk";
import { type ReactNode, useState } from "react";
import { Button, IconButton, Stack, useConfirm } from "socle-ui";

export interface Geste {
  id: string;
  label: string;
  icon: ReactNode;
  onPress: () => unknown;
  /** Le geste attendu : bouton plein en tête de panneau. Un seul. */
  primary?: boolean;
  /** Déjà choisi (ma réponse à une réunion). */
  choisi?: boolean;
  /** Enregistrement en cours : anneau rouge autour du bouton, qui suit le niveau du micro. */
  enregistre?: boolean;
  niveau?: number;
  disabledReason?: string;
  confirm?: { title: string; message?: string; confirmLabel: string };
}

function useGeste() {
  const confirmer = useConfirm();
  const [attente, setAttente] = useState<string | null>(null);
  const lancer = (g: Geste) => {
    const agir = async () => {
      setAttente(g.id);
      try {
        await g.onPress();
      } finally {
        setAttente(null);
      }
    };
    if (g.confirm) void confirmer({ ...g.confirm, onConfirm: agir });
    else agir().catch((e: unknown) => notifyActionError({ label: g.label }, e));
  };
  return { attente, lancer };
}

/** Une rangée d’icônes, chacune avec son nom en info-bulle. */
export function Icones({ gestes, sujet }: { gestes: Geste[]; sujet: string }) {
  const { attente, lancer } = useGeste();
  return (
    <Stack direction="row" gap={4} align="center" role="group" aria-label={`Actions sur ${sujet}`}>
      {gestes.map((g) => (
        <IconButton
          key={g.id}
          icon={g.icon}
          label={g.label}
          isPending={attente === g.id}
          {...(g.choisi !== undefined ? { isSelected: g.choisi, onChange: () => lancer(g) } : { onPress: () => lancer(g) })}
          {...(g.disabledReason ? { disabledReason: g.disabledReason } : {})}
          {...(g.enregistre ? { activity: "recording" as const, level: g.niveau ?? 0 } : {})}
        />
      ))}
    </Stack>
  );
}

/** La barre en tête d’un panneau : tous les gestes, avec leur texte. */
export function Barre({ gestes, sujet }: { gestes: Geste[]; sujet: string }) {
  const { attente, lancer } = useGeste();
  return (
    <Stack direction="row" gap={8} align="center" wrap role="group" aria-label={`Actions sur ${sujet}`}>
      {gestes.map((g) => (
        <Button
          key={g.id}
          size="sm"
          variant={g.primary ? "primary" : "secondary"}
          icon={g.icon}
          isPending={attente === g.id}
          onPress={() => lancer(g)}
          {...(g.disabledReason ? { disabledReason: g.disabledReason } : {})}
        >
          {g.label}
        </Button>
      ))}
    </Stack>
  );
}
