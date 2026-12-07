import { test, expect } from '@playwright/test';

test('project dialog supports names, two view types, cancellation and keyboard focus', async ({ page }) => {
  await page.goto('/');
  const nav = page.getByRole('navigation', { name: '视图导航' });
  for (const name of ['图谱', '全局', '世界']) await expect(nav.getByRole('button', { name, exact: true })).toBeVisible();
  const add = page.getByRole('button', { name: '新建项目', exact: true });
  await add.click();
  const dialog = page.getByRole('dialog', { name: '新建项目' });
  await expect(dialog.getByLabel('项目名称')).toBeFocused();
  await expect(dialog.getByRole('radio')).toHaveCount(2);
  await expect(dialog.getByRole('radio', { name: '图谱', exact: true })).toBeChecked();
  await expect(dialog.getByRole('radio', { name: '世界', exact: true })).not.toBeChecked();
  await page.screenshot({ path: '.data/previews/project-create-desktop.png' });
  await expect(dialog.getByRole('button', { name: '创建项目' })).toBeDisabled();
  await dialog.getByLabel('项目名称').fill('   ');
  await expect(dialog.getByRole('button', { name: '创建项目' })).toBeDisabled();
  await dialog.getByRole('radio', { name: '图谱', exact: true }).focus();
  await page.keyboard.press('ArrowRight');
  await expect(dialog.getByRole('radio', { name: '世界', exact: true })).toBeChecked();
  await dialog.getByLabel('项目名称').fill('取消的项目');
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(add).toBeFocused();
  await expect(page.locator('.pending-project')).toHaveCount(0);
  await add.click();
  await expect(dialog.getByLabel('项目名称')).toHaveValue('');
  await dialog.getByRole('button', { name: '取消', exact: true }).click();
  await expect(dialog).toHaveCount(0);
  await add.click();
  await page.mouse.click(4, 4);
  await expect(dialog).toHaveCount(0);
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(add).toBeVisible();
  await add.click();
  await expect(dialog).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false);
  await page.screenshot({ path: '.data/previews/project-create-mobile.png', fullPage: true });
});

