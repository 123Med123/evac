import { accessToken, currentUserId } from '../auth/auth';
import { LocalScoreRepository, cleanName, setScoreRepository, type ListOptions, type NewScore, type PlayMode, type ScoreEntry, type ScoreRepository } from './highScores';

/**
 * High scores in a Supabase table (see supabase/schema.sql), talking to Supabase's REST interface with plain
 * fetch, so no extra package is needed. The anon key is public by design; the table's row-level-security
 * policies decide what it may do (read, add, delete, and change only the name).
 *
 * If Supabase cannot be reached (offline, wrong key, outage) the game keeps working: every call falls back to
 * the scores saved in this browser, so nobody ever loses a score or sees an error page.
 */

interface Row {
  id: string;
  name: string;
  score: number;
  mode: PlayMode;
  town: string;
  rescues: number;
  user_id?: string | null;
  breakdown: ScoreEntry['breakdown'] | null;
  created_at: string;
}

type Fetch = (input: string, init?: RequestInit) => Promise<Response>;

export function fromRow(r: Row): ScoreEntry {
  return { id: r.id, name: r.name, score: r.score, mode: r.mode, town: r.town, rescues: r.rescues, userId: r.user_id ?? undefined, breakdown: r.breakdown ?? undefined, createdAt: r.created_at };
}

export class SupabaseScoreRepository implements ScoreRepository {
  private readonly base: string;
  constructor(
    url: string,
    private readonly anonKey: string,
    private readonly doFetch: Fetch = (i, init) => fetch(i, init),
    table = 'scores',
    /** The signed-in player, if any: their token is sent instead of the anon key and new scores are theirs. */
    private readonly who: () => { token: string | null; userId: string | null } = () => ({ token: null, userId: null }),
  ) {
    this.base = `${url.replace(/\/+$/, '')}/rest/v1/${table}`;
  }

  private headers(extra: Record<string, string> = {}): Record<string, string> {
    return { apikey: this.anonKey, Authorization: `Bearer ${this.who().token ?? this.anonKey}`, 'Content-Type': 'application/json', ...extra };
  }

  private async send(url: string, init: RequestInit): Promise<Response> {
    const res = await this.doFetch(url, init);
    if (!res.ok) throw new Error(`Supabase ${res.status}`);
    return res;
  }

  async list(opts: ListOptions = {}): Promise<ScoreEntry[]> {
    const q = new URLSearchParams({ select: '*', order: 'score.desc,created_at.asc', limit: String(opts.limit ?? 50) });
    if (opts.mode) q.set('mode', `eq.${opts.mode}`);
    if (opts.userId) q.set('user_id', `eq.${opts.userId}`);
    const res = await this.send(`${this.base}?${q}`, { headers: this.headers() });
    return ((await res.json()) as Row[]).map(fromRow);
  }

  async add(entry: NewScore): Promise<ScoreEntry> {
    const body = {
      name: cleanName(entry.name),
      score: Math.max(0, Math.round(entry.score)),
      mode: entry.mode,
      town: entry.town,
      rescues: entry.rescues,
      breakdown: entry.breakdown ?? null,
      user_id: this.who().userId,
    };
    const res = await this.send(this.base, { method: 'POST', headers: this.headers({ Prefer: 'return=representation' }), body: JSON.stringify(body) });
    const rows = (await res.json()) as Row[];
    if (!rows[0]) throw new Error('Supabase returned no row');
    return fromRow(rows[0]);
  }

  async update(id: string, patch: { name: string }): Promise<ScoreEntry | null> {
    const res = await this.send(`${this.base}?id=eq.${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: this.headers({ Prefer: 'return=representation' }),
      body: JSON.stringify({ name: cleanName(patch.name) }),
    });
    const rows = (await res.json()) as Row[];
    return rows[0] ? fromRow(rows[0]) : null;
  }

  async remove(id: string): Promise<boolean> {
    const res = await this.send(`${this.base}?id=eq.${encodeURIComponent(id)}`, { method: 'DELETE', headers: this.headers({ Prefer: 'return=representation' }) });
    return ((await res.json()) as Row[]).length > 0;
  }
}

/** Use `primary` (Supabase) when it works, otherwise the local copy. Local and online scores are listed together. */
export class FallbackScoreRepository implements ScoreRepository {
  constructor(
    private readonly primary: ScoreRepository,
    private readonly local: ScoreRepository,
  ) {}

  async list(opts: ListOptions = {}): Promise<ScoreEntry[]> {
    const mine = await this.local.list(opts);
    try {
      const online = await this.primary.list(opts);
      return [...online, ...mine].sort((a, b) => b.score - a.score).slice(0, opts.limit ?? 50);
    } catch {
      return mine;
    }
  }

  async add(entry: NewScore): Promise<ScoreEntry> {
    try {
      return await this.primary.add(entry);
    } catch {
      return this.local.add(entry);
    }
  }

  async update(id: string, patch: { name: string }): Promise<ScoreEntry | null> {
    const local = await this.local.update(id, patch);
    if (local) return local;
    return this.primary.update(id, patch);
  }

  async remove(id: string): Promise<boolean> {
    if (await this.local.remove(id)) return true;
    return this.primary.remove(id);
  }
}

/** Call once at start-up: switches the game to Supabase when the two environment values are present. */
export function installScoreRepository(env: { VITE_SUPABASE_URL?: string; VITE_SUPABASE_ANON_KEY?: string } = import.meta.env as Record<string, string | undefined>): boolean {
  const url = env.VITE_SUPABASE_URL?.trim();
  const key = env.VITE_SUPABASE_ANON_KEY?.trim();
  if (!url || !key) return false;
  setScoreRepository(new FallbackScoreRepository(new SupabaseScoreRepository(url, key, undefined, 'scores', () => ({ token: accessToken(), userId: currentUserId() })), new LocalScoreRepository()));
  return true;
}
