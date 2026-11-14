import { describe, expect, it } from 'vitest';
import type { DemoTown } from '../contracts';
import { searchOffline } from './offlineSearch';

const towns = [
  { id: 'ellicott-city', name: 'Ellicott City, Maryland', blurb: 'Flash flood on Main Street', file: 'demo/a.json' },
  { id: 'hyderabad-musi', name: 'Hyderabad: Musi river', blurb: 'River flood in the old city', file: 'demo/b.json' },
  { id: 'chennai-velachery', name: 'Chennai: Velachery', blurb: 'The 2015 floods', file: 'demo/c.json' },
] as unknown as DemoTown[];

describe('searchOffline', () => {
  it('finds a town by part of its name, ignoring case', () => {
    expect(searchOffline('ellicott', towns)[0]?.id).toBe('ellicott-city');
    expect(searchOffline('CHENNAI', towns)[0]?.id).toBe('chennai-velachery');
  });
  it('matches the description too and ranks name matches first', () => {
    expect(searchOffline('river', towns)[0]?.id).toBe('hyderabad-musi');
    expect(searchOffline('musi hyderabad river', towns)).toHaveLength(1);
  });
  it('returns nothing for empty or unknown queries', () => {
    expect(searchOffline('', towns)).toEqual([]);
    expect(searchOffline('  ', towns)).toEqual([]);
    expect(searchOffline('atlantis', towns)).toEqual([]);
  });
});
