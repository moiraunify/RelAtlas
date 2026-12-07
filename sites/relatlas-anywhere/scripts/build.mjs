import fs from 'node:fs/promises';
import {stripTypeScriptTypes} from 'node:module';
const read=p=>fs.readFile(p,'utf8');
const assets={};
for(const [path,file,type] of [['/atlas.css','web/atlas.css','text/css'],['/app.js','web/app.js','text/javascript'],['/map.js','web/map.js','text/javascript'],['/world.js','web/world.js','text/javascript'],['/three.mjs','vendor/three.mjs','text/javascript'],['/orbit-controls.mjs','vendor/orbit-controls.mjs','text/javascript'],['/world.json','data/world.json','application/json'],['/katex.mjs','vendor/katex.mjs','text/javascript']]){
 assets[path]=[await read(file),type+'; charset=utf-8'];
}
for (const library of await fs.readdir('vendor/force')) {
  for (const file of await fs.readdir('vendor/force/'+library+'/src')) {
    const path='/force/'+library+'/src/'+file;
    assets[path]=[await read('vendor'+path),'text/javascript; charset=utf-8'];
  }
}
assets['/themes.js']=[stripTypeScriptTypes(await read('web/themes.ts')),'text/javascript; charset=utf-8'];
const code=['const seedData='+await read('data/llm-math.json')+';', 'const assets='+JSON.stringify(assets)+';','const pageHtml='+JSON.stringify(await read('web/index.html'))+';', await read('worker/core.js'),stripTypeScriptTypes(await read('worker/views.ts')),await read('worker/service.js')].join('\n');
await fs.mkdir('dist/server',{recursive:true});await fs.mkdir('dist/.openai',{recursive:true});
await fs.writeFile('dist/server/index.js',code);await fs.copyFile('.openai/hosting.json','dist/.openai/hosting.json');

