"""Pont de lecture vers Jira, Confluence et Bitbucket, lancé avec le Python de l’outil atls.

Il reprend la connexion de l’outil (atls setup / atls auth) : aucun secret ici.
Lecture seule.

Usage :
  pont.py get <jira|confluence|bitbucket> <chemin> [params JSON]   → JSON de la réponse
  pont.py base <jira|confluence|bitbucket>                         → adresse du service
  pont.py wiki-md                                                  → Markdown du wiki Jira lu sur stdin
"""
import json
import os
import sys


def client(service: str):
    from atlassian_skills.core.auth import resolve_credential
    from atlassian_skills.core.config import get_profile, load_config
    from atlassian_skills.core.tls import build_ssl_context

    if service == "jira":
        from atlassian_skills.jira.client import JiraClient as Classe
    elif service == "confluence":
        from atlassian_skills.confluence.client import ConfluenceClient as Classe
    elif service == "bitbucket":
        from atlassian_skills.bitbucket.client import BitbucketClient as Classe
    else:
        raise SystemExit(f"Service inconnu : {service}")
    profil_nom = os.environ.get("ATLS_PROFILE", "default")
    profil = get_profile(load_config(), profil_nom)
    url = getattr(profil, f"{service}_url", None) or os.environ.get(f"ATLS_{profil_nom.upper()}_{service.upper()}_URL")
    if not url:
        noms = {"jira": "Jira", "confluence": "Confluence", "bitbucket": "Bitbucket"}
        raise SystemExit(f"{noms[service]} n’est pas configuré : lancez « atls setup » sur ce poste.")
    credential = resolve_credential(profil_nom, service, profil)
    return Classe(url.rstrip("/"), credential, timeout=30.0, verify=build_ssl_context(profil.ca_bundle))


def main() -> None:
    action = sys.argv[1]
    try:
        if action == "get":
            service, chemin = sys.argv[2], sys.argv[3]
            params = json.loads(sys.argv[4]) if len(sys.argv) > 4 else None
            reponse = client(service).get(chemin, params=params)
            sys.stdout.write(reponse.text)
        elif action == "base":
            sys.stdout.write(client(sys.argv[2]).base_url)
        elif action == "wiki-md":
            from atlassian_skills.core.format.markdown import jira_wiki_to_md_result

            sys.stdout.write(jira_wiki_to_md_result(sys.stdin.read()).markdown or "")
        else:
            raise SystemExit(f"Action inconnue : {action}")
    except SystemExit:
        raise
    except Exception as erreur:  # erreurs d’atls : message court
        raise SystemExit(str(erreur).strip().splitlines()[0] if str(erreur).strip() else type(erreur).__name__)


if __name__ == "__main__":
    main()
