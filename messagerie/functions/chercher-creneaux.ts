import { evenementsEntre, jourIso, occupationFictive } from "../lib/agenda-exemple";
import { type Creneau, MOI } from "../lib/types";

const liste = (texte: string | undefined) =>
  (texte ?? "")
    .split(/[,;\s]+/)
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);

/**
 * Les 10 prochains créneaux où l’utilisateur et tous les participants obligatoires sont libres, entre 9 h et 12 h et
 * entre 14 h et 18 h, du lundi au vendredi, à partir de `debut` (aujourd’hui par défaut). Chaque créneau dit quels
 * participants facultatifs sont pris. `obligatoires` et `facultatifs` : adresses séparées par des virgules.
 */
export default async function (input: { obligatoires?: string; facultatifs?: string; duree?: number; debut?: string }) {
  const duree = Math.min(Math.max(Math.trunc(Number(input.duree) || 30), 15), 240);
  const demis = Math.ceil(duree / 30);
  const obligatoires = [MOI, ...liste(input.obligatoires)];
  const facultatifs = liste(input.facultatifs).filter((e) => !obligatoires.includes(e));
  const maintenant = new Date();
  const depart = input.debut ? new Date(`${input.debut.slice(0, 10)}T00:00:00`) : maintenant;
  const premier = new Date(Math.max(depart.getTime(), maintenant.getTime()));
  const jour0 = new Date(premier.getFullYear(), premier.getMonth(), premier.getDate());
  const reunions = await evenementsEntre(jour0, new Date(jour0.getTime() + 30 * 86_400_000));

  const occupe = (email: string, jour: Date, demi: number) => {
    if (occupationFictive(email, jour).has(demi)) return true;
    const debut = new Date(jour.getFullYear(), jour.getMonth(), jour.getDate(), 0, demi * 30).getTime();
    const fin = debut + 30 * 60_000;
    return reunions.some(
      (r) =>
        (r.organisateur === email || r.participants.some((p) => p.email === email && p.reponse !== "declined")) &&
        new Date(r.debut).getTime() < fin &&
        new Date(r.fin).getTime() > debut,
    );
  };

  const creneaux: Creneau[] = [];
  for (let j = 0; j < 30 && creneaux.length < 10; j += 1) {
    const jour = new Date(jour0.getFullYear(), jour0.getMonth(), jour0.getDate() + j);
    if (jour.getDay() === 0 || jour.getDay() === 6) continue;
    for (const [ouverture, fermeture] of [
      [18, 24],
      [28, 36],
    ]) {
      for (let demi = ouverture; demi + demis <= fermeture && creneaux.length < 10; demi += 1) {
        const debut = new Date(jour.getFullYear(), jour.getMonth(), jour.getDate(), 0, demi * 30);
        if (debut.getTime() < maintenant.getTime()) continue;
        const plage = Array.from({ length: demis }, (_, k) => demi + k);
        if (obligatoires.some((e) => plage.some((d) => occupe(e, jour, d)))) continue;
        creneaux.push({
          id: `${jourIso(jour)}-${demi}`,
          debut: debut.toISOString(),
          fin: new Date(debut.getTime() + duree * 60_000).toISOString(),
          facultatifsAbsents: facultatifs.filter((e) => plage.some((d) => occupe(e, jour, d))),
        });
        demi += demis - 1;
      }
    }
  }
  return { creneaux };
}
