"""Les 30 derniers commits d’une branche d’un projet GitLab."""
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "lib"))
from outil import api, entree, projet_id, sortie  # noqa: E402


def main(e: dict) -> dict:
    pid = projet_id(e.get("projet", ""))
    brut = api(f"projects/{pid}/repository/commits", ref_name=e.get("ref") or None, per_page=30) or []
    return {
        "commits": [
            {
                "sha": c["id"][:8],
                "titre": c.get("title") or "",
                "auteur": c.get("author_name"),
                "date": c.get("committed_date") or c.get("created_at"),
                "url": c.get("web_url"),
            }
            for c in brut
        ]
    }


if __name__ == "__main__":
    sortie(main(entree()))
