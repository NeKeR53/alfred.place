## 1.3.0 — 2026-11-27

- Les jugements locaux ne partent plus à l’affichage : le risque des pull requests (À traiter, dépôt ouvert) et les règles des tickets (colonne Règles de Jira) se lisent dans la base, tout de suite. Ce qui n’est pas encore jugé se juge par un geste : « Évaluer le risque (n) », « Vérifier les règles (n) ».
- La relève Bitbucket (toutes les 10 minutes) juge aussi le risque des pull requests à relire : « À traiter » les montre déjà jugées.
- `lib/jugements.ts` : lecture des jugements gardés, partagée par les fonctions qui jugent et par les pages.
- La revue d’une pull request et le choix d’un type de lien lisent leurs états par abonnement (`lib/lecteur.tsx`) quand la valeur n’est pas encore connue, plus par la lecture elle-même.

## 1.2.1 — 2026-11-27

- Règles de `check` d’Alfred du 2026-11-27 soir (e2550fa) : les listes et les panneaux montrent la relecture d’une donnée déjà affichée (`isLoading` suit `refreshing`, barre fine de 2 px) ; une erreur de lecture se voit même quand une donnée reste à l’écran (`hasError` sans `!x.data`). Les lectures de la page exposent `refreshing`.

## 1.2.0 — 2026-11-27

- Chaque écriture dit ce qu’elle change (`touches`) : seuls ces états se relisent après elle. Un ticket modifié, transité, classé ou passé d’étape relit « tickets » et « tickets-projet » ; un ticket créé, aussi « nombre-tickets » ; une pull request approuvée, refusée, modifiée ou fusionnée relit « pull-requests » et « pull-request » (fusionnée : aussi « commits ») ; le temps consigné relit « suivi-temps » ; une réponse à une demande relit « demande ». Les commentaires, liens et suivis ne relisent rien : la fiche se relit elle-même. Les relèves, jugements et règles ne relisent rien.
- Âge maximal de chaque état (`maxAge`), selon le métier : tickets et leur nombre 15 min ; pull requests, demandes, files et tickets d’un projet 5 min ; notifications Confluence 5 min ; demandes ouvertes, recherches, commits et différences 10 min ; dépôts, pages et espace Confluence 30 min ; fichiers 15 min ; référentiels, espaces, types de liens, sprints, services, personnes assignables et suivi du temps 1 h ; comptes 15 min.
- « Aller au fichier » et le choix d’une personne s’abonnent aux états « recherche-fichiers » et « assignables » : chaque recherche tapée est lue une fois pour toutes les pages, au lieu d’appeler la lecture à chaque fois.
- Jira : « Ouverts, Mes tickets, Tous » devient un choix dans la barre d’outils, plus des onglets dans le contenu.
- Support : la file de demandes se choisit dans une liste de la barre d’outils, avec son nombre de demandes.
- Dépôt ouvert : Code, Pull requests, Branches et Commits s’ouvrent chacun dans son onglet de la barre du haut ; les actions du dépôt passent dans la barre d’outils de la page.
- Plus d’écran de chargement entier en attendant le contexte de la page. Chaque page dit de quelle recette de socle-ui elle part.

## 1.1.1 — 2026-11-27

- Ouvrir Jira, Support, Bitbucket ou Confluence ne lance plus de relève : c’était une écriture, qui faisait relire tous les états affichés du module à chaque ouverture. La pastille du menu suit la relève planifiée (5 à 15 minutes). « Actualiser » du Support relit seulement les files et les demandes.

## 1.1.0 — 2026-11-27

- Chaque état déclare son besoin (jira, bitbucket, confluence) ; le compte passe en option « instance », plus en paramètre. Les objets sont rangés par compte.
- Entité « ticket » : la liste Jira, la fiche et la colonne Détails partagent le même ticket. « lire-ticket » rend le ticket à plat (« introuvable » s’il n’existe pas) ; l’état « ticket » est remplacé par l’entité.
- Nouvel état « nombre-tickets » (le total d’une recherche), publié par chaque lecture de « tickets », et sa lecture « compter-tickets ».
- « tickets-projet » (liste d’entités « ticket-planning ») est relu de façon incrémentale : seuls les tickets modifiés depuis la dernière lecture (JQL « updated >= -N m »).
- Jira, Support, Confluence et Bitbucket affichent leur barre, leurs filtres et leurs actions tout de suite ; seul le bloc qui attend montre son attente.
- Sprints, fichiers, commits, différences et pull requests ouvertes passent par les états partagés ; les pages ne lisent plus ces services elles-mêmes.
- Politique : tickets 10 minutes, tickets d’un projet 5 minutes (incrémental), demandes et pull requests 5 minutes, référentiels et espaces 1 heure, comptes 15 minutes.

## 1.0.3 — 2026-11-27

- Support : la liste des demandes ne tombe plus en erreur quand un centre de services visible par l’API du support est un projet que la recherche de Jira ne vous laisse pas parcourir (Jira répondait 400 « does not exist for the field ’project’ »).

## 1.0.2 — 2026-11-27

- Jira : chaque champ du ticket ouvert se modifie sur place, dans la colonne de droite ; les tickets s'ouvrent dans des onglets.
- Bitbucket : une pull request s'ouvre dans une fenêtre (description, revue et analyse par l'agent) ; colonne « À propos » du dépôt ouvert.
- Les recherches gardent leur texte et leurs filtres d'une visite à l'autre.
- Les pages lisent les états partagés du module et se relisent après une écriture.
- Mise en page alignée sur la dernière version de socle-ui.

## 1.0.1 — 2026-11-24

- Panneau Détails du ticket : chaque champ se lit en texte et se modifie par l’action de sa ligne : un menu pour une liste, un choix multiple ou le sprint ; une fenêtre pour un texte, une date, un nombre, une personne ou des étiquettes. Le changement est enregistré aussitôt dans Jira, comme avant.
- L’en-tête du panneau nomme le ticket (clé et titre), avec son état, son type et son projet.

## 1.0.0 — 2026-11-23

Les pages passent sur socle-ui, le design system d'Alfred : listes, panneaux, formulaires et états suivent les gabarits Socle. Demande un Alfred passé sur socle-ui (novembre 2026) ; un Alfred plus ancien garde la version précédente.

## 0.1.0 — 2026-11-17

