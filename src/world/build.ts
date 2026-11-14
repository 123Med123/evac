import type { Bundle, LatLon, OsmElement } from '../contracts';
import { arrivalLevels, levelAt, percentile, timeAtLevel, type FloodSchedule } from './flood';
import { cellCenter, heightAt, makeProjection, sampleField, terrainFromBundle, toCell, type Projection, type Terrain } from './geo';

/**
 * Bundle → playable World. Pure (no DOM, no three.js), so it is unit-tested and runs in Node.
 */

export type XY = [number, number];

/** Water deeper than this on a road and the car can't get through (≈ 1 foot: moving water floats most cars). */
export const IMPASSABLE_DEPTH = 0.3;
/** Seconds from the warning to the flood peak. */
export const FLOOD_DURATION = 180;
/** Stand-in for "never floods" (keeps arithmetic finite). */
export const NEVER = 1e6;

export interface RoadNode {
  x: number;
  y: number;
  ground: number;
  arrival: number;
  edges: number[];
  /** Where a road leaves the mapped area. */
  boundary: boolean;
}

export interface RoadEdge {
  a: number;
  b: number;
  length: number;
  points: XY[];
  kind: string;
  name: string;
  bridge: boolean;
  /** Water surface at which some point on this road is deeper than IMPASSABLE_DEPTH. */
  blockLevel: number;
  /** Seconds after the warning when that happens (NEVER = stays passable). */
  blockTime: number;
}

export interface Building {
  pts: XY[];
  height: number;
  base: number;
}

export interface Place {
  name: string;
  kind: string;
  node: number;
  x: number;
  y: number;
}

export interface World {
  name: string;
  address: string;
  attribution: string;
  /** Country code of the place, if known. */
  country?: string;
  flatTerrain: boolean;
  proj: Projection;
  terrain: Terrain;
  /** Flood arrival level per terrain cell (NEVER where water can't reach). */
  arrival: Float32Array;
  schedule: FloodSchedule;
  nodes: RoadNode[];
  edges: RoadEdge[];
  buildings: Building[];
  parks: XY[][];
  waterAreas: XY[][];
  waterLines: XY[][];
  home: number;
  neighbour: number;
  /** Dry at the flood peak, nearest (by road) first. */
  shelters: Place[];
  /** Latest departure (s after the warning) that still reaches safety; set by calibration. */
  latestSafe: number;
}

const ROAD_KINDS = new Set([
  'motorway',
  'trunk',
  'primary',
  'secondary',
  'tertiary',
  'unclassified',
  'residential',
  'living_street',
  'service',
  'motorway_link',
  'trunk_link',
  'primary_link',
  'secondary_link',
  'tertiary_link',
]);

const SHELTER_KINDS: Record<string, string> = {
  school: 'School',
  community_centre: 'Community centre',
  hospital: 'Hospital',
  townhall: 'Town hall',
  place_of_worship: 'Place of worship',
  fire_station: 'Fire station',
  library: 'Library',
};

const dist = (a: XY, b: XY) => Math.hypot(a[0] - b[0], a[1] - b[1]);

function hash(n: number): number {
  let x = (n ^ 0x9e3779b9) >>> 0;
  x = Math.imul(x ^ (x >>> 16), 0x85ebca6b);
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35);
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
}

/**
 * Map data sometimes draws a building straight across a street (an arcade, a bridge, a misaligned outline).
 * A car cannot drive through a wall that stands on its road, so any building a road passes through is dropped:
 * the road is what the player needs. Roads are sampled every ~3 m and tested against a grid of the buildings.
 */
