// Recette : ListDetail
import { announceChange, channels, db, notifyActionError, shell, useAsync, useChannel, usePageContext } from "@alfred/sdk";
import { CircleStop, Radio, Save, Trash2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { ListPage, useOpenForm } from "socle-ui";
import { brokerOptions, brokers, defaultBroker, ecouter, erreurDe, extraire, QOS_OPTIONS, type Qos } from "../lib/mqttx";

interface Recu {
  id: string;
  broker: string;
  topic: string;
  payload: string;
  qos: number;
  retain: number;
  recu_le: string;
}

/** Écoute en cours : son canal (la sortie de MQTTX au fil de l’eau), son topic et son broker. */
interface EnCours {
  canal: string;
  topic: string;
  broker: string;
}

/** Les 500 derniers messages reçus suffisent à la page ; les plus anciens restent en base. */
const lister = () => db.query<Recu>("SELECT * FROM mqtt_recus ORDER BY recu_le DESC, rowid DESC LIMIT 500");

const DUREES = [
  { id: "60", label: "1 minute" },
  { id: "300", label: "5 minutes" },
  { id: "600", label: "10 minutes" },
];

export default function Ecoute() {
  const recus = useAsync(lister, []);
  const contexte = usePageContext();
  const openForm = useOpenForm();
  const [enCours, setEnCours] = useState<EnCours | null>(null);
  // Dernière erreur de MQTTX ou du broker, gardée à l’écran jusqu’à la prochaine écoute.
  const [erreur, setErreur] = useState<{ topic: string; broker: string; texte: string } | null>(null);
  const flux = useChannel(enCours ? `mqtt:${enCours.canal}` : null);
  // Ce qui a déjà été lu du canal : le rang du dernier événement et le début d’un message pas encore complet.
  const lu = useRef({ seq: 0, reste: "" });

  // Chaque message arrivé est rangé tout de suite, et la liste se relit : il s’affiche pendant l’écoute.
  useEffect(() => {
    if (!enCours) return;
    const nouveaux = flux.events.filter((event) => event.seq > lu.current.seq);
    if (nouveaux.length === 0) return;
    lu.current.seq = nouveaux[nouveaux.length - 1].seq;
    // Les erreurs de MQTTX arrivent par le même canal : montrées tout de suite, jamais mêlées aux messages.
    const texte = erreurDe(nouveaux.filter((event) => event.stream === "stderr").map((event) => event.data ?? "").join("\n"));
    if (texte) setErreur({ topic: enCours.topic, broker: enCours.broker, texte });
    const donnees = nouveaux.filter((event) => event.stream !== "stderr");
    const { recus: messages, reste } = extraire(lu.current.reste + donnees.map((event) => event.data ?? "").join(""));
    lu.current.reste = reste;
    if (messages.length === 0) return;
    void (async () => {
      for (const m of messages) {
        await db.execute("INSERT INTO mqtt_recus (id, broker, topic, payload, qos, retain) VALUES (?, ?, ?, ?, ?, ?)", [
          crypto.randomUUID(), enCours.broker, m.topic, m.payload, m.qos, m.retain ? 1 : 0,
        ]);
      }
      recus.reload();
      void announceChange();
    })();
  }, [flux.events, enCours, recus]);

  const lancer = async () => {
    const liste = await brokers();
    if (liste.length === 0) throw new Error("Aucun broker : ajoutez-en un dans la fiche du module (Réglages → Modules → MQTT).");
    openForm({
      title: "Écouter un topic",
      fields: [
        { type: "select", name: "broker", label: "Broker", options: brokerOptions(liste), isRequired: true },
        { type: "text", name: "topic", label: "Topic", isRequired: true, placeholder: "maison/#", description: "+ remplace un niveau, # tous les niveaux suivants." },
        { type: "select", name: "qos", label: "QoS", options: QOS_OPTIONS, isRequired: true },
        { type: "select", name: "duree", label: "Arrêt automatique après", options: DUREES, isRequired: true },
      ],
      initialValues: { broker: defaultBroker(liste, contexte?.accounts.broker), topic: "#", qos: "0", duree: "300" },
      submitLabel: "Écouter",
      onSubmit: (v) => {
        const broker = v.broker as string;
        const nom = liste.find((b) => b.id === broker)?.label ?? broker;
        const topic = v.topic as string;
        const ecoute = { canal: `ecoute-${crypto.randomUUID().slice(0, 8)}`, topic, broker: nom };
        lu.current = { seq: 0, reste: "" };
        setErreur(null);
        setEnCours(ecoute);
        // L’écoute continue après la fermeture du formulaire : les messages arrivent dans la liste.
        void ecouter({ broker, topic, qos: Number(v.qos) as Qos, secondes: Number(v.duree), canal: ecoute.canal })
          .then((cause) => {
            if (!cause) return;
            setErreur({ topic, broker: nom, texte: cause });
            void shell.notify({ title: "Écoute interrompue", description: `${topic} sur ${nom} : ${cause}`, tone: "error" });
          })
          .catch((cause: unknown) => {
            setErreur({ topic, broker: nom, texte: cause instanceof Error ? cause.message : String(cause) });
            notifyActionError({ label: "Écouter un topic" }, cause);
          })
          .finally(() => setEnCours((courant) => (courant?.canal === ecoute.canal ? null : courant)));
      },
    });
  };

  const arreter = async () => {
    if (enCours) await channels.close(`mqtt:${enCours.canal}`);
  };

  const sauvegarder = (recu: Recu) =>
    openForm({
      title: "Sauvegarder comme message",
      fields: [{ type: "text", name: "nom", label: "Nom", isRequired: true }],
      initialValues: { nom: recu.topic.split("/").pop() || recu.topic },
      submitLabel: "Sauvegarder",
      onSubmit: async (v) => {
        await db.execute("INSERT INTO mqtt_messages (id, nom, topic, payload, qos, retain) VALUES (?, ?, ?, ?, ?, ?)", [
          crypto.randomUUID(), v.nom as string, recu.topic, recu.payload, Math.min(recu.qos, 2), recu.retain,
        ]);
        void announceChange();
        void shell.notify({ title: "Message sauvegardé", description: `« ${v.nom as string} » est dans Messages.`, tone: "success" });
      },
    });

  const vider = async () => {
    await db.execute("DELETE FROM mqtt_recus");
    recus.reload();
    void announceChange();
  };

  return (
    <ListPage
      title="Écoute"
      rows={recus.data}
      columns={[
        { id: "topic", label: "Topic", sortable: true },
        { id: "payload", label: "Contenu" },
        { id: "broker", label: "Broker" },
        { id: "qos", label: "QoS", type: "number" },
        { id: "recu_le", label: "Reçu", type: "relative", sortable: true },
      ]}
      itemName={{ one: "message reçu", other: "messages reçus" }}
      summary={[
        erreur && `Erreur sur ${erreur.broker} (${erreur.topic}) : ${erreur.texte}`,
        enCours && `Écoute en direct de ${enCours.topic} sur ${enCours.broker}`,
      ]}
      actions={[
        enCours
          ? { id: "arreter", label: "Arrêter l’écoute", icon: <CircleStop size={16} />, primary: true, onPress: arreter }
          : { id: "ecouter", label: "Écouter un topic", icon: <Radio size={16} />, primary: true, onPress: lancer },
        { id: "vider", label: "Effacer les messages reçus", icon: <Trash2 size={16} />, danger: true, confirm: { title: "Effacer tous les messages reçus ?", message: "Les messages sauvegardés ne sont pas touchés." }, onPress: vider },
      ]}
      rowActions={(r) => [{ id: "sauvegarder", label: "Sauvegarder comme message", icon: <Save size={16} />, onPress: () => sauvegarder(r) }]}
      empty={{
        title: erreur ? "Écoute en erreur" : enCours ? "En écoute…" : "Aucun message reçu",
        description: erreur
          ? `${erreur.topic} sur ${erreur.broker} : ${erreur.texte}`
          : enCours
          ? `Les messages publiés sur ${enCours.topic} s’afficheront ici dès leur arrivée.`
          : "Écoutez un topic sur l’un de vos brokers : les messages s’affichent ici dès leur arrivée.",
      }}
      pagination={{ mode: "pages", pageSize: 25, pageSizes: true }}
      isLoading={recus.refreshing}
      hasError={Boolean(recus.error)}
      onRetry={recus.reload}
      onActionError={notifyActionError}
    />
  );
}
