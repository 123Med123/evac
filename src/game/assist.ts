import type { World, XY } from '../world/build';
import { bestRoute, routePolyline } from '../world/route';
import { levelAt } from '../world/flood';
import { carHits, freeIndex, waterDepthAt, type DriveInput, type DriveState } from './drive';

/**
 * Easy mode driving help: the car steers itself along a safe road route (one that avoids floodwater at the
 * time it arrives), slows for corners and for water, and stops to pick people up. The player only decides
 * WHEN to go and WHEN to stop. Pure logic (no DOM): it turns a player's input into the input the normal
 * driving code understands, so every other rule (flooding, damage, missions, scoring) stays identical.
 *
 *  - 'steer': the player controls go / stop (hold a key, or the big GO button which latches); steering is automatic.
 *  - 'auto' : the car also goes by itself; it stops only for pickups and arrivals, then carries on.
 */

export type Arrow = 'straight' | 'left' | 'right' | 'arrive' | 'stop' | 'none';

export interface AssistOptions {
  mode: 'steer' | 'auto';
  /** Top speed in metres per second (Easy mode is slower than the 15 m/s of Standard). */
  speedCap: number;
  /** Multiplier on all damage (water and crashes). */
  damageScale: number;
  /** Multiplier on mission deadlines (more time to rescue people). */
  deadlineScale: number;
}

export interface AssistState extends AssistOptions {
  /** Keep going without holding a key (latched by the GO button, cleared by STOP). */
  cruise: boolean;
  path: XY[] | null;
  cum: number[];
  pathAt: number;
  pathTarget: number;
  /** What to show the player right now. */
  arrow: Arrow;
  distanceM: number;
  target: 'neighbour' | 'shelter' | 'none';
  /** True while heading for the person who needs a ride (false when no safe road reaches them and we head for safety). */
  chasing: boolean;
  /** True when we are waiting for the player to press GO again (after a pickup or arrival). */
  waiting: boolean;
  stuckFor: number;
  reverseFor: number;
  /** Which way the wheel is turned while backing out (alternates each attempt). */
  reverseDir: number;
  /** Position check used to notice a car that is being told to go but is not getting anywhere. */
  probe: { x: number; y: number; t: number };
  /** Obstacle avoidance: the steering chosen last time and when. */
  avoid: { t: number; steer: number };
}

export const EASY_ASSIST: AssistOptions = { mode: 'steer', speedCap: 8, damageScale: 0.35, deadlineScale: 2 };

export function newAssist(opts: Partial<AssistOptions> = {}): AssistState {
  const o = { ...EASY_ASSIST, ...opts };
  return {
    ...o,
    cruise: o.mode === 'auto',
    path: null,
    cum: [],
    pathAt: -99,
    pathTarget: -2,
    arrow: 'none',
    distanceM: 0,
    target: 'none',
    chasing: false,
    waiting: false,
    stuckFor: 0,
    reverseFor: 0,
    reverseDir: 1,
    probe: { x: 0, y: 0, t: -99 },
    avoid: { t: -99, steer: 0 },
  };
}

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

function cumulative(path: XY[]): number[] {
  const cum = [0];
  for (let i = 1; i < path.length; i++) cum.push(cum[i - 1]! + Math.hypot(path[i]![0] - path[i - 1]![0], path[i]![1] - path[i - 1]![1]));
  return cum;
}

/** Distance along the path of the point closest to (x, y). */
function progressOnPath(path: XY[], cum: number[], x: number, y: number): number {
  let best = 0;
  let bd = Infinity;
  for (let i = 1; i < path.length; i++) {
    const [ax, ay] = path[i - 1]!;
    const [bx, by] = path[i]!;
    const dx = bx - ax;
    const dy = by - ay;
    const len2 = dx * dx + dy * dy;
    const t = len2 > 0 ? clamp(((x - ax) * dx + (y - ay) * dy) / len2, 0, 1) : 0;
    const px = ax + dx * t;
    const py = ay + dy * t;
    const d = (px - x) * (px - x) + (py - y) * (py - y);
    if (d < bd) {
      bd = d;
      best = cum[i - 1]! + t * Math.sqrt(len2);
    }
  }
  return best;
}

