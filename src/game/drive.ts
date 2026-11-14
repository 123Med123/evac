import { IMPASSABLE_DEPTH, roadDistances, sampleArrival, type Place, type World, type XY } from '../world/build';
import { depthAt, levelAt } from '../world/flood';
import { heightAt } from '../world/geo';
import { planProps } from '../world/propsPlan';
import { PICKUP_SECONDS } from '../world/setup';
import { assistStep, newAssist, type AssistOptions, type AssistState } from './assist';

/**
 * The drive. The car rides the real road graph (arcade "on rails" steering: you choose turns at
 * junctions), the water rises on the real terrain, and:
 *  - HEALTH: driving through floodwater damages the car; deep water damages it fast.
 *    The game ends ONLY when health reaches zero.
 *  - SCORE: distance driven, reaching safety, and rescues (bigger bonus the faster you deliver).
 *  - MISSIONS: after you first reach a shelter, stranded people keep appearing. Pick them up and
 *    bring them to any shelter before their deadline, or the crew loses heart (health).
 * Pure state + step function: no DOM, no three.js.
 */

export const MAX_SPEED = 15; // m/s ≈ 54 km/h
const ACCEL = 4.5;
const BRAKE = 9;
const REVERSE_MAX = 5;
const SLOW_DEPTH = 0.12;
const LOOKAHEAD = 45;
export const MAX_HEALTH = 100;
const MISSION_FAIL_DAMAGE = 20;
const REPAIR_AMOUNT = 40;

export interface DriveInput {
  /** Explicit steering, -1 (right) to 1 (left). When set it replaces left/right (used by Easy mode). */
  steer?: number;
  throttle: boolean;
  brake: boolean;
  left: boolean;
  right: boolean;
  /** Turn the car around (only when nearly stopped). */
  uturn: boolean;
  /** Use a repair kit (if you own one). */
  repair?: boolean;
  /** Autopilot: take these roads at the coming junctions, in order (demo mode and tests). */
  plan?: number[];
}

/** Shop upgrades that change how the car handles. */
export interface DriveMods {
  speed: number; // multiplier on top speed
  armour: number; // 0..1 fraction of water damage absorbed
  maxHealth: number;
  repairKits: number;
}

export const NO_MODS: DriveMods = { speed: 1, armour: 0, maxHealth: MAX_HEALTH, repairKits: 0 };

export type DriveOutcome = 'escaped' | 'swept' | 'trapped';
export type TurnPreview = 'straight' | 'left' | 'right' | 'dead-end' | 'u-turn';

export interface Mission {
  node: number;
  /** Seconds (game time) by which they must be delivered to a shelter (Infinity = no deadline yet). */
  deadline: number;
  aboard: boolean;
  /** The first mission is the neighbour from the start of the game. */
  neighbour: boolean;
}

export interface DriveState {
  time: number;
  departAt: number;
  edge: number;
  dir: 1 | -1;
  s: number;
  speed: number;
  x: number;
  y: number;
  heading: number;
  depth: number;
  maxDepth: number;
  distance: number;
  health: number;
  maxHealth: number;
  repairKits: number;
  score: number;
  rescues: number;
  missionsFailed: number;
  reachedSafety: boolean;
  firstSafeAt: number | null;
  mission: Mission | null;
  neighbourAboard: boolean;
  pickup: number;
  /** 'swept' (health reached zero), or 'escaped' / 'trapped' when the player chooses to finish the run and see the score. */
  outcome: DriveOutcome | null;
  shelter: number | null;
  trail: XY[];
  hint: string;
  /** Short-lived banner for score events ("+300 Rescue delivered!"). */
  toast: string;
  toastAt: number;
  nextTurn: TurnPreview;
  mods: DriveMods;
  lastShelterVisit: number;
  /** Free steering anywhere on the map (the game). False = ride the road graph (tests, autopilot demo). */
  free: boolean;
  /** Current steering, -1 (right) to 1 (left). */
  steer: number;
  /** Inside a shelter's radius right now (so arriving is counted once per visit). */
  inShelter: boolean;
  /** Game time of the last collision (rate-limits crash damage). */
  lastCrash: number;
  /** Easy mode: the car steers itself along a safe route; the player decides when to go and stop. */
  assist?: AssistState;
  /** Number of collisions this run (for the score breakdown). */
  crashes: number;
  /** Where the score came from, for the end-of-run breakdown. */
  parts: { distance: number; safety: number; rescues: number };
}

