import { describe, expect, it, vi } from 'vitest';
import type { Bundle } from '../contracts';
import { prepareWorld } from '../world/setup';
import { syntheticBundle } from '../world/synthetic';
import { NO_INPUT, NO_MODS, startDrive, stepDrive, type DriveInput } from './drive';

/**
 * Easy mode must never leave the player with a car that silently stands still. Two honest states exist:
 *  - the car is on its way to someone (a.chasing): then it must keep moving until it is at their spot;
 *  - the next person cannot be reached over a dry road (a.chasing is false): the car waits at the shelter and the
 *    screen says "You are safe" with a Finish button (EasyHud "unreachable").
 * This test holds GO for up to 15 game minutes in the offline Practice valley (where a first-time player starts)
 * and fails if the car is stuck while it claims to be chasing someone. Seeds differ because missions spawn randomly.
 */
const seeded = (seed: number) => {
  let a = seed;
  vi.spyOn(Math, 'random').mockImplementation(() => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  });
};

const places: { id: string; bundle: () => Bundle }[] = [{ id: 'practice-valley', bundle: () => syntheticBundle() }];

describe.each(places)('Easy mode never stands still while chasing someone in $id', ({ bundle }) => {
  for (const seed of [12345, 777, 2024, 99, 31337]) {
    it(`keeps moving while it claims to be on its way (seed ${seed})`, () => {
      seeded(seed);
      const w = prepareWorld(bundle(), undefined, { durationScale: 1.8 });
      const st = startDrive(w, 0, NO_MODS, true, { mode: 'steer' });
      const go: DriveInput = { ...NO_INPUT, throttle: true };
      let stuckFor = 0;
      let longest = 0;
      let where = '';
      for (let i = 0; i < 60 * 900 && !st.outcome; i++) {
        stepDrive(w, st, go, 1 / 60);
        const a = st.assist!;
        const m = st.mission;
        const node = m ? w.nodes[m.node]! : null;
        // Heading for a pickup, still far from the pickup spot, and not moving.
        const stuck = !!a.path && a.chasing && !!m && !m.aboard && !!node && Math.hypot(node.x - st.x, node.y - st.y) > 15 && Math.abs(st.speed) < 0.2;
        stuckFor = stuck ? stuckFor + 1 / 60 : 0;
        if (stuckFor > longest) {
          longest = stuckFor;
          where = `t=${st.time.toFixed(0)} rescues=${st.rescues} mission=${m?.node}`;
        }
      }
      expect(longest, `chasing but stood still ${longest.toFixed(1)} s at ${where}`).toBeLessThan(20);
      expect(st.outcome).toBeNull();
      expect(st.crashes).toBe(0);
      expect(st.rescues).toBeGreaterThanOrEqual(1);
    });
  }
});
