import { useEffect } from 'react';
import type { Arrow } from '../game/assist';
import { ARROW_TEXT, CLOCK, EASY_TEXT, distanceText, goalText } from '../a11y/easyText';
import { playCue } from '../a11y/cues';
import { say } from '../a11y/voice';

/**
 * The Easy mode drive screen overlay: one big arrow, one plain sentence, two huge buttons.
 * Everything that matters is also on screen as text, so the spoken help is a bonus and never the only channel.
 */
export interface EasyHudData {
  arrow: Arrow;
  distanceM: number;
  /** The car is moving or about to (GO latched or a key held). */
  going: boolean;
  noRoad: boolean;
  health: number;
  maxHealth: number;
  score: number;
  rescues: number;
  floodIn: number;
  mission: { aboard: boolean; neighbour: boolean; left: number } | null;
  toast: string;
  depth: number;
}

interface Props {
  data: EasyHudData;
  shelterName: string;
  helpOpen: boolean;
  onGo: () => void;
  onStop: () => void;
  onPause: () => void;
  onHelp: () => void;
}

function ArrowGlyph({ arrow }: { arrow: Arrow }) {
  if (arrow === 'stop')
    return (
      <svg viewBox="0 0 100 100" aria-hidden>
        <polygon points="30,6 70,6 94,30 94,70 70,94 30,94 6,70 6,30" fill="var(--easy-stop)" />
        <rect x="26" y="42" width="48" height="16" rx="3" fill="#fff" />
      </svg>
    );
  if (arrow === 'arrive')
    return (
      <svg viewBox="0 0 100 100" aria-hidden>
        <circle cx="50" cy="50" r="44" fill="var(--easy-go)" />
        <path d="M28 52 L44 68 L74 34" fill="none" stroke="#fff" strokeWidth="11" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  const rot = arrow === 'left' ? -65 : arrow === 'right' ? 65 : 0;
  return (
    <svg viewBox="0 0 100 100" aria-hidden style={{ transform: `rotate(${rot}deg)` }}>
      <path d="M50 6 L90 52 L64 52 L64 94 L36 94 L36 52 L10 52 Z" fill="var(--easy-arrow)" stroke="#000" strokeOpacity=".35" strokeWidth="2" />
    </svg>
  );
}

export function EasyHud({ data, shelterName, helpOpen, onGo, onStop, onPause, onHelp }: Props) {
  const { arrow } = data;
  const hp = Math.max(0, data.health / data.maxHealth);
  const line = data.noRoad ? EASY_TEXT.noRoad : !data.going && arrow === 'none' ? EASY_TEXT.waiting : ARROW_TEXT[arrow];

  // Speak turns and stops, but never "straight on" (that would nag).
  useEffect(() => {
    if (arrow === 'left' || arrow === 'right' || arrow === 'arrive') playCue(arrow);
    if (arrow === 'left' || arrow === 'right' || arrow === 'arrive' || arrow === 'stop') say(ARROW_TEXT[arrow], { interrupt: false });
  }, [arrow]);
  useEffect(() => {
    if (data.noRoad) say(EASY_TEXT.noRoad);
  }, [data.noRoad]);
  const wet = data.depth > 0.04;
  useEffect(() => {
    if (wet) playCue('danger');
  }, [wet]);

  return (
    <div className="easy-hud">
      <section className="easy-card easy-goal" aria-live="polite">
        <span className="easy-label">Your goal</span>
        <strong>{goalText(data.mission, shelterName)}</strong>
        <span>{distanceText(data.distanceM)}</span>
        {data.mission && data.mission.left >= 0 && <span className="easy-sub">Time left for this: {CLOCK(data.mission.left)}</span>}
      </section>

      <section className="easy-card easy-arrow" aria-live="polite" data-arrow={arrow}>
        <ArrowGlyph arrow={arrow} />
        <strong>{line}</strong>
      </section>

      <section className="easy-card easy-status">
        <div className="easy-meter" role="meter" aria-label="Car health" aria-valuemin={0} aria-valuemax={data.maxHealth} aria-valuenow={Math.round(data.health)} data-low={hp < 0.35}>
          <span className="easy-label">Car health</span>
          <div className="easy-bar">
            <span style={{ width: `${hp * 100}%` }} />
          </div>
          <span>{hp >= 0.7 ? 'Good' : hp >= 0.35 ? 'Damaged' : 'Very damaged'}</span>
        </div>
        <div>
          <span className="easy-label">Score</span>
          <strong>{data.score.toLocaleString()}</strong>
        </div>
        <div>
          <span className="easy-label">People helped</span>
          <strong>{data.rescues}</strong>
        </div>
        <div>
          <span className="easy-label">{data.floodIn > 0 ? 'Flood is highest in' : 'Flood is at its highest'}</span>
          <strong>{data.floodIn > 0 ? CLOCK(data.floodIn) : 'now'}</strong>
        </div>
      </section>

      {data.toast && (
        <p className="easy-toast" role="status">
          {data.toast}
        </p>
      )}
      {data.depth > 0.04 && (
        <p className="easy-warn" role="alert">
          Water on the road: the car is slowing down.
        </p>
      )}

      <div className="easy-controls">
        <button type="button" className="easy-btn easy-btn-go" onClick={onGo} aria-pressed={data.going}>
          <span aria-hidden>▶</span> {EASY_TEXT.go}
          <small>{data.going ? 'Driving' : 'Space bar or Up arrow'}</small>
        </button>
        <button type="button" className="easy-btn easy-btn-stop" onClick={onStop}>
          <span aria-hidden>■</span> {EASY_TEXT.stop}
          <small>Down arrow</small>
        </button>
        <button type="button" className="easy-btn easy-btn-small" onClick={onPause}>
          {EASY_TEXT.pause}
          <small>Esc</small>
        </button>
        <button type="button" className="easy-btn easy-btn-small" onClick={onHelp} aria-expanded={helpOpen}>
          {EASY_TEXT.help}
          <small>H</small>
        </button>
      </div>

      {helpOpen && (
        <div className="easy-help" role="dialog" aria-label="Help">
          <h2>How to play</h2>
          <ul>
            <li>The car steers itself along a safe road. You choose when to go.</li>
            <li>
              <kbd>Space</kbd> or <kbd>Up arrow</kbd> (or the green button): go. Hold it, or click the button once to keep going.
            </li>
            <li>
              <kbd>Down arrow</kbd> (or the red button): stop.
            </li>
            <li>Drive to the orange person first, then to the green shelter.</li>
            <li>
              <kbd>Esc</kbd> pauses. <kbd>M</kbd> mutes. <kbd>V</kbd> turns the spoken help on or off. <kbd>+</kbd> and <kbd>-</kbd> change the text size.
            </li>
          </ul>
          <button type="button" className="easy-primary" onClick={onHelp}>
            Close help
          </button>
        </div>
      )}
    </div>
  );
}
