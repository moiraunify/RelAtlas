import {DatabaseSync} from 'node:sqlite';
import fs from 'node:fs/promises';
import {resolve} from 'node:path';
export async function localEnv(dir){
 await fs.mkdir(dir,{recursive:true});
 const db=new DatabaseSync(resolve(dir,'index.sqlite'));if(!db.prepare("SELECT name FROM sqlite_master WHERE name='revisions'").get())db.exec(await fs.readFile('drizzle/0000_vault.sql','utf8'));
 const DB={prepare(sql){const st=db.prepare(sql);return {bind(...args){return {async first(){return st.get(...args)||null;},async all(){return {results:st.all(...args)};},async run(){return st.run(...args);}};}};}};
 const BUCKET={async get(key){let s;try{s=await fs.readFile(resolve(dir,encodeURIComponent(key)),'utf8');}catch(e){if(e.code==='ENOENT')return null;throw e;}return {text:async()=>s,json:async()=>JSON.parse(s)};},async put(key,s){const p=resolve(dir,encodeURIComponent(key));const tmp=p+'.'+crypto.randomUUID();await fs.writeFile(tmp,s);await fs.rename(tmp,p);}};
 return {DB,BUCKET};
}
