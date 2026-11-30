## 0.3.0 — 2026-11-27

- Chaque lecture alimente un état partagé : « comptes », « environnements », « piles », « pile », « journal » (en plus de « conteneurs »). Âge maximal : environnements 1 h, comptes 15 min, pile 5 min, piles et conteneurs 1 min, journal 10 s.
- Chaque écriture dit ce qu’elle change (`touches`) : démarrer ou arrêter une pile relit « piles », « pile » et « conteneurs » ; redémarrer un conteneur relit « conteneurs » ; la console ne relit rien.
- « suivre-journal » devient une action (`effect: write`, sans relecture) : elle ouvre un canal en direct, comme « ouvrir-console » ; ce n’est pas une donnée à garder.

## 0.2.0 — 2026-11-27

- Nouvel état partagé « conteneurs » (par compte, filtre de pile facultatif), relu chaque minute tant qu’une page le suit. « lister-conteneurs » l’alimente.

## 0.1.0 — 2026-11-27

- Première publication.