const LANE_CLEARANCE = 1.7;
function dropBuildingsOnRoads(buildings: Building[], edges: RoadEdge[]): Building[] {
  const CELL = 40;
  const grid = new Map<string, number[]>();
  const key = (cx: number, cy: number) => `${cx},${cy}`;
  buildings.forEach((b, i) => {
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const [x, y] of b.pts) {
      x0 = Math.min(x0, x); x1 = Math.max(x1, x);
      y0 = Math.min(y0, y); y1 = Math.max(y1, y);
    }
    for (let cy = Math.floor(y0 / CELL); cy <= Math.floor(y1 / CELL); cy++) {
      for (let cx = Math.floor(x0 / CELL); cx <= Math.floor(x1 / CELL); cx++) {
        const k = key(cx, cy);
        const list = grid.get(k);
        if (list) list.push(i);
        else grid.set(k, [i]);
      }
    }
  });
  const hit = new Set<number>();
  const test = (x: number, y: number) => {
    const list = grid.get(key(Math.floor(x / CELL), Math.floor(y / CELL)));
    if (!list) return;
    for (const i of list) if (!hit.has(i) && pointInPolygon(x, y, buildings[i]!.pts)) hit.add(i);
  };
  for (const e of edges) {
    if (e.bridge) continue; // a road on a bridge passes OVER things, it does not hit them
    for (let k = 1; k < e.points.length; k++) {
      const [ax, ay] = e.points[k - 1]!;
      const [bx, by] = e.points[k]!;
      const len = Math.hypot(bx - ax, by - ay);
      const n = Math.max(1, Math.ceil(len / 3));
      // The lane itself AND a car's width either side of its centreline must be free of walls.
      const nx = len > 0 ? -(by - ay) / len : 0;
      const ny = len > 0 ? (bx - ax) / len : 0;
      for (let s = 0; s <= n; s++) {
        const px = ax + ((bx - ax) * s) / n;
        const py = ay + ((by - ay) * s) / n;
        test(px, py);
        test(px + nx * LANE_CLEARANCE, py + ny * LANE_CLEARANCE);
        test(px - nx * LANE_CLEARANCE, py - ny * LANE_CLEARANCE);
      }
    }
  }
  return hit.size ? buildings.filter((_, i) => !hit.has(i)) : buildings;
}

