"""Les 20 derniers pipelines d’un projet GitLab."""
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "lib"))
from outil import api, entree, projet_id, sortie, statut  # noqa: E402


def main(e: dict) -> dict:
    pid = projet_id(e.get("projet", ""))
    brut = api(f"projects/{pid}/pipelines", per_page=20) or []
    pipelines = []
    for p in brut:
        pipelines.append(
            {
                "id": p["id"],
                "statut": statut(p.get("status")),
                "ref": p.get("ref"),
                "sha": (p.get("sha") or "")[:8],
                "source": p.get("source"),
                "creeLe": p.get("created_at"),
                "duree": p.get("duration"),
                "url": p.get("web_url"),
            }
        )
    return {"pipelines": pipelines}


if __name__ == "__main__":
    sortie(main(entree()))