export interface DriveEvents {
  splash: boolean;
  pickedUp: boolean;
  arrived: boolean;
  swept: boolean;
  junction: boolean;
  delivered: boolean;
  missionFailed: boolean;
  repaired: boolean;
  /** Hit a building or the map-edge barrier. */
  crash: boolean;
}

export const NO_INPUT: DriveInput = { throttle: false, brake: false, left: false, right: false, uturn: false };

function pointAlong(points: XY[], s: number): { p: XY; heading: number } {
  let rest = s;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1]!;
    const b = points[i]!;
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (rest <= len || i === points.length - 1) {
      const k = len > 0 ? Math.min(1, Math.max(0, rest / len)) : 0;
      return { p: [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k], heading: Math.atan2(b[1] - a[1], b[0] - a[0]) };
    }
    rest -= len;
  }
  const p = points[0]!;
  return { p: [p[0], p[1]], heading: 0 };
}

function headingFrom(w: World, ei: number, from: number): number {
  const e = w.edges[ei]!;
  const pts = e.a === from ? e.points : [...e.points].reverse();
  const a = pts[0]!;
  const b = pts[Math.min(pts.length - 1, 1)]!;
  return Math.atan2(b[1] - a[1], b[0] - a[0]);
}

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/** Which edge to take at `node`, arriving with `heading`, given the steering input. */
export function chooseExit(w: World, node: number, arrivedVia: number, heading: number, left: boolean, right: boolean, plan?: number[]): number {
  const options = w.nodes[node]!.edges.filter((ei) => ei !== arrivedVia);
  if (!options.length) return -1;
  const planned = plan?.find((ei) => options.includes(ei));
  if (planned !== undefined) return planned;
  const scored = options.map((ei) => ({ ei, turn: wrap(headingFrom(w, ei, node) - heading) }));
  if (left) return scored.reduce((a, b) => (b.turn > a.turn ? b : a)).ei;
  if (right) return scored.reduce((a, b) => (b.turn < a.turn ? b : a)).ei;
  return scored.reduce((a, b) => (Math.abs(b.turn) < Math.abs(a.turn) ? b : a)).ei;
}

export function startDrive(w: World, departAt: number, mods: DriveMods = NO_MODS, free = false, assist?: Partial<AssistOptions>): DriveState {
  const home = w.home;
  const target = w.shelters[0];
  const options = w.nodes[home]!.edges;
  let edge = options[0]!;
  if (target) {
    const want = Math.atan2(target.y - w.nodes[home]!.y, target.x - w.nodes[home]!.x);
    const off = (ei: number) => Math.abs(wrap(headingFrom(w, ei, home) - want));
    edge = options.reduce((best, ei) => (off(ei) < off(best) ? ei : best), edge);
  }
  const e = w.edges[edge]!;
  const dir: 1 | -1 = e.a === home ? 1 : -1;
  const s = dir === 1 ? 0 : e.length;
  const { p, heading } = pointAlong(e.points, s);
  return {
    time: departAt,
    departAt,
    edge,
    dir,
    s,
    speed: 0,
    x: p[0],
    y: p[1],
    heading: dir === 1 ? heading : heading + Math.PI,
    depth: 0,
    maxDepth: 0,
    distance: 0,
    health: mods.maxHealth,
    maxHealth: mods.maxHealth,
    repairKits: mods.repairKits,
    score: 0,
    rescues: 0,
    missionsFailed: 0,
    reachedSafety: false,
    firstSafeAt: null,
    mission: w.neighbour >= 0 ? { node: w.neighbour, deadline: Infinity, aboard: false, neighbour: true } : null,
    neighbourAboard: false,
    pickup: 0,
    outcome: null,
    shelter: null,
    trail: [[p[0], p[1]]],
    hint: '',
    toast: '',
    toastAt: -99,
    nextTurn: 'straight',
    mods,
    lastShelterVisit: -99,
    free,
    steer: 0,
    inShelter: false,
    lastCrash: -99,
    crashes: 0,
    parts: { distance: 0, safety: 0, rescues: 0 },
    ...(assist ? { assist: newAssist(assist) } : {}),
  };
}

