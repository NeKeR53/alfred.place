"""Appel de l’outil atls du poste (Jira, Confluence, Bitbucket), partagé par les fonctions du module.

L’outil garde sa propre connexion (atls setup) : aucun secret ici.
Les lectures que la ligne de commande n’offre pas passent par lib/pont.py,
lancé avec le Python de l’outil et sa connexion.
"""
import json
import os
import re
import shutil
import subprocess
import sys

DOSSIERS = [os.path.expanduser("~/.local/bin"), "/opt/homebrew/bin", "/usr/local/bin", "/usr/bin"]
ICI = os.path.dirname(os.path.abspath(__file__))


def programme(nom: str = "atls") -> str:
    trouve = shutil.which(nom)
    if trouve:
        return trouve
    for dossier in DOSSIERS:
        chemin = os.path.join(dossier, nom)
        if os.access(chemin, os.X_OK):
            return chemin
    raise SystemExit("L’outil « atls » est introuvable sur ce poste. Installez-le : uv tool install atls.")


def python_atls() -> str:
    """Interpréteur de l’outil atls, lu dans la première ligne de son lanceur."""
    lanceur = os.path.realpath(programme())
    with open(lanceur, "rb") as f:
        tete = f.readline().decode("utf-8", "replace").strip()
    if tete.startswith("#!") and "python" in tete:
        return tete[2:].strip().split()[0]
    raise SystemExit("Le Python de l’outil atls est introuvable.")


def _env() -> dict:
    env = dict(os.environ)
    env.setdefault("HOME", os.path.expanduser("~"))
    env["NO_COLOR"] = "1"
    env["COLUMNS"] = "200"
    return env


def _erreur(resultat) -> SystemExit:
    lignes = (resultat.stderr or resultat.stdout or "").strip().splitlines()
    detail = lignes[-1] if lignes else f"code {resultat.returncode}"
    try:
        charge = json.loads(resultat.stdout or "{}")
        if isinstance(charge, dict) and charge.get("error"):
            erreur = charge["error"]
            detail = erreur.get("message") if isinstance(erreur, dict) else str(erreur)
    except ValueError:
        pass
    if resultat.returncode == 6 or "401" in detail:
        detail = "connexion refusée : reliez votre compte avec « atls setup »."
    if "not configured" in detail.lower() or "No Jira URL" in detail or "No Confluence URL" in detail or "No Bitbucket URL" in detail:
        detail = "service non configuré : lancez « atls setup » sur ce poste."
    return SystemExit(f"Atlassian : {detail}")


def lancer(args: list[str], json_attendu: bool = True, delai: int = 60):
    """Lance atls ; rend le JSON lu, ou le texte brut."""
    resultat = subprocess.run([programme(), *args], capture_output=True, text=True, encoding="utf-8",
                              errors="replace", timeout=delai, env=_env())
    if resultat.returncode != 0:
        raise _erreur(resultat)
    if not json_attendu:
        return resultat.stdout
    texte = resultat.stdout.strip()
    return json.loads(texte) if texte else None


def _pont(args: list[str], stdin: str | None = None, delai: int = 60) -> str:
    resultat = subprocess.run([python_atls(), os.path.join(ICI, "pont.py"), *args], input=stdin, capture_output=True,
                              text=True, encoding="utf-8", errors="replace", timeout=delai, env=_env())
    if resultat.returncode != 0:
        raise _erreur(resultat)
    return resultat.stdout


def api(service: str, chemin: str, **params):
    """GET en lecture seule sur l’API REST du service, avec la connexion d’atls."""
    propres = {k: v for k, v in params.items() if v is not None}
    texte = _pont(["get", service, chemin, json.dumps(propres)])
    return json.loads(texte) if texte.strip() else None


_BASES: dict[str, str] = {}


def base(service: str) -> str:
    if service not in _BASES:
        _BASES[service] = _pont(["base", service]).strip().rstrip("/")
    return _BASES[service]


def wiki_md(texte: str | None) -> str:
    if not texte:
        return ""
    return _pont(["wiki-md"], stdin=texte)


CATEGORIES = {"new": "a-faire", "indeterminate": "en-cours", "done": "termine"}


def categorie(statut: dict | None) -> str:
    cle = ((statut or {}).get("statusCategory") or {}).get("key") or "new"
    return CATEGORIES.get(cle, "a-faire")


def nom_personne(personne) -> str | None:
    if not personne:
        return None
    return personne.get("displayName") or personne.get("name") or personne.get("slug")


def date_ms(valeur) -> str | None:
    """Horodatage Bitbucket (ms) → ISO 8601."""
    if valeur is None:
        return None
    from datetime import datetime, timezone

    return datetime.fromtimestamp(int(valeur) / 1000, tz=timezone.utc).isoformat().replace("+00:00", "Z")


def texte_brut(html: str | None) -> str:
    return re.sub(r"\s+", " ", re.sub(r"<[^>]+>|@@@(end)?hl@@@", "", html or "")).strip()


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


def exiger(entree_: dict, *noms: str) -> list:
    valeurs = []
    for nom in noms:
        valeur = entree_.get(nom)
        if valeur in (None, ""):
            raise SystemExit(f"Paramètre manquant : {nom}.")
        valeurs.append(valeur)
    return valeurs
