import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mkdtemp, rename, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { parseNote } from './index';
import { fixture } from './test-fixture';

test('Markdown code examples do not create links; wiki aliases and Markdown links do', () => {
  const parsed = parseNote('---\nrelatlas_id: test\ntitle: test\n---\n[[Actual|名称]] `[[Inline]]`\n\n```md\n[[Code]]\n```\n[Other](Other.md)', 'test.md');
  assert.deepEqual(parsed.links, ['Actual', 'Other.md']);
});

test('global graph contains projects only, with evidence for shared knowledge', async t => {
  const { store, put } = await fixture(t);
  await put('shared.md', 'shared', { projects: ['p1', 'p2'] }, '共同知识');
  await put('private.md', 'private', { projects: ['p2'] });
  await store.reload();
  const global = store.globalGraph();
  assert.deepEqual(global.nodes.map(n => n.id).sort(), ['p1', 'p2']);
  assert.equal(global.edges.length, 1);
  assert.deepEqual(global.edges[0].evidenceIds, ['shared']);
  assert.ok(!store.projectGraph('p1').nodes.some(n => n.id === 'private'));
});

test('renaming a file preserves stable identity and resolved title links', async t => {
  const { store, put, directory } = await fixture(t);
  await put('a.md', 'a', { title: '中文标题' }, '可检索的知识');
  await put('b.md', 'b', {}, '[[中文标题]]');
  await store.reload();
  await rename(path.join(directory, 'a.md'), path.join(directory, 'renamed.md'));
  await store.reload();
  assert.equal(store.read('a').node.filePath, 'renamed.md');
  assert.ok(store.read('b').edges.some(e => e.target === 'a'));
  assert.equal(store.search('知识')[0].node.id, 'a');
});

test('duplicate stable IDs quarantine both records instead of choosing silently', async t => {
  const { store, put } = await fixture(t);
  await put('a.md', 'duplicate'); await put('b.md', 'duplicate');
  await store.reload();
  assert.throws(() => store.read('duplicate'), /未找到/);
  assert.equal(store.status().diagnostics.filter(d => d.message.includes('重复')).length, 2);
});

test('ambiguous titles produce diagnostics, never arbitrary edges', async t => {
  const { store, put } = await fixture(t);
  await put('a/entry.md', 'a', { title: '同名' }); await put('b/entry.md', 'b', { title: '同名' });
  await put('source.md', 'source', {}, '[[同名]]'); await store.reload();
  assert.ok(!store.read('source').edges.some(e => e.type === 'wikilink'));
  assert.ok(store.status().diagnostics.some(d => d.message.includes('歧义')));
});

test('geography preserves relation provenance and skips ambiguous multi-location routes', async t => {
  const { store, put } = await fixture(t);
  await put('city.md', 'city', { type: 'place', location: { lat: 31, lng: 121, precision: 'city' } });
  await put('other.md', 'other', { type: 'place', location: { lat: 35, lng: 139 } });
  await put('a.md', 'a', { relations: [{ target: 'city', type: 'located_in', reason: '总部' }, { target: 'b', type: 'collaborates_with', reason: '合作，非航线' }] });
  await put('b.md', 'b', { relations: [{ target: 'other', type: 'located_in', reason: '办公室' }] });
  await store.reload();
  assert.equal(store.geographic().paths.length, 1);
  assert.equal(store.geographic().paths[0].edge.reason, '合作，非航线');
  await put('b.md', 'b', { relations: [{ target: 'city', type: 'located_in', reason: '分部' }, { target: 'other', type: 'located_in', reason: '总部' }] });
  await store.reload();
  assert.equal(store.geographic().markers.length, 3);
  assert.equal(store.geographic().paths.length, 0);
});

test('drafts use unique safe filenames, survive reindex, and validate project membership', async t => {
  const { store } = await fixture(t); await store.reload();
  const input = { title: '../../不会作为路径', markdown: '一条知识草稿', projectIds: ['p1'] };
  const a = await store.createDraft(input), b = await store.createDraft(input);
  assert.notEqual(a.node.id, b.node.id);
  assert.ok(a.node.filePath.startsWith('AI outputs/draft-'));
  await store.reload(); assert.equal(store.read(a.node.id).markdown.trim(), input.markdown);
  await assert.rejects(store.createDraft({ ...input, projectIds: ['missing'] }), /项目不存在/);
});

test('symlinked folders cannot import or receive files outside the vault', async t => {
  const { store, directory } = await fixture(t);
  const outside = await mkdtemp(path.join(tmpdir(), 'relatlas-test-'));
  t.after(async () => { const rel = path.relative(tmpdir(), outside); assert.ok(rel.startsWith('relatlas-test-') && !rel.startsWith('..')); await rm(outside, { recursive: true, force: true }); });
  await writeFile(path.join(outside, 'secret.md'), '---\nrelatlas_id: secret\ntitle: secret\n---\nprivate');
  await symlink(outside, path.join(directory, 'AI outputs'), process.platform === 'win32' ? 'junction' : 'dir');
  await store.reload();
  assert.throws(() => store.read('secret'));
  await assert.rejects(store.createDraft({ title: 'no', markdown: 'no', projectIds: ['p1'] }), /草稿目录/);
});
