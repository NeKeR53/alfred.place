"""Résumé d’un projet GitLab : merge requests et tickets ouverts, pipelines en cours, dernier pipeline."""
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "lib"))
from outil import api, entree, projet_id, sortie, statut  # noqa: E402


def main(e: dict) -> dict:
    pid = projet_id(e.get("projet", ""))
    projet = api(f"projects/{pid}", statistics="false") or {}
    mrs = api(f"projects/{pid}/merge_requests", state="opened", per_page=100) or []
    en_cours = api(f"projects/{pid}/pipelines", status="running", per_page=100) or []
    derniers = api(f"projects/{pid}/pipelines", per_page=1) or []
    dernier = None
    if derniers:
        p = derniers[0]
        dernier = {"id": p["id"], "statut": statut(p.get("status")), "ref": p.get("ref"), "majLe": p.get("updated_at"), "url": p.get("web_url")}
    return {
        "projet": e.get("projet"),
        "url": projet.get("web_url", ""),
        "mrOuvertes": len(mrs),
        "ticketsOuverts": int(projet.get("open_issues_count") or 0),
        "pipelinesEnCours": len(en_cours),
        "dernierPipeline": dernier,
    }


if __name__ == "__main__":
    sortie(main(entree()))
