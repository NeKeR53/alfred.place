"""Jobs Jenkins du serveur relié, dossiers parcourus : statut, dernière exécution et durée."""
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "lib"))
from outil import date_iso, duree_secondes, entree, lancer, liste, premier, sortie, statut  # noqa: E402

DOSSIER = "com.cloudbees.hudson.plugins.folder.Folder"
MULTI = "WorkflowMultiBranchProject"


def est_dossier(job: dict) -> bool:
    classe = str(premier(job, "_class", "class", "type", defaut=""))
    return classe.endswith("Folder") or MULTI in classe or str(premier(job, "kind", defaut="")).lower() == "folder"


def parcourir(dossier: str | None, profondeur: int, resultat: list) -> None:
    args = ["job", "ls"] + ([dossier] if dossier else [])
    for job in liste(lancer(args), "jobs"):
        nom = premier(job, "fullName", "path", "name", defaut="")
        if dossier and "/" not in nom:
            nom = f"{dossier}/{nom}"
        if est_dossier(job):
            if profondeur < 3:
                parcourir(nom, profondeur + 1, resultat)
            continue
        dernier = premier(job, "lastBuild", "lastRun", defaut={}) or {}
        resultat.append(
            {
                "nom": nom,
                "libelle": premier(job, "displayName", "name", defaut=nom.split("/")[-1]),
                "url": premier(job, "url", defaut=""),
                "statut": statut(dernier) if dernier else statut(job),
                "dernierNumero": premier(dernier, "number", defaut=None),
                "dernierLe": date_iso(premier(dernier, "timestamp", "startTime", defaut=None)),
                "duree": duree_secondes(premier(dernier, "duration", defaut=None)),
            }
        )


def main(_entree: dict) -> dict:
    jobs: list = []
    parcourir(None, 0, jobs)
    jobs.sort(key=lambda j: j.get("dernierLe") or "", reverse=True)
    return {"jobs": jobs}


if __name__ == "__main__":
    sortie(main(entree()))
