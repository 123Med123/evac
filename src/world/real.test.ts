import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { Bundle, DemoTown } from '../contracts';
import { NEVER } from './build';
import { latestSafeDeparture, routeVia } from './route';
import { PICKUP_SECONDS, prepareWorld, RESCUE_SLACK } from './setup';

/** Every baked demo town (Friend B) must build into a fair, playable world with real flooding. */
const demoDir = new URL('../../public/demo/', import.meta.url);
const towns = JSON.parse(readFileSync(new URL('index.json', demoDir), 'utf8')) as DemoTown[];

describe.each(towns)('real town: $name', (town) => {
  const bundle = JSON.parse(readFileSync(new URL(town.file.replace(/^demo\//, ''), demoDir), 'utf8')) as Bundle;
  const w = prepareWorld(bundle);
  const targets = w.shelters.map((s) => s.node);

  it('builds roads, buildings and dry shelters', () => {
    expect(w.nodes.length).toBeGreaterThan(30);
    expect(w.buildings.length).toBeGreaterThan(50);
    expect(w.shelters.length).toBeGreaterThanOrEqual(1);
  });

  it('actually floods some streets', () => {
    expect(w.edges.filter((e) => e.blockTime < NEVER).length).toBeGreaterThan(3);
  });

  it('gives a fair escape window and a rescuable neighbour', () => {
    expect(latestSafeDeparture(w, w.home, targets)).toBeGreaterThanOrEqual(45);
    if (w.neighbour >= 0) expect(routeVia(w, w.home, w.neighbour, RESCUE_SLACK, targets, PICKUP_SECONDS)).not.toBeNull();
  });
});
