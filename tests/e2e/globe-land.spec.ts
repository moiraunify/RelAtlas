import { test, expect } from '@playwright/test';

test('globe reference and controls render before a delayed coastline', async ({ page }) => {
  let release!: () => void;
  const held = new Promise<void>(resolve => { release = resolve; });
  await page.route('**/globe-land.bin*', async route => {
    if (route.request().resourceType() === 'fetch') await held;
    await route.continue();
  });
  await page.addInitScript(() => {
    const counts = new WeakMap<HTMLCanvasElement, number>();
    (window as any).__landDrawCounts = counts;
    const original = HTMLCanvasElement.prototype.getContext;
    (HTMLCanvasElement.prototype as any).getContext = function (type: string, ...args: any[]) {
      const context = (original as any).call(this, type, ...args);
      if (!context || !type.includes('webgl') || context.__landTest) return context;
      context.__landTest = true; const canvas = this;
      for (const name of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) {
        const draw = context[name];
        context[name] = function (...args: any[]) { counts.set(canvas, (counts.get(canvas) ?? 0) + 1); return draw.apply(this, args); };
      }
      return context;
    };
  });
  try {
    await page.goto('/');
    await page.getByRole('navigation').getByRole('button', { name: /地理图/ }).click();
    await expect(page.getByText('正在补全地理轮廓…', { exact: true })).toBeVisible();
    await expect.poll(() => page.evaluate(() => (window as any).__landDrawCounts.get(document.querySelector('.canvas-wrap canvas')) ?? 0)).toBeGreaterThan(0);
    await page.getByRole('button', { name: '自动旋转' }).click();
    await page.getByRole('button', { name: '暂停旋转' }).click();
    release();
    await expect(page.locator('.globe-layer-status')).toHaveCount(0);
    await expect(page.locator('.canvas-footer')).toContainText('5 落点');
  } finally { release(); }
});

test('a failed coastline request can retry without replacing the globe', async ({ page }) => {
  let fetches = 0;
  await page.route('**/globe-land.bin*', route => {
    if (route.request().resourceType() === 'fetch' && ++fetches === 1) return route.abort('failed');
    return route.continue();
  });
  await page.goto('/');
  await page.getByRole('navigation').getByRole('button', { name: /地理图/ }).click();
  const retry = page.getByRole('button', { name: '地理轮廓暂不可用，点击重试' });
  await expect(retry).toBeVisible();
  const canvas = await page.locator('.canvas-wrap canvas').elementHandle();
  await retry.click();
  await expect(page.locator('.globe-layer-status')).toHaveCount(0);
  expect(fetches).toBe(2);
  expect(await canvas!.evaluate(node => node === document.querySelector('.canvas-wrap canvas'))).toBe(true);
});

test('leaving during coastline loading reuses CPU buffers when returning', async ({ page }) => {
  let release!: () => void, fetches = 0;
  const held = new Promise<void>(resolve => { release = resolve; });
  await page.route('**/globe-land.bin*', async route => {
    if (route.request().resourceType() === 'fetch') { fetches++; await held; }
    await route.continue();
  });
  try {
    await page.goto('/');
    const nav = page.getByRole('navigation');
    await nav.getByRole('button', { name: /地理图/ }).click();
    await expect(page.getByText('正在补全地理轮廓…', { exact: true })).toBeVisible();
    await nav.getByRole('button', { name: /全局图/ }).click();
    release();
    await page.waitForLoadState('networkidle');
    await expect(page.locator('.canvas-footer')).toContainText('3 节点');
    await nav.getByRole('button', { name: /地理图/ }).click();
    await expect(page.locator('.globe-stage')).toBeVisible();
    await expect(page.locator('.globe-layer-status')).toHaveCount(0);
    expect(fetches).toBe(1);
    const cacheKeys = await page.evaluate(async () => {
      const resource = performance.getEntriesByType('resource').find(r => new URL(r.name).pathname === '/src/land/load.ts');
      if (!resource) throw new Error('Land module resource missing');
      const { loadLand } = await import(resource.name);
      return Object.keys(await loadLand()).sort();
    });
    expect(cacheKeys).toEqual(['polygons', 'source']);
  } finally { release(); }
});
