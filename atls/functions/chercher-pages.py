"""Pages Confluence d’une recherche CQL, 50 au plus."""
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "lib"))
from outil import api, base, entree, exiger, nom_personne, sortie, texte_brut  # noqa: E402


def main(e: dict) -> dict:
    (cql,) = exiger(e, "cql")
    brut = api("confluence", "/rest/api/content/search", cql=cql, limit=50, expand="space,version,history") or {}
    racine = base("confluence")
    pages = []
    for p in brut.get("results", []):
        version = p.get("version") or {}
        lien = (p.get("_links") or {}).get("webui") or f"/pages/viewpage.action?pageId={p['id']}"
        pages.append({
            "id": str(p["id"]),
            "titre": p.get("title") or "",
            "espace": (p.get("space") or {}).get("key") or "",
            "majLe": version.get("when"),
            "auteur": nom_personne(version.get("by")) or nom_personne((p.get("history") or {}).get("createdBy")),
            "url": racine + lien,
            "extrait": texte_brut(p.get("excerpt"))[:240],
        })
    return {"pages": pages}


if __name__ == "__main__":
    sortie(main(entree()))