export function waterDepthAt(w: World, x: number, y: number, time: number): number {
  return depthAt(heightAt(w.terrain, x, y), sampleArrival(w.terrain, w.arrival, x, y), levelAt(w.schedule, time));
}

function toast(st: DriveState, text: string) {
  st.toast = text;
  st.toastAt = st.time;
}

/** Someone new needs rescuing: in the danger zone, 200–700 m away by road, not underwater yet. */
export function spawnMission(w: World, st: DriveState, fromNode: number): void {
  const d = roadDistances(w.nodes, w.edges, fromNode);
  const shelters = new Set(w.shelters.map((s) => s.node));
  const all = w.nodes.map((n, i) => ({ i, n, d: d[i]! }));
  const candidates = all.filter(
    ({ i, n, d: di }) => !shelters.has(i) && di > 200 && di < 700 && n.arrival < w.schedule.peakLevel + 2 && waterDepthAt(w, n.x, n.y, st.time) < 0.05,
  );
  const pool = candidates.length ? candidates : all.filter(({ i, d: di }) => !shelters.has(i) && Number.isFinite(di) && di > 100);
  const pick = pool[Math.floor(Math.random() * pool.length)];
  if (!pick) {
    st.mission = null;
    return;
  }
  // Deadlines tighten as you rescue more people: 75 s down to 40 s.
  st.mission = { node: pick.i, deadline: st.time + Math.max(40, 75 - st.rescues * 5) * (st.assist?.deadlineScale ?? 1), aboard: false, neighbour: false };
}

/**
 * The player chooses to end the run and see their score (pause menu, or the Finish button once they are safe).
 * Without this a run only ended when the car was wrecked, so a player who did well could never reach the results.
 */
export function finishRun(st: DriveState): void {
  if (st.outcome) return;
  st.outcome = st.reachedSafety ? 'escaped' : 'trapped';
  st.speed = 0;
}

