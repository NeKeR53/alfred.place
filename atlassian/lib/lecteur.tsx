// Lecture d’un état partagé pour un geste (une fenêtre qui s’ouvre, un contexte pour l’IA) : la page ne lit pas le
// service, elle s’abonne à l’état le temps d’avoir sa valeur. Une même lecture en cours n’en fait qu’une ; la valeur
// gardée sert telle quelle, sauf avec `frais`. Chaque page ou fenêtre qui lit ainsi monte `<LecteursEtats />`.
import { useAlfredState } from "@alfred/sdk";
import { useEffect, useSyncExternalStore } from "react";

interface Demande {
  id: number;
  nom: string;
  params: Record<string, unknown>;
  instance?: string;
  frais: boolean;
  depuis: number;
  resoudre: (valeur: unknown) => void;
  rejeter: (erreur: Error) => void;
}

let numero = 0;
let demandes: readonly Demande[] = [];
const abonnes = new Set<() => void>();

function changer(suivantes: readonly Demande[]) {
  demandes = suivantes;
  for (const abonne of abonnes) abonne();
}

/** Les paramètres sans les champs vides : une même lecture garde la même clé d’état. */
function nettoyer(params: Record<string, unknown>) {
  return Object.fromEntries(Object.entries(params).filter(([, valeur]) => valeur !== undefined && valeur !== null && valeur !== ""));
}

/**
 * Valeur de l’état `nom` (« module/etat ») pour l’entrée d’une lecture : `instance` choisit le compte, le reste
 * forme les paramètres de l’état. `frais` attend une lecture faite après la demande.
 */
export function lireEtatAbonne<T>(nom: string, entree: Record<string, unknown> = {}, { frais = false } = {}): Promise<T> {
  const { instance, ...params } = entree;
  return new Promise<T>((resoudre, rejeter) => {
    const id = ++numero;
    const fin = () => changer(demandes.filter((demande) => demande.id !== id));
    changer([
      ...demandes,
      {
        id,
        nom,
        params: nettoyer(params),
        instance: typeof instance === "string" && instance ? instance : undefined,
        frais,
        depuis: Date.now(),
        resoudre: (valeur) => {
          fin();
          resoudre(valeur as T);
        },
        rejeter: (erreur) => {
          fin();
          rejeter(erreur);
        },
      },
    ]);
  });
}

/** Les abonnements des lectures en cours : à monter dans chaque page ou fenêtre qui lit par `lireEtat`. */
export function LecteursEtats() {
  const liste = useSyncExternalStore(
    (abonne) => {
      abonnes.add(abonne);
      return () => abonnes.delete(abonne);
    },
    () => demandes,
  );
  return (
    <>
      {liste.map((demande) => (
        <Lecteur key={demande.id} demande={demande} />
      ))}
    </>
  );
}

function Lecteur({ demande }: { demande: Demande }) {
  const lu = useAlfredState(demande.nom, { params: demande.params, ...(demande.instance ? { instance: demande.instance } : {}) });
  const { refresh } = lu;
  useEffect(() => {
    if (demande.frais) void refresh();
  }, [demande.frais, refresh]);
  // Lue après la demande (à une seconde près) : une valeur gardée plus ancienne n’est pas « fraîche ».
  const aJour = !demande.frais || (lu.checkedAt !== undefined && lu.checkedAt.getTime() >= demande.depuis - 1_000);
  useEffect(() => {
    if (lu.data !== undefined && aJour) demande.resoudre(lu.data);
    else if (lu.error && !lu.loading && !lu.refreshing) demande.rejeter(lu.error);
  }, [lu.data, lu.error, lu.loading, lu.refreshing, aJour, demande]);
  return null;
}

