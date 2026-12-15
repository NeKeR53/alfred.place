"""Une merge request GitLab : description, branches, pipeline et commentaires."""
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "lib"))
from outil import api, commentaires, entree, nom_personne, projet_id, sortie, statut  # noqa: E402


def main(e: dict) -> dict:
    pid = projet_id(e.get("projet", ""))
    iid = int(e.get("iid"))
    m = api(f"projects/{pid}/merge_requests/{iid}") or {}
    notes = api(f"projects/{pid}/merge_requests/{iid}/notes", sort="asc", per_page=100) or []
    pipeline = m.get("head_pipeline") or m.get("pipeline")
    return {
        "iid": m.get("iid", iid),
        "titre": m.get("title") or "",
        "description": m.get("description") or "",
        "auteur": nom_personne(m.get("author")),
        "source": m.get("source_branch"),
        "cible": m.get("target_branch"),
        "etat": m.get("state"),
        "brouillon": bool(m.get("draft") or m.get("work_in_progress")),
        "creeLe": m.get("created_at"),
        "majLe": m.get("updated_at"),
        "url": m.get("web_url"),
        "pipeline": {"id": pipeline["id"], "statut": statut(pipeline.get("status"))} if pipeline else None,
        "commentaires": commentaires(notes),
    }


if __name__ == "__main__":
    sortie(main(entree()))
