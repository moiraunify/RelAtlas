import { test, expect, type Page } from '@playwright/test';

// Observe actual WebGL frames without exposing renderer internals in application code.
async function observeFrames(page: Page) {
  await page.addInitScript(() => {
    type Stats = { frames: number; total: number; draws: number; view: number[]; modelView: number[]; projection: number[]; spheres: number[][]; first?: { frames: number; draws: number; view: number[] } };
    const frames = new WeakMap<HTMLCanvasElement, Stats>();
    (window as any).__graphFrames = frames;
    const original = HTMLCanvasElement.prototype.getContext;
    (HTMLCanvasElement.prototype as any).getContext = function (type: string, ...args: any[]) {
      const gl = (original as any).call(this, type, ...args);
      if (!gl || !type.includes('webgl') || frames.has(this)) return gl;
      const stats: Stats = { frames: 0, total: 0, draws: 0, view: [], modelView: [], projection: [], spheres: [] };
      frames.set(this, stats);
      const names = new WeakMap<WebGLUniformLocation, string>();
      const location = gl.getUniformLocation;
      gl.getUniformLocation = function (...args: any[]) {
        const result = location.apply(this, args);
        if (result) names.set(result, args[1]);
        return result;
      };
      const matrix = gl.uniformMatrix4fv;
      gl.uniformMatrix4fv = function (...args: any[]) {
        if (names.get(args[0]) === 'modelViewMatrix') stats.modelView = Array.from(args[2]);
        if (names.get(args[0]) === 'projectionMatrix') stats.projection = Array.from(args[2]);
        return matrix.apply(this, args);
      };
      const clear = gl.clear;
      gl.clear = function (...args: any[]) { stats.frames++; stats.draws = 0; stats.spheres = []; return clear.apply(this, args); };
      for (const name of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced']) {
        const draw = gl[name];
        gl[name] = function (...args: any[]) {
          if (!stats.draws) stats.view = [...stats.modelView];
          // The node spheres have 14 x 10 segments (756 indices); record their centers.
          if (name === 'drawElements' && args[1] === 756) stats.spheres.push(stats.modelView.slice(12, 15));
          stats.draws++; stats.total++;
          return draw.apply(this, args);
        };
      }
      return gl;
    };
    new MutationObserver(() => {
      document.querySelectorAll<HTMLCanvasElement>('.graph-render canvas').forEach(canvas => {
        const stats = frames.get(canvas);
        if (!stats) return;
        if (canvas.closest('.graph-stage')?.getAttribute('aria-busy') === 'true') stats.first = undefined;
        else if (!stats.first && canvas.getClientRects().length && getComputedStyle(canvas).visibility === 'visible') {
          stats.first = { frames: stats.frames, draws: stats.draws, view: [...stats.view] };
        }
      });
    }).observe(document, { attributes: true, childList: true, subtree: true });
  });
}

const stage = (page: Page, kind: string) => page.locator(`.graph-stage[data-graph="${kind}"]`);
async function snapshot(page: Page, kind: string) {
  return stage(page, kind).locator('canvas').evaluate(canvas => {
    const stats = (window as any).__graphFrames.get(canvas);
    return { total: stats.total as number, draws: stats.draws as number, view: stats.view as number[], first: stats.first as { frames: number; draws: number; view: number[] }, spheres: stats.spheres as number[][], projection: stats.projection as number[] };
  });
}

test('classic and global reveal a fitted complete frame, with no later camera jump or layout motion', async ({ page }) => {
  await observeFrames(page);
  await page.goto('/');
  for (const kind of ['classic', 'global']) {
    if (kind === 'global') await page.getByRole('navigation').getByRole('button', { name: /全局/ }).click();
    await expect(stage(page, kind).locator('.graph-render')).toBeVisible();
    const first = await snapshot(page, kind);
    expect(first.first.draws).toBeGreaterThan(0);
    expect(first.first.frames).toBeLessThan(20); // Preparation must not wait for 100 screen frames.
    expect(first.first.view).toHaveLength(16);
    expect(first.view).toEqual(first.first.view);
    const image = await stage(page, kind).locator('canvas').screenshot();
    await page.waitForTimeout(1250); // Covers both former camera-fit timers.
    const settled = await snapshot(page, kind);
    expect(settled.view).toEqual(first.first.view);
    expect(settled.draws).toBe(first.first.draws);
    expect(await stage(page, kind).locator('canvas').screenshot()).toEqual(image);
  }
});

