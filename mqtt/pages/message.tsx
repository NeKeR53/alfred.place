// Recette : ListDetail
import { announceChange, db, notifyActionError, useAsync, useSelection } from "@alfred/sdk";
import { Code, Drawer } from "socle-ui";

interface Message {
  id: string;
  nom: string;
  topic: string;
  payload: string;
  qos: number;
  retain: number;
  envoye_le: string | null;
  envoye_vers: string | null;
}

export default function MessageDetail() {
  const id = useSelection<string>();
  const message = useAsync(
    async () => (id ? (await db.query<Message>("SELECT * FROM mqtt_messages WHERE id = ?", [id]))[0] ?? null : null),
    [id],
  );
  const m = message.data;
  if (!id || m === null) return <Drawer />;
  return (
    <Drawer
      isLoading={message.refreshing}
      hasError={Boolean(message.error)}
      onRetry={message.reload}
      onActionError={notifyActionError}
      onActionDone={() => void announceChange()}
      header={m ? { title: m.nom, subtitle: m.topic } : undefined}
      sections={
        m
          ? [
              {
                id: "envoi",
                title: "Envoi",
                fields: [
                  { label: "Topic", value: m.topic, type: "code" },
                  { label: "QoS", value: m.qos, type: "number" },
                  { label: "Retenu", value: Boolean(m.retain), type: "boolean" },
                  { label: "Dernier envoi", value: m.envoye_le, type: "relative" },
                  { label: "Vers", value: m.envoye_vers },
                ],
              },
              { id: "contenu", title: "Contenu", content: m.payload ? <Code block wrap label="Contenu du message">{m.payload}</Code> : undefined, empty: "Contenu vide" },
            ]
          : []
      }
    />
  );
}
