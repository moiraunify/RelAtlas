import { createHash } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';

// Private application marker (RLAX), not a globally registered SQLite file type.
export const indexApplicationId = 0x524c4158;

export type Migration = { version: number; name: string; sql: string };
export const indexMigrations: readonly Migration[] = [{
  version: 1,
  name: 'knowledge-projection',
  sql: `
    CREATE TABLE schema_migrations (
      version INTEGER PRIMARY KEY CHECK (version > 0),
      name TEXT NOT NULL,
      checksum TEXT NOT NULL CHECK (length(checksum) = 64),
      applied_at TEXT NOT NULL
    ) STRICT;

    CREATE TABLE index_meta (
      singleton INTEGER PRIMARY KEY CHECK (singleton = 1),
      vault_key TEXT NOT NULL UNIQUE,
      vault_path TEXT NOT NULL,
      projection_version INTEGER NOT NULL CHECK (projection_version > 0),
      snapshot_revision TEXT CHECK (length(snapshot_revision) = 64),
      built_at TEXT,
      CHECK ((snapshot_revision IS NULL) = (built_at IS NULL))
    ) STRICT;

    CREATE TABLE nodes (
      id TEXT PRIMARY KEY CHECK (length(id) BETWEEN 1 AND 128),
      file_path TEXT NOT NULL UNIQUE CHECK (length(file_path) > 0),
      content_revision TEXT NOT NULL CHECK (length(content_revision) = 64),
      title TEXT NOT NULL CHECK (length(title) > 0),
      kind TEXT NOT NULL CHECK (kind IN ('project', 'note', 'source', 'concept', 'person', 'organization', 'place', 'event')),
      summary TEXT NOT NULL,
      markdown TEXT NOT NULL,
      demo INTEGER NOT NULL CHECK (demo IN (0, 1)),
      UNIQUE (id, content_revision)
    ) STRICT;
    CREATE INDEX nodes_kind ON nodes(kind);

    -- Preserve declarations, including unknown project IDs and array order.
    -- Only resolved membership is materialized into edges.
    CREATE TABLE node_projects (
      node_id TEXT NOT NULL REFERENCES nodes(id) ON DELETE CASCADE,
      ordinal INTEGER NOT NULL CHECK (ordinal >= 0),
      project_id TEXT NOT NULL,
      PRIMARY KEY (node_id, ordinal)
    ) STRICT;
    CREATE INDEX node_projects_project ON node_projects(project_id, node_id);

    CREATE TABLE node_tags (
      node_id TEXT NOT NULL REFERENCES nodes(id) ON DELETE CASCADE,
      ordinal INTEGER NOT NULL CHECK (ordinal >= 0),
      tag TEXT NOT NULL,
      PRIMARY KEY (node_id, ordinal)
    ) STRICT;

    CREATE TABLE locations (
      node_id TEXT PRIMARY KEY REFERENCES nodes(id) ON DELETE CASCADE,
      lat REAL NOT NULL CHECK (lat BETWEEN -90 AND 90),
      lng REAL NOT NULL CHECK (lng BETWEEN -180 AND 180),
      precision TEXT NOT NULL CHECK (precision IN ('city', 'region', 'country', 'exact'))
    ) STRICT;

    CREATE TABLE edges (
      id TEXT PRIMARY KEY CHECK (length(id) = 20),
      source_id TEXT NOT NULL REFERENCES nodes(id),
      target_id TEXT NOT NULL REFERENCES nodes(id),
      type TEXT NOT NULL CHECK (type IN ('wikilink', 'member_of', 'related_to', 'supports', 'part_of', 'located_in', 'collaborates_with')),
      status TEXT NOT NULL CHECK (status IN ('explicit', 'confirmed', 'suggested')),
      reason TEXT NOT NULL CHECK (length(reason) > 0),
      CHECK (source_id <> target_id),
      CHECK ((type IN ('wikilink', 'member_of') AND status = 'explicit')
          OR (type NOT IN ('wikilink', 'member_of') AND status IN ('confirmed', 'suggested'))),
      UNIQUE (source_id, type, target_id)
    ) STRICT;
    CREATE INDEX edges_target ON edges(target_id, type);
    -- UNIQUE(source_id, type, target_id) already indexes outbound adjacency.

    -- Declaration origins, not immutable evidence quotations or review history.
    CREATE TABLE edge_origins (
      edge_id TEXT NOT NULL REFERENCES edges(id) ON DELETE CASCADE,
      ordinal INTEGER NOT NULL CHECK (ordinal >= 0),
      node_id TEXT NOT NULL,
      content_revision TEXT NOT NULL,
      PRIMARY KEY (edge_id, ordinal),
      FOREIGN KEY (node_id, content_revision) REFERENCES nodes(id, content_revision)
    ) STRICT;

    CREATE TABLE diagnostics (
      ordinal INTEGER PRIMARY KEY CHECK (ordinal >= 0),
      file_path TEXT NOT NULL,
      message TEXT NOT NULL
    ) STRICT;
  `,
}, {
  version: 2,
  name: 'project-lifecycle',
  sql: `
    ALTER TABLE nodes ADD COLUMN project_status TEXT NOT NULL DEFAULT 'active'
      CHECK (project_status IN ('active', 'archived', 'deleted') AND (project_status = 'active' OR kind = 'project'));
    CREATE INDEX nodes_project_status ON nodes(kind, project_status);
  `,
}, {
  version: 3,
  name: 'project-graph-type',
  sql: `
    ALTER TABLE nodes ADD COLUMN project_graph_type TEXT
      CHECK (project_graph_type IS NULL OR (kind = 'project' AND project_graph_type IN ('classic', 'geographic')));
  `,
}];

