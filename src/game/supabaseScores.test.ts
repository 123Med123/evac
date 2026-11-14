import { describe, expect, it } from 'vitest';
import { LocalScoreRepository } from './highScores';
import { FallbackScoreRepository, SupabaseScoreRepository } from './supabaseScores';

interface Call {
  url: string;
  init?: RequestInit;
}

/** A fake Supabase: records the calls and answers with canned JSON. */
function fake(reply: unknown, status = 200) {
  const calls: Call[] = [];
  const doFetch = async (url: string, init?: RequestInit) => {
    calls.push({ url, init });
    return new Response(JSON.stringify(reply), { status, headers: { 'Content-Type': 'application/json' } });
  };
  return { calls, doFetch };
}

const row = { id: 'u1', name: 'Joan', score: 900, mode: 'easy', town: 'Hoboken', rescues: 2, breakdown: null, created_at: '2026-11-14T10:00:00Z' };
const mem = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
};

describe('SupabaseScoreRepository', () => {
  it('lists best first for a mode, with the key in the headers', async () => {
    const f = fake([row]);
    const repo = new SupabaseScoreRepository('https://x.supabase.co/', 'anon-key', f.doFetch);
    const list = await repo.list({ mode: 'easy', limit: 5 });
    expect(list).toEqual([{ id: 'u1', name: 'Joan', score: 900, mode: 'easy', town: 'Hoboken', rescues: 2, breakdown: undefined, createdAt: '2026-11-14T10:00:00Z' }]);
    const url = new URL(f.calls[0]!.url);
    expect(url.origin + url.pathname).toBe('https://x.supabase.co/rest/v1/scores');
    expect(url.searchParams.get('mode')).toBe('eq.easy');
    expect(url.searchParams.get('limit')).toBe('5');
    expect(url.searchParams.get('order')).toBe('score.desc,created_at.asc');
    const h = f.calls[0]!.init!.headers as Record<string, string>;
    expect(h.apikey).toBe('anon-key');
    expect(h.Authorization).toBe('Bearer anon-key');
  });

  it('adds a cleaned, rounded score and returns the stored row', async () => {
    const f = fake([row]);
    const repo = new SupabaseScoreRepository('https://x.supabase.co', 'k', f.doFetch);
    const saved = await repo.add({ name: '  Joan  ', score: 899.6, mode: 'easy', town: 'Hoboken', rescues: 2 });
    expect(saved.id).toBe('u1');
    expect(f.calls[0]!.init!.method).toBe('POST');
    expect(JSON.parse(f.calls[0]!.init!.body as string)).toMatchObject({ name: 'Joan', score: 900, mode: 'easy', town: 'Hoboken', rescues: 2 });
  });

  it('renames with a PATCH that sends only the name', async () => {
    const f = fake([{ ...row, name: 'Grandma' }]);
    const repo = new SupabaseScoreRepository('https://x.supabase.co', 'k', f.doFetch);
    const r = await repo.update('u1', { name: 'Grandma' });
    expect(r?.name).toBe('Grandma');
    expect(f.calls[0]!.init!.method).toBe('PATCH');
    expect(f.calls[0]!.url).toContain('id=eq.u1');
    expect(JSON.parse(f.calls[0]!.init!.body as string)).toEqual({ name: 'Grandma' });
  });

  it('deletes by id and says whether a row was removed', async () => {
    const hit = new SupabaseScoreRepository('https://x.supabase.co', 'k', fake([row]).doFetch);
    expect(await hit.remove('u1')).toBe(true);
    const miss = new SupabaseScoreRepository('https://x.supabase.co', 'k', fake([]).doFetch);
    expect(await miss.remove('nope')).toBe(false);
  });

  it('throws on a server error so a fallback can take over', async () => {
    const repo = new SupabaseScoreRepository('https://x.supabase.co', 'k', fake({ message: 'no' }, 401).doFetch);
    await expect(repo.list()).rejects.toThrow('401');
  });
});

describe('FallbackScoreRepository', () => {
  const entry = { name: 'Sam', score: 500, mode: 'standard' as const, town: 'Ellicott City', rescues: 1 };

  it('uses Supabase when it works', async () => {
    const f = fake([row]);
    const repo = new FallbackScoreRepository(new SupabaseScoreRepository('https://x.supabase.co', 'k', f.doFetch), new LocalScoreRepository(mem()));
    const saved = await repo.add(entry);
    expect(saved.id).toBe('u1');
  });

  it('keeps working offline: saves locally, lists local scores, and edits them', async () => {
    const down = new SupabaseScoreRepository('https://x.supabase.co', 'k', async () => {
      throw new Error('offline');
    });
    const repo = new FallbackScoreRepository(down, new LocalScoreRepository(mem()));
    const saved = await repo.add(entry);
    expect((await repo.list()).map((e) => e.id)).toEqual([saved.id]);
    expect((await repo.update(saved.id, { name: 'Sammy' }))?.name).toBe('Sammy');
    expect(await repo.remove(saved.id)).toBe(true);
    expect(await repo.list()).toEqual([]);
  });

  it('merges online and local scores, best first', async () => {
    const f = fake([row]);
    const local = new LocalScoreRepository(mem());
    await local.add({ ...entry, score: 2000, mode: 'easy' });
    const repo = new FallbackScoreRepository(new SupabaseScoreRepository('https://x.supabase.co', 'k', f.doFetch), local);
    expect((await repo.list({ mode: 'easy' })).map((e) => e.score)).toEqual([2000, 900]);
  });
});
