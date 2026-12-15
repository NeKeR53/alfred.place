"""Contenu d’un dossier d’un projet GitLab, sur une branche : dossiers d’abord, puis fichiers."""
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "lib"))
from outil import api, entree, projet_id, sortie  # noqa: E402


def main(e: dict) -> dict:
    pid = projet_id(e.get("projet", ""))
    ref = e.get("ref") or None
    chemin = (e.get("chemin") or "").strip("/")
    brut = api(f"projects/{pid}/repository/tree", ref=ref, path=chemin or None, per_page=100) or []
    elements = [
        {"nom": f["name"], "chemin": f["path"], "type": "dossier" if f.get("type") == "tree" else "fichier"}
        for f in brut
        if f.get("type") in ("tree", "blob")
    ]
    elements.sort(key=lambda f: (f["type"] != "dossier", f["nom"].lower()))
    return {"ref": ref, "chemin": chemin, "fichiers": elements}


if __name__ == "__main__":
    sortie(main(entree()))
