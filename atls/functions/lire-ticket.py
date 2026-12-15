"""Un ticket Jira en entier : description en Markdown et commentaires."""
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "lib"))
from outil import api, base, categorie, entree, exiger, nom_personne, sortie, wiki_md  # noqa: E402

CHAMPS = "summary,status,issuetype,priority,assignee,reporter,created,updated,description,comment"


def main(e: dict) -> dict:
    (cle,) = exiger(e, "cle")
    t = api("jira", f"/rest/api/2/issue/{cle}", fields=CHAMPS) or {}
    f = t.get("fields") or {}
    commentaires = [
        {"auteur": nom_personne(c.get("author")) or "", "date": c.get("created"), "texte": wiki_md(c.get("body"))}
        for c in ((f.get("comment") or {}).get("comments") or [])
    ]
    return {
        "cle": t.get("key", cle),
        "titre": f.get("summary") or "",
        "statut": (f.get("status") or {}).get("name") or "",
        "categorie": categorie(f.get("status")),
        "type": (f.get("issuetype") or {}).get("name") or "",
        "priorite": (f.get("priority") or {}).get("name"),
        "assigne": nom_personne(f.get("assignee")),
        "rapporteur": nom_personne(f.get("reporter")),
        "creeLe": f.get("created"),
        "majLe": f.get("updated"),
        "url": f"{base('jira')}/browse/{t.get('key', cle)}",
        "description": wiki_md(f.get("description")),
        "commentaires": commentaires,
    }


if __name__ == "__main__":
    sortie(main(entree()))
