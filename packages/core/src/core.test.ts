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

test('project membership defaults to connecting the center and can opt out for any node kind', async t => {
  const { store, put } = await fixture(t);
  await put('default.md', 'default');
  await put('explicit.md', 'explicit', { connect_to_project: true });
  for (const type of ['note', 'person', 'organization', 'concept', 'source', 'place', 'event']) {
    await put(`${type}.md`, type, { type, projects: ['p1', 'p2'], connect_to_project: false,
      relations: [{ target: 'default', type: 'related_to', reason: '直接关系' }] }, `可搜索的${type}`);
  }
  await store.reload();
  const graph = store.projectGraph('p1');
  assert.equal(graph.nodes.length, 10);
  assert.equal(graph.edges.filter(e => e.type === 'member_of').length, 2);
  assert.equal(graph.edges.filter(e => e.type === 'related_to').length, 7);
  assert.equal(store.projects().find(p => p.id === 'p1')?.nodeCount, 9);
  assert.equal(store.search('可搜索', 'p1').length, 7);
  assert.equal(store.projectGraph('p2').nodes.length, 8);
  assert.equal(store.projectGraph('p2').edges.length, 0);
  assert.equal(store.globalGraph().edges[0].evidenceIds.length, 7);
  await store.reload();
  assert.deepEqual(store.projectGraph('p1'), graph);
  // Switching the generic flag back on restores the edge without losing content.
  await put('person.md', 'person', { type: 'person', connect_to_project: true }, '原正文');
  await store.reload();
  assert.ok(store.read('person').edges.some(e => e.type === 'member_of'));
  assert.equal(store.read('person').markdown.trim(), '原正文');
  assert.throws(() => parseNote('---\nrelatlas_id: invalid\ntitle: invalid\nconnect_to_project: "false"\n---\n', 'invalid.md'), /connect_to_project/);
});

test('drafts can opt out of center connections without losing membership after rebuilding', async t => {
  const { store } = await fixture(t);
  await store.reload();
  const a = await store.createDraft({ title: '有归属无中心线', markdown: '正文', projectIds: ['p1'], connectToProject: false });
  assert.deepEqual(a.node.projectIds, ['p1']);
  assert.deepEqual(a.edges, []);
  await store.reload();
  assert.ok(store.projectGraph('p1').nodes.some(n => n.id === a.node.id));
  assert.equal(store.search('有归属', 'p1')[0].node.id, a.node.id);
  assert.deepEqual(store.read(a.node.id).edges, []);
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
