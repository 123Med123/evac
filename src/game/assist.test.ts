import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Bundle, DemoTown } from '../contracts';
import { prepareWorld } from '../world/setup';
import { NO_INPUT, NO_MODS, startDrive, stepDrive, type DriveInput } from './drive';

/**
 * Easy mode must be winnable by someone who only knows "go": a bot that does nothing but hold GO has to reach
 * a shelter in every town, without crashing, while the car steers itself.
 */
const demoDir = new URL('../../public/demo/', import.meta.url);
const towns = JSON.parse(readFileSync(new URL('index.json', demoDir), 'utf8')) as DemoTown[];

// Missions spawn at random places: seed it so a failure can be reproduced.
const seeded = () => {
  let a = 12345;
  vi.spyOn(Math, 'random').mockImplementation(() => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  });
};

describe.each(towns.map((t) => t.id))('Easy mode (hold GO only) in %s', (id) => {
  beforeEach(seeded);
  const town = towns.find((t) => t.id === id)!;
  const bundle = JSON.parse(readFileSync(new URL(town.file.replace(/^demo\//, ''), demoDir), 'utf8')) as Bundle;
  const w = prepareWorld(bundle, undefined, { durationScale: 1.8 });

  it('reaches safety without crashing and without losing the car', () => {
    const st = startDrive(w, 0, NO_MODS, true, { mode: 'steer' });
    const go: DriveInput = { ...NO_INPUT, throttle: true };
    let firstSafe: number | null = null;
    for (let i = 0; i < 60 * 600 && !st.outcome; i++) {
      const ev = stepDrive(w, st, go, 1 / 60);
      if (ev.arrived && firstSafe === null) firstSafe = st.time;
      if (st.reachedSafety && st.rescues >= 1) break; // the whole loop worked: a rescue was delivered
    }
    expect(st.outcome).toBeNull();
    expect(st.reachedSafety).toBe(true);
    expect(st.crashes).toBe(0);
    expect(st.health).toBeGreaterThan(60);
    // Slow and gentle: nobody is rushed (first shelter between ~20 s and ~6 minutes of game time).
    expect(firstSafe ?? 0).toBeGreaterThan(20);
    expect(firstSafe ?? 9999).toBeLessThan(360);
  });

  it('is slow and gentle: top speed stays under the Easy cap', () => {
    const st = startDrive(w, 0, NO_MODS, true, { mode: 'steer' });
    let max = 0;
    for (let i = 0; i < 60 * 60 && !st.outcome; i++) {
      stepDrive(w, st, { ...NO_INPUT, throttle: true }, 1 / 60);
      max = Math.max(max, st.speed);
    }
    expect(max).toBeLessThanOrEqual(8.05);
  });
});

describe('Easy mode rules', () => {
  const town = towns[1]!;
  const bundle = JSON.parse(readFileSync(new URL(town.file.replace(/^demo\//, ''), demoDir), 'utf8')) as Bundle;
  const w = prepareWorld(bundle, undefined, { durationScale: 1.8 });

  it('gives the flood clock more time than Standard', () => {
    const standard = prepareWorld(bundle);
    expect(w.schedule.duration).toBeGreaterThan(standard.schedule.duration * 1.7);
  });

  it('does not move until the player says go, and STOP stops it', () => {
    const st = startDrive(w, 0, NO_MODS, true, { mode: 'steer' });
    for (let i = 0; i < 120; i++) stepDrive(w, st, NO_INPUT, 1 / 60);
    expect(Math.abs(st.speed)).toBeLessThan(0.1);
    for (let i = 0; i < 300; i++) stepDrive(w, st, { ...NO_INPUT, throttle: true }, 1 / 60);
    expect(st.speed).toBeGreaterThan(2);
    for (let i = 0; i < 240; i++) stepDrive(w, st, { ...NO_INPUT, brake: true }, 1 / 60);
    expect(st.speed).toBeLessThan(0.5);
    expect(st.speed).toBeGreaterThanOrEqual(-0.01); // braking must not turn into reversing
  });

  it('damage is gentler and deadlines longer than Standard', () => {
    const easy = startDrive(w, 0, NO_MODS, true, { mode: 'steer' });
    expect(easy.assist?.damageScale).toBeLessThan(0.5);
    expect(easy.assist?.deadlineScale).toBeGreaterThanOrEqual(2);
  });
});
