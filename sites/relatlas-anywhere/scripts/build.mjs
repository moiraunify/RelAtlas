import { readFile, writeFile, mkdir, readdir, copyFile, access } from 'node:fs/promises';
import { resolve, join, extname } from 'node:path';
import { stripTypeScriptTypes } from 'node:module';
import { gzipSync } from 'node:zlib';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const site = fileURLToPath(new URL('../',import.meta.url));
let repo = resolve(site,'../..');
try { await access(join(repo,'apps/web/src/App.tsx')); }
catch { repo = join(site,'upstream'); }
execFileSync(process.platform === 'win32'?'npm.cmd':'npm',['run','build','-w','@relatlas/web','--','--mode','sites'],{cwd:repo,stdio:'inherit'});
const root = join(repo,'apps/web/dist');
const mime = {'.html':'text/html; charset=utf-8','.svg':'image/svg+xml','.js':'text/javascript; charset=utf-8',
  '.css':'text/css; charset=utf-8','.bin':'application/octet-stream','.woff':'font/woff','.woff2':'font/woff2','.ttf':'font/ttf'};
const assets = {};
for (const name of await readdir(root,{recursive:true})) {
  const type = mime[extname(name)];
  if (!type) continue;
  const bytes = await readFile(join(root,name));
  assets['/'+name.split('\\').join('/')] = [gzipSync(bytes,{level:9}).toString('base64'),type];
}
const source = async name=>readFile(join(site,name),'utf8');
const code = ['const seedData='+await source('data/llm-math.json')+';',
  'const assets='+JSON.stringify(assets)+';',await source('worker/assets.js'), await source('worker/core.js'),
  stripTypeScriptTypes(await source('worker/views.ts')),await source('worker/web-api.js'),await source('worker/service.js')];
await mkdir(join(site,'dist/server'),{recursive:true});
await mkdir(join(site,'dist/.openai'),{recursive:true});
await writeFile(join(site,'dist/server/index.js'),code.join('\n'));
await copyFile(join(site,'.openai/hosting.json'),join(site,'dist/.openai/hosting.json'));
