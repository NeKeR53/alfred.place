## 0.1.2 — 2026-12-17

Le skill n’est plus livré avec le module : c’est une dépendance, à installer à part (Plugins → Skills). Sans lui, le module ne sert pas. La vue Aperçu dit elle-même à l’agent quand l’ouvrir, au lieu d’une section ajoutée au skill.

## 0.1.1 — 2026-12-15

- Aperçu dans la conversation : chaque ticket, merge request, pipeline ou fichier a son propre onglet, à côté de « Détails ». La vue ne dessine plus ses propres onglets.
- Le skill glab demande à l’agent d’ouvrir un onglet par élément, avec son nom.
- Un ancien aperçu qui regroupe plusieurs éléments propose de les rouvrir, un onglet chacun.

## 0.1.0 — 2026-12-15

- Premier module GitLab, par l’outil glab du poste : dépôts (fichiers, branches, commits, merge requests), tickets et CI (pipelines, jobs, journaux).
- Aperçu dans la conversation des éléments que l’agent trouve.
- Le skill glab part avec le module. Prérequis : glab 1.40 ou plus, relié par « glab auth login ».

