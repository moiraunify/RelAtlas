import { tr } from './language';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import ForceGraph3D, { type ForceGraphMethods } from 'react-force-graph-3d';
import { AdditiveBlending, CanvasTexture, Group, Mesh, MeshBasicMaterial, SphereGeometry, Sprite, SpriteMaterial } from 'three';
import type { GraphData, KnowledgeNode, KnowledgeEdge } from '@relatlas/contracts';
import { finishInitialLayout } from './graph/prepare';
import { releaseDetachedRenderer } from './graphics/resources';
import { resolveNodeColor, type ScenePalette } from './themes';
import { expandNodeHitArea, pointerRay } from './graphics/picking';
import { useReleaseSelection } from './graphics/useReleaseSelection';
import { CSS2DObject, CSS2DRenderer } from 'three/addons/renderers/CSS2DRenderer.js';
import { hasTitleMath, titleHtml } from './MathTitle';
import { labelSpriteHeight, labelWorldFontSize, projectedLabelFontSize } from './graph/label-scale';
import type { GraphAppearance } from './graph/appearance';

const nativeClickHandledOnRelease = () => {};

type RenderNode = KnowledgeNode & { x?: number; y?: number; z?: number };
type RenderLink = Omit<KnowledgeEdge, 'source' | 'target'> & { source: string | RenderNode; target: string | RenderNode };
const nodeLabel = (node: RenderNode) => `<div class="graph-tooltip math-title">${titleHtml(node.title)}</div>`;

function glowTexture() {
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  const gradient = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  gradient.addColorStop(0, 'rgba(255,255,255,0.9)'); gradient.addColorStop(0.2, 'rgba(255,255,255,0.3)'); gradient.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = gradient; ctx.fillRect(0, 0, 64, 64);
  return new CanvasTexture(canvas);
}

