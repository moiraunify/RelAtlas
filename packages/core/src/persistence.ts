import type { Diagnostic, KnowledgeEdge, KnowledgeNode } from '@relatlas/contracts';

// Bump when the meaning of a parsed snapshot changes, independently of SQL DDL.
export const indexProjectionVersion = 4;

export type IndexSnapshot = {
  notes: { node: KnowledgeNode; markdown: string }[];
  edges: KnowledgeEdge[];
  diagnostics: Diagnostic[];
  revision: string;
};

export type IndexStorageStatus = {
  engine: 'sqlite';
  schemaVersion: number;
  projectionVersion: number;
  revision: string | null;
  lastRebuiltAt: string | null;
  recovery: { reason: 'corrupt'; directory: string } | null;
};

/** A rebuildable projection, never the authoritative store for knowledge. */
export interface IndexPersistence {
  replace(snapshot: IndexSnapshot): void;
  update?(previous: IndexSnapshot, snapshot: IndexSnapshot): void;
  status(): IndexStorageStatus;
}
