import { randomUUID } from 'node:crypto';
import { lstat, mkdir, realpath, rename } from 'node:fs/promises';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type { KnowledgeEdge, KnowledgeNode } from '@relatlas/contracts';
import { indexProjectionVersion, type IndexPersistence, type IndexSnapshot, type IndexStorageStatus } from '@relatlas/core';
import { defaultDataDirectory, isInside, storagePaths, type StoragePaths } from './paths';
import { indexApplicationId, indexSchemaVersion, migrateIndex, StorageError } from './schema';

export { defaultDataDirectory, storagePaths } from './paths';
export { indexSchemaVersion, StorageError } from './schema';

async function assertRegularFile(file: string) {
  try {
    if (!(await lstat(file)).isFile()) throw new StorageError('UNSAFE_INDEX_PATH', '索引及其日志必须是普通文件，不能是链接或目录。');
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
  }
}

function isCorrupt(error: unknown) {
  if (error instanceof StorageError) return error.code === 'CORRUPT_INDEX';
  const code = (error as { errcode?: number })?.errcode;
  // Only SQLITE_CORRUPT and SQLITE_NOTADB. Never move a database on busy,
  // permissions, IO, schema mismatch or a future version.
  return typeof code === 'number' && [11, 26].includes(code & 0xff);
}

function connect(paths: StoragePaths): DatabaseSync {
  const db = new DatabaseSync(paths.indexFile, { allowExtension: false });
  try {
    db.exec('PRAGMA busy_timeout = 3000; PRAGMA foreign_keys = ON;');
    const integrity = db.prepare('PRAGMA quick_check').all();
    if (integrity.length !== 1 || integrity[0].quick_check !== 'ok') throw new StorageError('CORRUPT_INDEX', '索引完整性检查失败');
    const appId = Number(db.prepare('PRAGMA application_id').get()!.application_id);
    const version = Number(db.prepare('PRAGMA user_version').get()!.user_version);
    const tables = db.prepare("SELECT name FROM sqlite_schema WHERE name NOT LIKE 'sqlite_%'").all();
    const empty = appId === 0 && version === 0 && tables.length === 0;
    if (!empty && appId !== indexApplicationId) throw new StorageError('FOREIGN_DATABASE', '此文件不是 RelAtlas 索引，已保留且拒绝改写。');
    migrateIndex(db);
    const meta = db.prepare('SELECT * FROM index_meta WHERE singleton = 1').get();
    if (meta && meta.vault_key !== paths.vaultKey) throw new StorageError('VAULT_MISMATCH', '索引属于其他 Vault，拒绝覆盖；请检查数据目录配置。');
    // Single writer, full-snapshot commits: rollback journal keeps offline
    // recovery simple. Reassess WAL with incremental/concurrent SQL queries.
    db.exec('PRAGMA journal_mode = DELETE; PRAGMA synchronous = FULL;');
    if (!meta) db.prepare('INSERT INTO index_meta(singleton, vault_key, vault_path, projection_version) VALUES (1, ?, ?, ?)')
      .run(paths.vaultKey, paths.vaultPath, indexProjectionVersion);
    if (db.prepare('PRAGMA foreign_key_check').all().length) throw new StorageError('INVALID_INDEX_SCHEMA', '索引外键检查失败；请保留数据库并检查。');
    // Missing tables/columns are schema drift, not physical corruption.
    db.prepare('SELECT id, file_path, content_revision, title, kind, summary, markdown, demo, project_status, project_graph_type FROM nodes LIMIT 0');
    db.prepare('SELECT node_id, ordinal, project_id FROM node_projects LIMIT 0');
    db.prepare('SELECT node_id, ordinal, tag FROM node_tags LIMIT 0');
    db.prepare('SELECT node_id, lat, lng, precision FROM locations LIMIT 0');
    db.prepare('SELECT id, source_id, target_id, type, status, reason FROM edges LIMIT 0');
    db.prepare('SELECT edge_id, ordinal, node_id, content_revision FROM edge_origins LIMIT 0');
    db.prepare('SELECT ordinal, file_path, message FROM diagnostics LIMIT 0');
    return db;
  } catch (error) {
    db.close();
    throw error;
  }
}

