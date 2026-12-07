import { createHash } from 'node:crypto';
import { lstat, readFile, readdir, realpath } from 'node:fs/promises';
import path from 'node:path';
import { unified } from 'unified';
import remarkParse from 'remark-parse';
import { visit } from 'unist-util-visit';
import { parse as parseYaml } from 'yaml';
import {
  metadataSchema, draftInputSchema, projectCreateSchema, projectMutationSchema,
  type Diagnostic, type DraftInput, type GeographicData, type GraphData, type GraphRevisions,
  type KnowledgeNode, type KnowledgeEdge, type Project, type SearchHit, type GeoMarker, type GeoPath,
  type ProjectStatus, type ProjectAction, type ProjectCreateInput, type ProjectCreateResult,
  type ProjectMutationInput, type ProjectMutationResult, type MutationReceipt, type IndexSync,
} from '@relatlas/contracts';
import { indexProjectionVersion, type IndexPersistence, type IndexSnapshot } from './persistence';
import { RelAtlasError } from './errors';
import { checkProjectRecovery, writeNewDraft, writeNewProject, writeProjectStatus } from './project-files';
export { RelAtlasError } from './errors';

export { indexProjectionVersion, type IndexPersistence, type IndexSnapshot, type IndexStorageStatus } from './persistence';

type ParsedNote = { node: KnowledgeNode; markdown: string; links: string[]; relations: ReturnType<typeof metadataSchema.parse>['relations']; connectToProject: boolean };
type IndexedFile = { revision: string } & ({ parsed: ParsedNote } | { message: string });
type PathChange = { filePath: string; deleted?: boolean };
type DirtyPath = { deleted: boolean; generation: number };
const hash = (value: string) => createHash('sha256').update(value).digest('hex');
const normalized = (value: string) => value.normalize('NFKC').toLowerCase();
const slash = (value: string) => value.split(path.sep).join('/');

export function parseNote(raw: string, filePath: string): ParsedNote {
  return parseFile(raw, filePath, hash(raw));
}

function parseFile(raw: string, filePath: string, revision: string): ParsedNote {
  const match = /^\uFEFF?---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(raw);
  if (!match) throw new Error('缺少 RelAtlas frontmatter；请添加 relatlas_id、title、type。');
  const meta = metadataSchema.parse(parseYaml(match[1]));
  const markdown = raw.slice(match[0].length);
  const links: string[] = [];
  const tree = unified().use(remarkParse).parse(markdown);
  visit(tree, 'text', (node) => {
    for (const item of node.value.matchAll(/\[\[([^\]]+)\]\]/g)) {
      const target = item[1].split('|')[0].split('#')[0].trim();
      if (target) links.push(target);
    }
  });
  visit(tree, 'link', (node) => {
    if (!/^[a-z][a-z\d+.-]*:/i.test(node.url) && /\.md(?:#.*)?$/i.test(node.url)) {
      try { links.push(decodeURIComponent(node.url.split('#')[0])); } catch { /* Invalid URI is not a resolved link. */ }
    }
  });
  return {
    node: {
      id: meta.relatlas_id, title: meta.title, kind: meta.type, projectIds: meta.projects,
      summary: meta.summary, tags: meta.tags, filePath, revision, demo: meta.demo,
      ...(meta.type === 'project' ? { projectStatus: meta.project_status ?? 'active' } : {}),
      ...(meta.project_graph_type ? { graphType: meta.project_graph_type } : {}),
      ...(meta.location ? { location: meta.location } : {}),
    },
    markdown, links, relations: meta.relations, connectToProject: meta.connect_to_project ?? true,
  };
}

function vaultReadFailure(relative: string, cause: unknown) {
  const code = (cause as NodeJS.ErrnoException | undefined)?.code;
  const error = new RelAtlasError('VAULT_READ_FAILED',
    `无法读取 Vault 路径 ${relative}${code ? `（${code}）` : ''}，未提交新快照。请检查文件后重新索引。`, 503);
  error.cause = cause;
  return error;
}