export function GraphView({ desktop, data, selectedId, onSelect, width, height, global, fitKey, rotating, active, palette, appearance }: {
  desktop?: boolean; data: GraphData; selectedId: string | null; onSelect: (id: string) => void; width: number; height: number; global: boolean; fitKey: number; rotating: boolean; active: boolean; palette: ScenePalette; appearance: GraphAppearance;
}) {
  const ref = useRef<ForceGraphMethods<RenderNode, RenderLink>>(undefined);
  const texture = useMemo(glowTexture, []);
  const extraRenderers = useMemo(() => {
    const renderer = new CSS2DRenderer();
    renderer.domElement.style.pointerEvents = 'none';
    const render = renderer.render.bind(renderer);
    renderer.render = (scene, camera) => {
      const attached = new Set<HTMLElement>();
      scene.traverse(object => {
        if (object instanceof CSS2DObject && object.element.dataset.mathNodeId) {
          attached.add(object.element);
          const pixels = projectedLabelFontSize(object, camera, renderer.getSize().height, object.userData.worldFontSize);
          object.element.style.fontSize = `${desktop ? Math.max(13, Math.min(22, pixels)) : pixels}px`;
        }
      });
      render(scene, camera);
      // Removed ancestors do not dispatch CSS2DObject's direct removal event.
      // Reconcile the overlay after Three replaces node groups on selection.
      renderer.domElement.querySelectorAll<HTMLElement>('[data-math-node-id]').forEach(element => {
        if (!attached.has(element)) element.remove();
      });
    };
    return [renderer];
  }, []);
  const paletteRef = useRef(palette);
  const { nodeSize, nodeBrightness, edgeWidth, edgeBrightness } = appearance;
  const nodeStyleRef = useRef({ nodeSize, nodeBrightness });
  const graph = useMemo(() => ({ nodes: data.nodes.map<RenderNode>(n => ({ ...n })), links: data.edges.map<RenderLink>(e => ({ ...e })) }), [data]);
  const [settledGraph, setSettledGraph] = useState<typeof graph | null>(null);
  const [initializedGraph, setInitializedGraph] = useState<typeof graph | null>(null);
  const [presentedGraph, setPresentedGraph] = useState<typeof graph | null>(null);
  const completedGraph = useRef<typeof graph | null>(null);
  const preparing = useRef(false);
  const presented = presentedGraph === graph;
  const onEngineTick = useCallback(() => {
    if (graph.nodes.every(node => Number.isFinite(node.x) && Number.isFinite(node.y) && Number.isFinite(node.z))) setInitializedGraph(graph);
  }, [graph]);
  const onEngineStop = useCallback(() => {
    if (graph.nodes.every(node => Number.isFinite(node.x) && Number.isFinite(node.y) && Number.isFinite(node.z))) {
      completedGraph.current = graph; setSettledGraph(graph);
    }
  }, [graph]);
  const selection = useReleaseSelection(onSelect, active);
  const objects = useMemo(() => new Map<string, Group>(), [graph, selectedId, global, texture]);
  // Theme changes recolor cached objects without rerunning layout or replacing geometry.
  useEffect(() => {
    paletteRef.current = palette;
    for (const object of objects.values()) object.userData.recolor?.(palette);
  }, [objects, palette]);
  useEffect(() => {
    const style = { nodeSize, nodeBrightness };
    nodeStyleRef.current = style;
    for (const object of objects.values()) object.userData.applyNodeStyle?.(style);
  }, [objects, nodeSize, nodeBrightness]);
  const linkColor = useCallback((link: RenderLink) => link.status === 'suggested' ? palette.suggested : palette.edge, [palette]);
  useEffect(() => {
    const renderer = ref.current?.renderer();
    return () => { if (renderer) releaseDetachedRenderer(renderer); };
  }, []);
  useEffect(() => () => texture.dispose(), [texture]);
  useEffect(() => () => {
    for (const object of objects.values()) object.traverse(child => {
      if (child instanceof CSS2DObject) child.element.remove();
      if (child instanceof Mesh) { child.geometry.dispose(); (child.material as MeshBasicMaterial).dispose(); }
      if (child instanceof Sprite) { if (child.material.map !== texture) child.material.map?.dispose(); child.material.dispose(); }
    });
  }, [objects, texture]);
  useEffect(() => {
    const controls = ref.current?.controls() as { autoRotate: boolean; autoRotateSpeed: number } | undefined;
    if (controls) { controls.autoRotate = rotating; controls.autoRotateSpeed = 0.35; }
  }, [rotating, data]);
  useEffect(() => {
    if (initializedGraph !== graph || completedGraph.current === graph || !ref.current) return;
    const instance = ref.current;
    preparing.current = true; instance.pauseAnimation();
    const cancel = finishInitialLayout(instance.scene(), () => completedGraph.current === graph, () => {
      preparing.current = false;
      if (!document.hidden) instance.resumeAnimation();
    });
    return () => { cancel(); preparing.current = false; };
  }, [initializedGraph, graph]);
  // Fit only when the layout is settled, then wait for the fitted scene to render.
  // No timer can move the camera after the graph has been revealed or explored.
  useEffect(() => {
    if (settledGraph !== graph || presented || !ref.current) return;
    const instance = ref.current, scene = instance.scene(), previous = scene.onAfterRender;
    let frame = 0;
    if (graph.nodes.length) instance.zoomToFit(0, desktop ? 24 : global ? 100 : 65);
    scene.onAfterRender = (...args) => {
      previous.apply(scene, args);
      scene.onAfterRender = previous;
      frame = requestAnimationFrame(() => setPresentedGraph(graph));
    };
    return () => { scene.onAfterRender = previous; cancelAnimationFrame(frame); };
  }, [graph, settledGraph, presented, global]);
  useEffect(() => {
    const update = () => {
      if (preparing.current || document.hidden || (!active && presented)) ref.current?.pauseAnimation();
      else ref.current?.resumeAnimation();
    };
    update(); document.addEventListener('visibilitychange', update);
    return () => document.removeEventListener('visibilitychange', update);
  }, [active, presented, graph]);
  // fitKey changes only on an explicit fit request, not on navigation or selection.
  useEffect(() => { if (presented) ref.current?.zoomToFit(0, desktop ? 24 : 75); }, [fitKey]);

  const nodeThreeObject = useCallback((node: RenderNode) => {
    const cached = objects.get(node.id); if (cached) return cached;
    const currentPalette = paletteRef.current;
    const group = new Group();
    const active = node.id === selectedId;
    const color = active ? currentPalette.selected : resolveNodeColor(node.kind, currentPalette);
    const size = global ? 5 : node.kind === 'project' ? 3.3 : node.kind === 'concept' ? 1.55 : 1.2;
    const sphere = new Mesh(new SphereGeometry(size, 14, 10), new MeshBasicMaterial({ color }));
    expandNodeHitArea(sphere, size, height); group.add(sphere);
    group.userData.nodeId = node.id;
    const halo = new Sprite(new SpriteMaterial({ map: texture, color, transparent: true, opacity: active ? 0.6 : 0.23, blending: AdditiveBlending, depthWrite: false }));
    halo.scale.setScalar(size * 9); group.add(halo);
    halo.raycast = () => {}; // Decorative transparent halos must never steal hits.
    if ((desktop && data.nodes.length <= 8) || global || active || node.kind === 'project') {
      if (desktop || hasTitleMath(node.title)) {
        const element = document.createElement('div');
        element.className = 'graph-math-label math-title';
        element.innerHTML = titleHtml(node.title);
        element.dataset.mathNodeId = node.id;
        if(desktop && active) element.classList.add('selected-label');
        element.style.color = active ? currentPalette.highlight : currentPalette.label;
        const label = new CSS2DObject(element);
        label.userData.worldFontSize = labelWorldFontSize(global);
        label.position.y = -(size + (global ? 6 : 4));
        group.add(label);
      } else {
      const canvas = document.createElement('canvas'); canvas.width = 640; canvas.height = 96;
      const ctx = canvas.getContext('2d')!; ctx.font = '500 34px "Microsoft YaHei", sans-serif'; ctx.fillStyle = active ? currentPalette.highlight : currentPalette.label; ctx.textAlign = 'center';
      ctx.fillText(node.title.slice(0, 18), 320, 60);
      const label = new Sprite(new SpriteMaterial({ map: new CanvasTexture(canvas), transparent: true, depthWrite: false }));
      const raycast = label.raycast.bind(label), pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
      label.raycast = (ray, hits) => {
        const candidates: Parameters<typeof raycast>[1] = []; raycast(ray, candidates);
        for (const hit of candidates) if (hit.uv) {
          const x = Math.min(canvas.width - 1, Math.max(0, Math.floor(hit.uv.x * canvas.width)));
          const y = Math.min(canvas.height - 1, Math.max(0, Math.floor((1 - hit.uv.y) * canvas.height)));
          if (pixels[(y * canvas.width + x) * 4 + 3] > 32) hits.push(hit);
        }
      };
      label.scale.set(global ? 43 : 34, labelSpriteHeight(global), 1); label.position.y = -(size + (global ? 6 : 4)); group.add(label);
      }
    }
    function recolorNode(next: ScenePalette, brightness: number) {
      const nextColor = active ? next.selected : resolveNodeColor(node.kind, next);
      sphere.material.color.set(nextColor).multiplyScalar(brightness / 100);
      halo.material.color.copy(sphere.material.color);
      halo.material.opacity = Math.min(1, (active ? 0.6 : 0.23) * brightness / 100);
    }
    group.userData.applyNodeStyle = (style: typeof nodeStyleRef.current) => {
      const scale = style.nodeSize / 100 * (desktop ? 1.45 : 1);
      sphere.scale.setScalar(scale);
      halo.scale.setScalar(size * scale * 9);
      for (const child of group.children) {
        if (child !== sphere && child !== halo) child.position.y = -(size * scale + (global ? 6 : 4));
      }
      recolorNode(paletteRef.current, style.nodeBrightness);
    };
    group.userData.applyNodeStyle(nodeStyleRef.current);
    group.userData.recolor = (next: ScenePalette) => {
      recolorNode(next, nodeStyleRef.current.nodeBrightness);
      group.children.forEach(child => {
        if (child instanceof CSS2DObject) child.element.style.color = active ? next.highlight : next.label;
        if (child instanceof Sprite && child !== halo) {
          const map = child.material.map as CanvasTexture, canvas = map.image as HTMLCanvasElement;
          const ctx = canvas.getContext('2d')!;
          ctx.clearRect(0, 0, canvas.width, canvas.height);
          ctx.fillStyle = active ? next.highlight : next.label;
          ctx.fillText(node.title.slice(0, 18), 320, 60); map.needsUpdate = true;
        }
      });
    };
    objects.set(node.id, group); return group;
  }, [objects, selectedId, global, texture]);
  useEffect(() => {
    for (const object of objects.values()) {
      const sphere = object.children.find(child => child instanceof Mesh) as Mesh | undefined;
      if (sphere) expandNodeHitArea(sphere, (sphere.geometry as SphereGeometry).parameters.radius, height);
    }
  }, [height, objects]);

  // Prepare the original 80 + 100 iterations without waiting for 100 screen frames.
  // Interactive dragging still uses the original force and cooldown parameters.
  return <div className="graph-stage" data-graph={global ? 'global' : 'classic'} aria-busy={!presented} style={{ width, height }} onPointerDownCapture={event => {
    if (!presented || !ref.current) return;
    const label = (event.target as Element).closest?.('[data-math-node-id]') as HTMLElement | null;
    if (label) { selection.begin(event, label.dataset.mathNodeId!); return; }
    const ray = pointerRay(ref.current.camera(), event.currentTarget, event.clientX, event.clientY);
    const hit = ray.intersectObjects([...objects.values()], true)[0];
    let object: import('three').Object3D | null = hit?.object ?? null;
    while (object && !object.userData.nodeId) object = object.parent;
    selection.begin(event, object?.userData.nodeId ?? null);
  }}>
    <div className="graph-render" style={{ visibility: presented ? 'visible' : 'hidden' }}><ForceGraph3D<RenderNode, RenderLink>
    ref={ref} extraRenderers={extraRenderers} width={width} height={height} graphData={graph} backgroundColor={palette.background}
    showNavInfo={false} warmupTicks={80} cooldownTicks={100} d3AlphaMin={0} enableNodeDrag={true}
    onEngineTick={onEngineTick} onEngineStop={onEngineStop} nodeThreeObject={nodeThreeObject}
    nodeLabel={nodeLabel}
    linkColor={linkColor}
    linkOpacity={Math.min(1, (global ? Math.max(.36, palette.edgeOpacity) : palette.edgeOpacity) * edgeBrightness / 100)}
    linkWidth={(global ? 0.45 : 0.12) * edgeWidth / 100}
    onNodeClick={nativeClickHandledOnRelease}
    onNodeDrag={node => selection.dragged(node.id)}
  /></div>
  {!presented && <div className="canvas-fallback" role="status">{global ? tr('正在准备完整全局视图…') : tr('正在准备完整图谱…')}</div>}
  {presented && !graph.nodes.length && <div className="canvas-fallback">{global ? tr('暂无全局关系') : tr('当前项目暂无知识对象')}</div>}
  </div>;
}
