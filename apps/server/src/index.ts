import path from 'node:path';
import { watch } from 'chokidar';
import { KnowledgeStore } from '@relatlas/core';
import { SqliteKnowledgeIndex } from '@relatlas/storage';
import { createServer } from './server';
import { dataRoot, port, repositoryRoot, vaultPath } from './config';

const index = await SqliteKnowledgeIndex.open(vaultPath, dataRoot);
const store = new KnowledgeStore(vaultPath, index);
let timer: ReturnType<typeof setTimeout> | undefined;
let starting = true;
let changedDuringStartup = false;
let closing = false;
const watcher = watch(vaultPath, { ignoreInitial: true, followSymlinks: false, ignored: /(^|[/\\])\.[^/\\]+/, awaitWriteFinish: { stabilityThreshold: 250, pollInterval: 100 } });

function scheduleRefresh() {
  if (closing) return;
  if (starting) { changedDuringStartup = true; return; }
  clearTimeout(timer);
  timer = setTimeout(() => store.refreshPaths().catch(error => console.error('重新索引失败', error)), 300);
}
watcher.on('all', (event, file) => {
  if (event === 'unlinkDir') {
    // A directory removal can race with the delivery of its child events.
    store.markIndexStale();
  } else if ((event === 'add' || event === 'change' || event === 'unlink') && file.toLowerCase().endsWith('.md')) {
    const relative = path.relative(vaultPath, file).split(path.sep).join('/');
    if (!relative || relative === '..' || relative.startsWith('../') || path.isAbsolute(relative)) store.markIndexStale();
    else store.markPathsDirty([{ filePath: relative, deleted: event === 'unlink' }]);
  } else return;
  scheduleRefresh();
});
watcher.on('error', error => {
  store.markIndexStale();
  console.error('文件监测错误', error);
  scheduleRefresh();
});
// Start the full scan only after the initial watch is installed. Events arriving
// during the scan are retained in Core and receive their own refresh afterwards.
await new Promise<void>(resolve => watcher.once('ready', resolve));
changedDuringStartup = false;
try { await store.reload(); }
catch (error) { console.error('无法建立 Vault 索引，服务仅提供状态和重新索引。', error); }
starting = false;
if (changedDuringStartup) scheduleRefresh();

const recovery = index.status().recovery;
if (recovery) console.warn('损坏索引已隔离：', recovery);
const server = createServer(store, path.join(repositoryRoot, 'apps/web/dist'));
try { await server.listen({ port, host: '127.0.0.1' }); }
catch (error) { await stopWatching(); await store.whenIdle(); index.close(); throw error; }
console.log(`RelAtlas core: http://127.0.0.1:${port}\nVault: ${vaultPath}\nIndex: ${index.paths.indexFile}`);
async function stopWatching() { closing = true; clearTimeout(timer); await watcher.close(); }
async function close() { if (closing) return; await stopWatching(); await server.close(); await store.whenIdle(); index.close(); }
process.once('SIGINT', () => void close());
process.once('SIGTERM', () => void close());
