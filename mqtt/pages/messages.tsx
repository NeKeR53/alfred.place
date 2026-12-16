// Recette : ListDetail
import { announceChange, db, notifyActionError, shell, useAsync, usePageContext } from "@alfred/sdk";
import { Copy, Pencil, Plus, Send } from "lucide-react";
import { useState } from "react";
import { ListPage, useOpenForm } from "socle-ui";
import { brokerOptions, brokers, defaultBroker, publier, QOS_OPTIONS, type Qos } from "../lib/mqttx";

export interface Message {
  id: string;
  nom: string;
  topic: string;
  payload: string;
  qos: number;
  retain: number;
  cree_le: string;
  envoye_le: string | null;
  envoye_vers: string | null;
}

const lister = () => db.query<Message>("SELECT * FROM mqtt_messages ORDER BY nom COLLATE NOCASE");

const QOS_FILTRE = { id: "qos", label: "QoS", allLabel: "Tous les QoS", options: QOS_OPTIONS, value: (m: Message) => String(m.qos) };

export default function Messages() {
  const messages = useAsync(lister, []);
  const contexte = usePageContext();
  const openForm = useOpenForm();
  const [choisi, setChoisi] = useState<string | null>(null);

  const choisir = (message: Message | null) => {
    setChoisi(message?.id ?? null);
    void shell.publish(message?.id ?? null);
  };

  const recharger = () => {
    messages.reload();
    void announceChange();
  };

  const saisir = (message?: Message, copie = false) =>
    openForm({
      title: message && !copie ? `Modifier « ${message.nom} »` : "Nouveau message",
      fields: [
        { type: "text", name: "nom", label: "Nom", isRequired: true },
        { type: "text", name: "topic", label: "Topic", isRequired: true, placeholder: "maison/salon/lampe", validate: (v) => (/[+#]/.test(String(v ?? "")) ? "Un topic d’envoi n’a ni + ni #." : null) },
        { type: "textarea", name: "payload", label: "Contenu (payload)", minRows: 4, maxRows: 14 },
        { type: "select", name: "qos", label: "QoS", options: QOS_OPTIONS, isRequired: true },
        { type: "checkbox", name: "retain", label: "Message retenu (retain)" },
      ],
      initialValues: {
        nom: message ? (copie ? `${message.nom} (copie)` : message.nom) : "",
        topic: message?.topic ?? "",
        payload: message?.payload ?? "",
        qos: String(message?.qos ?? 0),
        retain: Boolean(message?.retain),
      },
      submitLabel: message && !copie ? "Enregistrer" : "Créer",
      onSubmit: async (v) => {
        const valeurs = [v.nom as string, v.topic as string, (v.payload as string) ?? "", Number(v.qos ?? 0), v.retain ? 1 : 0];
        if (message && !copie) {
          await db.execute("UPDATE mqtt_messages SET nom = ?, topic = ?, payload = ?, qos = ?, retain = ? WHERE id = ?", [...valeurs, message.id]);
        } else {
          await db.execute("INSERT INTO mqtt_messages (id, nom, topic, payload, qos, retain) VALUES (?, ?, ?, ?, ?, ?)", [crypto.randomUUID(), ...valeurs]);
        }
        recharger();
      },
    });

  const envoyer = async (message: Message) => {
    // La liste des brokers se lit au geste : rien n’est appelé à l’ouverture de la page.
    const liste = await brokers();
    if (liste.length === 0) throw new Error("Aucun broker : ajoutez-en un dans la fiche du module (Réglages → Modules → MQTT).");
    openForm({
      title: `Envoyer « ${message.nom} »`,
      fields: [
        { type: "select", name: "broker", label: "Broker", options: brokerOptions(liste), isRequired: true },
        { type: "text", name: "topic", label: "Topic", isRequired: true },
        { type: "select", name: "qos", label: "QoS", options: QOS_OPTIONS, isRequired: true },
        { type: "checkbox", name: "retain", label: "Message retenu (retain)" },
      ],
      initialValues: {
        broker: defaultBroker(liste, contexte?.accounts.broker),
        topic: message.topic,
        qos: String(message.qos),
        retain: Boolean(message.retain),
      },
      submitLabel: "Envoyer",
      onSubmit: async (v) => {
        const broker = v.broker as string;
        await publier({ broker, topic: v.topic as string, payload: message.payload, qos: Number(v.qos) as Qos, retain: Boolean(v.retain) });
        const nom = liste.find((b) => b.id === broker)?.label ?? broker;
        await db.execute("UPDATE mqtt_messages SET envoye_le = datetime('now'), envoye_vers = ? WHERE id = ?", [nom, message.id]);
        recharger();
        void shell.notify({ title: "Message envoyé", description: `« ${message.nom} » sur ${v.topic as string} (${nom}, QoS ${String(v.qos)}).`, tone: "success" });
      },
    });
  };

  const supprimer = async (message: Message) => {
    await db.execute("DELETE FROM mqtt_messages WHERE id = ?", [message.id]);
    if (choisi === message.id) choisir(null);
    recharger();
  };

  return (
    <ListPage
      title="Messages"
      rows={messages.data}
      columns={[
        { id: "nom", label: "Nom", sortable: true },
        { id: "topic", label: "Topic", sortable: true },
        { id: "qos", label: "QoS", type: "number" },
        { id: "envoye_vers", label: "Dernier envoi vers" },
        { id: "envoye_le", label: "Envoyé", type: "relative", sortable: true },
      ]}
      filters={[QOS_FILTRE]}
      itemName={{ one: "message", other: "messages" }}
      actions={[{ id: "nouveau", label: "Nouveau message", icon: <Plus size={16} />, primary: true, onPress: () => saisir() }]}
      rowActions={(m) => [
        { id: "envoyer", label: "Envoyer", icon: <Send size={16} />, onPress: () => envoyer(m) },
        { id: "modifier", label: "Modifier", icon: <Pencil size={16} />, onPress: () => saisir(m) },
        { id: "dupliquer", label: "Dupliquer", icon: <Copy size={16} />, onPress: () => saisir(m, true) },
        { id: "supprimer", label: "Supprimer", danger: true, confirm: { title: `Supprimer le message « ${m.nom} » ?`, message: "Cette action est définitive." }, onPress: () => supprimer(m) },
      ]}
      selectedId={choisi}
      onSelect={(m) => choisir(m)}
      empty={{ title: "Aucun message", description: "Enregistrez un topic et son contenu pour l’envoyer sur l’un de vos brokers." }}
      pagination={{ mode: "pages", pageSize: 25, pageSizes: true }}
      isLoading={messages.refreshing}
      hasError={Boolean(messages.error)}
      onRetry={messages.reload}
      onActionError={notifyActionError}
    />
  );
}
