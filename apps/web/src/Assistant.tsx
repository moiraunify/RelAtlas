import { useEffect, useMemo, useRef, useState } from 'react';
import { Archive, ArchiveRestore, ArrowLeft, ArrowUp, FileText, MessageSquare, Search, SquarePen, Trash2 } from 'lucide-react';
import type { ChatResult, ChatThread, ChatTurn, KnowledgeNode, ThreadAction, ThreadSummary } from '@relatlas/contracts';
import { ApiError, threadRequest } from './api';
import { tr } from './language';
import { MathTitle } from './MathTitle';

type Status = ThreadSummary['status'];
type View = { kind: 'list'; status: Status; threads: ThreadSummary[] } | { kind: 'chat'; thread: ChatThread };
type Props = { vaultKey: string; node?: KnowledgeNode; open: (result: ChatResult) => void };
const title = (thread: ThreadSummary) => thread.title || tr('新对话');

function lastThread(key: string) {
  try { return localStorage.getItem(key); } catch { return null; }
}

function DeleteDialog({ thread, close, confirm }: { thread: ThreadSummary; close: () => void; confirm: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { ref.current?.showModal(); }, []);
  return <dialog className="chat-delete" ref={ref} aria-labelledby="chat-delete-title" onCancel={close}
    onKeyDown={e => e.stopPropagation()}>
    <h3 id="chat-delete-title">{tr('删除对话')}</h3>
    <strong>{title(thread)}</strong>
    <p>{tr('对话记录将永久删除，知识库中的笔记不受影响。')}</p>
    <div>
      <button autoFocus onClick={close}>{tr('取消')}</button>
      <button className="danger" onClick={confirm}>{tr('删除对话')}</button>
    </div>
  </dialog>;
}