export function stepDrive(w: World, st: DriveState, input: DriveInput, dt: number): DriveEvents {
  const ev: DriveEvents = { splash: false, pickedUp: false, arrived: false, swept: false, junction: false, delivered: false, missionFailed: false, repaired: false, crash: false };
  if (st.outcome) return ev;
  st.time += dt;
  if (st.assist) input = assistStep(w, st, input, dt);

  // --- Repair kits (shop consumable).
  if (input.repair && st.repairKits > 0 && st.health < st.maxHealth) {
    st.repairKits--;
    st.health = Math.min(st.maxHealth, st.health + REPAIR_AMOUNT);
    ev.repaired = true;
    toast(st, `+${REPAIR_AMOUNT} health · repair kit used`);
  }

  // --- Water damages the car; deep water damages it fast. Health 0 is the only way the game ends.
  const depth = waterDepthAt(w, st.x, st.y, st.time);
  if (depth > 0.02 && st.depth <= 0.02) ev.splash = true;
  st.depth = depth;
  st.maxDepth = Math.max(st.maxDepth, depth);
  if (depth > 0.04) st.health -= (depth * 70 + (depth > IMPASSABLE_DEPTH ? 30 : 0)) * dt * (1 - st.mods.armour) * (st.assist?.damageScale ?? 1);

  // --- Mission deadline.
  if (st.mission && st.time > st.mission.deadline) {
    st.health -= MISSION_FAIL_DAMAGE * (st.assist?.damageScale ?? 1);
    st.missionsFailed++;
    ev.missionFailed = true;
    toast(st, `Too late. Someone was lost (−${MISSION_FAIL_DAMAGE} health)`);
    const e0 = w.edges[st.edge]!;
    spawnMission(w, st, st.dir === 1 ? e0.b : e0.a);
  }

  if (st.health <= 0) {
    st.health = 0;
    st.outcome = 'swept';
    st.speed = 0;
    ev.swept = true;
    return ev;
  }

  // --- Throttle / brake / reverse. Water drags the car down hard.
  const drag = depth > SLOW_DEPTH ? Math.max(0, 1 - (depth - SLOW_DEPTH) / (IMPASSABLE_DEPTH - SLOW_DEPTH)) : 1;
  const top = Math.min(st.assist?.speedCap ?? Infinity, MAX_SPEED * st.mods.speed * Math.max(0.2, drag));
  if (input.throttle) st.speed = Math.min(Math.max(top, st.speed), st.speed + ACCEL * dt);
  else if (input.brake) st.speed = Math.max(-REVERSE_MAX, st.speed - BRAKE * dt);
  else st.speed *= Math.exp(-dt * 0.6);
  if (st.speed > top) st.speed = Math.max(top, st.speed - BRAKE * dt);
  if (input.uturn && Math.abs(st.speed) < 2) {
    st.dir = st.dir === 1 ? -1 : 1;
    st.speed = 0;
  }

  if (st.free) {
    stepFree(w, st, input, dt, ev);
  } else {
    // --- Move along the road; hand over to the next road at junctions.
    let move = st.speed * dt;
    st.distance += Math.abs(move);
    {
      const d = Math.abs(move) / 10;
      st.score += d;
      st.parts.distance += d;
    }
    for (let guard = 0; move !== 0 && guard < 8; guard++) {
      const e = w.edges[st.edge]!;
      const next = st.s + move * st.dir;
      if (next >= 0 && next <= e.length) {
        st.s = next;
        break;
      }
      const node = next > e.length ? e.b : e.a;
      const overshoot = Math.abs(next > e.length ? next - e.length : next);
      if (move < 0) {
        st.s = node === e.b ? e.length : 0;
        st.speed = 0;
        break;
      }
      ev.junction = true;
      arriveAtNode(w, st, node, ev);
      const exit = chooseExit(w, node, st.edge, st.heading, input.left, input.right, input.plan);
      if (exit === -1) {
        st.s = node === e.b ? e.length : 0;
        st.speed = 0;
        break;
      }
      const ne = w.edges[exit]!;
      st.edge = exit;
      st.dir = ne.a === node ? 1 : -1;
      st.s = st.dir === 1 ? 0 : ne.length;
      st.heading = headingFrom(w, exit, node);
      move = overshoot;
    }

    const e = w.edges[st.edge]!;
    const { p, heading } = pointAlong(e.points, st.s);
    st.x = p[0];
    st.y = p[1];
    st.heading = st.dir === 1 ? heading : heading + Math.PI;
    const last = st.trail[st.trail.length - 1]!;
    if (Math.hypot(last[0] - st.x, last[1] - st.y) > 4) st.trail.push([st.x, st.y]);

    const ahead = lookAhead(w, st, input);
    st.hint = ahead.hint;
    st.nextTurn = ahead.turn;
    const atEnd = (st.dir === 1 && st.s >= e.length - 0.01) || (st.dir === -1 && st.s <= 0.01);
    if (atEnd && st.speed === 0 && ahead.turn === 'dead-end') st.hint = 'Dead end. Press Space to turn around.';
  }

  // --- Pick up whoever needs rescuing: stop next to them.
  const m = st.mission;
  if (m && !m.aboard) {
    const n = w.nodes[m.node]!;
    const near = Math.hypot(n.x - st.x, n.y - st.y) < 14;
    if (near && Math.abs(st.speed) < 1.5) {
      st.pickup += dt;
      st.hint = `Helping them in… ${Math.max(0, Math.ceil(PICKUP_SECONDS - st.pickup))}`;
      if (st.pickup >= PICKUP_SECONDS) {
        m.aboard = true;
        if (m.neighbour) st.neighbourAboard = true;
        st.pickup = 0;
        ev.pickedUp = true;
        if (st.assist) {
          st.assist.cruise = st.assist.mode === 'auto';
          st.assist.waiting = true;
        }
        toast(st, 'Aboard! Get them to a shelter');
      }
    } else if (near) st.hint = 'Stop here to pick them up.';
    else st.pickup = 0;
  }
  return ev;
}

