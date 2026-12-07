CREATE TABLE revisions (
  seq INTEGER PRIMARY KEY AUTOINCREMENT,
  owner TEXT NOT NULL,
  note_id TEXT NOT NULL,
  parent TEXT NOT NULL,
  revision TEXT NOT NULL,
  request_id TEXT NOT NULL,
  fingerprint TEXT NOT NULL,
  file_path TEXT NOT NULL,
  projection TEXT NOT NULL,
  object_key TEXT NOT NULL,
  UNIQUE(owner, request_id),
  UNIQUE(owner, note_id, parent)
);
--> statement-breakpoint
CREATE INDEX revisions_head ON revisions(owner, note_id, seq DESC);
