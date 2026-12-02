import { createHash, randomUUID } from 'node:crypto';
import { chmod, link, lstat, mkdir, open, readFile, readdir, realpath, rename, rm, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { parseDocument, stringify } from 'yaml';
import { metadataSchema, vaultSchemaVersion, type Diagnostic, type MutationReceipt, type ProjectAction, type ProjectGraphType, type ProjectStatus } from '@relatlas/contracts';
import { RelAtlasError } from './errors';

const rootName = '.relatlas-project-operations';
const digest = (raw: string) => createHash('sha256').update(raw).digest('hex');
const inside = (root: string, file: string) => { const rel = path.relative(root, file); return rel !== '..' && !rel.startsWith(`..${path.sep}`) && !path.isAbsolute(rel); };
const errno = (error: unknown) => (error as NodeJS.ErrnoException | null)?.code;
const frontmatter = /^(\uFEFF?)---\r?\n([\s\S]*?)\r?\n---(\r?\n|$)/;

const journalStates = ['prepared', 'publishing', 'file_committed', 'indexed', 'abandoned', 'conflict', 'published_conflict'] as const;
type JournalState = typeof journalStates[number];
type Journal = {
  version: 1 | 2;
  id: string;
  projectId?: string;
  action: ProjectAction | 'create';
  filePath: string;
  expectedRevision?: string;
  revision: string;
  createdAt: string;
  state: JournalState;
  input?: { title: string; graphType: ProjectGraphType };
};

type FileEvidence = { kind: 'missing' | 'other' } | { kind: 'file'; revision: string; projectId?: string };

async function safeFile(vault: string, file: string) {
  if (!inside(vault, file) || !inside(vault, await realpath(path.dirname(file)))) throw new RelAtlasError('UNSAFE_PATH', '项目路径必须在 Vault 内', 403);
  const info = await lstat(file);
  if (!info.isFile()) throw new RelAtlasError('UNSAFE_PATH', '项目必须是普通文件，不能是链接', 403);
  return info;
}

async function operationRoot(vault: string, create: boolean) {
  const directory = path.join(vault, rootName);
  if (create) await mkdir(directory, { recursive: true, mode: 0o700 });
  try {
    if (!(await lstat(directory)).isDirectory() || path.relative(directory, await realpath(directory)) !== '') throw new RelAtlasError('UNSAFE_PATH', '项目操作记录目录不能是链接', 403);
  } catch (error) { if (!create && errno(error) === 'ENOENT') return null; throw error; }
  return directory;
}

async function readJournal(vault: string, directory: string): Promise<Journal | null> {
  const file = path.join(directory, 'operation.json');
  try {
    await safeFile(vault, file);
    const record = JSON.parse(await readFile(file, 'utf8')) as Journal;
    if (!record || ![1, 2].includes(record.version) || typeof record.filePath !== 'string' || record.id !== path.basename(directory)
      || !journalStates.includes(record.state) || !['archive', 'delete', 'restore', 'create'].includes(record.action)) {
      throw new Error('invalid operation record');
    }
    return record;
  } catch (error) {
    if (errno(error) === 'ENOENT') return null;
    if (error instanceof RelAtlasError) throw error;
    const operationId = path.basename(directory);
    throw new RelAtlasError('RECOVERY_REQUIRED', `无法读取操作记录 ${operationId}，请核对恢复资料`, 503,
      { operationId, fileEffect: 'unknown', projection: 'unknown', recoveryPath: `${rootName}/${operationId}`, recoveryRequired: true });
  }
}

async function saveJournal(directory: string, record: Journal, state: JournalState) {
  const staged = path.join(directory, `${randomUUID()}.json.tmp`);
  await writeFile(staged, JSON.stringify({ ...record, state }, null, 2), { encoding: 'utf8', flag: 'wx' });
  try { await rename(staged, path.join(directory, 'operation.json')); }
  catch (error) { await rm(staged, { force: true }).catch(() => {}); throw error; }
  record.state = state;
}

function recordReceipt(record: Journal, fileEffect: MutationReceipt['fileEffect']): MutationReceipt {
  return {
    operationId: record.id, projectId: record.projectId, recoveryPath: `${rootName}/${record.id}`,
    fileEffect, candidateRevision: record.revision,
    projection: fileEffect === 'published' ? 'pending' : fileEffect === 'not_applied' ? 'unchanged' : 'unknown',
  };
}

function recoveryError(record: Journal, message: string, options?: Partial<MutationReceipt>) {
  return new RelAtlasError('RECOVERY_REQUIRED', message, 503,
    { ...recordReceipt(record, 'unknown'), recoveryRequired: true, ...options });
}

function fileError(error: unknown, receipt: MutationReceipt): RelAtlasError {
  if (error instanceof RelAtlasError) return new RelAtlasError(error.code, error.message, error.statusCode, { ...receipt, ...error.receipt });
  switch (errno(error)) {
    case 'EXDEV': return new RelAtlasError('FILESYSTEM_CROSS_DEVICE', '项目发布或捕获不能跨文件系统，未改用覆盖写入。', 500, receipt);
    case 'ENOTSUP':
    case 'EOPNOTSUPP':
    case 'ENOSYS': return new RelAtlasError('FILESYSTEM_UNSUPPORTED', '文件系统不支持所需的安全发布或捕获操作，未改用覆盖写入。', 500, receipt);
    case 'EPERM':
    case 'EACCES': return new RelAtlasError('FILESYSTEM_PERMISSION_DENIED', '文件系统拒绝项目文件操作，请检查权限或挂载策略。', 500, receipt);
    case 'EEXIST':
    case 'ENOENT': return new RelAtlasError('REVISION_CONFLICT', '项目路径发生变化，未覆盖其他文件。', 409, { ...receipt, conflict: true });
    default: return new RelAtlasError('FILESYSTEM_WRITE_FAILED', '项目文件操作失败，请依据写入结果和恢复资料核对。', 500, receipt);
  }
}

async function readEvidence(vault: string, file: string): Promise<FileEvidence> {
  if (!inside(vault, file)) throw new RelAtlasError('UNSAFE_PATH', '操作记录路径越界', 403);
  try {
    if (!(await lstat(file)).isFile() || !inside(vault, await realpath(path.dirname(file)))) return { kind: 'other' };
    const raw = await readFile(file, 'utf8');
    const body = frontmatter.exec(raw)?.[2];
    const doc = body === undefined ? undefined : parseDocument(body);
    const meta = doc && !doc.errors.length ? metadataSchema.safeParse(doc.toJS()) : undefined;
    return { kind: 'file', revision: digest(raw), projectId: meta?.success && meta.data.type === 'project' ? meta.data.relatlas_id : undefined };
  } catch (error) {
    if (errno(error) === 'ENOENT') return { kind: 'missing' };
    throw error;
  }
}

/** Only scan for a moved project on the unusual path where captured evidence exists. */
async function findProjectEvidence(vault: string, id: string, oldPath: string) {
  const matches: Extract<FileEvidence, { kind: 'file' }>[] = [];
  async function walk(directory: string) {
    for (const item of await readdir(directory, { withFileTypes: true })) {
      if (item.isSymbolicLink() || item.name.startsWith('.')) continue;
      const file = path.join(directory, item.name);
      if (item.isDirectory()) {
        try { await walk(file); }
        catch (error) { if (errno(error) !== 'ENOENT') throw error; }
      } else if (item.isFile() && file !== oldPath && /\.md$/i.test(item.name)) {
        const candidate = await readEvidence(vault, file);
        if (candidate.kind === 'file' && candidate.projectId === id) matches.push(candidate);
      }
      if (matches.length > 1) return;
    }
  }
  await walk(vault);
  return matches.length === 1 ? matches[0] : undefined;
}

/** Reconcile interrupted status writes without changing canonical files or restoring over external edits. */
export async function checkProjectRecovery(vaultPath: string, settleRecords = true): Promise<Diagnostic[]> {
  const diagnostics: Diagnostic[] = [];
  const vault = await realpath(vaultPath);
  const root = await operationRoot(vault, false);
  if (!root) return diagnostics;
  for (const entry of await readdir(root, { withFileTypes: true })) {
    if (!entry.isDirectory() || entry.isSymbolicLink()) continue;
    // Keyed creation reserves a new path and cannot remove an existing project.
    // Its record is reconciled when the same request is queried, not during every scan.
    if (entry.name.startsWith('create-')) continue;
    const directory = path.join(root, entry.name);
    const record = await readJournal(vault, directory);
    if (!record || record.action === 'create' || record.state !== 'prepared') continue;
    const target = path.resolve(vault, record.filePath);
    const current = await readEvidence(vault, target);
    const captured = await readEvidence(vault, path.join(directory, 'captured.md'));
    let projectId = record.projectId ?? (captured.kind === 'file' ? captured.projectId : undefined);
    if (!projectId) {
      const before = await readEvidence(vault, path.join(directory, 'before.md'));
      projectId = before.kind === 'file' ? before.projectId : undefined;
    }
    const recordPath = `${rootName}/${record.id}`;
    const captureChanged = captured.kind === 'file' && !!record.expectedRevision && captured.revision !== record.expectedRevision;
    const settle = async (state: JournalState) => {
      if (!settleRecords) return;
      if (captureChanged) diagnostics.push({ filePath: `${recordPath}/captured.md`, message: '捕获的旧文件与操作前版本不同，已保留，请核对外部编辑。' });
      try { await saveJournal(directory, record, state); }
      catch {
        // File evidence is conclusive. A journal update failure should not hide a readable project.
        diagnostics.push({ filePath: `${recordPath}/operation.json`, message: '已核对项目文件，但未能更新操作记录。下次重建将重新核对。' });
      }
    };
    if (current.kind === 'file' && projectId && current.projectId === projectId && current.revision === record.revision) {
      await settle(captureChanged ? 'published_conflict' : 'file_committed');
    } else if (captured.kind === 'missing') {
      // No capture survives. No need to restore an old path if the editor moved it.
      await settle('abandoned');
    } else if (current.kind === 'file' && projectId && current.projectId === projectId) {
      // The project survived at this path, but intervening writes cannot be attributed.
      await settle('conflict');
    } else {
      const moved = projectId ? await findProjectEvidence(vault, projectId, target) : undefined;
      if (!moved) throw recoveryError(record,
        `项目恢复待处理，请核对 ${rootName}/${entry.name}/captured.md 或 before.md 与原路径 ${record.filePath}，不要覆盖已有文件。`,
        { projectId, currentRevision: current.kind === 'file' ? current.revision : undefined });
      if (moved.revision === record.revision) await settle(captureChanged ? 'published_conflict' : 'file_committed');
      else await settle('conflict');
    }
  }
  return diagnostics;
}

type CreateResult = { id: string; receipt: MutationReceipt; finish?: (state: 'indexed') => Promise<void> };

export async function writeNewProject(vaultPath: string, title: string, graphType: ProjectGraphType, requestId?: string): Promise<CreateResult> {
  try { return await publishNewProject(vaultPath, title, graphType, requestId); }
  catch (error) {
    if (error instanceof RelAtlasError && error.receipt) throw error;
    // Failure to inspect an existing key does not prove that an earlier attempt did not publish.
    throw fileError(error, requestId
      ? { operationId: `create-${requestId.toLowerCase()}`, fileEffect: 'unknown', projection: 'unknown' }
      : { fileEffect: 'not_applied', projection: 'unchanged' });
  }
}

async function publishNewProject(vaultPath: string, title: string, graphType: ProjectGraphType, requestId?: string): Promise<CreateResult> {
  const vault = await realpath(vaultPath);
  let id = `project-${randomUUID()}`;
  const operationId = requestId === undefined ? undefined : `create-${requestId.toLowerCase()}`;
  let directory: string | undefined, record: Journal | null = null;
  if (operationId) {
    const root = (await operationRoot(vault, true))!;
    directory = path.join(root, operationId);
    if (path.dirname(directory) !== root) throw new RelAtlasError('INVALID_INPUT', '无效的项目创建请求 ID');
    await mkdir(directory, { recursive: true, mode: 0o700 });
    if (!(await lstat(directory)).isDirectory() || path.relative(directory, await realpath(directory)) !== '') {
      throw new RelAtlasError('UNSAFE_PATH', '项目创建记录目录不能是链接', 403);
    }
    record = await readJournal(vault, directory);
    if (record) {
      if (record.action !== 'create' || !record.projectId || !record.input) throw recoveryError(record, '无法识别项目创建操作记录。');
      if (record.input.title !== title || record.input.graphType !== graphType) {
        throw new RelAtlasError('IDEMPOTENCY_CONFLICT', '同一个请求 ID 已用于其他项目创建参数。', 409,
          { operationId, fileEffect: 'not_applied', projection: 'unchanged', conflict: true });
      }
      id = record.projectId;
      if (record.state === 'file_committed' || record.state === 'indexed') {
        return { id, receipt: { ...recordReceipt(record, 'published'), replayed: true }, finish: (state: 'indexed') => saveJournal(directory!, record!, state) };
      }
      if (record.state === 'publishing') {
        const target = path.resolve(vault, record.filePath);
        let observed: Extract<FileEvidence, { kind: 'file' }> | undefined;
        try {
          const current = await readEvidence(vault, target);
          observed = current.kind === 'file' && current.projectId === id ? current : await findProjectEvidence(vault, id, target);
        } catch (error) {
          throw fileError(error, { ...recordReceipt(record, 'unknown'), replayed: true });
        }
        if (!observed || observed.revision !== record.revision) throw recoveryError(record, '无法确认该创建操作是否发布过，不会重复创建，请先核对项目。',
          { currentRevision: observed?.revision, replayed: true });
        const receipt: MutationReceipt = { ...recordReceipt(record, 'published'), currentRevision: observed.revision, replayed: true };
        try { await saveJournal(directory, record, 'file_committed'); }
        catch { receipt.journalPending = true; }
        return { id, receipt, finish: (state: 'indexed') => saveJournal(directory!, record!, state) };
      }
      if (record.state !== 'prepared' && record.state !== 'abandoned') throw recoveryError(record, '项目创建记录需人工核对，不会重复创建。');
    }
  }
  const targetDirectory = path.join(vault, 'Projects');
  const filePath = `Projects/${id}.md`;
  const target = path.resolve(vault, filePath);
  if (path.dirname(target) !== targetDirectory) throw new RelAtlasError('UNSAFE_PATH', '项目创建记录的路径不安全', 403);
  const yaml = stringify({
    relatlas_schema: vaultSchemaVersion, relatlas_id: id, title, type: 'project',
    projects: [], project_status: 'active', project_graph_type: graphType,
  });
  const candidate = `---\n${yaml}---\n`;
  const revision = digest(candidate);
  const finish = (state: 'indexed') => saveJournal(directory!, record!, state);
  const receipt: MutationReceipt = {
    operationId, projectId: id, candidateRevision: revision,
    recoveryPath: operationId ? `${rootName}/${operationId}` : undefined,
    fileEffect: 'not_applied', projection: 'unchanged',
  };
  const stage = path.join(targetDirectory, `.${id}.${randomUUID()}.tmp`);
  let stagingCreated = false, publishing = false, failure: unknown;
  try {
    if (directory && !record) {
      record = { version: 2, id: operationId!, projectId: id, action: 'create', filePath, revision,
        state: 'prepared', createdAt: new Date().toISOString(), input: { title, graphType } };
      await saveJournal(directory, record, 'prepared');
    }
    await mkdir(targetDirectory, { recursive: true });
    if (!(await lstat(targetDirectory)).isDirectory() || path.relative(targetDirectory, await realpath(targetDirectory)) !== '') {
      throw new RelAtlasError('UNSAFE_PATH', '项目目录必须位于 Vault 内部，不能是链接', 403);
    }
    const staged = await open(stage, 'wx');
    stagingCreated = true;
    try { await staged.writeFile(candidate, 'utf8'); }
    finally { await staged.close(); }
    if (directory && record) await saveJournal(directory, record, 'publishing');
    publishing = true;
    await link(stage, target);
    Object.assign(receipt, { fileEffect: 'published', projection: 'pending', currentRevision: revision });
    if (directory && record) {
      try { await saveJournal(directory, record, 'file_committed'); }
      catch { receipt.journalPending = true; }
    }
  } catch (error) {
    failure = error;
    if (publishing && directory && record) {
      try { await saveJournal(directory, record, 'abandoned'); }
      catch { receipt.journalPending = true; }
    }
  } finally {
    if (stagingCreated) {
      try { await rm(stage, { force: true }); }
      catch { receipt.cleanupPending = true; }
    }
  }
  if (failure) throw fileError(failure, receipt);
  return { id, receipt, finish: directory ? finish : undefined };
}

export async function writeProjectStatus(vaultPath: string, filePath: string, expectedRevision: string, status: ProjectStatus, action: ProjectAction, projectId: string) {
  const initialReceipt: MutationReceipt = { projectId, fileEffect: 'not_applied', projection: 'unchanged' };
  let vault: string, file: string, before: string, root: string;
  try {
    vault = await realpath(vaultPath);
    file = path.resolve(vault, filePath);
    await safeFile(vault, file);
    before = await readFile(file, 'utf8');
    root = (await operationRoot(vault, true))!;
  } catch (error) { throw fileError(error, initialReceipt); }
  if (digest(before) !== expectedRevision) throw new RelAtlasError('REVISION_CONFLICT', '项目已被修改，请重新读取后重试', 409,
    { ...initialReceipt, conflict: true, currentRevision: digest(before) });
  const match = frontmatter.exec(before)!;
  const doc = parseDocument(match[2]);
  doc.set('relatlas_schema', 2);
  doc.set('project_status', status);
  const eol = before.includes('\r\n') ? '\r\n' : '\n';
  const yaml = doc.toString().replace(/\r?\n/g, eol);
  const after = `${match[1]}---${eol}${yaml}---${match[3]}${before.slice(match[0].length)}`;
  const id = randomUUID();
  const directory = path.join(root, id);
  const record: Journal = { version: 2, id, projectId, action, filePath, expectedRevision, revision: digest(after), createdAt: new Date().toISOString(), state: 'prepared' };
  const receipt = recordReceipt(record, 'not_applied');
  const save = (state: JournalState) => saveJournal(directory, record, state);
  const stage = path.join(directory, 'after.md');
  const captured = path.join(directory, 'captured.md');
  let captureStarted = false;
  try {
    await mkdir(directory, { mode: 0o700 });
    await writeFile(path.join(directory, 'before.md'), before, { flag: 'wx', mode: 0o600 });
    await writeFile(stage, after, { flag: 'wx', mode: 0o600 });
    await save('prepared');
    // Fail before capture if the current filesystem cannot publish without overwriting.
    const probe = path.join(path.dirname(file), `.relatlas-project-probe-${id}`);
    if (!inside(vault, await realpath(path.dirname(probe)))) throw new RelAtlasError('UNSAFE_PATH', '项目目录发生变化', 403);
    await link(stage, probe);
    await unlink(probe);
    await safeFile(vault, file);
    await rename(file, captured);
    captureStarted = true;
    const original = await safeFile(vault, captured);
    if (digest(await readFile(captured, 'utf8')) !== expectedRevision) throw new RelAtlasError('REVISION_CONFLICT', '捕获项目文件时检测到外部修改', 409,
      { ...receipt, conflict: true });
    // The published inode belongs to the candidate; copy the original access mode explicitly.
    if (process.platform !== 'win32') await chmod(stage, original.mode & 0o777);
    if (!inside(vault, await realpath(path.dirname(file)))) throw new RelAtlasError('UNSAFE_PATH', '项目目录发生变化', 403);
    await link(stage, file);
    Object.assign(receipt, { fileEffect: 'published', projection: 'pending', currentRevision: record.revision });
    try { await unlink(stage); }
    catch { receipt.cleanupPending = true; }
    if (digest(await readFile(captured, 'utf8')) !== expectedRevision) throw new RelAtlasError('REVISION_CONFLICT',
      '项目文件已发布，但外部编辑器仍在写入旧文件；请根据 captured.md 人工合并。', 409, { ...receipt, conflict: true });
    try { await save('file_committed'); }
    catch { receipt.journalPending = true; }
  } catch (error) {
    if (receipt.fileEffect === 'published') {
      if (error instanceof RelAtlasError && error.receipt?.conflict) receipt.conflict = true;
      try { await save(receipt.conflict ? 'published_conflict' : 'file_committed'); }
      catch { receipt.journalPending = true; }
    } else if (captureStarted) {
      try { await link(captured, file); } catch { /* Preserve the captured version without overwriting. */ }
      let observed: FileEvidence;
      try { observed = await readEvidence(vault, file); }
      catch {
        throw recoveryError(record, `无法确认原项目是否已恢复，请核对 ${receipt.recoveryPath}。`,
          { ...receipt, recoveryRequired: true });
      }
      if (observed.kind === 'file') receipt.currentRevision = observed.revision;
      if (observed.kind !== 'file' || observed.projectId !== projectId) {
        if (errno(error) === 'EEXIST') throw fileError(error, { ...receipt, recoveryRequired: true });
        throw recoveryError(record, `原项目文件需要恢复，请核对 ${receipt.recoveryPath}，不要覆盖其他文件。`,
          { ...receipt, recoveryRequired: true, conflict: observed.kind !== 'missing' });
      }
      try { await save('conflict'); } catch { receipt.journalPending = true; }
    } else if (record.state === 'prepared') {
      try { await save('abandoned'); } catch { receipt.journalPending = true; }
    }
    throw fileError(error, receipt);
  }
  return { id, revision: record.revision, recoveryPath: receipt.recoveryPath!, finish: save, receipt };
}