function arriveAtNode(w: World, st: DriveState, node: number, ev: DriveEvents) {
  const shelter = w.shelters.findIndex((s) => s.node === node);
  if (shelter < 0) return;
  ev.arrived = true;
  if (st.assist) {
    st.assist.cruise = st.assist.mode === 'auto';
    st.assist.waiting = true;
  }
  st.shelter = shelter;
  if (!st.reachedSafety) {
    st.reachedSafety = true;
    st.firstSafeAt = st.time;
    st.score += 500;
    st.parts.safety += 500;
    toast(st, '+500 Reached safety! Now rescue others');
  }
  const m = st.mission;
  if (m?.aboard) {
    const fast = Number.isFinite(m.deadline) ? Math.max(0, Math.round(m.deadline - st.time)) * 5 : 100;
    const bonus = (m.neighbour ? 400 : 300) + fast;
    st.score += bonus;
    st.parts.rescues += bonus;
    st.rescues++;
    ev.delivered = true;
    toast(st, `+${bonus} Rescue delivered!`);
    spawnMission(w, st, node);
  } else if (!m) {
    spawnMission(w, st, node);
  } else if (m.neighbour && !Number.isFinite(m.deadline)) {
    // You reached safety without the neighbour: they're still out there, and now the clock is running.
    m.deadline = st.time + 70 * (st.assist?.deadlineScale ?? 1);
  }
  // Brief rest at a shelter: patch up a little (at most once every 20 s).
  if (st.time - st.lastShelterVisit > 20) {
    st.health = Math.min(st.maxHealth, st.health + 10);
    st.lastShelterVisit = st.time;
  }
}

function lookAhead(w: World, st: DriveState, input: DriveInput): { hint: string; turn: TurnPreview } {
  let edge = st.edge;
  let dir = st.dir;
  let s = st.s;
  let heading = st.heading;
  let travelled = 0;
  let turn: TurnPreview = 'straight';
  let firstJunction = true;
  for (let k = 0; k < 40 && travelled < LOOKAHEAD; k++) {
    const e = w.edges[edge]!;
    s += 3 * dir;
    travelled += 3;
    if (s < 0 || s > e.length) {
      const node = s > e.length ? e.b : e.a;
      if (firstJunction && w.shelters.some((sh) => sh.node === node)) return { hint: 'Shelter just ahead!', turn };
      const exit = chooseExit(w, node, edge, heading, input.left, input.right, input.plan);
      if (firstJunction) {
        firstJunction = false;
        if (exit === -1) turn = 'dead-end';
        else {
          const t = wrap(headingFrom(w, exit, node) - heading);
          turn = Math.abs(t) < 0.5 ? 'straight' : Math.abs(t) > 2.6 ? 'u-turn' : t > 0 ? 'left' : 'right';
        }
      }
      if (exit === -1) break;
      const ne = w.edges[exit]!;
      edge = exit;
      dir = ne.a === node ? 1 : -1;
      s = dir === 1 ? 0 : ne.length;
      heading = headingFrom(w, exit, node);
      continue;
    }
    const { p, heading: h } = pointAlong(e.points, s);
    heading = dir === 1 ? h : h + Math.PI;
    const d = waterDepthAt(w, p[0], p[1], st.time + travelled / Math.max(4, st.speed));
    if (d > IMPASSABLE_DEPTH * 0.6) return { hint: `Deep water ${Math.round(travelled)} m ahead. It will wreck the car. Turn around!`, turn };
    if (d > 0.05) return { hint: `Water on the road ahead (${Math.round(d * 100)} cm). It damages the car.`, turn };
  }
  return { hint: '', turn };
}

