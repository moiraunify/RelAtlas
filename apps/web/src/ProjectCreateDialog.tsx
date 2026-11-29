import { useEffect, useRef, useState } from 'react';
import { Check, Globe2, Network, X } from 'lucide-react';

export type ProjectGraphType = 'classic' | 'geographic';
// A front-end draft is deliberately separate from the API's Project contract.
export type PendingProject = { id: string; title: string; graphType: ProjectGraphType };

export function ProjectCreateDialog({ onClose, onCreate }: {
  onClose: () => void;
  onCreate: (title: string, graphType: ProjectGraphType) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const nameInput = useRef<HTMLInputElement>(null);
  const [title, setTitle] = useState('');
  const [graphType, setGraphType] = useState<ProjectGraphType>('classic');
  useEffect(() => {
    const element = dialog.current!;
    const previousFocus = document.activeElement as HTMLElement | null;
    element.showModal();
    nameInput.current?.focus();
    return () => { element.close(); previousFocus?.focus(); };
  }, []);

  return <dialog ref={dialog} className="project-create-dialog" aria-labelledby="project-create-title" aria-describedby="project-create-note"
    onCancel={event => { event.preventDefault(); onClose(); }}
    onClick={event => {
      if (event.target !== event.currentTarget) return;
      const bounds = event.currentTarget.getBoundingClientRect();
      if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) onClose();
    }}>
    <form onSubmit={event => { event.preventDefault(); if (title.trim()) onCreate(title.trim(), graphType); }}>
      <div className="project-create-heading"><h2 id="project-create-title">新建项目</h2><button type="button" className="icon-button" aria-label="关闭新建项目" onClick={onClose}><X size={18} /></button></div>
      <label className="project-name-label" htmlFor="project-name">项目名称</label>
      <input ref={nameInput} id="project-name" className="project-name-input" autoFocus required maxLength={160} autoComplete="off" placeholder="为项目起个名字" value={title} onChange={event => setTitle(event.target.value)} />
      <fieldset className="project-type-options"><legend>选择视图</legend>
        {([
          { value: 'classic', title: '图谱', description: '探索知识与知识之间的连接', Icon: Network },
          { value: 'geographic', title: '世界', description: '在地球上探索实体与地点', Icon: Globe2 },
        ] as const).map(({ value, title: optionTitle, description, Icon }) => <label key={value} className={`project-type-option ${graphType === value ? 'selected' : ''}`}>
          <input type="radio" name="project-graph-type" aria-label={optionTitle} value={value} checked={graphType === value} onChange={() => setGraphType(value)} />
          <Icon size={25} strokeWidth={1.5} /><strong>{optionTitle}</strong><span>{description}</span><span className="project-type-check" aria-hidden="true">{graphType === value && <Check size={12} />}</span>
        </label>)}
      </fieldset>
      <p id="project-create-note" className="project-create-note">当前创建为待保存项目，仅保留在此页面，刷新后会清除。暂不写入知识库。</p>
      <div className="project-create-actions"><button className="project-cancel" type="button" onClick={onClose}>取消</button><button className="project-submit" type="submit" disabled={!title.trim()}>创建项目</button></div>
    </form>
  </dialog>;
}
