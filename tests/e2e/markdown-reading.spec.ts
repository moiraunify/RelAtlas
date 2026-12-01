import { test, expect } from '@playwright/test';

test('Markdown headings keep a clear hierarchy across widths and layout scales', async ({ page }) => {
  await page.route('**/api/v1/nodes/welcome', route => route.fulfill({ json: {
    node: { id: 'welcome', title: 'Markdown 阅读排版', kind: 'note', projectIds: ['relatlas'], summary: '', tags: [], filePath: 'Notes/reading.md', revision: 'reading-test', demo: true },
    edges: [], relatedNodes: [],
    markdown: '# 一级标题\n\n## 核心架构与机制\n\n### **前端表达与运行时执行**\n\n应用需要表达先生成什么、哪些分支可以独立并行。运行时负责已有状态的复用，使知识正文保持清晰可读。\n\n### RadixAttention 与共享前缀\n\n#### 四级标题\n\n##### 五级标题\n\n###### 六级标题\n\n- 列表内容\n- 阅读 [来源](https://example.com) 与 `inline_code`\n\n```ts\nconst title = "中文代码示例";\n```\n\n## 这是一个用于验证窄面板换行的较长二级标题与没有空格的LongIdentifierThatMustNotOverflowTheReadingPanel',
  } }));
  await page.goto('/');
  const markdown = page.locator('.markdown');
  await expect(markdown.getByRole('heading', { name: '核心架构与机制', exact: true })).toBeVisible();
  for (const width of [1440, 1000, 390]) {
    await page.setViewportSize({ width, height: 1000 });
    // CSS layout scaling is a separate smoke check, not browser UI zoom emulation.
    for (const scale of [0.8, 1, 1.25, 1.5]) {
      await page.evaluate(value => { document.documentElement.style.zoom = String(value); }, scale);
      const metrics = await markdown.evaluate(element => {
        const style = getComputedStyle(element);
        const headings = [1, 2, 3, 4, 5, 6].map(level => {
          const heading = element.querySelector(`h${level}`)!;
          const computed = getComputedStyle(heading);
          return { size: parseFloat(computed.fontSize), weight: Number(computed.fontWeight), lineHeight: parseFloat(computed.lineHeight) };
        });
        const h3 = element.querySelector('h3')!, strong = h3.querySelector('strong')!;
        return { headings, bodySize: parseFloat(style.fontSize), bodyLine: parseFloat(style.lineHeight), strongWeight: getComputedStyle(strong).fontWeight, headingWeight: getComputedStyle(h3).fontWeight, overflows: element.scrollWidth > element.clientWidth + 1 };
      });
      for (let index = 1; index < metrics.headings.length; index++) {
        expect(metrics.headings[index - 1].size).toBeGreaterThan(metrics.headings[index].size);
        expect(metrics.headings[index].weight).toBeLessThanOrEqual(metrics.headings[index - 1].weight);
      }
      expect(metrics.bodySize).toBeGreaterThanOrEqual(14);
      expect(metrics.bodyLine / metrics.bodySize).toBeGreaterThanOrEqual(1.7);
      for (const heading of metrics.headings) expect(heading.lineHeight / heading.size).toBeGreaterThanOrEqual(1.3);
      expect(metrics.strongWeight).toBe(metrics.headingWeight);
      expect(metrics.overflows).toBe(false);
      await expect(page.locator('.detail-scroll>h2')).toHaveCSS('font-size', '19px');
    }
  }
  await page.evaluate(() => { document.documentElement.style.zoom = ''; });
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.locator('.detail-scroll').evaluate(element => { element.scrollTop = 0; });
  await page.screenshot({ path: '.data/previews/markdown-reading.png' });
});
