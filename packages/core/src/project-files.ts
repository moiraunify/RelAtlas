import { createHash, randomUUID } from 'node:crypto';
import { link, lstat, mkdir, open, readFile, readdir, realpath, rename, rm, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { parseDocument, stringify } from 'yaml';
import { vaultSchemaVersion, type ProjectAction, type ProjectGraphType, type ProjectStatus } from '@relatlas/contracts';
import { RelAtlasError } from './errors';

const rootName = '.relatlas-project-operations';
const digest = (raw: string) => createHash('sha256').update(raw).digest('hex');
const inside = (root: string, file: string) => { const rel = path.relative(root, file); return rel !== '..' && !rel.startsWith(`..${path.sep}`) && !path.isAbsolute(rel); };

async function safeFile(vault: string, file: string) {
  if (!inside(vault, file) || !inside(vault, await realpath(path.dirname(file)))) throw new RelAtlasError('UNSAFE_PATH', '项目路径必须在 Vault 内', 403);
  if (!(await lstat(file)).isFile()) throw new RelAtlasError('UNSAFE_PATH', '项目必须是普通文件，不能是链接', 403);
}

async function operationRoot(vault: string, create: boolean) {
  const directory = path.join(vault, rootName);
  if (create) await mkdir(directory, { recursive: true, mode: 0o700 });
  try {
    if ((await lstat(directory)).isSymbolicLink() || path.relative(directory, await realpath(directory)) !== '') throw new RelAtlasError('UNSAFE_PATH', '项目操作记录目录不能是链接', 403);
  } catch (error) { if (!create && (error as NodeJS.ErrnoException).code === 'ENOENT') return null; throw error; }
  return directory;
}

/** An interrupted capture must not silently make a project disappear on startup. */
export async function checkProjectRecovery(vaultPath: string) {
  const vault = await realpath(vaultPath);
  const root = await operationRoot(vault, false);
  if (!root) return;
  for (const entry of await readdir(root, { withFileTypes: true })) {
    if (!entry.isDirectory() || entry.isSymbolicLink()) continue;
    const journal = path.join(root, entry.name, 'operation.json');
    let record: { state: string; filePath: string };
    try { await safeFile(vault, journal); record = JSON.parse(await readFile(journal, 'utf8')); }
    catch (error) { if ((error as NodeJS.ErrnoException).code === 'ENOENT') continue; throw error; }
    if (record.state !== 'prepared') continue;
    const file = path.resolve(vault, record.filePath);
    if (!inside(vault, file)) throw new RelAtlasError('UNSAFE_PATH', '操作记录路径越界', 403);
    try { await lstat(file); }
    catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') throw new RelAtlasError('RECOVERY_REQUIRED', `项目操作中断；请从 ${rootName}/${entry.name}/captured.md 或 before.md 恢复 ${record.filePath}，再重新索引。`, 503);
      throw error;
    }
  }
}

export async function writeNewProject(vaultPath: string, title: string, graphType: ProjectGraphType) {
  const vault = await realpath(vaultPath);
  const directory = path.join(vault, 'Projects');
  await mkdir(directory, { recursive: true });
  if (!(await lstat(directory)).isDirectory() || path.relative(directory, await realpath(directory)) !== '') {
    throw new RelAtlasError('UNSAFE_PATH', '项目目录必须位于 Vault 内部，不能是链接', 403);
  }
  const id = `project-${randomUUID()}`;
  const stage = path.join(directory, `.${id}.tmp`);
  const yaml = stringify({
    relatlas_schema: vaultSchemaVersion, relatlas_id: id, title, type: 'project',
    projects: [], project_status: 'active', project_graph_type: graphType,
  });
  const staged = await open(stage, 'wx');
  try {
    try { await staged.writeFile(`---\n${yaml}---\n`, 'utf8'); }
    finally { await staged.close(); }
    await link(stage, path.join(directory, `${id}.md`)); // Publish a complete file without replacing an existing path.
  } finally {
    await rm(stage, { force: true });
  }
  return id;
}

