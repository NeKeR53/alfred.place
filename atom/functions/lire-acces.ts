import { chargerAudit, lireProfils, relie, vueEnsemble } from "../lib/acces";
import { lireEnvironnements } from "../lib/environnements";

// Vue d’ensemble des accès (état « acces ») : pour chaque personne, son profil et ses écarts dans chaque environnement
// relié à Keycloak et Grafana. Calculée à partir des lectures des connecteurs, qui alimentent leurs propres états.
export default async function () {
  const [profils, envs] = await Promise.all([lireProfils(), lireEnvironnements()]);
  const relies = envs.filter(relie);
  if (!profils.length || !relies.length) return { lignes: [], configuration: [], illisibles: [] };
  const { lignes, configuration, illisibles } = await chargerAudit(profils, relies, { tousGroupes: false });
  return { lignes: vueEnsemble(lignes), configuration, illisibles };
}