// ====================================================================================================
// Free driving: steer anywhere on the map. Buildings are solid, the map edge is a barrier wall, and
// leaving the road costs speed. Missions and shelters work by proximity instead of by road junction.
// ====================================================================================================

const CAR_HALF_L = 2.1;
const CAR_HALF_W = 0.95;
/** The barrier wall stands this far inside the edge of the mapped area (metres). */
export const EDGE_MARGIN = 6;
const SHELTER_RADIUS = 28; // a shelter is a whole building and forecourt, and the road only passes beside it
const OFFROAD_SPEED = 0.55;
const INDEX_CELL = 25;

interface FreeIndex {
  cols: number;
  rows: number;
  minX: number;
  minY: number;
  buildings: number[][];
  roadPts: number[][];
}

const indexCache = new WeakMap<World, FreeIndex>();

export function freeIndex(w: World): FreeIndex {
  const cached = indexCache.get(w);
  if (cached) return cached;
  const t = w.terrain;
  const cols = Math.ceil((t.maxX - t.minX) / INDEX_CELL) + 1;
  const rows = Math.ceil((t.maxY - t.minY) / INDEX_CELL) + 1;
  const buildings: number[][] = Array.from({ length: cols * rows }, () => []);
  const roadPts: number[][] = Array.from({ length: cols * rows }, () => []);
  const cx = (x: number) => Math.min(cols - 1, Math.max(0, Math.floor((x - t.minX) / INDEX_CELL)));
  const cy = (y: number) => Math.min(rows - 1, Math.max(0, Math.floor((y - t.minY) / INDEX_CELL)));
  w.buildings.forEach((b, i) => {
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const [x, y] of b.pts) {
      x0 = Math.min(x0, x); x1 = Math.max(x1, x);
      y0 = Math.min(y0, y); y1 = Math.max(y1, y);
    }
    for (let r = cy(y0); r <= cy(y1); r++) for (let c = cx(x0); c <= cx(x1); c++) buildings[r * cols + c]!.push(i);
  });
  for (const e of w.edges) {
    for (let s = 0; s <= e.length; s += 6) {
      const { p } = pointAlong(e.points, s);
      roadPts[cy(p[1]) * cols + cx(p[0])]!.push(p[0], p[1]);
    }
  }
  const ix: FreeIndex = { cols, rows, minX: t.minX, minY: t.minY, buildings, roadPts };
  indexCache.set(w, ix);
  return ix;
}

function pointInPoly(x: number, y: number, pts: XY[]): boolean {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i]!;
    const [xj, yj] = pts[j]!;
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

function inBuilding(w: World, ix: FreeIndex, x: number, y: number): boolean {
  const c = Math.floor((x - ix.minX) / INDEX_CELL);
  const r = Math.floor((y - ix.minY) / INDEX_CELL);
  if (c < 0 || r < 0 || c >= ix.cols || r >= ix.rows) return false;
  for (const bi of ix.buildings[r * ix.cols + c]!) if (pointInPoly(x, y, w.buildings[bi]!.pts)) return true;
  return false;
}

