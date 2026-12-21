import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ArrowLeft, Check, ChevronDown, Minus, Plus, RotateCcw, Sun } from 'lucide-react';
import { appearanceControls, defaultGraphAppearance, type GraphAppearance } from './graph/appearance';
import { defaults, fonts, type Preferences, type Mode, type useTheme } from './useTheme';
import { getTheme, themes, type Theme } from './themes';

const modes: Record<Mode,string> = { system:'系统', light:'浅色', dark:'深色' };

function Miniature({ theme }: { theme: Theme }) {
  return <svg viewBox="0 0 92 59" aria-hidden="true">
    <rect width="92" height="59" fill={theme.background}/>
    <path d="M0 0H22V59H0Z" fill={theme.text} opacity=".06"/>
    <path d="M22 0V59" stroke={theme.borderSoft}/>
    <g fill={theme.text} opacity=".38">
      <circle cx="7" cy="11" r="2.1"/><rect x="11" y="10" width="6" height="2" rx="1"/>
      {[19,25,31,44].map(y=><rect key={y} x="5" y={y} width="12" height="1.6" rx=".8"/>)}
    </g>
    <g strokeLinecap="round" strokeWidth="2.7">
      <path d="M32 12H54" stroke={theme.text} opacity=".78"/>
      <path d="M32 20H73M32 26H65M32 32H78" stroke={theme.text} opacity=".26"/>
      <path d="M63 12H82M51 38H77" stroke={theme.accent}/>
    </g>
    <rect x="30" y="44" width="53" height="9" rx="4.5" stroke={theme.border} fill={theme.raised}/>
    <circle cx="78" cy="48.5" r="2.4" fill={theme.accent}/>
  </svg>;
}
function Row({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return <div className="pref-row"><div className="pref-copy"><strong>{title}</strong>{hint && <small>{hint}</small>}</div>{children}</div>;
}
function Picker({label,value,onChange,children,icon}: {
  label:string;value:string;onChange:(value:string)=>void;children:ReactNode;icon?:ReactNode;
}) {
  return <div className="pref-picker">{icon}
    <select aria-label={label} value={value} onChange={e=>onChange(e.target.value)}>{children}</select>
    <ChevronDown size={15} aria-hidden="true"/>
  </div>;
}
function Size({label,value,min,max,change}: {label:string;value:number;min:number;max:number;change:(n:number)=>void}) {
  const [draft,setDraft]=useState(String(value));
  useEffect(()=>setDraft(String(value)),[value]);
  const commit=()=>{
    const n=draft.trim() ? Math.max(min,Math.min(max,Math.round(Number(draft)))) : value;
    setDraft(String(n));change(n);
  };
  return <div className="pref-size">
    <button disabled={value<=min} aria-label={'减小'+label} onClick={()=>change(value-1)}><Minus size={14}/></button>
    <input type="number" min={min} max={max} aria-label={label} value={draft} onBlur={commit}
      onKeyDown={e=>{if(e.key==='Enter')e.currentTarget.blur();}}
      onChange={e=>{
        setDraft(e.target.value);
        const n=e.target.valueAsNumber;
        if(Number.isInteger(n)&&n>=min&&n<=max)change(n);
      }}/>
    <span>px</span>
    <button disabled={value>=max} aria-label={'增大'+label} onClick={()=>change(value+1)}><Plus size={14}/></button>
  </div>;
}
export function SettingsDialog({ display, appearance, onAppearance, onClose }: {
  display:ReturnType<typeof useTheme>;
  appearance:GraphAppearance;onAppearance:(value:GraphAppearance)=>void;onClose:()=>void;
}) {
  const {theme,shade,preferences:p,update}=display;
  const dialog=useRef<HTMLDialogElement>(null);
  const content=useRef<HTMLDivElement>(null);
  const [expanded,setExpanded]=useState(true);
  const fontOptions=Object.entries(fonts).map(([id,font])=><option key={id} value={id}>{font.name}</option>);
  useEffect(()=>{
    const previous=document.activeElement as HTMLElement|null, element=dialog.current!;
    element.showModal();
    return ()=>{element.close();previous?.focus();};
  },[]);
  function resetAdvanced(){
    update({uiSize:defaults.uiSize,contentSize:defaults.contentSize,contentFont:defaults.contentFont});
    onAppearance(defaultGraphAppearance);
  }
  return <dialog ref={dialog} className="settings-dialog" aria-label="设置" onCancel={e=>{e.preventDefault();onClose();}}>
    <aside className="settings-rail">
      <button className="settings-return" onClick={onClose}><ArrowLeft size={18}/>返回应用</button>
      <nav aria-label="设置分类">
        <small>应用</small>
        <button aria-current="page" onClick={()=>content.current?.scrollTo({top:0})}><Sun size={18}/>外观</button>
      </nav>
    </aside>
    <div className="settings-content" ref={content}>
      <div className="settings-sheet">
        <h2>外观</h2>
        <p>选择应用中显示的颜色和字体。</p>
        <h3>视觉风格</h3>
        <Row title="颜色模式" hint={p.mode==='system'?'正在跟随系统，当前为'+modes[shade]+'模式。':'选择浅色、深色，或跟随系统设置。'}>
          <div className="mode-options" role="radiogroup" aria-label="颜色模式">
            {(Object.keys(modes) as Mode[]).map(mode=><label key={mode}>
              <input type="radio" name="color-mode" aria-label={modes[mode]} value={mode} checked={p.mode===mode} onChange={()=>update({mode})}/>
              <span className="mode-preview">
                {mode!=='dark'&&<Miniature theme={getTheme(p.light)}/>}
                {mode!=='light'&&<Miniature theme={getTheme(p.dark)}/>}
                {p.mode===mode&&<b><Check size={11} strokeWidth={3}/></b>}
              </span>
              <span>{modes[mode]}</span>
            </label>)}
          </div>
        </Row>
        <Row title="主题" hint={'分别记住浅色和深色模式的配色。'}>
          <Picker label="主题" value={theme.id} onChange={id=>update({[shade]:id})}
            icon={<span className="pref-swatch" style={{background:theme.background,color:theme.accent}}>Aa</span>}>
            {themes.filter(t=>t.appearance===shade).map(t=><option key={t.id} value={t.id}>
              {t.id==='relatlas'?'RelAtlas · 原始冷蓝（默认）':t.id==='academy'?'学院蓝白（默认）':t.name+' · '+t.description}
            </option>)}
          </Picker>
        </Row>
        <Row title="字体" hint="用于菜单、按钮和其他界面文字。">
          <Picker label="字体" value={p.font} onChange={font=>update({font:font as Preferences['font']})}>{fontOptions}</Picker>
        </Row>
        <div className="advanced-heading">
          <button aria-expanded={expanded} aria-controls="advanced-settings" onClick={()=>setExpanded(!expanded)}>高级<ChevronDown size={16}/></button>
          <button className="appearance-reset" onClick={resetAdvanced} title="仅重置高级选项"><RotateCcw size={14}/>恢复默认</button>
        </div>
        <section hidden={!expanded} id="advanced-settings">
          <Row title="界面字号" hint="调整导航、菜单和控件的文字大小。">
            <Size label="界面字号" value={p.uiSize} min={12} max={18} change={uiSize=>update({uiSize})}/>
          </Row>
          <Row title="内容字体" hint="单独设置文档正文的字体。">
            <Picker label="内容字体" value={p.contentFont} onChange={contentFont=>update({contentFont:contentFont as Preferences['contentFont']})}>
              <option value="inherit">跟随界面</option>{fontOptions}
            </Picker>
          </Row>
          <Row title="内容字号" hint="与阅读栏的字号按钮同步。">
            <Size label="内容字号" value={p.contentSize} min={14} max={25} change={contentSize=>update({contentSize})}/>
          </Row>
          {appearanceControls.map(({key,label,min,max},i)=><Row key={key} title={label} hint={i===0?'以下四项适用于图谱和全局视图。':undefined}>
            <div className="pref-slider">
              <input type="range" aria-label={label} min={min} max={max} step={5} value={appearance[key]} aria-valuetext={appearance[key]+'%'}
                onChange={e=>onAppearance({...appearance,[key]:e.currentTarget.valueAsNumber})}/>
              <span>{appearance[key]}%</span>
            </div>
          </Row>)}
        </section>
      </div>
    </div>
  </dialog>;
}