/** Point and direction at distance s along the path. */
function pathAt(path: XY[], cum: number[], s: number): { x: number; y: number; h: number } {
  const total = cum[cum.length - 1]!;
  const d = clamp(s, 0, total);
  let i = 1;
  while (i < path.length - 1 && cum[i]! < d) i++;
  const [ax, ay] = path[i - 1]!;
  const [bx, by] = path[i]!;
  const seg = cum[i]! - cum[i - 1]! || 1;
  const t = clamp((d - cum[i - 1]!) / seg, 0, 1);
  return { x: ax + (bx - ax) * t, y: ay + (by - ay) * t, h: Math.atan2(by - ay, bx - ax) };
}

/** The point on any road closest to (x, y), and which road segment it is on. */
function nearestRoadPoint(w: World, x: number, y: number): { ei: number; i: number; qx: number; qy: number } | null {
  let best: { ei: number; i: number; qx: number; qy: number; d: number } | null = null;
  for (let ei = 0; ei < w.edges.length; ei++) {
    const pts = w.edges[ei]!.points;
    for (let i = 1; i < pts.length; i++) {
      const [ax, ay] = pts[i - 1]!;
      const [bx, by] = pts[i]!;
      const dx = bx - ax;
      const dy = by - ay;
      const len2 = dx * dx + dy * dy;
      const t = len2 > 0 ? clamp(((x - ax) * dx + (y - ay) * dy) / len2, 0, 1) : 0;
      const qx = ax + dx * t;
      const qy = ay + dy * t;
      const d = Math.hypot(qx - x, qy - y);
      if (!best || d < best.d) best = { ei, i, qx, qy, d };
    }
  }
  return best;
}

const polyLength = (p: XY[]): number => p.reduce((s, q, k) => (k ? s + Math.hypot(q[0] - p[k - 1]![0], q[1] - p[k - 1]![1]) : 0), 0);

/**
 * A route from where the car is to the nearest of the target nodes, as a path that follows the REAL road
 * shape. The car is somewhere along a road: we follow that road to either of its ends (preferring the end
 * the car is already facing, so it never needs a U-turn it does not have to make) and from there take the
 * safest route (the one that avoids water at the time it gets there).
 */
function planRoute(w: World, st: DriveState, targets: number[], speed: number): XY[] | null {
  if (!targets.length) return null;
  const hit = nearestRoadPoint(w, st.x, st.y);
  if (!hit) return null;
  const e = w.edges[hit.ei]!;
  const pts = e.points;
  const q: XY = [hit.qx, hit.qy];
  const segDir = Math.atan2(pts[hit.i]![1] - pts[hit.i - 1]![1], pts[hit.i]![0] - pts[hit.i - 1]![0]);
  const options: { poly: XY[]; node: number; dir: number }[] = [
    { poly: [q, ...pts.slice(hit.i)], node: e.b, dir: segDir }, // along the road toward its far end
    { poly: [q, ...pts.slice(0, hit.i).reverse()], node: e.a, dir: segDir + Math.PI }, // the other way
  ];
  let best: { poly: XY[]; score: number } | null = null;
  for (const o of options) {
    const r = bestRoute(w, o.node, st.time + polyLength(o.poly) / speed, targets, speed);
    if (!r) continue;
    const uTurn = Math.abs(wrap(o.dir - st.heading)) > 1.9 ? 14 : 0; // would have to turn right around
    const score = r.arrive + uTurn;
    if (!best || score < best.score) {
      const poly = [...o.poly, ...routePolyline(w, r).slice(1)];
      // Some shelters stand well back from the nearest road: finish the last stretch across the forecourt.
      const sh = w.shelters.find((x) => x.node === r.target);
      const end = poly[poly.length - 1]!;
      if (sh && Math.hypot(sh.x - end[0], sh.y - end[1]) > 20) poly.push([sh.x, sh.y]);
      best = { poly, score };
    }
  }
  if (!best) return null;
  const path: XY[] = [[st.x, st.y], ...best.poly];
  return path.length >= 2 ? path : null;
}

