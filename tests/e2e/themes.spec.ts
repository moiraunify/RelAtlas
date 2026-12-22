import { test, expect, type Page } from '@playwright/test';
import { themes, contrast } from '../../apps/web/src/themes';

async function probeColors(page: Page) {
  await page.addInitScript(() => {
    const stats = new WeakMap<HTMLCanvasElement, { colors: Set<string>; current: Set<string> }>();
    (window as any).__themeFrames = stats;
    (window as any).__themeContexts = 0;
    const original = HTMLCanvasElement.prototype.getContext;
    (HTMLCanvasElement.prototype as any).getContext = function(type: string, ...args: any[]) {
      const gl = (original as any).call(this, type, ...args);
      if (!gl || !type.includes('webgl') || stats.has(this)) return gl;
      (window as any).__themeContexts++;
      const state = { colors: new Set<string>(), current: new Set<string>() };
      stats.set(this, state);
      const names = new WeakMap<object, string>(), diffuse = new WeakMap<object, string>();
      let program: object;
      const location = gl.getUniformLocation, use = gl.useProgram, clear = gl.clear;
      gl.getUniformLocation = function(...args: any[]) { const loc = location.apply(this,args); if (loc) names.set(loc,args[1]); return loc; };
      gl.useProgram = function(value: object) { program = value; return use.call(this,value); };
      for (const name of ['uniform3f','uniform3fv']) {
        const original = gl[name];
        gl[name] = function(...args: any[]) {
          if (names.get(args[0]) === 'diffuse' && program) diffuse.set(program, JSON.stringify(name === 'uniform3f' ? args.slice(1) : Array.from(args[1])));
          return original.apply(this,args);
        };
      }
      gl.clear = function(...args: any[]) { if (state.current.size) state.colors = state.current; state.current = new Set(); return clear.apply(this,args); };
      for (const name of ['drawArrays','drawElements','drawArraysInstanced','drawElementsInstanced']) {
        const original = gl[name];
        gl[name] = function(...args: any[]) { const color = program && diffuse.get(program); if (color) state.current.add(color); return original.apply(this,args); };
      }
      return gl;
    };
  });
}
async function colors(page: Page, selector: string) {
  return page.locator(selector).evaluate(canvas => [...(window as any).__themeFrames.get(canvas).colors].sort());
}
async function open(page: Page) {
  await page.getByRole('button', { name: '设置', exact: true }).click();
  await page.getByRole('button', { name: '外观', exact: true }).click();
}
async function choose(page:Page,name:string){
  const t=themes.find(item=>item.name===name)!;
  const dialog=page.getByRole('dialog',{name:'设置'});
  await dialog.getByRole('radio',{name:t.appearance==='light'?'浅色':'深色'}).check();
  await dialog.getByRole('combobox',{name:'主题',exact:true}).selectOption(t.id);
}

test('all 18 themes apply immediately, restore the original palette, and persist across reloads', async ({ page }) => {
  test.setTimeout(90_000); // Exercise every real theme under the software WebGL backend.
  await page.goto('/');
  await expect(page.locator('.graph-render')).toBeVisible({ timeout: 15_000 });
  const canvas = await page.locator('.graph-render canvas').elementHandle();
  await expect(page.locator('.sidebar')).toHaveCSS('background-color', 'rgb(13, 17, 25)');
  await open(page);
  const dialog = page.getByRole('dialog', { name: '设置' });
  await expect(dialog.getByRole('radio')).toHaveCount(3);
  expect(themes).toHaveLength(18);
  await expect(dialog.getByLabel('主题',{exact:true})).toHaveValue('relatlas');
  for (const theme of themes.slice(1)) {
    await choose(page, theme.name);
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme.id);
    const actual = await page.evaluate(() => {
      const root = getComputedStyle(document.documentElement);
      return { base: root.getPropertyValue('--theme-background'), text: root.getPropertyValue('--theme-text'), raised: root.getPropertyValue('--theme-raised'), muted: root.getPropertyValue('--theme-muted') };
    });
    expect(actual.base).toBe(theme.background);
    expect(contrast(actual.text, actual.raised)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(actual.muted, actual.raised)).toBeGreaterThanOrEqual(4.5);
  }
  await choose(page, 'RelAtlas');
  await expect(page.locator('.sidebar')).toHaveCSS('background-color', 'rgb(13, 17, 25)');
  expect(await canvas!.evaluate(node => node === document.querySelector('.graph-render canvas'))).toBe(true);
  await page.screenshot({ path: '.data/previews/themes-settings.png' });
  await choose(page, 'Forest');
  await dialog.getByRole('button', { name: '返回应用', exact: true }).click();
  await expect(page.getByRole('button', { name: '设置', exact: true })).toBeFocused();
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'forest');
  await open(page);
  await expect(dialog.getByLabel('主题',{exact:true})).toHaveValue('forest');
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page);
  await expect(dialog).toBeVisible();
  expect(await dialog.evaluate(element => element.scrollWidth > element.clientWidth)).toBe(false);
  await page.screenshot({ path: '.data/previews/themes-mobile.png' });
});

