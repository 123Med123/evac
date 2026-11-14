import { t } from './i18n';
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

// ---------------------------------------------------------------- recorded clips and captions

/** Names of the recorded English clips (public/audio/voice/en). */
export type VoiceKey =
  | 'welcome' | 'how_to_start' | 'pack_now' | 'bag_done' | 'leaving_home' | 'turn_left' | 'turn_right' | 'go_straight'
  | 'turn_around' | 'slow_down' | 'water_ahead' | 'water_deep_stop' | 'pickup_here' | 'person_aboard' | 'shelter_ahead'
  | 'arrived_safe' | 'rescue_done' | 'health_low' | 'crash' | 'paused' | 'resumed' | 'game_over' | 'well_done'
  | 'saved_score' | 'offline_ok';

interface Clip {
  file: string;
  text: string;
}
let clips: Record<string, Clip> | undefined;

async function manifest(): Promise<Record<string, Clip>> {
  if (clips) return clips;
  try {
    const res = await fetch(`${import.meta.env.BASE_URL}audio/voice/manifest.json`);
    const j = (await res.json()) as { lang: string; key: string; file: string; text: string }[];
    clips = Object.fromEntries(j.filter((x) => x.lang === 'en').map((x) => [x.key, { file: x.file, text: x.text }]));
  } catch {
    clips = {};
  }
  return clips;
}

const captionListeners = new Set<(line: string) => void>();
/** Subscribe to the words of spoken lines (for on-screen captions). Returns an unsubscribe function. */
export function onCaption(l: (line: string) => void): () => void {
  captionListeners.add(l);
  return () => {
    captionListeners.delete(l);
  };
}

let clipAudio: HTMLAudioElement | null = null;

function playClip(file: string): void {
  try {
    stopSpeaking();
    clipAudio?.pause();
    clipAudio = new Audio(`${import.meta.env.BASE_URL}audio/voice/${file}`);
    void clipAudio.play().catch(() => undefined);
  } catch {
    /* sound is a bonus */
  }
}

/**
 * Say something by its key: play the recorded clip when there is one for the language (English), otherwise
 * read the translated line with the computer's own voice. The words always appear as a caption (if captions are
 * on), so a person who cannot hear, or has the sound off, loses nothing.
 */
export function speakKey(clip: VoiceKey | null, textKey: string, vars: Record<string, string | number> = {}): void {
  const s = getSettings();
  const lang = s.voiceLang;
  const fallback = t(textKey, vars);
  const wantSound = s.voice && s.sound;
  if (clip && lang === 'en') {
    void manifest().then((m) => {
      const c = m[clip];
      const words = c?.text ?? fallback;
      if (getSettings().captions) captionListeners.forEach((l) => l(words));
      if (!wantSound) return;
      if (c) playClip(c.file);
      else say(words, { force: true });
    });
    return;
  }
  if (s.captions) captionListeners.forEach((l) => l(fallback));
  if (wantSound) say(fallback);
}
