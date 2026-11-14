import { NEVER, type World, type XY } from './build';

/**
 * Where the street props go (trees, streetlights, shelters, barricades). Pure data, no three.js, so the
 * renderer (which draws them) and the driving code (which makes them solid) share ONE plan and can never
 * disagree. Deterministic: the same town always gets the same props.
 */

export interface Obstacle {
  x: number;
  y: number;
  /** Collision radius in metres. */
  r: number;
  /** Only solid once the flood level reaches this (barricades appear as water closes a street). */
  level?: number;
}

export interface PropPlan {
  shelters: { x: number; y: number; yaw: number }[];
  sandbags: { x: number; y: number; yaw: number }[];
  trees: { x: number; y: number; yaw: number; scale: number; kind: 'tree_a' | 'tree_b' | 'tree_palm' | 'tree_neem' }[];
  vehicles: { x: number; y: number; yaw: number; kind: VehicleKind }[];
  animals: { x: number; y: number; yaw: number; kind: 'cow' | 'dog' }[];
  signals: { x: number; y: number; yaw: number }[];
  bushes: { x: number; y: number; yaw: number; scale: number }[];
  reeds: { x: number; y: number; yaw: number }[];
  /** Which person model waits at the neighbour beacon. */
  personVariant: string;
  lights: { x: number; y: number; yaw: number }[];
  barricades: { x: number; y: number; yaw: number; level: number }[];
  obstacles: Obstacle[];
}

export type VehicleKind = 'auto_rickshaw' | 'taxi' | 'ambulance' | 'truck' | 'bus';

const ROAD_W: Record<string, number> = { motorway: 14, trunk: 12, primary: 10, secondary: 9, tertiary: 8, residential: 6.5, unclassified: 6, living_street: 5, service: 4 };

const cache = new WeakMap<World, PropPlan>();

