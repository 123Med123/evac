import { describe, expect, it } from 'vitest';
import { bestRoute } from '../world/route';
import { departureTime, prepareWorld } from '../world/setup';
import { syntheticBundle } from '../world/synthetic';
import { NO_INPUT, NO_MODS, finishRun, startDrive, stepDrive, type DriveInput, type DriveState } from './drive';
import { buy, equip, modsFromWallet, newWallet, sell, settleRun } from './wallet';

const world = prepareWorld(syntheticBundle());
const targets = world.shelters.map((s) => s.node);

function drive(st: DriveState, input: (st: DriveState) => DriveInput, seconds: number) {
  for (let i = 0; i < seconds * 30 && !st.outcome; i++) stepDrive(world, st, input(st), 1 / 30);
}

function autopilot(depart: number): DriveState {
  const route = bestRoute(world, world.home, depart, targets);
  const st = startDrive(world, depart);
  const plan = route ? route.edges : [];
  if (route && st.edge !== route.edges[0]) {
    st.edge = route.edges[0]!;
    const e = world.edges[st.edge]!;
    st.dir = e.a === world.home ? 1 : -1;
    st.s = st.dir === 1 ? 0 : e.length;
  }
  for (let i = 0; i < 400 * 30 && !st.reachedSafety && !st.outcome; i++) stepDrive(world, st, { ...NO_INPUT, throttle: true, plan }, 1 / 30);
  return st;
}

describe('drive: score, health, endless play', () => {
  it('reaches safety on the safest route, scores for it, and the game keeps going', () => {
    const st = autopilot(0);
    expect(st.reachedSafety).toBe(true);
    expect(st.outcome).toBeNull(); // reaching safety does NOT end the game
    expect(st.score).toBeGreaterThan(500);
    expect(st.mission).not.toBeNull(); // the neighbour (or a new rescue) is now on the clock
  });

  it('drains health in floodwater and ends the game only at zero health', () => {
    const low = world.edges.reduce((best, e, i) => (e.blockLevel < world.edges[best]!.blockLevel ? i : best), 0);
    const st = startDrive(world, world.schedule.duration);
    st.edge = low;
    st.s = world.edges[low]!.length / 2;
    stepDrive(world, st, NO_INPUT, 1 / 30);
    expect(st.health).toBeLessThan(st.maxHealth);
    expect(st.outcome).toBeNull();
    drive(st, () => NO_INPUT, 30);
    expect(st.health).toBe(0);
    expect(st.outcome).toBe('swept');
  });

  it('never ends while health remains, even long after the flood peaks', () => {
    const st = startDrive(world, 0);
    st.mission = null; // nobody to fail
    drive(st, () => NO_INPUT, world.schedule.duration + 60);
    if (st.health > 0) expect(st.outcome).toBeNull();
  });

  it('lets the player finish the run on purpose: escaped after reaching safety, trapped before', () => {
    const safe = autopilot(0);
    expect(safe.reachedSafety).toBe(true);
    finishRun(safe);
    expect(safe.outcome).toBe('escaped');
    expect(safe.speed).toBe(0);
    const before = safe.score;
    stepDrive(world, safe, { ...NO_INPUT, throttle: true }, 1 / 30);
    expect(safe.score).toBe(before); // a finished run no longer changes

    const early = startDrive(world, 0);
    finishRun(early);
    expect(early.outcome).toBe('trapped');
  });

  it('finishing never overrides a wrecked car', () => {
    const st = startDrive(world, 0);
    st.health = 0;
    stepDrive(world, st, NO_INPUT, 1 / 30);
    expect(st.outcome).toBe('swept');
    finishRun(st);
    expect(st.outcome).toBe('swept');
  });

  it('missing a rescue deadline costs health', () => {
    const st = startDrive(world, 0);
    st.mission = { node: world.neighbour, deadline: 1, aboard: false, neighbour: false };
    stepDrive(world, st, NO_INPUT, 1.5);
    expect(st.health).toBe(st.maxHealth - 20);
    expect(st.missionsFailed).toBe(1);
  });

  it('repair kits restore health', () => {
    const st = startDrive(world, 0, { ...NO_MODS, repairKits: 1 });
    st.health = 30;
    stepDrive(world, st, { ...NO_INPUT, repair: true }, 1 / 30);
    expect(st.health).toBe(70);
    expect(st.repairKits).toBe(0);
  });

  it('turns around on request when stopped', () => {
    const st = startDrive(world, 0);
    const before = st.dir;
    stepDrive(world, st, { ...NO_INPUT, uturn: true }, 1 / 30);
    expect(st.dir).toBe(before === 1 ? -1 : 1);
  });

  it('caps the packing delay so overpacking starts you cut off, not already drowned', () => {
    expect(departureTime(world, 10)).toBe(10);
    expect(departureTime(world, 500)).toBeLessThanOrEqual(world.latestSafe + 12);
  });
});

describe('shop rules', () => {
  it('buys, refuses when broke or at the limit, sells for half, equips skins', () => {
    let w = { ...newWallet(), coins: 500 };
    w = buy(w, 'snorkel').wallet;
    expect(w.coins).toBe(200);
    expect(buy(w, 'snorkel').error).toMatch(/already own/);
    expect(buy(w, 'chassis').error).toMatch(/Not enough/);
    w = sell(w, 'snorkel').wallet;
    expect(w.coins).toBe(350);
    expect(w.owned.snorkel).toBeUndefined();
    expect(sell(w, 'skin-classic').error).toBeTruthy();
    expect(equip(w, 'skin-gold').error).toMatch(/Buy it first/);
    w = buy(w, 'skin-rescue').wallet;
    w = equip(w, 'skin-rescue').wallet;
    expect(w.equippedSkin).toBe('skin-rescue');
  });

  it('turns upgrades into car stats and banks coins from score', () => {
    const w = { ...newWallet(), owned: { 'skin-classic': 1, snorkel: 1, tyres: 1, chassis: 1, repair: 2 } };
    expect(modsFromWallet(w)).toEqual({ speed: 1.15, armour: 0.35, maxHealth: 130, repairKits: 2 });
    const { wallet, earned } = settleRun(w, 1234, 1);
    expect(earned).toBe(123);
    expect(wallet.owned.repair).toBe(1);
    expect(wallet.bestScore).toBe(1234);
  });
});
