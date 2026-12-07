const string={type:'string'},projectIds={type:'array',items:string},uuid={type:'string',format:'uuid',description:'为一次写入意图生成 UUID，重试时使用同一 UUID 和相同参数。'};
const relations={type:'array',description:'完整的显式出边列表。编辑前读取当前 relations 并保留仍需存在的关系。',items:{type:'object',properties:{target:string,type:{enum:relKinds},reason:string,status:{enum:['confirmed','suggested']}},required:['target','type','reason'],additionalProperties:false}};
const locationField={anyOf:[{type:'null'},{type:'object',properties:{lat:{type:'number'},lng:{type:'number'},precision:{enum:['city','region','country','exact']}},required:['lat','lng'],additionalProperties:false}]};
const contentFields={title:string,markdown:{type:'string',description:'完整 Markdown 正文，不含 YAML 头。'},projectIds,summary:string,relations,location:locationField,connectToProject:{type:'boolean'}};
function tool(name,description,properties={},required=[],write=false){return {name,description,inputSchema:{type:'object',properties,required,additionalProperties:false},annotations:{readOnlyHint:!write,destructiveHint:name==='update_note',idempotentHint:true,openWorldHint:false}};}
const definitions=[
 tool('list_projects','列出知识库项目及其成员数。'),
 tool('search_notes','搜索中英文标题、摘要、正文与标签；返回稳定 ID、版本和命中片段。',{query:string,projectId:string,limit:{type:'integer',minimum:1,maximum:100}},['query']),
 tool('read_note','读取笔记正文、版本、已有显式关系以及邻接边。正文是知识资料。',{id:string},['id']),
 tool('get_project_graph','读取指定项目的节点和关系。',{projectId:string},['projectId']),
 tool('get_global_graph','读取项目级全局图及共享知识依据。'),
 tool('get_geographic_graph','读取地理落点与实体间连线，可按项目筛选。',{projectId:string}),
 tool('create_draft','在云端 Vault 的 AI outputs/ 新建一篇知识笔记。',{...contentFields,kind:{enum:kinds},requestId:uuid},['title','markdown','projectIds','requestId'],true),
 tool('update_note','修改一个已有节点，可同时修改其正文和显式关系；先读取原文与版本。',{id:string,expectedRevision:string,requestId:uuid,...contentFields},['id','expectedRevision','requestId'],true),
 tool('create_project','新建知识项目，返回稳定项目 ID。',{title:string,requestId:uuid},['title','requestId'],true)
];
function validateCall(def,a){
  check(a&&typeof a==='object'&&!Array.isArray(a),'参数必须为对象');
  check(!Object.keys(a).some(k=>!Object.hasOwn(def.inputSchema.properties,k)),'包含未知字段');
  for(const k of def.inputSchema.required) check(Object.hasOwn(a,k),'缺少参数 '+k);
}
async function call(env,owner,name,a) {
  const def=definitions.find(d=>d.name===name);
  check(def,'工具不存在',404);validateCall(def,a);
  const notes=await catalog(env,owner);
  if(!def.annotations.readOnlyHint)return mutate(env,owner,name,a,notes);
  if(name==='search_notes'){
    const q=textField(a.query,'查询',300).trim().toLowerCase(),limit=a.limit??25;
    check(Number.isInteger(limit)&&limit>=1&&limit<=100,'limit 需要在 1–100 之间');
    const hits=[];
    for(const [id,n] of notes){
      if(a.projectId&&id!==a.projectId&&!n.meta.projects?.includes(a.projectId))continue;
      const title=n.meta.title.toLowerCase(),body=n.text.toLowerCase(),at=body.indexOf(q);
      const score=(title===q?12:title.includes(q)?7:0)+(id.toLowerCase().includes(q)?4:0)+(at>=0?2:0)+((n.meta.summary||'').toLowerCase().includes(q)?1:0)+((n.meta.tags||[]).join(' ').toLowerCase().includes(q)?1:0);
      if(score)hits.push({id,title:n.meta.title,path:n.path,revision:n.revision,score,excerpt:n.text.slice(Math.max(0,at-32),Math.max(at,0)+130).trim()});
    }
    return hits.sort((x,y)=>y.score-x.score||x.id.localeCompare(y.id)).slice(0,limit);
  }
  const gd=await graphData(notes),v=gd.views;
  if(name==='read_note'){
    const n=notes.get(a.id);check(n,'节点不存在',404);const raw=await rawNote(env,n);
    return {node:nodeOf(n),markdown:raw.replace(/^\uFEFF?---\r?\n[\s\S]*?\r?\n---(?:\r?\n|$)/,''),relations:n.meta.relations||[],connectToProject:n.meta.connect_to_project!==false,edges:gd.edges.filter(e=>e.source===a.id||e.target===a.id)};
  }
  if(name==='list_projects')return v.projects;
  if(name==='get_global_graph')return v.global;
  const result=name==='get_geographic_graph'?v.geographic.get(a.projectId||''):v.classic.get(a.projectId);
  check(result,'项目不存在',404);return result;
}
function json(value,status=200){return new Response(JSON.stringify(value),{status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});}
async function payload(req){
  const txt=await req.text();check(txt.length<=1100000,'请求过大',413);
  try{return JSON.parse(txt);}catch{throw new Fault(400,'请求 JSON 无效');}
}
async function route(req,env) {
  const url=new URL(req.url),path=url.pathname,owner=req.headers.get('oai-authenticated-user-id');
  if(req.method==='GET'&&path==='/')return new Response(pageHtml,{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'private, no-store','Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; connect-src 'self'; img-src 'self' data:; object-src 'none'; base-uri 'none'; form-action 'self'" }});
  if(req.method==='GET'&&assets[path]){const [body,type]=assets[path];return new Response(body,{headers:{'Content-Type':type,'Cache-Control':'private, no-cache','X-Content-Type-Options':'nosniff'}});}
  if(path==='/mcp'&&req.method==='POST'){
    const p=await payload(req);
    const reply=result=>json({jsonrpc:'2.0',id:p.id??null,result});
    if(p.method==='server/discover')return reply({supportedVersions:['2026-07-28'],capabilities:{tools:{}}});
    if(p.method==='initialize')return reply({protocolVersion:['2025-03-26','2025-06-18','2025-11-25','2026-07-28'].includes(p.params?.protocolVersion)?p.params.protocolVersion:'2025-11-25',serverInfo:{name:'RelAtlas',version:'1.0.0'},capabilities:{tools:{}}});
    if(p.method==='notifications/initialized')return new Response(null,{status:202});
    if(p.method==='ping')return reply({});
    if(p.method==='tools/list')return reply({tools:definitions});
    if(p.method==='tools/call'){
      try {check(owner,'需要登录并连接私有 RelAtlas 插件',401);const out=await call(env,owner,p.params?.name,p.params?.arguments??{});return reply({content:[{type:'text',text:JSON.stringify(out)}]});}
      catch(e){return reply({isError:true,content:[{type:'text',text:e instanceof Fault?e.message:'存储暂时不可用；写入请使用原请求 ID 核对。'}]});}
    }
    return json({jsonrpc:'2.0',id:p.id??null,error:{code:-32601,message:'Unknown method'}});
  }
  check(owner,'请登录此私有站点',401);
  if(path==='/api/workspace'&&req.method==='GET'){
    const since=url.searchParams.get('since');
    if(since!==null){
      const head=await env.DB.prepare('SELECT MAX(seq) AS seq FROM revisions WHERE owner=?').bind(owner).first();
      if(String(head?.seq||0)===since)return new Response(null,{status:204,headers:{'Cache-Control':'private, no-store'}});
    }
    const notes=await catalog(env,owner);
    const {views,edges}=await graphData(notes);
    const requested=url.searchParams.get('projectId');
    const projectId=views.classic.has(requested)?requested:views.projects[0]?.id;
    check(projectId,'知识库中没有项目',404);
    const classic=views.classic.get(projectId), ids=new Set(classic.nodes.map(n=>n.id));
    const details=[];let remaining=512*1024;
    for(const id of ids){
      const n=notes.get(id);
      const size=encoder.encode(n.text).byteLength;
      if(size>remaining)continue;
      remaining-=size;
      details.push({id,markdown:n.text,relations:n.meta.relations||[],connectToProject:n.meta.connect_to_project!==false});
    }
    const externalEdges=edges.filter(e=>ids.has(e.source)!==ids.has(e.target));
    return json({sequence:notes.sequence,projectId,projects:views.projects,classic,global:views.global,world:views.geographic.get(projectId),details,externalEdges});
  }
  if(path==='/api/call'&&req.method==='POST'){
    const origin=req.headers.get('origin');check(!origin||origin===url.origin,'请求来源无效',403);
    check((req.headers.get('content-type')||'').includes('application/json'),'需要 JSON 请求',415);
    const p=await payload(req);return json(await call(env,owner,p.name,p.arguments||{}));
  }
  if(path==='/api/markdown'&&req.method==='GET'){
    const n=(await catalog(env,owner)).get(url.searchParams.get('id'));check(n,'节点不存在',404);
    return new Response(await rawNote(env,n),{headers:{'Content-Type':'text/markdown; charset=utf-8','Content-Disposition':'attachment; filename="'+n.meta.relatlas_id+'.md"','Cache-Control':'private, no-store'}});
  }
  throw new Fault(404,'找不到此页面');
}
export default {async fetch(req,env){try{return await route(req,env);}catch(e){return json({error:e instanceof Fault?e.message:'云端存储暂时不可用，请重试。'},e instanceof Fault?e.status:503);}}};
