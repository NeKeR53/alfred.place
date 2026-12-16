// Réécoute d’un enregistrement : toutes ses parties bout à bout, comme un seul son.
// Le son se lit par tranches de 30 s (`meetings.audio`), la suivante en avance : rien ne se charge avant le clic, et une
// réunion de deux heures ne passe jamais entière en mémoire.
import { type MeetingDetail, meetings, notifyActionError, type VoiceSample } from "@alfred/sdk";
import { Pause, Play } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { IconButton, Slider, Stack } from "socle-ui";
import { estExemple } from "./enregistrement-exemple";
import { position as enTexte } from "./heure";
import { ICONE } from "./mails";

type LireSon = (id: string, startMs: number, endMs: number) => Promise<VoiceSample>;
/** Absent d’un Alfred plus ancien : la réécoute se dit alors indisponible, le reste de la page marche. */
const lireSon = (meetings as unknown as { audio?: LireSon }).audio?.bind(meetings);

const TRANCHE_MS = 30_000;

/** La tranche de son qui commence à `ms` dans l’enregistrement, sans passer d’une partie à l’autre. */
function tranche(parties: MeetingDetail[], ms: number) {
  let avant = 0;
  for (const partie of parties) {
    if (ms < avant + partie.durationMs) {
      const debut = ms - avant;
      return { id: partie.id, debut, fin: Math.min(partie.durationMs, debut + TRANCHE_MS) };
    }
    avant += partie.durationMs;
  }
  return null;
}

function tampon(contexte: AudioContext, son: VoiceSample): AudioBuffer {
  const octets = Uint8Array.from(atob(son.pcm), (c) => c.charCodeAt(0));
  const vue = new DataView(octets.buffer);
  const n = octets.length >> 1;
  const sortie = contexte.createBuffer(1, Math.max(n, 1), son.sampleRate);
  const canal = sortie.getChannelData(0);
  for (let i = 0; i < n; i++) canal[i] = vue.getInt16(i * 2, true) / 32_768;
  return sortie;
}

export interface Lecteur {
  joue: boolean;
  charge: boolean;
  ms: number;
  totalMs: number;
  /** Pourquoi la réécoute n’est pas possible, sinon rien. */
  raison?: string;
  jouer: (depuis?: number) => void;
  pause: () => void;
  aller: (ms: number) => void;
}

export function useLecteur(parties: MeetingDetail[]): Lecteur {
  const totalMs = parties.reduce((t, p) => t + p.durationMs, 0);
  const [etat, setEtat] = useState<"arret" | "charge" | "joue">("arret");
  const [ms, setMs] = useState(0);
  const contexte = useRef<AudioContext | null>(null);
  const source = useRef<AudioBufferSourceNode | null>(null);
  // Chaque lecture a son numéro : une pause ou un saut rend muette la précédente, même en plein chargement.
  const tour = useRef(0);

  const couper = useCallback(() => {
    tour.current += 1;
    source.current?.stop();
    source.current = null;
  }, []);
  useEffect(
    () => () => {
      couper();
      void contexte.current?.close();
      contexte.current = null;
    },
    [couper],
  );

  const jouer = (depuis = ms) => {
    if (!lireSon) return;
    couper();
    contexte.current ??= new AudioContext();
    const c = contexte.current;
    const moi = tour.current;
    void c.resume();
    const lire = (a: number) => {
      const t = tranche(parties, a);
      return t ? lireSon(t.id, t.debut, t.fin).then((son) => ({ son, duree: t.fin - t.debut })) : Promise.resolve(null);
    };
    const suite = async () => {
      let a = depuis >= totalMs ? 0 : depuis;
      let prochaine = lire(a);
      setMs(a);
      setEtat("charge");
      for (;;) {
        const lu = await prochaine;
        if (tour.current !== moi) return;
        if (!lu) break;
        const debut = a;
        a += lu.duree;
        prochaine = lire(a);
        // Un échec de la tranche d’avance se dit à son tour, pas pendant celle-ci.
        prochaine.catch(() => undefined);
        const s = c.createBufferSource();
        s.buffer = tampon(c, lu.son);
        s.connect(c.destination);
        source.current = s;
        const depart = c.currentTime;
        const suivi = setInterval(() => {
          if (tour.current === moi) setMs(Math.min(a, debut + (c.currentTime - depart) * 1000));
        }, 250);
        setEtat("joue");
        await new Promise<void>((fin) => {
          s.onended = () => fin();
          s.start();
        });
        clearInterval(suivi);
        if (tour.current !== moi) return;
      }
      setMs(0);
      setEtat("arret");
    };
    suite().catch((e: unknown) => {
      if (tour.current !== moi) return;
      setEtat("arret");
      notifyActionError({ label: "Réécouter" }, e);
    });
  };
  const pause = () => {
    couper();
    setEtat("arret");
  };
  const enregistre = parties.some((p) => p.status === "recording");
  const raison = parties.some((p) => estExemple(p.id))
    ? "C’est un exemple : il n’a pas de son."
    : enregistre
      ? "La réécoute s’ouvre à la fin de l’enregistrement."
      : !lireSon
        ? "La réécoute arrive avec la prochaine version d’Alfred."
        : totalMs === 0
          ? "Cet enregistrement n’a pas de son."
          : undefined;
  return {
    joue: etat === "joue",
    charge: etat === "charge",
    ms,
    totalMs,
    raison,
    jouer,
    pause,
    aller: (a) => (etat === "arret" ? setMs(a) : jouer(a)),
  };
}

/** Lecture, position et durée, sur une ligne. */
export function BarreLecture({ lecteur }: { lecteur: Lecteur }) {
  const [glisse, setGlisse] = useState<number | null>(null);
  const actif = lecteur.joue || lecteur.charge;
  return (
    <Stack direction="row" gap={12} align="center">
      <IconButton
        icon={actif ? <Pause {...ICONE} /> : <Play {...ICONE} />}
        label={actif ? "Pause" : "Réécouter"}
        isPending={lecteur.charge}
        onPress={() => (actif ? lecteur.pause() : lecteur.jouer())}
        {...(lecteur.raison ? { disabledReason: lecteur.raison } : {})}
      />
      <Slider
        label="Position"
        hideLabel
        width="full"
        minValue={0}
        maxValue={Math.max(1, lecteur.totalMs)}
        step={1000}
        value={Math.min(glisse ?? lecteur.ms, Math.max(1, lecteur.totalMs))}
        formatValue={(v) => `${enTexte(v)} / ${enTexte(lecteur.totalMs)}`}
        onChange={setGlisse}
        onChangeEnd={(v) => {
          setGlisse(null);
          lecteur.aller(v);
        }}
        isDisabled={Boolean(lecteur.raison)}
      />
    </Stack>
  );
}
