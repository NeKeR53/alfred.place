## 0.4.0 — 2026-11-27

- Nouveaux états partagés d’Atom : « acces » (vue d’ensemble des accès, calculée par « lire-acces ») et « presence-secrets » (présence des variables, calculée par « lire-presence-secrets »). Âge maximal 10 min. Accès et Secrets s’y abonnent : la dernière valeur s’affiche tout de suite, même après un redémarrage, et chaque relecture arrive dans toutes les pages ouvertes.
- Ces deux fonctions lisent Keycloak, Grafana et OpenBao par leurs lectures, qui alimentent les états de ces modules. « Actualiser », F5 et chaque changement appliqué depuis Atom relisent l’état.
- `lib/lire.ts` : le code partagé lit les connecteurs par un lecteur ; une fonction appelle la lecture du fournisseur, une page (`<LecteursEtats />`) s’abonne à l’état.
- Secrets : l’inventaire montre sa relecture (`isLoading` suit `refreshing`).

## 0.3.0 — 2026-11-27

- Les pages ne lisent plus les services par leurs fonctions : Accès, Secrets, Projet et les Réglages lisent les états partagés de Keycloak, Grafana, OpenBao, Portainer, Atlassian (« assignables ») et Outlook (« disponibilites »). Un lecteur (`lib/lecteur.tsx`, `etats.lire` de `lib/source.ts`) s’abonne à l’état le temps d’avoir sa valeur : une même lecture n’est faite qu’une fois pour toutes les pages ; avant un calcul d’écritures, il attend une valeur relue (`frais`). La démonstration garde ses réponses fictives.
- Secrets : « Vue d’ensemble » et « Inventaire » deviennent deux onglets fixes, plus des onglets dans le contenu. « Ouvrir dans l’inventaire » ouvre l’inventaire du composant dans son onglet.
- Projet : Kanban, Planning et Équipes deviennent trois onglets fixes, chacun avec le panneau de la fiche (ticket ou personne). La fiche est partagée (`lib/fiche-projet.tsx`).
- Plus d’écran de chargement entier : Accès, Secrets, Inventaire, Projet, Usine et les Réglages affichent leur barre et leurs actions tout de suite ; seul le bloc qui attend montre son attente.
- Les panneaux n’affichent plus de texte « Choisissez… » : ils n’existent qu’avec un élément choisi.
- Chaque page dit de quelle recette de socle-ui elle part.
- Dépendances : Keycloak, Grafana et OpenBao 0.2.0, Portainer 0.3.0, Outlook 1.2.0 (états de lecture).

## 0.2.0 — 2026-11-27

- Le tableau Projet lit les tickets par l’état partagé « atlassian/tickets-projet » : la dernière valeur s’affiche tout de suite, chaque changement arrive seul ; F5 et chaque écriture relisent Jira.
- La fiche d’un ticket s’abonne à l’entité « atlassian/ticket », la même que dans Jira.
- L’Usine lit l’état « portainer/conteneurs », relu chaque minute par Portainer ; la barre et les actions s’affichent tout de suite.
- Secrets : la barre et les vues s’affichent pendant la lecture des environnements.
- Demande Atlassian 1.1.0 et Portainer 0.2.0.

## 0.1.0 — 2026-11-27

- Première publication.

