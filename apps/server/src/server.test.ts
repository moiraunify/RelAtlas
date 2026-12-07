import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import fs from 'node:fs/promises';
import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { syncBuiltinESMExports } from 'node:module';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { gzipSync, gunzipSync } from 'node:zlib';
import { test } from 'node:test';
import { KnowledgeStore } from '@relatlas/core';
import { SqliteKnowledgeIndex } from '@relatlas/storage';
import { fixture } from '../../../packages/core/src/test-fixture';
import { createServer } from './server';

test('HTTP validates inputs, exposes consistent graphs, and writes only new drafts', async t => {
  const { store, put } = await fixture(t);
  await put('hello.md', 'hello', { title: '知识笔记' }, '中文检索测试'); await store.reload();
  const server = createServer(store); t.after(() => server.close());
  const result = await server.inject('/api/v1/graphs/global');
  assert.equal(result.statusCode, 200);
  assert.ok(result.json().nodes.every((n: { kind: string }) => n.kind === 'project'));
  assert.equal((await server.inject('/api/v1/search?q=%E4%B8%AD%E6%96%87')).json().hits[0].node.id, 'hello');
  assert.equal((await server.inject('/api/v1/search?limit=-1')).statusCode, 400);
  assert.equal((await server.inject('/api/v1/graphs/classic?projectId=missing')).statusCode, 404);
  assert.equal((await server.inject('/api/v1/nodes/missing')).statusCode, 404);
  const draft = await server.inject({ method: 'POST', url: '/api/v1/drafts', payload: { title: '草稿', markdown: '内容', projectIds: ['p1'] } });
  assert.equal(draft.statusCode, 201);
  assert.equal((await server.inject(`/api/v1/nodes/${draft.json().node.id}`)).json().markdown.trim(), '内容');
});

test('arbitrary browser origins and Host headers are rejected, including read-only routes', async t => {
  const { store } = await fixture(t); await store.reload();
  const server = createServer(store); t.after(() => server.close());
  assert.equal((await server.inject({ url: '/api/v1/projects', headers: { origin: 'https://example.com' } })).statusCode, 403);
  assert.equal((await server.inject({ url: '/api/v1/projects', headers: { host: 'example.com' } })).statusCode, 403);
  assert.equal((await server.inject({ url: '/api/v1/projects', headers: { origin: 'http://127.0.0.1:5173' } })).statusCode, 200);
});

test('precomputed land binaries support gzip and immutable hashed caching', async t => {
  const { store, directory } = await fixture(t); await store.reload();
  const webRoot = path.join(directory, 'web');
  await mkdir(path.join(webRoot, 'assets'), { recursive: true });
  await writeFile(path.join(webRoot, 'index.html'), '<html>test</html>');
  const binary = Buffer.from([0, 10, 128, 255]);
  await writeFile(path.join(webRoot, 'assets', 'globe-land-ABcd_123.bin'), binary);
  await writeFile(path.join(webRoot, 'assets', 'globe-land-ABcd_123.bin.gz'), gzipSync(binary));
  const server = createServer(store, webRoot); t.after(() => server.close());
  const plain = await server.inject('/assets/globe-land-ABcd_123.bin');
  assert.equal(plain.statusCode, 200);
  assert.deepEqual(plain.rawPayload, binary);
  const land = await server.inject({ url: '/assets/globe-land-ABcd_123.bin', headers: { 'accept-encoding': 'gzip' } });
  assert.equal(land.statusCode, 200);
  assert.equal(land.headers['content-encoding'], 'gzip');
  assert.match(String(land.headers['content-type']), /octet-stream/);
  assert.equal(land.headers['cache-control'], 'public, max-age=31536000, immutable');
  assert.deepEqual(gunzipSync(land.rawPayload), binary);
});

