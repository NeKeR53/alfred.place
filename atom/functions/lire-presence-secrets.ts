import { environnementsAvec } from "../lib/environnements";
import { chargerCible, cleCible, decouvrirCibles, listeurPartage, type ResultatCible, titreGroupe } from "../lib/secrets";

// Présence des variables d’environnement (état « presence-secrets ») : pour chaque composant des coffres OpenBao,
// ses variables et leur présence dans chaque environnement. Seulement des noms : aucune valeur de secret.
export default async function () {
  const envs = await environnementsAvec("openbao");
  const { cibles, erreurs } = await decouvrirCibles(envs);
  const lister = listeurPartage();
  const resultats: Record<string, ResultatCible> = {};
  await Promise.all(
    cibles.map(async (cible) => {
      resultats[cleCible(cible)] = await chargerCible(cible, envs, lister).catch(
        (erreur: unknown): ResultatCible => ({ lignes: [], charges: [], erreurs: [`${titreGroupe(cible)} · ${(erreur as Error).message}`] }),
      );
    }),
  );
  return { cibles, erreurs, resultats };
}
