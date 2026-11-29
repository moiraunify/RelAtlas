import { expect, test, type Locator } from '@playwright/test';

async function loseContext(canvas: Locator) {
  await canvas.evaluate(node => {
    const gl = (node as HTMLCanvasElement).getContext('webgl2')!;
    const extension = gl.getExtension('WEBGL_lose_context');
    if (!extension) throw new Error('Context-loss test extension unavailable');
    extension.loseContext();
  });
}

async function expectHealthy(canvas: Locator) {
  const healthy = await canvas.evaluate(node => new Promise<boolean>(resolve => {
    requestAnimationFrame(() => requestAnimationFrame(() => {
      const gl = (node as HTMLCanvasElement).getContext('webgl2')!;
      const pixel = new Uint8Array(4);
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
      resolve(!gl.isContextLost() && pixel[3] > 0 && pixel[0] < 40 && pixel[1] < 40 && pixel[2] < 40);
    }));
  }));
  expect(healthy, 'the replacement canvas must actually render an opaque dark frame').toBe(true);
}

test('a lost cached graph recovers locally without refreshing or rebuilding the other views', async ({ page }) => {
  await page.goto('/');
  const classic = page.locator('.graph-stage[data-graph="classic"]'), global = page.locator('.graph-stage[data-graph="global"]');
  const nav = page.getByRole('navigation');
  await expect(classic.locator('.graph-render')).toBeVisible();
  await nav.getByRole('button', { name: /全局图/ }).click();
  await expect(global.locator('.graph-render')).toBeVisible();
  const globalCanvas = await global.locator('canvas').elementHandle();
  await nav.getByRole('button', { name: /地理图/ }).click();
  await expect(page.locator('.globe-render')).toBeVisible();
  const globeCanvas = await page.locator('.globe-render canvas').elementHandle();
  const oldClassic = await classic.locator('canvas').elementHandle();
  // Simulate a GPU loss while the classic view is cached and paused.
  await loseContext(classic.locator('canvas'));
  await expect.poll(() => oldClassic!.evaluate(node => node.isConnected)).toBe(false);
  await expect(classic).toHaveAttribute('aria-busy', 'false');
  await nav.getByRole('button', { name: /经典图/ }).click();
  await expect(classic.locator('.graph-render')).toBeVisible();
  await expectHealthy(classic.locator('canvas'));
  expect(await globalCanvas!.evaluate(node => node === document.querySelector('.graph-stage[data-graph="global"] canvas'))).toBe(true);
  expect(await globeCanvas!.evaluate(node => node === document.querySelector('.globe-render canvas'))).toBe(true);
  await expect(page.locator('.canvas-wrap canvas')).toHaveCount(3);

  // Global and geographic views have independent recovery budgets.
  await nav.getByRole('button', { name: /全局图/ }).click();
  await loseContext(global.locator('canvas'));
  await expect.poll(() => globalCanvas!.evaluate(node => node.isConnected)).toBe(false);
  await expect(global.locator('.graph-render')).toBeVisible();
  await expectHealthy(global.locator('canvas'));
  await nav.getByRole('button', { name: /地理图/ }).click();
  await loseContext(page.locator('.globe-render canvas'));
  await expect.poll(() => globeCanvas!.evaluate(node => node.isConnected)).toBe(false);
  await expect(page.locator('.globe-render')).toBeVisible();
  await expectHealthy(page.locator('.globe-render canvas'));
  await expect(page.locator('.canvas-wrap canvas')).toHaveCount(3);
});

test('repeated losses stop automatic allocation and offer a retry for just the failed view', async ({ page }) => {
  await page.goto('/');
  const classic = page.locator('.graph-stage[data-graph="classic"]');
  await expect(classic.locator('.graph-render')).toBeVisible();
  const first = await classic.locator('canvas').elementHandle();
  await loseContext(classic.locator('canvas'));
  await expect.poll(() => first!.evaluate(node => node.isConnected)).toBe(false);
  await expect(classic.locator('.graph-render')).toBeVisible();
  await loseContext(classic.locator('canvas'));
  await expect(page.getByRole('alert').getByText('三维视图暂不可用')).toBeVisible();
  await expect(page.locator('.canvas-wrap canvas')).toHaveCount(0);
  await expect(page.getByRole('complementary', { name: '知识详情' })).toBeVisible();
  await page.getByRole('button', { name: '重新加载视图' }).click();
  await expect(classic.locator('.graph-render')).toBeVisible();
  await expectHealthy(classic.locator('canvas'));
});
