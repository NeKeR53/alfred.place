"""Tickets Jira d’un filtre JQL, 100 au plus."""
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "lib"))
from outil import api, base, categorie, entree, exiger, nom_personne, sortie  # noqa: E402

CHAMPS = "summary,status,issuetype,priority,assignee,reporter,updated,project"


def main(e: dict) -> dict:
    (jql,) = exiger(e, "jql")
    brut = api("jira", "/rest/api/2/search", jql=jql, fields=CHAMPS, maxResults=100) or {}
    racine = base("jira")
    tickets = []
    for t in brut.get("issues", []):
        f = t.get("fields") or {}
        tickets.append({
            "cle": t["key"],
            "titre": f.get("summary") or "",
            "statut": (f.get("status") or {}).get("name") or "",
            "categorie": categorie(f.get("status")),
            "type": (f.get("issuetype") or {}).get("name") or "",
            "priorite": (f.get("priority") or {}).get("name"),
            "assigne": nom_personne(f.get("assignee")),
            "rapporteur": nom_personne(f.get("reporter")),
            "majLe": f.get("updated"),
            "url": f"{racine}/browse/{t['key']}",
            "projet": (f.get("project") or {}).get("key") or t["key"].split("-")[0],
        })
    return {"tickets": tickets}


if __name__ == "__main__":
    sortie(main(entree()))
