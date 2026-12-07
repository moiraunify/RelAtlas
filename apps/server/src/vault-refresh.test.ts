import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdtemp, open, readFile, readdir, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { test } from 'node:test';
import { KnowledgeStore } from '@relatlas/core';
import { SqliteKnowledgeIndex } from '@relatlas/storage';
import { fixture } from '../../../packages/core/src/test-fixture';
import { createServer } from './server';
import { watchVault } from './vault-refresh';

async function until(check: () => boolean) {
  const deadline = Date.now() + 5000;
  while (!check()) {
    assert.ok(Date.now() < deadline, 'Vault refresh did not reach the expected state');
    await delay(20);
  }
}

test('published project triggers index-only retries without another client request or file publication', async t => {
  const { directory } = await fixture(t);
  const dataRoot = await mkdtemp(path.join(tmpdir(), 'relatlas-refresh-index-'));
  const index = await SqliteKnowledgeIndex.open(directory, dataRoot);
  const store = new KnowledgeStore(directory, index);
  const refresh = await watchVault(store);
  let scheduled = 0;
  const app = createServer(store, undefined, { onIndexPending: () => { scheduled++; refresh.schedule(); } });
  const update = index.update.bind(index);
  let attempts = 0;
  t.mock.method(index, 'update', (previous: Parameters<typeof update>[0], next: Parameters<typeof update>[1]) => {
    if (next.notes.some(({ node }) => node.title === 'Project waiting for an index') && ++attempts <= 2) {
      throw new Error('Simulated temporary index failure');
    }
    return update(previous, next);
  });
  try {
    const first = await app.inject({ method: 'POST', url: '/api/v1/projects', payload: { title: 'Project waiting for an index', requestId: randomUUID() } });
    assert.equal(first.statusCode, 503, first.body);
    assert.equal(scheduled, 1);
    const { receipt } = first.json().error;
    assert.equal(receipt.fileEffect, 'published');
    assert.equal(receipt.projection, 'pending');
    assert.equal(store.status().sync.state, 'stale');
    const fileName = path.join(directory, 'Projects', `${receipt.projectId}.md`);
    const before = await stat(fileName);
    const bytes = await readFile(fileName);
    await until(() => store.status().sync.state === 'current' && store.projects().some(p => p.id === receipt.projectId));
    assert.ok(attempts >= 3);
    assert.ok(index.readSnapshot()?.notes.some(({ node }) => node.id === receipt.projectId));
    const after = await stat(fileName);
    assert.deepEqual([after.ino, after.mtimeMs], [before.ino, before.mtimeMs]);
    assert.deepEqual(await readFile(fileName), bytes);
    assert.deepEqual((await readdir(path.join(directory, 'Projects'))).filter(n => n.startsWith('project-')), [`${receipt.projectId}.md`]);
  } finally {
    await refresh.close();
    await app.close();
    await store.whenIdle();
    index.close();
    await rm(dataRoot, { recursive: true, force: true });
  }
});

test('a capture-only watcher event publishes a diagnostic after a successful lifecycle request', { skip: process.platform === 'win32' }, async t => {
  const { directory, store } = await fixture(t);
  const recoveryEvents = t.mock.method(store, 'markProjectRecoveryDirty');
  const refresh = await watchVault(store);
  const app = createServer(store);
  const note = store.read('p1').node;
  const target = path.join(directory, note.filePath);
  const held = await open(target, 'a');
  try {
    const response = await app.inject({ method: 'POST', url: '/api/v1/projects/p1/archive', payload: { expectedRevision: note.revision } });
    assert.equal(response.statusCode, 200, response.body);
    const { receipt } = response.json().operation;
    await until(() => recoveryEvents.mock.callCount() > 0 && store.status().sync.state === 'current');
    const seen = recoveryEvents.mock.callCount();
    const revision = store.status().graphRevisions.global;
    const marker = 'Late external edit via the old descriptor.';
    await held.appendFile(`\n${marker}\n`);
    const captured = `${receipt.recoveryPath}/captured.md`;
    await until(() => recoveryEvents.mock.callCount() > seen && store.status().diagnostics.some(d => d.filePath === captured));
    assert.equal(store.status().sync.state, 'current');
    assert.equal(store.status().graphRevisions.global, revision);
    assert.ok(!(await readFile(target, 'utf8')).includes(marker));
    assert.ok((await readFile(path.join(directory, captured), 'utf8')).includes(marker));
  } finally {
    await held.close();
    await refresh.close();
    await app.close();
    await store.whenIdle();
  }
});

test('a saved project creation key cannot be submitted to a different Vault', async t => {
  const { store } = await fixture(t);
  await store.reload();
  const app = createServer(store, undefined, { vaultKey: 'active-vault' });
  t.after(() => app.close());
  const payload = { title: 'Recovered creation', requestId: randomUUID() };
  const status = await app.inject('/api/v1/status');
  assert.equal(status.json().vaultKey, 'active-vault');
  const rejected = await app.inject({ method: 'POST', url: '/api/v1/projects', headers: { 'X-RelAtlas-Vault-Key': 'previous-vault' }, payload });
  assert.equal(rejected.statusCode, 409, rejected.body);
  assert.equal(rejected.json().error.code, 'VAULT_CHANGED');
  assert.equal(store.projects().length, 2);
  const created = await app.inject({ method: 'POST', url: '/api/v1/projects', headers: { 'X-RelAtlas-Vault-Key': 'active-vault' }, payload });
  assert.equal(created.statusCode, 201, created.body);
});
