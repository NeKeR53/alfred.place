"""Un ticket GitLab : description, labels, personnes et commentaires."""
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "lib"))
from outil import api, commentaires, entree, nom_personne, projet_id, sortie  # noqa: E402


def main(e: dict) -> dict:
    pid = projet_id(e.get("projet", ""))
    iid = int(e.get("iid"))
    t = api(f"projects/{pid}/issues/{iid}") or {}
    notes = api(f"projects/{pid}/issues/{iid}/notes", sort="asc", per_page=100) or []
    return {
        "iid": t.get("iid", iid),
        "titre": t.get("title") or "",
        "etat": t.get("state"),
        "labels": list(t.get("labels") or []),
        "assigne": nom_personne((t.get("assignees") or [None])[0] or t.get("assignee")),
        "auteur": nom_personne(t.get("author")),
        "creeLe": t.get("created_at"),
        "majLe": t.get("updated_at"),
        "url": t.get("web_url"),
        "description": t.get("description") or "",
        "commentaires": commentaires(notes),
    }


if __name__ == "__main__":
    sortie(main(entree()))
