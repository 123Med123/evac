import type { DemoTown } from '../contracts';

/**
 * Search the towns that are saved inside the game, so something useful works with no internet.
 * Matches any word of the query against the town name and blurb, ignoring case and accents.
 * Best matches first; an empty query returns nothing.
 */
const norm = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

export function searchOffline(query: string, towns: DemoTown[]): DemoTown[] {
  const words = norm(query)
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 2);
  if (!words.length) return [];
  const scored = towns
    .map((t) => {
      const name = norm(t.name);
      const blurb = norm(t.blurb ?? '');
      const id = norm(t.id);
      let score = 0;
      for (const w of words) {
        if (name.includes(w)) score += 3;
        else if (id.includes(w)) score += 2;
        else if (blurb.includes(w)) score += 1;
      }
      return { t, score };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score);
  return scored.map((x) => x.t);
}
