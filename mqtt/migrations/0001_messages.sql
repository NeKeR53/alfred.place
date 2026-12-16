CREATE TABLE mqtt_messages (
  id TEXT PRIMARY KEY,
  nom TEXT NOT NULL,
  topic TEXT NOT NULL,
  payload TEXT NOT NULL DEFAULT '',
  qos INTEGER NOT NULL DEFAULT 0 CHECK (qos IN (0, 1, 2)),
  retain INTEGER NOT NULL DEFAULT 0,
  cree_le TEXT NOT NULL DEFAULT (datetime('now')),
  envoye_le TEXT,
  envoye_vers TEXT
);

CREATE TABLE mqtt_recus (
  id TEXT PRIMARY KEY,
  broker TEXT NOT NULL,
  topic TEXT NOT NULL,
  payload TEXT NOT NULL DEFAULT '',
  qos INTEGER NOT NULL DEFAULT 0,
  retain INTEGER NOT NULL DEFAULT 0,
  recu_le TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX mqtt_recus_recu_le ON mqtt_recus (recu_le DESC);
