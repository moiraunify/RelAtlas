import path from 'node:path';
import { watch } from 'chokidar';
import { KnowledgeStore } from '@relatlas/core';
import { createServer } from './server';
import { port, repositoryRoot, vaultPath } from './config';

const store = new KnowledgeStore(vaultPath);
await store.reload().catch(error => { throw new Error(`无法读取 Vault ${vaultPath}。请先运行 npm run vault:init。`, { cause: error }); });
const server = createServer(store, path.join(repositoryRoot, 'apps/web/dist'));
let timer: ReturnType<typeof setTimeout>;
const watcher = watch(vaultPath, { ignoreInitial: true, followSymlinks: false, ignored: /(^|[/\\])\.[^/\\]+/, awaitWriteFinish: { stabilityThreshold: 250, pollInterval: 100 } });
watcher.on('all', (_event, file) => {
  if (!file.toLowerCase().endsWith('.md')) return;
  clearTimeout(timer);
  timer = setTimeout(() => store.reload().catch(error => console.error('重新索引失败', error)), 300);
});
watcher.on('error', error => console.error('文件监测错误', error));
await server.listen({ port, host: '127.0.0.1' });
console.log(`RelAtlas core: http://127.0.0.1:${port}\nVault: ${vaultPath}`);
async function close() { clearTimeout(timer); await watcher.close(); await server.close(); }
process.once('SIGINT', () => void close());
process.once('SIGTERM', () => void close());
