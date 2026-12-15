"""Espaces Confluence globaux, par ordre alphabétique."""
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "lib"))
from outil import api, base, entree, sortie  # noqa: E402


def main(_e: dict) -> dict:
    brut = api("confluence", "/rest/api/space", limit=200, type="global") or {}
    racine = base("confluence")
    espaces = [
        {"cle": s["key"], "nom": s.get("name") or s["key"], "url": racine + ((s.get("_links") or {}).get("webui") or f"/display/{s['key']}")}
        for s in brut.get("results", [])
    ]
    espaces.sort(key=lambda s: s["nom"].lower())
    return {"espaces": espaces}


if __name__ == "__main__":
    sortie(main(entree()))
