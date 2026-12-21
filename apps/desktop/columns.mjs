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
execFileSync(process.execPath,['scripts/init-vault.mjs'],{env:{...process.env,RELATLAS_VAULT_PATH:vault}});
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
let origin;
try {
  const first = await client.firstWindow({ timeout: 10000 });
  if (binary) assert(await client.evaluate(({app}) => app.isPackaged));
  console.log(first.url(), await client.evaluate(({app}) => app.getPath('userData')));
  await client.context().route(/^https?:\/\/(?!127\.0\.0\.1:)/, route => route.abort());
  await first.locator('button').waitFor({ timeout: 8000 });
  await first.screenshot({ path: path.join(tmp,'welcome.png') });
  await client.evaluate(({ dialog }, selected) => {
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

  await page.emulateMedia({ colorScheme:'light' });
  await page.getByRole('button',{name:'设置',exact:true}).click();
  await page.getByRole('radio',{name:'系统'}).check();
  await page.waitForFunction(()=>document.documentElement.dataset.theme==='academy');
  await page.screenshot({path:path.join(tmp,'academy.png'),scale:'css'});
  await page.emulateMedia({ colorScheme:'dark' });
  await page.waitForFunction(()=>document.documentElement.dataset.theme==='relatlas');
  await page.getByLabel('字体',{exact:true}).selectOption('yahei');
  await page.getByLabel('内容字体',{exact:true}).selectOption('song');
  await page.getByLabel('增大界面字号').click();
  await page.getByLabel('增大内容字号').click();
  await page.reload();
  await page.locator('.note-list button').first().click();
  await page.locator('.markdown').waitFor();
  const font = await page.evaluate(()=>{
    const ui = getComputedStyle(document.querySelector('.nav-item'));
    const doc = getComputedStyle(document.querySelector('.markdown'));
    return [ui.fontFamily,ui.fontSize,doc.fontFamily,doc.fontSize];
  });
  assert.match(font[0], /YaHei/);assert.equal(font[1],'15px');
  assert.match(font[2], /SimSun/);assert.equal(font[3],'18px');
  await page.getByRole('button',{name:'放大字号'}).click();
  await page.getByRole('button',{name:'设置',exact:true}).click();
  assert.equal(await page.getByLabel('内容字号',{exact:true}).inputValue(),'19');
  await page.getByRole('button',{name:'恢复默认'}).click();
  await page.getByLabel('字体',{exact:true}).selectOption('inter');
  await page.keyboard.press('Escape');
  for (const theme of ['forest','matrix']) {
    await page.getByRole('button',{name:'设置',exact:true}).click();
    await page.getByRole('radio',{name:theme==='forest'?'浅色':'深色'}).check();
    await page.getByLabel('主题',{exact:true}).selectOption(theme);
    await page.screenshot({path:path.join(tmp,theme+'-appearance.png'),scale:'css'});
    await page.keyboard.press('Escape');
    await page.waitForFunction(id=>document.documentElement.dataset.theme===id,theme);
    assert(await page.evaluate(()=>{
      const caption=navigator.windowControlsOverlay.getTitlebarAreaRect();
      const bar=getComputedStyle(document.querySelector('.topbar'));
      return caption.height>0 && bar.webkitAppRegion==='drag' &&
        document.querySelector('.pane-buttons').getBoundingClientRect().right<=caption.right &&
        getComputedStyle(document.querySelector('.search-container')).webkitAppRegion==='no-drag';
    }));
  }
  await page.locator('.note-list button').first().click();
  await page.locator('.depth').click();
  await page.locator('.graph-stage[aria-busy=false]').first().waitFor();
  await page.locator('.graph-math-label').first().waitFor({state:'attached'});
  await page.locator('.ask-title').click();
  await page.locator('.hit').first().waitFor();
  const ids = await page.locator('.graph-slot [data-math-node-id]').evaluateAll(labels => labels.map(l=>l.dataset.mathNodeId));
  assert.equal(new Set(ids).size,ids.length);
  fs.mkdirSync('.data',{recursive:true});
  await page.screenshot({path:'.data/columns.png',scale:'css'});
  await page.keyboard.press('g');await page.waitForTimeout(200);
  assert.equal(await page.locator('.detail-panel').isVisible(),false);
  await page.keyboard.press('g');
  const checkBrand = async () => {
    const brand = page.locator('.sidebar .brand');
    assert(await brand.evaluate(el => {
      const area = el.parentElement.getBoundingClientRect();
      const bottom = el.parentElement.querySelector('.nav-label').getBoundingClientRect().top;
      const icon = el.firstElementChild.getBoundingClientRect();
      const title = el.lastElementChild.getBoundingClientRect();
      return getComputedStyle(el).borderBottomWidth === '0px'
        && Math.abs(icon.left - area.left - 14) < 1
        && Math.abs(icon.top + icon.bottom - area.top - bottom) < 2
        && Math.abs(title.top + title.bottom - area.top - bottom) < 2
        && el.lastElementChild.scrollWidth <= el.lastElementChild.clientWidth;
    }), 'Brand must stay left aligned, vertically centered and unclipped without a divider');
  };
  await checkBrand();
  await page.screenshot({path:'.data/brand.png',scale:'css',clip:{x:0,y:0,width:390,height:120}});
  for(let w of [1440,1080,920]){
    await page.setViewportSize({width:w,height:750})
    if(!await page.locator('.assistant-pane').isVisible())await page.getByLabel('知识助手',{exact:true}).click()
    console.log(w,await page.evaluate(()=>['.sidebar','.graph-panel','.detail-panel','.assistant-pane'].map(s=>{let r=document.querySelector(s).getBoundingClientRect();return [r.x,r.width,r.height]})))
    for(let i=0;i<3;i++){
      const grip=page.locator('.grip-'+i),b=await grip.boundingBox(),x=b.x+4,y=b.y+100
      await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x+22,y,{steps:4});await page.mouse.up();
      if(i===0)await checkBrand();
      if(w===1440)assert(Math.abs((await grip.boundingBox()).x-b.x)>15)
    }
  }
  await page.getByLabel('新对话').click();
  await page.getByLabel('助手检索').fill('知识');await page.keyboard.press('Enter')
  await page.locator('.hit').first().click()
  await page.keyboard.press('f');await page.waitForTimeout(150);assert.equal((await page.locator('.detail-panel').boundingBox()).width,920)
  await page.keyboard.press('Escape')
}finally{await client.close()}
