import { describe, expect, it } from 'vitest';
import { buildWorld, FLOOD_DURATION, NEVER, roadDistances } from './build';
import { arrivalLevels, depthAt, levelAt, timeAtLevel } from './flood';
import type { Terrain } from './geo';
import { makeProjection } from './geo';
import { bestRoute, latestSafeDeparture, routePolyline, routeVia } from './route';
import { MIN_WINDOW, PICKUP_SECONDS, prepareWorld, RESCUE_SLACK } from './setup';
import { syntheticBundle } from './synthetic';

const strip = (heights: number[]): Terrain => ({
  cols: heights.length,
  rows: 1,
  minX: 0,
  maxX: heights.length - 1,
  minY: 0,
  maxY: 0,
  cellX: 1,
  cellY: 1,
  heights: Float32Array.from(heights),
});

describe('flood model', () => {
  it('fills over a ridge only once the water tops it (minimax arrival)', () => {
    // river | low | RIDGE | dip behind the ridge | high
    const t = strip([0, 1, 5, 2, 8]);
    const a = arrivalLevels(t, [0]);
    expect([...a]).toEqual([0, 1, 5, 5, 8]);
    // The dip (ground 2 m) stays dry at a 4 m flood, then is 3 m deep the moment the ridge is topped.
    expect(depthAt(2, a[3]!, 4)).toBe(0);
    expect(depthAt(2, a[3]!, 5)).toBe(3);
  });

  it('marks cells water cannot reach as never flooding', () => {
    const t: Terrain = { ...strip([0, 1, 2, 3]), rows: 2, maxY: 1, heights: Float32Array.from([0, 1, 2, 3, 0, 1, 2, 3]) };
    expect([...arrivalLevels(t, [])].every((v) => v === Infinity)).toBe(true);
  });

  it('inverts the rise curve', () => {
    const s = { startLevel: 10, peakLevel: 20, duration: 180 };
    for (const t of [0, 30, 90, 150, 180]) expect(timeAtLevel(s, levelAt(s, t))).toBeCloseTo(t, 3);
    expect(timeAtLevel(s, 25)).toBe(Infinity);
  });

  it('projects lat/lon to metres and back', () => {
    const p = makeProjection({ lat: 39.27, lon: -76.8 });
    const [x, y] = p.toXY({ lat: 39.271, lon: -76.799 });
    expect(x).toBeCloseTo(86.2, 0);
    expect(y).toBeCloseTo(110.5, 0);
    expect(p.toLatLon(x, y).lat).toBeCloseTo(39.271, 6);
  });
});

describe('world build (synthetic valley)', () => {
  const world = prepareWorld(syntheticBundle());

  it('raw build works before calibration too', () => {
    expect(buildWorld(syntheticBundle()).edges.length).toBeGreaterThan(50);
  });

  it('builds one connected road network with home, neighbour and dry shelters', () => {
    expect(world.nodes.length).toBeGreaterThan(50);
    const d = roadDistances(world.nodes, world.edges, world.home);
    expect([...d].every(Number.isFinite)).toBe(true);
    expect(world.shelters.length).toBeGreaterThanOrEqual(1);
    for (const s of world.shelters) expect(world.nodes[s.node]!.arrival).toBeGreaterThan(world.schedule.peakLevel);
    expect(world.shelters.map((s) => s.name)).not.toContain('St. Paul Church'); // by the river: it floods
    expect(world.neighbour).not.toBe(world.home);
    expect(world.buildings.length).toBeGreaterThan(100);
  });

  it('floods low streets first and leaves high ground dry', () => {
    const blocked = world.edges.filter((e) => e.blockTime < NEVER);
    expect(blocked.length / world.edges.length).toBeGreaterThan(0.2);
    expect(blocked.length / world.edges.length).toBeLessThan(0.7);
    const low = world.edges.filter((e) => e.points[0]![0] < -250);
    const high = world.edges.filter((e) => e.points[0]![0] > 500);
    const meanTime = (es: typeof low) => es.reduce((s, e) => s + Math.min(e.blockTime, FLOOD_DURATION * 2), 0) / es.length;
    expect(meanTime(low)).toBeLessThan(meanTime(high));
  });

  it('is escapable if you leave at once, and waiting too long cuts you off', () => {
    const targets = world.shelters.map((s) => s.node);
    const now = bestRoute(world, world.home, 0, targets);
    expect(now).not.toBeNull();
    expect(routePolyline(world, now!).length).toBeGreaterThan(2);
    const latest = latestSafeDeparture(world, world.home, targets);
    expect(latest).not.toBeNull();
    // Real time pressure: a window to get out, but not forever.
    expect(latest!).toBeGreaterThan(20);
    expect(latest!).toBeLessThan(FLOOD_DURATION);
  });

  it('picks a neighbour you can save if you leave promptly', () => {
    const targets = world.shelters.map((s) => s.node);
    expect(world.neighbour).toBeGreaterThanOrEqual(0);
    expect(routeVia(world, world.home, world.neighbour, RESCUE_SLACK, targets, PICKUP_SECONDS)).not.toBeNull();
  });

  it('gives at least the minimum escape window after calibration', () => {
    const latest = latestSafeDeparture(world, world.home, world.shelters.map((s) => s.node));
    expect(latest).toBeGreaterThanOrEqual(MIN_WINDOW);
  });
});
