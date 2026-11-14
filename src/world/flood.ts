import type { Terrain } from './geo';

/**
 * Flood model: "priority flood" from the water sources.
 *
 * For every grid cell we precompute its ARRIVAL LEVEL: the lowest water surface height at which
 * water from a source can reach it. That is the minimax over all paths from a source of the highest
 * ground crossed on the way (water has to spill over every ridge between the river and you).
 * Computed once with a Dijkstra-style sweep, O(N log N).
 *
 * Then at any moment with water surface `level`:
 *   flooded(cell)  ⇔ arrival(cell) ≤ level
 *   depth(cell)    = level − ground(cell)   (when flooded)
 * This captures what makes real floods deadly and unintuitive: low streets fill first, but a
 * low street behind a ridge stays dry until the ridge is overtopped, and then fills fast.
 */

/** Min-heap of (key, index) pairs, keyed by float. */
export class MinHeap {
  private keys: number[] = [];
  private vals: number[] = [];

  get size() {
    return this.keys.length;
  }

  push(key: number, val: number) {
    const k = this.keys;
    const v = this.vals;
    let i = k.length;
    k.push(key);
    v.push(val);
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (k[p]! <= key) break;
      k[i] = k[p]!;
      v[i] = v[p]!;
      i = p;
    }
    k[i] = key;
    v[i] = val;
  }

  pop(): [number, number] {
    const k = this.keys;
    const v = this.vals;
    const topK = k[0]!;
    const topV = v[0]!;
    const lastK = k.pop()!;
    const lastV = v.pop()!;
    const n = k.length;
    if (n > 0) {
      let i = 0;
      for (;;) {
        const l = 2 * i + 1;
        if (l >= n) break;
        const r = l + 1;
        const c = r < n && k[r]! < k[l]! ? r : l;
        if (k[c]! >= lastK) break;
        k[i] = k[c]!;
        v[i] = v[c]!;
        i = c;
      }
      k[i] = lastK;
      v[i] = lastV;
    }
    return [topK, topV];
  }
}

/** Arrival level per cell. Cells unreachable from any source get +Infinity (never flood). */
export function arrivalLevels(t: Terrain, sources: ArrayLike<number> /* cell indices */): Float32Array {
  const n = t.cols * t.rows;
  const arrival = new Float32Array(n).fill(Infinity);
  const done = new Uint8Array(n);
  const heap = new MinHeap();
  for (let s = 0; s < sources.length; s++) {
    const i = sources[s]!;
    arrival[i] = t.heights[i]!;
    heap.push(arrival[i]!, i);
  }
  const { cols, rows, heights } = t;
  while (heap.size) {
    const [level, i] = heap.pop();
    if (done[i]) continue;
    done[i] = 1;
    const c = i % cols;
    const r = (i - c) / cols;
    // 8-connected: water slips diagonally between buildings too.
    for (let dr = -1; dr <= 1; dr++) {
      const rr = r + dr;
      if (rr < 0 || rr >= rows) continue;
      for (let dc = -1; dc <= 1; dc++) {
        if (!dr && !dc) continue;
        const cc = c + dc;
        if (cc < 0 || cc >= cols) continue;
        const j = rr * cols + cc;
        if (done[j]) continue;
        const a = Math.max(level, heights[j]!);
        if (a < arrival[j]!) {
          arrival[j] = a;
          heap.push(a, j);
        }
      }
    }
  }
  return arrival;
}

/** How the water surface rises over a run. */
export interface FloodSchedule {
  /** Water surface at t = 0 (normal river level). */
  startLevel: number;
  /** Water surface at t = duration (the flood peak). */
  peakLevel: number;
  /** Seconds from the warning to the peak. */
  duration: number;
  /** Optional real gauge shape: [time 0..1, level 0..1], non-decreasing, from 0 to 1. Default: smoothstep. */
  curve?: [number, number][];
}

/** A measured water-level series ([minutes, 0..1 relative to the event's crest]) → a rising 0..1 curve up to the crest. */
export function curveFromGauge(points: [number, number][]): [number, number][] | undefined {
  if (points.length < 4) return undefined;
  let peak = 0;
  for (let i = 1; i < points.length; i++) if (points[i]![1] > points[peak]![1]) peak = i;
  const rise = points.slice(0, peak + 1);
  const t0 = rise[0]![0];
  const t1 = rise[rise.length - 1]![0];
  const y0 = rise[0]![1];
  const y1 = rise[rise.length - 1]![1];
  if (rise.length < 3 || t1 <= t0 || y1 <= y0) return undefined;
  let run = 0;
  return rise.map(([t, y]) => {
    run = Math.max(run, (y - y0) / (y1 - y0)); // running maximum keeps it monotonic
    return [(t - t0) / (t1 - t0), run] as [number, number];
  });
}

/** Shape of the rise: 0..1 time → 0..1 fraction of the way to the peak. */
function shape(s: FloodSchedule, k: number): number {
  const c = s.curve;
  if (!c) return k * k * (3 - 2 * k);
  let i = 1;
  while (i < c.length - 1 && c[i]![0] < k) i++;
  const [ta, ya] = c[i - 1]!;
  const [tb, yb] = c[i]!;
  return tb <= ta ? yb : ya + ((yb - ya) * (k - ta)) / (tb - ta);
}

/** Flash-flood shape: slow at first, a surge in the middle, levelling off near the peak (smoothstep, or a real gauge curve). */
export function levelAt(s: FloodSchedule, t: number): number {
  const k = Math.min(1, Math.max(0, t / s.duration));
  return s.startLevel + (s.peakLevel - s.startLevel) * shape(s, k);
}

/** Inverse of `levelAt`: the time the water surface reaches `level` (Infinity if never). */
export function timeAtLevel(s: FloodSchedule, level: number): number {
  if (level <= s.startLevel) return 0;
  if (level > s.peakLevel) return Infinity;
  const target = (level - s.startLevel) / (s.peakLevel - s.startLevel);
  // The shape is monotonic on [0,1]: bisect.
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2;
    if (shape(s, mid) < target) lo = mid;
    else hi = mid;
  }
  return ((lo + hi) / 2) * s.duration;
}

/** Water depth at a point given its ground height and arrival level (0 when dry). */
export function depthAt(ground: number, arrival: number, level: number): number {
  return arrival <= level ? Math.max(0, level - ground) : 0;
}

export function percentile(values: number[], p: number): number {
  const finite = values.filter(Number.isFinite).sort((a, b) => a - b);
  if (!finite.length) return 0;
  const i = Math.min(finite.length - 1, Math.max(0, Math.round((p / 100) * (finite.length - 1))));
  return finite[i]!;
}
