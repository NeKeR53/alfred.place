"""Pull requests ouvertes d’un dépôt Bitbucket."""
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "lib"))
from outil import api, date_ms, entree, exiger, nom_personne, sortie  # noqa: E402


def resume(pr: dict) -> dict:
    liens = (pr.get("links") or {}).get("self") or [{}]
    return {
        "id": int(pr["id"]),
        "titre": pr.get("title") or "",
        "auteur": nom_personne((pr.get("author") or {}).get("user")) or "",
        "source": (pr.get("fromRef") or {}).get("displayId") or "",
        "cible": (pr.get("toRef") or {}).get("displayId") or "",
        "etat": (pr.get("state") or "OPEN").lower(),
        "majLe": date_ms(pr.get("updatedDate")),
        "url": liens[0].get("href") or "",
        "relecteurs": [
            {"nom": nom_personne(r.get("user")) or "", "approuve": bool(r.get("approved"))}
            for r in (pr.get("reviewers") or [])
        ],
    }


def main(e: dict) -> dict:
    projet, depot = exiger(e, "projet", "depot")
    brut = api("bitbucket", f"/rest/api/1.0/projects/{projet}/repos/{depot}/pull-requests", state="OPEN", limit=100) or {}
    return {"pullRequests": [resume(pr) for pr in brut.get("values", [])]}


if __name__ == "__main__":
    sortie(main(entree()))
