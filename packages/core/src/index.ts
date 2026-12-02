import { createHash } from 'node:crypto';
import { readFile, readdir, realpath } from 'node:fs/promises';
import path from 'node:path';
import { unified } from 'unified';
import remarkParse from 'remark-parse';
import { visit } from 'unist-util-visit';
import { parse as parseYaml } from 'yaml';
import {
  metadataSchema, draftInputSchema, projectCreateSchema, projectMutationSchema,
  type Diagnostic, type DraftInput, type GeographicData, type GraphData,
  type KnowledgeNode, type KnowledgeEdge, type Project, type SearchHit,
  type ProjectStatus, type ProjectAction, type ProjectCreateInput, type ProjectCreateResult,
  type ProjectMutationInput, type ProjectMutationResult, type MutationReceipt, type IndexSync,
} from '@relatlas/contracts';
import { indexProjectionVersion, type IndexPersistence } from './persistence';
import { RelAtlasError } from './errors';
import { checkProjectRecovery, writeNewDraft, writeNewProject, writeProjectStatus } from './project-files';
export { RelAtlasError } from './errors';

export { indexProjectionVersion, type IndexPersistence, type IndexSnapshot, type IndexStorageStatus } from './persistence';

type ParsedNote = { node: KnowledgeNode; markdown: string; links: string[]; relations: ReturnType<typeof metadataSchema.parse>['relations']; connectToProject: boolean };
const hash = (value: string) => createHash('sha256').update(value).digest('hex');
const normalized = (value: string) => value.normalize('NFKC').toLowerCase();
const slash = (value: string) => value.split(path.sep).join('/');

