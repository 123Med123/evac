import type { Bundle, ElevationGrid, LatLon } from '../contracts';

/**
 * Local metric frame for one neighbourhood: x = metres east, y = metres north of the bundle centre.
 * Equirectangular is accurate to well under a metre across a ~1.3 km area.
 */
export interface Projection {
  toXY(p: LatLon): [number, number];
  toLatLon(x: number, y: number): LatLon;
}

const M_PER_DEG_LAT = 110_540;
const M_PER_DEG_LON_EQ = 111_320;

export function makeProjection(center: LatLon): Projection {
  const kx = M_PER_DEG_LON_EQ * Math.cos((center.lat * Math.PI) / 180);
  return {
    toXY: (p) => [(p.lon - center.lon) * kx, (p.lat - center.lat) * M_PER_DEG_LAT],
    toLatLon: (x, y) => ({ lat: center.lat + y / M_PER_DEG_LAT, lon: center.lon + x / kx }),
  };
}

/**
 * Terrain on a regular grid in local metres (row 0 = north, like the bundle's grid).
 * The grid spans [minX, maxX] × [minY, maxY]; cellX/cellY are metres per cell step.
 */
export interface Terrain {
  cols: number;
  rows: number;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  cellX: number;
  cellY: number;
  heights: Float32Array;
}

export function terrainFromBundle(b: Bundle, proj: Projection): Terrain {
  const e: ElevationGrid = b.elevation;
  const [minX, minY] = proj.toXY({ lat: e.south, lon: e.west });
  const [maxX, maxY] = proj.toXY({ lat: e.north, lon: e.east });
  return {
    cols: e.cols,
    rows: e.rows,
    minX,
    maxX,
    minY,
    maxY,
    cellX: (maxX - minX) / (e.cols - 1),
    cellY: (maxY - minY) / (e.rows - 1),
    // Terrain tiles include bathymetry (the Hudson bed at Hoboken is −90 m). The flood rises from the
    // water SURFACE, so clamp anything underwater to just below sea level.
    heights: Float32Array.from(e.data, (h) => Math.max(h, -1)),
  };
}

/** Grid cell (fractional) for a local point. */
export function toCell(t: Terrain, x: number, y: number): [number, number] {
  return [(x - t.minX) / t.cellX, (t.maxY - y) / t.cellY];
}

export function cellCenter(t: Terrain, c: number, r: number): [number, number] {
  return [t.minX + c * t.cellX, t.maxY - r * t.cellY];
}

/** Bilinear sample of any per-cell field (heights, flood arrival…) at a local point. */
export function sampleField(t: Terrain, field: ArrayLike<number>, x: number, y: number): number {
  const [fc, fr] = toCell(t, x, y);
  const c = Math.min(t.cols - 1.001, Math.max(0, fc));
  const r = Math.min(t.rows - 1.001, Math.max(0, fr));
  const c0 = Math.floor(c);
  const r0 = Math.floor(r);
  const dc = c - c0;
  const dr = r - r0;
  const i = r0 * t.cols + c0;
  const a = field[i]!;
  const b = field[i + 1]!;
  const d = field[i + t.cols]!;
  const e = field[i + t.cols + 1]!;
  return (a * (1 - dc) + b * dc) * (1 - dr) + (d * (1 - dc) + e * dc) * dr;
}

/**
 * Ground height at a local point, on EXACTLY the surface the renderer draws.
 * The terrain mesh splits every grid cell into two triangles along the diagonal from its top-right to its
 * bottom-left corner (see EvacRenderer.gridIndex). A smooth bilinear blend differs from that surface by up
 * to a metre on slopes, which put roads and the car underneath the visible ground, so we interpolate on the
 * same two triangles instead.
 */
export function heightAt(t: Terrain, x: number, y: number): number {
  const [fc, fr] = toCell(t, x, y);
  const c = Math.min(t.cols - 1.001, Math.max(0, fc));
  const r = Math.min(t.rows - 1.001, Math.max(0, fr));
  const c0 = Math.floor(c);
  const r0 = Math.floor(r);
  const dc = c - c0;
  const dr = r - r0;
  const i = r0 * t.cols + c0;
  const h = t.heights;
  const a = h[i]!; // top-left
  const b = h[i + 1]!; // top-right
  const d = h[i + t.cols]!; // bottom-left
  const e = h[i + t.cols + 1]!; // bottom-right
  // Triangle (a, d, b) when dc + dr <= 1, else (b, d, e): the shared edge runs b–d.
  return dc + dr <= 1 ? a + dc * (b - a) + dr * (d - a) : e + (1 - dc) * (d - e) + (1 - dr) * (b - e);
}
