-- Cairn schema v0.1.0
-- Canonical data model. Everything else in the product is derived from this.
-- Append-only ledger. Slugged primary keys. All timestamps UTC.

PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;
PRAGMA synchronous = NORMAL;

------------------------------------------------------------
-- threads
------------------------------------------------------------
CREATE TABLE IF NOT EXISTS threads (
  id             TEXT PRIMARY KEY,
  type           TEXT NOT NULL,
  subtype        TEXT,
  title          TEXT NOT NULL,
  state          TEXT NOT NULL DEFAULT 'open',
  current_state  TEXT,
  priority       INTEGER NOT NULL DEFAULT 0,
  opened_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  closed_at      DATETIME,
  updated_at     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  frontmatter_json TEXT,
  search_vector  TEXT,
  content_hash   TEXT,
  CHECK (state IN ('open','blocked','done','archived')),
  CHECK (priority BETWEEN 0 AND 3),
  CHECK (type IN ('medical','work','legal','financial','personal','creative','other'))
);
CREATE INDEX IF NOT EXISTS idx_threads_state ON threads(state);
CREATE INDEX IF NOT EXISTS idx_threads_type  ON threads(type, subtype);
CREATE INDEX IF NOT EXISTS idx_threads_priority_open
  ON threads(priority DESC, updated_at DESC) WHERE state = 'open';

------------------------------------------------------------
-- people
------------------------------------------------------------
CREATE TABLE IF NOT EXISTS people (
  id                TEXT PRIMARY KEY,
  display_name      TEXT NOT NULL,
  relationship      TEXT,
  role              TEXT,
  tone_profile_json TEXT,
  contact_channels_json TEXT,
  last_interaction_at DATETIME,
  notes             TEXT,
  frontmatter_json  TEXT,
  search_vector     TEXT
);
CREATE INDEX IF NOT EXISTS idx_people_relationship ON people(relationship);

------------------------------------------------------------
-- commitments
------------------------------------------------------------
CREATE TABLE IF NOT EXISTS commitments (
  id               TEXT PRIMARY KEY,
  thread_id        TEXT NOT NULL REFERENCES threads(id) ON DELETE CASCADE,
  direction        TEXT NOT NULL,
  counterparty_id  TEXT REFERENCES people(id),
  description      TEXT NOT NULL,
  due_at           DATETIME,
  status           TEXT NOT NULL DEFAULT 'pending',
  created_at       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  resolved_at      DATETIME,
  resolution_note  TEXT,
  CHECK (direction IN ('outbound','inbound')),
  CHECK (status    IN ('pending','resolved','dropped','overdue'))
);
CREATE INDEX IF NOT EXISTS idx_commitments_pending
  ON commitments(status, due_at) WHERE status = 'pending';
CREATE INDEX IF NOT EXISTS idx_commitments_thread ON commitments(thread_id);

------------------------------------------------------------
-- ledger_entries  (append-only — enforced in code, not via trigger)
------------------------------------------------------------
CREATE TABLE IF NOT EXISTS ledger_entries (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  thread_id       TEXT NOT NULL REFERENCES threads(id) ON DELETE CASCADE,
  at              DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  kind            TEXT NOT NULL,
  summary         TEXT NOT NULL,
  detail          TEXT,
  source          TEXT,
  people_ids_json TEXT,
  artifact_id     TEXT,
  metadata_json   TEXT,
  CHECK (kind IN ('event','decision','message_in','message_out','milestone','observation','flag'))
);
CREATE INDEX IF NOT EXISTS idx_ledger_thread ON ledger_entries(thread_id, at DESC);
CREATE INDEX IF NOT EXISTS idx_ledger_kind   ON ledger_entries(kind, at DESC);

------------------------------------------------------------
-- artifacts
------------------------------------------------------------
CREATE TABLE IF NOT EXISTS artifacts (
  id                 TEXT PRIMARY KEY,
  thread_id          TEXT REFERENCES threads(id) ON DELETE SET NULL,
  kind               TEXT NOT NULL,
  title              TEXT NOT NULL,
  body               TEXT NOT NULL,
  created_at         DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_by         TEXT,
  sent_at            DATETIME,
  version            INTEGER NOT NULL DEFAULT 1,
  parent_artifact_id TEXT REFERENCES artifacts(id)
);
CREATE INDEX IF NOT EXISTS idx_artifacts_thread ON artifacts(thread_id);
CREATE INDEX IF NOT EXISTS idx_artifacts_kind   ON artifacts(kind);

------------------------------------------------------------
-- vault_items
------------------------------------------------------------
CREATE TABLE IF NOT EXISTS vault_items (
  id                TEXT PRIMARY KEY,
  thread_id         TEXT REFERENCES threads(id) ON DELETE CASCADE,
  original_filename TEXT NOT NULL,
  mime_type         TEXT,
  sha256            TEXT NOT NULL,
  bytes             INTEGER NOT NULL,
  encrypted_path    TEXT NOT NULL,
  created_at        DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  notes             TEXT
);
CREATE INDEX IF NOT EXISTS idx_vault_thread ON vault_items(thread_id);

------------------------------------------------------------
-- chunks  (for vector search — embedding stored as BLOB of float32)
------------------------------------------------------------
CREATE TABLE IF NOT EXISTS chunks (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  source_type  TEXT NOT NULL,
  source_id    TEXT NOT NULL,
  chunk_index  INTEGER NOT NULL,
  chunk_text   TEXT NOT NULL,
  embedding    BLOB,
  dim          INTEGER
);
CREATE INDEX IF NOT EXISTS idx_chunks_source ON chunks(source_type, source_id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_chunks_unique ON chunks(source_type, source_id, chunk_index);

------------------------------------------------------------
-- signals  (keepalive / embodiment loop)
------------------------------------------------------------
CREATE TABLE IF NOT EXISTS signals (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  at            DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  kind          TEXT NOT NULL,
  payload_json  TEXT,
  consumed      INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_signals_unconsumed ON signals(kind, at) WHERE consumed = 0;

------------------------------------------------------------
-- FTS5 virtual table — unions threads, people, artifacts, ledger
-- Populated via application-layer triggers in sqlite.ts (because
-- the content table is a union, a single FTS5 contentless table
-- plus manual upserts is simpler than per-table FTS mirrors).
------------------------------------------------------------
CREATE VIRTUAL TABLE IF NOT EXISTS fts USING fts5(
  source_type UNINDEXED,
  source_id   UNINDEXED,
  title,
  body,
  tokenize = 'porter unicode61'
);

------------------------------------------------------------
-- meta
------------------------------------------------------------
CREATE TABLE IF NOT EXISTS meta (
  key   TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
INSERT OR IGNORE INTO meta(key,value) VALUES ('schema_version','1');
INSERT OR IGNORE INTO meta(key,value) VALUES ('created_at', strftime('%Y-%m-%dT%H:%M:%fZ','now'));
