import path from 'node:path';
import { KnowledgeStore } from '@relatlas/core';
import { SqliteKnowledgeIndex } from '@relatlas/storage';
import { createServer } from './server';
import { watchVault } from './vault-refresh';
import { dataRoot, port, repositoryRoot, vaultPath } from './config';

const index = await SqliteKnowledgeIndex.open(vaultPath, dataRoot);
const store = new KnowledgeStore(vaultPath, index);
const refresh = await watchVault(store);
const recovery = index.status().recovery;
if (recovery) console.warn('损坏索引已隔离：', recovery);
const server = createServer(store, path.join(repositoryRoot, 'apps/web/dist'), {
  vaultKey: index.paths.vaultKey,
  onIndexPending: () => refresh.schedule(),
});
try { await server.listen({ port, host: '127.0.0.1' }); }
catch (error) { await refresh.close(); await store.whenIdle(); index.close(); throw error; }
console.log(`RelAtlas core: http://127.0.0.1:${port}\nVault: ${vaultPath}\nIndex: ${index.paths.indexFile}`);
let closing = false;
async function close() {
  if (closing) return;
  closing = true;
  await refresh.close();
  await server.close();
  await store.whenIdle();
  index.close();
}
process.once('SIGINT', () => void close());
process.once('SIGTERM', () => void close());
