import { getSettings } from './settings';

/**
 * Spoken hints for Easy mode, using the browser's built-in speech (no internet needed: it uses the voices
 * already installed on the computer). Nothing here ever throws: if speech is missing the captions on screen
 * still carry every message.
 */

export function canSpeak(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined';
}

let lastText = '';
let lastAt = 0;

/** Say a short line. Repeats of the same line within a few seconds are skipped so it never nags. */
export function say(text: string, opts: { interrupt?: boolean; force?: boolean } = {}): void {
  const s = getSettings();
  if (!opts.force && (!s.voice || !s.sound)) return;
  if (!canSpeak()) return;
  const now = Date.now();
  if (!opts.force && text === lastText && now - lastAt < 6000) return;
  lastText = text;
  lastAt = now;
  try {
    const synth = window.speechSynthesis;
    if (opts.interrupt !== false) synth.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = s.voiceLang === 'en' ? 'en-US' : s.voiceLang;
    u.rate = 0.92; // a little slower than normal
    u.volume = 1;
    synth.speak(u);
  } catch {
    /* speech is a bonus: ignore */
  }
}

export function stopSpeaking(): void {
  try {
    if (canSpeak()) window.speechSynthesis.cancel();
  } catch {
    /* ignore */
  }
}
