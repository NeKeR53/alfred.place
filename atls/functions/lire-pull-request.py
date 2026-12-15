"""Une pull request Bitbucket en entier : description, relecteurs et commentaires."""
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "lib"))
from outil import api, date_ms, entree, exiger, nom_personne, sortie  # noqa: E402


def main(e: dict) -> dict:
    projet, depot, ident = exiger(e, "projet", "depot", "id")
    racine = f"/rest/api/1.0/projects/{projet}/repos/{depot}/pull-requests/{ident}"
    pr = api("bitbucket", racine) or {}
    activites = api("bitbucket", f"{racine}/activities", limit=100) or {}
    commentaires = [
        {
            "auteur": nom_personne((a.get("comment") or {}).get("author")) or "",
            "date": date_ms((a.get("comment") or {}).get("createdDate")),
            "texte": (a.get("comment") or {}).get("text") or "",
        }
        for a in activites.get("values", [])
        if a.get("action") == "COMMENTED" and a.get("comment")
    ]
    commentaires.sort(key=lambda c: c["date"] or "")
    liens = (pr.get("links") or {}).get("self") or [{}]
    return {
        "id": int(pr.get("id", ident)),
        "titre": pr.get("title") or "",
        "description": pr.get("description") or "",
        "auteur": nom_personne((pr.get("author") or {}).get("user")) or "",
        "source": (pr.get("fromRef") or {}).get("displayId") or "",
        "cible": (pr.get("toRef") or {}).get("displayId") or "",
        "etat": (pr.get("state") or "OPEN").lower(),
        "creeLe": date_ms(pr.get("createdDate")),
        "majLe": date_ms(pr.get("updatedDate")),
        "url": liens[0].get("href") or "",
        "relecteurs": [
            {"nom": nom_personne(r.get("user")) or "", "approuve": bool(r.get("approved"))}
            for r in (pr.get("reviewers") or [])
        ],
        "commentaires": commentaires,
    }


if __name__ == "__main__":
    sortie(main(entree()))
