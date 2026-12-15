"""Branches d’un projet GitLab, avec leur dernier commit."""
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "lib"))
from outil import api, entree, projet_id, sortie  # noqa: E402


def main(e: dict) -> dict:
    pid = projet_id(e.get("projet", ""))
    brut = api(f"projects/{pid}/repository/branches", per_page=100) or []
    branches = []
    for b in brut:
        c = b.get("commit") or {}
        branches.append(
            {
                "nom": b["name"],
                "defaut": bool(b.get("default")),
                "protegee": bool(b.get("protected")),
                "dernierCommit": c.get("title"),
                "auteur": c.get("author_name"),
                "date": c.get("committed_date"),
            }
        )
    branches.sort(key=lambda b: b["date"] or "", reverse=True)
    branches.sort(key=lambda b: not b["defaut"])
    return {"branches": branches}


if __name__ == "__main__":
    sortie(main(entree()))
