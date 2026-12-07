// Adapted from moiraunify/RelAtlas d36e629: use Web Crypto for view revisions.
async function classicView(nodes: KnowledgeNode[], edges: KnowledgeEdge[], revision: string) {
  // Content revisions still travel in graph responses but aren't part of the display version.
  const graphRevision = await digest(JSON.stringify([nodes.map(({ revision: _content, ...node }) => node), edges]));
  return { nodes, edges, revision, graphRevision };
}

async function projectViews(notes: Map<string, ParsedNote>, edges: KnowledgeEdge[], revision: string) {
  const classic = new Map<string, ReturnType<typeof classicView>>();
  const geographic = new Map<string, GeographicData & { graphRevision: string }>();
  const projects = [...notes.values()].filter(({ node }) => node.kind === 'project').map(({ node }) => ({ ...node, nodeCount: 0 }));
  const byId = new Map(projects.map(project => [project.id, project]));
  const byProject = new Map(projects.filter(p => p.projectStatus !== 'deleted').map(p => [p.id, {
    nodes: [] as KnowledgeNode[], edges: [] as KnowledgeEdge[], markers: [] as GeoMarker[], paths: [] as GeoPath[],
  }]));
  const memberships = new Map<string, Set<string>>();
  const active = projects.filter(p => p.projectStatus === 'active');
  const activeIds = new Set(active.map(p => p.id));
  const shared = new Map<string, string[]>();
  for (const { node } of notes.values()) {
    if (node.projectStatus === 'deleted') continue;
    const ids = new Set(node.projectIds);
    for (const id of ids) {
      const project = byId.get(id);
      if (project) project.nodeCount++;
    }
    if (node.kind !== 'project') {
      const sharedIds = [...ids].filter(id => activeIds.has(id)).sort();
      for (let i = 0; i < sharedIds.length; i++) for (let j = i + 1; j < sharedIds.length; j++) {
        const key = `${sharedIds[i]}:${sharedIds[j]}`;
        const existing = shared.get(key);
        if (existing) existing.push(node.id);
        else shared.set(key, [node.id]);
      }
    } else ids.add(node.id);
    memberships.set(node.id, ids);
    for (const id of ids) byProject.get(id)?.nodes.push(node);
  }

  const globalEdges: KnowledgeEdge[] = [];
  const world = { markers: [] as GeoMarker[], paths: [] as GeoPath[] };
  const markersByEntity = new Map<string, GeoMarker[]>();
  for (const edge of edges) {
    if (activeIds.has(edge.source) && activeIds.has(edge.target)) {
      globalEdges.push(edge);
      shared.delete([edge.source, edge.target].sort().join(':'));
    }
    for (const id of memberships.get(edge.source) ?? []) {
      if (memberships.get(edge.target)?.has(id)) byProject.get(id)?.edges.push(edge);
    }
    if (edge.type !== 'located_in' || edge.status === 'suggested') continue;
    const entity = notes.get(edge.source)!.node, place = notes.get(edge.target)!.node;
    if (!place.location) continue;
    const marker = { id: edge.id, entityId: entity.id, placeId: place.id, title: entity.title,
      placeTitle: place.title, ...place.location, reason: edge.reason, edgeId: edge.id };
    world.markers.push(marker);
    const existing = markersByEntity.get(entity.id);
    if (existing) existing.push(marker);
    else markersByEntity.set(entity.id, [marker]);
    for (const id of new Set(entity.projectIds)) byProject.get(id)?.markers.push(marker);
  }
  for (const edge of edges) {
    if (edge.type !== 'collaborates_with' || edge.status === 'suggested') continue;
    const source = markersByEntity.get(edge.source), target = markersByEntity.get(edge.target);
    // Multiple location roles remain ambiguous in every view that includes that entity.
    if (source?.length !== 1 || target?.length !== 1) continue;
    const route = { id: edge.id, source: source[0], target: target[0], edge };
    world.paths.push(route);
    const targets = notes.get(edge.target)!.node.projectIds;
    for (const id of new Set(notes.get(edge.source)!.node.projectIds)) if (targets.includes(id)) byProject.get(id)?.paths.push(route);
  }
  for (const [pair, evidenceIds] of shared) {
    const [source, target] = pair.split(':');
    globalEdges.push({ id: (await digest(pair)).slice(0, 20), source, target, type: 'shared_knowledge', status: 'derived',
      reason: `共享 ${evidenceIds.length} 个知识对象`, evidenceIds });
  }
  const geo = async ({ markers, paths }: typeof world) => ({ markers, paths, revision, graphRevision: await digest(JSON.stringify([markers, paths])) });
  geographic.set('', await geo(world));
  for (const [id, group] of byProject) {
    classic.set(id, await classicView(group.nodes, group.edges, revision));
    geographic.set(id, await geo(group));
  }
  const global = await classicView(active, globalEdges, revision);
  const graphRevisions: GraphRevisions = {
    global: global.graphRevision,
    classic: Object.fromEntries([...classic].map(([id, graph]) => [id, graph.graphRevision])),
    geographic: Object.fromEntries([...geographic].map(([id, graph]) => [id, graph.graphRevision])),
  };
  return { projects, classic, geographic, global, graphRevisions };
}