async function markdownFiles(root: string, dir = root): Promise<string[]> {
  const entries = await readdir(dir, { withFileTypes: true }).catch(error => {
    throw vaultReadFailure(slash(path.relative(root, dir)) || '.', error);
  });
  const files: string[] = [];
  for (const entry of entries.sort((a, b) => a.name.localeCompare(b.name))) {
    if (entry.name.startsWith('.') || entry.isSymbolicLink()) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) files.push(...await markdownFiles(root, full));
    else if (entry.isFile() && entry.name.toLowerCase().endsWith('.md')) files.push(full);
  }
  return files;
}

async function indexFile(vault: string, filePath: string, previous: IndexedFile | undefined, changedPath?: DirtyPath): Promise<IndexedFile | undefined> {
  const file = path.join(vault, filePath);
  if (changedPath) {
    const stat = await lstat(file).catch(error => {
      // Only a recorded unlink plus an absent path means delete. An ENOENT while reading is a failed read.
      if (changedPath.deleted && (error as NodeJS.ErrnoException).code === 'ENOENT') return undefined;
      throw vaultReadFailure(filePath, error);
    });
    if (!stat?.isFile()) return undefined;
  }
  const actual = await realpath(file).catch(error => { throw vaultReadFailure(filePath, error); });
  // Full scans do not follow symlinked files or folders. Apply the same rule to watcher events.
  if (path.relative(file, actual) !== '') return undefined;
  const raw = await readFile(actual, 'utf8').catch(error => { throw vaultReadFailure(filePath, error); });
  const revision = hash(raw);
  if (previous?.revision === revision) return previous;
  try { return { revision, parsed: parseFile(raw, filePath, revision) }; }
  catch (error) { return { revision, message: error instanceof Error ? error.message : '无法读取文件' }; }
}

function comparePaths(a: string, b: string) {
  const aa = a.split('/'), bb = b.split('/');
  for (let i = 0; i < Math.min(aa.length, bb.length); i++) {
    const cmp = aa[i].localeCompare(bb[i]) || (aa[i] < bb[i] ? -1 : aa[i] > bb[i] ? 1 : 0);
    if (cmp) return cmp;
  }
  return aa.length - bb.length;
}

export class KnowledgeStore {
  private files = new Map<string, IndexedFile>();
  private dirtyPaths = new Map<string, DirtyPath>();
  private recoveryDiagnostics: Diagnostic[] = [];
  private notes = new Map<string, ParsedNote>();
  private edges: KnowledgeEdge[] = [];
  private diagnostics: Diagnostic[] = [];
  private revision = '';
  private views = projectViews(new Map(), [], '');
  private reloadQueue: Promise<void> = Promise.resolve();
  private indexGeneration = 0;
  private indexedGeneration = 0;
  private fullRebuildGeneration = 0;
  private recoveryGeneration = 0;
  private indexError?: NonNullable<IndexSync['error']>;
  constructor(public readonly vaultPath: string, private readonly index?: IndexPersistence) {}

  reload(): Promise<void> {
    return this.enqueue(() => this.rebuild('full'));
  }

  markPathsDirty(changes: readonly PathChange[]) {
    for (const change of changes) {
      const filePath = slash(path.normalize(change.filePath));
      if (path.isAbsolute(filePath) || filePath.split('/').some(part => part.startsWith('.')) || !/\.md$/i.test(filePath)) continue;
      this.dirtyPaths.set(filePath, { deleted: change.deleted ?? false, generation: ++this.indexGeneration });
    }
  }

  refreshPaths(changes: readonly PathChange[] = []): Promise<void> {
    this.markPathsDirty(changes);
    return this.enqueue(() => this.rebuild('dirty'));
  }

  private enqueue<T>(work: () => Promise<T>): Promise<T> {
    const operation = this.reloadQueue.then(work);
    this.reloadQueue = operation.then(() => {}, () => {});
    return operation;
  }

  whenIdle(): Promise<void> { return this.reloadQueue; }

  markIndexStale() { this.fullRebuildGeneration = ++this.indexGeneration; }

  markProjectRecoveryDirty() { this.recoveryGeneration = ++this.indexGeneration; }

  private indexSync(): IndexSync {
    const state = !this.revision ? 'unavailable' : this.indexedGeneration !== this.indexGeneration || this.indexError ? 'stale' : 'current';
    return { state, ...(this.indexError && { error: this.indexError }) };
  }