test('archive retains POSIX mode and indexes even if post-publication journal updates fail', { skip: process.platform === 'win32' }, async t => {
  const { directory } = await fixture(t);
  const dataRoot = await mkdtemp(path.join(tmpdir(), 'relatlas-test-index-'));
  const index = await SqliteKnowledgeIndex.open(directory, dataRoot);
  const store = new KnowledgeStore(directory, index);
  const server = createServer(store);
  t.after(async () => { await server.close(); index.close(); await rm(dataRoot, { recursive: true, force: true }); });
  await store.reload();
  const project = store.projects().find(item => item.id === 'p1')!;
  const file = path.join(directory, project.filePath);
  await fs.chmod(file, 0o600);
  const rename = fs.rename;
  const injected = new Set<string>();
  const spy = t.mock.method(fs, 'rename', async (source: Parameters<typeof rename>[0], dest: Parameters<typeof rename>[1]) => {
    if (path.basename(String(dest)) === 'operation.json') {
      const { state } = JSON.parse(await readFile(source, 'utf8'));
      if (state === 'file_committed' || state === 'indexed') {
        injected.add(state);
        throw Object.assign(new Error('Simulated journal-only I/O failure'), { code: 'EIO' });
      }
    }
    return rename(source, dest);
  });
  syncBuiltinESMExports();
  try {
    const result = await server.inject({ method: 'POST', url: '/api/v1/projects/p1/archive', payload: { expectedRevision: project.revision } });
    assert.deepEqual(injected, new Set(['file_committed', 'indexed']));
    assert.equal(result.statusCode, 200, result.body);
    assert.equal(result.json().operation.receipt.journalPending, true);
    assert.equal(result.json().operation.receipt.fileEffect, 'published');
    assert.equal(result.json().operation.receipt.projection, 'current');
    assert.equal((await fs.stat(file)).mode & 0o777, 0o600);
    assert.equal(index.readSnapshot()?.notes.find(note => note.node.id === 'p1')?.node.projectStatus, 'archived');
    assert.equal((await server.inject('/api/v1/status')).json().sync.state, 'current');
  } finally { spy.mock.restore(); syncBuiltinESMExports(); }
});

test('a late save on the captured file yields an applied conflict without overwriting either version', { skip: process.platform === 'win32' }, async t => {
  const { directory, store } = await fixture(t);
  await store.reload();
  const server = createServer(store); t.after(() => server.close());
  const project = store.projects().find(item => item.id === 'p1')!;
  const file = await fs.realpath(path.join(directory, project.filePath));
  const held = await fs.open(file, 'a');
  const read = fs.readFile;
  const note = '\nExternal edit to the old open file\n';
  let wrote = false;
  const spy = t.mock.method(fs, 'readFile', async (source: Parameters<typeof read>[0], ...args: unknown[]) => {
    if (!wrote && typeof source === 'string' && path.basename(source) === 'captured.md'
      && /project_status: archived/.test(await read(file, 'utf8').catch(() => ''))) {
      wrote = true;
      await held.appendFile(note);
    }
    return Reflect.apply(read, fs, [source, ...args]);
  });
  syncBuiltinESMExports();
  try {
    const result = await server.inject({ method: 'POST', url: '/api/v1/projects/p1/archive', payload: { expectedRevision: project.revision } });
    assert.equal(wrote, true);
    assert.equal(result.statusCode, 409, result.body);
    const { receipt } = result.json().error;
    assert.equal(receipt.fileEffect, 'published');
    assert.equal(receipt.conflict, true);
    assert.match(await readFile(file, 'utf8'), /project_status: archived/);
    assert.ok(!(await readFile(file, 'utf8')).includes(note));
    assert.ok((await readFile(path.join(directory, receipt.recoveryPath, 'captured.md'), 'utf8')).includes(note));
    assert.equal(receipt.projection, 'current');
    assert.ok(store.projects('archived').some(item => item.id === 'p1'));
  } finally { spy.mock.restore(); syncBuiltinESMExports(); await held.close(); }
});

test('unsupported hard-link creation is explicit and does not change the Vault', async t => {
  const { directory, store } = await fixture(t);
  await store.reload();
  const server = createServer(store); t.after(() => server.close());
  const project = store.projects().find(item => item.id === 'p1')!;
  const file = await fs.realpath(path.join(directory, project.filePath));
  const original = await readFile(file, 'utf8');
  const link = fs.link;
  const spy = t.mock.method(fs, 'link', async (source: Parameters<typeof link>[0], dest: Parameters<typeof link>[1]) => {
    if (String(dest).startsWith(path.join(path.dirname(file), 'project-')) && String(dest).endsWith('.md')) {
      throw Object.assign(new Error('Simulated unsupported publication'), { code: 'ENOTSUP' });
    }
    await link(source, dest);
  });
  syncBuiltinESMExports();
  try {
    const result = await server.inject({ method: 'POST', url: '/api/v1/projects', payload: { title: 'unsupported publication' } });
    assert.equal(result.statusCode, 500, result.body);
    assert.equal(result.json().error.code, 'FILESYSTEM_UNSUPPORTED');
    assert.equal(result.json().error.receipt.fileEffect, 'not_applied');
    assert.equal(await readFile(file, 'utf8'), original);
    await store.reload();
    assert.ok(store.projects('active').some(item => item.id === 'p1'));
    assert.equal(store.projects().length, 2);
  } finally { spy.mock.restore(); syncBuiltinESMExports(); }
});