test('graph and world materials change color while the cached canvas and scene stay in place', async ({ page }) => {
  await probeColors(page);
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('/');
  await expect(page.locator('.graph-render')).toBeVisible({ timeout: 15_000 });
  await page.getByRole('button', { name: '关闭详情', exact: true }).click();
  await expect(page.locator('.detail-scroll')).toHaveCount(0);
  await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(() => resolve())))));
  const graph = '.graph-render canvas';
  await expect.poll(() => colors(page, graph)).not.toEqual([]);
  const before = await colors(page, graph);
  await open(page); await choose(page, 'Forest');
  await expect.poll(() => colors(page, graph)).not.toEqual(before);
  await page.keyboard.press('Escape');
  await page.screenshot({ path: '.data/previews/theme-forest-graph.png' });
  await page.getByRole('navigation', { name: '视图导航' }).getByRole('button', { name: '世界', exact: true }).click();
  await expect(page.locator('.globe-render')).toBeVisible();
  await page.screenshot({ path: '.data/previews/theme-forest-world.png' });
  const globe = await page.locator('.globe-render canvas').elementHandle();
  await expect.poll(() => colors(page, '.globe-render canvas')).not.toEqual([]);
  const worldBefore = await colors(page, '.globe-render canvas');
  const contexts = await page.evaluate(() => (window as any).__themeContexts);
  await open(page); await choose(page, 'Luna');
  await expect.poll(() => colors(page, '.globe-render canvas')).not.toEqual(worldBefore);
  await page.keyboard.press('Escape');
  await expect(page.locator('.globe-stage')).toHaveAttribute('aria-busy', 'false');
  expect(await globe!.evaluate(node => node === document.querySelector('.globe-render canvas'))).toBe(true);
  expect(await page.evaluate(() => (window as any).__themeContexts)).toBe(contexts);
  await page.screenshot({ path: '.data/previews/theme-luna-world.png' });
  await page.getByRole('navigation', { name: '视图导航' }).getByRole('button', { name: '图谱', exact: true }).click();
  await expect(page.locator('.graph-render')).toBeVisible({ timeout: 15_000 });
  await open(page); await choose(page, 'RelAtlas');
  await expect.poll(() => colors(page, graph)).toEqual(before);
  expect(errors).toEqual([]);
});

test('invalid preferences and unavailable browser storage leave themes usable', async ({ page }) => {
  await page.addInitScript(() => {
    Storage.prototype.getItem = () => 'unknown-theme';
    Storage.prototype.setItem = () => { throw new Error('Storage disabled'); };
  });
  const errors: string[] = []; page.on('pageerror', error => errors.push(error.message));
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'relatlas');
  await open(page); await choose(page, 'Porto');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'porto');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('graph appearance controls are independent, persistent, and keep the graph canvas', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('.graph-render')).toBeVisible({ timeout: 15_000 });
  const canvas = await page.locator('.graph-render canvas').elementHandle();
  const dialog = page.getByRole('dialog', { name: '设置' });
  const appearance = () => expect(dialog.getByRole('button', { name: '高级', exact: true })).toHaveAttribute('aria-expanded','true');
  const sliders = ['节点大小', '节点亮度', '边宽', '边亮度'].map(name => dialog.getByRole('slider', { name, exact: true }));
  await open(page);
  await appearance();
  for (const slider of sliders) await expect(slider).toHaveValue('100');
  await sliders[0].press('End');
  for (const slider of sliders.slice(1)) await expect(slider).toHaveValue('100');
  for (const slider of sliders.slice(1)) await slider.press('End');
  const adjusted = ['250', '200', '300', '250'];
  for (const [i, slider] of sliders.entries()) await expect(slider).toHaveValue(adjusted[i]);
  await expect(page.locator('.graph-stage')).toHaveAttribute('aria-busy', 'false');
  expect(await canvas!.evaluate(node => node === document.querySelector('.graph-render canvas'))).toBe(true);

  await page.reload();
  await open(page);
  await appearance();
  for (const [i, slider] of sliders.entries()) await expect(slider).toHaveValue(adjusted[i]);
  await dialog.getByRole('button', { name: '恢复默认' }).click();
  for (const slider of sliders) await expect(slider).toHaveValue('100');
});

test('legacy theme migrates and system remembers one preset per mode', async ({page}) => {
  await page.addInitScript(()=>localStorage.setItem('relatlas.ui.theme.v1','matrix'));
  await page.emulateMedia({colorScheme:'light'});
  await page.goto('/');
  const root=page.locator('html');
  await expect(root).toHaveAttribute('data-theme','matrix');
  await open(page);
  const dialog=page.getByRole('dialog',{name:'设置'});
  await dialog.getByRole('radio',{name:'系统'}).check();
  await expect(root).toHaveAttribute('data-theme','academy');
  await dialog.getByLabel('主题',{exact:true}).selectOption('forest');
  await page.emulateMedia({colorScheme:'dark'});
  await expect(root).toHaveAttribute('data-theme','matrix');
  await page.reload();
  await open(page);
  await expect(dialog.getByRole('radio',{name:'系统'})).toBeChecked();
  await page.emulateMedia({colorScheme:'light'});
  await expect(root).toHaveAttribute('data-theme','forest');
  await dialog.getByRole('button',{name:'高级',exact:true}).click();
  await expect(dialog.getByRole('slider')).toHaveCount(0);
  await dialog.getByRole('button',{name:'高级',exact:true}).click();
  await expect(dialog.getByRole('slider')).toHaveCount(4);
});
