// The web client and MCP project the same owner-scoped revisions.
const webSnapshots = new Map();
async function webSnapshot(env, owner, refresh) {
  const head = await env.DB.prepare('SELECT MAX(seq) AS seq FROM revisions WHERE owner=?').bind(owner).first();
  const sequence = Number(head?.seq || 0);
  const cached = webSnapshots.get(owner);
  if (!refresh && cached?.sequence === sequence && cached.db === env.DB) return cached.value;
  const value = (async () => {
    const notes = await catalog(env, owner);
    return {notes, ...await graphData(notes)};
  })();
  if (webSnapshots.size >= 3) webSnapshots.delete(webSnapshots.keys().next().value);
  webSnapshots.set(owner, {db: env.DB, sequence, value});
  try { return await value; }
  catch (error) {
    if (webSnapshots.get(owner)?.value === value) webSnapshots.delete(owner);
    throw error;
  }
}

async function webApi(req, env, owner, url) {
  const path = url.pathname.slice('/api/v1'.length);
  const post = req.method === 'POST';
  check(post || req.method === 'GET', '请求方法不受支持', 405);
  if (post) {
    const origin = req.headers.get('origin');
    check(!origin || origin === url.origin, '请求来源无效', 403);
    check(path === '/projects' || path === '/index/rebuild', '找不到接口', 404);
  }
  const vaultKey = await digest('sites-vault:' + owner);
  if (path === '/projects' && post) {
    check((req.headers.get('content-type') || '').includes('application/json'), '需要 JSON 请求', 415);
    const key = req.headers.get('x-relatlas-vault-key');
    check(!key || key === vaultKey, '当前 Vault 已变更', 409);
    const input = await payload(req);
    const args = {...input, requestId:input.requestId ?? crypto.randomUUID()};
    const result = await call(env, owner, 'create_project', args);
    const {views} = await webSnapshot(env, owner);
    const project = views.projects.find(p => p.id === result.id);
    return json({project, receipt:{...result, operationId:result.requestId, projectId:result.id}}, result.replayed ? 200 : 201);
  }
  const scope = url.searchParams.get('projectId') ?? '';
  const {notes, views, edges, revision} = await webSnapshot(env, owner, post);
  if (path === '/status' || (post && path === '/index/rebuild')) {
    return json({name:'RelAtlas Anywhere',version:'0.1',nodeCount:notes.size,edgeCount:edges.length,
      projectCount:views.global.nodes.length,revision,diagnostics:[],demo:false,vaultKey,
      sync:{state:'current'},graphRevisions:views.graphRevisions});
  }
  if (path === '/projects') return json({projects:views.projects.filter(p=>p.projectStatus==='active')});
  if (path === '/graphs/global') return json(views.global);
  if (path === '/graphs/classic' || path === '/graphs/geographic') {
    const graph = (path.endsWith('/classic') ? views.classic : views.geographic).get(scope);
    check(graph, '项目不存在', 404);
    return json(graph);
  }
  if (path.startsWith('/nodes/')) {
    const id = decodeURIComponent(path.slice(7)), note = notes.get(id);
    check(note, '节点不存在', 404);
    const adjacent = edges.filter(e=>e.source===id || e.target===id);
    const related = new Set(adjacent.map(e=>e.source===id ? e.target : e.source));
    return json({node:nodeOf(note), markdown:note.text, edges:adjacent,
      relatedNodes:[...related].filter(key=>notes.has(key)).map(key=>nodeOf(notes.get(key))),
      relations:note.meta.relations || []});
  }
  if (path === '/search') {
    const hits = searchNotes(notes, {query:url.searchParams.get('q') || '',limit:Number(url.searchParams.get('limit') || 25)});
    return json({hits:hits.map(hit=>({node:nodeOf(notes.get(hit.id)),excerpt:hit.excerpt,score:hit.score}))});
  }
  throw new Fault(404, '找不到接口');
}
