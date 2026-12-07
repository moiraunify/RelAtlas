import { useEffect, useRef, useState } from 'react';
import type { KnowledgeNode, Project } from '@relatlas/contracts';

const types = ['related_to','supports','part_of','located_in','collaborates_with'] as const;
type Relation = {target:string; type:typeof types[number]; reason:string; status?:'confirmed'|'suggested'};
export type CloudDetail = {node:KnowledgeNode; markdown:string; relations?:Relation[]};

export function CloudNoteEditor({detail, projects, initialProject, onClose, onSaved}:{
  detail:CloudDetail|null; projects:Project[]; initialProject:string; onClose:()=>void;
  onSaved:(id:string,projectId:string)=>void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const intent = useRef<{body:string;requestId:string} | null>(null);
  const busy = useRef(false);
  const [title,setTitle] = useState(detail?.node.title || '');
  const [markdown,setMarkdown] = useState(detail?.markdown || '');
  const [project,setProject] = useState(initialProject || projects[0]?.id || '');
  const [relations,setRelations] = useState<Relation[]>(detail?.relations || []);
  const [error,setError] = useState('');
  const [saving,setSaving] = useState(false);
  useEffect(()=>{const el=dialog.current!; el.showModal(); return ()=>el.close();},[]);
  function change(index:number, patch:Partial<Relation>) {
    setRelations(rows=>rows.map((row,i)=>i===index?{...row,...patch}:row));
  }
  async function save() {
    if (busy.current) return;
    busy.current=true; setSaving(true); setError('');
    try {
      const args = {title:title.trim(), markdown, relations,
        ...(detail?{id:detail.node.id,expectedRevision:detail.node.revision}:{projectIds:[project]})};
      const body=JSON.stringify(args);
      if (intent.current?.body !== body) intent.current={body,requestId:crypto.randomUUID()};
      const response = await fetch('/api/call',{method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({name:detail?'update_note':'create_draft',arguments:{...args,requestId:intent.current.requestId}})});
      const result=await response.json();
      if (!response.ok) throw new Error(result.error || '保存失败');
      onSaved(result.id,detail?.node.projectIds[0] || (detail?.node.kind==='project'?detail.node.id:project));
    } catch(e) { setError(e instanceof Error?e.message:'保存失败'); }
    finally {busy.current=false;setSaving(false);}
  }
  return <dialog className="cloud-editor" ref={dialog} aria-labelledby="cloud-editor-title"
    onCancel={event=>{event.preventDefault();if(!busy.current)onClose();}}>
    <form onSubmit={event=>{event.preventDefault();void save();}}>
      <div className="modal-heading"><h2 id="cloud-editor-title">{detail?'编辑节点':'新建笔记'}</h2>
        <button className="icon-button" type="button" onClick={onClose} disabled={saving}>关闭</button></div>
      <label>标题<input autoFocus required maxLength={160} value={title} onChange={e=>setTitle(e.target.value)}/></label>
      {!detail && <label>所属项目<select required value={project} onChange={e=>setProject(e.target.value)}>
        {projects.map(p=><option key={p.id} value={p.id}>{p.title}</option>)}</select></label>}
      <label>Markdown 正文<textarea rows={8} required={!detail} maxLength={100000} value={markdown} onChange={e=>setMarkdown(e.target.value)}/></label>
      <details open={relations.length>0 || undefined}><summary>显式关系（{relations.length}）</summary>
        {relations.map((r,i)=><fieldset key={i}><label>目标节点 ID<input required value={r.target} onChange={e=>change(i,{target:e.target.value})}/></label>
          <label>类型<select value={r.type} onChange={e=>change(i,{type:e.target.value as Relation['type']})}>
            {types.map(t=><option key={t}>{t}</option>)}</select></label>
          <label>依据<input required value={r.reason} onChange={e=>change(i,{reason:e.target.value})}/></label>
          <button type="button" onClick={()=>setRelations(rows=>rows.filter((_,j)=>i!==j))}>移除关系</button></fieldset>)}
        <button type="button" onClick={()=>setRelations(rows=>[...rows,{target:'',type:'related_to',reason:'',status:'confirmed'}])}>添加关系</button>
      </details>
      {error && <p role="alert">{error}</p>}<button className="enter-project" disabled={saving}>{saving?'保存中…':'保存'}</button>
    </form>
  </dialog>;
}
