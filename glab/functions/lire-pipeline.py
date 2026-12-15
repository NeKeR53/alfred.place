"""Un pipeline GitLab et ses jobs, par étape."""
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "lib"))
from outil import api, entree, projet_id, sortie, statut  # noqa: E402


def main(e: dict) -> dict:
    pid = projet_id(e.get("projet", ""))
    ident = int(e.get("id"))
    p = api(f"projects/{pid}/pipelines/{ident}") or {}
    jobs = api(f"projects/{pid}/pipelines/{ident}/jobs", per_page=100, include_retried="false") or []
    jobs.sort(key=lambda j: j.get("id", 0))
    return {
        "id": p.get("id", ident),
        "statut": statut(p.get("status")),
        "ref": p.get("ref"),
        "sha": (p.get("sha") or "")[:8],
        "creeLe": p.get("created_at"),
        "duree": p.get("duration"),
        "url": p.get("web_url"),
        "jobs": [
            {
                "id": j["id"],
                "nom": j.get("name") or "",
                "etape": j.get("stage") or "",
                "statut": statut(j.get("status")),
                "duree": j.get("duration"),
                "url": j.get("web_url"),
            }
            for j in jobs
        ],
    }


if __name__ == "__main__":
    sortie(main(entree()))