test('creation opens the selected view without faking server projects or writing requests', async ({ page }) => {
  const errors: string[] = [], writes: string[] = [], projectRequests: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('request', request => {
    if (request.url().includes('/api/v1/') && request.method() !== 'GET') writes.push(request.url());
    if (request.url().includes('/api/v1/') && request.url().includes('project-')) projectRequests.push(request.url());
  });
  await page.goto('/');
  await expect(page.getByText('Core 已连接')).toBeVisible();
  const originalCount = await page.locator('.summary-strip>div').nth(2).locator('strong').innerText();
  const dialog = page.getByRole('dialog', { name: '新建项目' });
  const create = async (title: string, view: string) => {
    await page.getByRole('button', { name: '新建项目', exact: true }).click();
    await dialog.getByLabel('项目名称').fill(title);
    await dialog.getByRole('radio', { name: view, exact: true }).check();
    await dialog.getByRole('button', { name: '创建项目' }).click();
    await expect(dialog).toHaveCount(0);
  };
  await create('  研究计划  ', '图谱');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('研究计划 / 图谱');
  await expect(page.locator('.pending-project.chosen')).toContainText('研究计划');
  await expect(page.locator('.pending-project-notice')).toContainText('尚未写入知识库');
  await expect(page.locator('.canvas-footer')).toContainText('0 节点');
  await create('世界观察', '世界');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('世界观察 / 世界');
  await expect(page.locator('.globe-render')).toBeVisible();
  await expect(page.getByText('暂无已定位实体', { exact: true })).toHaveCount(0);
  await page.waitForTimeout(4300); // A status poll must not discard the active local project.
  await expect(page.locator('.pending-project.chosen')).toContainText('世界观察');
  await expect(page.locator('.canvas-footer')).toContainText('0 落点');
  await page.screenshot({ path: '.data/previews/project-created-world.png', fullPage: true });
  await page.getByRole('navigation').getByRole('button', { name: '全局', exact: true }).click();
  await expect(page.locator('.pending-project-notice')).toHaveCount(0);
  await expect(page.locator('.canvas-footer')).toContainText(`${originalCount} 节点`);
  await expect(page.locator('.summary-strip>div').nth(2).locator('strong')).toHaveText(originalCount);
  await page.locator('.pending-project').filter({ hasText: '研究计划' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('研究计划 / 图谱');
  await page.locator('.pending-project').filter({ hasText: '世界观察' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('世界观察 / 世界');
  expect(writes).toEqual([]);
  expect(projectRequests).toEqual([]);
  expect(errors).toEqual([]);
  await page.reload();
  await expect(page.getByText('Core 已连接')).toBeVisible();
  await expect(page.locator('.pending-project')).toHaveCount(0);
});

test('recognized world projects use scoped requests and hide another project while loading', async ({ page }) => {
  await page.addInitScript(() => {
    let count = 0;
    crypto.randomUUID = () => `00000000-0000-4000-8000-${String(++count).padStart(12, '0')}` as ReturnType<Crypto['randomUUID']>;
  });
  const ids = [1, 2].map(n => `project-00000000-0000-4000-8000-${String(n).padStart(12, '0')}`);
  let recognized = false, holdSecond = false;
  let release!: () => void;
  const held = new Promise<void>(resolve => { release = resolve; });
  const observed: string[] = [];
  const project = (id: string, index: number) => ({ id, title: `世界项目${index + 1}`, kind: 'project', nodeCount: 1, projectIds: [], tags: [], summary: '', filePath: 'Projects/test.md', revision: 'test', demo: true });
  await page.route('**/api/v1/projects', async route => {
    const response = await route.fetch(), data = await response.json();
    await route.fulfill({ json: { projects: [...data.projects, ...(recognized ? ids.map(project) : [])] } });
  });
  await page.route('**/api/v1/graphs/geographic?projectId=*', async route => {
    const id = new URL(route.request().url()).searchParams.get('projectId')!;
    observed.push(id);
    if (id === ids[1] && holdSecond) await held;
    await route.fulfill({ json: { revision: 'test', paths: [], markers: id === ids[0] ? [{ id: 'marker-a', entityId: 'entity-a', placeId: 'place-a', title: '实体 A', placeTitle: '上海', lat: 31.2, lng: 121.5, precision: 'city', reason: '测试位置', edgeId: 'located-a' }] : [] } });
  });
  await page.route('**/api/v1/nodes/project-*', route => {
    const id = route.request().url().split('/').pop()!;
    return route.fulfill({ json: { node: project(id, ids.indexOf(id)), markdown: '', edges: [], relatedNodes: [] } });
  });
  await page.route('**/api/v1/search?*', route => route.fulfill({ json: { hits: [{ node: project(ids[0], 0), score: 1, excerpt: '' }] } }));
  try {
    await page.goto('/');
    for (let index = 0; index < 2; index++) {
      await page.getByRole('button', { name: '新建项目', exact: true }).click();
      const dialog = page.getByRole('dialog');
      await dialog.getByLabel('项目名称').fill(`世界项目${index + 1}`);
      await dialog.getByRole('radio', { name: '世界', exact: true }).check();
      await dialog.getByRole('button', { name: '创建项目' }).click();
    }
    recognized = true;
    await expect(page.locator('.pending-project')).toHaveCount(0, { timeout: 8000 });
    const first = page.locator('.project-list').getByRole('button', { name: /世界项目1/ });
    const second = page.locator('.project-list').getByRole('button', { name: /世界项目2/ });
    await first.click();
    await expect(page.locator('.canvas-footer')).toContainText('1 落点');
    await expect(page.locator('.detail-scroll .enter-project')).toHaveText('进入项目世界');
    const canvas = await page.locator('.globe-render canvas').elementHandle();
    holdSecond = true;
    await second.click();
    await expect(page.locator('.globe-slot')).toBeHidden();
    await expect(page.getByText('正在读取知识图谱…', { exact: true })).toBeVisible();
    await first.click(); // Abort B and keep A even after B completes later.
    release();
    await expect(page.locator('.canvas-footer')).toContainText('1 落点');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('世界项目1 / 世界');
    holdSecond = false;
    await second.click();
    await expect(page.locator('.canvas-footer')).toContainText('0 落点');
    await expect(page.locator('.globe-render')).toBeVisible();
    await expect(page.getByText('暂无已定位实体', { exact: true })).toHaveCount(0);
    expect(await canvas!.evaluate(node => node === document.querySelector('.globe-render canvas'))).toBe(true);
    await page.getByRole('textbox', { name: '搜索知识库' }).fill('世界项目1');
    await page.locator('.search-results').getByRole('button').first().click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('世界项目1 / 世界');
    await page.locator('.enter-project').click();
    await expect(page.locator('.canvas-footer')).toContainText('1 落点');
    expect(observed).toContain(ids[0]);
    expect(observed).toContain(ids[1]);
  } finally { release(); }
});
