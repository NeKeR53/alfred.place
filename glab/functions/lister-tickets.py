"""Tickets ouverts d’un projet GitLab, des plus récemment modifiés aux plus anciens."""
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "lib"))
from outil import api, entree, nom_personne, projet_id, sortie  # noqa: E402


def main(e: dict) -> dict:
    pid = projet_id(e.get("projet", ""))
    brut = api(f"projects/{pid}/issues", state="opened", order_by="updated_at", per_page=100) or []
    return {
        "tickets": [
            {
                "iid": t["iid"],
                "titre": t.get("title") or "",
                "etat": t.get("state"),
                "labels": list(t.get("labels") or []),
                "assigne": nom_personne((t.get("assignees") or [None])[0] or t.get("assignee")),
                "auteur": nom_personne(t.get("author")),
                "majLe": t.get("updated_at"),
                "url": t.get("web_url"),
            }
            for t in brut
        ]
    }


if __name__ == "__main__":
    sortie(main(entree()))
