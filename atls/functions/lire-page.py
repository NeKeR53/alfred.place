"""Une page Confluence en entier, son contenu en Markdown lisible."""
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "lib"))
from outil import api, base, entree, exiger, lancer, nom_personne, sortie  # noqa: E402


def main(e: dict) -> dict:
    (ident,) = exiger(e, "id")
    p = api("confluence", f"/rest/api/content/{ident}", expand="space,version") or {}
    contenu = lancer(["confluence", "page", "get", str(ident), "--body-repr=md"], json_attendu=False)
    version = p.get("version") or {}
    lien = (p.get("_links") or {}).get("webui") or f"/pages/viewpage.action?pageId={ident}"
    return {
        "id": str(p.get("id", ident)),
        "titre": p.get("title") or "",
        "espace": (p.get("space") or {}).get("key") or "",
        "version": int(version.get("number") or 1),
        "auteur": nom_personne(version.get("by")),
        "majLe": version.get("when"),
        "url": base("confluence") + lien,
        "contenu": contenu or "",
    }


if __name__ == "__main__":
    sortie(main(entree()))
