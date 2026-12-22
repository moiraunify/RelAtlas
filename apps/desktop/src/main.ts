import { isLanguage, resolveLocale, translate, type Language, type Message } from '../../language';
import { app, BrowserWindow, dialog, ipcMain, Menu, session, shell, Tray, utilityProcess, type UtilityProcess } from 'electron';
import path from 'node:path';
import { appendFileSync, readFileSync, realpathSync, renameSync, statSync, writeFileSync } from 'node:fs';

const icon = path.join(__dirname, 'icon.ico');
const config = path.join(app.getPath('userData'), 'desktop.json');
const resources = app.isPackaged ? process.resourcesPath : __dirname;
const webRoot = app.isPackaged ? path.join(resources, 'web') : path.resolve(__dirname, '../../web/dist');
let launcher: BrowserWindow | undefined;
let workbench: BrowserWindow | undefined;
let tray: Tray;
let core: UtilityProcess | undefined;
let vault = '', url = '', key = '';
let quitting = false, choosing = false, notified = false;
let bounds: Electron.Rectangle | undefined;
let maximized = false;

function log(message: string) {
  try { appendFileSync(path.join(app.getPath('userData'), 'desktop.log'), new Date().toISOString() + ' ' + message + '\n'); }
  catch { console.error(message); }
}

function guard(window: BrowserWindow) {
  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  window.webContents.on('will-navigate', event => {
    if (event.url !== window.webContents.getURL()) event.preventDefault();
  });
  window.webContents.on('will-redirect', event => event.preventDefault());
}

const languageFile = path.join(app.getPath('userData'), 'language.txt');
let preference: Language = 'system';
function systemLanguage() {
  return app.getPreferredSystemLanguages()[0] || app.getSystemLocale();
}
function tr(key: Message) {
  return translate(resolveLocale(preference, systemLanguage()), key);
}
ipcMain.on('read-language', event => {
  event.returnValue = { preference, system: systemLanguage() };
});
ipcMain.on('save-language', (event, value) => {
  const win = workbench;
  if (!win || win.isDestroyed() || event.sender !== win.webContents ||
      event.senderFrame !== win.webContents.mainFrame || new URL(event.sender.getURL()).origin !== url ||
      !isLanguage(value)) return;
  preference = value;
  try { writeFileSync(languageFile, value, 'utf8'); } catch (error) { log(String(error)); }
  windowMenu(win);
  menu();
});

