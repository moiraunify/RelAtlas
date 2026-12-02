import path from 'node:path';
import { watch } from 'chokidar';
import { KnowledgeStore } from '@relatlas/core';
import { SqliteKnowledgeIndex } from '@relatlas/storage';
import { createServer } from './server';
import { dataRoot, port, repositoryRoot, vaultPath } from './config';

const index = await SqliteKnowledgeIndex.open(vaultPath, dataRoot);
const store = new KnowledgeStore(vaultPath, index);
try { await store.reload(); }
catch (error) { console.error('无法建立 Vault 索引，服务仅提供状态和重新索引。', error); }
const recovery = index.status().recovery;
if (recovery) console.warn('损坏索引已隔离：', recovery);
const server = createServer(store, path.join(repositoryRoot, 'apps/web/dist'));
let timer: ReturnType<typeof setTimeout> | undefined;
const watcher = watch(vaultPath, { ignoreInitial: true, followSymlinks: false, ignored: /(^|[/\\])\.[^/\\]+/, awaitWriteFinish: { stabilityThreshold: 250, pollInterval: 100 } });
watcher.on('all', (_event, file) => {
  if (!file.toLowerCase().endsWith('.md')) return;
  store.markIndexStale();
  clearTimeout(timer);
  timer = setTimeout(() => store.reload().catch(error => console.error('重新索引失败', error)), 300);
});
watcher.on('error', error => { store.markIndexStale(); console.error('文件监测错误', error); });
try { await server.listen({ port, host: '127.0.0.1' }); }
catch (error) { clearTimeout(timer); await watcher.close(); await store.whenIdle(); index.close(); throw error; }
console.log(`RelAtlas core: http://127.0.0.1:${port}\nVault: ${vaultPath}\nIndex: ${index.paths.indexFile}`);
async function close() { clearTimeout(timer); await watcher.close(); await server.close(); await store.whenIdle(); index.close(); }
process.once('SIGINT', () => void close());
process.once('SIGTERM', () => void close());
