"""Exécutions récentes d’un job Jenkins, de la plus récente à la plus ancienne."""
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "lib"))
from outil import date_iso, duree_secondes, entree, lancer, liste, premier, sortie, statut  # noqa: E402


def cause(run: dict):
    brut = premier(run, "cause", "causes", defaut=None)
    if isinstance(brut, list) and brut:
        brut = brut[0]
    if isinstance(brut, dict):
        return premier(brut, "shortDescription", "description", defaut=None)
    return brut


def main(e: dict) -> dict:
    job = (e.get("job") or "").strip()
    if not job:
        raise SystemExit("Indiquez le job Jenkins (dossier/job).")
    runs = liste(lancer(["run", "ls", job, "--limit", "25", "--include-queued"]), "runs", "builds")
    executions = [
        {
            "numero": premier(r, "number", "id"),
            "statut": statut(r),
            "debut": date_iso(premier(r, "timestamp", "startTime", "started", defaut=None)),
            "duree": duree_secondes(premier(r, "duration", "durationMillis", defaut=None)),
            "url": premier(r, "url", defaut=""),
            "cause": cause(r),
        }
        for r in runs
    ]
    return {"job": job, "executions": executions}


if __name__ == "__main__":
    sortie(main(entree()))
