## 0.2.0 — 2026-11-27

- Chaque lecture alimente un état partagé, que les pages suivent au lieu d’appeler la lecture : « comptes », « dossier », « secret ». Âge maximal : comptes 15 min, dossier 5 min, secret 1 min.
- « secret » n’est jamais gardé sur le disque (`persist: false`) ; ses valeurs restent des références scellées.
- Chaque écriture (clé, secret, copie) relit seulement « secret » et « dossier » (`touches`).

## 0.1.0 — 2026-11-27

- Première publication.

