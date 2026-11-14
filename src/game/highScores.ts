import type { ScoreBreakdown } from './scoring';

/**
 * High scores: add, change (the name) and delete. The game only talks to the `ScoreRepository` interface, so the
 * storage behind it can be swapped without touching any screen:
 *
 *   - `LocalScoreRepository` (default) keeps them in this browser, so the game works with no internet at all.
 *   - A Supabase-backed class that implements the same four methods can be registered at start-up with
 *     `setScoreRepository(new SupabaseScoreRepository(...))`. Nothing else in the game needs to change.
 *
 * Fields are camelCase here; a database adapter maps them to its own column names.
 */

export type PlayMode = 'standard' | 'easy';

export interface ScoreEntry {
  id: string;
  name: string;
  score: number;
  mode: PlayMode;
  town: string;
  rescues: number;
  /** The signed-in player who set it (absent for guest and offline scores). */
  userId?: string;
  breakdown?: ScoreBreakdown;
  /** ISO date-time. */
  createdAt: string;
}

export type NewScore = Omit<ScoreEntry, 'id' | 'createdAt'>;

export interface ListOptions {
  mode?: PlayMode;
  limit?: number;
  /** Only this player's scores. */
  userId?: string;
}

export interface ScoreRepository {
  /** Best first. */
  list(opts?: ListOptions): Promise<ScoreEntry[]>;
  add(entry: NewScore): Promise<ScoreEntry>;
  /** Only the player name can be changed afterwards (a score is a record of what happened). */
  update(id: string, patch: { name: string }): Promise<ScoreEntry | null>;
  remove(id: string): Promise<boolean>;
}

export const MAX_NAME = 24;

/** Trim, collapse spaces, strip control characters, cap the length; never empty. */
export function cleanName(raw: string): string {
  // eslint-disable-next-line no-control-regex
  const n = raw.replace(/[\u0000-\u001f\u007f]/g, '').replace(/\s+/g, ' ').trim().slice(0, MAX_NAME);
  return n || 'Anonymous';
}

const KEY = 'evac.scores.v1';
const KEEP = 200;

interface Store {
  getItem(k: string): string | null;
  setItem(k: string, v: string): void;
}

function safeStorage(): Store | null {
  try {
    return typeof window === 'undefined' ? null : window.localStorage;
  } catch {
    return null;
  }
}

export class LocalScoreRepository implements ScoreRepository {
  private mem: ScoreEntry[] | null = null;
  constructor(private readonly store: Store | null = safeStorage()) {}

  private load(): ScoreEntry[] {
    if (this.mem) return this.mem;
    try {
      const raw = this.store?.getItem(KEY);
      const j = raw ? (JSON.parse(raw) as ScoreEntry[]) : [];
      this.mem = Array.isArray(j) ? j.filter((e) => e && typeof e.score === 'number' && typeof e.id === 'string') : [];
    } catch {
      this.mem = [];
    }
    return this.mem;
  }

  private save(list: ScoreEntry[]): void {
    this.mem = list;
    try {
      this.store?.setItem(KEY, JSON.stringify(list));
    } catch {
      /* storage full or blocked: scores still work until the page closes */
    }
  }

  async list(opts: ListOptions = {}): Promise<ScoreEntry[]> {
    const all = this.load().filter((e) => (!opts.mode || e.mode === opts.mode) && (!opts.userId || e.userId === opts.userId));
    all.sort((a, b) => b.score - a.score || a.createdAt.localeCompare(b.createdAt));
    return all.slice(0, opts.limit ?? 50).map((e) => ({ ...e }));
  }

  async add(entry: NewScore): Promise<ScoreEntry> {
    const e: ScoreEntry = {
      ...entry,
      name: cleanName(entry.name),
      score: Math.max(0, Math.round(entry.score)),
      id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
      createdAt: new Date().toISOString(),
    };
    const next = [...this.load(), e].sort((a, b) => b.score - a.score).slice(0, KEEP);
    this.save(next);
    return { ...e };
  }

  async update(id: string, patch: { name: string }): Promise<ScoreEntry | null> {
    const list = this.load().map((e) => ({ ...e }));
    const hit = list.find((e) => e.id === id);
    if (!hit) return null;
    hit.name = cleanName(patch.name);
    this.save(list);
    return { ...hit };
  }

  async remove(id: string): Promise<boolean> {
    const list = this.load();
    const next = list.filter((e) => e.id !== id);
    if (next.length === list.length) return false;
    this.save(next);
    return true;
  }
}

let repo: ScoreRepository | null = null;

/** The repository the game uses. Defaults to local storage. */
export function getScoreRepository(): ScoreRepository {
  if (!repo) repo = new LocalScoreRepository();
  return repo;
}

/** Plug in another storage (for example the Supabase one). */
export function setScoreRepository(r: ScoreRepository): void {
  repo = r;
}

/** Is this score good enough to be in the top `n` of its mode? (Used to say "New high score!".) */
export async function isHighScore(score: number, mode: PlayMode, n = 10): Promise<boolean> {
  if (score <= 0) return false;
  const top = await getScoreRepository().list({ mode, limit: n });
  return top.length < n || score > top[top.length - 1]!.score;
}
