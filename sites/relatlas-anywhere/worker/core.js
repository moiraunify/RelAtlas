const encoder = new TextEncoder();
async function digest(value) {
  const bytes = await crypto.subtle.digest('SHA-256', encoder.encode(value));
  return Array.from(new Uint8Array(bytes), b => b.toString(16).padStart(2,'0')).join('');
}
class Fault extends Error {
  constructor(status,message) { super(message); this.status=status; }
}
function check(condition,message,status=400) { if (!condition) throw new Fault(status,message); }
const kinds=['note','source','concept','person','organization','place','event'];
const relKinds=['related_to','supports','part_of','located_in','collaborates_with'];
const baseKey='bootstrap/d36e629/llm-math.json';
function links(body) {
  const clean=body.replace(/^\s*~~~[\s\S]*?^\s*~~~|^\s*```[\s\S]*?^\s*```/gm,'').replace(/`[^`\n]*`/g,'');
  const wiki=Array.from(clean.matchAll(/\[\[([^\]]+)\]\]/g),m=>m[1].split(/[|#]/)[0].trim());
  for (const m of clean.matchAll(/\[[^\]]*\]\(([^)\s]+\.md)(?:#[^)]*)?\)/gi)) {
    try {if (!/^[a-z]+:/i.test(m[1])) wiki.push(decodeURIComponent(m[1]));} catch {}
  }
  return wiki.filter(Boolean);
}
function projection(meta,body) {return {meta,text:body,links:links(body)};}
let immutableSeed;
async function seedCatalog(env) {
  if(immutableSeed)return immutableSeed;
  let base=await env.BUCKET.get(baseKey);
  if (!base) {await env.BUCKET.put(baseKey,JSON.stringify(seedData));base=await env.BUCKET.get(baseKey);}
  check(base,'初始化知识库失败',503);
  const files=await base.json();
  const notes=new Map(files.map(f=>[f.meta.relatlas_id,{...projection(f.meta,f.body),path:f.path,revision:f.revision,raw:f.raw}]));
  immutableSeed=notes;return notes;
}
async function catalog(env,owner) {
  const notes=new Map(await seedCatalog(env));
  const rows=await env.DB.prepare('SELECT r.* FROM revisions r JOIN (SELECT note_id, MAX(seq) AS seq FROM revisions WHERE owner=? GROUP BY note_id) h ON r.seq=h.seq').bind(owner).all();
  notes.sequence=rows.results.reduce((latest,row)=>Math.max(latest,row.seq),0);
  for (const row of rows.results) notes.set(row.note_id,{...JSON.parse(row.projection),path:row.file_path,revision:row.revision,key:row.object_key});
  return notes;
}
function nodeOf(n) {
  const m=n.meta;
  const node={id:m.relatlas_id,title:m.title,kind:m.type,projectIds:m.projects||[],summary:m.summary||'',tags:m.tags||[],filePath:n.path,revision:n.revision,demo:!!m.demo};
  if (m.type==='project') node.projectStatus=m.project_status||'active';
  if (m.project_graph_type) node.graphType=m.project_graph_type;
  if (m.location) node.location=m.location;
  return node;
}
function normalizePath(s) {
  const parts=[];for(const p of s.split('/')) {if(p==='..')parts.pop();else if(p&&p!=='.') parts.push(p);}
  return parts.join('/').replace(/\.md$/i,'').normalize('NFKC').toLowerCase();
}
async function graphData(notes) {
  const models=new Map(),aliases=new Map(),edges=new Map();
  for(const [id,n] of notes) {
    models.set(id,{node:nodeOf(n)});
    for(const name of [n.path,n.path.split('/').pop(),n.meta.title,id]){
      const k=normalizePath(name);if(!aliases.has(k)) aliases.set(k,new Set());aliases.get(k).add(id);
    }
  }
  function add(source,target,type,status,reason) {
    if(source===target||!notes.has(target))return;
    const key=[source,type,target].join(':');edges.set(key,{id:key,source,target,type,status,reason,evidenceIds:[source]});
  }
  for(const [id,n] of notes){
    const m=n.meta;
    if(m.connect_to_project!==false) for(const p of m.projects||[]) add(id,p,'member_of','explicit','笔记 projects 属性声明的项目归属');
    for(const l of n.links){
      const local=normalizePath(n.path.split('/').slice(0,-1).concat(l).join('/'));
      const ids=aliases.get(local)||aliases.get(normalizePath(l));const target=notes.has(l)?l:ids?.size===1?[...ids][0]:null;
      if(target) add(id,target,'wikilink','explicit','正文链接：[['+l+']]');
    }
    for(const r of m.relations||[]) add(id,r.target,r.type,r.status||'confirmed',r.reason);
  }
  const ordered=[...edges.values()];
  const revision=await digest(JSON.stringify([...notes].map(([id,n])=>[id,n.revision]).sort()));
  return {edges:ordered,models,views:await projectViews(models,ordered,revision),revision};
}
async function rawNote(env,n) {
  if(n.raw!==undefined) return n.raw;
  const obj=await env.BUCKET.get(n.key);check(obj,'笔记正文暂时无法读取',503);return obj.text();
}
function textField(v,label,max,empty=false) {check(typeof v==='string'&&v.length<=max&&(empty||v.trim().length>0),label+'格式无效');return v;}
function stable(v) {
  if(Array.isArray(v))return v.map(stable);
  if(v&&typeof v==='object')return Object.fromEntries(Object.keys(v).sort().map(k=>[k,stable(v[k])]));
  return v;
}
function rawMarkdown(meta,body){return '---\n'+Object.entries(meta).map(([k,v])=>k+': '+JSON.stringify(v)).join('\n')+'\n---\n'+body;}
function checkRefs(m,notes,id) {
  check(Array.isArray(m.projects)&&m.projects.length<=20&&m.projects.every(p=>notes.get(p)?.meta.type==='project'),'项目 ID 无效');
  check(m.type==='project'||m.projects.length>0,'需要至少一个项目');
  check(Array.isArray(m.relations)&&m.relations.length<=150,'关系列表无效');
  const seen=new Set();
  for(const r of m.relations) {
    check(r&&typeof r==='object'&&notes.has(r.target)&&r.target!==id&&relKinds.includes(r.type)&&['confirmed','suggested'].includes(r.status||'confirmed'),'请检查关系的目标 ID、类型与状态');
    textField(r.reason,'关系依据',2000);
    const key=r.target+'/'+r.type;check(!seen.has(key),'存在重复关系');seen.add(key);
  }
  if(m.location!=null) {const l=m.location;check(Number.isFinite(l.lat)&&Math.abs(l.lat)<=90&&Number.isFinite(l.lng)&&Math.abs(l.lng)<=180&&['city','region','country','exact'].includes(l.precision||'city'),'坐标或精度无效');}
}
async function mutate(env,owner,action,a,notes) {
  check(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(a.requestId||''),'requestId 需要使用 UUID');
  const requestId=a.requestId.toLowerCase();
  const fingerprint=await digest(JSON.stringify(stable({action,...a,requestId})));
  const findReceipt=()=>env.DB.prepare('SELECT note_id,revision,fingerprint FROM revisions WHERE owner=? AND request_id=?').bind(owner,requestId).first();
  function receipt(row,replayed){check(row.fingerprint===fingerprint,'同一个请求 ID 已用于其他内容',409);return {id:row.note_id,revision:row.revision,requestId,fileEffect:'published',projection:'current',replayed};}
  const prior=await findReceipt();if(prior)return receipt(prior,true);
  const edit=action==='update_note',project=action==='create_project';
  const id=edit?a.id:(project?'project-':'draft-')+requestId;
  const old=notes.get(id);
  if(edit){check(old,'节点不存在',404);check(a.expectedRevision===old.revision,'版本冲突，请重新读取节点并合并后保存',409);
    check(['title','markdown','relations','projectIds','location','summary','connectToProject'].some(k=>Object.hasOwn(a,k)),'请提供修改内容');}
  const m=edit?structuredClone(old.meta):{relatlas_schema:2,relatlas_id:id,type:project?'project':a.kind||'note',demo:false,projects:[],relations:[]};
  m.relations??=[];
  if(a.title!==undefined||!edit)m.title=textField(a.title,'标题',160).trim();
  if(!project&&a.projectIds!==undefined)m.projects=a.projectIds;
  if(a.relations!==undefined)m.relations=a.relations;
  if(a.location!==undefined){if(a.location===null)delete m.location;else m.location=a.location;}
  if(a.summary!==undefined)m.summary=textField(a.summary,'摘要',2000,true);
  if(a.connectToProject!==undefined){check(typeof a.connectToProject==='boolean','中心连线值无效');m.connect_to_project=a.connectToProject;}
  if(project){
    m.project_status='active';
    if(a.graphType!==undefined){
      check(['classic','geographic'].includes(a.graphType),'项目图类型无效');
      m.project_graph_type=a.graphType;
    }
  }
  check(m.type==='project'||kinds.includes(m.type),'节点类型无效');
  checkRefs(m,notes,id);
  const body=a.markdown!==undefined?textField(a.markdown,'正文',100000,edit||project):(edit?old.text:project?'# '+m.title:undefined);
  check(typeof body==='string','缺少正文');
  const parent=edit?old.revision:'NEW';
  const raw=rawMarkdown(m,body);
  const revision=await digest(parent+'\n'+requestId+'\n'+raw);
  const path=old?.path||(project?'Projects/':'AI outputs/')+id+'.md';
  const key='vault/'+owner+'/'+id+'/'+revision+'.md';
  await env.BUCKET.put(key,raw,{httpMetadata:{contentType:'text/markdown; charset=utf-8'}});
  try {await env.DB.prepare('INSERT INTO revisions(owner,note_id,parent,revision,request_id,fingerprint,file_path,projection,object_key) VALUES(?,?,?,?,?,?,?,?,?)').bind(owner,id,parent,revision,requestId,fingerprint,path,JSON.stringify(projection(m,body)),key).run();}
  catch(error){const retry=await findReceipt();if(retry)return receipt(retry,true);
    if(/unique|constraint/i.test(String(error)))throw new Fault(409,'版本冲突，请重新读取后合并');
    throw error;
  }
  return receipt({note_id:id,revision,fingerprint},false);
}
