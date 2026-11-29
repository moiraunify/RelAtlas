import { KnowledgeStore } from '@relatlas/core';
import { SqliteKnowledgeIndex } from '@relatlas/storage';
import { dataRoot, vaultPath } from './config';

// Offline maintenance: stop the service for this Vault before running.
const index = await SqliteKnowledgeIndex.open(vaultPath, dataRoot);
try {
  const store = new KnowledgeStore(vaultPath, index);
  await store.reload();
  console.log(JSON.stringify({ ...store.status(), indexFile: index.paths.indexFile }, null, 2));
} finally { index.close(); }
