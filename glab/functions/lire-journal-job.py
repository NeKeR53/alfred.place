"""Fin du journal d’un job GitLab (200 Ko au plus), sans codes couleur."""
import os
import re
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "lib"))
from outil import api, entree, lancer, projet_id, sortie, statut  # noqa: E402

LIMITE = 200_000
ANSI = re.compile(r"\x1b\[[0-9;?]*[A-Za-z]|\x1b\][^\x07]*\x07")
SECTION = re.compile(r"section_(start|end):\d+:[^\r\n]*?\r(\x1b\[0K)?")


def main(e: dict) -> dict:
    pid = projet_id(e.get("projet", ""))
    job = int(e.get("job"))
    infos = api(f"projects/{pid}/jobs/{job}") or {}
    brut = lancer(["api", f"projects/{pid}/jobs/{job}/trace"], json_attendu=False) or ""
    texte = ANSI.sub("", SECTION.sub("", brut)).replace("\r\n", "\n").replace("\r", "\n")
    tronque = len(texte) > LIMITE
    if tronque:
        texte = texte[-LIMITE:]
    return {"job": job, "nom": infos.get("name") or "", "statut": statut(infos.get("status")), "texte": texte, "tronque": tronque}


if __name__ == "__main__":
    sortie(main(entree()))
