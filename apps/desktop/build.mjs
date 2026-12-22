import { build } from 'esbuild';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';

const require = createRequire(import.meta.url);
const root = fileURLToPath(new URL('../../', import.meta.url));
const desktop = path.join(root, 'apps/desktop');
const dist = path.join(desktop, 'dist');
const version = require('./package.json').version;
const common = { absWorkingDir: desktop, bundle: true, platform: 'node', target: 'node24', external: ['electron'] };
await mkdir(dist, { recursive: true });
await build({ ...common, entryPoints: ['src/core.ts'], format: 'esm', outfile: 'dist/core.mjs',
  banner: { js: "import {createRequire as makeRequire} from 'node:module'; const require=makeRequire(import.meta.url);" } });
await build({ ...common, entryPoints: ['src/main.ts','src/preload.ts','src/titlebar.ts'], format: 'cjs', outdir: dist,
  outExtension: { '.js': '.cjs' } });
for (const name of ['welcome.html','icon.ico']) await copyFile(path.join(desktop, name), path.join(dist, name));
if (process.argv.includes('--package')) {
  if (process.platform === 'win32') {
    process.env.PATH = path.join(process.env.SystemRoot, 'System32/WindowsPowerShell/v1.0') + path.delimiter + process.env.PATH;
  }
  const { build: pack, Platform, Arch } = require('electron-builder');
  const stage = path.join(root,'.data','desktop-'+version);
  await mkdir(stage, { recursive: true });
  await writeFile(path.join(stage,'package.json'), JSON.stringify({ ...require('./package.json'), name: 'relatlas', main: 'main.cjs' }));
  for (const name of ['main.cjs','preload.cjs','titlebar.cjs','icon.ico']) await copyFile(path.join(dist,name),path.join(stage,name));
  // Installed launcher lives inside resources/app.asar next to resources/web.
  const welcome = await readFile(path.join(dist, 'welcome.html'), 'utf8');
  await writeFile(path.join(stage, 'welcome.html'), welcome.replace('../../web/dist/fonts/', '../web/fonts/'));
  await pack({ publish: 'never', projectDir: stage, targets: Platform.WINDOWS.createTarget(['nsis'], Arch.x64), config: {
    appId: 'com.relatlas.desktop', productName: 'RelAtlas', electronVersion: require('electron/package.json').version,
    electronDist: path.dirname(require('electron')), npmRebuild: false,
    directories: { output: path.join(root,'dist','desktop-'+version) },
    files: ['main.cjs','preload.cjs','titlebar.cjs','icon.ico','welcome.html','package.json','!node_modules/**'],
    extraResources: [
      { from: path.join(root,'node_modules/@fontsource-variable/inter/LICENSE'), to: 'Inter-LICENSE.txt' },
      { from: path.join(root,'LICENSE'), to: 'LICENSE.txt' },
      { from: path.join(root,'THIRD_PARTY.md'), to: 'THIRD_PARTY.md' },
      { from: path.join(dist,'core.mjs'), to: 'core.mjs' }, { from: path.join(root,'apps/web/dist'), to:'web' }],
    win: { icon: path.join(desktop,'icon.ico'), artifactName: 'RelAtlas-Setup-'+version+'-x64.exe' },
    nsis: { oneClick: false, perMachine: false, allowElevation: false, createDesktopShortcut: true, deleteAppDataOnUninstall: false },
  } });
}
