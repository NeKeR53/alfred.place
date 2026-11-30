## 1.3.0 — 2026-11-27

- La lecture locale (hameçonnage, urgence, réponse attendue) et le point d’entrée des messages affichés se lisent dans la base, tout de suite ; ouvrir la boîte ne lance plus aucun jugement. « Analyser et classer (n) » juge ceux qui manquent.
- La relève (toutes les 10 minutes) lit et classe les 25 derniers messages de la boîte : ils arrivent déjà jugés.

## 1.2.1 — 2026-11-27

- Règles de `check` d’Alfred du 2026-11-27 soir (e2550fa) : ouvrir la boîte filtrée par un point d’entrée ne lance plus le classement. La page lit les classements gardés en base ; « Classer les nouveaux messages (n) », dans le bloc des messages, classe ceux qui ne le sont pas encore.
- Les listes et le panneau du message montrent la relecture d’une donnée déjà affichée (`isLoading` suit `refreshing`) ; une erreur se voit même quand des données restent affichées.

## 1.2.0 — 2026-11-27

- Chaque écriture dit ce qu’elle change (`touches`) : déplacer, supprimer, créer ou envoyer un brouillon, appliquer les règles, trier par point d’entrée et relever relisent « messages » et « dossiers » ; envoyer, répondre et transférer relisent « messages ». Les règles, les points d’entrée, le classement et l’analyse ne relisent rien.
- Âge maximal des états (`maxAge`) : messages 3 min, dossiers 5 min, comptes 15 min, pièce jointe 1 h.
- Nouvel état « disponibilites » (une personne, une période), alimenté par « lire-disponibilites » : Atom s’y abonne au lieu d’appeler la lecture.
- L’aperçu d’une pièce jointe et les images d’un message s’abonnent à l’état « piece-jointe » le temps d’avoir leur valeur (`usePieceJointe`), plus de lecture par `functions.call`.
- « Tester la connexion » relit vraiment l’état des comptes (l’ancien code appelait un statut comme une fonction).
- Boîte de réception : « Tous les messages, Non lus » devient un choix de la barre d’outils, plus des onglets dans le contenu.
- Le panneau du message n’a plus de texte « Sélectionnez un message… » : il n’existe qu’avec un message choisi.
- Réglages : la page s’affiche tout de suite ; chaque bloc attend les réglages. Chaque page dit de quelle recette elle part.

## 1.1.0 — 2026-11-27

- Entité « message » : les listes de messages et la fiche partagent le même objet. Marquer lu ou non lu met à jour la boîte tout de suite, sans relire Outlook.
- « lire-message » rend le message à plat (« introuvable » s’il n’existe plus) ; ses pièces jointes sont dans « piecesJointes » (« pieces » reste le booléen de la liste). L’état « message » est remplacé par l’entité.
- La boîte de réception montre sa barre, ses filtres et ses actions tout de suite ; seul le bloc des messages attend.
- Aperçu d’une pièce jointe : la lecture passe par la fonction quand l’état est vide (elle échouait).
- Politique : messages toutes les 3 minutes, dossiers toutes les 5 minutes.

## 1.0.1 — 2026-11-27

- La pastille de la boîte de réception compte seulement les messages non lus, et disparaît quand Outlook est absent ou fermé.
- Boîte de réception : les trois cents derniers messages, par lots de cent suivis en direct.
- Correspondants : messages regroupés par expéditeur, du plus fréquent au plus rare.
- Points d'entrée et règles : le nom des dossiers s'ajoute dès qu'Outlook le donne, sans recharger la liste.
- Mise en page alignée sur la dernière version de socle-ui.

## 1.0.0 — 2026-11-23

Les pages passent sur socle-ui, le design system d'Alfred : listes, panneaux, formulaires et états suivent les gabarits Socle. Demande un Alfred passé sur socle-ui (novembre 2026) ; un Alfred plus ancien garde la version précédente.

## 0.1.0 — 2026-11-17

