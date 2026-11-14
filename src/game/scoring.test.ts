import { describe, expect, it } from 'vitest';
import { BAG_ITEMS } from './bagItems';
import { calculateFinalScore, SCORE_RULES } from './scoring';

const base = { parts: { distance: 400, safety: 500, rescues: 300 }, crashes: 0, reachedSafety: true, health: 100, maxHealth: 100, allItems: BAG_ITEMS };
const essentials = BAG_ITEMS.filter((i) => i.essential);

describe('calculateFinalScore', () => {
  it('adds every part and shows each one', () => {
    const r = calculateFinalScore({ ...base, packed: essentials });
    expect(r.distance).toBe(400);
    expect(r.safety).toBe(500);
    expect(r.rescues).toBe(300);
    expect(r.bag).toBe(essentials.length * SCORE_RULES.perEssential + SCORE_RULES.allEssentialsBonus);
    expect(r.health).toBe(SCORE_RULES.healthMax);
    expect(r.crashes).toBe(0);
    expect(r.total).toBe(r.distance + r.safety + r.rescues + r.bag + r.health + r.crashes);
  });

  it('rewards the essentials and punishes time-wasting extras', () => {
    const good = calculateFinalScore({ ...base, packed: essentials });
    const wasteful = calculateFinalScore({ ...base, packed: [...essentials, ...BAG_ITEMS.filter((i) => !i.essential)] });
    expect(wasteful.total).toBeLessThan(good.total);
    expect(calculateFinalScore({ ...base, packed: [] }).bag).toBe(0);
  });

  it('only gives the car-health bonus once you are safe', () => {
    expect(calculateFinalScore({ ...base, packed: [], reachedSafety: false }).health).toBe(0);
    expect(calculateFinalScore({ ...base, packed: [], health: 50 }).health).toBe(SCORE_RULES.healthMax / 2);
  });

  it('takes points off for crashes, but never below the floor and never below zero overall', () => {
    expect(calculateFinalScore({ ...base, packed: [], crashes: 2 }).crashes).toBe(-80);
    expect(calculateFinalScore({ ...base, packed: [], crashes: 99 }).crashes).toBe(SCORE_RULES.crashFloor);
    const none = calculateFinalScore({ ...base, parts: { distance: 0, safety: 0, rescues: 0 }, packed: [], reachedSafety: false, crashes: 50 });
    expect(none.total).toBe(0);
  });

  it('is a whole number and deterministic', () => {
    const a = calculateFinalScore({ ...base, parts: { distance: 123.6, safety: 500, rescues: 77.4 }, packed: essentials.slice(0, 3), health: 61, maxHealth: 100 });
    const b = calculateFinalScore({ ...base, parts: { distance: 123.6, safety: 500, rescues: 77.4 }, packed: essentials.slice(0, 3), health: 61, maxHealth: 100 });
    expect(a).toEqual(b);
    expect(Number.isInteger(a.total)).toBe(true);
  });
});
