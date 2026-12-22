import { test, expect } from '@playwright/test';
import { titleHtml } from '../../apps/web/src/MathTitle';

test('title math is explicit, escapes HTML and safely falls back on invalid input', () => {
  expect(titleHtml('plain (1+x)^(1/x)')).not.toContain('katex');
  expect(titleHtml('中文 $x^2$ 和 $$\\frac{1}{n}$$').match(/class="katex"/g)).toHaveLength(2);
  expect(titleHtml('<img src=x onerror=alert(1)> $x$')).toContain('&lt;img');
  expect(titleHtml('$\\unknownCommand{x}$')).toBe('$\\unknownCommand{x}$');
  expect(titleHtml(String.raw`cost \$5`)).not.toContain('katex');
});

test('formula titles render in details, graph labels, search, relations and hover', async ({ page }) => {
  const title = '重要极限：$(1+x)^{1/x}$';
  const node = { id: 'welcome', title, kind: 'concept', projectIds: ['relatlas'], summary: '', tags: [], filePath: 'Notes/math.md', revision: 'math-title-test', demo: true };
  const root = { ...node, id: 'relatlas', title: '测试项目', kind: 'project' };
  const peer = { ...node, id: 'peer', title: '辅助 $a^2$' };
  const edges = [{ id: 'parent', source: 'welcome', target: 'relatlas', type: 'member_of', status: 'explicit', reason: '归属', evidenceIds: ['welcome'] }, { id: 'relation', source: 'welcome', target: 'peer', type: 'related_to', status: 'confirmed', reason: '关联', evidenceIds: ['welcome'] }];
  await page.route('**/api/v1/nodes/welcome', route => route.fulfill({ json: { node, edges, relatedNodes: [root, peer], markdown: '# 正文 $x^2$' } }));
  await page.route('**/api/v1/nodes/peer', route => route.fulfill({ json: { node: peer, edges: [edges[1]], relatedNodes: [node], markdown: '辅助正文' } }));
  await page.route('**/api/v1/graphs/classic?*', route => route.fulfill({ json: { nodes: [root, node, peer], edges, revision: 'math-title' } }));
  await page.route('**/api/v1/search?*', route => route.fulfill({ json: { hits: [{ node, excerpt: title, score: 1 }] } }));
  await page.goto('/');
  await expect(page.locator('.detail-scroll>h2 .katex')).toHaveCount(1);
  await expect(page.locator('.relations .math-title .katex')).toHaveCount(1);
  const label = page.locator('.graph-math-label').filter({ hasText: '重要极限' });
  await expect(label.locator('.katex')).toBeVisible();
  await expect(page.locator('.graph-stage[data-graph="classic"]')).toHaveAttribute('aria-busy', 'false');
  await label.click();
  await expect(page.locator('.detail-scroll>h2 .katex')).toBeVisible();
  const box = (await label.boundingBox())!;
  let found = false;
  for (let dy = -3; dy >= -100; dy -= 3) {
    await page.mouse.move(box.x + box.width / 2, box.y + dy);
    if (await page.locator('.graph-tooltip .katex').isVisible()) { found = true; break; }
  }
  expect(found).toBe(true);
  const color = await label.evaluate(el => getComputedStyle(el).color);
  const canvas = await page.locator('.graph-render canvas').elementHandle();
  await page.getByRole('button', { name: '设置', exact: true }).click();
  await page.getByRole('button', { name: '外观', exact: true }).click();
  await page.getByRole('radio', { name: '浅色', exact: true }).check();
  await page.getByLabel('主题', { exact: true }).selectOption('forest');
  await page.getByRole('button', { name: '返回应用', exact: true }).click();
  await expect.poll(() => label.evaluate(el => getComputedStyle(el).color)).not.toBe(color);
  expect(await canvas!.evaluate(el => el === document.querySelector('.graph-render canvas'))).toBe(true);
  await expect(label.locator('.katex')).toBeVisible();
  await page.getByRole('textbox', { name: '搜索知识库' }).fill('重要极限');
  await expect(page.locator('.search-results .math-title .katex')).toHaveCount(1);
  await expect(page.locator('.math-title .katex-error')).toHaveCount(0);
  await page.locator('.search-results button').first().click();
  await page.locator('.relations button').click();
  await expect(page.locator('[data-math-node-id="peer"] .katex')).toBeVisible();
  await expect(page.locator('[data-math-node-id="welcome"]')).toHaveCount(0);
});
