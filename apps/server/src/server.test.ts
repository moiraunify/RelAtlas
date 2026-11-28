import assert from 'node:assert/strict';
import { test } from 'node:test';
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
