import { getSettings } from './settings';

/**
 * Short non-speech sound cues for Easy mode (left, right, straight, arrive, danger, success, error, click).
 * They mark a change of state and are always paired with the same message on screen, so they are never the
 * only signal. They follow the player's sound setting and never throw.
 */
export type Cue = 'left' | 'right' | 'straight' | 'arrive' | 'danger' | 'success' | 'error' | 'click';

const cache = new Map<Cue, HTMLAudioElement>();

export function playCue(name: Cue): void {
  if (typeof window === 'undefined' || typeof Audio === 'undefined') return;
  const s = getSettings();
  if (!s.sound) return;
  try {
    let a = cache.get(name);
    if (!a) {
      a = new Audio(`${import.meta.env.BASE_URL}audio/cue_${name}.ogg`);
      a.preload = 'auto';
      cache.set(name, a);
    }
    a.volume = 0.7;
    a.currentTime = 0;
    void a.play().catch(() => undefined); // the browser may block sound until the first click: that is fine
  } catch {
    /* sound is a bonus */
  }
}
