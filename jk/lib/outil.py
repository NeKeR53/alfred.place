"""Appel de l’outil jk du poste, partagé par les fonctions du module Jenkins.

L’outil garde sa propre connexion (jk auth login) : aucun secret ici.
"""
import json
import os
import re
import shutil
import subprocess
import sys
from datetime import datetime, timezone

DOSSIERS = ["/opt/homebrew/bin", "/usr/local/bin", os.path.expanduser("~/.local/bin"), os.path.expanduser("~/go/bin"), "/usr/bin"]
ANSI = re.compile(r"\x1b\[[0-9;?]*[ -/]*[@-~]")
LIMITE_JOURNAL = 200_000


def programme(nom: str) -> str:
    trouve = shutil.which(nom)
    if trouve:
        return trouve
    for dossier in DOSSIERS:
        chemin = os.path.join(dossier, nom)
        if os.access(chemin, os.X_OK):
            return chemin
    raise SystemExit(f"L’outil « {nom} » est introuvable sur ce poste. Installez-le : brew install avivsinai/tap/jk.")


def lancer(args: list[str], json_attendu: bool = True, delai: int = 60):
    """Lance jk ; rend le JSON lu, ou le texte brut."""
    env = dict(os.environ)
    env.setdefault("HOME", os.path.expanduser("~"))
    env["NO_COLOR"] = "1"
    commande = [programme("jk"), *args]
    if json_attendu:
        commande.append("--json")
    resultat = subprocess.run(commande, capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=delai, env=env)
    if resultat.returncode != 0:
        lignes = (resultat.stderr or resultat.stdout or "").strip().splitlines()
        detail = lignes[-1] if lignes else f"code {resultat.returncode}"
        if "context" in detail.lower() and ("no " in detail.lower() or "not" in detail.lower()):
            detail = "aucun serveur Jenkins relié : lancez « jk auth login <adresse> »."
        elif "401" in detail or "403" in detail or "nauthorized" in detail:
            detail = "Jenkins refuse la connexion : reliez votre compte avec « jk auth login »."
        raise SystemExit(f"Jenkins : {detail}")
    if not json_attendu:
        return resultat.stdout
    texte = resultat.stdout.strip()
    return json.loads(texte) if texte else None


def liste(valeur, *cles):
    """Rend la liste contenue dans la réponse, quelle que soit son enveloppe."""
    if isinstance(valeur, list):
        return valeur
    if isinstance(valeur, dict):
        for cle in (*cles, "items", "data", "results", "jobs", "runs", "builds"):
            if isinstance(valeur.get(cle), list):
                return valeur[cle]
    return []


def premier(objet: dict, *cles, defaut=None):
    for cle in cles:
        if isinstance(objet, dict) and objet.get(cle) not in (None, ""):
            return objet[cle]
    return defaut


RESULTATS = {
    "success": "succes",
    "failure": "echec",
    "failed": "echec",
    "unstable": "echec",
    "aborted": "annule",
    "not_built": "ignore",
    "skipped": "ignore",
    "in_progress": "en-cours",
    "running": "en-cours",
    "building": "en-cours",
    "queued": "en-attente",
    "pending": "en-attente",
    "paused_pending_input": "manuel",
}
COULEURS = {"blue": "succes", "green": "succes", "red": "echec", "yellow": "echec", "aborted": "annule", "disabled": "ignore", "notbuilt": "inconnu", "grey": "inconnu"}


def statut(objet: dict) -> str:
    if premier(objet, "building", "inProgress") is True:
        return "en-cours"
    brut = premier(objet, "result", "status", "state")
    if brut:
        return RESULTATS.get(str(brut).lower(), "inconnu")
    couleur = str(premier(objet, "color", defaut="")).lower()
    if couleur.endswith("_anime"):
        return "en-cours"
    return COULEURS.get(couleur, "inconnu")


def date_iso(valeur):
    if valeur in (None, ""):
        return None
    if isinstance(valeur, (int, float)):
        secondes = valeur / 1000 if valeur > 10**11 else valeur
        return datetime.fromtimestamp(secondes, tz=timezone.utc).isoformat().replace("+00:00", "Z")
    return str(valeur)


def duree_secondes(valeur):
    """Durée en secondes ; Jenkins la donne en millisecondes."""
    if valeur in (None, ""):
        return None
    try:
        nombre = float(valeur)
    except (TypeError, ValueError):
        return None
    return round(nombre / 1000) if nombre > 1000 else round(nombre)


def nettoyer_journal(texte: str) -> tuple[str, bool]:
    texte = ANSI.sub("", texte or "")
    if len(texte) > LIMITE_JOURNAL:
        return texte[-LIMITE_JOURNAL:], True
    return texte, False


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