/** Move only the fixed index file family, never runtime or knowledge files. */
async function quarantine(paths: StoragePaths) {
  const root = path.join(paths.dataDirectory, 'recovery');
  await mkdir(root, { recursive: true, mode: 0o700 });
  if ((await lstat(root)).isSymbolicLink() || !isInside(paths.dataDirectory, await realpath(root))) throw new StorageError('UNSAFE_INDEX_PATH', '恢复目录不能通过链接指向其他目录');
  const directory = path.join(root, `${new Date().toISOString().replace(/[:.]/g, '-')}-${randomUUID()}`);
  if (!isInside(paths.dataDirectory, directory)) throw new StorageError('UNSAFE_INDEX_PATH', '恢复目录越界');
  await mkdir(directory, { recursive: true, mode: 0o700 });
  for (const suffix of ['', '-journal', '-wal', '-shm']) {
    const source = `${paths.indexFile}${suffix}`;
    const target = path.join(directory, path.basename(source));
    if (!isInside(paths.dataDirectory, source) || !isInside(directory, target)) throw new StorageError('UNSAFE_INDEX_PATH', '恢复文件路径越界');
    await assertRegularFile(source);
    try { await rename(source, target); }
    catch (error) { if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error; }
  }
  return path.relative(paths.dataDirectory, directory).split(path.sep).join('/');
}

export class SqliteKnowledgeIndex implements IndexPersistence {
  private constructor(
    private readonly db: DatabaseSync,
    public readonly paths: StoragePaths,
    private readonly recovery: IndexStorageStatus['recovery'],
  ) {}

  static async open(vaultPath: string, dataRoot = defaultDataDirectory()) {
    const paths = await storagePaths(vaultPath, dataRoot);
    for (const suffix of ['', '-journal', '-wal', '-shm']) await assertRegularFile(`${paths.indexFile}${suffix}`);
    try { return new SqliteKnowledgeIndex(connect(paths), paths, null); }
    catch (error) {
      if (!isCorrupt(error)) throw error;
      const directory = await quarantine(paths);
      return new SqliteKnowledgeIndex(connect(paths), paths, { reason: 'corrupt', directory });
    }
  }

  status(): IndexStorageStatus {
    const meta = this.db.prepare('SELECT * FROM index_meta WHERE singleton = 1').get()!;
    return {
      engine: 'sqlite', schemaVersion: indexSchemaVersion, projectionVersion: Number(meta.projection_version),
      revision: meta.snapshot_revision as string | null, lastRebuiltAt: meta.built_at as string | null,
      recovery: this.recovery,
    };
  }