function pointInPolygon(x: number, y: number, poly: XY[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i]!;
    const [xj, yj] = poly[j]!;
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

function centroid(pts: XY[]): XY {
  let x = 0;
  let y = 0;
  for (const p of pts) {
    x += p[0];
    y += p[1];
  }
  return [x / pts.length, y / pts.length];
}

/** Join multipolygon member ways end-to-end into closed rings. */
function assembleRings(lines: XY[][]): XY[][] {
  const rings: XY[][] = [];
  const open = lines.map((l) => [...l]);
  const close = (a: XY, b: XY) => dist(a, b) < 0.5;
  while (open.length) {
    let ring = open.shift()!;
    let grew = true;
    while (grew && !close(ring[0]!, ring[ring.length - 1]!)) {
      grew = false;
      for (let i = 0; i < open.length; i++) {
        const l = open[i]!;
        const end = ring[ring.length - 1]!;
        if (close(end, l[0]!)) ring = ring.concat(l.slice(1));
        else if (close(end, l[l.length - 1]!)) ring = ring.concat([...l].reverse().slice(1));
        else continue;
        open.splice(i, 1);
        grew = true;
        break;
      }
    }
    if (ring.length >= 4) rings.push(ring);
  }
  return rings;
}

export function buildWorld(bundle: Bundle): World {
  const proj = makeProjection(bundle.center);
  const terrain = terrainFromBundle(bundle, proj);
  const P = (g: LatLon[]): XY[] => g.map((p) => proj.toXY(p));
  const inBounds = (p: XY, margin = 0) =>
    p[0] >= terrain.minX + margin && p[0] <= terrain.maxX - margin && p[1] >= terrain.minY + margin && p[1] <= terrain.maxY - margin;

  // ---- Collect features
  const roadWays: OsmElement[] = [];
  const buildings: Building[] = [];
  const parks: XY[][] = [];
  const waterAreas: XY[][] = [];
  const waterLines: XY[][] = [];
  const placesRaw: { name: string; kind: string; at: XY }[] = [];

  for (const el of bundle.osm) {
    const tags = el.tags ?? {};
    const shelterKind = tags.amenity ? SHELTER_KINDS[tags.amenity] : undefined;
    if (el.type === 'way' && el.geometry && el.geometry.length >= 2) {
      const pts = P(el.geometry);
      if (tags.highway && ROAD_KINDS.has(tags.highway) && el.nodes && el.nodes.length === el.geometry.length) roadWays.push(el);
      else if (tags.building && pts.length >= 4) {
        const levels = Number.parseFloat(tags['building:levels'] ?? '');
        const h = Number.parseFloat(tags.height ?? '');
        const height = Number.isFinite(h) && h > 0 ? h : Number.isFinite(levels) && levels > 0 ? levels * 3.2 : 5.5 + hash(el.id) * 5;
        buildings.push({ pts, height: Math.min(height, 120), base: 0 });
      } else if (tags.natural === 'water' && pts.length >= 4) waterAreas.push(pts);
      else if (tags.waterway) waterLines.push(pts);
      else if ((tags.leisure === 'park' || tags.landuse) && pts.length >= 4) parks.push(pts);
      if (shelterKind) placesRaw.push({ name: tags.name ?? shelterKind, kind: shelterKind, at: centroid(pts) });
    } else if (el.type === 'relation' && tags.natural === 'water' && el.members) {
      const outers = el.members.filter((m) => m.role !== 'inner' && m.geometry && m.geometry.length >= 2).map((m) => P(m.geometry!));
      waterAreas.push(...assembleRings(outers));
    } else if (el.type === 'node' && el.lat !== undefined && el.lon !== undefined && shelterKind) {
      placesRaw.push({ name: tags.name ?? shelterKind, kind: shelterKind, at: proj.toXY({ lat: el.lat, lon: el.lon }) });
    }
  }

  // ---- Water sources on the grid
  const nCells = terrain.cols * terrain.rows;
  const water = new Uint8Array(nCells);
  const mark = (x: number, y: number) => {
    const [c, r] = toCell(terrain, x, y);
    const ci = Math.round(c);
    const ri = Math.round(r);
    if (ci >= 0 && ci < terrain.cols && ri >= 0 && ri < terrain.rows) water[ri * terrain.cols + ci] = 1;
  };
  for (const line of waterLines) forEachSample(line, Math.min(terrain.cellX, terrain.cellY) * 0.5, mark);
  for (const poly of waterAreas) {
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (const [x, y] of poly) {
      minX = Math.min(minX, x);
      maxX = Math.max(maxX, x);
      minY = Math.min(minY, y);
      maxY = Math.max(maxY, y);
    }
    for (let r = 0; r < terrain.rows; r++) {
      for (let c = 0; c < terrain.cols; c++) {
        const [x, y] = cellCenter(terrain, c, r);
        if (x >= minX && x <= maxX && y >= minY && y <= maxY && pointInPolygon(x, y, poly)) water[r * terrain.cols + c] = 1;
      }
    }
  }

  // ---- Flat-terrain fallback: invent a gentle slope away from the water so the flood still has a shape.
  const flatTerrain = bundle.source.elevation === 'flat';
  let sources: number[] = [];
  for (let i = 0; i < nCells; i++) if (water[i]) sources.push(i);
  if (flatTerrain) slopeFromWater(terrain, water, sources.length > 0);
  if (!sources.length) {
    // No mapped water: the lowest 1% of the area is where the flood starts.
    const order = Array.from({ length: nCells }, (_, i) => i).sort((a, b) => terrain.heights[a]! - terrain.heights[b]!);
    sources = order.slice(0, Math.max(8, Math.round(nCells * 0.01)));
  }
  const arrival = arrivalLevels(terrain, sources).map((a) => (Number.isFinite(a) ? a : NEVER));
  for (const b of buildings) b.base = Math.min(...b.pts.map(([x, y]) => heightAt(terrain, x, y)));

  // ---- Road graph: clip ways to the mapped area, split them at junctions.
  const useCount = new Map<number, number>();
  for (const w of roadWays) {
    w.nodes!.forEach((id, i) => useCount.set(id, (useCount.get(id) ?? 0) + (i === 0 || i === w.nodes!.length - 1 ? 2 : 1)));
  }
  const nodeIndex = new Map<number, number>();
  const rawNodes: RoadNode[] = [];
  const rawEdges: RoadEdge[] = [];
  const getNode = (osmId: number, p: XY) => {
    let i = nodeIndex.get(osmId);
    if (i === undefined) {
      i = rawNodes.length;
      nodeIndex.set(osmId, i);
      rawNodes.push({ x: p[0], y: p[1], ground: 0, arrival: 0, edges: [], boundary: false });
    }
    return i;
  };
  const margin = Math.max(terrain.cellX, terrain.cellY);
  for (const w of roadWays) {
    const ids = w.nodes!;
    const pts = P(w.geometry!);
    const tags = w.tags ?? {};
    // Runs of consecutive in-bounds points; a run that was cut by the boundary ends at an exit node.
    let k = 0;
    while (k < ids.length) {
      while (k < ids.length && !inBounds(pts[k]!, margin)) k++;
      const start = k;
      while (k < ids.length && inBounds(pts[k]!, margin)) k++;
      const end = k - 1;
      if (end - start < 1) continue;
      let segStart = start;
      for (let q = start + 1; q <= end; q++) {
        if (q !== end && (useCount.get(ids[q]!) ?? 0) < 2) continue;
        const a = getNode(ids[segStart]!, pts[segStart]!);
        const b = getNode(ids[q]!, pts[q]!);
        if (segStart === start && start > 0) rawNodes[a]!.boundary = true;
        if (q === end && end < ids.length - 1) rawNodes[b]!.boundary = true;
        if (a !== b) {
          const points = pts.slice(segStart, q + 1);
          let length = 0;
          for (let s = 1; s < points.length; s++) length += dist(points[s - 1]!, points[s]!);
          rawEdges.push({
            a,
            b,
            length,
            points,
            kind: tags.highway ?? 'road',
            name: tags.name ?? '',
            bridge: tags.bridge === 'yes' || tags.bridge === 'viaduct',
            blockLevel: NEVER,
            blockTime: NEVER,
          });
        }
        segStart = q;
      }
    }
  }

  // Keep the largest connected component (stray driveways and islands are unreachable anyway).
  const { nodes, edges } = largestComponent(rawNodes, rawEdges);
  if (nodes.length < 4) throw new Error('This area has too few connected streets to play.');
  for (const n of nodes) {
    n.ground = heightAt(terrain, n.x, n.y);
    n.arrival = sampleArrival(terrain, arrival, n.x, n.y);
  }

  // ---- Where each road becomes impassable.
  for (const e of edges) {
    if (e.bridge) continue;
    let block = NEVER;
    forEachSample(e.points, 6, (x, y) => {
      const lvl = Math.max(sampleArrival(terrain, arrival, x, y), heightAt(terrain, x, y) + IMPASSABLE_DEPTH);
      if (lvl < block) block = lvl;
    });
    e.blockLevel = block;
  }

  // ---- Flood schedule: river level → a peak that puts roughly 40% of the streets underwater.
  const blockLevels = edges.map((e) => e.blockLevel).filter((l) => l < NEVER);
  // Start from the typical water height, but if that would put a big share of the streets underwater
  // before the warning even arrives (a drain or pond sitting high on a slope), start lower instead.
  const sourceHeights = sources.map((i) => terrain.heights[i]!);
  let startLevel = percentile(sourceHeights, 50);
  for (const p of [50, 30, 15, 5, 0]) {
    startLevel = percentile(sourceHeights, p);
    const drowned = blockLevels.filter((l) => l <= startLevel + 0.05).length;
    if (drowned <= blockLevels.length * 0.08) break;
  }
  // A real road is never under the river's normal water: where the (coarse) elevation data says a street
  // crosses a drain or dips at or below the starting level, treat it as a culvert/causeway that floods a
  // little after the warning, staggered per street. Otherwise the car could be sealed in at second zero.
  edges.forEach((e, i) => {
    if (e.blockLevel < NEVER && e.blockLevel <= startLevel + 0.3) e.blockLevel = startLevel + 0.4 + ((i * 37) % 11) * 0.12;
  });
  const liftedLevels = edges.map((e) => e.blockLevel).filter((l) => l < NEVER);
  blockLevels.length = 0;
  blockLevels.push(...liftedLevels);
  const peakLevel = Math.min(startLevel + 14, Math.max(startLevel + 1.5, percentile(blockLevels, 40)));
  const schedule: FloodSchedule = { startLevel, peakLevel, duration: FLOOD_DURATION };
  for (const e of edges) e.blockTime = e.blockLevel >= NEVER ? NEVER : Math.min(NEVER, timeAtLevel(schedule, e.blockLevel));

  // ---- Home: the road node nearest the searched address that is still dry when the warning comes
  // (a dockside address starts a short way up the street, not already in the harbour).
  let home = 0;
  let homeD = Infinity;
  let dryHome = -1;
  let dryD = Infinity;
  nodes.forEach((n, i) => {
    const d = Math.hypot(n.x, n.y);
    if (d < homeD) [home, homeD] = [i, d];
    if (d < dryD && d < 300 && n.arrival > startLevel + 0.4 && n.ground > startLevel + 0.2) [dryHome, dryD] = [i, d];
  });
  if (dryHome >= 0) home = dryHome;
  const fromHome = roadDistances(nodes, edges, home);
  const reachable = (i: number) => Number.isFinite(fromHome[i]!);

  // ---- Shelters: real public buildings that stay dry at the peak; high ground if there aren't enough.
  const isDry = (i: number) => nodes[i]!.arrival > peakLevel + 0.5 && nodes[i]!.edges.some((ei) => edges[ei]!.blockTime >= NEVER);
  const shelters: Place[] = [];
  const used = new Set<number>([home]);
  for (const p of placesRaw) {
    if (!inBounds(p.at)) continue;
    const node = nearestNode(nodes, p.at, 160);
    if (node === -1 || used.has(node) || !isDry(node) || !reachable(node)) continue;
    used.add(node);
    shelters.push({ name: p.name, kind: p.kind, node, x: p.at[0], y: p.at[1] });
  }
  if (shelters.length < 2) {
    const high = nodes
      .map((n, i) => ({ i, n }))
      .filter(({ i }) => !used.has(i) && isDry(i) && reachable(i) && fromHome[i]! > 250)
      .sort((a, b) => b.n.ground - a.n.ground);
    for (const { i, n } of high) {
      if (shelters.length >= 3) break;
      if (shelters.some((s) => Math.hypot(s.x - n.x, s.y - n.y) < 250)) continue;
      const street = edges[n.edges[0]!]?.name;
      shelters.push({ name: street ? `High ground on ${street}` : 'High ground', kind: 'High ground', node: i, x: n.x, y: n.y });
      used.add(i);
    }
  }
  shelters.sort((a, b) => fromHome[a.node]! - fromHome[b.node]!);

  // ---- Neighbour: 150–550 m away by road, in a spot that will flood, with no car.
  const seed = hash(Math.round(bundle.center.lat * 1e5) ^ Math.round(bundle.center.lon * 1e5));
  const candidates = nodes
    .map((n, i) => ({ i, n, d: fromHome[i]! }))
    .filter(({ i, n, d }) => !used.has(i) && d > 150 && d < 550 && n.arrival < peakLevel)
    .sort((a, b) => a.d - b.d);
  const fallback = nodes.map((_, i) => i).find((i) => !used.has(i) && reachable(i) && fromHome[i]! > 100);
  const neighbour = candidates.length ? candidates[Math.floor(seed * candidates.length)]!.i : (fallback ?? home);

  return {
    name: bundle.name,
    address: bundle.address,
    attribution: bundle.source.attribution,
    country: bundle.country,
    flatTerrain,
    proj,
    terrain,
    arrival,
    schedule,
    nodes,
    edges,
    buildings: dropBuildingsOnRoads(
      buildings.filter((b) => inBounds(centroid(b.pts))),
      edges,
    ),
    parks,
    waterAreas,
    waterLines,
    home,
    neighbour,
    shelters,
    latestSafe: FLOOD_DURATION,
  };
}

function largestComponent(nodes: RoadNode[], edges: RoadEdge[]): { nodes: RoadNode[]; edges: RoadEdge[] } {
  const adj: number[][] = nodes.map(() => []);
  edges.forEach((e, i) => {
    adj[e.a]!.push(i);
    adj[e.b]!.push(i);
  });
  const comp = new Int32Array(nodes.length).fill(-1);
  let best = -1;
  let bestSize = 0;
  let id = 0;
  for (let s = 0; s < nodes.length; s++) {
    if (comp[s] !== -1) continue;
    let size = 0;
    const stack = [s];
    comp[s] = id;
    while (stack.length) {
      const u = stack.pop()!;
      size++;
      for (const ei of adj[u]!) {
        const e = edges[ei]!;
        const v = e.a === u ? e.b : e.a;
        if (comp[v] === -1) {
          comp[v] = id;
          stack.push(v);
        }
      }
    }
    if (size > bestSize) [best, bestSize] = [id, size];
    id++;
  }
  const remap = new Int32Array(nodes.length).fill(-1);
  const keptNodes: RoadNode[] = [];
  nodes.forEach((n, i) => {
    if (comp[i] === best) {
      remap[i] = keptNodes.length;
      keptNodes.push({ ...n, edges: [] });
    }
  });
  const keptEdges: RoadEdge[] = [];
  for (const e of edges) {
    const a = remap[e.a]!;
    const b = remap[e.b]!;
    if (a === -1 || b === -1) continue;
    keptNodes[a]!.edges.push(keptEdges.length);
    keptNodes[b]!.edges.push(keptEdges.length);
    keptEdges.push({ ...e, a, b });
  }
  return { nodes: keptNodes, edges: keptEdges };
}

/** Arrival sampled without letting a NEVER corner smear across a cell. */
export function sampleArrival(t: Terrain, arrival: Float32Array, x: number, y: number): number {
  const [fc, fr] = toCell(t, x, y);
  const c = Math.min(t.cols - 1, Math.max(0, Math.round(fc)));
  const r = Math.min(t.rows - 1, Math.max(0, Math.round(fr)));
  const nearest = arrival[r * t.cols + c]!;
  const v = sampleField(t, arrival, x, y);
  return v > NEVER / 2 || nearest >= NEVER ? Math.max(nearest, Math.min(v, NEVER)) : v;
}

export function forEachSample(points: XY[], spacing: number, fn: (x: number, y: number) => void) {
  if (points.length === 1) fn(points[0]![0], points[0]![1]);
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1]!;
    const b = points[i]!;
    const n = Math.max(1, Math.ceil(dist(a, b) / spacing));
    for (let k = i === 1 ? 0 : 1; k <= n; k++) fn(a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n);
  }
}

