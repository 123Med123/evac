import { beforeEach, describe, expect, it } from 'vitest';
import { LocalScoreRepository, cleanName, MAX_NAME, type NewScore } from './highScores';

const mem = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
};
const entry = (score: number, over: Partial<NewScore> = {}): NewScore => ({ name: 'Sam', score, mode: 'standard', town: 'Ellicott City', rescues: 1, ...over });

describe('LocalScoreRepository', () => {
  let store: ReturnType<typeof mem>;
  let repo: LocalScoreRepository;
  beforeEach(() => {
    store = mem();
    repo = new LocalScoreRepository(store);
  });

  it('adds scores and lists them best first', async () => {
    await repo.add(entry(500));
    await repo.add(entry(1500, { name: 'Ana' }));
    await repo.add(entry(900));
    const list = await repo.list();
    expect(list.map((e) => e.score)).toEqual([1500, 900, 500]);
    expect(list[0]!.name).toBe('Ana');
    expect(list[0]!.id).toBeTruthy();
    expect(list[0]!.createdAt).toMatch(/^\d{4}-/);
  });

  it('keeps Easy and Standard apart and honours the limit', async () => {
    await repo.add(entry(100, { mode: 'easy' }));
    await repo.add(entry(200));
    await repo.add(entry(300));
    expect((await repo.list({ mode: 'easy' })).length).toBe(1);
    expect((await repo.list({ mode: 'standard' })).length).toBe(2);
    expect((await repo.list({ limit: 1 }))[0]!.score).toBe(300);
  });

  it('changes only the name', async () => {
    const a = await repo.add(entry(700));
    const u = await repo.update(a.id, { name: '  Grandma   Joan ' });
    expect(u?.name).toBe('Grandma Joan');
    expect(u?.score).toBe(700);
    expect(await repo.update('nope', { name: 'x' })).toBeNull();
  });

  it('deletes a score and reports whether anything was deleted', async () => {
    const a = await repo.add(entry(700));
    expect(await repo.remove(a.id)).toBe(true);
    expect(await repo.remove(a.id)).toBe(false);
    expect(await repo.list()).toHaveLength(0);
  });

  it('survives a reload (data is saved) and ignores corrupt storage', async () => {
    await repo.add(entry(321));
    const again = new LocalScoreRepository(store);
    expect((await again.list())[0]!.score).toBe(321);
    store.setItem('evac.scores.v1', '{not json');
    expect(await new LocalScoreRepository(store).list()).toEqual([]);
  });

  it('cleans names', () => {
    expect(cleanName('')).toBe('Anonymous');
    expect(cleanName('a'.repeat(100))).toHaveLength(MAX_NAME);
    expect(cleanName('bad\u0007name')).toBe('badname');
  });

  it('rounds and never stores a negative score', async () => {
    const a = await repo.add(entry(-5));
    const b = await repo.add(entry(10.6));
    expect(a.score).toBe(0);
    expect(b.score).toBe(11);
  });
});
