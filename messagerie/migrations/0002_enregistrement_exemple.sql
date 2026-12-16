-- Un enregistrement d’exemple (deux parties, deux analyses), pour juger la page avant le premier vrai enregistrement.
-- Sa transcription est dans lib/enregistrement-exemple.ts. Il se supprime comme un autre.
INSERT INTO messagerie_enregistrements (id, titre, evenement_id, cree_le, fin_prevue) VALUES
  ('exemple', 'Exemple : revue du budget', NULL, strftime('%Y-%m-%dT%H:%M:%SZ', 'now', '-1 day'), NULL);
INSERT INTO messagerie_parties (meeting_id, enregistrement_id, ordre) VALUES
  ('exemple-1', 'exemple', 1),
  ('exemple-2', 'exemple', 2);
INSERT INTO messagerie_analyses (enregistrement_id, type, titre, contenu) VALUES
  ('exemple', 'taches', 'Tâches de la revue du budget',
   '| Tâche | Responsable | Échéance |
|---|---|---|
| Refaire le tableau des licences | Julien Petit | Jeudi |
| Demander un devis à deux fournisseurs | Camille Martin | Vendredi |
| Valider le budget final | À préciser | Lundi |'),
  ('exemple', 'compte-rendu', 'Compte rendu de la revue du budget',
   '### Sujets traités

- Les licences dépassent la prévision de 12 %.
- L’équipe garde l’enveloppe de formation.

### Conclusion

Le budget final se valide lundi, après les deux devis.');
