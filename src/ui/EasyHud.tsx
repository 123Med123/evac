import { useEffect, useState } from 'react';
import type { Arrow } from '../game/assist';
import { CLOCK, EASY_TEXT } from '../a11y/easyText';
import { playCue } from '../a11y/cues';
import { useT } from '../a11y/i18n';
import { onCaption, say, speakKey } from '../a11y/voice';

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
  /** A shelter has been reached at least once: the run can be finished with a score. */
  safe: boolean;
  /** Safe, and the next person cannot be reached over a dry road right now. */
  unreachable: boolean;
}

interface Props {
  data: EasyHudData;
  shelterName: string;
  helpOpen: boolean;
  onGo: () => void;
  onStop: () => void;
  onPause: () => void;
  onHelp: () => void;
  /** End the run and see the score. */
  onFinish: () => void;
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

export function EasyHud({ data, shelterName, helpOpen, onGo, onStop, onPause, onHelp, onFinish }: Props) {
  const t = useT();
  const { arrow } = data;
  const hp = Math.max(0, data.health / data.maxHealth);
  // Someone is waiting AND the car is really on its way to them (not parked because their road is under water).
  const chasing = !!data.mission && !data.mission.aboard && !data.unreachable;
  const goal = data.unreachable ? EASY_TEXT.safeHere : !data.mission ? t('drive.goal.shelter') : data.mission.aboard ? t('drive.goal.deliver') : t('drive.goal.pickup');
  const arrowText: Record<Arrow, string> = {
    straight: t('drive.turn.straight'),
    left: t('drive.turn.left'),
    right: t('drive.turn.right'),
    arrive: chasing ? t('drive.goal.pickup') : t('drive.goal.shelter'),
    stop: t('drive.stop'),
    none: '',
  };
  const line = data.unreachable ? EASY_TEXT.safeHereLine : data.noRoad ? EASY_TEXT.noRoad : !data.going && arrow === 'none' ? EASY_TEXT.waiting : arrowText[arrow];
  const metres = Math.max(10, Math.round(data.distanceM / 10) * 10);

  // The words of anything spoken, shown for a few seconds.
  const [caption, setCaption] = useState('');
  useEffect(() => {
    let timer = 0;
    const off = onCaption((words) => {
      setCaption(words);
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setCaption(''), 4500);
    });
    return () => {
      off();
      window.clearTimeout(timer);
    };
  }, []);

  // Say turns and stops, but never "straight on" (that would nag).
  useEffect(() => {
    if (arrow === 'left') {
      playCue('left');
      speakKey('turn_left', 'drive.turn.left');
    } else if (arrow === 'right') {
      playCue('right');
      speakKey('turn_right', 'drive.turn.right');
    } else if (arrow === 'arrive') {
      playCue('arrive');
      if (chasing) speakKey('pickup_here', 'drive.goal.pickup');
      else speakKey('shelter_ahead', 'drive.goal.shelter');
    } else if (arrow === 'stop') speakKey('pickup_here', 'drive.goal.pickup');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [arrow]);
  useEffect(() => {
    if (data.noRoad) say(EASY_TEXT.noRoad);
  }, [data.noRoad]);
  useEffect(() => {
    if (data.unreachable) say(EASY_TEXT.safeHereSpoken);
  }, [data.unreachable]);
  const wet = data.depth > 0.04;
  const deep = data.depth > 0.3;
  const low = hp < 0.35;
  useEffect(() => {
    if (wet) {
      playCue('danger');
      speakKey('water_ahead', 'drive.water.ahead');
    }
  }, [wet]);
  useEffect(() => {
    if (deep) speakKey('water_deep_stop', 'drive.water.deep');
  }, [deep]);
  useEffect(() => {
    if (low) speakKey('health_low', 'drive.health.low');
  }, [low]);

  return (
    <div className="easy-hud">
      <section className="easy-card easy-goal" aria-live="polite">
        <strong>{goal}</strong>
        {data.distanceM > 0 && <span>{t('drive.distance', { n: metres })}</span>}
        {!chasing && !data.unreachable && <span className="easy-sub">{shelterName}</span>}
        {data.unreachable && <span className="easy-sub">{EASY_TEXT.safeHereSub}</span>}
        {data.mission && data.mission.left >= 0 && <span className="easy-sub">Time left for this: {CLOCK(data.mission.left)}</span>}
      </section>

      <section className="easy-card easy-arrow" aria-live="polite" data-arrow={arrow}>
        <ArrowGlyph arrow={arrow} />
        <strong>{line}</strong>
      </section>

      <section className="easy-card easy-status">
        <div className="easy-meter" role="meter" aria-label="Car health" aria-valuemin={0} aria-valuemax={data.maxHealth} aria-valuenow={Math.round(data.health)} data-low={hp < 0.35}>
          <span className="easy-label">{t('drive.health.value', { n: Math.round(hp * 100) })}</span>
          <div className="easy-bar">
            <span style={{ width: `${hp * 100}%` }} />
          </div>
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
          {t('drive.water.ahead')}
        </p>
      )}

      {caption && (
        <p className="easy-caption" role="status">
          {caption}
        </p>
      )}

      <div className="easy-controls">
        <button type="button" className="easy-btn easy-btn-go" onClick={onGo} aria-pressed={data.going}>
          <span aria-hidden>▶</span> {t('drive.go')}
          <small>{data.going ? 'Driving' : 'Space bar or Up arrow'}</small>
        </button>
        <button type="button" className="easy-btn easy-btn-stop" onClick={onStop}>
          <span aria-hidden>■</span> {t('drive.stop')}
          <small>Down arrow</small>
        </button>
        {data.safe && (
          <button type="button" className="easy-btn easy-btn-small easy-btn-finish" data-prominent={data.unreachable} onClick={onFinish}>
            {EASY_TEXT.finish}
            <small>{EASY_TEXT.finishSub}</small>
          </button>
        )}
        <button type="button" className="easy-btn easy-btn-small" onClick={onPause}>
          {t('drive.pause.button')}
          <small>Esc</small>
        </button>
        <button type="button" className="easy-btn easy-btn-small" onClick={onHelp} aria-expanded={helpOpen}>
          {t('drive.help.button')}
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
