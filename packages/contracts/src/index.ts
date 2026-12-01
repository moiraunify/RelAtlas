import { z } from 'zod';

export const nodeKinds = ['project', 'note', 'source', 'concept', 'person', 'organization', 'place', 'event'] as const;
export const nodeKindSchema = z.enum(nodeKinds);
export type NodeKind = z.infer<typeof nodeKindSchema>;

export const vaultSchemaVersion = 1;

export const relationSchema = z.object({
  target: z.string().min(1),
  type: z.enum(['related_to', 'supports', 'part_of', 'located_in', 'collaborates_with']),
  reason: z.string().min(1),
  status: z.enum(['confirmed', 'suggested']).default('confirmed'),
});

export const metadataSchema = z.object({
  // Existing files without a marker are v1; unknown versions are not interpreted.
  relatlas_schema: z.literal(vaultSchemaVersion).default(vaultSchemaVersion),
  relatlas_id: z.string().regex(/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,127}$/),
  title: z.string().min(1),
  type: nodeKindSchema.default('note'),
  projects: z.array(z.string()).default([]),
  connect_to_project: z.boolean().optional(),
  summary: z.string().default(''),
  tags: z.array(z.string()).default([]),
  demo: z.boolean().default(false),
  relations: z.array(relationSchema).default([]),
  location: z.object({
    lat: z.number().min(-90).max(90),
    lng: z.number().min(-180).max(180),
    precision: z.enum(['city', 'region', 'country', 'exact']).default('city'),
  }).optional(),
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

export type GraphData = { nodes: KnowledgeNode[]; edges: KnowledgeEdge[]; revision: string };
export type Project = KnowledgeNode & { nodeCount: number };
export type Diagnostic = { filePath: string; message: string };
export type GeoMarker = { id: string; entityId: string; placeId: string; title: string; placeTitle: string; lat: number; lng: number; precision: string; reason: string; edgeId: string };
export type GeoPath = { id: string; source: GeoMarker; target: GeoMarker; edge: KnowledgeEdge };
export type GeographicData = { markers: GeoMarker[]; paths: GeoPath[]; revision: string };
export type SearchHit = { node: KnowledgeNode; excerpt: string; score: number };

export const draftInputSchema = z.object({
  title: z.string().trim().min(1).max(160),
  markdown: z.string().min(1).max(100_000),
  projectIds: z.array(z.string()).min(1).max(20),
  connectToProject: z.boolean().optional(),
});
export type DraftInput = z.infer<typeof draftInputSchema>;

export const kindLabels: Record<NodeKind, string> = {
  project: '项目', note: '笔记', source: '来源', concept: '概念',
  person: '人物', organization: '组织', place: '地点', event: '事件',
};
