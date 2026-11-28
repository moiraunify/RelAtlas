// Build-time only: use the same constructors and resolution as three-globe's polygon layer.
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { feature } from 'topojson-client';
import GeoJsonGeometry from 'three-geojson-geometry';
import { encodeLand, decodeLand } from '../apps/web/src/land/format.ts';

const root = path.resolve(fileURLToPath(new URL('../', import.meta.url)));
const require = createRequire(import.meta.url);
const output = path.join(root, '.data/generated/globe-land.bin');
const atlasText = await readFile(require.resolve('world-atlas/land-110m.json'), 'utf8');
const conicSource = await readFile(require.resolve('three-conic-polygon-geometry'));
const strokeSource = await readFile(require.resolve('three-geojson-geometry'));
const source = createHash('sha256').update(atlasText).update(conicSource).update(strokeSource)
  .update(await readFile(fileURLToPath(import.meta.url)))
  .update(await readFile(path.resolve(path.dirname(require.resolve('three')), '../package.json')))
  .update(await readFile(new URL('../apps/web/src/land/format.ts', import.meta.url))).update('radius=100;resolution=5;closedBottom=false;closedTop=true;includeSides=true;format=2').digest('hex');
let cached = false;
// Buffer may use a pooled backing store: use its exact byte range for cache checks.
try { const b = await readFile(output); cached = decodeLand(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)).source === source; } catch {}
if (!cached) {
  // This dependency reads window.THREE during import; no DOM/WebGL is used by its constructor.
  globalThis.window = {};
  const { default: ConicPolygonGeometry } = await import('three-conic-polygon-geometry');
  delete globalThis.window;
  const atlas = JSON.parse(atlasText);
  const land = feature(atlas, atlas.objects.land).features;
  const extract = geometry => ({
    attributes: Object.fromEntries(Object.entries(geometry.attributes).map(([key, attr]) => [key, { array: attr.array, itemSize: attr.itemSize, normalized: attr.normalized }])),
    index: geometry.index ? { array: geometry.index.array, itemSize: 1, normalized: false } : null,
    groups: geometry.groups,
  });
  const polygons = [];
  for (const feature of land) for (const coords of feature.geometry.type === 'MultiPolygon' ? feature.geometry.coordinates : [feature.geometry.coordinates]) {
    const surface = new ConicPolygonGeometry(coords, 0, 100, false, true, true, 5);
    const stroke = new GeoJsonGeometry({ type: 'Polygon', coordinates: coords }, 100, 5);
    polygons.push({ surface: extract(surface), stroke: extract(stroke) });
    surface.dispose(); stroke.dispose();
  }
  const bytes = encodeLand({ source, polygons });
  await mkdir(path.dirname(output), { recursive: true }); await writeFile(output, bytes);
  console.log(`Prepared globe land: ${polygons.length} polygons, ${bytes.byteLength} bytes`);
}
