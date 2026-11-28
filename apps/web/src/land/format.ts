// Local, versioned geometry buffers. No rounding or contour simplification.
export type NumericBuffer = Float32Array | Uint16Array | Uint32Array;
export type AttributeData = { array: NumericBuffer; itemSize: number; normalized: boolean };
export type GeometryData = {
  attributes: Record<string, AttributeData>;
  index: AttributeData | null;
  groups: { start: number; count: number; materialIndex?: number }[];
};
export type LandData = { source: string; polygons: { surface: GeometryData; stroke: GeometryData }[] };
type BufferSpec = { type: 'Float32Array' | 'Uint16Array' | 'Uint32Array'; offset: number; length: number; itemSize: number; normalized: boolean };
type GeometrySpec = { attributes: Record<string, BufferSpec>; index: BufferSpec | null; groups: GeometryData['groups'] };
const magic = new TextEncoder().encode('CBLAND02');
const align = (n: number) => Math.ceil(n / 4) * 4;
const littleEndian = new Uint8Array(new Uint16Array([1]).buffer)[0] === 1;
function swap<T extends ArrayBufferLike>(bytes: Uint8Array<T>, width: number) {
  for (let i = 0; i < bytes.length; i += width) bytes.subarray(i, i + width).reverse();
  return bytes;
}

export function encodeLand(data: LandData): Uint8Array {
  const arrays: { offset: number; bytes: Uint8Array }[] = [];
  let length = 0;
  const attribute = (a: AttributeData): BufferSpec => {
    length = align(length);
    const offset = length;
    let bytes = new Uint8Array(a.array.buffer, a.array.byteOffset, a.array.byteLength);
    if (!littleEndian) bytes = swap(bytes.slice(), a.array.BYTES_PER_ELEMENT);
    // Lossless byte-lane packing makes float/index buffers substantially more compressible.
    const width = a.array.BYTES_PER_ELEMENT, packed = new Uint8Array(bytes.length);
    for (let lane = 0; lane < width; lane++) for (let i = 0; i < a.array.length; i++) packed[lane * a.array.length + i] = bytes[i * width + lane];
    arrays.push({ offset, bytes: packed }); length += bytes.byteLength;
    return { type: a.array.constructor.name as BufferSpec['type'], offset, length: a.array.length, itemSize: a.itemSize, normalized: a.normalized };
  };
  const geometry = (g: GeometryData): GeometrySpec => ({
    attributes: Object.fromEntries(Object.entries(g.attributes).map(([key, value]) => [key, attribute(value)])),
    index: g.index ? attribute(g.index) : null, groups: g.groups,
  });
  const header = new TextEncoder().encode(JSON.stringify({ version: 2, source: data.source,
    polygons: data.polygons.map(p => ({ surface: geometry(p.surface), stroke: geometry(p.stroke) })),
  }));
  const start = align(12 + header.length);
  const result = new Uint8Array(start + length);
  result.set(magic); new DataView(result.buffer).setUint32(8, header.length, true); result.set(header, 12);
  for (const array of arrays) result.set(array.bytes, start + array.offset);
  return result;
}

export function decodeLand(buffer: ArrayBuffer): LandData {
  const bytes = new Uint8Array(buffer);
  if (bytes.length < 12 || magic.some((value, i) => bytes[i] !== value)) throw new Error('Invalid land asset');
  const length = new DataView(buffer).getUint32(8, true), start = align(12 + length);
  if (length > 1_000_000 || start > buffer.byteLength) throw new Error('Invalid land header');
  const header = JSON.parse(new TextDecoder().decode(bytes.subarray(12, 12 + length)));
  if (header.version !== 2 || typeof header.source !== 'string' || !Array.isArray(header.polygons) || !header.polygons.length || header.polygons.length > 1000) throw new Error('Unsupported land asset');
  const types = { Float32Array, Uint16Array, Uint32Array };
  const unpacked = new Uint8Array(buffer.byteLength - start);
  const attribute = (spec: BufferSpec): AttributeData => {
    const Constructor = Object.hasOwn(types, spec.type) ? types[spec.type] : null;
    if (!Constructor || !Number.isInteger(spec.offset) || spec.offset < 0 || spec.offset % 4 || !Number.isInteger(spec.length) || spec.length < 0
      || !Number.isInteger(spec.itemSize) || spec.itemSize < 1 || spec.itemSize > 4 || spec.length % spec.itemSize
      || start + spec.offset + spec.length * Constructor.BYTES_PER_ELEMENT > buffer.byteLength) throw new Error('Invalid land buffer');
    const width = Constructor.BYTES_PER_ELEMENT;
    for (let lane = 0; lane < width; lane++) for (let i = 0; i < spec.length; i++) unpacked[spec.offset + i * width + lane] = bytes[start + spec.offset + lane * spec.length + i];
    if (!littleEndian) swap(unpacked.subarray(spec.offset, spec.offset + spec.length * width), width);
    const array = new Constructor(unpacked.buffer, spec.offset, spec.length);
    return { array, itemSize: spec.itemSize, normalized: spec.normalized };
  };
  const geometry = (spec: GeometrySpec): GeometryData => {
    const attributes = Object.fromEntries(Object.entries(spec.attributes).map(([key, value]) => [key, attribute(value)]));
    const index = spec.index ? attribute(spec.index) : null;
    const positions = attributes.position;
    if (!(positions?.array instanceof Float32Array) || positions.itemSize !== 3 || (index && (index.itemSize !== 1 || index.array instanceof Float32Array))
      || !Array.isArray(spec.groups) || spec.groups.some(g => !Number.isInteger(g.start) || !Number.isInteger(g.count) || g.start < 0 || g.count < 0 || g.start + g.count > (index?.array.length ?? positions.array.length / 3))) throw new Error('Invalid land geometry');
    if (index?.array.some(i => i >= positions.array.length / 3)) throw new Error('Invalid land index');
    return { attributes, index, groups: spec.groups };
  };
  return { source: header.source, polygons: header.polygons.map((p: { surface: GeometrySpec; stroke: GeometrySpec }) => ({ surface: geometry(p.surface), stroke: geometry(p.stroke) })) };
}
