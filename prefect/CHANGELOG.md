## 2.2.1 — 2026-11-27

- Règles de `check` d’Alfred du 2026-11-27 soir (e2550fa) : la liste des échecs montre sa relecture (`isLoading` suit `refreshing`) ; l’historique d’un déploiement montre une erreur de lecture même quand des données restent affichées.

## 2.2.0 — 2026-11-27

- Chaque écriture dit ce qu’elle change (`touches`) : lancer un déploiement ou annuler une exécution relit « executions » et « etats-deploiements » ; l’analyse d’un échec et la surveillance ne relisent rien.
- Âge maximal des états (`maxAge`) : dernières exécutions et logs 30 s, exécutions 1 min, déploiements 5 min, comptes 15 min.
- L’analyse des logs (`lib/analyse.ts`) est sortie du fichier des rapports, que les pages importent : une page ne lit plus Prefect, même par un fichier voisin.
- Le filtre d’état des déploiements (Tous, En échec, En cours, Suspendus, avec leur nombre) passe dans un choix de la barre d’outils, plus des onglets dans le contenu.
- Déploiements part de la recette Tableau de suivi ; Échecs, de la recette File de tri.

## 2.1.0 — 2026-11-27

- Entités « deploiement » et « execution » : la liste des déploiements et la fiche d’un déploiement partagent le même objet, comme l’historique et la fiche d’une exécution. Une suspension met à jour la carte et le panneau sans relecture.
- « lire-execution » et « lire-deploiement » rendent l’objet à plat (avec « taches », ou « introuvable ») ; les états « execution » et « deploiement » sont remplacés par ces entités.
- La fenêtre d’une exécution et ses logs s’abonnent aux états partagés ; ils ne relisent plus Prefect eux-mêmes.
- La barre (filtres, recherche) et les actions s’affichent tout de suite ; seul le bloc des déploiements attend, la première fois.
- Politique : déploiements toutes les 5 minutes, historique toutes les minutes, dernières exécutions toutes les 30 secondes, comptes toutes les 15 minutes.

## 2.0.4 — 2026-11-27

- La barre d’avancement et la ligne d’état s’affichent de nouveau avec un Alfred plus ancien (socle-ui avant 1.25.0) : elles restent dans le bloc, sous la note. Avec socle-ui 1.25.0 ou plus récente, elles sont collées en bas du bloc, comme avant.

## 2.0.3 — 2026-11-27

- Déploiements : chaque déploiement est un bloc encadré plus compact. L’état et la barre d’avancement sont collés en bas du bloc, alignés d’un déploiement à l’autre.
- Demande socle-ui 1.25.0 ou plus récente : mettre Alfred à jour avant d’accepter cette version.

## 2.0.2 — 2026-11-27

- Déploiements : chaque déploiement est une section de la grille de la page, sans carte, pour garder un bon contraste au changement de thème.
- Les déploiements et leurs exécutions sont des états partagés : la page suit chaque changement, et l'avancement bouge pendant une exécution.
- Échecs : une liste plutôt qu'un tableau, pour lire le nom complet du déploiement même dans une fenêtre étroite.
- Mise en page alignée sur la dernière version de socle-ui.

## 2.0.1 — 2026-11-24

- Panneau Historique : le filtre des exécutions par état est une ligne « État », dont le menu propose les états.

## 2.0.0 — 2026-11-23

Les pages passent sur socle-ui, le design system d'Alfred : listes, panneaux, formulaires et états suivent les gabarits Socle. Demande un Alfred passé sur socle-ui (novembre 2026) ; un Alfred plus ancien garde la version précédente.

## 1.2.5 — 2026-11-19

- Un clic sur une carte de déploiement, en dehors de ses boutons, ouvre son détail et son historique dans le panneau de droite ; la carte ouverte est marquée. Entrée et Espace font de même au clavier.
- Demande un Alfred récent (commit 595054f) : sur une version plus ancienne, la carte n’est pas cliquable, « Voir l’historique » du menu « ⋯ » reste disponible.

## 1.2.4 — 2026-11-19

- La carte d’un déploiement est plus courte : titre, actions, état et dernière exécution avec sa barre.
- La planification, le bilan des exécutions précédentes et la prochaine exécution prévue sont dans le bloc « Détail » du panneau Historique.
- Le pied de carte reste collé en bas avec un Alfred à jour (commit dcca9aa ou plus récent).

## 1.2.3 — 2026-11-19

- Le pied de chaque carte (état, dernière exécution et durée, barre d’avancement) est collé en bas et aligné sur les cartes voisines, quelle que soit la version d’Alfred.
- Un déploiement jamais lancé a une barre vide, comme les autres cartes.

## 1.2.2 — 2026-11-19

- Tous les déploiements du compte s’affichent, même au-delà de 200 : la liste est lue page par page.
- L’état de chaque déploiement est lu, pas seulement celui des 60 premiers ; les filtres En échec, En cours et Suspendus les voient tous.
- Les déploiements suspendus, jamais lancés ou portant le même nom dans deux flows restent dans la liste.

## 1.2.1 — 2026-11-19

- La carte d’un déploiement est exactement celle de Jenkins : mêmes boutons, même pied collé en bas avec l’état et la barre d’avancement (alignement avec un Alfred récent, commit dcca9aa).
- Plus aucun extrait de log ni message d’échec dans la carte : ils s’ouvrent seulement dans la modale des logs.

## 1.2.0 — 2026-11-19

- La carte d’un déploiement reprend celle de Jenkins, avec la barre d’avancement collée au bas de la carte.
- Les logs, tâches et détails d’une exécution s’ouvrent dans une modale large, y compris depuis l’historique.
- Le panneau Historique reste fermé jusqu’à ce que vous ouvriez l’historique d’une carte.
- La recherche ignore les accents et la casse.
- La barre d’avancement demande un Alfred récent (pied de Surface, commit 5ef42d7) : sur une version plus ancienne, elle ne s’affiche pas.

## 1.1.0 — 2026-11-19

Un onglet par compte Prefect : la section garde une seule entrée au menu et chaque compte y a son onglet ; le panneau Historique suit le compte de l’onglet.

## 1.0.0 — 2026-11-19

Première publication
Déploiements Prefect en cartes : dernière exécution, lancement, historique, tâches et logs.