  requireSnapshot() {
    if (this.revision) return;
    const error = this.indexError;
    throw new RelAtlasError(error?.code ?? 'INDEX_UNAVAILABLE', error?.message ?? '尚无可用的知识索引，请重新索引。', 503, error?.receipt);
  }

  private async rebuild(mode: 'full' | 'preflight' | 'dirty') {
    const generation = this.indexGeneration;
    const requireFull = !this.revision || this.fullRebuildGeneration > this.indexedGeneration;
    const paths = mode === 'dirty' && !requireFull ? [...this.dirtyPaths] : undefined;
    if (paths?.length === 0 && this.recoveryGeneration <= this.indexedGeneration) return;
    try {
      await this.buildSnapshot(paths, mode === 'full' || requireFull);
      for (const [filePath, change] of this.dirtyPaths) if (change.generation <= generation) this.dirtyPaths.delete(filePath);
      this.indexedGeneration = generation;
      this.indexError = undefined;
    } catch (error) {
      if (!paths) this.markIndexStale();
      this.indexError = error instanceof RelAtlasError
        ? { code: error.code, message: error.message, ...(error.receipt && { receipt: error.receipt }) }
        : { code: 'INDEX_UPDATE_FAILED', message: '无法更新知识索引，请检查服务日志并重新索引。' };
      throw error;
    }
  }

  private async buildSnapshot(paths: [string, DirtyPath][] | undefined, replace: boolean) {
    const vault = await realpath(this.vaultPath).catch(error => { throw vaultReadFailure('.', error); });
    const recovery = await checkProjectRecovery(vault);
    const files = paths ? new Map(this.files) : new Map<string, IndexedFile>();
    const changes = paths ?? (await markdownFiles(vault)).map(file => [slash(path.relative(vault, file)), undefined] as const);
    let fileChanged = false;
    for (const [filePath, change] of changes) {
      const previous = this.files.get(filePath);
      const file = await indexFile(vault, filePath, previous, change);
      fileChanged ||= file !== previous;
      if (file) files.set(filePath, file);
      else files.delete(filePath);
    }
    if (paths && !fileChanged && JSON.stringify(recovery) === JSON.stringify(this.recoveryDiagnostics)) return;
    const diagnostics = [...recovery];
    const next = new Map<string, ParsedNote>();
    const blockedIds = new Set<string>();
    for (const filePath of [...files.keys()].sort(comparePaths)) {
      const file = files.get(filePath)!;
      if ('message' in file) { diagnostics.push({ filePath, message: file.message }); continue; }
      const parsed = file.parsed, id = parsed.node.id;
      if (blockedIds.has(id)) { diagnostics.push({ filePath, message: `重复 ID：${id}` }); continue; }
      const existing = next.get(id);
      if (existing) {
        next.delete(id);
        blockedIds.add(id);
        const message = `重复 ID：${id}；冲突双方均暂不索引。`;
        diagnostics.push({ filePath: existing.node.filePath, message }, { filePath, message });
      } else next.set(id, parsed);
    }
    const lookup = new Map<string, Set<string>>();
    const addLookup = (key: string, id: string) => {
      const set = lookup.get(normalized(key)) ?? new Set<string>();
      set.add(id); lookup.set(normalized(key), set);
    };
    for (const { node } of next.values()) {
      addLookup(node.title, node.id);
      addLookup(node.filePath.replace(/\.md$/i, ''), node.id);
      addLookup(path.posix.basename(node.filePath, '.md'), node.id);
    }
    const edges = new Map<string, KnowledgeEdge>();
    const add = (edge: Omit<KnowledgeEdge, 'id'>) => {
      if (edge.source === edge.target) return;
      if (next.get(edge.source)?.node.projectStatus === 'deleted' || next.get(edge.target)?.node.projectStatus === 'deleted') return;
      const id = hash(`${edge.source}:${edge.type}:${edge.target}`).slice(0, 20);
      edges.set(id, { id, ...edge });
    };
    for (const { node, links, relations, connectToProject } of next.values()) {
      for (const projectId of node.projectIds) {
        if (next.get(projectId)?.node.kind === 'project') {
          if (connectToProject) add({ source: node.id, target: projectId, type: 'member_of', status: 'explicit', reason: '笔记 projects 属性声明的项目归属', evidenceIds: [node.id] });
        } else diagnostics.push({ filePath: node.filePath, message: `未知项目：${projectId}` });
      }
      for (const link of links) {
        const clean = link.replace(/\.md$/i, '');
        const local = path.posix.normalize(path.posix.join(path.posix.dirname(node.filePath), clean));
        const candidates = lookup.get(normalized(local)) ?? lookup.get(normalized(clean));
        const target = next.has(clean) ? clean : candidates?.size === 1 ? [...candidates][0] : undefined;
        if (target) add({ source: node.id, target, type: 'wikilink', status: 'explicit', reason: `正文链接：[[${link}]]`, evidenceIds: [node.id] });
        else diagnostics.push({ filePath: node.filePath, message: `未解析或同名歧义链接：[[${link}]]` });
      }
      for (const relation of relations) {
        if (!next.has(relation.target)) {
          diagnostics.push({ filePath: node.filePath, message: `关系目标不存在：${relation.target}` }); continue;
        }
        add({ source: node.id, target: relation.target, type: relation.type, status: relation.status, reason: relation.reason, evidenceIds: [node.id] });
      }
    }
    const nextEdges = [...edges.values()];
    // Paths, resolved relationships and diagnostics also affect observable state,
    // even when a rename leaves all content hashes unchanged.
    const revision = hash(JSON.stringify({
      projectionVersion: indexProjectionVersion,
      notes: [...next.values()].map(n => [n.node.id, n.node.filePath, n.node.revision]).sort((a, b) => a[0].localeCompare(b[0])),
      edges: [...nextEdges].sort((a, b) => a.id.localeCompare(b.id)),
      diagnostics: [...diagnostics].sort((a, b) => a.filePath.localeCompare(b.filePath) || a.message.localeCompare(b.message)),
    }));
    const views = revision === this.revision ? this.views : projectViews(next, nextEdges, revision);
    // Commit SQL before publishing the next in-memory view, including its file cache.
    const snapshot: IndexSnapshot = { notes: [...next.values()], edges: nextEdges, diagnostics, revision };
    if (replace) this.index?.replace(snapshot);
    else if (revision !== this.revision) {
      if (this.index?.update) this.index.update({ notes: [...this.notes.values()], edges: this.edges, diagnostics: this.diagnostics, revision: this.revision }, snapshot);
      else this.index?.replace(snapshot);
    }
    this.files = files;
    this.recoveryDiagnostics = recovery;
    this.views = views;
    this.notes = next;
    this.edges = nextEdges;
    this.diagnostics = diagnostics;
    this.revision = revision;
  }

