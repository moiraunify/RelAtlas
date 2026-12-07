import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { ArrowDownLeft, ArrowUpRight, BookOpen, Box, ChevronRight, CircleDot, Code2, Compass, FileText, FolderClosed, Globe2, Maximize2, Network, Pause, Play, Plus, Search, Settings, Sparkles, X } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import 'katex/dist/katex.min.css';
import { PhoneDirectory, phoneLayout } from './PhoneDirectory';
import { MathTitle } from './MathTitle';
import { kindLabels, type GeographicData, type GraphData, type KnowledgeEdge, type KnowledgeNode, type Project, type ProjectGraphType, type SearchHit } from '@relatlas/contracts';
import { ApiError, createProject as saveProject, get, rebuildIndex, type Status } from './api';
import { loadLand } from './land/load';
import { CanvasBoundary } from './CanvasBoundary';
import { ProjectCreateDialog } from './ProjectCreateDialog';
import { useSidebarResize } from './useSidebarResize';
import { useTheme } from './useTheme';
import { SettingsDialog } from './SettingsDialog';
import { useGraphAppearance } from './graph/appearance';

import { CloudNoteEditor, type CloudDetail } from './CloudNoteEditor';
const cloud = import.meta.env.MODE === 'sites';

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
type NoteDetail = CloudDetail & { edges: KnowledgeEdge[]; relatedNodes: KnowledgeNode[] };
const viewInfo = {
  classic: { title: '图谱', subtitle: 'PROJECT KNOWLEDGE', icon: Network, description: '在一个项目中，循着连接探索知识。' },
  global: { title: '全局', subtitle: 'PROJECT CONSTELLATION', icon: Box, description: '项目之间的联系，汇成一张全局地图。' },
  geographic: { title: '世界', subtitle: 'GEOGRAPHIC RELATIONS', icon: Globe2, description: '让人物、组织与地点的关系落在地球上。' },
};