export const indexSchemaVersion = indexMigrations.length;
const checksum = (sql: string) => createHash('sha256').update(sql).digest('hex');

export class StorageError extends Error {
  constructor(public readonly code: string, message: string, options?: ErrorOptions) {
    super(message, options);
  }
}

/** All pending DDL, its journal and user_version commit together. Never downgrade. */
export function migrateIndex(db: DatabaseSync, migrations: readonly Migration[] = indexMigrations) {
  const current = Number(db.prepare('PRAGMA user_version').get()!.user_version);
  if (current < 0) throw new StorageError('UNSUPPORTED_SCHEMA', '索引 schema 版本无效，数据库已保留。');
  if (current > migrations.length) throw new StorageError('UNSUPPORTED_SCHEMA', `索引 schema ${current} 高于本程序支持的 ${migrations.length}；请升级程序，原数据库未改写。`);
  if (migrations.some((m, i) => m.version !== i + 1)) throw new StorageError('INVALID_MIGRATIONS', '迁移版本必须从 1 连续递增');
  if (current > 0) {
    const applied = db.prepare('SELECT version, name, checksum FROM schema_migrations ORDER BY version').all();
    if (applied.length !== current || applied.some((row, i) => row.version !== i + 1 || row.name !== migrations[i].name || row.checksum !== checksum(migrations[i].sql))) {
      throw new StorageError('MIGRATION_MISMATCH', '索引迁移记录与代码不一致；保留数据库并检查程序版本。');
    }
  }
  if (current === migrations.length) return;
  db.exec('BEGIN IMMEDIATE');
  try {
    for (const migration of migrations.slice(current)) {
      db.exec(migration.sql);
      db.prepare('INSERT INTO schema_migrations(version, name, checksum, applied_at) VALUES (?, ?, ?, ?)')
        .run(migration.version, migration.name, checksum(migration.sql), new Date().toISOString());
      db.exec(`PRAGMA user_version = ${migration.version}`);
    }
    db.exec(`PRAGMA application_id = ${indexApplicationId}`);
    db.exec('COMMIT');
  } catch (error) {
    if (db.isTransaction) db.exec('ROLLBACK');
    throw error;
  }
}
