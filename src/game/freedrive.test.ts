import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { Bundle, DemoTown } from '../contracts';
import { prepareWorld } from '../world/setup';
import { planProps } from '../world/propsPlan';
import { EDGE_MARGIN, MAX_HEALTH, NO_INPUT, NO_MODS, startDrive, stepDrive, type DriveInput } from './drive';

/** Free driving: steer anywhere; buildings, props and the map-edge wall are solid; missions work by proximity. */
const demoDir = new URL('../../public/demo/', import.meta.url);
const towns = JSON.parse(readFileSync(new URL('index.json', demoDir), 'utf8')) as DemoTown[];
const load = (id: string) => {
  const t = towns.find((x) => x.id === id)!;
  return prepareWorld(JSON.parse(readFileSync(new URL(t.file.replace(/^demo\//, ''), demoDir), 'utf8')) as Bundle);
};

const GO: DriveInput = { ...NO_INPUT, throttle: true };

function pointInPoly(x: number, y: number, pts: [number, number][]): boolean {
  let c = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i]!;
    const [xj, yj] = pts[j]!;
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}

describe.each(['hoboken', 'ellicott-city', 'johnstown', 'hyderabad-hussainsagar', 'hyderabad-musi', 'chennai-velachery', 'mumbai-mithi'])('free driving in %s', (id) => {
  const w = load(id);
  // The demo files predate the country field; the app fills it in from the town id.
  if (id.startsWith('hyderabad') || id === 'chennai-velachery' || id === 'mumbai-mithi') w.country = 'IN';

  it('street life (parked vehicles, animals, signals) never blocks the start or a shelter', () => {
    const plan = planProps(w);
    const home = w.nodes[w.home]!;
    for (const o of plan.obstacles) {
      if (o.level !== undefined) continue;
      expect(Math.hypot(o.x - home.x, o.y - home.y)).toBeGreaterThan(3);
    }
    for (const v of plan.vehicles) expect(Math.hypot(v.x - home.x, v.y - home.y)).toBeGreaterThan(20);
    for (const s of w.shelters) for (const v of plan.vehicles) expect(Math.hypot(v.x - s.x, v.y - s.y)).toBeGreaterThan(15);
    if (w.country === 'IN') expect(plan.animals.length).toBeGreaterThan(0);
  });

  it('stops at the barrier wall and never leaves the map', () => {
    const st = startDrive(w, 0, NO_MODS, true);
    for (let i = 0; i < 60 * 120; i++) {
      stepDrive(w, st, GO, 1 / 60);
      expect(Number.isFinite(st.x + st.y)).toBe(true);
    }
    const t = w.terrain;
    expect(st.x).toBeGreaterThanOrEqual(t.minX + EDGE_MARGIN - 0.01);
    expect(st.x).toBeLessThanOrEqual(t.maxX - EDGE_MARGIN + 0.01);
    expect(st.y).toBeGreaterThanOrEqual(t.minY + EDGE_MARGIN - 0.01);
    expect(st.y).toBeLessThanOrEqual(t.maxY - EDGE_MARGIN + 0.01);
  });

  it('never drives into a building (3 minutes of weaving, immortal car)', () => {
    const st = startDrive(w, 0, { ...NO_MODS, maxHealth: 1e9 }, true);
    st.health = 1e9;
    let seed = 11;
    const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
    let turn = 0;
    let hold = 0;
    let inside = 0;
    for (let i = 0; i < 60 * 180; i++) {
      if (hold-- <= 0) {
        turn = Math.floor(rnd() * 3) - 1;
        hold = 30 + Math.floor(rnd() * 90);
      }
      stepDrive(w, st, { ...GO, left: turn > 0, right: turn < 0 }, 1 / 60);
      if (w.buildings.some((b) => pointInPoly(st.x, st.y, b.pts))) inside++;
    }
    expect(inside).toBe(0);
  });

  it('crashing into a solid thing costs health but the game only ends at zero', () => {
    const st = startDrive(w, 0, NO_MODS, true);
    for (let i = 0; i < 60 * 40; i++) stepDrive(w, st, GO, 1 / 60);
    expect(st.health).toBeLessThanOrEqual(MAX_HEALTH);
    expect(st.outcome === null || st.outcome === 'swept').toBe(true);
    if (st.outcome === 'swept') expect(st.health).toBe(0);
  });

  it('trees, streetlights and shelters are solid obstacles', () => {
    const plan = planProps(w);
    expect(plan.obstacles.length).toBeGreaterThanOrEqual(plan.shelters.length * 4 + plan.trees.length + plan.lights.length + plan.barricades.length * 3 + plan.vehicles.length + plan.animals.length + plan.signals.length);
    // Aim the car straight at a streetlight pole; it must never end up past it.
    const pole = plan.lights[0];
    if (!pole) return;
    const st = startDrive(w, 0, { ...NO_MODS, maxHealth: 1e9 }, true);
    st.health = 1e9;
    st.x = pole.x - 12;
    st.y = pole.y;
    st.heading = 0;
    for (let i = 0; i < 60 * 6; i++) stepDrive(w, st, GO, 1 / 60);
    expect(st.x).toBeLessThan(pole.x + 0.4);
  });

  it('reaching a shelter counts once per visit', () => {
    const st = startDrive(w, 0, NO_MODS, true);
    const s = w.shelters[0]!;
    st.x = s.x - 30;
    st.y = s.y;
    st.heading = 0;
    st.mission = null;
    let arrived = 0;
    for (let i = 0; i < 60 * 8; i++) {
      const ev = stepDrive(w, st, GO, 1 / 60);
      if (ev.arrived) arrived++;
    }
    expect(arrived).toBeLessThanOrEqual(1);
    if (arrived === 1) expect(st.reachedSafety).toBe(true);
  });

  it('the car never gets permanently wedged: after crashing about it can always drive itself free', () => {
    for (const seedStart of [3, 17, 41, 99]) {
      const st = startDrive(w, 0, { ...NO_MODS, maxHealth: 1e9 }, true);
      st.health = 1e9;
      let seed = seedStart;
      const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
      // Hold the throttle and steer hard in random directions: this jams the car against walls at odd angles.
      let turn = 0;
      let hold = 0;
      for (let i = 0; i < 60 * 90; i++) {
        if (hold-- <= 0) {
          turn = Math.floor(rnd() * 3) - 1;
          hold = 10 + Math.floor(rnd() * 40);
        }
        stepDrive(w, st, { ...GO, left: turn > 0, right: turn < 0 }, 1 / 60);
      }
      // Now back out for two seconds, then pull away forward steering left: it must move.
      const x0 = st.x;
      const y0 = st.y;
      let farthest = 0;
      for (let i = 0; i < 60 * 2; i++) stepDrive(w, st, { ...NO_INPUT, brake: true }, 1 / 60);
      farthest = Math.max(farthest, Math.hypot(st.x - x0, st.y - y0));
      for (let i = 0; i < 60 * 3; i++) stepDrive(w, st, { ...GO, left: true }, 1 / 60);
      farthest = Math.max(farthest, Math.hypot(st.x - x0, st.y - y0));
      expect(farthest).toBeGreaterThan(1);
    }
  });

  it('the hint tells the player where to go', () => {
    const st = startDrive(w, 0, NO_MODS, true);
    stepDrive(w, st, NO_INPUT, 1 / 60);
    expect(st.hint.length).toBeGreaterThan(0);
  });
});
