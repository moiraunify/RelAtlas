import { createHash } from 'node:crypto';
import { lstatSync } from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { RelAtlasError } from '@relatlas/core';
import type { ChatResult, ChatThread, ChatTurn, ThreadAction, ThreadSummary } from '@relatlas/contracts';
import type { StoragePaths } from './paths';
import { StorageError } from './schema';

const applicationId = 0x524c5254; // RLRT, separate from the rebuildable index.
const schemaV1 = `
  CREATE TABLE schema_migrations (version INTEGER PRIMARY KEY, checksum TEXT NOT NULL, applied_at TEXT NOT NULL) STRICT;
  CREATE TABLE runtime_meta (singleton INTEGER PRIMARY KEY CHECK(singleton=1), vault_key TEXT NOT NULL) STRICT;
  CREATE TABLE threads (
    id TEXT PRIMARY KEY, title TEXT NOT NULL, status TEXT NOT NULL CHECK(status IN ('active','archived')),
    version INTEGER NOT NULL CHECK(version>0), created_at TEXT NOT NULL, updated_at TEXT NOT NULL
  ) STRICT;
  CREATE INDEX threads_by_status ON threads(status, updated_at DESC);
  CREATE TABLE turns (
    position INTEGER PRIMARY KEY, thread_id TEXT NOT NULL REFERENCES threads(id) ON DELETE CASCADE,
    id TEXT NOT NULL, question TEXT NOT NULL, results TEXT NOT NULL CHECK(json_valid(results)),
    created_at TEXT NOT NULL, UNIQUE(thread_id,id)
  ) STRICT;
  CREATE INDEX thread_turns ON turns(thread_id,position);
  CREATE TABLE deleted_threads (id TEXT PRIMARY KEY) STRICT;
`;
const checksum = createHash('sha256').update(schemaV1).digest('hex');
const summaryColumns = 'id,title,status,version,created_at AS createdAt,updated_at AS updatedAt';

function transaction<T>(db: DatabaseSync, action: () => T, write = true): T {
  db.exec(write ? 'BEGIN IMMEDIATE' : 'BEGIN');
  try {
    const value = action();
    db.exec('COMMIT');
    return value;
  } catch (error) {
    if (db.isTransaction) db.exec('ROLLBACK');
    throw error;
  }
}

function checkSchema(db: DatabaseSync, vaultKey?: string) {
  if (db.prepare('PRAGMA application_id').get()?.application_id !== applicationId ||
      db.prepare('PRAGMA user_version').get()?.user_version !== 1 ||
      db.prepare('SELECT count(*) AS count FROM schema_migrations').get()?.count !== 1 ||
      db.prepare('SELECT checksum FROM schema_migrations WHERE version=1').get()?.checksum !== checksum ||
      db.prepare('PRAGMA quick_check').get()?.quick_check !== 'ok' ||
      db.prepare('PRAGMA foreign_key_check').get()) {
    throw new StorageError('INVALID_RUNTIME', '运行库格式不兼容或校验失败，已保留原文件。');
  }
  db.prepare(`SELECT ${summaryColumns} FROM threads LIMIT 0`);
  db.prepare('SELECT position,thread_id,id,question,results,created_at FROM turns LIMIT 0');
  db.prepare('SELECT id FROM deleted_threads LIMIT 0');
  const key = db.prepare('SELECT vault_key FROM runtime_meta WHERE singleton=1').get()?.vault_key;
  if (typeof key !== 'string' || !/^[a-f0-9]{64}$/.test(key) || (vaultKey && key !== vaultKey)) {
    throw new StorageError('VAULT_MISMATCH', '对话历史与当前 Vault 不匹配。');
  }
}

function assertFiles(file: string) {
  for (const suffix of ['', '-journal', '-wal', '-shm']) {
    const info = lstatSync(file + suffix, { throwIfNoEntry: false });
    if (info && (!info.isFile() || info.nlink !== 1)) throw new StorageError('UNSAFE_RUNTIME', '运行库及日志必须为独立普通文件。');
  }
}

export class SqliteThreads {
  private constructor(private readonly db: DatabaseSync) {}

  static open(paths: StoragePaths) {
    const file = path.join(paths.dataDirectory, 'runtime.sqlite');
    assertFiles(file);
    const fresh = !lstatSync(file, { throwIfNoEntry: false });
    const db = new DatabaseSync(file, { allowExtension: false });
    try {
      db.exec('PRAGMA busy_timeout=2000; PRAGMA foreign_keys=ON; PRAGMA synchronous=FULL; PRAGMA secure_delete=ON');
      transaction(db, () => {
        if (fresh && db.prepare('PRAGMA application_id').get()?.application_id === 0 &&
            db.prepare('PRAGMA user_version').get()?.user_version === 0 && !db.prepare('SELECT 1 FROM sqlite_schema').get()) {
          db.exec(schemaV1);
          db.exec(`PRAGMA application_id=${applicationId}; PRAGMA user_version=1`);
          db.prepare('INSERT INTO schema_migrations VALUES (1,?,?)').run(checksum, new Date().toISOString());
          db.prepare('INSERT INTO runtime_meta VALUES (1,?)').run(paths.vaultKey);
        }
        checkSchema(db, paths.vaultKey);
      });
      return new SqliteThreads(db);
    } catch (error) {
      db.close();
      throw error;
    }
  }

