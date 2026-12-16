// Heures et jours courts, pour les phrases et les cases « 14:30 – 15:30 » : socle-ui n’a pas de type « heure ».
// Partout ailleurs, la date passe brute avec son type (`datetime`, `relative`, `duration`).
const deux = (n: number) => String(n).padStart(2, "0");

/** « 14:30 » */
export const heure = (iso: string) => {
  const d = new Date(iso);
  return `${deux(d.getHours())}:${deux(d.getMinutes())}`;
};

/** « le 16/12 » */
export const leJour = (iso: string) => {
  const d = new Date(iso);
  return `le ${deux(d.getDate())}/${deux(d.getMonth() + 1)}`;
};

export const plage = (e: { debut: string; fin: string }) => `${heure(e.debut)} – ${heure(e.fin)}`;

/** Position dans un son : « 04:12 », ou « 1:04:12 » au-delà d’une heure. */
export const position = (ms: number) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600);
  return `${h ? `${h}:` : ""}${deux(Math.floor((s % 3600) / 60))}:${deux(s % 60)}`;
};