/**
 * Would the car, holding this steering for the next ~1.6 s at about this speed, hit a wall, tree or pole?
 * A small look-ahead that follows the same turning rule as the real car.
 */
function clearAhead(w: World, st: DriveState, steer: number, v: number): boolean {
  const ix = freeIndex(w);
  const level = levelAt(w.schedule, st.time);
  let x = st.x;
  let y = st.y;
  let h = st.heading;
  const grip = Math.min(1, v / 6) * (1 - 0.4 * Math.min(1, v / 15));
  for (let i = 0; i < 14; i++) {
    h += steer * 1.9 * grip * 0.12;
    x += Math.cos(h) * v * 0.12;
    y += Math.sin(h) * v * 0.12;
    if (carHits(w, ix, x, y, h, level)) return false;
  }
  return true;
}

/** The steering closest to what we want that does not lead into something solid. */
function avoidObstacles(w: World, st: DriveState, a: AssistState, want: number): number {
  if (st.time - a.avoid.t < 0.12) return a.avoid.steer;
  const v = Math.max(Math.abs(st.speed), 3.5);
  let pick = want;
  if (!clearAhead(w, st, want, v)) {
    const tries = [0.25, -0.25, 0.5, -0.5, 0.8, -0.8, 1, -1].map((d) => clamp(want + d, -1, 1)).sort((p, q) => Math.abs(p - want) - Math.abs(q - want));
    pick = tries.find((c) => clearAhead(w, st, c, v)) ?? want;
  }
  a.avoid = { t: st.time, steer: pick };
  return pick;
}

