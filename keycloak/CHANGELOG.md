## 0.2.0 — 2026-11-27

- Chaque lecture alimente un état partagé, que les pages suivent au lieu d’appeler la lecture : « comptes », « groupes », « groupe-par-chemin », « groupes-par-chemins », « membres », « recherche-utilisateurs », « recherche-par-attribut », « utilisateur », « groupes-utilisateur », « clients », « roles », « roles-utilisateur », « secret-client ». Âge maximal : rôles 1 h, clients 30 min, groupes et comptes 15 min, personnes et appartenances 10 min, secret d’un client 1 min.
- « secret-client » n’est jamais gardé sur le disque (`persist: false`).
- Chaque écriture dit ce qu’elle change (`touches`) : groupes, appartenances, attributs, clients, secrets et rôles relisent seulement leurs états.

## 0.1.0 — 2026-11-27

- Première publication.