function onRoad(ix: FreeIndex, x: number, y: number): boolean {
  const c0 = Math.floor((x - ix.minX) / INDEX_CELL);
  const r0 = Math.floor((y - ix.minY) / INDEX_CELL);
  for (let r = r0 - 1; r <= r0 + 1; r++) {
    for (let c = c0 - 1; c <= c0 + 1; c++) {
      if (c < 0 || r < 0 || c >= ix.cols || r >= ix.rows) continue;
      const pts = ix.roadPts[r * ix.cols + c]!;
      for (let k = 0; k < pts.length; k += 2) {
        const dx = pts[k]! - x;
        const dy = pts[k + 1]! - y;
        if (dx * dx + dy * dy < 64) return true;
      }
    }
  }
  return false;
}

/**
 * Does a car at (x, y) pointing along heading hit something solid: a building, a tree, a streetlight pole,
 * a shelter or (once water has closed the street) a barricade? Buildings are tested at the centre and corners;
 * the smaller props at nine points over the car body so a thin pole cannot slip between the corners.
 */
export function carHits(w: World, ix: FreeIndex, x: number, y: number, heading: number, level: number): boolean {
  const fx = Math.cos(heading);
  const fy = Math.sin(heading);
  if (inBuilding(w, ix, x, y)) return true;
  for (const a of [-CAR_HALF_L, CAR_HALF_L]) {
    for (const b of [-CAR_HALF_W, CAR_HALF_W]) {
      if (inBuilding(w, ix, x + fx * a - fy * b, y + fy * a + fx * b)) return true;
    }
  }
  for (const o of planProps(w).obstacles) {
    if (o.level !== undefined && level < o.level) continue;
    const reach = o.r + CAR_HALF_L + 0.6;
    if (Math.abs(o.x - x) > reach || Math.abs(o.y - y) > reach) continue;
    for (const a of [-CAR_HALF_L, 0, CAR_HALF_L]) {
      for (const b of [-CAR_HALF_W, 0, CAR_HALF_W]) {
        const dx = x + fx * a - fy * b - o.x;
        const dy = y + fy * a + fx * b - o.y;
        if (dx * dx + dy * dy < (o.r + 0.2) * (o.r + 0.2)) return true;
      }
    }
  }
  return false;
}

const COMPASS = ['E', 'NE', 'N', 'NW', 'W', 'SW', 'S', 'SE'];
function bearingWord(dx: number, dy: number): string {
  const a = Math.atan2(dy, dx);
  return COMPASS[((Math.round(a / (Math.PI / 4)) % 8) + 8) % 8]!;
}