  replace(snapshot: IndexSnapshot): void {
    const db = this.db;
    db.exec('BEGIN IMMEDIATE');
    try {
      db.exec('DELETE FROM edge_origins; DELETE FROM edges; DELETE FROM nodes; DELETE FROM diagnostics;');
      const note = db.prepare('INSERT INTO nodes(id, file_path, content_revision, title, kind, summary, markdown, demo, project_status, project_graph_type) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
      const project = db.prepare('INSERT INTO node_projects(node_id, ordinal, project_id) VALUES (?, ?, ?)');
      const tag = db.prepare('INSERT INTO node_tags(node_id, ordinal, tag) VALUES (?, ?, ?)');
      const location = db.prepare('INSERT INTO locations(node_id, lat, lng, precision) VALUES (?, ?, ?, ?)');
      const revisions = new Map<string, string>();
      for (const { node, markdown } of snapshot.notes) {
        note.run(node.id, node.filePath, node.revision, node.title, node.kind, node.summary, markdown, Number(node.demo), node.projectStatus ?? 'active', node.graphType ?? null);
        node.projectIds.forEach((id, ordinal) => project.run(node.id, ordinal, id));
        node.tags.forEach((value, ordinal) => tag.run(node.id, ordinal, value));
        if (node.location) location.run(node.id, node.location.lat, node.location.lng, node.location.precision);
        revisions.set(node.id, node.revision);
      }
      const edge = db.prepare('INSERT INTO edges(id, source_id, target_id, type, status, reason) VALUES (?, ?, ?, ?, ?, ?)');
      const origin = db.prepare('INSERT INTO edge_origins(edge_id, ordinal, node_id, content_revision) VALUES (?, ?, ?, ?)');
      for (const item of snapshot.edges) {
        edge.run(item.id, item.source, item.target, item.type, item.status, item.reason);
        item.evidenceIds.forEach((id, ordinal) => origin.run(item.id, ordinal, id, revisions.get(id) ?? ''));
      }
      const diagnostic = db.prepare('INSERT INTO diagnostics(ordinal, file_path, message) VALUES (?, ?, ?)');
      snapshot.diagnostics.forEach((item, ordinal) => diagnostic.run(ordinal, item.filePath, item.message));
      db.prepare('UPDATE index_meta SET projection_version = ?, snapshot_revision = ?, built_at = ? WHERE singleton = 1')
        .run(indexProjectionVersion, snapshot.revision, new Date().toISOString());
      db.exec('COMMIT');
    } catch (error) {
      if (db.isTransaction) db.exec('ROLLBACK');
      throw error;
    }
  }

  /** Offline inspection; startup reconciles files before serving any data. */
  readSnapshot(): IndexSnapshot | null {
    this.db.exec('BEGIN DEFERRED');
    try {
      const snapshot = this.readSnapshotRows();
      this.db.exec('COMMIT');
      return snapshot;
    } catch (error) {
      if (this.db.isTransaction) this.db.exec('ROLLBACK');
      throw error;
    }
  }

  private readSnapshotRows(): IndexSnapshot | null {
    const status = this.status();
    if (status.projectionVersion !== indexProjectionVersion) throw new StorageError('PROJECTION_MISMATCH', '投影算法版本变化，请从知识文件全量重建。');
    if (!status.revision) return null;
    const notes = new Map<string, { node: KnowledgeNode; markdown: string }>();
    for (const row of this.db.prepare('SELECT * FROM nodes ORDER BY id').all()) {
      const node: KnowledgeNode = {
        id: String(row.id), filePath: String(row.file_path), revision: String(row.content_revision),
        title: String(row.title), kind: row.kind as KnowledgeNode['kind'], summary: String(row.summary),
        demo: Boolean(row.demo), projectIds: [], tags: [],
        ...(row.kind === 'project' ? { projectStatus: row.project_status as KnowledgeNode['projectStatus'] } : {}),
        ...(row.project_graph_type !== null ? { graphType: row.project_graph_type as KnowledgeNode['graphType'] } : {}),
      };
      notes.set(node.id, { node, markdown: String(row.markdown) });
    }
    for (const row of this.db.prepare('SELECT * FROM node_projects ORDER BY node_id, ordinal').all()) notes.get(String(row.node_id))!.node.projectIds.push(String(row.project_id));
    for (const row of this.db.prepare('SELECT * FROM node_tags ORDER BY node_id, ordinal').all()) notes.get(String(row.node_id))!.node.tags.push(String(row.tag));
    for (const row of this.db.prepare('SELECT * FROM locations').all()) notes.get(String(row.node_id))!.node.location = {
      lat: Number(row.lat), lng: Number(row.lng), precision: row.precision as NonNullable<KnowledgeNode['location']>['precision'],
    };
    const edges = new Map<string, KnowledgeEdge>();
    for (const row of this.db.prepare('SELECT * FROM edges ORDER BY id').all()) edges.set(String(row.id), {
      id: String(row.id), source: String(row.source_id), target: String(row.target_id),
      type: row.type as KnowledgeEdge['type'], status: row.status as KnowledgeEdge['status'], reason: String(row.reason), evidenceIds: [],
    });
    for (const row of this.db.prepare('SELECT * FROM edge_origins ORDER BY edge_id, ordinal').all()) edges.get(String(row.edge_id))!.evidenceIds.push(String(row.node_id));
    const diagnostics = this.db.prepare('SELECT * FROM diagnostics ORDER BY ordinal').all().map(row => ({ filePath: String(row.file_path), message: String(row.message) }));
    return { notes: [...notes.values()], edges: [...edges.values()], diagnostics, revision: status.revision };
  }

  close() { if (this.db.isOpen) this.db.close(); }
}