let toolbar = { color: '#090d14', symbolColor: '#e2ebf7', height: 48 };
ipcMain.on('toolbar-colors', (event, color, symbolColor) => {
  const win = workbench;
  if (!win || win.isDestroyed() || event.sender !== win.webContents ||
      event.senderFrame !== win.webContents.mainFrame || new URL(event.sender.getURL()).origin !== url) return;
  if (![color, symbolColor].every(token => typeof token === 'string' && /^#[a-f0-9]{6}$/i.test(token))) return;
  toolbar = { ...toolbar, color, symbolColor };
  win.setTitleBarOverlay(toolbar);
  win.setBackgroundColor(color);
});

function showLauncher(message?: string) {
  if (quitting) return;
  const win = launcher ??= new BrowserWindow({ width: 510, height: 390, useContentSize: true,
    titleBarStyle: 'hidden', titleBarOverlay: { color: '#0c1320', symbolColor: '#cee0ff', height: 32 },
    resizable: false, icon, backgroundColor: '#0c1320', webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'), sandbox: true, contextIsolation: true, nodeIntegration: false,
    } });
  if (!win.webContents.getURL()) {
    guard(win);
    win.on('closed', () => { launcher = undefined; if (!url && !quitting) app.quit(); });
    void win.loadFile(path.join(__dirname, 'welcome.html'));
  }
  const render = () => {
    if (!win.isDestroyed() && message) win.webContents.send('state', message, !!core);
  };
  if (win.webContents.isLoading() || !win.webContents.getURL()) win.webContents.once('did-finish-load', render);
  else render();
  win.show();
}

function windowMenu(win: BrowserWindow) {
  win.setMenu(Menu.buildFromTemplate([
    { label: tr('知识库'), submenu: [
      { label: tr('打开所在目录'), accelerator: 'Ctrl+Shift+O', click: () => void shell.openPath(vault) },
      { label: tr('切换知识库…'), click: () => void choose() },
      { type: 'separator' }, { label: tr('关闭到托盘'), accelerator: 'Ctrl+W', click: () => win.close() },
      { label: tr('退出 RelAtlas'), accelerator: 'Ctrl+Q', click: () => app.quit() },
    ] },
    { label: tr('编辑'), submenu: [{ role: 'undo', label: tr('撤销') }, { role: 'redo', label: tr('重做') }, { role: 'cut', label: tr('剪切') }, { role: 'copy', label: tr('复制') }, { role: 'paste', label: tr('粘贴') }, { role: 'selectAll', label: tr('全选') }] },
    { label: tr('视图'), submenu: [{ role: 'reload', label: tr('刷新') }, { role: 'zoomIn', label: tr('放大') }, { role: 'zoomOut', label: tr('缩小') }, { role: 'resetZoom', label: tr('重置缩放') }, { role: 'togglefullscreen', label: tr('切换全屏') }] },
  ]));
}

function open() {
  if (quitting) return;
  if (!url) { launcher?.show(); return; }
  if (workbench) {
    if (workbench.isMinimized()) workbench.restore();
    workbench.show();
    workbench.focus();
    return;
  }
  const win = workbench = new BrowserWindow({ width: 1380, height: 880, ...bounds,
    minWidth: 900, minHeight: 600, icon, backgroundColor: toolbar.color, autoHideMenuBar: true,
    titleBarStyle: 'hidden', titleBarOverlay: toolbar,
    webPreferences: { preload: path.join(__dirname,'titlebar.cjs'), sandbox: true, contextIsolation: true, nodeIntegration: false, devTools: !app.isPackaged } });
  guard(win);
  windowMenu(win);
  if (maximized) win.maximize();
  win.on('close', () => { bounds = win.getNormalBounds(); maximized = win.isMaximized(); });
  win.on('closed', () => {
    workbench = undefined;
    if (!quitting && url && !notified) {
      notified = true;
      tray.displayBalloon({ title: tr('RelAtlas 仍在运行'), content: tr('双击图标恢复工作台，右键可退出知识服务。') });
    }
  });
  win.webContents.on('render-process-gone', (_, details) => {
    log('Renderer: ' + details.reason);
    if (!quitting && !win.isDestroyed()) win.destroy();
  });
  void win.loadURL(url + '/?desktop=' + key).catch(error => {
    if (!win.isDestroyed() && !quitting) { log(String(error)); dialog.showErrorBox(tr('无法加载工作台'), tr('请从托盘退出后重新启动。')); }
  });
}

function menu() {
  tray.setToolTip(url ? 'RelAtlas · ' + url : 'RelAtlas Desktop Preview');
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: tr('打开 RelAtlas'), click: open },
    { label: url ? tr('知识服务  ·  ') + url : core ? tr('正在启动知识服务…') : tr('等待选择知识库'), enabled: false },
    { type: 'separator' },
    { label: tr('打开知识库目录'), enabled: !!url, click: () => void shell.openPath(vault) },
    { label: tr('切换知识库…'), enabled: !!url, click: () => void choose() },
    { type: 'separator' },
    { label: tr('退出 RelAtlas'), click: () => app.quit() },
  ]));
}

