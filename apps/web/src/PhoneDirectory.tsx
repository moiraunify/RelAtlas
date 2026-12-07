import { useEffect, useMemo, useState } from 'react';
import type { GraphData } from '@relatlas/contracts';
import { get } from './api';
import { MathTitle } from './MathTitle';

export const phoneLayout = '(max-width:600px), (max-width:1000px) and (pointer:coarse)';
export function PhoneDirectory({graph,projectId,revision,selected,onSelect}:{
  graph:GraphData|null; projectId:string; revision?:string; selected:string|null; onSelect:(id:string)=>void;
}) {
  const [loaded,setLoaded]=useState<{id:string; graph:GraphData}|null>(null);
  const [error,setError]=useState('');
  useEffect(()=>{
    setError('');
    if(graph || !projectId || !revision)return;
    const controller=new AbortController();
    get<GraphData>('/graphs/classic?projectId='+encodeURIComponent(projectId),controller.signal)
      .then(data=>{if(!controller.signal.aborted)setLoaded({id:projectId,graph:data});})
      .catch(e=>{if(!controller.signal.aborted)setError(e.message);});
    return ()=>controller.abort();
  },[graph,projectId,revision]);
  const nodes=graph?.nodes ?? (loaded?.id===projectId?loaded.graph.nodes:undefined);
  const ordered=useMemo(()=>[...(nodes || [])].sort((a,b)=>Number(b.kind==='project')-Number(a.kind==='project') || a.title.localeCompare(b.title,'zh')),[nodes]);
  return <section className="phone-directory" aria-label="节点目录"><header><h2>节点目录</h2><span>{nodes && nodes.length+' 个节点'}</span></header>
    {error && <p role="alert">{error}</p>}<div>{ordered.map(node=><button key={node.id} aria-pressed={node.id===selected} onClick={()=>onSelect(node.id)}>
      <i style={{background:'var(--node-'+node.kind+',var(--ui-muted,#90a7c7))'}}/><MathTitle text={node.title}/></button>)}</div></section>;
}