export function App() {
  const sidebar = useSidebarResize();
  const [phone,setPhone]=useState(()=>matchMedia(phoneLayout).matches);
  const [phoneSearch,setPhoneSearch]=useState(false);
  useEffect(()=>{
    const query=matchMedia(phoneLayout);
    const update=()=>setPhone(query.matches);
    query.addEventListener('change',update);return ()=>query.removeEventListener('change',update);
  },[]);
  useEffect(()=>{if(phone && phoneSearch)input.current?.focus();},[phone,phoneSearch]);
  const [editor,setEditor] = useState<{detail:NoteDetail|null} | null>(null);
  const { theme, setTheme } = useTheme();
  const { appearance, setAppearance } = useGraphAppearance();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [view, setView] = useState<View>('classic');
  const [projects, setProjects] = useState<Project[]>([]);
  const projectRefresh = useRef<AbortController | null>(null);
  const [creatingProject, setCreatingProject] = useState(false);
  const [projectId, setProjectId] = useState('');
  const [status, setStatus] = useState<Status | null>(null);
  // Keep one classic scene (the most recent project) and one global scene.
  const [classicGraph, setClassicGraph] = useState<{ projectId: string; data: GraphData } | null>(null);
  const [globalGraph, setGlobalGraph] = useState<GraphData | null>(null);
  const loadedRevisions = useRef(new Map<string, string>());
  const [geoCache, setGeoCache] = useState<{ projectId: string | null; data: GeographicData } | null>(null);
  // The main World navigation is Vault-wide; project entries always use a scope.
  const [worldProjectId, setWorldProjectId] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>('welcome');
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
  const [graphFitKeys, setGraphFitKeys] = useState({ classic: 0, global: 0 });
  const [geoFitKey, setGeoFitKey] = useState(0);
  const [rotating, setRotating] = useState(false);
  const [size, setSize] = useState({ width: 700, height: 580 });
  const viewport = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const diagnosticsPanel = useRef<HTMLDetailsElement>(null);
  const revision = status?.revision;
  const sync = status?.sync;
  const syncLabel = sync?.state === 'stale' ? '索引滞后' : sync?.state === 'unavailable' ? '索引不可用' : '';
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
      // The active list excludes archives. Keep a selected project until its scoped API confirms that it is gone.
      setProjectId(current => current || available.find(project => project.id === 'relatlas')?.id || available[0]?.id || '');
    }
    const failure = next.status === 'rejected' ? next.reason : projectData.status === 'rejected' ? projectData.reason : null;
    setError(next.status === 'fulfilled' && next.value.sync?.state === 'unavailable'
      ? '' : failure instanceof Error ? failure.message : failure ? '连接失败' : '');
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
        setViewNotice('该项目已删除或不存在，已返回全局视图。');
      } else {
        setError(e instanceof Error ? e.message : '读取图谱失败');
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
      setError(e instanceof Error ? e.message : '读取知识详情失败');
    });
    return () => controller.abort();
  }, [selectedId, revision]);

  useEffect(() => {
    if (!viewport.current) return;
    const observer = new ResizeObserver(entries => {
      const rect = entries[0].contentRect;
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
    const listener = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key === 'k' && !creatingProject && !settingsOpen) { e.preventDefault(); if(matchMedia(phoneLayout).matches)setPhoneSearch(true); input.current?.focus(); } if (e.key === 'Escape' && !creatingProject && !settingsOpen) { setConnecting(false); setPhoneSearch(false); setSearch(''); } };
    window.addEventListener('keydown', listener); return () => window.removeEventListener('keydown', listener);
  }, [creatingProject, settingsOpen]);

  const select = useCallback((id: string) => setSelectedId(id), []);
  const currentProject = projects.find(p => p.id === activeProjectId)
    ?? (detail?.node.kind === 'project' && detail.node.id === activeProjectId ? detail.node : undefined);
  const info = viewInfo[view];
  const { GraphView, GlobeView } = viewModules;
  const moduleFallback = <div className="canvas-fallback">{viewModuleError ? '三维引擎载入失败，请刷新页面重试。' : '正在载入三维引擎…'}</div>;
  let canvasContent: ReactNode;
  if (!revision && sync?.state === 'unavailable') canvasContent = <div className="canvas-fallback">当前没有可用的索引。</div>;
  else if (graphLoading && !(view === 'geographic' ? geo : graph)) canvasContent = <div className="canvas-fallback">正在读取知识图谱…</div>;
  else if (view === 'geographic' && geo) canvasContent = GlobeView ? null : moduleFallback;
  else if (graph) canvasContent = GraphView ? null : moduleFallback;
  else canvasContent = <div className="canvas-fallback"><FolderClosed /><h3>还没有项目</h3><p>点击项目旁的加号，开始创建项目。</p></div>;
  const nodeById = new Map([...(graph?.nodes ?? []), ...(detail?.relatedNodes ?? [])].map(n => [n.id, n]));
  const visibleNodes = view === 'geographic' ? geo?.markers.length ?? 0 : graph?.nodes.length ?? 0;
  const visibleEdges = view === 'geographic' ? geo?.paths.length ?? 0 : graph?.edges.length ?? 0;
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
    setView(next); setSelectedId(null); setViewNotice('');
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
    catch (e) { setRebuildError(e instanceof Error ? e.message : '重新索引失败'); }
    finally { await refreshProjects(); setRebuilding(false); }
  }

  return <div className={`app-shell${sidebar.resizing ? ' sidebar-resizing' : ''}`} style={{ '--sidebar-preferred-width': `${sidebar.width}px` } as CSSProperties}>
    <aside id="workspace-sidebar" className="sidebar">
      <a className="brand" href="/" aria-label="RelAtlas 首页"><span className="brand-mark"><Network size={23} /></span><span>RelAtlas<span className="brand-version"> / 0.1</span></span></a>
      <div className="workspace-card"><span className="workspace-symbol">P</span><div><strong>Personal Space</strong><span>你的个人知识空间</span></div><span className="status-dot" /></div>
      <div className="nav-label">探索空间 <span>EXPLORE</span></div>
      <nav aria-label="视图导航">{(Object.keys(viewInfo) as View[]).map(key => {
        const Icon = viewInfo[key].icon;
        return <button key={key} aria-label={viewInfo[key].title} className={`nav-item ${view === key ? 'active' : ''}`} onPointerEnter={() => preloadView(key)} onFocus={() => preloadView(key)} onClick={() => switchView(key)}><Icon size={17} />{viewInfo[key].title}</button>;
      })}</nav>
      <div className="nav-label projects-label"><span className="projects-label-title">项目</span><button className="icon-button project-add" aria-label="新建项目" title="新建项目" onClick={() => setCreatingProject(true)}><Plus size={16} /></button></div>
      <div className="project-list">{projects.map((project, i) => <button key={project.id} className={`project-item ${project.id === activeProjectId ? 'chosen' : ''}`} onClick={() => openProject(project.id, project.id)}><span className={`project-dot dot-${i % 3}`} /><span className="project-item-title"><MathTitle text={project.title} /></span></button>)}
      </div>
      <div className="sidebar-bottom"><div className="local-note"><span className="status-dot" /><span>{cloud?'云端 Vault':'本地 Vault'}</span><span className="local-label">FILE FIRST</span></div><p>知识属于你。<br />连接由你决定。</p><button className="agent-button" onClick={() => setConnecting(true)}><Code2 size={16} />接入 Agent<ArrowUpRight size={14} /></button><button className="agent-button settings-button" type="button" aria-label="设置" onClick={() => setSettingsOpen(true)}><Settings size={16} /><span>设置</span></button></div>
    </aside>
    <div className="sidebar-resizer" role="separator" aria-label="调整左侧边栏宽度" aria-orientation="vertical" aria-controls="workspace-sidebar" aria-valuemin={sidebar.minimum} aria-valuemax={sidebar.maximum} aria-valuenow={sidebar.width} aria-valuetext={`${sidebar.width} 像素`} tabIndex={0} title="拖动调整侧栏宽度，双击恢复默认" {...sidebar.handleProps} />

    <main className="main">
      <header className="topbar"><details className="phone-menu"><summary aria-label="打开工作区菜单">☰</summary><div>
        <button onClick={e=>{e.currentTarget.closest('details')!.open=false;setSettingsOpen(true);}}>设置</button>
        <button onClick={e=>{e.currentTarget.closest('details')!.open=false;setConnecting(true);}}>接入 Agent</button>
      </div></details><strong className="phone-brand">RelAtlas</strong><div className="breadcrumb">Personal Space<ChevronRight size={13} /><strong><MathTitle text={currentProject?.title || info.title} /></strong></div><button className="phone-tool" onClick={()=>setSettingsOpen(true)}>设置</button>
      <button className="phone-tool" aria-expanded={phoneSearch} onClick={()=>setPhoneSearch(!phoneSearch)}>⌕ 搜索笔记</button>
      <div className={'search-container'+(phoneSearch?' phone-search-open':'')}><Search size={15} /><input ref={input} aria-label="搜索知识库" value={search} onChange={e => setSearch(e.target.value)} placeholder="搜索你的知识" /><kbd>Ctrl K</kbd>{search && <button className="icon-button" aria-label="清空搜索" onClick={() => setSearch('')}><X size={13} /></button>}{search.trim() && <div className="search-results"><div className="search-caption">全文检索 · {hits.length} 条结果</div>{searchError ? <p>{searchError}</p> : hits.length ? hits.map(hit => <button key={hit.node.id} onClick={() => { openProject(hit.node.kind === 'project' ? hit.node.id : hit.node.projectIds[0] || projectId, hit.node.id, hit.node.graphType); setPhoneSearch(false); setSearch(''); }}><FileText size={15} /><span><strong><MathTitle text={hit.node.title} /></strong><small>{hit.node.summary || hit.node.filePath}</small></span><span className="result-kind">{kindLabels[hit.node.kind]}</span></button>) : <p>没有匹配的知识。试试“知识”或“地理”。</p>}</div>}</div>{cloud && <button type="button" className="cloud-action" onClick={()=>setEditor({detail:null})} disabled={!projects.length}>新建笔记</button>}<div className="service-status"><span className={`status-dot ${error ? 'offline' : ''}`} />{status ? 'Core 已连接' : '连接中'}</div></header>
      <div className="mobile-project-picker">
        <label>当前项目<select aria-label="当前项目" value={projectId} onChange={e=>openProject(e.target.value)}>
          {!projectId && <option value="">选择项目</option>}{projects.map(p=><option key={p.id} value={p.id}>{p.title}</option>)}
        </select></label>
        <button className="cloud-action" onClick={()=>setCreatingProject(true)}>＋ 新项目</button>
      </div>
      <nav className="phone-views" aria-label="图谱视图">{(Object.keys(viewInfo) as View[]).map(key=>
        <button key={key} aria-pressed={view===key} onClick={()=>switchView(key)}>{({classic:'项目图',global:'全局图',geographic:'世界图'})[key]}</button>
      )}</nav>
      <section className="page-heading"><div><div className="eyebrow">{info.subtitle}</div><h1><MathTitle text={currentProject?.title || (view === 'classic' ? '项目知识' : info.title)} /><span>{currentProject ? ` / ${info.title}` : ''}</span></h1><p>{info.description}</p></div><div className="heading-meta"><span className="outline-tag">{view === 'global' ? 'PROJECT LEVEL' : view === 'geographic' ? 'GEOGRAPHIC' : 'KNOWLEDGE GRAPH'}</span><span className="heading-revision">{revision ? `REV ${revision.slice(0, 7).toUpperCase()}` : '等待索引'}</span></div></section>
      {error && <div className="error-banner" role="alert">{error}。请检查 Core 服务或 Vault 诊断。</div>}
      {syncLabel && <div className="error-banner" role="status"><span>{syncLabel}{sync?.error ? ` · ${sync.error.message}` : ''}</span> <button type="button" className="index-rebuild" disabled={rebuilding} onClick={() => void reconcileIndex()}>{rebuilding ? '正在重新索引…' : '重新索引'}</button>{rebuildError && rebuildError !== sync?.error?.message && <span role="alert"> {rebuildError}</span>}</div>}
      {capturedConflictCount > 0 && <div className="error-banner" role="status"><span>{capturedConflictCount} 条项目文件冲突需要核对，外部编辑已保留在恢复文件中。</span> <button type="button" className="index-rebuild" onClick={() => {
        if (diagnosticsPanel.current) {
          diagnosticsPanel.current.open = true;
          diagnosticsPanel.current.scrollIntoView({ block: 'nearest' });
        }
      }}>查看冲突</button></div>}
      {viewNotice && <div className="error-banner" role="status">{viewNotice}</div>}
      <div className="workbench">
        <section className="graph-panel" aria-label={info.title}>
          <div className="panel-top"><div><CircleDot size={14} /><strong>{info.title}</strong><span className="live-label">LIVE</span></div><div className="canvas-tools"><button className={`icon-button ${rotating ? 'enabled' : ''}`} aria-label={rotating ? '暂停旋转' : '自动旋转'} onClick={() => setRotating(!rotating)}>{rotating ? <Pause size={14} /> : <Play size={14} />}</button><button className="icon-button" aria-label="适应视图" onClick={() => view === 'geographic' ? setGeoFitKey(k => k + 1) : setGraphFitKeys(keys => ({ ...keys, [view]: keys[view] + 1 }))}><Maximize2 size={15} /></button></div></div>
          <div className="canvas-wrap" ref={viewport}>
            <CanvasBoundary key={view}>{canvasContent}</CanvasBoundary>
            {GraphView && classicGraph && <div className="graph-slot" data-view="classic" style={{ display: view === 'classic' && classicGraph.projectId === projectId ? 'block' : 'none' }}><CanvasBoundary><GraphView palette={theme.palette} appearance={appearance} data={classicGraph.data} selectedId={selectedId} onSelect={select} {...size} global={false} fitKey={graphFitKeys.classic} rotating={rotating} active={view === 'classic' && classicGraph.projectId === projectId} /></CanvasBoundary></div>}
            {GraphView && globalGraph && <div className="graph-slot" data-view="global" style={{ display: view === 'global' ? 'block' : 'none' }}><CanvasBoundary><GraphView palette={theme.palette} appearance={appearance} data={globalGraph} selectedId={selectedId} onSelect={select} {...size} global={true} fitKey={graphFitKeys.global} rotating={rotating} active={view === 'global'} /></CanvasBoundary></div>}
            {globeData && GlobeView && <div className="globe-slot" style={{ display: view === 'geographic' && geo ? 'block' : 'none' }}><CanvasBoundary><GlobeView palette={theme.palette} data={globeData} selectedId={selectedId} onSelect={select} {...size} fitKey={geoFitKey} rotating={rotating} active={view === 'geographic' && Boolean(geo)} /></CanvasBoundary></div>}
            <div className="canvas-corner top-left"><span className="crosshair">+</span><span>{view === 'geographic' ? 'WGS84 · CITY PRECISION' : view === 'global' ? 'ONE SPACE · CONNECTED PROJECTS' : 'LOCAL KNOWLEDGE NETWORK'}</span></div>
            <div className="canvas-legend">{view === 'geographic' ? <><span><i className="legend-dot geo-dot" />实体地点</span><span><i className="legend-line" />关系投影</span></> : <><span><i className="legend-dot note-dot" />笔记</span><span><i className="legend-dot concept-dot" />概念</span><span><i className="legend-dot project-dot-legend" />项目</span><span><i className="legend-dashed" />候选关系</span></>}</div>
          </div>
          <div className="canvas-footer"><span><Compass size={13} />拖动旋转 · 滚轮缩放 · 点击探索</span><span>{visibleNodes} {view === 'geographic' ? '落点' : '节点'}<i />{visibleEdges} 连接</span></div>
        </section>

        {phone && <PhoneDirectory graph={view==='global'?globalGraph:classicGraph?.projectId===projectId?classicGraph.data:null}
          projectId={view==='global'?'':projectId} revision={revision} selected={selectedId} onSelect={select}/>}
        <aside className="detail-panel" aria-label="知识详情"><div className="panel-top"><div><BookOpen size={14} /><strong>知识详情</strong></div>{detail && <button className="icon-button" aria-label="关闭详情" onClick={() => setSelectedId(null)}><X size={14} /></button>}</div>{detail ? <div className="detail-scroll">{cloud && <div className="cloud-note-actions"><button type="button" className="cloud-action" onClick={()=>setEditor({detail})}>编辑节点</button><a href={'/api/markdown?id='+encodeURIComponent(detail.node.id)}>下载 Markdown</a></div>}<div className="detail-type"><span>{kindLabels[detail.node.kind]}</span>{detail.node.demo && <span className="demo-tag">示例</span>}</div><h2><MathTitle text={detail.node.title} /></h2><p className="detail-summary">{detail.node.summary}</p><div className="detail-properties"><span>来源文件</span><code>{detail.node.filePath}</code><span>稳定身份</span><code>{detail.node.id}</code><span>内容版本</span><code>{detail.node.revision.slice(0, 12)}</code></div>{detail.node.kind === 'project' && <button className="enter-project" onClick={() => openProject(detail.node.id, detail.node.id, detail.node.graphType)}>{detail.node.graphType === 'geographic' ? <Globe2 size={14} /> : <Network size={14} />}进入项目{detail.node.graphType === 'geographic' ? '世界' : '图谱'}<ArrowUpRight size={14} /></button>}<div className="section-label">正文 <span>MARKDOWN</span></div><div className="markdown"><ReactMarkdown skipHtml remarkPlugins={[remarkMath]} rehypePlugins={[[rehypeKatex, { trust: false, strict: false }]]} components={{ a: ({ children, href }) => <a href={href} target="_blank" rel="noreferrer noopener">{children}</a> }}>{detail.markdown}</ReactMarkdown></div><div className="section-label">关系与依据 <span>{detail.edges.length}</span></div><div className="relations">{detail.edges.filter(e => e.type !== 'member_of').map(edge => {
          const other = edge.source === detail.node.id ? edge.target : edge.source;
          const title = nodeById.get(other)?.title ?? projects.find(p => p.id === other)?.title ?? other;
          return <button key={edge.id} onClick={() => select(other)}><span className="relation-title">{edge.source === detail.node.id ? <ArrowUpRight size={13} /> : <ArrowDownLeft size={13} />}<MathTitle text={title} /><span className={`relation-state ${edge.status === 'suggested' ? 'suggested' : ''}`}>{edge.status === 'suggested' ? '待确认' : edge.status === 'derived' ? '聚合' : '已有'}</span></span><small>{edge.reason}</small></button>;
        })}</div></div> : <div className="detail-empty"><span className="empty-orbit"><CircleDot size={28} /></span><h3>每个连接，都有来处。</h3><p>选择一个节点，阅读它的内容、<br />来源，以及连接背后的理由。</p><div className="empty-tip"><span>01</span>在图中选择节点<br /><span>02</span>阅读来源与关系<br /><span>03</span>继续探索相关知识</div></div>}</aside>
      </div>
      <section className="summary-strip"><div><span className="metric-icon"><FileText size={17} /></span><span><small>知识对象</small><strong>{status?.nodeCount ?? '—'}</strong></span></div><div><span className="metric-icon"><Network size={17} /></span><span><small>知识连接</small><strong>{status?.edgeCount ?? '—'}</strong></span></div><div><span className="metric-icon"><FolderClosed size={17} /></span><span><small>项目空间</small><strong>{status?.projectCount ?? '—'}</strong></span></div><div className="index-status"><span className="metric-icon"><Sparkles size={17} /></span><span><small>索引状态</small><strong>{syncLabel || (status ? status.diagnostics.length ? `${status.diagnostics.length} 条诊断` : '已同步' : '等待服务')}</strong></span></div></section>
      {status && status.diagnostics.length > 0 && <details className="diagnostics" ref={diagnosticsPanel}><summary>查看 {status.diagnostics.length} 条 Vault 诊断</summary>{status.diagnostics.map((d, i) => <p key={i}><code>{d.filePath}</code> · {d.message}</p>)}</details>}
      <footer className="app-footer"><span>RelAtlas / Personal Knowledge Space</span><span>{status?.demo ? '演示数据 · 人物、机构及合作关系均为虚构' : cloud ? '云端知识 · 文件优先' : '本地知识 · 文件优先'}<span className="footer-separator">/</span>v0.1 Foundation</span></footer>
    </main>
    {settingsOpen && <SettingsDialog theme={theme} onTheme={setTheme} appearance={appearance} onAppearance={setAppearance} onClose={() => setSettingsOpen(false)} />}
    <ProjectCreateDialog key={status?.vaultKey ?? ''} vaultKey={status?.vaultKey} open={creatingProject} onClose={() => setCreatingProject(false)} onCreate={createProject} />
    {cloud && editor && <CloudNoteEditor detail={editor.detail} projects={projects} initialProject={activeProjectId || projectId}
      onClose={()=>setEditor(null)} onSaved={(id,scope)=>{setEditor(null); if(scope)openProject(scope,id);else setSelectedId(id);void refreshProjects();}} />}
    {cloud && connecting && <div className="modal-backdrop" onClick={()=>setConnecting(false)}><section className="connect-modal" role="dialog" aria-modal="true" aria-labelledby="cloud-agent" onClick={e=>e.stopPropagation()}>
      <div className="modal-heading"><h2 id="cloud-agent">接入 Agent</h2><button className="icon-button" onClick={()=>setConnecting(false)}>关闭</button></div><p>在 ChatGPT 对话中选择 RelAtlas Anywhere，即可读取和更新这里的知识图谱。</p><h3>MCP · HTTP</h3><pre>{location.origin}/mcp</pre></section></div>}
    {!cloud && connecting && <div className="modal-backdrop" onClick={() => setConnecting(false)}><section className="connect-modal" role="dialog" aria-modal="true" aria-labelledby="connect-title" onClick={e => e.stopPropagation()}><div className="modal-heading"><span className="eyebrow">HARNESS INDEPENDENT</span><button className="icon-button" aria-label="关闭接入说明" onClick={() => setConnecting(false)}><X size={18} /></button></div><h2 id="connect-title">把 Agent 连接到你的知识</h2><p>HTTP、MCP 与 CLI 访问同一个 Core。当前支持检索、读图、阅读与创建草稿。</p><h3>HTTP API</h3><pre>GET http://127.0.0.1:4310/api/v1/projects{'\n'}GET http://127.0.0.1:4310/api/v1/search?q=知识</pre><h3>MCP · stdio</h3><pre>{JSON.stringify({ mcpServers: { relatlas: { command: 'node', args: ['--import', 'tsx', 'packages/mcp/src/index.ts'], cwd: '你的工程绝对路径', env: { RELATLAS_API_URL: 'http://127.0.0.1:4310' } } } }, null, 2)}</pre><h3>CLI · 在工程根目录运行</h3><pre>npm run cli -- search 知识{'\n'}npm run cli -- global</pre><p className="modal-footnote">请先启动 Core，并将 MCP 配置中的 cwd 替换为实际工程目录。草稿写入 AI outputs/；原文覆盖、批量整理与原生模型运行器后续扩展。自定义端口后请同步调整连接地址。</p></section></div>}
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
