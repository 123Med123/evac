import { useSyncExternalStore } from 'react';
import en from './en.json';
import { getSettings, subscribeSettings } from './settings';

/**
 * Plain-language text in several languages for the Easy mode screens. English is built in (so the game works
 * with no network at all); the other ten languages are small JSON files saved inside the game under
 * locales/simple/. Any missing key falls back to English. These translations are drafts: they have not yet
 * been checked by native speakers, and the settings screen says so.
 */
export type Dict = Record<string, string>;

export interface Language {
  code: string;
  /** The language written in itself, so people can find theirs. */
  native: string;
  rtl: boolean;
}

export const LANGUAGES: Language[] = [
  { code: 'en', native: 'English', rtl: false },
  { code: 'hi', native: 'हिन्दी', rtl: false },
  { code: 'te', native: 'తెలుగు', rtl: false },
  { code: 'ta', native: 'தமிழ்', rtl: false },
  { code: 'bn', native: 'বাংলা', rtl: false },
  { code: 'mr', native: 'मराठी', rtl: false },
  { code: 'gu', native: 'ગુજરાતી', rtl: false },
  { code: 'kn', native: 'ಕನ್ನಡ', rtl: false },
  { code: 'ml', native: 'മലയാളം', rtl: false },
  { code: 'ur', native: 'اردو', rtl: true },
  { code: 'es', native: 'Español', rtl: false },
];

const BUILT_IN = en as Dict;
let dict: Dict = BUILT_IN;
let code = 'en';
let version = 0;
const listeners = new Set<() => void>();
const cache = new Map<string, Dict>();

function apply(lang: string): void {
  code = lang;
  dict = lang === 'en' ? BUILT_IN : { ...BUILT_IN, ...(cache.get(lang) ?? {}) };
  version++;
  if (typeof document !== 'undefined') {
    document.documentElement.lang = lang;
    document.documentElement.dir = LANGUAGES.find((l) => l.code === lang)?.rtl ? 'rtl' : 'ltr';
  }
  listeners.forEach((l) => l());
}

/** Load a language file (once) and switch to it. An unknown or unreachable language keeps English. */
export async function loadLanguage(lang: string): Promise<void> {
  if (!LANGUAGES.some((l) => l.code === lang)) lang = 'en';
  if (lang !== 'en' && !cache.has(lang)) {
    try {
      const res = await fetch(`${import.meta.env.BASE_URL}locales/simple/${lang}.json`);
      if (!res.ok) throw new Error(String(res.status));
      cache.set(lang, (await res.json()) as Dict);
    } catch {
      lang = 'en';
    }
  }
  apply(lang);
}

/** Look up a line and fill in {n}-style placeholders. */
export function t(key: string, vars: Record<string, string | number> = {}): string {
  const raw = dict[key] ?? BUILT_IN[key] ?? key;
  return raw.replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? `{${k}}`));
}

export const currentLanguage = (): string => code;

/** For components: returns t, and re-renders when the language changes. */
export function useT(): typeof t {
  useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => version,
    () => version,
  );
  return t;
}

/** Call once at start-up: use the saved language, and follow later changes in the settings. */
export function initI18n(): void {
  void loadLanguage(getSettings().voiceLang);
  subscribeSettings(() => {
    const want = getSettings().voiceLang;
    if (want !== code) void loadLanguage(want);
  });
}
