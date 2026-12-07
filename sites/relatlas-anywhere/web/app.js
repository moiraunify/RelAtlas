import {themes,readTheme,applyTheme,themeStorageKey,appearanceControls} from '/themes.js';
import {createMap} from '/map.js';
import {renderToString} from '/katex.mjs';
const $=id=>document.getElementById(id);
const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
const labels={project:'项目',concept:'概念',note:'笔记',source:'来源',person:'人物',organization:'机构',place:'地点',event:'事件',member_of:'归属项目',related_to:'相关',supports:'支持',part_of:'组成',located_in:'位于',collaborates_with:'合作',wikilink:'正文链接',shared_knowledge:'共享知识'};
const relationTypes=['related_to','supports','part_of','located_in','collaborates_with'];
let projects=[],projectId='llm_math',mode='classic',graph={nodes:[],edges:[]},projectGraph=graph,current=null,names=new Map(),formMode='',base=null,lastWrite=null,nav=0,selection=0,searchSeq=0,searchTimer,timer,loading=false;
const map=createMap($('map'),id=>openNote(id,true));
const compactNav=matchMedia('(max-width:1000px)');
function positionNavigation(){
 if(!compactNav.matches&&$('navDialog').open)$('navDialog').close();
 $(compactNav.matches?'drawerNav':'desktopNav').append($('workspaceNav'));
}
positionNavigation();compactNav.addEventListener('change',positionNavigation);
$('projectMenu').onclick=()=>$('navDialog').showModal();
function closeNav(){if($('navDialog').open)$('navDialog').close();}
$('navCreate').onclick=()=>{closeNav();editForm('project');};
$('agentOpen').onclick=()=>{closeNav();$('agentDialog').showModal();};
$('settingsTop').onclick=$('settingsNav').onclick=()=>{closeNav();$('prefs').showModal();};
let theme=readTheme(),appearance={};
const prefKey='relatlas.ui.graph-appearance.v1';
function persist(key,value){try{localStorage.setItem(key,value);}catch{}}
let previousAppearance={};try{previousAppearance=JSON.parse(localStorage.getItem(prefKey))||{};}catch{}
function renderPrefs(){applyTheme(theme);map.appearance(theme.palette,appearance);}
for(const t of themes)$('themeChoice').add(new Option(t.name+' · '+t.description,t.id,false,t.id===theme.id));
$('themeChoice').onchange=e=>{theme=themes.find(t=>t.id===e.target.value);persist(themeStorageKey,theme.id);renderPrefs();};
for(const {key,label,min,max} of appearanceControls){
 const chosen=previousAppearance[key];appearance[key]=Number.isFinite(chosen)&&chosen>=min&&chosen<=max?chosen:100;
 const row=el('label'),range=el('input'),out=el('output');range.type='range';range.min=min;range.max=max;range.id=key;
 range.value=appearance[key];out.textContent=range.value+'%';row.append(label,range,out);$('appearance').append(row);
 range.oninput=()=>{appearance[key]=Number(range.value);out.textContent=range.value+'%';persist(prefKey,JSON.stringify(appearance));renderPrefs();};
}
$('resetAppearance').onclick=()=>{for(const {key} of appearanceControls){appearance[key]=100;$(key).value=100;$(key).nextElementSibling.textContent='100%';}persist(prefKey,JSON.stringify(appearance));renderPrefs();};
renderPrefs();
function projectDirectory(list){
 const buttons=list.map(p=>{const b=el('button',p.title+' · '+p.nodeCount);b.setAttribute('aria-current',String(p.id===projectId));b.onclick=()=>{closeNav();projectId=p.id;mode=p.graphType==='geographic'?'world':'classic';load(false);};return b;});
 $('projectList').replaceChildren(...buttons);
}
function message(t){$('toast').textContent=t;$('toast').style.display='block';clearTimeout(timer);timer=setTimeout(()=>$('toast').style.display='none',3400);}
async function api(name,args={}){const r=await fetch('/api/call',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name,arguments:args})});let v;try{v=await r.json();}catch{throw Error('读取失败，请刷新或重新登录');}if(!r.ok)throw Error(v.error||'请求失败');return v;}
function rich(parent,text){for(const s of text.split(/(\$\$[\s\S]*?\$\$|\$[^$\n]+\$)/g)){if(!s)continue;if(s[0]==='$'&&s.endsWith('$')){const block=s.startsWith('$$'),n=el(block?'div':'span',undefined,block?'mathline':'math');try{n.innerHTML=renderToString(s.slice(block?2:1,block?-2:-1),{output:'mathml',displayMode:block,throwOnError:true,trust:false,strict:'ignore'});}catch{n.textContent=s;}parent.append(n);}else parent.append(document.createTextNode(s));}}
function bodyNode(body,title){const wrap=el('div',undefined,'body');const content=body.trim().replace(/^# ([^\n]+)(?:\n|$)/,(all,t)=>t.trim()===title?'':all);
 for(const part of content.split(/(\$\$[\s\S]*?\$\$)/g)){if(part.startsWith('$$')){rich(wrap,part);continue;}for(const line of part.split(/\n/)){if(!line.trim())continue;const h=/^#{1,6}\s+/.test(line),n=el(h?'h3':'p');rich(n,line.replace(/^#{1,6}\s+/,''));wrap.append(n);}}return wrap;}
function fail(e){message(e.message);}
let snapshot=null,details=new Map(),directoryGroup=null;
const buttons=new Map();
let activeButton;
function selectButton(id){
 activeButton?.classList.remove('active');activeButton=buttons.get(id);activeButton?.classList.add('active');
}
function directory(){const group=mode==='global'?graph.nodes:projectGraph.nodes;if(group===directoryGroup)return;directoryGroup=group;buttons.clear();const box=$('directory');box.replaceChildren();$('listCount').textContent=group.length+' 个节点';const ordered=[...group].sort((a,b)=>Number(b.kind==='project')-Number(a.kind==='project')||a.title.localeCompare(b.title,'zh'));
 for(const n of ordered){const b=el('button',undefined,'nodebtn'+(n.id===current?.node.id?' active':''));const dot=el('i',undefined,'dot');dot.style.background=n.kind==='project'?'#e7bd91':'#9fc4aa';b.append(dot,document.createTextNode(n.title));buttons.set(n.id,b);b.title=n.title;b.onclick=()=>openNote(n.id,true);box.append(b);}selectButton(current?.node.id);}
function display(note){const d=$('detail'),n=note.node;d.replaceChildren();d.append(el('div',labels[n.kind]||n.kind,'sectionLabel'));const title=el('h1');rich(title,n.title);d.append(title,el('div',n.id,'noteid'));const chips=el('div',undefined,'chips');for(const t of n.tags)chips.append(el('span',t,'chip'));d.append(chips,bodyNode(note.markdown,n.title));
 const rel=el('div',undefined,'rels');rel.append(el('h3','关联节点 · '+note.edges.length));for(const e of note.edges){const id=e.target===n.id?e.source:e.target;const b=el('button',undefined,'relbtn');b.append(el('span',names.get(id)||id),el('small',(labels[e.type]||e.type)+' · '+e.reason));b.onclick=()=>openNote(id,true);rel.append(b);}if(!note.edges.length)rel.append(el('p','暂无关联','empty'));d.append(rel);
 const a=el('a','下载 Markdown','download');a.href='/api/markdown?id='+encodeURIComponent(n.id);d.append(a);$('edit').disabled=false;map.selected(n.id);selectButton(n.id);}
async function openNote(id,scroll=false){
 const seq=++selection;map.selected(id);selectButton(id);
 if(scroll&&innerWidth<=840)document.querySelector('aside').scrollIntoView({behavior:'instant'});
 try{
   let n=details.get(id);
   if(!n){$('detail').replaceChildren(el('p','正在读取笔记…'));$('edit').disabled=true;n=await api('read_note',{id});}
   if(seq!==selection)return;current=n;display(n);
 }catch(e){if(seq===selection)fail(e);}
}
function indexDetails(data){
 const byId=new Map(data.classic.nodes.map(n=>[n.id,n]));
 const adjacency=new Map();
 for(const edge of [...data.classic.edges,...data.externalEdges]){
   for(const id of [edge.source,edge.target]){
     if(!adjacency.has(id))adjacency.set(id,[]);adjacency.get(id).push(edge);
   }
 }
 return new Map(data.details.map(d=>[d.id,{...d,node:byId.get(d.id),edges:adjacency.get(d.id)||[]}]));
}
async function load(keep=true,preferred,force=false){
 const id=++nav,startSelection=selection;loading=true;
 try{
   if(force||snapshot?.projectId!==projectId){
     const since=force&&!preferred&&snapshot?.projectId===projectId?'&since='+snapshot.sequence:'';
     const response=await fetch('/api/workspace?projectId='+encodeURIComponent(projectId)+since);
     if(response.status===204)return;
     if(!response.ok)throw Error('无法读取云端图谱，请刷新重试');
     const data=await response.json();if(id!==nav)return;
     snapshot=data;details=indexDetails(data);projectId=data.projectId;
   }
   const list=snapshot.projects,pg=snapshot.classic,other=mode==='global'?snapshot.global:snapshot.world;projects=list;projectDirectory(list);
 $('projects').replaceChildren(...list.map(p=>new Option(p.title,p.id,false,p.id===projectId)));projectGraph=pg;graph=mode==='global'?other:pg;
 names=new Map([...list,...pg.nodes,...graph.nodes].map(n=>[n.id,n.title]));map.show(graph,mode,other);
 $('graphCount').textContent=mode==='world'?other.markers.length+' 个落点 · '+other.paths.length+' 条路径':graph.nodes.length+' 个节点 · '+graph.edges.length+' 条连接';
 $('mapLabel').textContent=mode==='world'&&!other.markers.length?'当前项目尚无地理落点':mode==='world'?'':'拖动节点牵引 · 拖动空白旋转 · 双指缩放';
 document.querySelectorAll('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.mode===mode)));
 directory();const chosen=preferred||(keep&&graph.nodes.some(n=>n.id===current?.node.id)?current.node.id:null)||(mode==='classic'&&graph.nodes.find(n=>n.id==='llm-math-matrix')?.id)||graph.nodes[0]?.id;
 if(chosen&&selection===startSelection)await openNote(chosen);
 }catch(e){if(id===nav){$('graphCount').textContent=e.message;fail(e);}}finally{if(id===nav)loading=false;}
}
$('projects').onchange=e=>{projectId=e.target.value;load(false);};
document.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>{closeNav();mode=b.dataset.mode;load(false);});
$('plus').onclick=()=>map.zoom(1.2);$('minus').onclick=()=>map.zoom(.83);$('fit').onclick=map.fit;
map.loadLand().catch(()=>{});
function openSearch(){$('searchDialog').showModal();$('search').focus();search();}
$('searchOpen').onclick=openSearch;document.addEventListener('keydown',e=>{if(e.key==='/'&&!document.querySelector('dialog[open]')&&!['INPUT','TEXTAREA'].includes(document.activeElement?.tagName)){e.preventDefault();openSearch();}});
async function search(){const q=$('search').value.trim(),seq=++searchSeq;const box=$('hits');box.replaceChildren();if(!q){box.append(el('p','输入关键词，搜索所有项目。','empty'));return;}try{const hits=await api('search_notes',{query:q});if(seq!==searchSeq)return;for(const h of hits){const b=el('button',undefined,'hit');b.append(el('strong',h.title),el('small',h.excerpt));b.onclick=async()=>{try{const n=await api('read_note',{id:h.id});projectId=n.node.projectIds[0]||(n.node.kind==='project'?h.id:projectId);mode='classic';$('searchDialog').close();await load(false,h.id);}catch(e){fail(e);}};box.append(b);}if(!hits.length)box.append(el('p','未找到匹配笔记','empty'));}catch(e){box.textContent=e.message;}}
$('search').oninput=()=>{++searchSeq;clearTimeout(searchTimer);searchTimer=setTimeout(search,190);};
document.querySelectorAll('dialog .close').forEach(b=>b.onclick=()=>b.closest('dialog').close());
function relationRow(r={}){const wrap=el('div',undefined,'relEdit');const target=el('input');target.value=r.target||'';target.placeholder='目标节点 ID';target.setAttribute('list','nodeIds');target.setAttribute('aria-label','目标节点 ID');target.required=true;
 const type=el('select');type.setAttribute('aria-label','关系类型');for(const k of relationTypes)type.add(new Option(labels[k],k,false,k===(r.type||'related_to')));
 const remove=el('button','×');remove.type='button';remove.setAttribute('aria-label','移除此关系');remove.onclick=()=>wrap.remove();const reason=el('input',undefined,'reason');reason.value=r.reason||'';reason.placeholder='关系依据';reason.setAttribute('aria-label','关系依据');reason.required=true;
 wrap.dataset.status=r.status||'confirmed';wrap.append(target,type,remove,reason);$('editRels').append(wrap);}
function editForm(kind){if(kind==='edit'&&!current)return;formMode=kind;base=kind==='edit'?structuredClone(current):null;lastWrite=null;$('formTitle').textContent=kind==='edit'?'编辑节点':kind==='project'?'新建项目':'新建笔记';
 $('ntitle').value=base?.node.title||'';$('nbody').value=base?.markdown||'';$('noteFields').hidden=kind==='project';$('editRels').replaceChildren();base?.relations.forEach(relationRow);$('nodeIds').replaceChildren(...Array.from(names,([id,title])=>new Option(title,id)));$('formError').textContent='';$('form').showModal();$('ntitle').focus();}
$('addRel').onclick=()=>relationRow();$('newNote').onclick=()=>editForm('draft');$('newProject').onclick=()=>editForm('project');$('edit').onclick=()=>editForm('edit');
$('editor').onsubmit=async e=>{e.preventDefault();if($('save').disabled)return;const name=formMode==='edit'?'update_note':formMode==='project'?'create_project':'create_draft';const args={title:$('ntitle').value.trim()};
 if(formMode!=='project'){args.markdown=$('nbody').value;args.relations=Array.from($('editRels').children,row=>({target:row.children[0].value.trim(),type:row.children[1].value,reason:row.children[3].value.trim(),status:row.dataset.status}));}
 if(formMode==='edit'){args.id=base.node.id;args.expectedRevision=base.node.revision;}if(formMode==='draft')args.projectIds=[projectId];
 const signature=JSON.stringify([name,args]);if(!lastWrite||lastWrite.signature!==signature)lastWrite={signature,id:crypto.randomUUID()};args.requestId=lastWrite.id;
 $('save').disabled=true;$('formError').textContent='';try{const receipt=await api(name,args);$('form').close();if(formMode==='project')projectId=receipt.id;mode='classic';await load(false,receipt.id,true);message('已保存到云端 Vault');}catch(err){$('formError').textContent=err.message;}finally{$('save').disabled=false;}};
function checkUpdates(){if(!document.hidden&&!loading&&!document.querySelector('dialog[open]'))load(true,undefined,true);}
window.addEventListener('focus',checkUpdates);setInterval(checkUpdates,20000);load(false);
