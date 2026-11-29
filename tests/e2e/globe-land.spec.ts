import { test, expect } from '@playwright/test';

test('globe stays hidden until the full coastline has rendered', async ({ page }) => {
  let release!: () => void;
  const held = new Promise<void>(resolve => { release = resolve; });
  await page.route('**/globe-land.bin*', async route => {
    if (route.request().resourceType() === 'fetch') await held;
    await route.continue();
  });
  await page.addInitScript(() => {
    const counts = new WeakMap<HTMLCanvasElement, number>();
    const frameCounts = new WeakMap<HTMLCanvasElement, number>();
    new MutationObserver(() => {
      const canvas = document.querySelector<HTMLCanvasElement>('.globe-render canvas');
      if (canvas && getComputedStyle(canvas).visibility === 'visible' && (window as any).__firstVisibleDraws === undefined) (window as any).__firstVisibleDraws = frameCounts.get(canvas) ?? 0;
    }).observe(document, { subtree: true, childList: true, attributes: true });
    (window as any).__landDrawCounts = counts;
    const original = HTMLCanvasElement.prototype.getContext;
    (HTMLCanvasElement.prototype as any).getContext = function (type: string, ...args: any[]) {
      const context = (original as any).call(this, type, ...args);
      if (!context || !type.includes('webgl') || context.__landTest) return context;
      context.__landTest = true; const canvas = this;
      const clear = context.clear;
      context.clear = function (...args: any[]) { frameCounts.set(canvas, 0); return clear.apply(this, args); };
      for (const name of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) {
        const draw = context[name];
        context[name] = function (...args: any[]) { counts.set(canvas, (counts.get(canvas) ?? 0) + 1); frameCounts.set(canvas, (frameCounts.get(canvas) ?? 0) + 1); return draw.apply(this, args); };
      }
      return context;
    };
  });
  try {
    await page.goto('/');
    await page.getByRole('navigation').getByRole('button', { name: /地理图/ }).click();
    await expect(page.getByText('正在准备完整地理图…', { exact: true })).toBeVisible();
    await expect(page.locator('.globe-render')).toBeHidden();
    await expect.poll(() => page.evaluate(() => (window as any).__landDrawCounts.get(document.querySelector('.globe-render canvas')) ?? 0)).toBeGreaterThan(0);
    await page.getByRole('button', { name: '自动旋转' }).click();
    await page.getByRole('button', { name: '暂停旋转' }).click();
    release();
    await expect(page.locator('.globe-layer-status')).toHaveCount(0);
    await expect(page.locator('.globe-render')).toBeVisible();
    expect(await page.evaluate(() => (window as any).__firstVisibleDraws)).toBeGreaterThanOrEqual(648);
    await expect(page.locator('.canvas-footer')).toContainText('5 落点');
  } finally { release(); }
});

test('a failed coastline request can retry without replacing the globe', async ({ page }) => {
  let fetches = 0, failing = true;
  await page.route('**/globe-land.bin*', route => {
    if (route.request().resourceType() === 'fetch' && (++fetches, failing)) return route.abort('failed');
    return route.continue();
  });
  await page.goto('/');
  await page.getByRole('navigation').getByRole('button', { name: /地理图/ }).click();
  const retry = page.getByRole('button', { name: '地理轮廓暂不可用，点击重试' });
  await expect(retry).toBeVisible();
  const canvas = await page.locator('.globe-render canvas').elementHandle();
  await expect(page.locator('.globe-render')).toBeHidden();
  failing = false;
  await retry.click();
  await expect(page.locator('.globe-layer-status')).toHaveCount(0);
  expect(fetches).toBeGreaterThanOrEqual(2);
  await expect(page.locator('.globe-render')).toBeVisible();
  expect(await canvas!.evaluate(node => node === document.querySelector('.globe-render canvas'))).toBe(true);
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
    await expect(page.getByText('正在准备完整地理图…', { exact: true })).toBeVisible();
    const canvas = await page.locator('.globe-render canvas').elementHandle();
    await nav.getByRole('button', { name: /全局图/ }).click();
    release();
    await page.waitForLoadState('networkidle');
    await expect(page.locator('.canvas-footer')).toContainText('3 节点');
    await nav.getByRole('button', { name: /地理图/ }).click();
    await expect(page.locator('.globe-stage')).toBeVisible();
    await expect(page.locator('.globe-layer-status')).toHaveCount(0);
    expect(fetches).toBe(1);
    expect(await canvas!.evaluate(node => node === document.querySelector('.globe-render canvas'))).toBe(true);
    const cacheKeys = await page.evaluate(async () => {
      const resource = performance.getEntriesByType('resource').find(r => new URL(r.name).pathname === '/src/land/load.ts');
      if (!resource) throw new Error('Land module resource missing');
      const { loadLand } = await import(resource.name);
      return Object.keys(await loadLand()).sort();
    });
    expect(cacheKeys).toEqual(['polygons', 'source']);
  } finally { release(); }
});


test('hover preloads land, and completed globe is retained and paused between visits', async ({ page }) => {
  let fetches = 0;
  page.on('request', request => { if (request.resourceType() === 'fetch' && request.url().includes('globe-land.bin')) fetches++; });
  await page.goto('/');
  const nav = page.getByRole('navigation'), earth = nav.getByRole('button', { name: /地理图/ });
  await earth.hover();
  await expect.poll(() => fetches).toBe(1);
  await expect(page.locator('.globe-stage')).toHaveCount(0);
  await earth.click();
  await expect(page.locator('.globe-render')).toBeVisible();
  const canvas = await page.locator('.globe-render canvas').elementHandle();
  await canvas!.evaluate((node: HTMLCanvasElement) => {
    const gl = node.getContext('webgl2')! as any;
    (window as any).__retainedDraws = 0;
    for (const name of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced']) {
      const original = gl[name];
      gl[name] = function (...args: any[]) { (window as any).__retainedDraws++; return original.apply(this, args); };
    }
  });
  for (let i = 0; i < 3; i++) {
    await nav.getByRole('button', { name: /全局图/ }).click();
    await expect(page.locator('.canvas-footer')).toContainText('3 节点');
    await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
    const stopped = await page.evaluate(() => (window as any).__retainedDraws);
    await page.waitForTimeout(180);
    expect(await page.evaluate(() => (window as any).__retainedDraws)).toBe(stopped);
    await earth.click();
    await expect(page.locator('.globe-render')).toBeVisible();
    expect(await canvas!.evaluate(node => node === document.querySelector('.globe-render canvas'))).toBe(true);
    await expect.poll(() => page.evaluate(() => (window as any).__retainedDraws)).toBeGreaterThan(stopped);
  }
  expect(fetches).toBe(1);
});