  status() {
    return { revision: this.revision, nodeCount: [...this.notes.values()].filter(n => n.node.projectStatus !== 'deleted').length, edgeCount: this.edges.length,
      projectCount: this.projects().length, diagnostics: this.diagnostics,
      demo: [...this.notes.values()].some(n => n.node.demo),
      index: this.index?.status() ?? { engine: 'memory' as const }, sync: this.indexSync(), graphRevisions: this.views.graphRevisions };
  }

  projects(status: ProjectStatus | 'all' = 'active'): Project[] {
    return this.views.projects.filter(project => status === 'all' || project.projectStatus === status);
  }

  read(id: string) {
    const note = this.notes.get(id);
    if (!note || note.node.projectStatus === 'deleted') throw new RelAtlasError('NOT_FOUND', '未找到知识对象', 404);
    const edges = this.edges.filter(e => e.source === id || e.target === id);
    const relatedIds = new Set(edges.flatMap(e => [e.source, e.target]).filter(other => other !== id));
    const relatedNodes = [...relatedIds].map(other => this.notes.get(other)!.node);
    return { node: note.node, markdown: note.markdown, edges, relatedNodes };
  }

  projectGraph(projectId: string): GraphData {
    this.requireProject(projectId);
    return this.views.classic.get(projectId)!;
  }

  globalGraph(): GraphData {
    return this.views.global;
  }

  geographic(projectId?: string): GeographicData {
    if (projectId) this.requireProject(projectId);
    return this.views.geographic.get(projectId || '')!;
  }