export async function writeProjectStatus(vaultPath: string, filePath: string, expectedRevision: string, status: ProjectStatus, action: ProjectAction) {
  const vault = await realpath(vaultPath);
  const file = path.resolve(vault, filePath);
  await safeFile(vault, file);
  const before = await readFile(file, 'utf8');
  if (digest(before) !== expectedRevision) throw new RelAtlasError('REVISION_CONFLICT', '项目已被修改，请重新读取后重试', 409);
  const match = /^(\uFEFF?)---\r?\n([\s\S]*?)\r?\n---(\r?\n|$)/.exec(before)!;
  const doc = parseDocument(match[2]);
  doc.set('relatlas_schema', 2);
  doc.set('project_status', status);
  const eol = before.includes('\r\n') ? '\r\n' : '\n';
  const yaml = doc.toString().replace(/\r?\n/g, eol);
  const after = `${match[1]}---${eol}${yaml}---${match[3]}${before.slice(match[0].length)}`;
  const root = (await operationRoot(vault, true))!;
  const id = randomUUID();
  const directory = path.join(root, id);
  await mkdir(directory, { mode: 0o700 });
  const journal = path.join(directory, 'operation.json');
  const record = { version: 1, id, action, filePath, expectedRevision, revision: digest(after), createdAt: new Date().toISOString(), state: 'prepared' };
  const save = async (state: string) => {
    record.state = state;
    const stagedJournal = path.join(directory, `${randomUUID()}.json.tmp`);
    await writeFile(stagedJournal, JSON.stringify(record, null, 2), { encoding: 'utf8', flag: 'wx' });
    await rename(stagedJournal, journal);
  };
  await writeFile(path.join(directory, 'before.md'), before, { flag: 'wx' });
  const stage = path.join(directory, 'after.md');
  const captured = path.join(directory, 'captured.md');
  await writeFile(stage, after, { flag: 'wx' });
  await save('prepared');
  try {
    // Verify publication support before moving the user's file (e.g. FAT/network
    // filesystems may not support hard links at all).
    const probe = path.join(path.dirname(file), `.relatlas-project-probe-${id}`);
    if (!inside(vault, await realpath(path.dirname(probe)))) throw new RelAtlasError('UNSAFE_PATH', '项目目录发生变化', 403);
    await link(stage, probe);
    await unlink(probe);
    await safeFile(vault, file);
    // Capture the actual file atomically. Recheck its bytes after the move, then
    // publish with a no-clobber hard link: an editor creating a new path wins.
    await rename(file, captured);
    await safeFile(vault, captured);
    if (digest(await readFile(captured, 'utf8')) !== expectedRevision) throw new RelAtlasError('REVISION_CONFLICT', '捕获项目文件时检测到外部修改', 409);
    if (!inside(vault, await realpath(path.dirname(file)))) throw new RelAtlasError('UNSAFE_PATH', '项目目录发生变化', 403);
    await link(stage, file);
    await unlink(stage); // Only removes our staging link, not the project.
    if (digest(await readFile(captured, 'utf8')) !== expectedRevision) throw new RelAtlasError('REVISION_CONFLICT', '编辑器仍在写入旧文件；外部版本保留在操作记录 captured.md，请人工合并', 409);
    await save('file_committed');
  } catch (error) {
    // Never overwrite an external editor's replacement during compensation.
    try { await link(captured, file); } catch { /* Existing path wins; captured stays available. */ }
    // Leave 'prepared' if the path is missing so startup demands recovery.
    try { await lstat(file); await save('conflict'); } catch { /* Keep durable prepared record. */ }
    if ((error as NodeJS.ErrnoException).code === 'EEXIST' || (error as NodeJS.ErrnoException).code === 'ENOENT') throw new RelAtlasError('REVISION_CONFLICT', `项目路径已改变；恢复资料：${rootName}/${id}`, 409);
    throw error;
  }
  return { id, revision: record.revision, recoveryPath: `${rootName}/${id}`, finish: save };
}
