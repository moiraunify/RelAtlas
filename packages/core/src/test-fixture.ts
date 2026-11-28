import assert from 'node:assert/strict';
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { KnowledgeStore } from './index';

export async function fixture(t: { after: (fn: () => Promise<void>) => void }) {
  const directory = await mkdtemp(path.join(tmpdir(), 'relatlas-test-'));
  t.after(async () => {
    const relative = path.relative(tmpdir(), directory);
    assert.ok(!relative.startsWith('..') && !path.isAbsolute(relative) && relative.startsWith('relatlas-test-'));
    await rm(directory, { recursive: true, force: true });
  });
  async function put(file: string, id: string, extra: Record<string, unknown> = {}, body = '') {
    const metadata = { relatlas_id: id, title: id, type: 'note', projects: ['p1'], ...extra };
    await mkdir(path.dirname(path.join(directory, file)), { recursive: true });
    await writeFile(path.join(directory, file), `---\n${Object.entries(metadata).map(([k, v]) => `${k}: ${JSON.stringify(v)}`).join('\n')}\n---\n\n${body}`, 'utf8');
  }
  await put('Projects/one.md', 'p1', { type: 'project', projects: [] });
  await put('Projects/two.md', 'p2', { type: 'project', projects: [] });
  const store = new KnowledgeStore(directory);
  return { directory, put, store };
}