function stepFree(w: World, st: DriveState, input: DriveInput, dt: number, ev: DriveEvents): void {
  const t = w.terrain;
  const ix = freeIndex(w);
  const level = levelAt(w.schedule, st.time);

  // Steering eases in; the car turns harder when moving, and less at top speed. Reversing flips the turn.
  const target = input.steer ?? (input.left ? 1 : input.right ? -1 : 0);
  st.steer += (target - st.steer) * Math.min(1, dt * 7);
  const grip = Math.min(1, Math.abs(st.speed) / 6) * (1 - 0.4 * Math.min(1, Math.abs(st.speed) / MAX_SPEED));
  // Turning swings the car's corners sideways, so a turn that would push a corner into a wall or prop is refused.
  // (Without this the car could rotate into a building and then be stuck: every later move overlaps it.)
  const wasOverlapping = carHits(w, ix, st.x, st.y, st.heading, level);
  const turned = wrap(st.heading + st.steer * 1.9 * grip * (st.speed >= 0 ? 1 : -1) * dt);
  if (wasOverlapping || !carHits(w, ix, st.x, st.y, turned, level)) st.heading = turned;

  // Grass, mud and parks are slow.
  if (!onRoad(ix, st.x, st.y)) {
    const cap = MAX_SPEED * st.mods.speed * OFFROAD_SPEED;
    if (st.speed > cap) st.speed = Math.max(cap, st.speed - BRAKE * 0.8 * dt);
  }

  const move = st.speed * dt;
  st.distance += Math.abs(move);
  {
      const d = Math.abs(move) / 10;
      st.score += d;
      st.parts.distance += d;
    }
  let nx = st.x + Math.cos(st.heading) * move;
  let ny = st.y + Math.sin(st.heading) * move;

  // Buildings are solid: slide along a wall if we can, otherwise stop dead.
  let blocked = false;
  let scraped = false;
  // If the car is already overlapping something (it should not be, but never trap the player), let it move so
  // it can drive itself free instead of colliding with every possible move.
  if (!wasOverlapping && carHits(w, ix, nx, ny, st.heading, level)) {
    if (!carHits(w, ix, nx, st.y, st.heading, level)) {
      ny = st.y;
      scraped = true;
    } else if (!carHits(w, ix, st.x, ny, st.heading, level)) {
      nx = st.x;
      scraped = true;
    } else {
      nx = st.x;
      ny = st.y;
      blocked = true;
    }
  }
  // The map edge is a wall of barriers.
  const lox = t.minX + EDGE_MARGIN;
  const hix = t.maxX - EDGE_MARGIN;
  const loy = t.minY + EDGE_MARGIN;
  const hiy = t.maxY - EDGE_MARGIN;
  if (nx < lox || nx > hix || ny < loy || ny > hiy) {
    nx = Math.min(hix, Math.max(lox, nx));
    ny = Math.min(hiy, Math.max(loy, ny));
    blocked = true;
  }
  st.x = nx;
  st.y = ny;

  if (blocked || scraped) {
    const impact = Math.abs(st.speed);
    if (blocked && impact > 0.5) {
      if (st.time - st.lastCrash > 0.6 && impact > 3) {
        const dmg = Math.min(12, 1 + impact * 0.7) * (1 - st.mods.armour * 0.5) * (st.assist?.damageScale ?? 1);
        st.health -= dmg;
        st.lastCrash = st.time;
        ev.crash = true;
        st.crashes++;
        toast(st, `Crash! -${Math.round(dmg)} health`);
      }
      st.speed = -st.speed * 0.2;
    } else if (scraped) {
      st.speed *= Math.exp(-dt * 2.5);
    }
  }

  const last = st.trail[st.trail.length - 1]!;
  if (Math.hypot(last[0] - st.x, last[1] - st.y) > 4) st.trail.push([st.x, st.y]);

  // Reaching a shelter is counted once per visit.
  const near = w.shelters.findIndex((s) => Math.hypot(s.x - st.x, s.y - st.y) < SHELTER_RADIUS);
  if (near >= 0 && !st.inShelter) {
    st.inShelter = true;
    arriveAtNode(w, st, w.shelters[near]!.node, ev);
  } else if (near < 0) st.inShelter = false;

  // Hint: water ahead first, otherwise where to go next.
  st.nextTurn = 'straight';
  st.hint = '';
  for (let d = 6; d <= 48; d += 6) {
    const depth = waterDepthAt(w, st.x + Math.cos(st.heading) * d, st.y + Math.sin(st.heading) * d, st.time + d / Math.max(4, Math.abs(st.speed)));
    if (depth > IMPASSABLE_DEPTH * 0.6) {
      st.hint = `Deep water ${d} m ahead. It will wreck the car. Steer away!`;
      break;
    }
    if (depth > 0.05) {
      st.hint = `Water ahead (${Math.round(depth * 100)} cm). It damages the car.`;
      break;
    }
  }
  if (!st.hint) {
    const m = st.mission;
    const dest: { x: number; y: number } | null =
      m && !m.aboard
        ? w.nodes[m.node]!
        : w.shelters.reduce<Place | null>((best, s) => (!best || Math.hypot(s.x - st.x, s.y - st.y) < Math.hypot(best.x - st.x, best.y - st.y) ? s : best), null);
    if (dest) {
      const dx = dest.x - st.x;
      const dy = dest.y - st.y;
      const what = m && !m.aboard ? 'Pick-up' : 'Shelter';
      st.hint = `${what}: ${Math.round(Math.hypot(dx, dy))} m ${bearingWord(dx, dy)}`;
    }
  }
}
