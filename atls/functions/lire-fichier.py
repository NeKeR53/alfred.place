"""Contenu brut d’un fichier d’un dépôt Bitbucket (200 Ko au plus)."""
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "lib"))
from outil import entree, exiger, lancer, sortie  # noqa: E402

LIMITE = 200_000


def main(e: dict) -> dict:
    projet, depot, chemin = exiger(e, "projet", "depot", "chemin")
    ref = e.get("ref") or None
    args = ["bitbucket", "file", "get", projet, depot, chemin, "--format", "raw"]
    if ref:
        args += ["--ref", ref]
    texte = lancer(args, json_attendu=False) or ""
    binaire = "\x00" in texte[:4000]
    return {
        "chemin": chemin,
        "ref": ref,
        "contenu": "" if binaire else texte[:LIMITE],
        "taille": len(texte.encode("utf-8")),
        "binaire": binaire,
    }


if __name__ == "__main__":
    sortie(main(entree()))
