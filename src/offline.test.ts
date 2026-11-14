import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Offline guarantee: only the optional online features may talk to the internet (address search and weather).
 * Everything the game needs to play (towns, audio, models, fonts, scores) must load from this computer.
 */
const ROOT = new URL('../', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const ALLOWED = new Set(['src/app/search.ts', 'src/data/geocode.ts', 'src/data/osmApi.ts', 'src/data/overpass.ts', 'src/data/terrain.ts', 'src/data/weather.ts']);

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (/\.(ts|tsx|css)$/.test(name) && !/\.test\.ts$/.test(name)) out.push(p);
  }
  return out;
}

describe('offline', () => {
  const files = walk(join(ROOT, 'src'));

  it('only the optional online features contain internet addresses that are fetched', () => {
    const offenders = files
      .filter((f) => /\b(fetch|XMLHttpRequest|WebSocket|EventSource)\b[^;\n]*https?:\/\//.test(readFileSync(f, 'utf8')) || /url\(\s*['"]?https?:\/\//.test(readFileSync(f, 'utf8')))
      .map((f) => relative(ROOT, f).split(sep).join('/'))
      .filter((f) => !ALLOWED.has(f));
    expect(offenders).toEqual([]);
  });

  it('loads no web fonts, scripts or styles from a CDN', () => {
    const html = readFileSync(join(ROOT, 'index.html'), 'utf8');
    expect(html).not.toMatch(/(src|href)=["']https?:\/\//);
    const css = files.filter((f) => f.endsWith('.css')).map((f) => readFileSync(f, 'utf8')).join('\n');
    expect(css).not.toMatch(/@import\s+url\(\s*["']?https?:/);
    expect(css).not.toMatch(/fonts\.googleapis|fonts\.gstatic/);
  });

  it('every saved town file referenced by the town list exists in the app', () => {
    const towns = JSON.parse(readFileSync(join(ROOT, 'public/demo/index.json'), 'utf8')) as { file: string }[];
    expect(towns.length).toBeGreaterThanOrEqual(7);
    for (const t of towns) expect(statSync(join(ROOT, 'public', t.file)).isFile()).toBe(true);
  });
});