  search(query: string, projectId?: string, limit = 20): SearchHit[] {
    if (projectId) this.requireProject(projectId);
    const q = normalized(query.trim());
    if (!q) return [];
    return [...this.notes.values()].filter(n => n.node.projectStatus !== 'deleted' && (!n.node.projectStatus || n.node.projectStatus === 'active' || n.node.id === projectId)).filter(n => !projectId || n.node.projectIds.includes(projectId) || n.node.id === projectId).flatMap(({ node, markdown }) => {
      const text = normalized(markdown);
      const at = text.indexOf(q);
      const score = (normalized(node.title).includes(q) ? 10 : 0) + (normalized(node.summary).includes(q) ? 4 : 0) + (at >= 0 ? 1 : 0);
      return score ? [{ node, score, excerpt: markdown.slice(Math.max(0, at - 50), Math.max(0, at - 50) + 220) }] : [];
    }).sort((a, b) => b.score - a.score || a.node.title.localeCompare(b.node.title)).slice(0, Math.min(100, Math.max(1, limit)));
  }

  private requireProject(id: string, includeDeleted = false) {
    const node = this.notes.get(id)?.node;
    if (node?.kind !== 'project' || (!includeDeleted && node.projectStatus === 'deleted')) throw new RelAtlasError('NOT_FOUND', '项目不存在', 404);
    return node;
  }

  createProject(input: ProjectCreateInput): Promise<ProjectCreateResult> {
    const data = projectCreateSchema.parse(input);
    return this.enqueue(async () => {
      try { await checkProjectRecovery(this.vaultPath, false); }
      catch (error) {
        this.markIndexStale();
        if (error instanceof RelAtlasError) this.indexError = { code: error.code, message: error.message, ...(error.receipt && { receipt: error.receipt }) };
        throw error;
      }
      const { id, receipt, finish, filePath } = await this.runFileWrite(() => writeNewProject(this.vaultPath, data.title, data.graphType, data.requestId));
      await this.commitWriteProjection(receipt, filePath);
      const project = this.projects('all').find(p => p.id === id);
      if (!project || (!receipt.replayed && project.revision !== receipt.candidateRevision)) {
        throw new RelAtlasError('REVISION_CONFLICT', '项目文件已变化，请重新读取项目和 Vault 诊断。', 409, { ...receipt, conflict: true });
      }
      if (project.revision === receipt.candidateRevision) await this.finishWrite(receipt, finish);
      return { project, receipt };
    });
  }

  private async reconcileWriteProjection(receipt: MutationReceipt, filePath?: string) {
    if (filePath) {
      this.markPathsDirty([{ filePath }]);
      await this.rebuild('dirty');
    } else {
      // A replay or ambiguous write may refer to a file that was externally moved.
      await this.rebuild('preflight');
    }
    const id = receipt.noteId ?? receipt.projectId;
    const current = id ? this.notes.get(id)?.node : undefined;
    receipt.projection = current ? 'current' : 'unknown';
    delete receipt.currentRevision;
    if (current) receipt.currentRevision = current.revision;
  }

  private async commitWriteProjection(receipt: MutationReceipt, filePath?: string) {
    try { await this.reconcileWriteProjection(receipt, filePath); }
    catch (error) {
      if (error instanceof RelAtlasError && error.receipt?.recoveryRequired) receipt.recoveryRequired = true;
      const kind = receipt.noteId ? '草稿' : '项目';
      throw new RelAtlasError('INDEX_UPDATE_FAILED', `${kind}文件已发布，但索引未更新。请重新索引并核对，不要重复写入。`, 503, receipt);
    }
  }

  private async runFileWrite<T>(write: () => Promise<T>) {
    try { return await write(); }
    catch (error) {
      if (error instanceof RelAtlasError && error.receipt && (error.receipt.fileEffect !== 'not_applied'
        || error.receipt.recoveryRequired || error.code === 'REVISION_CONFLICT')) {
        // Reconcile an external change or partial write; never replay the mutation here.
        try { await this.reconcileWriteProjection(error.receipt); } catch { /* Keep the original write failure and stale index health. */ }
      }
      throw error;
    }
  }

  private async finishWrite(receipt: MutationReceipt, finish?: (state: 'indexed') => Promise<void>) {
    if (!finish) return;
    try { await finish('indexed'); delete receipt.journalPending; }
    catch { receipt.journalPending = true; }
  }

