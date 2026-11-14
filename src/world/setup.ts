import type { Bundle } from '../contracts';
import { buildWorld, NEVER, roadDistances, type World } from './build';
import { percentile, timeAtLevel } from './flood';
import { latestSafeDeparture, routeVia } from './route';

/**
 * Bundle → a World that is guaranteed to be FAIR to play on any real map:
 *  1. The flood peak is tuned so you can escape if you act promptly (latest safe departure ≥ MIN_WINDOW),
 *     choosing the most severe flood that is still fair.
 *  2. The neighbour is someone you CAN save if you leave within RESCUE_SLACK seconds.
 */

/** Seconds of packing you can afford and still get out. */
export const MIN_WINDOW = 45;
/** You can still rescue the neighbour if you leave within this many seconds. */
export const RESCUE_SLACK = 25;
/** Seconds to stop and help the neighbour into the car. */
export const PICKUP_SECONDS = 8;

/** Flash floods rise metres, not tens of metres: cap the rise at a believable height. */
export const MAX_RISE = 8;
/** Packing past the last safe moment costs at most this much extra: you start cut off, not already drowned. */
export const LATE_GRACE = 12;

export interface WorldOptions {
  /** Stretch the flood clock (Easy mode uses about 1.8: the water rises more slowly). */
  durationScale?: number;
}

export function prepareWorld(bundle: Bundle, curve?: [number, number][], opts: WorldOptions = {}): World {
  const w = buildWorld(bundle);
  if (curve) w.schedule = { ...w.schedule, curve };
  if (opts.durationScale && opts.durationScale !== 1) w.schedule = { ...w.schedule, duration: w.schedule.duration * opts.durationScale };
  calibrateFlood(w);
  w.latestSafe = latestSafeDeparture(w, w.home, w.shelters.map((s) => s.node)) ?? 0;
  w.neighbour = chooseNeighbour(w, Math.abs(Math.round(bundle.center.lat * 1e4 + bundle.center.lon * 1e4)));
  return w;
}

/** When the car actually leaves, given the time spent packing. */
export function departureTime(w: World, packingSeconds: number): number {
  return Math.max(0, Math.min(packingSeconds, w.latestSafe + LATE_GRACE));
}

function applyPeak(w: World, peak: number) {
  w.schedule = { ...w.schedule, peakLevel: peak };
  for (const e of w.edges) e.blockTime = e.blockLevel >= NEVER ? NEVER : Math.min(NEVER, timeAtLevel(w.schedule, e.blockLevel));
}

function calibrateFlood(w: World) {
  const targets = w.shelters.map((s) => s.node);
  if (!targets.length) return;
  const { startLevel } = w.schedule;
  const levels = w.edges.map((e) => e.blockLevel).filter((l) => l < NEVER);
  // From severe to gentle: keep the first (most severe) flood that is still escapable.
  // Capped at ~60% of streets underwater: beyond that it stops looking like a real flood.
  for (const p of [60, 54, 48, 42, 36, 30, 24, 18, 12, 8]) {
    const peak = Math.min(startLevel + MAX_RISE, Math.max(startLevel + 1, percentile(levels, p)));
    applyPeak(w, peak);
    const latest = latestSafeDeparture(w, w.home, targets);
    if (latest !== null && latest >= MIN_WINDOW) return;
  }
  applyPeak(w, startLevel + 1);
}

function chooseNeighbour(w: World, seed: number): number {
  const targets = w.shelters.map((s) => s.node);
  const fromHome = roadDistances(w.nodes, w.edges, w.home);
  const shelterNodes = new Set(targets);
  const candidates = w.nodes
    .map((n, i) => ({ i, n, d: fromHome[i]! }))
    .filter(({ i, d }) => i !== w.home && !shelterNodes.has(i) && d > 150 && d < 600)
    .sort((a, b) => a.d - b.d);
  // Prefer people in harm's way (their street floods), then anyone reachable.
  const atRisk = candidates.filter(({ n }) => n.arrival < w.schedule.peakLevel);
  for (const pool of [atRisk, candidates]) {
    const feasible = pool.filter(({ i }) => routeVia(w, w.home, i, RESCUE_SLACK, targets, PICKUP_SECONDS) !== null);
    if (feasible.length) return feasible[seed % feasible.length]!.i;
  }
  return -1;
}
