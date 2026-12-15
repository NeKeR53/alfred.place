"""Dépôts Bitbucket d’un projet (ou de tous les projets si projet est vide)."""
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "lib"))
from outil import api, base, entree, sortie  # noqa: E402


def url_depot(d: dict) -> str:
    liens = (d.get("links") or {}).get("self") or []
    if liens:
        return liens[0].get("href") or ""
    return f"{base('bitbucket')}/projects/{d['project']['key']}/repos/{d['slug']}/browse"


def main(e: dict) -> dict:
    projet = (e.get("projet") or "").strip()
    chemin = f"/rest/api/1.0/projects/{projet}/repos" if projet else "/rest/api/1.0/repos"
    brut = api("bitbucket", chemin, limit=200) or {}
    depots = []
    for d in brut.get("values", []):
        cle_projet = (d.get("project") or {}).get("key") or projet
        branche = None
        try:
            defaut = api("bitbucket", f"/rest/api/1.0/projects/{cle_projet}/repos/{d['slug']}/default-branch") or {}
            branche = defaut.get("displayId")
        except SystemExit:
            branche = None
        depots.append({
            "cle": f"{cle_projet}/{d['slug']}",
            "projet": cle_projet,
            "nom": d.get("name") or d["slug"],
            "url": url_depot(d),
            "brancheDefaut": branche,
        })
    return {"depots": depots}


if __name__ == "__main__":
    sortie(main(entree()))
