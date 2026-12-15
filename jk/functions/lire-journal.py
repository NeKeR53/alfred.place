"""Journal de console d’une exécution Jenkins (fin du journal, 200 Ko au plus, sans codes couleur)."""
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "lib"))
from outil import entree, lancer, nettoyer_journal, premier, sortie, statut  # noqa: E402


def main(e: dict) -> dict:
    job = (e.get("job") or "").strip()
    numero = e.get("numero")
    if not job or numero in (None, ""):
        raise SystemExit("Indiquez le job Jenkins et le numéro de l’exécution.")
    brut = lancer(["log", job, str(numero), "--plain"], json_attendu=False, delai=90)
    texte, tronque = nettoyer_journal(brut)
    en_cours = False
    try:
        run = lancer(["run", "view", job, str(numero)]) or {}
        en_cours = statut(run.get("run", run) if isinstance(run, dict) else {}) == "en-cours"
    except SystemExit:
        en_cours = premier({}, "building", defaut=False)
    return {"job": job, "numero": int(numero), "texte": texte, "tronque": tronque, "enCours": bool(en_cours)}


if __name__ == "__main__":
    sortie(main(entree()))
