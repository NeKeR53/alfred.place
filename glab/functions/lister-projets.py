"""Projets GitLab dont vous êtes membre, du plus récemment actif au moins actif."""
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "lib"))
from outil import api, entree, sortie  # noqa: E402


def main(_entree: dict) -> dict:
    brut = api("projects", membership="true", order_by="last_activity_at", per_page=100, archived="false") or []
    projets = [
        {
            "chemin": p["path_with_namespace"],
            "nom": p.get("name") or p["path"],
            "description": p.get("description") or None,
            "brancheDefaut": p.get("default_branch"),
            "majLe": p.get("last_activity_at"),
            "ticketsOuverts": int(p.get("open_issues_count") or 0),
            "etoiles": int(p.get("star_count") or 0),
            "visibilite": p.get("visibility") or "private",
            "url": p["web_url"],
        }
        for p in brut
    ]
    return {"projets": projets}


if __name__ == "__main__":
    sortie(main(entree()))
