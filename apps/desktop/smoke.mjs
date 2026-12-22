import { _electron as electron } from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import net from 'node:net';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'relatlas-desktop-'));
const vault = path.join(tmp, '测试 知识库');
const profile = path.join(tmp, 'profile');
fs.mkdirSync(vault);
console.log('Test directory', tmp);
const binary = process.argv[2];
const blocker = net.createServer(socket=>socket.destroy());
if (process.env.TEST_CONFLICT) {
  await new Promise((resolve,reject) => blocker.once('error',reject).listen(4310,'127.0.0.1',resolve));
  blocker.unref();
}
const launch = () => electron.launch({
  ...(binary ? { executablePath: path.resolve(binary) } : {}),
  args: ['--user-data-dir=' + profile, ...(!binary ? ['apps/desktop'] : [])],
  env: { ...process.env, LOCALAPPDATA: tmp, APPDATA: tmp },
  timeout: 20000,
});
const client = await launch();
client.process().stderr.on('data', data => console.log(String(data).slice(0,300)));
client.on('window', page => {
  page.on('pageerror', error => console.error(error.message));
  page.on('console', msg => { if (msg.type() === 'error') console.warn(msg.text().slice(0,200)); });
});
let origin, trayExited = false;
try {
  const first = await client.firstWindow({ timeout: 10000 });
  if (binary) assert(await client.evaluate(({app}) => app.isPackaged));
  console.log(first.url(), await client.evaluate(({app}) => app.getPath('userData')));
  await client.context().route(/^https?:\/\/(?!127\.0\.0\.1:)/, route => route.abort());
  await first.locator('button').waitFor({ timeout: 8000 });
  await first.screenshot({ path: path.join(tmp,'welcome.png') });
  await client.evaluate(({ dialog, Tray }, selected) => {
    const attach = Tray.prototype.setContextMenu;
    Tray.prototype.setContextMenu = function (menu) {
      globalThis.testTray = this;
      globalThis.testMenu = menu;
      return attach.call(this, menu);
    };
    dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [selected] });
  }, vault);
  const event = client.waitForEvent('window', { timeout: 15000 });
  await first.locator('button').click();
  const page = await event;
  await page.waitForURL('http://127.0.0.1:*/**', {timeout: 8000});
  origin = new URL(page.url()).origin;
  console.log('Core', origin);
  if (blocker.listening) assert.notEqual(new URL(origin).port,'4310');
  page.setDefaultTimeout(8000);
  await page.locator('.settings-button').click();
  const language = page.locator('dialog[open] select');
  assert.equal(await language.inputValue(), 'system');
  await language.selectOption('en');
  await page.getByLabel('App language').waitFor();
  assert(await client.evaluate(() => globalThis.testMenu.items.some(item => item.label === 'Quit RelAtlas')));
  await language.selectOption('zh-HK');
  await page.getByLabel('應用程式語言').waitFor();
  await language.selectOption('zh-CN');
  await page.getByText('返回应用', { exact: true }).click();
  await page.getByRole('button',{name:'新建项目',exact:true}).click();
  await page.getByLabel('项目名称').fill('桌面测试');
  await page.getByRole('button',{name:'创建项目',exact:true}).click();
  await page.getByRole('dialog').waitFor({state:'hidden'});
  await page.getByRole('navigation',{name:'视图导航'}).getByRole('button',{name:'全局'}).click();
  await page.locator('canvas').first().waitFor({state:'attached'});
  await page.screenshot({path:path.join(tmp,'workbench.png')});
  assert.equal(JSON.parse(fs.readFileSync(path.join(profile,'desktop.json'),'utf8')).vault, vault);
  const closed = page.waitForEvent('close',{timeout:5000});
  await client.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].close());
  await closed;
  assert.equal(client.windows().length,0);
  assert.equal((await (await fetch(origin + '/api/v1/projects')).json()).projects.length,1);
  assert.equal((await fetch(origin+'/api/v1/status',{headers:{Origin:'http://localhost:5173'}})).status,403);
  execFileSync(process.execPath,['--import','tsx','packages/mcp/src/smoke.ts'],{stdio:'inherit', env:{...process.env,RELATLAS_API_URL:origin}});
  const reopened = client.waitForEvent('window',{timeout:8000});
  await client.evaluate(() => { globalThis.testTray.emit('double-click'); });
  const next = await reopened;
  await next.locator('nav .active').waitFor({ timeout:6000 });
  assert.equal(await next.locator('nav .active').getAttribute('aria-label'), '全局');
  await next.getByRole('navigation',{name:'视图导航'}).getByRole('button',{name:'世界'}).click({timeout:5000});
  await next.locator('.globe-render canvas').first().waitFor({state:'visible',timeout:18000});
  await next.screenshot({path:path.join(tmp,'world.png')});
  const exited = client.waitForEvent('close',{timeout:18000});
  await client.evaluate(() => {
    const item = globalThis.testMenu.items.find(entry => entry.label === '退出 RelAtlas');
    if (!item) throw new Error('Missing tray exit action');
    setImmediate(() => item.click());
  });
  await exited;
  trayExited = true;
} finally {
  if (fs.existsSync(path.join(profile,'desktop.log'))) console.log(fs.readFileSync(path.join(profile,'desktop.log'),'utf8').slice(-1200));
  if (!trayExited) await client.close();
}
await assert.rejects(fetch(origin + '/api/v1/status'));
const restart = await launch();
try {
  const deadline = Date.now() + 15000;
  const find = () => restart.windows().find(p => p.url().startsWith('http:'));
  while (!find() && Date.now() < deadline) await new Promise(resolve => setTimeout(resolve,100));
  const restored = find();
  assert(restored,'Expected workbench after restart');
  await restored.getByText('桌面测试',{exact:true}).first().waitFor({timeout:6000});
  await restored.locator('.settings-button').click({timeout:5000});
  assert.equal(await restored.getByLabel('应用语言').inputValue(), 'zh-CN');
  console.log('Saved Vault and language loaded');
} finally { await restart.close(); }
console.log('Desktop smoke passed');
