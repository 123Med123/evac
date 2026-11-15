import { useEffect, useRef } from 'react';
import { TEXT_SCALES, setSettings, useSettings } from '../a11y/settings';
import { LANGUAGES, useT } from '../a11y/i18n';
import { say } from '../a11y/voice';
import { useModalFocus } from '../ui/useModalFocus';

/** Comfort settings: text size, contrast, spoken help, calm motion. Reachable from the start screen and the pause menu. */
export function A11yPanel({ onClose }: { onClose: () => void }) {
  const s = useSettings();
  const t = useT();
  const closeRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  useModalFocus(panelRef);
  useEffect(() => {
    closeRef.current?.focus();
    const key = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', key, true);
    return () => window.removeEventListener('keydown', key, true);
  }, [onClose]);

  const idx = Math.max(0, TEXT_SCALES.findIndex((t) => t >= s.textScale));
  const bigger = () => setSettings({ textScale: TEXT_SCALES[Math.min(TEXT_SCALES.length - 1, idx + 1)]! });
  const smaller = () => setSettings({ textScale: TEXT_SCALES[Math.max(0, idx - 1)]! });

  const toggle = (label: string, hint: string, on: boolean, set: (v: boolean) => void) => (
    <div className="a11y-row">
      <div>
        <strong id={`sw-${label.replace(/[^a-z0-9]+/gi, '-')}`}>{label}</strong>
        <span id={`sw-${label.replace(/[^a-z0-9]+/gi, '-')}-hint`}>{hint}</span>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={on}
        aria-labelledby={`sw-${label.replace(/[^a-z0-9]+/gi, '-')}`}
        aria-describedby={`sw-${label.replace(/[^a-z0-9]+/gi, '-')}-hint`}
        onClick={() => set(!on)}
        className="a11y-switch"
      >
        {on ? 'On' : 'Off'}
      </button>
    </div>
  );

  return (
    <div className="a11y-backdrop">
      <div className="a11y-panel" role="dialog" aria-modal="true" aria-label="Comfort settings" ref={panelRef}>
        <h2>Comfort settings</h2>
        <p>These stay on this computer and work with no internet.</p>

        <div className="a11y-row">
          <div>
            <strong>Text size</strong>
            <span>{Math.round(s.textScale * 100)} percent</span>
          </div>
          <div className="a11y-size">
            <button type="button" onClick={smaller} disabled={idx === 0}>
              A− Smaller
            </button>
            <button type="button" onClick={bigger} disabled={idx === TEXT_SCALES.length - 1}>
              A+ Bigger
            </button>
          </div>
        </div>
        {toggle('High contrast', 'Stronger colours and borders', s.contrast === 'high', (v) => setSettings({ contrast: v ? 'high' : 'normal' }))}
        {toggle('Spoken help', 'Reads directions and messages aloud', s.voice, (v) => {
          setSettings({ voice: v });
          if (v) say('Spoken help is on.', { force: true });
        })}
        {toggle('Calm screen', 'Less movement and no flashing', s.motion === 'reduced', (v) => setSettings({ motion: v ? 'reduced' : 'full' }))}
        {toggle('Dark screen', 'A dark background with light writing. Turn it off for a light screen.', s.theme === 'dark', (v) => setSettings({ theme: v ? 'dark' : 'light' }))}
        {s.mode === 'easy' &&
          toggle('Car drives itself', 'Off: you press GO and STOP. On: the car goes by itself and only stops for people and shelters.', s.assist === 'auto', (v) => setSettings({ assist: v ? 'auto' : 'steer' }))}

        <div className="a11y-row">
          <div>
            <strong>{t('settings.language')}</strong>
            <span>Language of the Easy mode screens and the spoken help</span>
          </div>
          <select className="a11y-select" value={s.voiceLang} onChange={(e) => setSettings({ voiceLang: e.target.value })} aria-label={t('settings.language')}>
            {LANGUAGES.map((l) => (
              <option key={l.code} value={l.code}>
                {l.native}
              </option>
            ))}
          </select>
        </div>
        {toggle('Sound captions', 'Shows the words of spoken help on the screen', s.captions, (v) => setSettings({ captions: v }))}
        {s.voiceLang !== 'en' && (
          <p className="account-note" role="note">
            This translation is a draft that has not yet been checked by a native speaker. Some labels are still in English. In a real flood, follow local alerts and official guidance.
          </p>
        )}

        <button ref={closeRef} type="button" className="easy-primary" onClick={onClose}>
          Done
        </button>
      </div>
    </div>
  );
}

/** The first choice on the start screen: Easy mode or the standard game. */
export function ModePicker({ mode, onPick, onOpenSettings }: { mode: 'standard' | 'easy'; onPick: (m: 'standard' | 'easy') => void; onOpenSettings: () => void }) {
  return (
    <section className="mode-picker" aria-label="Choose how to play">
      <button type="button" className="mode-card" data-on={mode === 'easy'} aria-pressed={mode === 'easy'} onClick={() => onPick('easy')}>
        <strong>Easy mode</strong>
        <span>The car steers itself. You choose when to go and stop. Big buttons, spoken help, no rush.</span>
      </button>
      <button type="button" className="mode-card" data-on={mode === 'standard'} aria-pressed={mode === 'standard'} onClick={() => onPick('standard')}>
        <strong>Standard mode</strong>
        <span>The full game. You steer with the arrow keys and race the rising flood.</span>
      </button>
      <button type="button" className="mode-settings" onClick={onOpenSettings}>
        Comfort settings: text size, contrast, voice
      </button>
    </section>
  );
}
