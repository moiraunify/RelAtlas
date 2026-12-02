import { test, expect } from '@playwright/test';

test('knowledge Markdown renders heading, inline and display math while preserving code', async ({ page }) => {
  await page.route('**/api/v1/nodes/welcome', route => route.fulfill({ json: {
    node: { id: 'welcome', title: '公式阅读', kind: 'note', projectIds: ['relatlas'], summary: '', tags: [], filePath: 'Notes/math.md', revision: 'math-test', demo: true },
    edges: [], relatedNodes: [],
    markdown: '# 极限：$(1+x)^{1/x}$\n\n行内公式 $a^2+b^2=c^2$。\n\n$$\n\\sum_{n=1}^{N} n=\\frac{N(N+1)}{2}\n$$\n\n`$not_math$`\n\n<script>window.mathUnsafe = true</script>',
  } }));
  await page.goto('/');
  const article = page.locator('.markdown');
  await expect(article.locator('h1 .katex')).toBeVisible();
  await expect(article.locator('.katex')).toHaveCount(3);
  await expect(article.locator('.katex-display')).toHaveCount(1);
  await expect(article.locator('.katex-error')).toHaveCount(0);
  await expect(article.locator('code')).toHaveText('$not_math$');
  await expect(article.locator('script')).toHaveCount(0);
  expect(await page.evaluate(() => (window as Window & { mathUnsafe?: boolean }).mathUnsafe)).toBeUndefined();
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 1000 });
    await expect(article.locator('.katex-display')).toHaveCSS('overflow-x', 'auto');
  }
});