export function parseNote(raw: string, filePath: string): ParsedNote {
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
      summary: meta.summary, tags: meta.tags, filePath, revision: hash(raw), demo: meta.demo,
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

export class KnowledgeStore {
  private notes = new Map<string, ParsedNote>();
  private edges: KnowledgeEdge[] = [];
  private diagnostics: Diagnostic[] = [];
  private revision = '';
  private reloadQueue: Promise<void> = Promise.resolve();
  private indexGeneration = 0;
  private indexedGeneration = 0;
  private indexError?: NonNullable<IndexSync['error']>;
  constructor(public readonly vaultPath: string, private readonly index?: IndexPersistence) {}

  reload(): Promise<void> {
    return this.enqueue(() => this.rebuild());
  }

  private enqueue<T>(work: () => Promise<T>): Promise<T> {
    const operation = this.reloadQueue.then(work);
    this.reloadQueue = operation.then(() => {}, () => {});
    return operation;
  }

  whenIdle(): Promise<void> { return this.reloadQueue; }

  markIndexStale() { this.indexGeneration++; }

  private indexSync(): IndexSync {
    const state = !this.revision ? 'unavailable' : this.indexedGeneration !== this.indexGeneration || this.indexError ? 'stale' : 'current';
    return { state, ...(this.indexError && { error: this.indexError }) };
  }

  requireSnapshot() {
    if (this.revision) return;
    const error = this.indexError;
    throw new RelAtlasError(error?.code ?? 'INDEX_UNAVAILABLE', error?.message ?? '尚无可用的知识索引，请重新索引。', 503, error?.receipt);
  }

  private async rebuild() {
    const generation = this.indexGeneration;
    try {
      await this.buildSnapshot();
      this.indexedGeneration = generation;
      this.indexError = undefined;
    } catch (error) {
      this.indexError = error instanceof RelAtlasError
        ? { code: error.code, message: error.message, ...(error.receipt && { receipt: error.receipt }) }
        : { code: 'INDEX_UPDATE_FAILED', message: '无法更新知识索引，请检查服务日志并重新索引。' };
      throw error;
    }
  }

  private async buildSnapshot() {
    const vault = await realpath(this.vaultPath).catch(error => { throw vaultReadFailure('.', error); });
    const next = new Map<string, ParsedNote>();
    const diagnostics = await checkProjectRecovery(vault);
    const blockedIds = new Set<string>();
    for (const file of await markdownFiles(vault)) {
      const relative = slash(path.relative(vault, file));
      let raw: string;
      try {
        // Do not read entries that resolve outside this Vault.
        const actual = await realpath(file);
        if (!isInside(vault, actual)) continue;
        raw = await readFile(actual, 'utf8');
      } catch (error) {
        // A failed read (including a concurrent rename/delete) is not a confirmed absence.
        throw vaultReadFailure(relative, error);
      }
      try {
        const parsed = parseNote(raw, relative);
        if (blockedIds.has(parsed.node.id)) throw new Error(`重复 ID：${parsed.node.id}`);
        const existing = next.get(parsed.node.id);
        if (existing) {
          next.delete(parsed.node.id);
          blockedIds.add(parsed.node.id);
          diagnostics.push({ filePath: existing.node.filePath, message: `重复 ID：${parsed.node.id}；冲突双方均暂不索引。` });
          throw new Error(`重复 ID：${parsed.node.id}；冲突双方均暂不索引。`);
        }
        next.set(parsed.node.id, parsed);
      } catch (error) {
        diagnostics.push({ filePath: relative, message: error instanceof Error ? error.message : '无法读取文件' });
      }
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
    // Commit SQL before publishing the next in-memory view.
    this.index?.replace({ notes: [...next.values()], edges: nextEdges, diagnostics, revision });
    this.notes = next;
    this.edges = nextEdges;
    this.diagnostics = diagnostics;
    this.revision = revision;
  }

  status() {
    return { revision: this.revision, nodeCount: [...this.notes.values()].filter(n => n.node.projectStatus !== 'deleted').length, edgeCount: this.edges.length,
      projectCount: this.projects().length, diagnostics: this.diagnostics,
      demo: [...this.notes.values()].some(n => n.node.demo),
      index: this.index?.status() ?? { engine: 'memory' as const }, sync: this.indexSync() };
  }

  projects(status: ProjectStatus | 'all' = 'active'): Project[] {
    return [...this.notes.values()].filter(n => n.node.kind === 'project' && (status === 'all' || n.node.projectStatus === status)).map(({ node }) => ({
      ...node, nodeCount: [...this.notes.values()].filter(n => n.node.projectStatus !== 'deleted' && n.node.projectIds.includes(node.id)).length,
    }));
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
    const nodes = [...this.notes.values()].map(n => n.node).filter(n => n.projectStatus !== 'deleted' && (n.id === projectId || n.projectIds.includes(projectId)));
    const ids = new Set(nodes.map(n => n.id));
    return { nodes, edges: this.edges.filter(e => ids.has(e.source) && ids.has(e.target)), revision: this.revision };
  }

  globalGraph(): GraphData {
    const nodes = this.projects();
    const ids = new Set(nodes.map(n => n.id));
    const edges = this.edges.filter(e => ids.has(e.source) && ids.has(e.target));
    const pairs = new Map<string, string[]>();
    for (const { node } of this.notes.values()) {
      if (node.kind === 'project') continue;
      const projects = [...new Set(node.projectIds.filter(id => ids.has(id)))].sort();
      for (let i = 0; i < projects.length; i++) for (let j = i + 1; j < projects.length; j++) {
        const key = `${projects[i]}:${projects[j]}`;
        pairs.set(key, [...(pairs.get(key) ?? []), node.id]);
      }
    }
    for (const [pair, evidenceIds] of pairs) {
      const [source, target] = pair.split(':');
      // Explicit project relations take precedence; shared objects remain discoverable through membership.
      if (edges.some(e => (e.source === source && e.target === target) || (e.target === source && e.source === target))) continue;
      edges.push({ id: hash(pair).slice(0, 20), source, target, type: 'shared_knowledge', status: 'derived',
        reason: `共享 ${evidenceIds.length} 个知识对象`, evidenceIds });
    }
    return { nodes, edges, revision: this.revision };
  }

  geographic(projectId?: string): GeographicData {
    if (projectId) this.requireProject(projectId);
    const eligible = (id: string) => !projectId || this.notes.get(id)?.node.projectIds.includes(projectId);
    const markers = this.edges.filter(e => e.type === 'located_in' && e.status !== 'suggested' && eligible(e.source)).flatMap(edge => {
      const entity = this.notes.get(edge.source)?.node;
      const place = this.notes.get(edge.target)?.node;
      if (!entity || !place?.location) return [];
      return [{ id: edge.id, entityId: entity.id, placeId: place.id, title: entity.title,
        placeTitle: place.title, ...place.location, reason: edge.reason, edgeId: edge.id }];
    });
    const paths = this.edges.filter(e => e.type === 'collaborates_with' && e.status !== 'suggested').flatMap(edge => {
      const source = markers.filter(m => m.entityId === edge.source);
      const target = markers.filter(m => m.entityId === edge.target);
      // Multiple location roles require a choice; never invent a route between arbitrary offices.
      if (source.length !== 1 || target.length !== 1) return [];
      return [{ id: edge.id, source: source[0], target: target[0], edge }];
    });
    return { markers, paths, revision: this.revision };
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
      const { id, receipt, finish } = await this.runFileWrite(() => writeNewProject(this.vaultPath, data.title, data.graphType, data.requestId));
      await this.commitWriteProjection(receipt);
      const project = this.projects('all').find(p => p.id === id);
      if (!project || (!receipt.replayed && project.revision !== receipt.candidateRevision)) {
        throw new RelAtlasError('REVISION_CONFLICT', '项目文件已变化，请重新读取项目和 Vault 诊断。', 409, { ...receipt, conflict: true });
      }
      if (project.revision === receipt.candidateRevision) await this.finishWrite(receipt, finish);
      return { project, receipt };
    });
  }

  private async reconcileWriteProjection(receipt: MutationReceipt) {
    this.markIndexStale();
    await this.rebuild();
    const id = receipt.noteId ?? receipt.projectId;
    const current = id ? this.notes.get(id)?.node : undefined;
    receipt.projection = current ? 'current' : 'unknown';
    delete receipt.currentRevision;
    if (current) receipt.currentRevision = current.revision;
  }

  private async commitWriteProjection(receipt: MutationReceipt) {
    try { await this.reconcileWriteProjection(receipt); }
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
      await this.rebuild(); // Include external moves, duplicate IDs and file edits.
      const node = this.requireProject(id, true);
      const unchanged: MutationReceipt = { projectId: id, fileEffect: 'not_applied', projection: 'unchanged', currentRevision: node.revision };
      if (node.revision !== expectedRevision) throw new RelAtlasError('REVISION_CONFLICT', '项目版本已变化，请重新读取后重试', 409, { ...unchanged, conflict: true });
      const status: ProjectStatus = action === 'archive' ? 'archived' : action === 'delete' ? 'deleted' : 'active';
      if (node.projectStatus === 'deleted' && action === 'archive') throw new RelAtlasError('INVALID_PROJECT_STATE', '已删除项目须先恢复', 409, unchanged);
      const operation = node.projectStatus === status ? null : await this.runFileWrite(() => writeProjectStatus(this.vaultPath, node.filePath, expectedRevision, status, action, id));
      const receipt = operation?.receipt ?? unchanged;
      if (operation) await this.commitWriteProjection(receipt);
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
      const { id, receipt, finish } = await this.runFileWrite(() => writeNewDraft(this.vaultPath, data, async () => {
        try { await this.rebuild(); }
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
      await this.commitWriteProjection(receipt);
      const node = this.notes.get(id)?.node;
      if (node?.kind !== 'note' || (!receipt.replayed && node.revision !== receipt.candidateRevision)) {
        throw new RelAtlasError('REVISION_CONFLICT', '草稿文件已变化或未被索引，请核对草稿，不要重复写入。', 409, { ...receipt, conflict: true });
      }
      if (node.revision === receipt.candidateRevision) await this.finishWrite(receipt, finish);
      return { ...this.read(id), receipt };
    });
  }
}

function isInside(root: string, candidate: string) {
  const relative = path.relative(root, candidate);
  return relative === '' || (!path.isAbsolute(relative) && relative !== '..' && !relative.startsWith(`..${path.sep}`));
}