/** The input to feed the normal driving code this step, given what the player pressed. */
export function assistStep(w: World, st: DriveState, input: DriveInput, dt: number): DriveInput {
  const a = st.assist!;
  const m = st.mission;
  const wantNeighbour = !!m && !m.aboard;
  a.target = wantNeighbour ? 'neighbour' : w.shelters.length ? 'shelter' : 'none';

  // Player intent: holding go, or the latched GO button. Stop (brake) always cancels the latch.
  if (input.brake) a.cruise = false;
  if (input.throttle) a.waiting = false;
  const goButton = input.throttle || a.cruise;
  if (goButton && a.waiting && a.mode === 'steer') a.waiting = false;

  // Plan (or refresh) the route about every second and a half, or when the destination changes.
  const targetKey = wantNeighbour ? m!.node : -1;
  if (!a.path || st.time - a.pathAt > 1.5 || a.pathTarget !== targetKey) {
    const shelterNodes = w.shelters.map((s) => s.node);
    // Try the person first; if no safe road reaches them right now, go to safety instead of waiting forever.
    let chasing = wantNeighbour;
    const sp = a.speedCap * 0.75;
    let planned = wantNeighbour ? planRoute(w, st, [m!.node], sp) : planRoute(w, st, shelterNodes, sp);
    if (planned && wantNeighbour) {
      // Do not fetch someone from a street that will be under water by the time we get there and wait for them.
      const nd = w.nodes[m!.node]!;
      const eta = st.time + polyLength(planned) / sp + 12;
      if (waterDepthAt(w, nd.x, nd.y, eta) > 0.2) planned = null;
    }
    if (!planned && wantNeighbour && shelterNodes.length) {
      planned = planRoute(w, st, shelterNodes, a.speedCap * 0.75);
      chasing = false;
    }
    a.pathAt = st.time;
    a.pathTarget = targetKey;
    a.chasing = chasing;
    a.path = planned;
    a.cum = planned ? cumulative(planned) : [];
  }
  const chasing = a.chasing;
  a.target = chasing ? 'neighbour' : w.shelters.length ? 'shelter' : 'none';

  const eff: DriveInput = { ...input, throttle: false, brake: false, left: false, right: false, uturn: false };
  if (!a.path) {
    // No safe road right now: stay put and say so.
    a.arrow = 'stop';
    a.distanceM = 0;
    if (st.speed > 0.3) eff.brake = true;
    return eff;
  }

  const total = a.cum[a.cum.length - 1]!;
  const s0 = progressOnPath(a.path, a.cum, st.x, st.y);
  const remaining = Math.max(0, total - s0);
  a.distanceM = remaining;

  // Steer toward a point a little way ahead (further when going faster).
  const look = clamp(6 + Math.abs(st.speed) * 0.9, 6, 16);
  const ahead = pathAt(a.path, a.cum, s0 + look);
  const desired = Math.atan2(ahead.y - st.y, ahead.x - st.x);
  eff.steer = avoidObstacles(w, st, a, clamp(wrap(desired - st.heading) * 1.8, -1, 1));

  // How sharp is the road bend coming up (shown as an arrow, and slows the car)?
  const h1 = pathAt(a.path, a.cum, s0 + 4).h;
  const h2 = pathAt(a.path, a.cum, s0 + 22).h;
  const bend = wrap(h2 - h1);

  // Speed we would like right now.
  let cmd = a.speedCap * (1 - 0.35 * Math.min(1, Math.abs(bend) / 1.2));
  const stopRadius = chasing ? 11 : 0;
  if (chasing) {
    if (remaining < 40) cmd = Math.min(cmd, 2 + remaining * 0.12);
    if (remaining < stopRadius) cmd = 0;
  } else if (remaining < 40) {
    // Heading for a shelter: ease off and stop once inside it (people there are safe).
    cmd = Math.min(cmd, 2 + remaining * 0.12);
    const inside = w.shelters.some((sh) => Math.hypot(sh.x - st.x, sh.y - st.y) < 20);
    cmd = inside ? 0 : Math.max(cmd, 2); // keep creeping until actually inside the shelter's area
  }
  const wantsToGo = a.mode === 'auto' ? !a.waiting : goButton;

  // Unstick: if we have been told to go but are not moving, back up a little and try again.
  if (!wantsToGo || cmd <= 0.5 || a.reverseFor > 0 || a.probe.t < 0 || st.time - a.probe.t > 3) {
    a.probe = { x: st.x, y: st.y, t: st.time };
    a.stuckFor = 0;
  } else if (st.time - a.probe.t >= 1.6) {
    // Told to go for 1.6 s yet moved less than a metre: wedged against something.
    if (Math.hypot(st.x - a.probe.x, st.y - a.probe.y) < 1) a.stuckFor = 2;
    a.probe = { x: st.x, y: st.y, t: st.time };
  }
  if (a.stuckFor > 1.4 && a.reverseFor <= 0) {
    a.reverseFor = 1.7;
    a.reverseDir = -a.reverseDir;
    a.stuckFor = 0;
  }
  if (a.reverseFor > 0) {
    a.reverseFor -= dt;
    eff.brake = st.speed > -1.8; // reverses, gently
    eff.steer = a.reverseDir;
    a.arrow = 'straight';
    return eff;
  }

  if (wantsToGo && cmd > 0.3) {
    if (st.speed < cmd - 0.3) eff.throttle = true;
    else if (st.speed > cmd + 0.8) eff.brake = true;
  } else if (st.speed > 0.3) {
    eff.brake = true;
  }

  // What to tell the player.
  if (chasing && remaining < stopRadius + 6) a.arrow = 'stop';
  else if (remaining < 45) a.arrow = 'arrive';
  else if (Math.abs(bend) > 0.45) a.arrow = bend > 0 ? 'left' : 'right';
  else a.arrow = 'straight';
  return eff;
}
