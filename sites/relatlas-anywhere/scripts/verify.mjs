import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import worker from '../dist/server/index.js';
import {localEnv} from './local.mjs';
const dir=await mkdtemp(join(tmpdir(),'relatlas-test-'));let env=await localEnv(dir);
async function req(path,data,owner='one'){const h={'Content-Type':'application/json'};if(owner)h['oai-authenticated-user-id']=owner;return worker.fetch(new Request('https://local'+path,{headers:h,method:'POST',body:JSON.stringify(data)}),env);}
async function api(name,args,owner){const r=await req('/api/call',{name,arguments:args},owner);const v=await r.json();return {status:r.status,v};}
async function mcp(name,args,owner){const r=await req('/mcp',{jsonrpc:'2.0',id:1,method:'tools/call',params:{name,arguments:args}},owner);return (await r.json()).result;}
try{
 const g=(await api('get_project_graph',{projectId:'llm_math'})).v;
 assert.equal(g.nodes.length,116);assert.equal(g.edges.length,282);
 assert.equal((await api('get_global_graph',{})).v.nodes.length,1);assert.deepEqual((await api('get_geographic_graph',{})).v.markers,[]);
 assert.equal((await api('list_projects',{},'')).status,401);
 assert.equal((await (await req('/mcp',{id:1,method:'tools/list'})).json()).result.tools.length,9);
 const rel={type:'supports',target:'llm-math-bayes',reason:'验证回读'};
 const draft={requestId:crypto.randomUUID(),title:'并发回读测试',markdown:'原始正文',projectIds:['llm_math'],relations:[rel]};
 const out=await mcp('create_draft',draft);assert.ok(!out.isError);const a=JSON.parse(out.content[0].text);
 assert.equal((await api('create_draft',draft)).v.replayed,true);
 assert.equal((await api('create_draft',{...draft,title:'修改重试'})).status,409);
 assert.equal((await api('read_note',{id:a.id},'two')).status,404);
 const edit={id:a.id,expectedRevision:a.revision,requestId:crypto.randomUUID(),markdown:'修改后正文',relations:[]};
 const attempts=await Promise.all([api('update_note',edit),api('update_note',{...edit,requestId:crypto.randomUUID(),markdown:'另一次更新'})]);
 assert.deepEqual(attempts.map(x=>x.status).sort(),[200,409]);const winner=attempts.find(x=>x.status===200).v;
 env=await localEnv(dir);const n=JSON.parse((await mcp('read_note',{id:a.id})).content[0].text);
 assert.equal(n.node.revision,winner.revision);assert.equal(n.relations.length,0);assert.notEqual(n.markdown,'原始正文');
 assert.equal((await api('search_notes',{query:n.markdown})).v[0].id,a.id);
 assert.equal((await api('update_note',{...edit,requestId:crypto.randomUUID()})).status,409);
 const project=(await api('create_project',{title:'第二项目',requestId:crypto.randomUUID()})).v;
 const e=await api('update_note',{id:a.id,expectedRevision:winner.revision,requestId:crypto.randomUUID(),projectIds:['llm_math',project.id]});assert.equal(e.status,200);
 assert.equal((await api('get_global_graph',{})).v.edges[0].type,'shared_knowledge');
 const geo=(await api('create_draft',{title:'位置',kind:'place',markdown:'坐标',projectIds:['llm_math'],location:{lat:39,lng:116},requestId:crypto.randomUUID()})).v;
 await api('create_draft',{title:'实体',kind:'person',markdown:'地点',projectIds:['llm_math'],relations:[{target:geo.id,type:'located_in',reason:'坐标测试'}],requestId:crypto.randomUUID()});
 assert.equal((await api('get_geographic_graph',{})).v.markers.length,1);
 // Check the unmodified graph clients' HTTP contracts against the MCP results.
 const getWeb=async(path,owner='one')=>worker.fetch(new Request('https://local/api/v1'+path,{headers:{'oai-authenticated-user-id':owner}}),env);
 const status=await (await getWeb('/status')).json(); assert.equal(status.sync.state,'current');
 const projects=await (await getWeb('/projects')).json();assert.ok(projects.projects.some(p=>p.id===project.id));
 assert.ok((await (await getWeb('/search?q='+encodeURIComponent(n.markdown))).json()).hits.some(h=>h.node.id===a.id));
 for(const [path,name,args] of [
   ['/graphs/global','get_global_graph',{}],['/graphs/classic?projectId=llm_math','get_project_graph',{projectId:'llm_math'}],
   ['/graphs/geographic','get_geographic_graph',{}],['/graphs/geographic?projectId=llm_math','get_geographic_graph',{projectId:'llm_math'}],
 ]) assert.deepEqual(await (await getWeb(path)).json(),(await api(name,args)).v);
 const detail=await (await getWeb('/nodes/'+a.id)).json();
 assert.equal(detail.markdown,n.markdown);assert.ok(Array.isArray(detail.relatedNodes));
 assert.equal((await getWeb('/nodes/'+a.id,'two')).status,404);assert.equal((await getWeb('/projects','')).status,401);
 const geoProject={title:'Web geographic project',graphType:'geographic',requestId:crypto.randomUUID()};
 const created=await req('/api/v1/projects',geoProject);assert.equal(created.status,201);
 const createdData=await created.json();assert.equal(createdData.project.graphType,'geographic');
 assert.equal((await (await req('/api/v1/projects',geoProject)).json()).receipt.replayed,true);
 assert.equal((await api('list_projects',{})).v.find(p=>p.id===createdData.project.id).graphType,'geographic');
 const html=await (await worker.fetch(new Request('https://local/'),env)).text();
 assert.match(html,/id="root"/);assert.doesNotMatch(html,/world\.js/);
 const script=html.match(/src="([^"]+\.js)"/)[1];
 assert.ok((await (await worker.fetch(new Request('https://local'+script),env)).text()).length>10000);
 console.log('Verified 116 nodes, 282 edges, 9 MCP tools, browser/MCP round trip, storage reopen, race, replay, account isolation, project/global/geographic projections.');
}finally{await rm(dir,{recursive:true});}

