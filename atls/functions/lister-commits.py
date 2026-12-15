"""Derniers commits d’une branche d’un dépôt Bitbucket (30 au plus)."""
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "lib"))
from outil import api, date_ms, entree, exiger, sortie  # noqa: E402


def main(e: dict) -> dict:
    projet, depot = exiger(e, "projet", "depot")
    ref = e.get("ref") or None
    brut = api("bitbucket", f"/rest/api/1.0/projects/{projet}/repos/{depot}/commits", until=ref, limit=30) or {}
    commits = [
        {
            "id": c.get("id") or "",
            "court": c.get("displayId") or (c.get("id") or "")[:10],
            "message": (c.get("message") or "").splitlines()[0] if c.get("message") else "",
            "auteur": (c.get("author") or {}).get("displayName") or (c.get("author") or {}).get("name") or "",
            "date": date_ms(c.get("authorTimestamp")),
        }
        for c in brut.get("values", [])
    ]
    return {"commits": commits}


if __name__ == "__main__":
    sortie(main(entree()))
