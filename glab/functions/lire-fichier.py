"""Contenu d’un fichier d’un projet GitLab, sur une branche (texte, 500 Ko au plus)."""
import base64
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "lib"))
from outil import api, entree, projet_id, segment, sortie  # noqa: E402

LIMITE = 500_000


def main(e: dict) -> dict:
    pid = projet_id(e.get("projet", ""))
    chemin = (e.get("chemin") or "").strip("/")
    if not chemin:
        raise SystemExit("Indiquez le chemin du fichier.")
    ref = e.get("ref") or None
    if not ref:
        ref = (api(f"projects/{pid}") or {}).get("default_branch") or "main"
    f = api(f"projects/{pid}/repository/files/{segment(chemin)}", ref=ref) or {}
    octets = base64.b64decode(f.get("content") or "")
    binaire = b"\x00" in octets[:8000]
    contenu = None
    if not binaire:
        contenu = octets[:LIMITE].decode("utf-8", errors="replace")
    return {"chemin": chemin, "ref": ref, "contenu": contenu, "taille": int(f.get("size") or len(octets)), "binaire": binaire}


if __name__ == "__main__":
    sortie(main(entree()))
