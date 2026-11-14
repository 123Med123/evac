import { useSyncExternalStore } from 'react';

/**
 * Accessibility settings, kept in this browser only (localStorage) and applied to the page as data attributes
 * so plain CSS can react to them. `mode: 'easy'` is the added Easy mode (the standard game is unchanged).
 */

export interface A11ySettings {
  mode: 'standard' | 'easy';
  /** 1 = normal; Easy mode starts bigger. */
  textScale: number;
  contrast: 'normal' | 'high';
  /** Read hints and events aloud (the browser's built-in speech: works offline). */
  voice: boolean;
  voiceLang: string;
  sound: boolean;
  motion: 'full' | 'reduced';
  /** Stop the 30-second light/dark switch (it can be tiring); Easy mode turns this on. */
  holdTheme: boolean;
  /** Show the words of every spoken line on the screen. */
  captions: boolean;
  /** 'steer' = the car steers itself, you choose when to go. 'auto' = the car also drives itself. */
  assist: 'off' | 'steer' | 'auto';
}

export const STANDARD_DEFAULTS: A11ySettings = {
  mode: 'standard',
  textScale: 1,
  contrast: 'normal',
  voice: false,
  voiceLang: 'en',
  sound: true,
  motion: 'full',
  holdTheme: false,
  captions: true,
  assist: 'off',
};

export const EASY_DEFAULTS: A11ySettings = {
  mode: 'easy',
  textScale: 1.3,
  contrast: 'normal',
  voice: true,
  voiceLang: 'en',
  sound: true,
  motion: 'reduced',
  holdTheme: true,
  captions: true,
  assist: 'steer',
};

export const TEXT_SCALES = [1, 1.15, 1.3, 1.5, 1.75] as const;

const KEY = 'evac.a11y.v1';

function read(): A11ySettings {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (raw) {
      const j = JSON.parse(raw) as Partial<A11ySettings>;
      return { ...STANDARD_DEFAULTS, ...j };
    }
  } catch {
    /* private window or blocked storage: fall through to defaults */
  }
  return { ...STANDARD_DEFAULTS };
}

let current: A11ySettings = typeof window === 'undefined' ? { ...STANDARD_DEFAULTS } : read();
const listeners = new Set<() => void>();

/** Put the settings on <html> so CSS can use them. */
export function applySettings(s: A11ySettings, root: HTMLElement = document.documentElement): void {
  root.dataset.mode = s.mode;
  root.dataset.contrast = s.contrast;
  root.dataset.motion = s.motion;
  root.style.setProperty('--ts', String(s.textScale));
}

export function getSettings(): A11ySettings {
  return current;
}

export function setSettings(patch: Partial<A11ySettings>): void {
  current = { ...current, ...patch };
  try {
    window.localStorage.setItem(KEY, JSON.stringify(current));
  } catch {
    /* settings still work for this visit */
  }
  if (typeof document !== 'undefined') applySettings(current);
  listeners.forEach((l) => l());
}

/** Switch to a mode and take on that mode's defaults (the player can still change each one afterwards). */
export function chooseMode(mode: 'standard' | 'easy'): void {
  setSettings(mode === 'easy' ? { ...EASY_DEFAULTS, voiceLang: current.voiceLang } : { ...STANDARD_DEFAULTS, voiceLang: current.voiceLang });
}

function subscribe(l: () => void): () => void {
  listeners.add(l);
  return () => listeners.delete(l);
}

export const subscribeSettings = subscribe;

export function useSettings(): A11ySettings {
  return useSyncExternalStore(subscribe, getSettings, getSettings);
}

/** True when the player (or their computer) asks for less motion. */
export function prefersReducedMotion(s: A11ySettings = current): boolean {
  if (s.motion === 'reduced') return true;
  return typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}

/** Test hook: put the store back to a known state. */
export function resetSettings(s: A11ySettings = STANDARD_DEFAULTS): void {
  current = { ...s };
  listeners.forEach((l) => l());
}

if (typeof document !== 'undefined') applySettings(current);
