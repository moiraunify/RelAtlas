import { test, expect, type Page } from '@playwright/test';

async function measure(page: Page) {
  return page.locator('.graph-stage:visible').evaluate(element => {
    const w = window as any, camera = w.__labelCamera, Three = w.__labelThree;
    let plainWorldFont = 0, mathWorldFont = 0, fontPixels = 0, mathDepth = 0;
    const seen = new Set();
    for (const root of w.__labelObjects) root.traverse((object: any) => {
      if (seen.has(object)) return; seen.add(object);
      if (!object.isCSS2DObject) return;
      const view = object.getWorldPosition(new Three.Vector3()).applyMatrix4(camera.matrixWorldInverse);
      const pixels = parseFloat(getComputedStyle(object.element).fontSize);
      const worldFont = pixels * 2 * -view.z / (element.clientHeight * camera.projectionMatrix.elements[5]);
      if (object.element.dataset.mathNodeId === 'relatlas') plainWorldFont = worldFont;
      if (object.element.dataset.mathNodeId === 'welcome') {
        mathDepth = -view.z;
        fontPixels = pixels;
        mathWorldFont = worldFont;
      }
    });
    return { plainWorldFont, mathWorldFont, fontPixels, mathDepth };
  });
}

test('math labels match plain text scale and follow camera zoom', async ({ page }) => {
  const node = { id: 'welcome', title: '极限：$(1+x)^{1/x}$', kind: 'concept', projectIds: ['relatlas'], summary: '', tags: [], filePath: 'Notes/test.md', revision: 'scale-test', demo: true };
  const root = { ...node, id: 'relatlas', title: '普通文字', kind: 'project' };
  await page.route('**/api/v1/nodes/welcome', route => route.fulfill({ json: { node, markdown: '测试', edges: [], relatedNodes: [] } }));
  await page.route('**/api/v1/graphs/classic?*', route => route.fulfill({ json: { nodes: [root, node], edges: [{ id: 'link', source: 'welcome', target: 'relatlas', type: 'member_of', status: 'explicit', reason: '归属', evidenceIds: ['welcome'] }], revision: 'scale-test' } }));
  await page.goto('/');
  const graph = page.locator('.graph-stage[data-graph="classic"]');
  await expect(graph).toHaveAttribute('aria-busy', 'false');
  await page.evaluate(async () => {
    const moduleUrl = '/node_modules/.vite/deps/three.js';
    const three = await import(moduleUrl);
    const w = window as any; w.__labelThree = three;
    const from = three.Raycaster.prototype.setFromCamera, intersect = three.Raycaster.prototype.intersectObjects;
    three.Raycaster.prototype.setFromCamera = function(coords: any, camera: any) { w.__labelCamera = camera; return from.call(this, coords, camera); };
    three.Raycaster.prototype.intersectObjects = function(objects: any, ...args: any[]) { w.__labelObjects = objects; return (intersect as any).call(this, objects, ...args); };
  });
  const canvas = page.locator('.graph-render canvas'), box = (await canvas.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.waitForFunction(() => (window as any).__labelObjects?.length);
  await expect.poll(async () => (await measure(page)).mathWorldFont).toBeGreaterThan(0);
  const before = await measure(page);
  expect(before.plainWorldFont).toBeCloseTo(1.80625, 4);
  expect(before.mathWorldFont).toBeCloseTo(before.plainWorldFont, 3);
  await page.mouse.wheel(0, -500);
  await expect.poll(async () => (await measure(page)).fontPixels).toBeGreaterThan(before.fontPixels * 1.1);
  const zoomed = await measure(page);
  expect(zoomed.mathWorldFont).toBeCloseTo(zoomed.plainWorldFont, 3);
  await page.mouse.wheel(0, 900);
  await expect.poll(async () => (await measure(page)).fontPixels).toBeLessThan(before.fontPixels);
  await page.setViewportSize({ width: 1100, height: 800 });
  await expect.poll(async () => Math.abs((await measure(page)).mathWorldFont - before.plainWorldFont)).toBeLessThan(.005);
});
