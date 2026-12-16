import { evenementsEntre, semerExemples } from "../lib/agenda-exemple";
import { type Agenda, MOI } from "../lib/types";

/**
 * Les réunions d’aujourd’hui et des jours suivants (`jours`, 2 par défaut : aujourd’hui et demain), par heure de
 * début, avec leurs participants et leurs réponses. `moi` : l’adresse de l’utilisateur.
 */
export default async function (input: { jours?: number }): Promise<Agenda> {
  const jours = Math.min(Math.max(Math.trunc(input.jours ?? 2), 1), 31);
  await semerExemples();
  const maintenant = new Date();
  const debut = new Date(maintenant.getFullYear(), maintenant.getMonth(), maintenant.getDate());
  const fin = new Date(debut.getFullYear(), debut.getMonth(), debut.getDate() + jours);
  return { moi: MOI, evenements: await evenementsEntre(debut, fin) };
}
