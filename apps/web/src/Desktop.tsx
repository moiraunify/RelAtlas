import { tr } from './language';
import { useState, useEffect, type CSSProperties } from 'react';
import { Focus, MessageSquare, Network, PanelLeft } from 'lucide-react';

const defaults = [0.13, 0.39, 0.22];
const key = 'relatlas.desktop.columns.v1';
const clamp = (x:number, lo:number, hi:number) => Math.max(lo, Math.min(x,hi));

export function useDesktop(enabled:boolean, busy:boolean) {
  const [ratios,setRatios] = useState<number[]>(() => {
    try {
      const value = JSON.parse(localStorage.getItem(key) || 'null');
      if (Array.isArray(value) && value.length === 3 && value.every(Number.isFinite)) return value;
    } catch { /* use defaults */ }
    return defaults;
  });
  const [width,setWidth] = useState(innerWidth);
  const [tree,setTree] = useState(true);
  const [chat,setChat] = useState<boolean>();
  const [mode,setMode] = useState<'read'|'graph'|'both'>('both');
  const toggle = (next:'read'|'graph') => setMode(old => old === next ? 'both' : next);
  const full = mode === 'read';
  const left = tree && !full;
  const right = (chat ?? width >= 1150) && !full;
  const compact = width < 1100 && right && left;
  const minLeft = compact ? 126 : 148, minRight = compact ? 200 : 235;
  const minGraph = compact ? 218 : 264, minDoc = compact ? 274 : 322;
  const maxLeft = Math.min(width*.3,width-minGraph-minDoc-(right?minRight:0));
  const l = left ? Math.round(clamp(width*ratios[0],minLeft,maxLeft)) : 0;
  const maxRight = Math.min(width*.4,width-l-minGraph-minDoc);
  const r = right ? Math.round(clamp(width*ratios[2],minRight,maxRight)) : 0;
  const middle = width-l-r;
  const g = Math.round(clamp(middle*ratios[1],minGraph,middle-minDoc));
  useEffect(()=>{
    if(!enabled)return;
    const resize=()=>setWidth(innerWidth);
    const keys=(e:KeyboardEvent)=>{
      if(busy || e.ctrlKey || e.altKey || e.metaKey || e.isComposing || (e.target as HTMLElement).closest('input,textarea,[contenteditable],select'))return;
      if(e.key==='Escape')setMode('both');
      if(!e.repeat && e.key.toLowerCase()==='f')toggle('read');
      if(!e.repeat && e.key.toLowerCase()==='g')toggle('graph');
    };
    window.addEventListener('resize',resize);
    window.addEventListener('keydown',keys);
    return ()=>{window.removeEventListener('resize',resize);window.removeEventListener('keydown',keys);};
  },[enabled,busy]);
  useEffect(()=>{if(enabled)try{localStorage.setItem(key,JSON.stringify(ratios));}catch{/* optional */}},[enabled,ratios]);
  function separator(i:number){
    const name=[tr('调整目录宽度'),tr('调整图谱与文档宽度'),tr('调整助手宽度')][i];
    const now=[l,g,r][i],min=[minLeft,minGraph,minRight][i],max=[maxLeft,middle-minDoc,maxRight][i];
    const update=(px?:number)=>setRatios(old=>old.map((v,j)=>j!==i?v:px===undefined?defaults[i]:clamp(px,min,max)/(i===1?middle:width)));
    return <div className={'column-grip grip-'+i} role="separator" aria-label={name} aria-orientation="vertical" tabIndex={0}
      aria-valuenow={now} aria-valuemin={min} aria-valuemax={Math.round(max)} title={name+tr(' · 双击复位')}
      onPointerDown={e=>{if(e.button===0)e.currentTarget.setPointerCapture(e.pointerId);}}
      onPointerMove={e=>{if(e.currentTarget.hasPointerCapture(e.pointerId))update(i===2?width-e.clientX:e.clientX-(i===1?l:0));}}
      onDoubleClick={()=>update()} onKeyDown={e=>{
        if(e.key==='Enter')update();
        if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();update(now+(e.key==='ArrowLeft'?-12:12)*(i===2?-1:1));}
      }}/>;
  }
  const buttons = <div className="pane-buttons">{[
    [tr('项目目录'),PanelLeft,left,()=>{setTree(!left);if(full)setMode('both');}],
    [tr('展开图谱 · G'),Network,mode==='graph',()=>toggle('graph')],
    [tr('知识助手'),MessageSquare,right,()=>{setChat(!right);if(full)setMode('both');}],
    [tr('专注阅读 · F'),Focus,full,()=>toggle('read')],
  ].map(entry=>{
    const [label,Icon,on,click]=entry as [string,typeof Focus,boolean,()=>void];
    return <button key={label} title={label} aria-label={label} aria-pressed={on} onClick={click}><Icon size={16}/></button>;
  })}</div>;
  return {mode,left,right,buttons,separator,style:{'--dir':l+'px','--map':mode==='graph'?'1fr':full?'0px':g+'px','--assistant':r+'px'} as CSSProperties};
}