export function Assistant({ vaultKey, node, open }: Props) {
  const selectionKey = 'relatlas.thread.' + vaultKey;
  const [view, setView] = useState<View>({ kind: 'list', status: 'active', threads: [] });
  const [text, setText] = useState('');
  const [deleting, setDeleting] = useState<ThreadSummary>();
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<{ message: string; retry: () => void }>();
  const input = useRef<HTMLTextAreaElement>(null);
  const scroll = useRef<HTMLDivElement>(null);
  const drafts = useRef(new Map<string, string>());
  const focusComposer = useRef(false);
  const pending = useRef(false);
  const createId = useRef<string | null>(null);
  const sendId = useRef<{ threadId: string; question: string; id: string } | null>(null);
  const thread = view.kind === 'chat' ? view.thread : undefined;
  const status = view.kind === 'list' ? view.status : view.thread.status;

  function show(next: View) {
    const id = next.kind === 'chat' ? next.thread.id : null;
    try {
      if (id) localStorage.setItem(selectionKey, id);
      else localStorage.removeItem(selectionKey);
    } catch { /* Last opened view is optional. */ }
    setText(id ? drafts.current.get(id) || '' : '');
    setView(next);
  }

  async function list(status: Status) {
    const data = await threadRequest<{ threads: ThreadSummary[] }>(vaultKey, '?status=' + status);
    show({ kind: 'list', status, threads: data.threads });
  }

  async function load(id: string, focus = true) {
    const { thread } = await threadRequest<{ thread: ChatThread }>(vaultKey, '/' + id);
    focusComposer.current = focus;
    show({ kind: 'chat', thread });
  }

  // Serialize local actions. A lost response can be retried with the same creation / turn ID.
  async function run(action: () => Promise<void>) {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setFailure(undefined);
    try {
      await action();
    } catch (error) {
      const stale = error instanceof ApiError && [404, 409].includes(error.status);
      setFailure({
        message: stale ? tr('对话已变更，请刷新列表。') : tr('无法完成对话操作，请重试。'),
        retry: () => void run(stale ? () => list(status) : action),
      });
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  useEffect(() => {
    const id = lastThread(selectionKey);
    void run(async () => {
      if (id) {
        try { return await load(id, false); }
        catch (error) { if (!(error instanceof ApiError && error.status === 404)) throw error; }
      }
      await list('active');
    });
  }, [selectionKey]);

  useEffect(() => {
    if (scroll.current) scroll.current.scrollTop = scroll.current.scrollHeight;
  }, [thread]);
  useEffect(() => {
    if (focusComposer.current) input.current?.focus();
    focusComposer.current = false;
  }, [thread]);

  function create() {
    const id = createId.current ??= crypto.randomUUID();
    void run(async () => {
      const { thread } = await threadRequest<{ thread: ChatThread }>(vaultKey, '', 'POST', { id });
      createId.current = null;
      focusComposer.current = true;
      show({ kind: 'chat', thread });
    });
  }

  function send(value: string) {
    const question = value.trim();
    if (!question || !thread || question.length > 300 || pending.current) return;
    const last = sendId.current;
    const id = last?.threadId === thread.id && last.question === question ? last.id : crypto.randomUUID();
    sendId.current = { threadId: thread.id, question, id };
    void run(async () => {
      const result = await threadRequest<{ thread: ThreadSummary; turn: ChatTurn }>(
        vaultKey, '/' + thread.id + '/turns', 'POST', { id, question },
      );
      sendId.current = null;
      drafts.current.delete(thread.id);
      setText('');
      if (thread.version + 1 !== result.thread.version) return load(thread.id);
      show({ kind: 'chat', thread: { ...result.thread, turns: [...thread.turns, result.turn] } });
    });
  }

  function mutate(row: ThreadSummary, action: ThreadAction) {
    setDeleting(undefined);
    void run(async () => {
      const deleting = action === 'delete';
      const result = await threadRequest<{ thread?: ThreadSummary }>(vaultKey, '/' + row.id + (deleting ? '' : '/' + action), deleting ? 'DELETE' : 'POST',
        { expectedVersion: row.version });
      if (deleting) {
        drafts.current.delete(row.id);
        if (sendId.current?.threadId === row.id) sendId.current = null;
        if (createId.current === row.id) createId.current = null;
      }
      // A committed mutation must not be repeated if a follow-up read fails.
      if (action === 'restore' && thread && result.thread) {
        focusComposer.current = true;
        show({ kind: 'chat', thread: { ...thread, ...result.thread } });
      } else {
        show({ kind: 'list', status: row.status, threads: view.kind === 'list'
          ? view.threads.filter(item => item.id !== row.id) : [] });
        try { await list(row.status); }
        catch {
          setFailure({ message: tr('无法完成对话操作，请重试。'), retry: () => void run(() => list(row.status)) });
        }
      }
    });
  }

  function actions(row: ThreadSummary) {
    const archived = row.status === 'archived';
    const label = archived ? tr('恢复对话') : tr('归档对话');
    const Icon = archived ? ArchiveRestore : Archive;
    return <div className="chat-actions">
      <button className="icon-button" disabled={busy} title={label} aria-label={label}
        onClick={() => mutate(row, archived ? 'restore' : 'archive')}><Icon size={15}/></button>
      <button className="icon-button chat-remove" disabled={busy} title={tr('删除对话')} aria-label={tr('删除对话')}
        onClick={() => setDeleting(row)}><Trash2 size={15}/></button>
    </div>;
  }

  const locale = document.documentElement.lang;
  const date = useMemo(() => new Intl.DateTimeFormat(locale, { month: 'short', day: 'numeric' }), [locale]);
  const time = useMemo(() => new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit' }), [locale]);
  return <aside className="assistant-pane" aria-busy={busy}>
    <div className="panel-top">
      {thread ? <>
        <button className="icon-button" disabled={busy} aria-label={tr('对话列表')} title={tr('对话列表')}
          onClick={() => void run(() => list(status))}><ArrowLeft size={16}/></button>
        <strong title={title(thread)}>{title(thread)}</strong>
        {actions(thread)}
      </> : <><MessageSquare size={15}/><strong>{tr('对话列表')}</strong></>}
      <button className="icon-button chat-new" title={tr('新对话')} aria-label={tr('新对话')} disabled={busy}
        onClick={create}><SquarePen size={16}/>{!thread && <span>{tr('新对话')}</span>}</button>
    </div>
    {failure && <div className="chat-error" role="alert">{failure.message}
      <button onClick={failure.retry}>{tr('重试')}</button></div>}
    {view.kind === 'list' ? <>
      <div className="thread-filter">
        {(['active', 'archived'] as const).map(key => <button key={key} aria-pressed={status === key} disabled={busy}
          onClick={() => void run(() => list(key))}>{key === 'active' ? tr('最近对话') : tr('已归档')}</button>)}
      </div>
      <div className="thread-list">
        {!busy && !failure && !view.threads.length && <div className="chat-empty">
          {status === 'active' ? <MessageSquare size={25}/> : <Archive size={25}/>}
          <p>{status === 'active' ? tr('暂无对话') : tr('暂无归档对话')}</p>
        </div>}
        {view.threads.map(row => {
          const updated = new Date(row.updatedAt);
          return <div className="thread-row" key={row.id}>
            <button className="thread-open" disabled={busy} onClick={() => void run(() => load(row.id))} title={title(row)}>
              <span>{title(row)}</span>
              <time dateTime={row.updatedAt} title={updated.toLocaleString(document.documentElement.lang)}>
                {(updated.toDateString() === new Date().toDateString() ? time : date).format(updated)}
              </time>
            </button>
            {actions(row)}
          </div>;
        })}
      </div>
    </> : <>
      <div className="thread" ref={scroll} aria-live="polite">
        {!view.thread.turns.length && <><h3>{tr('在知识库中查找')}</h3>
          <p>{tr('输入关键词，或从当前文档的标题开始。点击结果即可在左侧阅读原文。')}</p>
          {node && status === 'active' && node.title.length <= 300 && <button className="ask-title" disabled={busy}
            onClick={() => send(node.title)}><Search size={14}/>{tr('检索标题').replace('{title}', node.title)}</button>}</>}
        {view.thread.turns.map(turn => <div key={turn.id}>
          <div className="question">{turn.question}</div>
          <p>{turn.results.length ? tr('本地检索 · ') + turn.results.length + tr(' 条结果') : tr('没有匹配的笔记，试试更短的关键词。')}</p>
          {turn.results.map(result => <button className="hit" key={result.id} onClick={() => open(result)}>
            <strong><MathTitle text={result.title}/></strong><small>{result.summary || result.filePath}</small></button>)}
        </div>)}
      </div>
      {status === 'archived' ? <div className="chat-archived"><Archive size={14}/>{tr('已归档')}</div> :
        <form onSubmit={e => { e.preventDefault(); send(text); }}>
          <div><FileText size={14}/><span>{tr('全部知识库')}</span></div>
          <textarea ref={input} aria-label={tr('助手检索')} placeholder={tr('输入知识库关键词…')} value={text}
            maxLength={300} readOnly={busy} onChange={e => {
              setText(e.target.value);
              drafts.current.set(view.thread.id, e.target.value);
              setFailure(undefined);
            }} onKeyDown={e => {
              if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send(text); }
            }}/>
          <div><span>{tr('本地检索 · 未接入模型')}</span>
            <button aria-label={tr('发送检索')} disabled={!text.trim() || busy}><ArrowUp size={16}/></button>
          </div>
        </form>}
    </>}
    {deleting && <DeleteDialog thread={deleting} close={() => setDeleting(undefined)} confirm={() => mutate(deleting, 'delete')}/>}
  </aside>;
}
