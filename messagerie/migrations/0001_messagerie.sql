-- Messagerie : mails, réunions, enregistrements et analyses.
-- Les tables « mails » et « evenements » tiennent les données fictives tant que les fonctions de lecture ne sont pas
-- branchées sur un vrai service (voir BRANCHER.md). Les autres tables restent propres au module.

CREATE TABLE messagerie_mails (
  id TEXT PRIMARY KEY,
  dossier TEXT NOT NULL DEFAULT 'reception',
  de TEXT NOT NULL,
  a TEXT NOT NULL DEFAULT '',
  cc TEXT NOT NULL DEFAULT '',
  objet TEXT NOT NULL DEFAULT '',
  apercu TEXT NOT NULL DEFAULT '',
  html TEXT NOT NULL DEFAULT '',
  date TEXT NOT NULL,
  lu INTEGER NOT NULL DEFAULT 0,
  suivi INTEGER NOT NULL DEFAULT 0,
  piece_jointe INTEGER NOT NULL DEFAULT 0,
  priorite TEXT
);
CREATE INDEX messagerie_mails_dossier ON messagerie_mails (dossier, date);

CREATE TABLE messagerie_evenements (
  id TEXT PRIMARY KEY,
  titre TEXT NOT NULL,
  debut TEXT NOT NULL,
  fin TEXT NOT NULL,
  lieu TEXT NOT NULL DEFAULT '',
  visio TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  organisateur TEXT NOT NULL,
  participants TEXT NOT NULL DEFAULT '[]',
  supprime INTEGER NOT NULL DEFAULT 0,
  relance_le TEXT
);
CREATE INDEX messagerie_evenements_debut ON messagerie_evenements (debut);

