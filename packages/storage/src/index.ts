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
    // One serialized writer; rollback journal keeps offline recovery simple.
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
    this.writeTransaction(() => {
      this.db.exec('DELETE FROM edge_origins; DELETE FROM edges; DELETE FROM nodes; DELETE FROM diagnostics;');
      this.writeNotes(snapshot.notes);
      this.writeEdges(snapshot.edges);
      const revisions = new Map(snapshot.notes.map(({ node }) => [node.id, node.revision]));
      const origins = this.db.prepare('INSERT INTO edge_origins(edge_id, ordinal, node_id, content_revision) VALUES (?, ?, ?, ?)');
      for (const edge of snapshot.edges) {
        edge.evidenceIds.forEach((id, ordinal) => origins.run(edge.id, ordinal, id, revisions.get(id) ?? ''));
      }
      this.writeDiagnostics(snapshot.diagnostics);
      this.writeRevision(snapshot.revision);
    });
  }

  update(previous: IndexSnapshot, snapshot: IndexSnapshot): void {
    this.writeTransaction(() => {
      const status = this.status();
      if (status.projectionVersion !== indexProjectionVersion) {
        throw new StorageError('PROJECTION_MISMATCH', '投影算法版本变化，请从知识文件全量重建。');
      }
      if (status.revision === snapshot.revision) return;
      if (status.revision !== previous.revision) {
        throw new StorageError('INDEX_BASE_MISMATCH', '索引已被其他进程更新，请从知识文件重新索引。');
      }
      const db = this.db;
      const oldNotes = new Map(previous.notes.map(note => [note.node.id, note]));
      const notes = new Map(snapshot.notes.map(note => [note.node.id, note]));
      const oldEdges = new Map(previous.edges.map(edge => [edge.id, edge]));
      const edges = new Map(snapshot.edges.map(edge => [edge.id, edge]));
      const changedNotes = snapshot.notes.filter(({ node }) => {
        const old = oldNotes.get(node.id)?.node;
        return old?.filePath !== node.filePath || old.revision !== node.revision;
      });
      const changedEdges: KnowledgeEdge[] = [];
      const newOrigins: { edge: string; ordinal: number; id: string; revision: string }[] = [];

      const removeEdge = db.prepare('DELETE FROM edges WHERE id = ?');
      for (const id of oldEdges.keys()) {
        if (!edges.has(id)) removeEdge.run(id);
      }
      const removeOrigin = db.prepare('DELETE FROM edge_origins WHERE edge_id = ? AND ordinal = ?');
      for (const edge of snapshot.edges) {
        const old = oldEdges.get(edge.id);
        if (!old || old.source !== edge.source || old.target !== edge.target || old.type !== edge.type
          || old.status !== edge.status || old.reason !== edge.reason) changedEdges.push(edge);
        const oldEvidence = old?.evidenceIds ?? [];
        for (let ordinal = 0; ordinal < Math.max(oldEvidence.length, edge.evidenceIds.length); ordinal++) {
          const before = oldEvidence[ordinal];
          const id = edge.evidenceIds[ordinal];
          const revision = id === undefined ? undefined : notes.get(id)?.node.revision;
          if (id === before && revision === oldNotes.get(before)?.node.revision) continue;
          // Release the composite FK before updating the declaring note's revision.
          if (before !== undefined) removeOrigin.run(edge.id, ordinal);
          if (id !== undefined) newOrigins.push({ edge: edge.id, ordinal, id, revision: revision ?? '' });
        }
      }

      const removeNote = db.prepare('DELETE FROM nodes WHERE id = ?');
      for (const id of oldNotes.keys()) {
        if (!notes.has(id)) removeNote.run(id);
      }
      const releasePath = db.prepare("UPDATE nodes SET file_path = '/' || id WHERE id = ?");
      for (const { node } of changedNotes) {
        const old = oldNotes.get(node.id)?.node;
        // Stored paths are relative. Release moved paths together so a batch
        // can swap two files without violating the UNIQUE path constraint.
        if (old && old.filePath !== node.filePath) releasePath.run(node.id);
      }
      this.writeNotes(changedNotes, oldNotes);
      this.writeEdges(changedEdges);
      const insertOrigin = db.prepare('INSERT INTO edge_origins(edge_id, ordinal, node_id, content_revision) VALUES (?, ?, ?, ?)');
      for (const origin of newOrigins) insertOrigin.run(origin.edge, origin.ordinal, origin.id, origin.revision);
      this.writeDiagnostics(snapshot.diagnostics, previous.diagnostics);
      this.writeRevision(snapshot.revision);
    });
  }

  private writeTransaction(write: () => void) {
    const db = this.db;
    db.exec('BEGIN IMMEDIATE');
    try {
      write();
      db.exec('COMMIT');
    } catch (error) {
      if (db.isTransaction) db.exec('ROLLBACK');
      throw error;
    }
  }

  private writeNotes(notes: IndexSnapshot['notes'], previous = new Map<string, IndexSnapshot['notes'][number]>()) {
    if (!notes.length) return;
    const db = this.db;
    const note = db.prepare(`INSERT INTO nodes(id, file_path, content_revision, title, kind, summary, markdown, demo, project_status, project_graph_type)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET
      file_path=excluded.file_path, content_revision=excluded.content_revision, title=excluded.title, kind=excluded.kind,
      summary=excluded.summary, markdown=excluded.markdown, demo=excluded.demo, project_status=excluded.project_status,
      project_graph_type=excluded.project_graph_type`);
    const project = db.prepare('INSERT INTO node_projects(node_id, ordinal, project_id) VALUES (?, ?, ?)');
    const tag = db.prepare('INSERT INTO node_tags(node_id, ordinal, tag) VALUES (?, ?, ?)');
    const location = db.prepare('INSERT INTO locations(node_id, lat, lng, precision) VALUES (?, ?, ?, ?)');
    const removeProjects = db.prepare('DELETE FROM node_projects WHERE node_id = ?');
    const removeTags = db.prepare('DELETE FROM node_tags WHERE node_id = ?');
    const removeLocation = db.prepare('DELETE FROM locations WHERE node_id = ?');
    for (const { node, markdown } of notes) {
      const old = previous.get(node.id)?.node;
      note.run(node.id, node.filePath, node.revision, node.title, node.kind, node.summary, markdown, Number(node.demo), node.projectStatus ?? 'active', node.graphType ?? null);
      if (!old || old.projectIds.length !== node.projectIds.length || node.projectIds.some((id, i) => id !== old.projectIds[i])) {
        if (old) removeProjects.run(node.id);
        node.projectIds.forEach((id, ordinal) => project.run(node.id, ordinal, id));
      }
      if (!old || old.tags.length !== node.tags.length || node.tags.some((value, i) => value !== old.tags[i])) {
        if (old) removeTags.run(node.id);
        node.tags.forEach((value, ordinal) => tag.run(node.id, ordinal, value));
      }
      const before = old?.location;
      const after = node.location;
      if (before?.lat !== after?.lat || before?.lng !== after?.lng || before?.precision !== after?.precision) {
        if (before) removeLocation.run(node.id);
        if (after) location.run(node.id, after.lat, after.lng, after.precision);
      }
    }
  }

  private writeEdges(edges: KnowledgeEdge[]) {
    if (!edges.length) return;
    const statement = this.db.prepare(`INSERT INTO edges(id, source_id, target_id, type, status, reason) VALUES (?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET source_id=excluded.source_id, target_id=excluded.target_id, type=excluded.type,
      status=excluded.status, reason=excluded.reason`);
    for (const edge of edges) statement.run(edge.id, edge.source, edge.target, edge.type, edge.status, edge.reason);
  }

  private writeDiagnostics(diagnostics: IndexSnapshot['diagnostics'], previous: IndexSnapshot['diagnostics'] = []) {
    if (diagnostics.length < previous.length) {
      this.db.prepare('DELETE FROM diagnostics WHERE ordinal >= ?').run(diagnostics.length);
    }
    if (!diagnostics.length) return;
    const statement = this.db.prepare(`INSERT INTO diagnostics(ordinal, file_path, message) VALUES (?, ?, ?)
      ON CONFLICT(ordinal) DO UPDATE SET file_path=excluded.file_path, message=excluded.message`);
    diagnostics.forEach((item, ordinal) => {
      const old = previous[ordinal];
      if (old?.filePath !== item.filePath || old.message !== item.message) statement.run(ordinal, item.filePath, item.message);
    });
  }

  private writeRevision(revision: string) {
    this.db.prepare('UPDATE index_meta SET projection_version = ?, snapshot_revision = ?, built_at = ? WHERE singleton = 1')
      .run(indexProjectionVersion, revision, new Date().toISOString());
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

export { SqliteThreads } from './threads';
export type { StoragePaths } from './paths';
