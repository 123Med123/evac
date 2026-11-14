import { NEVER, type World } from './build';
import { MinHeap } from './flood';

/**
 * Time-aware routing: a road can only be used if you finish driving it before it floods.
 * (Earliest-arrival Dijkstra; valid because waiting never makes a road MORE passable.)
 */

/** Average evacuation driving speed through a neighbourhood, m/s (≈ 40 km/h / 25 mph). */
export const DRIVE_SPEED = 11;

export interface Route {
  /** Node indices from start to target. */
  nodes: number[];
  edges: number[];
  /** Seconds after the warning when the target is reached. */
  arrive: number;
  target: number;
  length: number;
}

export function earliestArrival(w: World, from: number, depart: number, speed = DRIVE_SPEED): { time: Float64Array; via: Int32Array } {
  const time = new Float64Array(w.nodes.length).fill(Infinity);
  const via = new Int32Array(w.nodes.length).fill(-1);
  time[from] = depart;
  const heap = new MinHeap();
  heap.push(depart, from);
  while (heap.size) {
    const [t, u] = heap.pop();
    if (t > time[u]!) continue;
    for (const ei of w.nodes[u]!.edges) {
      const e = w.edges[ei]!;
      const v = e.a === u ? e.b : e.a;
      const done = t + e.length / speed;
      if (e.blockTime < NEVER && done >= e.blockTime) continue; // the water closes this road before you get through
      if (done < time[v]!) {
        time[v] = done;
        via[v] = ei;
        heap.push(done, v);
      }
    }
  }
  return { time, via };
}

function trace(w: World, via: Int32Array, from: number, to: number): { nodes: number[]; edges: number[]; length: number } {
  const nodes = [to];
  const edges: number[] = [];
  let length = 0;
  let cur = to;
  while (cur !== from) {
    const ei = via[cur]!;
    if (ei < 0) break;
    const e = w.edges[ei]!;
    edges.push(ei);
    length += e.length;
    cur = e.a === cur ? e.b : e.a;
    nodes.push(cur);
  }
  return { nodes: nodes.reverse(), edges: edges.reverse(), length };
}

/** The quickest way to whichever target is reachable soonest (null if the water has cut you off). */
export function bestRoute(w: World, from: number, depart: number, targets: number[], speed = DRIVE_SPEED): Route | null {
  const { time, via } = earliestArrival(w, from, depart, speed);
  let best = -1;
  for (const t of targets) if (Number.isFinite(time[t]!) && (best === -1 || time[t]! < time[best]!)) best = t;
  if (best === -1) return null;
  return { ...trace(w, via, from, best), arrive: time[best]!, target: best };
}

/** Route through a waypoint (e.g. picking up the neighbour), then on to safety. */
export function routeVia(w: World, from: number, waypoint: number, depart: number, targets: number[], stopSeconds: number, speed = DRIVE_SPEED): Route | null {
  const leg1 = bestRoute(w, from, depart, [waypoint], speed);
  if (!leg1) return null;
  const leg2 = bestRoute(w, waypoint, leg1.arrive + stopSeconds, targets, speed);
  if (!leg2) return null;
  return {
    nodes: [...leg1.nodes, ...leg2.nodes.slice(1)],
    edges: [...leg1.edges, ...leg2.edges],
    arrive: leg2.arrive,
    target: leg2.target,
    length: leg1.length + leg2.length,
  };
}

/** The latest you could leave and still reach safety (binary search on departure time). */
export function latestSafeDeparture(w: World, from: number, targets: number[], speed = DRIVE_SPEED): number | null {
  if (!bestRoute(w, from, 0, targets, speed)) return null;
  let lo = 0;
  let hi = w.schedule.duration;
  if (bestRoute(w, from, hi, targets, speed)) return hi;
  for (let i = 0; i < 20; i++) {
    const mid = (lo + hi) / 2;
    if (bestRoute(w, from, mid, targets, speed)) lo = mid;
    else hi = mid;
  }
  return lo;
}

/** Polyline of a route in local metres, following the real road geometry. */
export function routePolyline(w: World, r: Route): [number, number][] {
  const out: [number, number][] = [];
  r.edges.forEach((ei, k) => {
    const e = w.edges[ei]!;
    const pts = e.a === r.nodes[k] ? e.points : [...e.points].reverse();
    out.push(...(k === 0 ? pts : pts.slice(1)));
  });
  return out;
}
