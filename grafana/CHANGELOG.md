## 0.2.0 — 2026-11-27

- Chaque lecture alimente un état partagé, que les pages suivent au lieu d’appeler la lecture : « comptes », « equipes », « membres-equipe », « utilisateurs », « equipes-utilisateur », « dossiers », « droits-dossier ». Âge maximal : dossiers 30 min ; équipes, comptes Grafana et comptes reliés 15 min ; membres et droits 10 min.
- Chaque écriture dit ce qu’elle change (`touches`) : créer une équipe relit « equipes » ; ajouter ou retirer un membre relit « membres-equipe », « equipes-utilisateur » et « equipes » ; changer un droit relit « droits-dossier ».

## 0.1.0 — 2026-11-27

- Première publication.

