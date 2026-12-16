-- Un test : des fichiers .hurl d’un dossier du poste (« dossier »), ou une requête écrite ici (« texte »).
CREATE TABLE hurl_tests (
  id TEXT PRIMARY KEY,
  nom TEXT NOT NULL,
  dossier TEXT,                           -- identifiant du dossier accordé au module
  dossier_nom TEXT NOT NULL DEFAULT '',
  fichiers TEXT NOT NULL DEFAULT '',      -- fichiers ou motifs, un par ligne, relatifs au dossier
  texte TEXT,                             -- requête écrite ici
  compte TEXT,                            -- compte d’API par défaut
  entete INTEGER NOT NULL DEFAULT 1,      -- ajouter l’authentification à chaque requête
  variables TEXT NOT NULL DEFAULT '{}',   -- variables non secrètes, en JSON
  cree_le TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);

CREATE TABLE hurl_executions (
  id TEXT PRIMARY KEY,
  test_id TEXT NOT NULL REFERENCES hurl_tests (id) ON DELETE CASCADE,
  compte TEXT,
  debut TEXT NOT NULL,
  duree_ms INTEGER,
  statut TEXT NOT NULL,                   -- en-cours, reussi, echec, erreur
  code INTEGER,
  fichiers TEXT NOT NULL DEFAULT '[]',    -- résultat par fichier et par requête, en JSON
  erreur TEXT,
  sortie TEXT NOT NULL DEFAULT ''
);
CREATE INDEX hurl_executions_test ON hurl_executions (test_id, debut);
