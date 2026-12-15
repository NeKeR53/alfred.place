"""Contenu d’un dossier d’un dépôt Bitbucket : dossiers d’abord, puis fichiers."""
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "lib"))
from outil import api, entree, exiger, sortie  # noqa: E402


def main(e: dict) -> dict:
    projet, depot = exiger(e, "projet", "depot")
    ref = e.get("ref") or None
    chemin = (e.get("chemin") or "").strip("/")
    adresse = f"/rest/api/1.0/projects/{projet}/repos/{depot}/browse"
    if chemin:
        adresse += "/" + "/".join(morceau.replace("%", "%25").replace(" ", "%20").replace("#", "%23").replace("?", "%3F") for morceau in chemin.split("/"))
    brut = api("bitbucket", adresse, at=ref, limit=500) or {}
    valeurs = ((brut.get("children") or {}).get("values")) or []
    elements = []
    for v in valeurs:
        nom = (v.get("path") or {}).get("toString") or (v.get("path") or {}).get("name") or ""
        genre = "dossier" if v.get("type") == "DIRECTORY" else "fichier"
        elements.append({
            "nom": nom,
            "chemin": f"{chemin}/{nom}" if chemin else nom,
            "type": genre,
            "taille": v.get("size"),
        })
    elements.sort(key=lambda x: (x["type"] != "dossier", x["nom"].lower()))
    return {"ref": ref, "chemin": chemin, "elements": elements}


if __name__ == "__main__":
    sortie(main(entree()))
