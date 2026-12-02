import { useEffect, useRef, useState } from 'react';
import { Check, Globe2, Network, X } from 'lucide-react';
import type { ProjectGraphType } from '@relatlas/contracts';
import { ApiError } from './api';

export function ProjectCreateDialog({ open, onClose, onCreate }: {
  open: boolean;
  onClose: () => void;
  onCreate: (title: string, graphType: ProjectGraphType, requestId: string) => Promise<void>;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const nameInput = useRef<HTMLInputElement>(null);
  const lastRequest = useRef<{ title: string; graphType: ProjectGraphType; requestId: string } | null>(null);
  const [title, setTitle] = useState('');
  const [graphType, setGraphType] = useState<ProjectGraphType>('classic');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<{ message: string; operationId?: string }>();
  const [needsReconcile, setNeedsReconcile] = useState(false);
  useEffect(() => {
    if (!open) return;
    const element = dialog.current!;
    const previousFocus = document.activeElement as HTMLElement | null;
    element.showModal();
    nameInput.current?.focus();
    return () => { element.close(); previousFocus?.focus(); };
  }, [open]);

  function resetForm() {
    setTitle(''); setGraphType('classic'); setError(undefined); setNeedsReconcile(false);
    lastRequest.current = null;
  }
  const close = () => {
    if (!submitting) {
      // Dismissing an uncertain result does not abandon the request ID.
      if (!needsReconcile) resetForm();
      onClose();
    }
  };
  async function submit() {
    const normalizedTitle = title.trim();
    if (!normalizedTitle || submitting) return;
    setSubmitting(true); setError(undefined);
    try {
      const previous = lastRequest.current;
      const requestId = previous?.title === normalizedTitle && previous.graphType === graphType ? previous.requestId : crypto.randomUUID();
      lastRequest.current = { title: normalizedTitle, graphType, requestId };
      await onCreate(normalizedTitle, graphType, requestId);
      resetForm();
    } catch (error) {
      const reconcile = error instanceof ApiError
        ? error.receipt ? error.receipt.fileEffect !== 'not_applied' : error.status >= 500 || error.code === 'INVALID_RESPONSE'
        : Boolean(lastRequest.current);
      setNeedsReconcile(reconcile);
      setError({
        message: error instanceof Error ? error.message : '创建项目失败',
        operationId: error instanceof ApiError ? error.receipt?.operationId : undefined,
      });
    }
    finally { setSubmitting(false); }
  }

  if (!open) return null;
  return <dialog ref={dialog} className="project-create-dialog" aria-labelledby="project-create-title" aria-describedby="project-create-note"
    onCancel={event => { event.preventDefault(); close(); }}
    onClick={event => {
      if (event.target !== event.currentTarget) return;
      const bounds = event.currentTarget.getBoundingClientRect();
      if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) close();
    }}>
    <form onSubmit={event => { event.preventDefault(); void submit(); }}>
      <div className="project-create-heading"><h2 id="project-create-title">新建项目</h2><button type="button" className="icon-button" aria-label="关闭新建项目" onClick={close} disabled={submitting}><X size={18} /></button></div>
      <label className="project-name-label" htmlFor="project-name">项目名称</label>
      <input ref={nameInput} id="project-name" className="project-name-input" autoFocus required maxLength={160} autoComplete="off" placeholder="为项目起个名字" value={title} disabled={submitting || needsReconcile} onChange={event => setTitle(event.target.value)} />
      <fieldset className="project-type-options" disabled={submitting || needsReconcile}><legend>选择视图</legend>
        {([
          { value: 'classic', title: '图谱', description: '探索知识与知识之间的连接', Icon: Network },
          { value: 'geographic', title: '世界', description: '在地球上探索实体与地点', Icon: Globe2 },
        ] as const).map(({ value, title: optionTitle, description, Icon }) => <label key={value} className={`project-type-option ${graphType === value ? 'selected' : ''}`}>
          <input type="radio" name="project-graph-type" aria-label={optionTitle} value={value} checked={graphType === value} onChange={() => setGraphType(value)} />
          <Icon size={25} strokeWidth={1.5} /><strong>{optionTitle}</strong><span>{description}</span><span className="project-type-check" aria-hidden="true">{graphType === value && <Check size={12} />}</span>
        </label>)}
      </fieldset>
      <p id="project-create-note" className="project-create-note">项目和所选视图将保存到本地 Vault。</p>
      {error && <p className="error-banner" role="alert">{error.message}</p>}
      {needsReconcile && <p className="project-create-note">上次操作可能已写入 Vault。核对时将沿用同一次请求，不会再创建一个项目。{error?.operationId && <>操作 ID <code>{error.operationId}</code></>}</p>}
      <div className="project-create-actions"><button className="project-cancel" type="button" onClick={close} disabled={submitting}>{needsReconcile ? '关闭' : '取消'}</button><button className="project-submit" type="submit" disabled={submitting || !title.trim()}>{submitting ? needsReconcile ? '正在核对…' : '正在创建…' : needsReconcile ? '核对上次创建' : '创建项目'}</button></div>
    </form>
  </dialog>;
}