test('all three scenes are reused, hidden graphs pause, and navigation preserves the explored camera', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await observeFrames(page);
  await page.goto('/');
  await expect(stage(page, 'classic').locator('.graph-render')).toBeVisible();
  const classic = await stage(page, 'classic').locator('canvas').elementHandle();
  const initial = await snapshot(page, 'classic');
  const rect = await stage(page, 'classic').boundingBox();
  await page.mouse.move(rect!.x + 15, rect!.y + 50);
  await page.mouse.wheel(0, -250);
  await expect.poll(async () => (await snapshot(page, 'classic')).view).not.toEqual(initial.view);
  // Let the controls finish the user-initiated wheel damping before navigation.
  await expect.poll(async () => {
    const before = (await snapshot(page, 'classic')).view;
    await page.waitForTimeout(200);
    return JSON.stringify((await snapshot(page, 'classic')).view) === JSON.stringify(before);
  }).toBe(true);
  const explored = await snapshot(page, 'classic');
  const nav = page.getByRole('navigation');
  const globalCanvas = () => stage(page, 'global').locator('canvas').elementHandle();
  let global: Awaited<ReturnType<typeof globalCanvas>> | null = null;
  for (let round = 0; round < 3; round++) {
    await nav.getByRole('button', { name: /全局/ }).click();
    await expect(stage(page, 'global').locator('.graph-render')).toBeVisible();
    global ??= await globalCanvas();
    expect(await global!.evaluate(node => node === document.querySelector('.graph-stage[data-graph="global"] canvas'))).toBe(true);
    const stopped = await snapshot(page, 'classic');
    await page.waitForTimeout(180);
    expect((await snapshot(page, 'classic')).total).toBe(stopped.total);
    await nav.getByRole('button', { name: /世界/ }).click();
    await expect(page.locator('.globe-render')).toBeVisible();
    const stoppedGlobal = await snapshot(page, 'global');
    await page.waitForTimeout(180);
    expect((await snapshot(page, 'global')).total).toBe(stoppedGlobal.total);
    await nav.getByRole('button', { name: /图谱/ }).click();
    await expect(stage(page, 'classic').locator('.graph-render')).toBeVisible();
    expect(await classic!.evaluate(node => node === document.querySelector('.graph-stage[data-graph="classic"] canvas'))).toBe(true);
    expect((await snapshot(page, 'classic')).view).toEqual(explored.view);
    await expect.poll(async () => (await snapshot(page, 'classic')).total).toBeGreaterThan(stopped.total);
  }
  await expect(page.locator('.canvas-wrap canvas')).toHaveCount(3);
  await page.getByRole('button', { name: '适应视图' }).click();
  await expect.poll(async () => (await snapshot(page, 'classic')).view).not.toEqual(explored.view);
  expect(errors).toEqual([]);
});

test('project changes hide the previous graph, ignore abandoned responses, and handle an empty graph', async ({ page }) => {
  let release!: () => void;
  const held = new Promise<void>(resolve => { release = resolve; });
  await page.route('**/api/v1/graphs/classic?projectId=knowledge', async route => { await held; await route.continue(); });
  try {
    await page.goto('/');
    await expect(stage(page, 'classic').locator('.graph-render')).toBeVisible();
    const canvas = await stage(page, 'classic').locator('canvas').elementHandle();
    const projects = (await (await page.request.get('/api/v1/projects')).json()).projects as { id: string; title: string; nodeCount: number }[];
    const expectedNodes = (await (await page.request.get('/api/v1/graphs/classic?projectId=knowledge')).json()).nodes.length;
    const knowledge = projects.find(p => p.id === 'knowledge')!;
    await page.locator('.project-list').getByRole('button', { name: new RegExp(knowledge.title) }).click();
    await expect(page.getByText('正在读取知识图谱…', { exact: true })).toBeVisible();
    await expect(stage(page, 'classic')).toBeHidden();
    await page.getByRole('navigation').getByRole('button', { name: /全局/ }).click();
    release();
    await expect(stage(page, 'global').locator('.graph-render')).toBeVisible();
    await expect(page.locator('.canvas-footer')).toContainText('3 节点');
    await page.locator('.project-list').getByRole('button', { name: new RegExp(knowledge.title) }).click();
    await expect(stage(page, 'classic').locator('.graph-render')).toBeVisible();
    await expect(page.locator('.canvas-footer')).toContainText(`${expectedNodes} 节点`);
    expect(await canvas!.evaluate(node => node === document.querySelector('.graph-stage[data-graph="classic"] canvas'))).toBe(true);
    await page.route('**/api/v1/graphs/classic?projectId=atlas', async route => {
      const response = await route.fetch();
      await route.fulfill({ json: { ...await response.json(), nodes: [], edges: [] } });
    });
    const atlas = projects.find(p => p.id === 'atlas')!;
    await page.locator('.project-list').getByRole('button', { name: new RegExp(atlas.title) }).click();
    await expect(stage(page, 'classic').getByText('当前项目暂无知识对象')).toBeVisible();
    await expect(stage(page, 'classic')).toHaveAttribute('aria-busy', 'false');
  } finally { release(); }
});

