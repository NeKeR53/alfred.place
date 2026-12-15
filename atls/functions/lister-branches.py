"""Branches d’un dépôt Bitbucket, la branche par défaut en tête."""
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "lib"))
from outil import api, date_ms, entree, exiger, sortie  # noqa: E402


def main(e: dict) -> dict:
    projet, depot = exiger(e, "projet", "depot")
    brut = api("bitbucket", f"/rest/api/1.0/projects/{projet}/repos/{depot}/branches",
               limit=100, details="true", orderBy="MODIFICATION") or {}
    branches = []
    for b in brut.get("values", []):
        meta = b.get("metadata") or {}
        dernier = meta.get("com.atlassian.bitbucket.server.bitbucket-branch:latest-commit-metadata") or {}
        branches.append({
            "nom": b.get("displayId") or "",
            "defaut": bool(b.get("isDefault")),
            "commit": (b.get("latestCommit") or "")[:10],
            "message": (dernier.get("message") or "").splitlines()[0] if dernier.get("message") else None,
            "auteur": (dernier.get("author") or {}).get("name"),
            "date": date_ms(dernier.get("authorTimestamp")),
        })
    branches.sort(key=lambda b: (not b["defaut"]))
    return {"branches": branches}


if __name__ == "__main__":
    sortie(main(entree()))
