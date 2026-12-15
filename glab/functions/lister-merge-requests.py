"""Merge requests ouvertes d’un projet GitLab, des plus récentes aux plus anciennes."""
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "lib"))
from outil import api, entree, nom_personne, projet_id, sortie  # noqa: E402


def main(e: dict) -> dict:
    pid = projet_id(e.get("projet", ""))
    brut = api(f"projects/{pid}/merge_requests", state="opened", order_by="updated_at", per_page=100) or []
    return {
        "mergeRequests": [
            {
                "iid": m["iid"],
                "titre": m.get("title") or "",
                "auteur": nom_personne(m.get("author")),
                "source": m.get("source_branch"),
                "cible": m.get("target_branch"),
                "etat": m.get("state"),
                "brouillon": bool(m.get("draft") or m.get("work_in_progress")),
                "majLe": m.get("updated_at"),
                "url": m.get("web_url"),
            }
            for m in brut
        ]
    }


if __name__ == "__main__":
    sortie(main(entree()))
