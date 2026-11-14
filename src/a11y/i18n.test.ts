import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import en from './en.json';
import { LANGUAGES, loadLanguage, t } from './i18n';

const root = new URL('../../public/', import.meta.url);
const read = (p: string) => JSON.parse(readFileSync(new URL(p, root), 'utf8')) as Record<string, string>;
const holes = (s: string) => (s.match(/[{]\w+[}]/g) ?? []).sort().join();

describe('Easy mode languages', () => {
  const base = en as Record<string, string>;

  it('has a file for every listed language, with exactly the English keys', () => {
    for (const l of LANGUAGES.filter((x) => x.code !== 'en')) {
      const d = read(`locales/simple/${l.code}.json`);
      expect(Object.keys(d).sort(), l.code).toEqual(Object.keys(base).sort());
    }
  });

  it('keeps every {n} placeholder, and never leaves a line empty', () => {
    for (const l of LANGUAGES.filter((x) => x.code !== 'en')) {
      const d = read(`locales/simple/${l.code}.json`);
      for (const [k, v] of Object.entries(d)) {
        expect(v.trim().length, `${l.code} ${k}`).toBeGreaterThan(0);
        expect(holes(v), `${l.code} ${k}`).toBe(holes(base[k]!));
      }
    }
  });

  it('looks lines up, fills placeholders and falls back to English', () => {
    expect(t('drive.go')).toBe('Go');
    expect(t('drive.distance', { n: 120 })).toBe('120 metres');
    expect(t('howto.progress', { n: 3 })).toBe('Step 3 of 8');
    expect(t('no.such.key')).toBe('no.such.key');
  });

  it('marks Urdu as right-to-left and every other language as left-to-right', () => {
    expect(LANGUAGES.filter((l) => l.rtl).map((l) => l.code)).toEqual(['ur']);
  });

  it('can switch language when a file cannot be loaded (stays in English)', async () => {
    await loadLanguage('xx');
    expect(t('drive.stop')).toBe('Stop');
  });
});

describe('recorded voice clips', () => {
  const manifest = read('audio/voice/manifest.json') as unknown as { lang: string; key: string; file: string; text: string }[];

  it('lists 25 English clips and every file exists', () => {
    expect(manifest).toHaveLength(25);
    for (const c of manifest) expect(existsSync(new URL(`audio/voice/${c.file}`, root)), c.file).toBe(true);
  });

  it('has the clips the game asks for', () => {
    const keys = new Set(manifest.map((c) => c.key));
    for (const k of ['turn_left', 'turn_right', 'water_ahead', 'water_deep_stop', 'health_low', 'pickup_here', 'person_aboard', 'shelter_ahead', 'arrived_safe', 'rescue_done', 'crash', 'paused', 'resumed', 'pack_now']) {
      expect(keys.has(k), k).toBe(true);
    }
  });
});