  mutateProject(id: string, action: ProjectAction, input: ProjectMutationInput): Promise<ProjectMutationResult> {
    const { expectedRevision } = projectMutationSchema.parse(input);
    return this.enqueue(async () => {
      await this.rebuild('preflight'); // Include external moves, duplicate IDs and file edits.
      const node = this.requireProject(id, true);
      const unchanged: MutationReceipt = { projectId: id, fileEffect: 'not_applied', projection: 'unchanged', currentRevision: node.revision };
      if (node.revision !== expectedRevision) throw new RelAtlasError('REVISION_CONFLICT', '项目版本已变化，请重新读取后重试', 409, { ...unchanged, conflict: true });
      const status: ProjectStatus = action === 'archive' ? 'archived' : action === 'delete' ? 'deleted' : 'active';
      if (node.projectStatus === 'deleted' && action === 'archive') throw new RelAtlasError('INVALID_PROJECT_STATE', '已删除项目须先恢复', 409, unchanged);
      const operation = node.projectStatus === status ? null : await this.runFileWrite(() => writeProjectStatus(this.vaultPath, node.filePath, expectedRevision, status, action, id));
      const receipt = operation?.receipt ?? unchanged;
      if (operation) await this.commitWriteProjection(receipt, node.filePath);
      const project = this.projects('all').find(p => p.id === id);
      if (!project || project.projectStatus !== status || (operation && project.revision !== operation.revision)) {
        throw new RelAtlasError('REVISION_CONFLICT', '项目在更新后再次改变，请重新读取。', 409, { ...receipt, conflict: true });
      }
      await this.finishWrite(receipt, operation?.finish);
      return { project, operation: { id: operation?.id ?? null, action, changed: operation !== null, previousRevision: expectedRevision, revision: project.revision, recoveryPath: operation?.recoveryPath ?? null, receipt } };
    });
  }

  createDraft(input: DraftInput) {
    const data = draftInputSchema.parse(input);
    return this.enqueue(async () => {
      const { id, receipt, finish, filePath } = await this.runFileWrite(() => writeNewDraft(this.vaultPath, data, async () => {
        try { await this.rebuild('preflight'); }
        catch (error) {
          if (error instanceof RelAtlasError) throw error;
          throw new RelAtlasError('INDEX_UPDATE_FAILED', '索引未能更新，草稿尚未发布。', 503);
        }
        for (const projectId of data.projectIds) {
          const node = this.notes.get(projectId)?.node;
          if (node?.kind !== 'project' || node.projectStatus !== 'active') {
            throw new RelAtlasError('INVALID_PROJECT', `项目不存在或已归档/删除：${projectId}`);
          }
        }
      }));
      await this.commitWriteProjection(receipt, filePath);
      const node = this.notes.get(id)?.node;
      if (node?.kind !== 'note' || (!receipt.replayed && node.revision !== receipt.candidateRevision)) {
        throw new RelAtlasError('REVISION_CONFLICT', '草稿文件已变化或未被索引，请核对草稿，不要重复写入。', 409, { ...receipt, conflict: true });
      }
      if (node.revision === receipt.candidateRevision) await this.finishWrite(receipt, finish);
      return { ...this.read(id), receipt };
    });
  }
}

function classicView(nodes: KnowledgeNode[], edges: KnowledgeEdge[], revision: string) {
  // Content revisions still travel in graph responses but aren't part of the display version.
  const graphRevision = hash(JSON.stringify([nodes.map(({ revision: _content, ...node }) => node), edges]));
  return { nodes, edges, revision, graphRevision };
}

