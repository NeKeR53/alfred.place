import { decrireDeploiement, type DeploiementPrefect, erreurPrefect, filtrer, nomsFlows, prefect } from "../lib/prefect-api";

export default async function (input: { instance?: string; deploiement?: string }) {
  let id = input.deploiement;
  if (!id) {
    // Sans déploiement demandé : le premier par ordre alphabétique.
    const premiers = await filtrer<{ id: string }[]>(input.instance, "/deployments/filter", { sort: "NAME_ASC", limit: 1 }, "les déploiements");
    if (!premiers[0]) return { id: "", introuvable: true };
    id = premiers[0].id;
  }
  const reponse = await prefect(input.instance).get<DeploiementPrefect>(`/deployments/${encodeURIComponent(id)}`);
  if (reponse.status === 404) return { id, introuvable: true };
  if (!reponse.ok) throw erreurPrefect(reponse.status, "ce déploiement", reponse.body);
  const flows = await nomsFlows(input.instance, [reponse.body.flow_id]);
  // L’objet lui-même : il met à jour l’entité « deploiement », donc chaque liste qui le montre.
  return { ...decrireDeploiement(reponse.body, flows), introuvable: false };
}
