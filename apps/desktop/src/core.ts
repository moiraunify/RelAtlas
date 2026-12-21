import { KnowledgeStore } from '@relatlas/core';
import { SqliteKnowledgeIndex, defaultDataDirectory } from '@relatlas/storage';
import { createServer } from '../../server/src/server';
import { watchVault } from '../../server/src/vault-refresh';

const parent = process.parentPort;
const [vault, webRoot, preferred] = process.argv.slice(2);
let stopping = false;
let close: (() => Promise<void>) | undefined;
parent.on('message', ({ data }) => {
  if (data !== 'stop' || stopping) return;
  stopping = true;
  void close?.();
});

async function start() {
  const index = await SqliteKnowledgeIndex.open(vault, defaultDataDirectory());
  const store = new KnowledgeStore(vault, index);
  const refresh = await watchVault(store);
  const server = createServer(store, webRoot, {
    desktop: true, vaultKey: index.paths.vaultKey, onIndexPending: () => refresh.schedule(),
  });
  close = async () => {
    await server.close();
    await refresh.close();
    await store.whenIdle();
    index.close();
    process.exit(0);
  };
  if (stopping) return close();
  const listen = (port: number) => server.listen({ port, host: '127.0.0.1' });
  const url = await listen(Number(preferred)).catch(error => {
    if (error.code !== 'EADDRINUSE') throw error;
    return listen(0);
  });
  if (!stopping) parent.postMessage({ url, key: index.paths.vaultKey });
}
start().catch(error => {
  parent.postMessage({ error: String(error) });
  process.exitCode = 1;
});