test('a successful archive keeps the displaced inode and diagnoses edits made later, including after restart', { skip: process.platform === 'win32' }, async t => {
  const { directory, store } = await fixture(t);
  await store.reload();
  const server = createServer(store); t.after(() => server.close());
  const project = store.projects().find(item => item.id === 'p1')!;
  const file = path.join(directory, project.filePath);
  await fs.chmod(file, 0o640);
  const held = await fs.open(file, 'a');
  t.after(() => held.close());
  const response = await server.inject({ method: 'POST', url: '/api/v1/projects/p1/archive', payload: { expectedRevision: project.revision } });
  assert.equal(response.statusCode, 200, response.body);
  const captureRelative = `${response.json().operation.receipt.recoveryPath}/captured.md`;
  const captured = path.join(directory, captureRelative);
  assert.equal((await fs.stat(captured)).ino, (await held.stat()).ino);
  assert.notEqual((await fs.stat(file)).ino, (await held.stat()).ino);
  assert.equal((await fs.stat(file)).mode & 0o777, 0o640);
  assert.ok(!store.status().diagnostics.some(d => d.filePath === captureRelative));
  const edit = '\nExternal edit made after the archive response\n';
  await held.appendFile(edit);
  const reopened = new KnowledgeStore(directory);
  await reopened.reload();
  assert.ok(reopened.status().diagnostics.some(d => d.filePath === captureRelative));
  assert.equal(reopened.status().sync.state, 'current');
  assert.ok(reopened.projects('archived').some(item => item.id === 'p1'));
  assert.ok((await readFile(captured, 'utf8')).includes(edit));
  assert.ok(!(await readFile(file, 'utf8')).includes(edit));
});

test('independent stores cannot publish duplicate projects or drafts for the same request ID', async t => {
  const { directory, store } = await fixture(t);
  const second = new KnowledgeStore(directory);
  await Promise.all([store.reload(), second.reload()]);
  const a = createServer(store), b = createServer(second);
  t.after(async () => { await a.close(); await b.close(); });
  const vault = await fs.realpath(directory);
  for (const action of ['create', 'draft'] as const) {
    const project = action === 'create';
    const url = project ? '/api/v1/projects' : '/api/v1/drafts';
    const requestId = randomUUID();
    const title = `同键竞争 ${action}`;
    const payload = project ? { title, requestId } : { title, requestId, markdown: '同一次请求', projectIds: ['p1'] };
    const journal = path.join(vault, project ? '.relatlas-project-operations' : '.relatlas-draft-operations', `${action}-${requestId}`, 'operation.json');
    const lstat = fs.lstat;
    let missed = 0, release!: () => void;
    const bothObservedMissing = new Promise<void>(resolve => { release = resolve; });
    const timeout = setTimeout(release, 2_000);
    const spy = t.mock.method(fs, 'lstat', async (file: Parameters<typeof lstat>[0], ...args: unknown[]) => {
      try { return await Reflect.apply(lstat, fs, [file, ...args]); }
      catch (error) {
        if (file === journal && (error as NodeJS.ErrnoException).code === 'ENOENT' && missed < 2) {
          if (++missed === 2) release();
          await bothObservedMissing;
        }
        throw error;
      }
    });
    syncBuiltinESMExports();
    const results = await Promise.all([a, b].map(server => server.inject({ method: 'POST', url, payload })))
      .finally(() => { clearTimeout(timeout); release(); spy.mock.restore(); syncBuiltinESMExports(); });
    assert.equal(results.filter(response => response.statusCode === 201).length, 1, results.map(r => r.body).join('\n'));
    const original = results.find(response => response.statusCode === 201)!.json();
    const replay = await a.inject({ method: 'POST', url, payload });
    assert.equal(replay.statusCode, 200, replay.body);
    assert.equal(replay.json().receipt.replayed, true);
    const object = project ? 'project' : 'node';
    assert.equal(replay.json()[object].id, original[object].id);
    const clash = await b.inject({ method: 'POST', url, payload: { ...payload, title: '不同参数' } });
    assert.equal(clash.statusCode, 409, clash.body);
    assert.equal(clash.json().error.code, 'IDEMPOTENCY_CONFLICT');
    const subdirectory = path.join(directory, project ? 'Projects' : 'AI outputs');
    const files = await readdir(subdirectory);
    const contents = await Promise.all(files.filter(f => f.endsWith('.md')).map(f => readFile(path.join(subdirectory, f), 'utf8')));
    assert.equal(contents.filter(raw => raw.includes(title)).length, 1);
  }
});