function rng(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function inside(p: XY, poly: XY[]): boolean {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i]!;
    const [xj, yj] = poly[j]!;
    if (yi > p[1] !== yj > p[1] && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}

/** World direction (east, north) of a model whose long axis was rotated by `yaw` about the vertical. */
const along = (yaw: number): [number, number] => [Math.cos(yaw), Math.sin(yaw)];

export function planProps(w: World): PropPlan {
  const hit = cache.get(w);
  if (hit) return hit;
  const rand = rng(w.nodes.length * 7919 + w.edges.length);
  const plan: PropPlan = { shelters: [], sandbags: [], trees: [], lights: [], barricades: [], obstacles: [], vehicles: [], animals: [], signals: [], bushes: [], reeds: [], personVariant: 'person' };

  // Shelters, with sandbags beside them. Solid: three circles along the building's long axis.
  for (const s of w.shelters) {
    const yaw = 0.3;
    const sx = s.x + 9;
    const sy = s.y + 6;
    plan.shelters.push({ x: sx, y: sy, yaw });
    plan.sandbags.push({ x: s.x + 9, y: s.y + 1, yaw });
    const [dx, dy] = along(yaw);
    for (const k of [-2.2, 0, 2.2]) plan.obstacles.push({ x: sx + dx * k, y: sy + dy * k, r: 2.3 });
    plan.obstacles.push({ x: s.x + 9, y: s.y + 1, r: 1.3 });
  }

  // Trees in the parks (solid trunks).
  for (const poly of w.parks) {
    if (poly.length < 3 || plan.trees.length >= 70) continue;
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const [x, y] of poly) {
      minX = Math.min(minX, x); maxX = Math.max(maxX, x);
      minY = Math.min(minY, y); maxY = Math.max(maxY, y);
    }
    const want = Math.min(14, Math.max(2, Math.round(((maxX - minX) * (maxY - minY)) / 900)));
    for (let k = 0, tries = 0; k < want && tries < want * 12 && plan.trees.length < 70; tries++) {
      const p: XY = [minX + rand() * (maxX - minX), minY + rand() * (maxY - minY)];
      if (!inside(p, poly)) continue;
      const r = rand();
      const kind = w.country === 'IN' ? (r < 0.4 ? 'tree_neem' : r < 0.65 ? 'tree_palm' : r < 0.83 ? 'tree_a' : 'tree_b') : r < 0.5 ? 'tree_a' : 'tree_b';
      const yaw = rand() * Math.PI * 2;
      const scale = 0.8 + rand() * 0.5;
      plan.trees.push({ x: p[0], y: p[1], yaw, scale, kind });
      plan.obstacles.push({ x: p[0], y: p[1], r: 0.6 * scale });
      k++;
    }
  }

  // Streetlights about every 70 m along the longer roads, just off the carriageway (solid poles).
  for (const e of w.edges) {
    if (plan.lights.length >= 70 || e.length < 40 || e.kind === 'service') continue;
    let next = rand() * 40;
    let travelled = 0;
    for (let i = 1; i < e.points.length && plan.lights.length < 70; i++) {
      const [ax, ay] = e.points[i - 1]!;
      const [bx, by] = e.points[i]!;
      const seg = Math.hypot(bx - ax, by - ay);
      if (seg < 1e-3) continue;
      const dx = (bx - ax) / seg;
      const dy = (by - ay) / seg;
      while (next - travelled < seg && plan.lights.length < 70) {
        const d = next - travelled;
        const side = plan.lights.length % 2 ? 1 : -1;
        const x = ax + dx * d - dy * 5.5 * side;
        const y = ay + dy * d + dx * 5.5 * side;
        plan.lights.push({ x, y, yaw: Math.atan2(dx, dy) + (side > 0 ? Math.PI : 0) });
        plan.obstacles.push({ x, y, r: 0.35 });
        next += 70;
      }
      travelled += seg;
    }
  }

  // "Road closed" barricades where water closes a street: a short wall across the road, solid once they appear.
  let blocked = 0;
  for (const e of w.edges) {
    if (blocked >= 24 || e.blockLevel >= NEVER || e.length < 25 || e.points.length < 2) continue;
    const mid = Math.floor(e.points.length / 2);
    const [px, py] = e.points[mid]!;
    const [qx, qy] = e.points[Math.min(mid + 1, e.points.length - 1)]!;
    const [rx, ry] = e.points[Math.max(mid - 1, 0)]!;
    const yaw = Math.atan2(qx - rx, qy - ry) + Math.PI / 2;
    plan.barricades.push({ x: px, y: py, yaw, level: e.blockLevel });
    const [dx, dy] = along(yaw);
    for (const k of [-1.1, 0, 1.1]) plan.obstacles.push({ x: px + dx * k, y: py + dy * k, r: 0.9, level: e.blockLevel - 0.1 });
    blocked++;
  }


  // ---- Extra street life (Friend A's round 5 models). Appended after everything above so earlier layouts are unchanged.
  const home = w.nodes[w.home];
  const clearOfStart = (x: number, y: number) =>
    (!home || Math.hypot(x - home.x, y - home.y) > 25) && w.shelters.every((s) => Math.hypot(x - s.x, y - s.y) > 20);
  // Point and direction at distance s along a road.
  const onEdge = (pts: XY[], s: number) => {
    let rest = s;
    for (let i = 1; i < pts.length; i++) {
      const [ax, ay] = pts[i - 1]!;
      const [bx, by] = pts[i]!;
      const len = Math.hypot(bx - ax, by - ay);
      if (rest <= len || i === pts.length - 1) {
        const k = len > 0 ? Math.min(1, rest / len) : 0;
        return { x: ax + (bx - ax) * k, y: ay + (by - ay) * k, dx: len > 0 ? (bx - ax) / len : 1, dy: len > 0 ? (by - ay) / len : 0 };
      }
      rest -= len;
    }
    return { x: pts[0]![0], y: pts[0]![1], dx: 1, dy: 0 };
  };
  const roads = w.edges.filter((e) => !e.bridge && e.length >= 30 && (ROAD_W[e.kind] ?? 6) >= 6);
  const india = w.country === 'IN';

  // Parked vehicles along the kerb (solid; the road stays passable beside them).
  const vehiclePool: VehicleKind[] = india ? ['auto_rickshaw', 'auto_rickshaw', 'taxi', 'truck', 'bus', 'taxi', 'auto_rickshaw'] : ['taxi', 'truck', 'bus', 'taxi', 'ambulance', 'truck'];
  const lengths: Record<VehicleKind, { gaps: number[]; r: number }> = {
    auto_rickshaw: { gaps: [0], r: 1.15 },
    taxi: { gaps: [-0.9, 0.9], r: 1.05 },
    ambulance: { gaps: [-2, 0, 2], r: 1.15 },
    truck: { gaps: [-2.4, 0, 2.4], r: 1.35 },
    bus: { gaps: [-4.8, -2.4, 0, 2.4, 4.8], r: 1.35 },
  };
  for (let tries = 0; tries < 400 && plan.vehicles.length < 36 && roads.length; tries++) {
    const e = roads[Math.floor(rand() * roads.length)]!;
    const p = onEdge(e.points, 10 + rand() * Math.max(1, e.length - 20));
    const width = ROAD_W[e.kind] ?? 6;
    const side = rand() < 0.5 ? 1 : -1;
    const kind = vehiclePool[Math.floor(rand() * vehiclePool.length)]!;
    // Park half on the kerb: the lane down the middle of the road must always stay free for a car (half-width ~1 m,
    // plus margin), so the centreline is never blocked (the self-steering Easy mode follows it).
    const off = Math.max(lengths[kind].r + 1.5, width / 2 - 0.3);
    const x = p.x - p.dy * off * side;
    const y = p.y + p.dx * off * side;
    if (!clearOfStart(x, y) || plan.vehicles.some((v) => Math.hypot(v.x - x, v.y - y) < 14)) continue;
    plan.vehicles.push({ kind, x, y, yaw: Math.atan2(-p.dx, p.dy) + (rand() < 0.5 ? 0 : Math.PI) });
    for (const gap of lengths[kind].gaps) plan.obstacles.push({ x: x + p.dx * gap, y: y + p.dy * gap, r: lengths[kind].r });
  }

  // Street animals at the road edge: dogs everywhere, cows on Indian streets (solid; the road stays open).
  const animalKinds: ('cow' | 'dog')[] = india ? ['cow', 'dog', 'cow', 'dog', 'dog'] : ['dog'];
  for (let tries = 0, want = india ? 12 : 5; tries < 300 && plan.animals.length < want && roads.length; tries++) {
    const e = roads[Math.floor(rand() * roads.length)]!;
    const p = onEdge(e.points, 8 + rand() * Math.max(1, e.length - 16));
    const kind = animalKinds[Math.floor(rand() * animalKinds.length)]!;
    const side = rand() < 0.5 ? 1 : -1;
    const off = Math.max((kind === 'cow' ? 0.95 : 0.45) + 1.5, (ROAD_W[e.kind] ?? 6) / 2 - 0.5);
    const x = p.x - p.dy * off * side;
    const y = p.y + p.dx * off * side;
    if (!clearOfStart(x, y) || plan.vehicles.some((v) => Math.hypot(v.x - x, v.y - y) < 6) || plan.animals.some((a) => Math.hypot(a.x - x, a.y - y) < 12)) continue;
    plan.animals.push({ kind, x, y, yaw: Math.atan2(-p.dx, p.dy) + (rand() * 0.8 - 0.4) });
    plan.obstacles.push({ x, y, r: kind === 'cow' ? 0.95 : 0.45 });
  }

  // Traffic lights at busy junctions on bigger roads (solid poles).
  for (let n = 0; n < w.nodes.length && plan.signals.length < 14; n++) {
    const node = w.nodes[n]!;
    if (node.edges.length < 3 || n === w.home || !clearOfStart(node.x, node.y)) continue;
    const widest = Math.max(...node.edges.map((ei) => ROAD_W[w.edges[ei]!.kind] ?? 6));
    if (widest < 8 || rand() < 0.35) continue;
    const e = w.edges[node.edges[0]!]!;
    const pts = e.a === n ? e.points : [...e.points].reverse();
    const [bx, by] = pts[Math.min(1, pts.length - 1)]!;
    const len = Math.hypot(bx - node.x, by - node.y) || 1;
    const dx = (bx - node.x) / len;
    const dy = (by - node.y) / len;
    const x = node.x + dx * 6 - dy * (widest / 2 + 1);
    const y = node.y + dy * 6 + dx * (widest / 2 + 1);
    plan.signals.push({ x, y, yaw: Math.atan2(dx, dy) });
    plan.obstacles.push({ x, y, r: 0.35 });
  }

  // Bushes in the parks, reeds along the water.
  for (const poly of w.parks) {
    if (poly.length < 3 || plan.bushes.length >= 60) continue;
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const [x, y] of poly) {
      minX = Math.min(minX, x); maxX = Math.max(maxX, x);
      minY = Math.min(minY, y); maxY = Math.max(maxY, y);
    }
    for (let k = 0, tries = 0; k < 6 && tries < 40 && plan.bushes.length < 60; tries++) {
      const p: XY = [minX + rand() * (maxX - minX), minY + rand() * (maxY - minY)];
      if (!inside(p, poly)) continue;
      plan.bushes.push({ x: p[0], y: p[1], yaw: rand() * Math.PI * 2, scale: 0.8 + rand() * 0.6 });
      k++;
    }
  }
  for (const line of w.waterLines) {
    for (let i = 1; i < line.length && plan.reeds.length < 40; i += 2) {
      const [ax, ay] = line[i - 1]!;
      const [bx, by] = line[i]!;
      const len = Math.hypot(bx - ax, by - ay);
      if (len < 6) continue;
      const side = rand() < 0.5 ? 1 : -1;
      plan.reeds.push({ x: (ax + bx) / 2 - ((by - ay) / len) * 2.2 * side, y: (ay + by) / 2 + ((bx - ax) / len) * 2.2 * side, yaw: rand() * Math.PI * 2 });
    }
  }

  // Who is waiting to be rescued: a different person for each town.
  const people = ['person', 'person_blue', 'person_green', 'person_red', 'person_child', 'person_elder'] as const;
  plan.personVariant = people[(Math.abs(w.neighbour) * 31 + w.nodes.length) % people.length]!;

  cache.set(w, plan);
  return plan;
}