test('an unchanged projection survives a global revision refresh without hiding or refitting', async ({ page }) => {
  let revision = '';
  // Emulate a legacy Core that reports only the whole-Vault revision.
  await page.route('**/api/v1/status', async route => {
    const response = await route.fetch(), { graphRevisions: _scoped, ...data } = await response.json();
    await route.fulfill({ json: revision ? { ...data, revision } : data });
  });
  await page.route('**/api/v1/graphs/classic?projectId=relatlas', async route => {
    const response = await route.fetch(), { graphRevision: _scoped, ...data } = await response.json();
    await route.fulfill({ json: revision ? { ...data, revision } : data });
  });
  await observeFrames(page);
  await page.goto('/');
  await expect(stage(page, 'classic').locator('.graph-render')).toBeVisible();
  const canvas = await stage(page, 'classic').locator('canvas').elementHandle();
  const before = await snapshot(page, 'classic');
  await stage(page, 'classic').evaluate(element => {
    (window as any).__graphHiddenDuringRefresh = false;
    new MutationObserver(records => {
      if (records.some(record => record.oldValue === 'true') || element.getAttribute('aria-busy') === 'true') (window as any).__graphHiddenDuringRefresh = true;
    }).observe(element, { attributes: true, attributeFilter: ['aria-busy'], attributeOldValue: true });
  });
  const refreshed = page.waitForResponse(response => response.url().includes('/graphs/classic?projectId=relatlas'));
  revision = 'ui-refresh-same-projection';
  await refreshed;
  await expect(page.locator('.heading-revision')).toContainText('UI-REFR', { ignoreCase: true });
  expect(await page.evaluate(() => (window as any).__graphHiddenDuringRefresh)).toBe(false);
  expect(await canvas!.evaluate(node => node === document.querySelector('.graph-stage[data-graph="classic"] canvas'))).toBe(true);
  expect((await snapshot(page, 'classic')).view).toEqual(before.view);
});

for (const kind of ['classic', 'global']) {
  test(`${kind} node dragging stretches neighbors and release restores elastic motion`, async ({ page }) => {
    await observeFrames(page);
    await page.goto('/');
    if (kind === 'global') await page.getByRole('navigation').getByRole('button', { name: /全局/ }).click();
    const render = stage(page, kind).locator('.graph-render'), canvas = render.locator('canvas');
    await expect(render).toBeVisible();
    const before = await snapshot(page, kind), box = (await canvas.boundingBox())!, p = before.projection;
    expect(p).toHaveLength(16);
    expect(before.spheres.length).toBeGreaterThan(1);
    const candidates = before.spheres.map(([x, y, z], index) => {
      const w = p[3] * x + p[7] * y + p[11] * z + p[15];
      return { index, x: box.x + ((p[0] * x + p[4] * y + p[8] * z + p[12]) / w + 1) * box.width / 2,
        y: box.y + (1 - (p[1] * x + p[5] * y + p[9] * z + p[13]) / w) * box.height / 2 };
    }).filter(point => point.x > box.x + 30 && point.x < box.x + box.width - 130 && point.y > box.y + 30 && point.y < box.y + box.height - 70);
    let target: typeof candidates[number] | undefined;
    for (const point of candidates) {
      await page.mouse.move(point.x, point.y);
      try { await expect(page.locator('.graph-tooltip:visible')).toBeVisible({ timeout: 250 }); target = point; break; }
      catch { /* Another object can obscure a projected center; try another actual node. */ }
    }
    expect(target, 'a visible draggable node must be found').toBeDefined();
    const distance = (a: number[], b: number[]) => Math.hypot(...a.map((v, i) => v - b[i]));
    await page.mouse.down();
    try {
      await expect(canvas).toHaveClass(/grabbable/);
      await page.mouse.move(target!.x + 90, target!.y + 35, { steps: 12 });
      await expect.poll(async () => Math.max(...(await snapshot(page, kind)).spheres.map((point, i) => distance(point, before.spheres[i])))).toBeGreaterThan(1);
      // Projected nodes can overlap; follow the node actually picked by DragControls.
      const pulled = (await snapshot(page, kind)).spheres;
      const index = pulled.reduce((best, point, i) => distance(point, before.spheres[i]) > distance(pulled[best], before.spheres[best]) ? i : best, 0);
      // Dragging must pull on connected nodes even after the initial layout has cooled.
      await expect.poll(async () => (await snapshot(page, kind)).spheres.some((point, i) => i !== index && before.spheres[i] && distance(point, before.spheres[i]) > 0.2)).toBe(true);
      const held = (await snapshot(page, kind)).spheres[index];
      expect(distance(held, before.spheres[index])).toBeGreaterThan(1);
      await page.mouse.up();
      // The dragged node must not remain pinned where the mouse released it.
      await expect.poll(async () => distance((await snapshot(page, kind)).spheres[index], held)).toBeGreaterThan(0.5);
      await expect(stage(page, kind)).toHaveAttribute('aria-busy', 'false');
    } finally { await page.mouse.up(); }
  });
}
