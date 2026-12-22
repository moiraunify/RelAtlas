import { tr, useLanguage, nodeLabel } from './language';
import { useDesktop } from './Desktop';
import { Assistant } from './Assistant';
import { useMemo, useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { ArrowDownLeft, ArrowUpRight, BookOpen, Box, ChevronRight, CircleDot, Code2, Compass, FileText, FolderClosed, Globe2, Maximize2, Network, Pause, Play, Plus, Search, Settings, Sparkles, X } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import 'katex/dist/katex.min.css';
import { MathTitle } from './MathTitle';
import { type GeographicData, type GraphData, type KnowledgeEdge, type KnowledgeNode, type Project, type ProjectGraphType, type SearchHit } from '@relatlas/contracts';
import { ApiError, createProject as saveProject, get, rebuildIndex, type Status } from './api';
import { loadLand } from './land/load';
import { CanvasBoundary } from './CanvasBoundary';
import { ProjectCreateDialog } from './ProjectCreateDialog';
import { useSidebarResize } from './useSidebarResize';
import { useTheme } from './useTheme';
import { SettingsDialog } from './SettingsDialog';
import { useGraphAppearance } from './graph/appearance';

const loadGraphView = () => import('./GraphView');
const loadGlobeView = () => import('./GlobeView');
type View = 'classic' | 'global' | 'geographic';
type ViewModules = {
  GraphView?: typeof import('./GraphView')['GraphView'];
  GlobeView?: typeof import('./GlobeView')['GlobeView'];
};
function preloadView(view: View) {
  // Optional prefetch failures are reported by the active view's loader when opened.
  void (view === 'geographic' ? Promise.all([loadGlobeView(), loadLand()]) : loadGraphView()).catch(() => {});
}
type NoteDetail = { node: KnowledgeNode; markdown: string; edges: KnowledgeEdge[]; relatedNodes: KnowledgeNode[] };
const viewInfo = {
  classic: { get title() { return tr('图谱'); }, subtitle: 'PROJECT KNOWLEDGE', icon: Network, get description() { return tr('在一个项目中，循着连接探索知识。'); } },
  global: { get title() { return tr('全局'); }, subtitle: 'PROJECT CONSTELLATION', icon: Box, get description() { return tr('项目之间的联系，汇成一张全局地图。'); } },
  geographic: { get title() { return tr('世界'); }, subtitle: 'GEOGRAPHIC RELATIONS', icon: Globe2, get description() { return tr('让人物、组织与地点的关系落在地球上。'); } },
};

const desktopKey = new URLSearchParams(location.search).get('desktop');
const workspaceKey = desktopKey && /^[a-f0-9]{64}$/.test(desktopKey) ? 'desktop.workspace.' + desktopKey : null;
const apiOrigin = workspaceKey ? location.origin : 'http://127.0.0.1:4310';

function previousWorkspace() {
  if (!workspaceKey) return;
  try {
    const value = JSON.parse(localStorage.getItem(workspaceKey) || 'null');
    if (value && Object.hasOwn(viewInfo, value.view) && typeof value.projectId === 'string'
      && [value.selectedId, value.worldProjectId].every(id => id === null || typeof id === 'string')) {
      return value as { view: View; projectId: string; selectedId: string | null; worldProjectId: string | null };
    }
  } catch { /* Start normally if local settings are unavailable. */ }
}

export function App() {
  const language = useLanguage();
  const [previous] = useState(previousWorkspace);
  const sidebar = useSidebarResize();
  const display = useTheme();
  const { theme, preferences, update } = display;
  const { appearance, setAppearance } = useGraphAppearance();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [view, setView] = useState<View>(previous?.view ?? 'classic');
  const [projects, setProjects] = useState<Project[]>([]);
  const projectRefresh = useRef<AbortController | null>(null);
  const [creatingProject, setCreatingProject] = useState(false);
  const [projectId, setProjectId] = useState(previous?.projectId ?? '');
  const [status, setStatus] = useState<Status | null>(null);
  // Keep one classic scene (the most recent project) and one global scene.
  const [classicGraph, setClassicGraph] = useState<{ projectId: string; data: GraphData } | null>(null);
  const [globalGraph, setGlobalGraph] = useState<GraphData | null>(null);
  const loadedRevisions = useRef(new Map<string, string>());
  const [geoCache, setGeoCache] = useState<{ projectId: string | null; data: GeographicData } | null>(null);
  // The main World navigation is Vault-wide; project entries always use a scope.
  const [worldProjectId, setWorldProjectId] = useState<string | null>(previous?.worldProjectId ?? null);
  const [selectedId, setSelectedId] = useState<string | null>(previous ? previous.selectedId : workspaceKey ? null : 'welcome');
  useEffect(() => {
    if (!workspaceKey) return;
    try { localStorage.setItem(workspaceKey, JSON.stringify({ view, projectId, selectedId, worldProjectId })); }
    catch { /* Workbench remains usable without persistence. */ }
  }, [view, projectId, selectedId, worldProjectId]);
  const [detail, setDetail] = useState<NoteDetail | null>(null);
  const [error, setError] = useState('');
  const [viewNotice, setViewNotice] = useState('');
  const [rebuilding, setRebuilding] = useState(false);
  const [rebuildError, setRebuildError] = useState('');
  const [graphLoading, setGraphLoading] = useState(true);
  const [viewModules, setViewModules] = useState<ViewModules>({});
  const [viewModuleError, setViewModuleError] = useState(false);
  const [search, setSearch] = useState('');
  const [hits, setHits] = useState<SearchHit[]>([]);
  const [searchError, setSearchError] = useState('');
  const [connecting, setConnecting] = useState(false);
  const desktop = useDesktop(!!workspaceKey, settingsOpen || creatingProject || connecting);
  const initialDocument = useRef(!!workspaceKey && !previous);
  const fontSize = preferences.contentSize;
  const [graphFitKeys, setGraphFitKeys] = useState({ classic: 0, global: 0 });
  const [geoFitKey, setGeoFitKey] = useState(0);
  const [rotating, setRotating] = useState(false);
  const [size, setSize] = useState({ width: 700, height: 580 });
  const viewport = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const diagnosticsPanel = useRef<HTMLDetailsElement>(null);
  const revision = status?.revision;
  const sync = status?.sync;
  const syncLabel = sync?.state === 'stale' ? tr('索引滞后') : sync?.state === 'unavailable' ? tr('索引不可用') : '';
  const capturedConflictCount = status?.diagnostics.filter(diagnostic =>
    diagnostic.filePath.startsWith('.relatlas-project-operations/') && diagnostic.filePath.endsWith('/captured.md')).length ?? 0;
  const activeProjectId = view === 'classic' ? projectId : view === 'geographic' ? worldProjectId : null;
  const graphScope = activeProjectId ?? '';
  const scopedRevisions = view === 'global' ? undefined : status?.graphRevisions?.[view];
  const scopedRevision = view === 'global' ? status?.graphRevisions?.global
    : scopedRevisions && Object.hasOwn(scopedRevisions, graphScope) ? scopedRevisions[graphScope] : undefined;
  // A missing project scope still needs a request to handle a deleted project.
  const graphRevision = revision && (scopedRevision ?? revision);
  const geo = geoCache?.projectId === worldProjectId ? geoCache.data : null;
  const globeData = geoCache?.data;
  const graph = view === 'global' ? globalGraph : view === 'classic' && classicGraph?.projectId === projectId ? classicGraph.data : null;

  // Resolve the module alongside its data before mounting the imperative renderer.
  // Suspense retries can otherwise leave scene work from an abandoned render running.
  useEffect(() => {
    setViewModuleError(false);
    if (view === 'geographic' ? viewModules.GlobeView : viewModules.GraphView) return;
    let active = true;
    const ready = (modules: ViewModules) => { if (active) setViewModules(current => ({ ...current, ...modules })); };
    const loading = view === 'geographic'
      ? loadGlobeView().then(m => ready({ GlobeView: m.GlobeView }))
      : loadGraphView().then(m => ready({ GraphView: m.GraphView }));
    void loading.catch(() => { if (active) setViewModuleError(true); });
    return () => { active = false; };
  }, [view, viewModules]);

  const refreshProjects = useCallback(async () => {
    projectRefresh.current?.abort();
    const controller = new AbortController();
    projectRefresh.current = controller;
    const [next, projectData] = await Promise.allSettled([get<Status>('/status', controller.signal), get<{ projects: Project[] }>('/projects', controller.signal)]);
    if (controller.signal.aborted) return;
    if (next.status === 'fulfilled') {
      setStatus(next.value);
      if (next.value.sync?.state === 'current') setRebuildError('');
    }
    if (projectData.status === 'fulfilled') {
      const available = projectData.value.projects;
      setProjects(available);
      if(initialDocument.current && available.length){
        initialDocument.current=false;
        setSelectedId(current=>current ?? (available.find(p=>p.id==='relatlas') ?? available[0]).id);
      }
      // The active list excludes archives. Keep a selected project until its scoped API confirms that it is gone.
      setProjectId(current => current || available.find(project => project.id === 'relatlas')?.id || available[0]?.id || '');
    }
    const failure = next.status === 'rejected' ? next.reason : projectData.status === 'rejected' ? projectData.reason : null;
    setError(next.status === 'fulfilled' && next.value.sync?.state === 'unavailable'
      ? '' : failure instanceof Error ? failure.message : failure ? tr('连接失败') : '');
  }, []);

  useEffect(() => {
    void refreshProjects(); const timer = setInterval(refreshProjects, 4000);
    return () => { projectRefresh.current?.abort(); clearInterval(timer); };
  }, [refreshProjects]);

  useEffect(() => {
    if (!graphRevision) return;
    const controller = new AbortController();
    const route = view === 'global' ? '/graphs/global' : view === 'classic' ? `/graphs/classic?projectId=${encodeURIComponent(graphScope)}` : `/graphs/geographic${graphScope ? `?projectId=${encodeURIComponent(graphScope)}` : ''}`;
    if (view === 'classic' && !graphScope) { setGraphLoading(false); return; }
    if (loadedRevisions.current.get(route) === graphRevision) { setGraphLoading(false); return; }
    setGraphLoading(true);
    void get<GraphData | GeographicData>(route, controller.signal).then(data => {
      if (controller.signal.aborted) return;
      if (view === 'geographic') {
        setGeoCache(current => ({ projectId: activeProjectId, data: current?.projectId === activeProjectId && sameGeography(current.data, data as GeographicData) ? current.data : data as GeographicData }));
        for (const key of loadedRevisions.current.keys()) if (key.startsWith('/graphs/geographic')) loadedRevisions.current.delete(key);
      }
      else if (view === 'global') setGlobalGraph(current => current && sameGraph(current, data as GraphData) ? current : data as GraphData);
      else {
        setClassicGraph(current => ({ projectId: graphScope, data: current?.projectId === graphScope && sameGraph(current.data, data as GraphData) ? current.data : data as GraphData }));
        for (const key of loadedRevisions.current.keys()) if (key.startsWith('/graphs/classic?')) loadedRevisions.current.delete(key);
      }
      loadedRevisions.current.set(route, (scopedRevision && data.graphRevision) || data.revision);
      setError('');
    }).catch(e => {
      if (controller.signal.aborted) return;
      const scope = activeProjectId;
      if (scope && e instanceof ApiError && e.status === 404 && e.code === 'NOT_FOUND') {
        loadedRevisions.current.delete(`/graphs/classic?projectId=${encodeURIComponent(scope)}`);
        loadedRevisions.current.delete(`/graphs/geographic?projectId=${encodeURIComponent(scope)}`);
        setClassicGraph(current => current?.projectId === scope ? null : current);
        setGeoCache(current => current?.projectId === scope ? null : current);
        setSelectedId(null); setDetail(null);
        setProjectId(current => current === scope ? '' : current);
        setWorldProjectId(null); setView('global'); setError('');
        setViewNotice(tr('该项目已删除或不存在，已返回全局视图。'));
      } else {
        setError(e instanceof Error ? e.message : tr('读取图谱失败'));
      }
    }).finally(() => { if (!controller.signal.aborted) setGraphLoading(false); });
    return () => controller.abort();
  }, [view, activeProjectId, graphScope, graphRevision, scopedRevision]);

  useEffect(() => {
    setDetail(current => revision && current?.node.id === selectedId ? current : null);
    if (!selectedId || !revision) return;
    const controller = new AbortController();
    void get<NoteDetail>(`/nodes/${encodeURIComponent(selectedId)}`, controller.signal).then(next => {
      if (!controller.signal.aborted) setDetail(next);
    }).catch(e => {
      if (controller.signal.aborted) return;
      if (e instanceof ApiError && e.status === 404 && e.code === 'NOT_FOUND') { setSelectedId(null); return; }
      setError(e instanceof Error ? e.message : tr('读取知识详情失败'));
    });
    return () => controller.abort();
  }, [selectedId, revision]);

  useEffect(() => {
    if (!viewport.current) return;
    const observer = new ResizeObserver(entries => {
      const rect = entries[0].contentRect;
      if (!rect.width || !rect.height) return;
      setSize({ width: Math.max(100, rect.width), height: Math.max(100, rect.height) });
    });
    observer.observe(viewport.current); return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!search.trim()) { setHits([]); setSearchError(''); return; }
    const controller = new AbortController(); setSearchError('');
    const timer = setTimeout(() => { void get<{ hits: SearchHit[] }>(`/search?q=${encodeURIComponent(search)}&limit=12`, controller.signal).then(data => { if (!controller.signal.aborted) setHits(data.hits); }).catch(e => { if (!controller.signal.aborted) setSearchError(e.message); }); }, 220);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [search, revision]);

  useEffect(() => {
    const listener = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key === 'k' && !creatingProject && !settingsOpen) { e.preventDefault(); input.current?.focus(); } if (e.key === 'Escape' && !creatingProject && !settingsOpen) { setConnecting(false); setSearch(''); } };
    window.addEventListener('keydown', listener); return () => window.removeEventListener('keydown', listener);
  }, [creatingProject, settingsOpen]);

  const select = useCallback((id: string) => setSelectedId(id), []);
  const currentProject = projects.find(p => p.id === activeProjectId)
    ?? (detail?.node.kind === 'project' && detail.node.id === activeProjectId ? detail.node : undefined);
  const info = viewInfo[view];
  const { GraphView, GlobeView } = viewModules;
  const moduleFallback = <div className="canvas-fallback">{viewModuleError ? tr('三维引擎载入失败，请刷新页面重试。') : tr('正在载入三维引擎…')}</div>;
  let canvasContent: ReactNode;
  if (!revision && sync?.state === 'unavailable') canvasContent = <div className="canvas-fallback">{tr('当前没有可用的索引。')}</div>;
  else if (graphLoading && !(view === 'geographic' ? geo : graph)) canvasContent = <div className="canvas-fallback">{tr('正在读取知识图谱…')}</div>;
  else if (view === 'geographic' && geo) canvasContent = GlobeView ? null : moduleFallback;
  else if (graph) canvasContent = GraphView ? null : moduleFallback;
  else canvasContent = <div className="canvas-fallback"><FolderClosed /><h3>{tr('还没有项目')}</h3><p>{tr('点击项目旁的加号，开始创建项目。')}</p></div>;
  const nodeById = new Map([...(graph?.nodes ?? []), ...(detail?.relatedNodes ?? [])].map(n => [n.id, n]));
  const [depth,setDepth] = useState(0);
  const focusedGraph = useMemo(() => {
    const data=classicGraph?.data;
    if (!data || !depth || !selectedId || !data.nodes.some(n=>n.id===selectedId)) return data;
    const ids=new Set([selectedId]);
    for(let step=0;step<depth;step++){
      const prior=new Set(ids);
      for(const edge of data.edges){
        if(prior.has(edge.source)) ids.add(edge.target);
        if(prior.has(edge.target)) ids.add(edge.source);
      }
    }
    return {...data,nodes:data.nodes.filter(n=>ids.has(n.id)),edges:data.edges.filter(e=>ids.has(e.source)&&ids.has(e.target))};
  },[classicGraph,depth,selectedId]);
  const displayed = view==='classic'?focusedGraph:graph;
  const visibleNodes = view === 'geographic' ? geo?.markers.length ?? 0 : displayed?.nodes.length ?? 0;
  const visibleEdges = view === 'geographic' ? geo?.paths.length ?? 0 : displayed?.edges.length ?? 0;
  function openProject(id: string, selected = id, graphType?: ProjectGraphType) {
    const next = graphType ?? projects.find(project => project.id === id)?.graphType ?? 'classic';
    preloadView(next);
    if (view !== next || activeProjectId !== id) setGraphLoading(true);
    setProjectId(id); setWorldProjectId(next === 'geographic' ? id : null); setView(next); setSelectedId(selected); setViewNotice('');
  }
  function switchView(next: View) {
    preloadView(next);
    // A prefetched module can resolve before the request effect; do not mount it with stale data.
    if (next !== view || (next === 'geographic' && worldProjectId)) setGraphLoading(true);
    if (next === 'geographic') setWorldProjectId(null);
    if (next === 'classic' && !projectId) setProjectId(projects[0]?.id ?? '');
    setView(next); if(!workspaceKey)setSelectedId(null); setViewNotice('');
  }
  async function createProject(title: string, graphType: ProjectGraphType, requestId: string) {
    try {
      const { project } = await saveProject({ title, graphType, requestId }, status?.vaultKey);
      if (!project.projectStatus || project.projectStatus === 'active') {
        setProjects(current => [...current.filter(item => item.id !== project.id), project]);
      }
      openProject(project.id, project.id, project.graphType);
      setCreatingProject(false);
    } finally {
      void refreshProjects();
    }
  }
  async function reconcileIndex() {
    setRebuilding(true); setRebuildError('');
    try { await rebuildIndex(); }
    catch (e) { setRebuildError(e instanceof Error ? e.message : tr('重新索引失败')); }
    finally { await refreshProjects(); setRebuilding(false); }
  }

  const body = useMemo(()=>{
    if(!detail || !workspaceKey)return detail?.markdown;
    const lines=detail.markdown.trimStart().split(/\r?\n/);
    if(lines[0]?.match(/^#\s+(.+)$/)?.[1].trim()===detail.node.title) lines.shift();
    return lines.join('\n').trimStart();
  },[detail]);
  const properties = detail && <div className="detail-properties"><span>{tr('来源文件')}</span><code>{detail.node.filePath}</code><span>{tr('稳定身份')}</span><code>{detail.node.id}</code><span>{tr('内容版本')}</span><code>{detail.node.revision.slice(0, 12)}</code></div>;
  return <div data-mode={workspaceKey?desktop.mode:undefined} data-left={desktop.left} data-right={desktop.right} data-desktop={workspaceKey ? true : undefined} className={`app-shell${sidebar.resizing ? ' sidebar-resizing' : ''}`} style={{ ...desktop.style,'--reading-size':fontSize+'px', '--sidebar-preferred-width': `${sidebar.width}px` } as CSSProperties}>
    <aside id="workspace-sidebar" className="sidebar">
      <a className="brand" href={workspaceKey ? location.href : "/"} aria-label={tr('RelAtlas 首页')}><span className="brand-mark"><Network size={23} /></span><span>RelAtlas<span className="brand-version"> / {workspaceKey ? '0.2' : '0.1'}</span></span></a>
      <div className="workspace-card"><span className="workspace-symbol">P</span><div><strong>Personal Space</strong><span>{tr('你的个人知识空间')}</span></div><span className="status-dot" /></div>
      <div className="nav-label">{tr('探索空间 ')}<span>EXPLORE</span></div>
      <nav aria-label={tr('视图导航')}>{(Object.keys(viewInfo) as View[]).map(key => {
        const Icon = viewInfo[key].icon;
        return <button key={key} aria-label={viewInfo[key].title} className={`nav-item ${view === key ? 'active' : ''}`} onPointerEnter={() => preloadView(key)} onFocus={() => preloadView(key)} onClick={() => switchView(key)}><Icon size={17} />{viewInfo[key].title}</button>;
      })}</nav>
      <div className="nav-label projects-label"><span className="projects-label-title">{tr('项目')}</span><button className="icon-button project-add" aria-label={tr('新建项目')} title={tr('新建项目')} onClick={() => setCreatingProject(true)}><Plus size={16} /></button></div>
      <div className="project-list">{projects.map((project, i) => <button key={project.id} className={`project-item ${project.id === activeProjectId ? 'chosen' : ''}`} onClick={() => openProject(project.id, project.id)}><span className={`project-dot dot-${i % 3}`} /><span className="project-item-title"><MathTitle text={project.title} /></span></button>)}
      </div>
      {workspaceKey && view==='classic' && graph && <div className="note-list"><div className="nav-label">{tr('项目文档')}</div>{graph.nodes.filter(n=>n.kind!=='project').map(n=><button key={n.id} className={n.id===selectedId?'chosen':''} onClick={()=>select(n.id)}><FileText size={14}/><MathTitle text={n.title}/></button>)}</div>}
      <div className="sidebar-bottom"><div className="local-note"><span className="status-dot" /><span>{tr('本地 Vault')}</span><span className="local-label">FILE FIRST</span></div><p>{tr('知识属于你。')}<br />{tr('连接由你决定。')}</p><button className="agent-button" onClick={() => setConnecting(true)}><Code2 size={16} />{tr('接入 Agent')}<ArrowUpRight size={14} /></button><button className="agent-button settings-button" type="button" aria-label={tr('设置')} onClick={() => setSettingsOpen(true)}><Settings size={16} /><span>{tr('设置')}</span></button></div>
    </aside>
    {workspaceKey ? desktop.separator(0) : <div className="sidebar-resizer" role="separator" aria-label={tr('调整左侧边栏宽度')} aria-orientation="vertical" aria-controls="workspace-sidebar" aria-valuemin={sidebar.minimum} aria-valuemax={sidebar.maximum} aria-valuenow={sidebar.width} aria-valuetext={`${sidebar.width} ${tr('像素')}`} tabIndex={0} title={tr('拖动调整侧栏宽度，双击恢复默认')} {...sidebar.handleProps} />}

    <main className="main">
      <header className="topbar"><div className="breadcrumb">Personal Space<ChevronRight size={13} /><strong><MathTitle text={currentProject?.title || info.title} /></strong></div><div className="search-container"><Search size={15} /><input ref={input} aria-label={tr('搜索知识库')} value={search} onChange={e => setSearch(e.target.value)} placeholder={tr('搜索你的知识')} /><kbd>Ctrl K</kbd>{search && <button className="icon-button" aria-label={tr('清空搜索')} onClick={() => setSearch('')}><X size={13} /></button>}{search.trim() && <div className="search-results"><div className="search-caption">{tr('全文检索 · ')}{hits.length}{tr(' 条结果')}</div>{searchError ? <p>{searchError}</p> : hits.length ? hits.map(hit => <button key={hit.node.id} onClick={() => { openProject(hit.node.kind === 'project' ? hit.node.id : hit.node.projectIds[0] || projectId, hit.node.id, hit.node.graphType); setSearch(''); }}><FileText size={15} /><span><strong><MathTitle text={hit.node.title} /></strong><small>{hit.node.summary || hit.node.filePath}</small></span><span className="result-kind">{nodeLabel(hit.node.kind)}</span></button>) : <p>{tr('没有匹配的知识。试试“知识”或“地理”。')}</p>}</div>}</div><div className="service-status"><span className={`status-dot ${error ? 'offline' : ''}`} />{status ? tr('Core 已连接') : tr('连接中')}</div>{workspaceKey && desktop.buttons}</header>
      <section className="page-heading"><div><div className="eyebrow">{info.subtitle}</div><h1><MathTitle text={currentProject?.title || (view === 'classic' ? tr('项目知识') : info.title)} /><span>{currentProject ? ` / ${info.title}` : ''}</span></h1><p>{info.description}</p></div><div className="heading-meta"><span className="outline-tag">{view === 'global' ? 'PROJECT LEVEL' : view === 'geographic' ? 'GEOGRAPHIC' : 'KNOWLEDGE GRAPH'}</span><span className="heading-revision">{revision ? `REV ${revision.slice(0, 7).toUpperCase()}` : tr('等待索引')}</span></div></section>
      {error && <div className="error-banner" role="alert">{error}{tr('。请检查 Core 服务或 Vault 诊断。')}</div>}
      {syncLabel && <div className="error-banner" role="status"><span>{syncLabel}{sync?.error ? ` · ${sync.error.message}` : ''}</span> <button type="button" className="index-rebuild" disabled={rebuilding} onClick={() => void reconcileIndex()}>{rebuilding ? tr('正在重新索引…') : tr('重新索引')}</button>{rebuildError && rebuildError !== sync?.error?.message && <span role="alert"> {rebuildError}</span>}</div>}
      {capturedConflictCount > 0 && <div className="error-banner" role="status"><span>{capturedConflictCount}{tr(' 条项目文件冲突需要核对，外部编辑已保留在恢复文件中。')}</span> <button type="button" className="index-rebuild" onClick={() => {
        if (diagnosticsPanel.current) {
          diagnosticsPanel.current.open = true;
          diagnosticsPanel.current.scrollIntoView({ block: 'nearest' });
        }
      }}>{tr('查看冲突')}</button></div>}
      {viewNotice && <div className="error-banner" role="status">{viewNotice}</div>}
      <div className="workbench">
        <section className="graph-panel" aria-label={info.title}>
          <div className="panel-top"><div><CircleDot size={14} /><strong>{info.title}</strong><span className="live-label">LIVE</span></div><div className="canvas-tools">{workspaceKey && view==='classic' && <button className="depth" title={tr('围绕选中的节点切换关联层数')} disabled={!selectedId || !graph?.nodes.some(n=>n.id===selectedId)} onClick={()=>setDepth(d=>(d+1)%3)}>{(!depth || !selectedId || !graph?.nodes.some(n=>n.id===selectedId))?tr('全部'):depth===1?tr('一层'):tr('两层')}</button>}<button className={`icon-button ${rotating ? 'enabled' : ''}`} aria-label={rotating ? tr('暂停旋转') : tr('自动旋转')} onClick={() => setRotating(!rotating)}>{rotating ? <Pause size={14} /> : <Play size={14} />}</button><button className="icon-button" aria-label={tr('适应视图')} onClick={() => view === 'geographic' ? setGeoFitKey(k => k + 1) : setGraphFitKeys(keys => ({ ...keys, [view]: keys[view] + 1 }))}><Maximize2 size={15} /></button></div></div>
          <div className="canvas-wrap" ref={viewport}>
            <CanvasBoundary key={view}>{canvasContent}</CanvasBoundary>
            {GraphView && classicGraph && <div className="graph-slot" data-view="classic" style={{ display: view === 'classic' && classicGraph.projectId === projectId ? 'block' : 'none' }}><CanvasBoundary><GraphView desktop={!!workspaceKey} palette={theme.palette} appearance={appearance} data={focusedGraph!} selectedId={selectedId} onSelect={select} {...size} global={false} fitKey={graphFitKeys.classic} rotating={rotating} active={(!workspaceKey || desktop.mode!=='read') && view === 'classic' && classicGraph.projectId === projectId} /></CanvasBoundary></div>}
            {GraphView && globalGraph && <div className="graph-slot" data-view="global" style={{ display: view === 'global' ? 'block' : 'none' }}><CanvasBoundary><GraphView desktop={!!workspaceKey} palette={theme.palette} appearance={appearance} data={globalGraph} selectedId={selectedId} onSelect={select} {...size} global={true} fitKey={graphFitKeys.global} rotating={rotating} active={(!workspaceKey || desktop.mode!=='read') && view === 'global'} /></CanvasBoundary></div>}
            {globeData && GlobeView && <div className="globe-slot" style={{ display: view === 'geographic' && geo ? 'block' : 'none' }}><CanvasBoundary><GlobeView palette={theme.palette} data={globeData} selectedId={selectedId} onSelect={select} {...size} fitKey={geoFitKey} rotating={rotating} active={(!workspaceKey || desktop.mode!=='read') && view === 'geographic' && Boolean(geo)} /></CanvasBoundary></div>}
            <div className="canvas-corner top-left"><span className="crosshair">+</span><span>{view === 'geographic' ? 'WGS84 · CITY PRECISION' : view === 'global' ? 'ONE SPACE · CONNECTED PROJECTS' : 'LOCAL KNOWLEDGE NETWORK'}</span></div>
            <div className="canvas-legend">{view === 'geographic' ? <><span><i className="legend-dot geo-dot" />{tr('实体地点')}</span><span><i className="legend-line" />{tr('关系投影')}</span></> : <><span><i className="legend-dot note-dot" />{tr('笔记')}</span><span><i className="legend-dot concept-dot" />{tr('概念')}</span><span><i className="legend-dot project-dot-legend" />{tr('项目')}</span><span><i className="legend-dashed" />{tr('候选关系')}</span></>}</div>
          </div>
          <div className="canvas-footer"><span><Compass size={13} />{tr('拖动旋转 · 滚轮缩放 · 点击探索')}</span><span>{visibleNodes} {view === 'geographic' ? tr('落点') : tr('节点')}<i />{visibleEdges}{tr(' 连接')}</span></div>
        </section>

        {workspaceKey && desktop.separator(1)}
        <aside className="detail-panel" aria-label={tr('知识详情')}><div className="panel-top"><div><BookOpen size={14} /><strong>{workspaceKey?tr('文档阅读'):tr('知识详情')}</strong></div>{workspaceKey&&<div className="reader-tools"><button aria-label={tr('缩小字号')} onClick={()=>update({contentSize:Math.max(14,fontSize-1)})}>A−</button><button aria-label={tr('放大字号')} onClick={()=>update({contentSize:Math.min(25,fontSize+1)})}>A+</button></div>}{detail && <button className="icon-button" aria-label={tr('关闭详情')} onClick={() => setSelectedId(null)}><X size={14} /></button>}</div>{detail ? <div className="detail-scroll" key={detail.node.id}><div className="detail-type"><span>{nodeLabel(detail.node.kind)}</span>{detail.node.demo && <span className="demo-tag">{tr('示例')}</span>}</div><h2><MathTitle text={detail.node.title} /></h2>{(!workspaceKey || !detail.node.summary || !body?.startsWith(detail.node.summary)) && <p className="detail-summary">{detail.node.summary}</p>}{workspaceKey?<details className="file-details"><summary>{tr('文件信息')}</summary>{properties}</details>:properties}{detail.node.kind === 'project' && <button className="enter-project" onClick={() => openProject(detail.node.id, detail.node.id, detail.node.graphType)}>{detail.node.graphType === 'geographic' ? <Globe2 size={14} /> : <Network size={14} />}{tr('进入项目')}{detail.node.graphType === 'geographic' ? tr('世界') : tr('图谱')}<ArrowUpRight size={14} /></button>}{!workspaceKey && <div className="section-label">{tr('正文 ')}<span>MARKDOWN</span></div>}<div className="markdown"><ReactMarkdown skipHtml remarkPlugins={[remarkMath]} rehypePlugins={[[rehypeKatex, { trust: false, strict: false }]]} components={{ a: ({ children, href }) => <a href={href} target="_blank" rel="noreferrer noopener">{children}</a> }}>{body}</ReactMarkdown></div><div className="section-label">{tr('关系与依据 ')}<span>{detail.edges.length}</span></div><div className="relations">{detail.edges.filter(e => e.type !== 'member_of').map(edge => {
          const other = edge.source === detail.node.id ? edge.target : edge.source;
          const title = nodeById.get(other)?.title ?? projects.find(p => p.id === other)?.title ?? other;
          return <button key={edge.id} onClick={() => select(other)}><span className="relation-title">{edge.source === detail.node.id ? <ArrowUpRight size={13} /> : <ArrowDownLeft size={13} />}<MathTitle text={title} /><span className={`relation-state ${edge.status === 'suggested' ? 'suggested' : ''}`}>{edge.status === 'suggested' ? tr('待确认') : edge.status === 'derived' ? tr('聚合') : tr('已有')}</span></span><small>{edge.reason}</small></button>;
        })}</div></div> : <div className="detail-empty"><span className="empty-orbit"><CircleDot size={28} /></span><h3>{tr('每个连接，都有来处。')}</h3><p>{tr('选择一个节点，阅读它的内容、')}<br />{tr('来源，以及连接背后的理由。')}</p><div className="empty-tip"><span>01</span>{tr('在图中选择节点')}<br /><span>02</span>{tr('阅读来源与关系')}<br /><span>03</span>{tr('继续探索相关知识')}</div></div>}</aside>
        {workspaceKey && <>{desktop.separator(2)}<Assistant vaultKey={desktopKey!} node={detail?.node} open={n=>openProject(n.kind==='project'?n.id:n.projectIds[0]||projectId,n.id,n.graphType)}/></>}
      </div>
      <section className="summary-strip"><div><span className="metric-icon"><FileText size={17} /></span><span><small>{tr('知识对象')}</small><strong>{status?.nodeCount ?? '—'}</strong></span></div><div><span className="metric-icon"><Network size={17} /></span><span><small>{tr('知识连接')}</small><strong>{status?.edgeCount ?? '—'}</strong></span></div><div><span className="metric-icon"><FolderClosed size={17} /></span><span><small>{tr('项目空间')}</small><strong>{status?.projectCount ?? '—'}</strong></span></div><div className="index-status"><span className="metric-icon"><Sparkles size={17} /></span><span><small>{tr('索引状态')}</small><strong>{syncLabel || (status ? status.diagnostics.length ? `${status.diagnostics.length} ${tr('条诊断')}` : tr('已同步') : tr('等待服务'))}</strong></span></div></section>
      {status && status.diagnostics.length > 0 && <details className="diagnostics" ref={diagnosticsPanel}><summary>{tr('查看 ')}{status.diagnostics.length}{tr(' 条 Vault 诊断')}</summary>{status.diagnostics.map((d, i) => <p key={i}><code>{d.filePath}</code> · {d.message}</p>)}</details>}
      <footer className="app-footer"><span>RelAtlas / Personal Knowledge Space</span><span>{status?.demo ? tr('演示数据 · 人物、机构及合作关系均为虚构') : tr('本地知识 · 文件优先')}<span className="footer-separator">/</span>{workspaceKey ? 'v0.2.6 Desktop Preview' : 'v0.1 Foundation'}</span></footer>
    </main>
    {settingsOpen && <SettingsDialog language={language} display={display} appearance={appearance} onAppearance={setAppearance} onClose={() => setSettingsOpen(false)} />}
    <ProjectCreateDialog key={status?.vaultKey ?? ''} vaultKey={status?.vaultKey} open={creatingProject} onClose={() => setCreatingProject(false)} onCreate={createProject} />
    {connecting && <div className="modal-backdrop" onClick={() => setConnecting(false)}><section className="connect-modal" role="dialog" aria-modal="true" aria-labelledby="connect-title" onClick={e => e.stopPropagation()}><div className="modal-heading"><span className="eyebrow">HARNESS INDEPENDENT</span><button className="icon-button" aria-label={tr('关闭接入说明')} onClick={() => setConnecting(false)}><X size={18} /></button></div><h2 id="connect-title">{tr('把 Agent 连接到你的知识')}</h2><p>{tr('HTTP、MCP 与 CLI 访问同一个 Core。当前支持检索、读图、阅读与创建草稿。')}</p><h3>HTTP API</h3><pre>GET {apiOrigin}/api/v1/projects{'\n'}GET {apiOrigin}{tr('/api/v1/search?q=知识')}</pre><h3>MCP · stdio</h3><pre>{JSON.stringify({ mcpServers: { relatlas: { command: 'node', args: ['--import', 'tsx', 'packages/mcp/src/index.ts'], cwd: tr('你的工程绝对路径'), env: { RELATLAS_API_URL: apiOrigin } } } }, null, 2)}</pre><h3>{tr('CLI · 在工程根目录运行')}</h3><pre>{tr('npm run cli -- search 知识')}{'\n'}npm run cli -- global</pre><p className="modal-footnote">{workspaceKey ? tr('桌面端已启动 Core。MCP 和 CLI 仍需源码与 Node.js，请按上方地址配置并替换工程目录。') : tr('请先启动 Core，并将 MCP 配置中的 cwd 替换为实际工程目录。')}{tr('草稿写入 AI outputs/；原文覆盖、批量整理与原生模型运行器后续扩展。自定义端口后请同步调整连接地址。')}</p></section></div>}
  </div>;
}

// Older Core versions can still be polled without relayout on a body-only edit.
function sameGraph(a: GraphData, b: GraphData) {
  if (a.graphRevision && b.graphRevision) return a.graphRevision === b.graphRevision;
  const rendered = (data: GraphData) => [data.nodes.map(({ revision: _revision, ...node }) => node), data.edges];
  return JSON.stringify(rendered(a)) === JSON.stringify(rendered(b));
}
function sameGeography(a: GeographicData, b: GeographicData) {
  if (a.graphRevision && b.graphRevision) return a.graphRevision === b.graphRevision;
  return JSON.stringify([a.markers, a.paths]) === JSON.stringify([b.markers, b.paths]);
}
