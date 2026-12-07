import path from 'node:path';
import { watch } from 'chokidar';
import { RelAtlasError, type KnowledgeStore } from '@relatlas/core';

const operationRoot = '.relatlas-project-operations';
const operationPath = /^\.relatlas-project-operations\/[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}(?:\/captured\.md)?$/i;
const changeEvents = new Set(['add', 'change', 'unlink']);

export async function watchVault(store: KnowledgeStore) {
  const vaultPath = store.vaultPath;
  const relativePath = (file: string) => path.relative(vaultPath, file).split(path.sep).join('/');
  const watcher = watch(vaultPath, {
    ignoreInitial: true, followSymlinks: false,
    ignored: file => {
      const relative = relativePath(file);
      // Recovery evidence is watched, but remains excluded from the Markdown projection.
      return relative !== operationRoot && !operationPath.test(relative) && relative.split('/').some(part => part.startsWith('.'));
    },
    awaitWriteFinish: { stabilityThreshold: 250, pollInterval: 100 },
  });
  let starting = true, requested = false, refreshing = false, closing = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let due = Infinity, retryDelay = 600;
  const needsManualRecovery = (error: unknown) => error instanceof RelAtlasError && error.code === 'RECOVERY_REQUIRED';

  function schedule(delay = 300) {
    if (closing) return;
    if (starting || refreshing) { requested = true; return; }
    const nextDue = Date.now() + delay;
    if (due <= nextDue) return;
    clearTimeout(timer);
    due = nextDue;
    timer = setTimeout(() => void refresh(), delay);
  }

  async function refresh() {
    due = Infinity;
    refreshing = true;
    let retry = 0;
    try { await store.refreshPaths(); retryDelay = 600; }
    catch (error) {
      console.error('重新索引失败', error);
      if (!needsManualRecovery(error)) {
        // Without a matching unlink event, ENOENT is not proof of deletion. Rescan
        // the Vault on the next attempt to discover moves without replaying a write.
        if (error instanceof RelAtlasError && error.code === 'VAULT_READ_FAILED'
          && (error.cause as NodeJS.ErrnoException | undefined)?.code === 'ENOENT') store.markIndexStale();
        retry = retryDelay;
        retryDelay = Math.min(retryDelay * 2, 30_000);
      }
    } finally {
      refreshing = false;
      if (requested) { requested = false; schedule(); }
      else if (retry) schedule(retry);
    }
  }

  watcher.on('all', (event, file) => {
    const relative = relativePath(file);
    if (relative === operationRoot || operationPath.test(relative)) {
      if (event !== 'unlinkDir' && !(relative.endsWith('/captured.md') && changeEvents.has(event))) return;
      store.markProjectRecoveryDirty();
    } else if (event === 'unlinkDir') {
      // A directory removal can race with the delivery of its child events.
      store.markIndexStale();
    } else if (changeEvents.has(event) && file.toLowerCase().endsWith('.md')) {
      if (!relative || relative === '..' || relative.startsWith('../') || path.isAbsolute(relative)) store.markIndexStale();
      else store.markPathsDirty([{ filePath: relative, deleted: event === 'unlink' }]);
    } else return;
    schedule();
  });
  watcher.on('error', error => {
    store.markIndexStale();
    console.error('文件监测错误', error);
    schedule();
  });

  // Mark dirtied paths during the startup scan for a subsequent pass.
  await new Promise<void>(resolve => watcher.once('ready', resolve));
  requested = false;
  let retryStartup = false;
  try { await store.reload(); }
  catch (error) {
    console.error('无法建立 Vault 索引，服务暂只提供状态和重新索引。', error);
    retryStartup = !needsManualRecovery(error);
  }
  starting = false;
  if (requested || retryStartup) { requested = false; schedule(); }
  return {
    schedule,
    async close() { closing = true; clearTimeout(timer); await watcher.close(); },
  };
}