  close() { this.db.close(); }

  // Offline, explicit copy after moving a Vault. Never replace existing history or mutate the backup.
  importHistory(source: string) {
    assertFiles(source);
    const old = new DatabaseSync(source, { readOnly: true, allowExtension: false });
    try {
      transaction(old, () => {
        checkSchema(old);
        transaction(this.db, () => {
          for (const table of ['threads', 'turns', 'deleted_threads']) {
            if (this.db.prepare(`SELECT 1 FROM ${table}`).get()) throw new StorageError('NOT_EMPTY', '目标已有对话历史，拒绝覆盖。');
            const read = old.prepare(`SELECT * FROM ${table}`);
            const columns = read.columns();
            const insert = this.db.prepare(`INSERT INTO ${table} VALUES (${columns.map(() => '?').join(',')})`);
            for (const row of read.iterate()) insert.run(...columns.map(({ name }) => row[name]));
          }
        });
      }, false);
    } finally { old.close(); }
  }

  list(status: ThreadSummary['status']) {
    return this.db.prepare(`SELECT ${summaryColumns} FROM threads WHERE status=? ORDER BY updated_at DESC, rowid DESC`)
      .all(status) as ThreadSummary[];
  }

  private summary(id: string) {
    const row = this.db.prepare(`SELECT ${summaryColumns} FROM threads WHERE id=?`).get(id);
    if (!row) throw new RelAtlasError('THREAD_NOT_FOUND', '未找到对话', 404);
    return row as ThreadSummary;
  }

  private detail(id: string): ChatThread {
    const summary = this.summary(id);
    const rows = this.db.prepare('SELECT id,question,results,created_at AS createdAt FROM turns WHERE thread_id=? ORDER BY position').all(id);
    const turns = rows.map(row => ({ ...row, results: JSON.parse(String(row.results)) } as ChatTurn));
    return { ...summary, turns };
  }

  read(id: string) { return transaction(this.db, () => this.detail(id), false); }

  create(id: string) {
    return transaction(this.db, () => {
      if (this.db.prepare('SELECT 1 FROM deleted_threads WHERE id=?').get(id)) {
        throw new RelAtlasError('THREAD_NOT_FOUND', '对话已删除', 404);
      }
      const now = new Date().toISOString();
      const result = this.db.prepare("INSERT INTO threads VALUES (?,'','active',1,?,?) ON CONFLICT(id) DO NOTHING").run(id, now, now);
      return { thread: this.detail(id), replayed: !result.changes };
    });
  }

  append(threadId: string, id: string, question: string, search: () => ChatResult[]) {
    return transaction(this.db, () => {
      const thread = this.summary(threadId);
      const previous = this.db.prepare('SELECT question,results,created_at FROM turns WHERE thread_id=? AND id=?').get(threadId, id);
      if (previous) {
        if (previous.question !== question) throw new RelAtlasError('TURN_CONFLICT', '同一请求不能更改问题。', 409);
        return { thread, turn: { id, question, createdAt: String(previous.created_at), results: JSON.parse(String(previous.results)) as ChatResult[] }, replayed: true };
      }
      if (thread.status === 'archived') throw new RelAtlasError('THREAD_ARCHIVED', '请先恢复对话。', 409);
      const results = search();
      const now = new Date().toISOString();
      this.db.prepare('INSERT INTO turns(thread_id,id,question,results,created_at) VALUES (?,?,?,?,?)')
        .run(threadId, id, question, JSON.stringify(results), now);
      const title = thread.title || Array.from(question.replace(/\s+/g, ' ')).slice(0, 80).join('');
      this.db.prepare('UPDATE threads SET title=?,updated_at=?,version=version+1 WHERE id=?').run(title, now, threadId);
      return { thread: this.summary(threadId), turn: { id, question, createdAt: now, results }, replayed: false };
    });
  }

  mutate(id: string, action: ThreadAction, expectedVersion: number) {
    return transaction(this.db, () => {
      const thread = this.summary(id);
      if (thread.version !== expectedVersion) throw new RelAtlasError('THREAD_CHANGED', '对话已更新，请重新打开。', 409);
      if (action === 'delete') {
        this.db.prepare('DELETE FROM threads WHERE id=?').run(id);
        // Only the UUID survives deletion, so a delayed create cannot resurrect a conversation.
        this.db.prepare('INSERT INTO deleted_threads VALUES (?)').run(id);
        return { deleted: true };
      }
      const next = action === 'archive' ? 'archived' : 'active';
      if (thread.status !== next) {
        this.db.prepare('UPDATE threads SET status=?,updated_at=?,version=version+1 WHERE id=?').run(next, new Date().toISOString(), id);
      }
      return { thread: this.summary(id) };
    });
  }
}