export function nearestNode(nodes: RoadNode[], p: XY, maxDist = Infinity): number {
  let best = -1;
  let bestD = maxDist;
  nodes.forEach((n, i) => {
    const d = Math.hypot(n.x - p[0], n.y - p[1]);
    if (d < bestD) [best, bestD] = [i, d];
  });
  return best;
}

/** Plain road distance from one node (metres), ignoring water. */
export function roadDistances(nodes: RoadNode[], edges: RoadEdge[], from: number): Float64Array {
  const d = new Float64Array(nodes.length).fill(Infinity);
  d[from] = 0;
  const queue = [from];
  for (let q = 0; q < queue.length; q++) {
    const u = queue[q]!;
    for (const ei of nodes[u]!.edges) {
      const e = edges[ei]!;
      const v = e.a === u ? e.b : e.a;
      const nd = d[u]! + e.length;
      if (nd < d[v]!) {
        d[v] = nd;
        queue.push(v);
      }
    }
  }
  return d;
}

/** For flat-terrain bundles: ground rises gently with distance from water (or from the south edge if none). */
function slopeFromWater(t: Terrain, water: Uint8Array, hasWater: boolean) {
  const { cols, rows } = t;
  const d = new Float32Array(cols * rows).fill(Infinity);
  const queue: number[] = [];
  for (let i = 0; i < d.length; i++) {
    const seed = hasWater ? water[i] === 1 : i >= (rows - 1) * cols;
    if (seed) {
      d[i] = 0;
      queue.push(i);
    }
  }
  for (let q = 0; q < queue.length; q++) {
    const i = queue[q]!;
    const c = i % cols;
    const r = (i - c) / cols;
    const neighbours = [c > 0 ? i - 1 : -1, c < cols - 1 ? i + 1 : -1, r > 0 ? i - cols : -1, r < rows - 1 ? i + cols : -1];
    for (const j of neighbours) {
      if (j >= 0 && d[j]! > d[i]! + 1) {
        d[j] = d[i]! + 1;
        queue.push(j);
      }
    }
  }
  const cell = (t.cellX + t.cellY) / 2;
  for (let i = 0; i < d.length; i++) {
    const c = i % cols;
    const r = (i - c) / cols;
    t.heights[i] = Math.round((Math.min(d[i]! * cell * 0.012, 14) + Math.sin(c * 0.21) * Math.cos(r * 0.17) * 0.6) * 10) / 10;
  }
}

/** Water surface height at a moment of the run. */
export const waterLevel = (w: World, t: number) => levelAt(w.schedule, t);
