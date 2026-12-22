import { tr } from './language';
import { useEffect, useRef, useState } from 'react';
import { Check, Globe2, Network, X } from 'lucide-react';
import type { ProjectGraphType } from '@relatlas/contracts';
import { ApiError } from './api';

type PendingCreate = { title: string; graphType: ProjectGraphType; requestId: string; published?: boolean };

function readPending(vaultKey?: string): PendingCreate | null {
  if (!vaultKey) return null;
  try {
    const item = JSON.parse(sessionStorage.getItem(`relatlas:create:${vaultKey}`) ?? 'null') as PendingCreate | null;
    return item && typeof item.title === 'string' && typeof item.requestId === 'string'
      && (item.graphType === 'classic' || item.graphType === 'geographic') ? item : null;
  } catch { return null; }
}

export function ProjectCreateDialog({ open, vaultKey, onClose, onCreate }: {
  open: boolean;
  vaultKey?: string;
  onClose: () => void;
  onCreate: (title: string, graphType: ProjectGraphType, requestId: string) => Promise<void>;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const nameInput = useRef<HTMLInputElement>(null);
  const [resumed] = useState(() => readPending(vaultKey));
  const lastRequest = useRef<PendingCreate | null>(resumed);
  const [title, setTitle] = useState(resumed?.title ?? '');
  const [graphType, setGraphType] = useState<ProjectGraphType>(resumed?.graphType ?? 'classic');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<{ message: string; operationId?: string }>();
  const [needsReconcile, setNeedsReconcile] = useState(Boolean(resumed));
  useEffect(() => {
    if (!open) return;
    const element = dialog.current!;
    const previousFocus = document.activeElement as HTMLElement | null;
    element.showModal();
    nameInput.current?.focus();
    return () => { element.close(); previousFocus?.focus(); };
  }, [open]);

  function remember(item: PendingCreate | null) {
    lastRequest.current = item;
    if (!vaultKey) return;
    try {
      const key = `relatlas:create:${vaultKey}`;
      if (item) sessionStorage.setItem(key, JSON.stringify(item));
      else sessionStorage.removeItem(key);
    } catch { /* Keep the in-memory retry when browser storage is unavailable. */ }
  }
  function resetForm() {
    setTitle(''); setGraphType('classic'); setError(undefined); setNeedsReconcile(false);
    remember(null);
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
      const item = previous?.title === normalizedTitle && previous.graphType === graphType
        ? previous : { title: normalizedTitle, graphType, requestId: crypto.randomUUID() };
      remember(item);
      await onCreate(normalizedTitle, graphType, item.requestId);
      resetForm();
    } catch (error) {
      const reconcile = error instanceof ApiError
        ? error.receipt ? error.receipt.fileEffect !== 'not_applied' : error.status >= 500 || error.code === 'INVALID_RESPONSE' || error.code === 'VAULT_CHANGED'
        : Boolean(lastRequest.current);
      if (!reconcile) remember(null);
      else if (lastRequest.current && error instanceof ApiError && error.receipt?.fileEffect === 'published') {
        remember({ ...lastRequest.current, published: true });
      }
      setNeedsReconcile(reconcile);
      setError({
        message: error instanceof Error ? error.message : tr('创建项目失败'),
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
      <div className="project-create-heading"><h2 id="project-create-title">{tr('新建项目')}</h2><button type="button" className="icon-button" aria-label={tr('关闭新建项目')} onClick={close} disabled={submitting}><X size={18} /></button></div>
      <label className="project-name-label" htmlFor="project-name">{tr('项目名称')}</label>
      <input ref={nameInput} id="project-name" className="project-name-input" autoFocus required maxLength={160} autoComplete="off" placeholder={tr('为项目起个名字')} value={title} disabled={submitting || needsReconcile} onChange={event => setTitle(event.target.value)} />
      <fieldset className="project-type-options" disabled={submitting || needsReconcile}><legend>{tr('选择视图')}</legend>
        {([
          { value: 'classic', title: tr('图谱'), description: tr('探索知识与知识之间的连接'), Icon: Network },
          { value: 'geographic', title: tr('世界'), description: tr('在地球上探索实体与地点'), Icon: Globe2 },
        ] as const).map(({ value, title: optionTitle, description, Icon }) => <label key={value} className={`project-type-option ${graphType === value ? 'selected' : ''}`}>
          <input type="radio" name="project-graph-type" aria-label={optionTitle} value={value} checked={graphType === value} onChange={() => setGraphType(value)} />
          <Icon size={25} strokeWidth={1.5} /><strong>{optionTitle}</strong><span>{description}</span><span className="project-type-check" aria-hidden="true">{graphType === value && <Check size={12} />}</span>
        </label>)}
      </fieldset>
      <p id="project-create-note" className="project-create-note">{tr('项目和所选视图将保存到本地 Vault。')}</p>
      {error && <p className="error-banner" role="alert">{error.message}</p>}
      {needsReconcile && <p className="project-create-note">{lastRequest.current?.published ? tr('项目文件已写入 Vault。') : tr('上次操作可能已写入 Vault。')}{tr('核对时将沿用同一次请求，不会再创建一个项目。')}{error?.operationId && <>{tr('操作 ID ')}<code>{error.operationId}</code></>}</p>}
      <div className="project-create-actions"><button className="project-cancel" type="button" onClick={close} disabled={submitting}>{needsReconcile ? tr('关闭') : tr('取消')}</button><button className="project-submit" type="submit" disabled={submitting || !title.trim()}>{submitting ? needsReconcile ? tr('正在核对…') : tr('正在创建…') : needsReconcile ? tr('核对上次创建') : tr('创建项目')}</button></div>
    </form>
  </dialog>;
}
