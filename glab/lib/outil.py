"""Appel de l’outil glab du poste, partagé par les fonctions du module.

L’outil garde sa propre connexion (glab auth login) : aucun secret ici.
"""
import json
import os
import shutil
import subprocess
import sys
from urllib.parse import quote

DOSSIERS = ["/opt/homebrew/bin", "/usr/local/bin", os.path.expanduser("~/.local/bin"), "/usr/bin"]


def programme(nom: str) -> str:
    trouve = shutil.which(nom)
    if trouve:
        return trouve
    for dossier in DOSSIERS:
        chemin = os.path.join(dossier, nom)
        if os.access(chemin, os.X_OK):
            return chemin
    raise SystemExit(f"L’outil « {nom} » est introuvable sur ce poste. Installez-le : brew install {nom}.")


def lancer(args: list[str], json_attendu: bool = True, delai: int = 60):
    """Lance glab ; rend le JSON lu, ou le texte brut."""
    env = dict(os.environ)
    env.setdefault("HOME", os.path.expanduser("~"))
    env["NO_COLOR"] = "1"
    env["GLAB_NO_PROMPT"] = "1"
    resultat = subprocess.run([programme("glab"), *args], capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=delai, env=env)
    if resultat.returncode != 0:
        message = (resultat.stderr or resultat.stdout or "").strip().splitlines()
        detail = message[-1] if message else f"code {resultat.returncode}"
        if "401" in detail or "Unauthorized" in detail:
            detail = "GitLab refuse la connexion : reliez votre compte avec « glab auth login »."
        raise SystemExit(f"GitLab : {detail}")
    if not json_attendu:
        return resultat.stdout
    texte = resultat.stdout.strip()
    return json.loads(texte) if texte else None


def api(chemin: str, **params):
    """GET sur l’API GitLab par glab api ; les paramètres vont dans la requête."""
    args = ["api", chemin, "-X", "GET"]
    for cle, valeur in params.items():
        if valeur is None:
            continue
        args += ["-f", f"{cle}={valeur}"]
    return lancer(args)


def projet_id(chemin: str) -> str:
    if not chemin:
        raise SystemExit("Indiquez le projet GitLab (groupe/projet).")
    return quote(chemin, safe="")


def segment(valeur) -> str:
    return quote(str(valeur), safe="")


STATUTS = {
    "success": "succes",
    "failed": "echec",
    "running": "en-cours",
    "pending": "en-attente",
    "created": "en-attente",
    "waiting_for_resource": "en-attente",
    "waiting_for_callback": "en-attente",
    "preparing": "en-attente",
    "scheduled": "en-attente",
    "canceled": "annule",
    "canceling": "annule",
    "skipped": "ignore",
    "manual": "manuel",
}


def statut(valeur) -> str:
    return STATUTS.get(str(valeur or "").lower(), "inconnu")


def nom_personne(personne) -> str | None:
    if not personne:
        return None
    return personne.get("name") or personne.get("username")


def commentaires(notes) -> list[dict]:
    return [
        {"auteur": nom_personne(n.get("author")) or "", "date": n.get("created_at"), "texte": n.get("body") or ""}
        for n in (notes or [])
        if not n.get("system")
    ]


def _exemple(donnees: dict) -> None:
    """Mode « données d’exemple » d’Alfred : rend l’exemple déclaré le plus proche, sans joindre le service."""
    if os.environ.get("ALFRED_EXAMPLES") != "1":
        return
    ici = os.path.dirname(os.path.abspath(sys.argv[0]))
    ident = os.path.splitext(os.path.basename(sys.argv[0]))[0]
    try:
        with open(os.path.join(ici, "..", "module.json"), encoding="utf-8") as f:
            manifeste = json.load(f)
    except OSError:
        return
    fonction = next((x for x in manifeste.get("functions", []) if x.get("id") == ident), None)
    exemples = (fonction or {}).get("examples") or []
    if not exemples:
        return
    def score(e: dict) -> int:
        entree_ex = e.get("input") or {}
        if entree_ex == donnees:
            return 10_000
        return sum(1 for k, v in donnees.items() if entree_ex.get(k) == v)
    meilleur = max(exemples, key=score)
    sys.stdout.write(json.dumps(meilleur.get("output"), ensure_ascii=False))
    sys.exit(0)


def entree() -> dict:
    texte = sys.stdin.read()
    donnees = json.loads(texte) if texte.strip() else {}
    _exemple(donnees)
    return donnees


def sortie(valeur) -> None:
    sys.stdout.write(json.dumps(valeur, ensure_ascii=False))