-- Un enregistrement par réunion ; chaque reprise ajoute une partie (une réunion du cœur d’Alfred).
CREATE TABLE messagerie_enregistrements (
  id TEXT PRIMARY KEY,
  titre TEXT NOT NULL,
  evenement_id TEXT,
  cree_le TEXT NOT NULL,
  fin_prevue TEXT,
  rappel_envoye INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX messagerie_enregistrements_cree ON messagerie_enregistrements (cree_le);

CREATE TABLE messagerie_parties (
  meeting_id TEXT PRIMARY KEY,
  enregistrement_id TEXT NOT NULL REFERENCES messagerie_enregistrements (id) ON DELETE CASCADE,
  ordre INTEGER NOT NULL
);
CREATE INDEX messagerie_parties_enregistrement ON messagerie_parties (enregistrement_id, ordre);

CREATE TABLE messagerie_analyses (
  id INTEGER PRIMARY KEY,
  enregistrement_id TEXT NOT NULL REFERENCES messagerie_enregistrements (id) ON DELETE CASCADE,
  type TEXT NOT NULL,
  titre TEXT NOT NULL,
  contenu TEXT NOT NULL,
  cree_le TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);

CREATE TABLE messagerie_reglages (
  cle TEXT PRIMARY KEY,
  valeur TEXT NOT NULL
);
INSERT INTO messagerie_reglages (cle, valeur) VALUES
  ('conservation_jours', '30'),
  ('rappel_fin', '1'),
  ('tri_auto', '1');

-- Règles de tri : la première règle active qui correspond l’emporte sur l’avis de l’IA.
CREATE TABLE messagerie_regles (
  id INTEGER PRIMARY KEY,
  nom TEXT NOT NULL,
  champ TEXT NOT NULL,          -- de, objet, texte
  contient TEXT NOT NULL,
  action TEXT NOT NULL,         -- priorite, archiver, suivre
  valeur TEXT NOT NULL DEFAULT '',
  active INTEGER NOT NULL DEFAULT 1
);
INSERT INTO messagerie_regles (nom, champ, contient, action, valeur) VALUES
  ('Lettres d’information : faible', 'de', 'newsletter', 'priorite', 'faible'),
  ('Direction : urgent', 'de', 'direction@', 'priorite', 'urgent');

-- Mails d’exemple.
INSERT INTO messagerie_mails (id, dossier, de, a, cc, objet, apercu, html, date, lu, suivi, piece_jointe) VALUES
('m01', 'reception', 'Camille Martin <camille.martin@exemple.fr>', 'moi@exemple.fr', 'julien.petit@exemple.fr',
 'Budget T1 : chiffres à valider avant demain',
 'Bonjour, voici les derniers chiffres du budget du premier trimestre. Peux-tu les valider avant notre revue de demain ?',
 '<p>Bonjour,</p><p>Voici les derniers chiffres du budget du premier trimestre. Peux-tu les valider avant notre revue de demain&nbsp;?</p><ul><li>Fonctionnement : <b>182&nbsp;400&nbsp;€</b></li><li>Projets : <b>96&nbsp;000&nbsp;€</b></li><li>Réserve : <b>12&nbsp;000&nbsp;€</b></li></ul><p>Le détail est dans le tableur joint.</p><p>Merci,<br>Camille</p>',
 strftime('%Y-%m-%dT%H:%M:%SZ', 'now', '-25 minutes'), 0, 1, 1),
('m02', 'reception', 'Direction générale <direction@exemple.fr>', 'equipe@exemple.fr', '',
 'Réorganisation des bureaux : déménagement vendredi',
 'Le déménagement du 3e étage a lieu vendredi. Merci de libérer vos bureaux avant jeudi 18 h.',
 '<p>Bonjour à toutes et à tous,</p><p>Le déménagement du 3<sup>e</sup> étage a lieu <b>vendredi</b>. Merci de libérer vos bureaux avant <b>jeudi 18&nbsp;h</b> et d’étiqueter vos cartons.</p><p>La direction</p>',
 strftime('%Y-%m-%dT%H:%M:%SZ', 'now', '-2 hours'), 0, 0, 0),
('m03', 'reception', 'Julien Petit <julien.petit@exemple.fr>', 'moi@exemple.fr', '',
 'Re: Atelier nouvelle offre',
 'Je propose qu’on garde la structure en trois parties. J’ai ajouté deux slides sur la tarification.',
 '<p>Salut,</p><p>Je propose qu’on garde la structure en trois parties. J’ai ajouté deux slides sur la tarification.</p><p>On en parle à l’atelier ?</p><p>Julien</p><div class="gmail_quote"><p>Le lundi, tu as écrit :</p><blockquote>Peux-tu préparer la partie tarifs ?</blockquote></div>',
 strftime('%Y-%m-%dT%H:%M:%SZ', 'now', '-4 hours'), 1, 0, 0),
('m04', 'reception', 'La Lettre Produit <newsletter@outils-pro.exemple>', 'moi@exemple.fr', '',
 'Les 5 nouveautés de décembre',
 'Découvrez nos nouveautés : tableaux partagés, mode hors ligne, intégrations…',
 '<h2>Les 5 nouveautés de décembre</h2><p>Tableaux partagés, mode hors ligne, nouvelles intégrations et plus encore.</p><p><a href="https://exemple.fr">Lire la suite</a></p>',
 strftime('%Y-%m-%dT%H:%M:%SZ', 'now', '-6 hours'), 0, 0, 0),
('m05', 'reception', 'Sarah Bernard <sarah.bernard@exemple.fr>', 'moi@exemple.fr', 'rh@exemple.fr',
 'Entretien développeur : CV et grille d’évaluation',
 'Tu trouveras le CV du candidat et la grille d’évaluation pour l’entretien de cet après-midi.',
 '<p>Bonjour,</p><p>Tu trouveras le CV du candidat et la grille d’évaluation pour l’entretien de cet après-midi.</p><p>Points à creuser : expérience Rust, travail en équipe.</p><p>Sarah</p>',
 strftime('%Y-%m-%dT%H:%M:%SZ', 'now', '-1 day'), 0, 0, 1),
('m06', 'reception', 'Marc Dubois <marc.dubois@atlas.exemple>', 'moi@exemple.fr', '',
 'Démo Atlas : ordre du jour',
 'Pour la démo de demain, nous aimerions voir le module de rapports et l’export comptable.',
 '<p>Bonjour,</p><p>Pour la démo de demain, nous aimerions voir&nbsp;:</p><ol><li>le module de rapports&nbsp;;</li><li>l’export comptable&nbsp;;</li><li>les droits par équipe.</li></ol><p>Bien cordialement,<br>Marc Dubois<br>Atlas</p>',
 strftime('%Y-%m-%dT%H:%M:%SZ', 'now', '-1 day', '-3 hours'), 1, 1, 0),
('m07', 'reception', 'Service facturation <factures@fournisseur.exemple>', 'moi@exemple.fr', '',
 'Votre facture de novembre est disponible',
 'Votre facture n° 2026-1184 d’un montant de 249,00 € est disponible dans votre espace client.',
 '<p>Bonjour,</p><p>Votre facture n°&nbsp;2026-1184 d’un montant de <b>249,00&nbsp;€</b> est disponible dans votre espace client.</p><p>Échéance : 30 jours.</p>',
 strftime('%Y-%m-%dT%H:%M:%SZ', 'now', '-2 days'), 1, 0, 1),
('m08', 'reception', 'Léa Moreau <lea.moreau@exemple.fr>', 'moi@exemple.fr', '',
 'Café demain ?',
 'Ça te dit un café demain midi ? J’ai deux ou trois idées à te soumettre pour le projet.',
 '<p>Hello,</p><p>Ça te dit un café demain midi ? J’ai deux ou trois idées à te soumettre pour le projet.</p><p>Léa</p>',
 strftime('%Y-%m-%dT%H:%M:%SZ', 'now', '-2 days', '-5 hours'), 1, 0, 0),
('m09', 'reception', 'Sécurité informatique <securite@exemple.fr>', 'equipe@exemple.fr', '',
 'Action requise : mise à jour de votre poste avant vendredi',
 'Une mise à jour de sécurité doit être installée avant vendredi. Elle prend dix minutes.',
 '<p>Bonjour,</p><p>Une mise à jour de sécurité doit être installée <b>avant vendredi</b>. Elle prend dix minutes et redémarre le poste.</p><p>L’équipe sécurité</p>',
 strftime('%Y-%m-%dT%H:%M:%SZ', 'now', '-3 days'), 0, 0, 0),
('m10', 'reception', 'Agence de voyage <reservations@voyages.exemple>', 'moi@exemple.fr', '',
 'Confirmation : train Paris → Lyon, 8 janvier',
 'Votre réservation est confirmée : départ 8 h 04, voiture 12, place 45.',
 '<p>Votre réservation est confirmée.</p><p><b>Paris Gare de Lyon → Lyon Part-Dieu</b><br>Départ 8&nbsp;h&nbsp;04, voiture 12, place 45.</p>',
 strftime('%Y-%m-%dT%H:%M:%SZ', 'now', '-4 days'), 1, 0, 1),
('m11', 'envoyes', 'Vous <moi@exemple.fr>', 'camille.martin@exemple.fr', '',
 'Ordre du jour de la revue du budget',
 'Voici l’ordre du jour proposé pour la revue de demain.',
 '<p>Bonjour Camille,</p><p>Voici l’ordre du jour proposé pour la revue de demain : chiffres, arbitrages, calendrier.</p>',
 strftime('%Y-%m-%dT%H:%M:%SZ', 'now', '-1 day', '-1 hour'), 1, 0, 0),
('m12', 'archives', 'Julien Petit <julien.petit@exemple.fr>', 'moi@exemple.fr', '',
 'Compte rendu de l’atelier de novembre',
 'Le compte rendu de l’atelier est en ligne. Trois décisions, cinq actions.',
 '<p>Le compte rendu de l’atelier est en ligne. Trois décisions, cinq actions.</p>',
 strftime('%Y-%m-%dT%H:%M:%SZ', 'now', '-12 days'), 1, 0, 0),
('m13', 'corbeille', 'Promo <offres@boutique.exemple>', 'moi@exemple.fr', '',
 '-50 % sur tout le site ce week-end',
 'Profitez de nos offres exceptionnelles.',
 '<p>Profitez de nos offres exceptionnelles.</p>',
 strftime('%Y-%m-%dT%H:%M:%SZ', 'now', '-5 days'), 1, 0, 0);