function projectViews(notes: Map<string, ParsedNote>, edges: KnowledgeEdge[], revision: string) {
  const classic = new Map<string, ReturnType<typeof classicView>>();
  const geographic = new Map<string, GeographicData & { graphRevision: string }>();
  const projects = [...notes.values()].filter(({ node }) => node.kind === 'project').map(({ node }) => ({ ...node, nodeCount: 0 }));
  const byId = new Map(projects.map(project => [project.id, project]));
  const byProject = new Map(projects.filter(p => p.projectStatus !== 'deleted').map(p => [p.id, {
    nodes: [] as KnowledgeNode[], edges: [] as KnowledgeEdge[], markers: [] as GeoMarker[], paths: [] as GeoPath[],
  }]));
  const memberships = new Map<string, Set<string>>();
  const active = projects.filter(p => p.projectStatus === 'active');
  const activeIds = new Set(active.map(p => p.id));
  const shared = new Map<string, string[]>();
  for (const { node } of notes.values()) {
    if (node.projectStatus === 'deleted') continue;
    const ids = new Set(node.projectIds);
    for (const id of ids) {
      const project = byId.get(id);
      if (project) project.nodeCount++;
    }
    if (node.kind !== 'project') {
      const sharedIds = [...ids].filter(id => activeIds.has(id)).sort();
      for (let i = 0; i < sharedIds.length; i++) for (let j = i + 1; j < sharedIds.length; j++) {
        const key = `${sharedIds[i]}:${sharedIds[j]}`;
        const existing = shared.get(key);
        if (existing) existing.push(node.id);
        else shared.set(key, [node.id]);
      }
    } else ids.add(node.id);
    memberships.set(node.id, ids);
    for (const id of ids) byProject.get(id)?.nodes.push(node);
  }

  const globalEdges: KnowledgeEdge[] = [];
  const world = { markers: [] as GeoMarker[], paths: [] as GeoPath[] };
  const markersByEntity = new Map<string, GeoMarker[]>();
  for (const edge of edges) {
    if (activeIds.has(edge.source) && activeIds.has(edge.target)) {
      globalEdges.push(edge);
      shared.delete([edge.source, edge.target].sort().join(':'));
    }
    for (const id of memberships.get(edge.source) ?? []) {
      if (memberships.get(edge.target)?.has(id)) byProject.get(id)?.edges.push(edge);
    }
    if (edge.type !== 'located_in' || edge.status === 'suggested') continue;
    const entity = notes.get(edge.source)!.node, place = notes.get(edge.target)!.node;
    if (!place.location) continue;
    const marker = { id: edge.id, entityId: entity.id, placeId: place.id, title: entity.title,
      placeTitle: place.title, ...place.location, reason: edge.reason, edgeId: edge.id };
    world.markers.push(marker);
    const existing = markersByEntity.get(entity.id);
    if (existing) existing.push(marker);
    else markersByEntity.set(entity.id, [marker]);
    for (const id of new Set(entity.projectIds)) byProject.get(id)?.markers.push(marker);
  }
  for (const edge of edges) {
    if (edge.type !== 'collaborates_with' || edge.status === 'suggested') continue;
    const source = markersByEntity.get(edge.source), target = markersByEntity.get(edge.target);
    // Multiple location roles remain ambiguous in every view that includes that entity.
    if (source?.length !== 1 || target?.length !== 1) continue;
    const route = { id: edge.id, source: source[0], target: target[0], edge };
    world.paths.push(route);
    const targets = notes.get(edge.target)!.node.projectIds;
    for (const id of new Set(notes.get(edge.source)!.node.projectIds)) if (targets.includes(id)) byProject.get(id)?.paths.push(route);
  }
  for (const [pair, evidenceIds] of shared) {
    const [source, target] = pair.split(':');
    globalEdges.push({ id: hash(pair).slice(0, 20), source, target, type: 'shared_knowledge', status: 'derived',
      reason: `共享 ${evidenceIds.length} 个知识对象`, evidenceIds });
  }
  const geo = ({ markers, paths }: typeof world) => ({ markers, paths, revision, graphRevision: hash(JSON.stringify([markers, paths])) });
  geographic.set('', geo(world));
  for (const [id, group] of byProject) {
    classic.set(id, classicView(group.nodes, group.edges, revision));
    geographic.set(id, geo(group));
  }
  const global = classicView(active, globalEdges, revision);
  const graphRevisions: GraphRevisions = {
    global: global.graphRevision,
    classic: Object.fromEntries([...classic].map(([id, graph]) => [id, graph.graphRevision])),
    geographic: Object.fromEntries([...geographic].map(([id, graph]) => [id, graph.graphRevision])),
  };
  return { projects, classic, geographic, global, graphRevisions };
}
