import { useEffect, useMemo, useRef } from 'react';
import ForceGraph3D, { type ForceGraphMethods } from 'react-force-graph-3d';
import { AdditiveBlending, CanvasTexture, Group, Mesh, MeshBasicMaterial, SphereGeometry, Sprite, SpriteMaterial } from 'three';
import type { GraphData, KnowledgeNode, KnowledgeEdge } from '@relatlas/contracts';

type RenderNode = KnowledgeNode & { x?: number; y?: number; z?: number };
type RenderLink = Omit<KnowledgeEdge, 'source' | 'target'> & { source: string | RenderNode; target: string | RenderNode };
export const kindColors: Record<string, string> = { project: '#b7caff', note: '#90a7c7', concept: '#7bc9c1', source: '#c7ad84', person: '#c9b1e8', organization: '#97b6df', place: '#8fbaac', event: '#d2a38c' };

function glowTexture() {
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  const gradient = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  gradient.addColorStop(0, 'rgba(255,255,255,0.9)'); gradient.addColorStop(0.2, 'rgba(255,255,255,0.3)'); gradient.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = gradient; ctx.fillRect(0, 0, 64, 64);
  return new CanvasTexture(canvas);
}

export function GraphView({ data, selectedId, onSelect, width, height, global, fitKey, rotating }: {
  data: GraphData; selectedId: string | null; onSelect: (id: string) => void; width: number; height: number; global: boolean; fitKey: number; rotating: boolean;
}) {
  const ref = useRef<ForceGraphMethods<RenderNode, RenderLink>>(undefined);
  const texture = useMemo(glowTexture, []);
  const graph = useMemo(() => ({ nodes: data.nodes.map(n => ({ ...n })), links: data.edges.map(e => ({ ...e })) }), [data]);
  const objects = useMemo(() => new Map<string, Group>(), [graph, selectedId, global, texture]);
  useEffect(() => () => texture.dispose(), [texture]);
  useEffect(() => () => {
    for (const object of objects.values()) object.traverse(child => {
      if (child instanceof Mesh) { child.geometry.dispose(); (child.material as MeshBasicMaterial).dispose(); }
      if (child instanceof Sprite) { if (child.material.map !== texture) child.material.map?.dispose(); child.material.dispose(); }
    });
  }, [objects, texture]);
  useEffect(() => {
    const controls = ref.current?.controls() as { autoRotate: boolean; autoRotateSpeed: number } | undefined;
    if (controls) { controls.autoRotate = rotating; controls.autoRotateSpeed = 0.35; }
  }, [rotating, data]);
  // Instant camera changes avoid overlapping upstream camera tweens (Tween 23 lacks Tween.remove).
  useEffect(() => { const timer = setTimeout(() => ref.current?.zoomToFit(0, 75), 150); return () => clearTimeout(timer); }, [fitKey]);
  useEffect(() => {
    const timer = setTimeout(() => ref.current?.zoomToFit(0, global ? 100 : 65), 1000);
    return () => clearTimeout(timer);
  }, [data, global]);

  return <ForceGraph3D<RenderNode, RenderLink>
    ref={ref} width={width} height={height} graphData={graph} backgroundColor="#0a0e16"
    showNavInfo={false} warmupTicks={80} cooldownTicks={100} enableNodeDrag={true}
    nodeThreeObject={(node) => {
      const cached = objects.get(node.id); if (cached) return cached;
      const group = new Group();
      const active = node.id === selectedId;
      const color = active ? '#f1f5ff' : kindColors[node.kind];
      const size = global ? 5 : node.kind === 'project' ? 3.3 : node.kind === 'concept' ? 1.55 : 1.2;
      group.add(new Mesh(new SphereGeometry(size, 14, 10), new MeshBasicMaterial({ color })));
      const halo = new Sprite(new SpriteMaterial({ map: texture, color, transparent: true, opacity: active ? 0.6 : 0.23, blending: AdditiveBlending, depthWrite: false }));
      halo.scale.setScalar(size * 9); group.add(halo);
      if (global || active || node.kind === 'project') {
        const canvas = document.createElement('canvas'); canvas.width = 640; canvas.height = 96;
        const ctx = canvas.getContext('2d')!; ctx.font = '500 34px "Microsoft YaHei", sans-serif'; ctx.fillStyle = active ? '#ffffff' : '#c4d2ea'; ctx.textAlign = 'center';
        ctx.fillText(node.title.slice(0, 18), 320, 60);
        const label = new Sprite(new SpriteMaterial({ map: new CanvasTexture(canvas), transparent: true, depthWrite: false }));
        label.scale.set(global ? 43 : 34, global ? 6.45 : 5.1, 1); label.position.y = -(size + (global ? 6 : 4)); group.add(label);
      }
      objects.set(node.id, group); return group;
    }}
    nodeLabel={node => `<div class="graph-tooltip">${escapeLabel(node.title)}</div>`}
    linkColor={link => link.status === 'suggested' ? '#8e79b6' : '#607596'}
    linkOpacity={global ? 0.36 : 0.23} linkWidth={global ? 0.45 : 0.12}
    onNodeClick={node => onSelect(node.id)}
    onBackgroundClick={() => {}}
  />;
}

function escapeLabel(value: string) { return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