async function choose() {
  if (choosing || quitting || (core && !url)) return;
  choosing = true;
  try {
    const { filePaths } = await dialog.showOpenDialog({ title: tr('选择 Markdown 知识库或创建空文件夹'),
      properties: ['openDirectory', 'createDirectory'], defaultPath: vault || app.getPath('documents') });
    if (!filePaths.length || quitting) return;
    const next = realpathSync.native(filePaths[0]);
    if (core) {
      if (next === vault) { open(); return; }
      const result = await dialog.showMessageBox({ type: 'question', buttons: [tr('取消'), tr('切换并重启')],
        message: tr('切换到 ') + next + (resolveLocale(preference, systemLanguage()) === 'en' ? '?' : '？'), detail: tr('请先保存工作。当前工作台将关闭，已连接的 Agent 将改为访问新知识库。') });
      if (result.response !== 1 || quitting) return;
      save(next);
      app.relaunch();
      app.quit();
    } else start(next);
  } catch (error) { dialog.showErrorBox(tr('无法打开知识库'), String(error)); }
  finally { choosing = false; }
}

function save(directory: string) {
  writeFileSync(config + '.tmp', JSON.stringify({ vault: directory }));
  renameSync(config + '.tmp', config);
}

function start(directory: string) {
  if (core || quitting) return;
  if (!path.isAbsolute(directory) || !statSync(directory, { throwIfNoEntry: false })?.isDirectory()) {
    showLauncher(tr('找不到上次打开的知识库，请检查磁盘或重新选择文件夹。'));
    return;
  }
  vault = directory;
  const child = core = utilityProcess.fork(path.join(resources, 'core.mjs'), [vault, webRoot, '4310'],
    { serviceName: 'RelAtlas Core', stdio: 'pipe' });
  child.stderr?.on('data', data => log(String(data)));
  child.stdout?.resume();
  menu();
  showLauncher(tr('正在读取 Markdown 文件并准备本地索引…'));
  let reason = tr('知识服务意外停止，请重新选择文件夹。');
  const timeout = setTimeout(() => {
    reason = tr('启动超时，请检查文件夹权限和知识库大小。');
    child.kill();
  }, 120000);
  child.on('error', (type, location) => log('Core ' + type + ' ' + location));
  child.on('message', data => {
    if (quitting || child !== core) return;
    if (data.error) {
      log(data.error);
      reason = tr('无法启动知识服务。请检查目录权限或查看 desktop.log。');
      child.kill();
      return;
    }
    clearTimeout(timeout);
    url = data.url;
    key = data.key;
    try { save(vault); } catch (error) { log(String(error)); }
    menu();
    open();
    launcher?.destroy();
  });
  child.on('exit', code => {
    clearTimeout(timeout);
    core = undefined;
    url = '';
    if (quitting) { app.quit(); return; }
    log('Core exited ' + code);
    workbench?.destroy();
    menu();
    showLauncher(reason);
  });
}

app.setAppUserModelId('com.relatlas.desktop');
if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', open);
  app.on('window-all-closed', () => { /* The tray owns the lifetime of Core. */ });
  app.on('before-quit', event => {
    if (core) {
      event.preventDefault();
      if (quitting) return;
      const child = core;
      child.postMessage('stop');
      setTimeout(() => { if (core === child) child.kill(); }, 15000).unref();
    }
    quitting = true;
    if (tray && !tray.isDestroyed()) tray.destroy();
  });
  ipcMain.on('choose', event => {
    if (event.sender === launcher?.webContents) void choose();
  });
  void app.whenReady().then(() => {
    session.defaultSession.setPermissionRequestHandler((_wc, _permission, callback) => callback(false));
    session.defaultSession.setPermissionCheckHandler(() => false);
    try {
      const saved = readFileSync(languageFile, 'utf8').trim();
      if (isLanguage(saved)) preference = saved;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') log(String(error));
    }
    Menu.setApplicationMenu(null);
    tray = new Tray(icon);
    tray.on('double-click', open);
    menu();
    try { start(JSON.parse(readFileSync(config, 'utf8')).vault); }
    catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') log(String(error));
      showLauncher();
    }
  });
}
