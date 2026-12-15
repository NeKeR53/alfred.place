"""Détail d’une exécution Jenkins : statut, durée, cause, paramètres et étapes du pipeline."""
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "lib"))
from outil import date_iso, duree_secondes, entree, lancer, liste, premier, sortie, statut  # noqa: E402


def parametres(run: dict) -> list:
    brut = premier(run, "parameters", "params", defaut=None)
    if isinstance(brut, dict):
        return [{"nom": str(k), "valeur": "" if v is None else str(v)} for k, v in brut.items()]
    resultat = []
    for action in brut if isinstance(brut, list) else []:
        if isinstance(action, dict) and "name" in action:
            resultat.append({"nom": str(action["name"]), "valeur": "" if action.get("value") is None else str(action.get("value"))})
    for action in run.get("actions") or []:
        for p in (action or {}).get("parameters") or []:
            resultat.append({"nom": str(p.get("name")), "valeur": "" if p.get("value") is None else str(p.get("value"))})
    return resultat


def etapes(job: str, numero) -> list:
    try:
        brut = lancer(["run", "steps", job, str(numero)])
    except SystemExit:
        return []  # extension Pipeline Graph View absente : pas d’étapes
    resultat = []
    for etape in liste(brut, "stages", "nodes", "steps"):
        if str(premier(etape, "type", defaut="STAGE")).upper() not in ("STAGE", "PARALLEL", ""):
            continue
        resultat.append(
            {
                "nom": premier(etape, "name", "displayName", "label", defaut="Étape"),
                "statut": statut(etape),
                "duree": duree_secondes(premier(etape, "durationMillis", "duration", "totalDurationMillis", defaut=None)),
            }
        )
    return resultat


def main(e: dict) -> dict:
    job = (e.get("job") or "").strip()
    numero = e.get("numero")
    if not job or numero in (None, ""):
        raise SystemExit("Indiquez le job Jenkins et le numéro de l’exécution.")
    run = lancer(["run", "view", job, str(numero)]) or {}
    if isinstance(run, dict) and isinstance(run.get("run"), dict):
        run = run["run"]
    causes = premier(run, "causes", "cause", defaut=None)
    if isinstance(causes, list) and causes:
        causes = causes[0]
    if isinstance(causes, dict):
        causes = premier(causes, "shortDescription", "description", defaut=None)
    return {
        "job": job,
        "numero": int(numero),
        "statut": statut(run),
        "debut": date_iso(premier(run, "timestamp", "startTime", "started", defaut=None)),
        "duree": duree_secondes(premier(run, "duration", "durationMillis", defaut=None)),
        "url": premier(run, "url", defaut=""),
        "cause": causes,
        "parametres": parametres(run),
        "etapes": etapes(job, numero),
    }


if __name__ == "__main__":
    sortie(main(entree()))
