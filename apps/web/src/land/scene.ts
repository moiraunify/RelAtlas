import { BufferAttribute, BufferGeometry, DoubleSide, Group, LineBasicMaterial, LineSegments, Mesh, MeshBasicMaterial } from 'three';
import type { GeometryData, LandData } from './format';
import type { ScenePalette } from '../themes';

function geometry(data: GeometryData) {
  const result = new BufferGeometry();
  for (const [key, attr] of Object.entries(data.attributes)) result.setAttribute(key, new BufferAttribute(attr.array, attr.itemSize, attr.normalized));
  if (data.index) result.setIndex(new BufferAttribute(data.index.array, 1));
  for (const group of data.groups) result.addGroup(group.start, group.count, group.materialIndex);
  return result;
}

// The public custom layer owns these per-view GPU resources and disposes them on removal.
// Cached input consists only of immutable typed buffers, never scene objects or materials.
export function createLandObject(data: object, onReady?: () => void, colors = { land: '#7597b6', coast: '#536c83' }) {
  const asset = data as LandData, root = new Group();
  root.userData.landColors = colors;
  const surfaceRadius = { value: 100 / 0.999 };
  const altitude = 0.001;
  const appendPolygon = (polygon: LandData['polygons'][number]) => {
    const side = new MeshBasicMaterial({ color: '#000000', side: DoubleSide, transparent: true, opacity: 0, depthWrite: true });
    // Same underground clipping as three-globe's polygon side material (MIT; see THIRD_PARTY.md).
    side.onBeforeCompile = shader => {
      shader.uniforms.uSurfaceRadius = surfaceRadius;
      shader.vertexShader = ('attribute float surfaceRadius;\nvarying float vSurfaceRadius;\nvarying vec3 vPos;\n' + shader.vertexShader)
        .replace('void main() {', 'void main() {\nvSurfaceRadius = surfaceRadius;\nvPos = position;');
      shader.fragmentShader = ('uniform float uSurfaceRadius;\nvarying float vSurfaceRadius;\nvarying vec3 vPos;\n' + shader.fragmentShader)
        .replace('void main() {', 'void main() {\nif (length(vPos) < max(uSurfaceRadius, vSurfaceRadius)) discard;');
    };
    const cap = new MeshBasicMaterial({ color: root.userData.landColors.land, side: DoubleSide, transparent: true, opacity: 0.08, depthWrite: true });
    const mesh = new Mesh(geometry(polygon.surface), [side, cap]);
    const stroke = new LineSegments(geometry(polygon.stroke), new LineBasicMaterial({ color: root.userData.landColors.coast }));
    const group = new Group(); group.add(mesh, stroke); root.add(group);
    mesh.scale.setScalar(1 + altitude); stroke.scale.setScalar(1 + altitude + 1e-4);
  };
  surfaceRadius.value = 100 / (1 + altitude);
  // Spread buffer/material creation and the matching GPU uploads across frames.
  let nextPolygon = 0, buildFrame = 0;
  const appendBatch = () => {
    const end = Math.min(nextPolygon + 24, asset.polygons.length);
    while (nextPolygon < end) appendPolygon(asset.polygons[nextPolygon++]);
    if (nextPolygon < asset.polygons.length) buildFrame = requestAnimationFrame(appendBatch);
    else onReady?.();
  };
  appendBatch();
  // Start at final altitude: reveal the completed globe without coastline growth.
  root.userData.stopLandAnimation = () => { cancelAnimationFrame(buildFrame); };
  root.addEventListener('removed', root.userData.stopLandAnimation);
  return root;
}

export function stopLandObject(object: Group | undefined) { object?.userData.stopLandAnimation?.(); }

export function recolorLandObject(object: Group | undefined, palette: Pick<ScenePalette, 'land' | 'coast'>) {
  if (!object) return;
  object.userData.landColors = palette;
  object.traverse(child => {
    if (child instanceof Mesh && Array.isArray(child.material)) child.material[1].color.set(palette.land);
    if (child instanceof LineSegments) (child.material as LineBasicMaterial).color.set(palette.coast);
  });
}

// Stable update callback prevents the custom layer's default clear/recreate behavior.
export const updateLandObject = () => {};
