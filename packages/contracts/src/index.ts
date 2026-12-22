import { z } from 'zod';

export const nodeKinds = ['project', 'note', 'source', 'concept', 'person', 'organization', 'place', 'event'] as const;
export const nodeKindSchema = z.enum(nodeKinds);
export type NodeKind = z.infer<typeof nodeKindSchema>;

export const vaultSchemaVersion = 2;
export const projectStatuses = ['active', 'archived', 'deleted'] as const;
export const projectStatusSchema = z.enum(projectStatuses);
export type ProjectStatus = z.infer<typeof projectStatusSchema>;
export const projectGraphTypeSchema = z.enum(['classic', 'geographic']);
export type ProjectGraphType = z.infer<typeof projectGraphTypeSchema>;
const creationRequestIdSchema = z.uuid().transform(id => id.toLowerCase()).optional();
export const projectCreateSchema = z.object({
  title: z.string().trim().min(1).max(160),
  graphType: projectGraphTypeSchema.default('classic'),
  requestId: creationRequestIdSchema,
}).strict();
export type ProjectCreateInput = z.input<typeof projectCreateSchema>;
export const projectMutationSchema = z.object({ expectedRevision: z.string().regex(/^[a-f0-9]{64}$/) }).strict();
export type ProjectMutationInput = z.infer<typeof projectMutationSchema>;
export type ProjectAction = 'archive' | 'delete' | 'restore';

export const relationSchema = z.object({
  target: z.string().min(1),
  type: z.enum(['related_to', 'supports', 'part_of', 'located_in', 'collaborates_with']),
  reason: z.string().min(1),
  status: z.enum(['confirmed', 'suggested']).default('confirmed'),
});

export const metadataSchema = z.object({
  // Legacy files remain v1; lifecycle writes use v2 so old readers refuse them.
  relatlas_schema: z.union([z.literal(1), z.literal(2)]).default(1),
  relatlas_id: z.string().regex(/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,127}$/),
  title: z.string().min(1),
  type: nodeKindSchema.default('note'),
  projects: z.array(z.string()).default([]),
  connect_to_project: z.boolean().optional(),
  summary: z.string().default(''),
  tags: z.array(z.string()).default([]),
  demo: z.boolean().default(false),
  project_status: projectStatusSchema.optional(),
  project_graph_type: projectGraphTypeSchema.optional(),
  relations: z.array(relationSchema).default([]),
  location: z.object({
    lat: z.number().min(-90).max(90),
    lng: z.number().min(-180).max(180),
    precision: z.enum(['city', 'region', 'country', 'exact']).default('city'),
  }).optional(),
}).superRefine((meta, ctx) => {
  if (meta.project_status !== undefined && (meta.type !== 'project' || meta.relatlas_schema !== 2)) {
    ctx.addIssue({ code: 'custom', path: ['project_status'], message: '项目状态仅可用于 relatlas_schema: 2 的 project 文件' });
  }
  if (meta.project_graph_type !== undefined && (meta.type !== 'project' || meta.relatlas_schema !== 2)) {
    ctx.addIssue({ code: 'custom', path: ['project_graph_type'], message: '项目图类型仅可用于 relatlas_schema: 2 的 project 文件' });
  }
});

export type KnowledgeNode = {
  id: string;
  title: string;
  kind: NodeKind;
  projectIds: string[];
  summary: string;
  tags: string[];
  filePath: string;
  revision: string;
  demo: boolean;
  projectStatus?: ProjectStatus;
  graphType?: ProjectGraphType;
  location?: { lat: number; lng: number; precision: 'city' | 'region' | 'country' | 'exact' };
};

export type KnowledgeEdge = {
  id: string;
  source: string;
  target: string;
  type: 'wikilink' | 'member_of' | 'shared_knowledge' | z.infer<typeof relationSchema>['type'];
  status: 'explicit' | 'confirmed' | 'suggested' | 'derived';
  reason: string;
  evidenceIds: string[];
};

export type GraphRevisions = { classic: Record<string, string>; geographic: Record<string, string>; global: string };
export type GraphData = { nodes: KnowledgeNode[]; edges: KnowledgeEdge[]; revision: string; graphRevision?: string };
export type Project = KnowledgeNode & { nodeCount: number };
export type MutationReceipt = {
  operationId?: string;
  projectId?: string;
  noteId?: string;
  fileEffect: 'not_applied' | 'published' | 'unknown';
  projection: 'unchanged' | 'pending' | 'current' | 'unknown';
  candidateRevision?: string;
  currentRevision?: string;
  recoveryPath?: string;
  conflict?: boolean;
  recoveryRequired?: boolean;
  journalPending?: boolean;
  cleanupPending?: boolean;
  replayed?: boolean;
};
export type ProjectCreateResult = { project: Project; receipt: MutationReceipt };
export type IndexSync = {
  state: 'current' | 'stale' | 'unavailable';
  error?: { code: string; message: string; receipt?: MutationReceipt };
};
export type ProjectMutationResult = {
  project: Project;
  operation: { id: string | null; action: ProjectAction; changed: boolean; previousRevision: string; revision: string; recoveryPath: string | null; receipt: MutationReceipt };
};
export type Diagnostic = { filePath: string; message: string };
export type GeoMarker = { id: string; entityId: string; placeId: string; title: string; placeTitle: string; lat: number; lng: number; precision: string; reason: string; edgeId: string };
export type GeoPath = { id: string; source: GeoMarker; target: GeoMarker; edge: KnowledgeEdge };
export type GeographicData = { markers: GeoMarker[]; paths: GeoPath[]; revision: string; graphRevision?: string };
export type SearchHit = { node: KnowledgeNode; excerpt: string; score: number };

export const draftInputSchema = z.object({
  title: z.string().trim().min(1).max(160),
  markdown: z.string().min(1).max(100_000),
  projectIds: z.array(z.string()).min(1).max(20),
  connectToProject: z.boolean().optional(),
  requestId: creationRequestIdSchema,
});
export type DraftInput = z.infer<typeof draftInputSchema>;

export const kindLabels: Record<NodeKind, string> = {
  project: '项目', note: '笔记', source: '来源', concept: '概念',
  person: '人物', organization: '组织', place: '地点', event: '事件',
};

// Local assistant history. Result cards are snapshots, independent of the live knowledge index.
const chatId = z.uuid().transform(id => id.toLowerCase());
export const threadIdSchema = z.object({ id: chatId }).strict();
export const threadMutationSchema = z.object({ expectedVersion: z.number().int().positive() }).strict();
export const chatTurnSchema = threadIdSchema.extend({ question: z.string().trim().min(1).max(300) });
export type ChatResult = Pick<KnowledgeNode, 'id' | 'title' | 'kind' | 'graphType' | 'projectIds' | 'revision' | 'filePath' | 'summary'>;
export type ChatTurn = z.infer<typeof chatTurnSchema> & { createdAt: string; results: ChatResult[] };
export type ThreadSummary = {
  id: string; title: string; status: 'active' | 'archived'; version: number; createdAt: string; updatedAt: string;
};
export type ChatThread = ThreadSummary & { turns: ChatTurn[] };
export type ThreadAction = 'archive' | 'restore' | 'delete';
