import { useCallback, useEffect, useId, useRef, useState } from 'react';
import type { BagItem, BagResult } from '../contracts';
import './goBag.css';

/** Friend A's SVG icons (public/icons), by go-bag item id. Items without one fall back to their emoji. */
const ICON_FILE: Record<string, string> = {
  water: 'water',
  food: 'food',
  flashlight: 'flashlight',
  'first-aid': 'first_aid',
  medications: 'medicine',
  charger: 'power_bank',
  documents: 'documents',
  cash: 'cash',
  whistle: 'whistle',
  clothes: 'clothes',
  pets: 'pet',
  console: 'console',
  albums: 'photos',
  laptop: 'laptop',
  unplug: 'plug',
};

interface GoBagProps {
  items: BagItem[];
  timeLimitSec?: number;
  placeName: string;
  onDone: (result: BagResult) => void;
}

export function GoBag({ items, timeLimitSec = 45, placeName, onDone }: GoBagProps): JSX.Element {
  const duration = Number.isFinite(timeLimitSec) ? Math.max(0, timeLimitSec) : 45;
  const [remaining, setRemaining] = useState(() => Math.ceil(duration));
  const [submitted, setSubmitted] = useState(false);
  const [packedIds, setPackedIds] = useState<string[]>([]);
  const packed = useRef<string[]>([]);
  const deadline = useRef<number | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const finished = useRef(false);
  const latest = useRef({ items, onDone });
  const titleId = useId();
  const selected = new Set(packedIds);
  const packedItems = items.filter(item => selected.has(item.id));
  const delay = packedItems.reduce((total, item) => total + item.seconds, 0);
  const water = Math.round(100 * delay / (delay + 45));
  const timePercent = duration > 0 ? Math.min(100, 100 * remaining / duration) : 0;
  const urgent = remaining <= 10;

  useEffect(() => {
    latest.current = { items, onDone };
  }, [items, onDone]);

  const finish = useCallback((): void => {
    if (finished.current) return;
    finished.current = true;
    setSubmitted(true);
    window.clearInterval(timer.current);
    const current = latest.current;
    const packedSet = new Set(packed.current);
    const packedItems = current.items.filter(item => packedSet.has(item.id));
    current.onDone({
      packedIds: packedItems.map(item => item.id),
      delaySeconds: packedItems.reduce((total, item) => total + item.seconds, 0),
    });
  }, []);

  useEffect(() => {
    if (finished.current) return;
    const endsAt = performance.now() + duration * 1000;
    deadline.current = endsAt;

    function tick(): void {
      const seconds = Math.max(0, Math.ceil((endsAt - performance.now()) / 1000));
      setRemaining(seconds);
      if (seconds === 0) finish();
    }

    tick();
    if (finished.current) return;
    const interval = window.setInterval(tick, 100);
    timer.current = interval;
    return () => window.clearInterval(interval);
  }, [duration, finish]);

  function toggle(id: string): void {
    if (finished.current) return;
    if (deadline.current !== null && performance.now() >= deadline.current) {
      setRemaining(0);
      finish();
      return;
    }

    const next = packed.current.includes(id)
      ? packed.current.filter(itemId => itemId !== id)
      : [...packed.current, id];
    packed.current = next;
    setPackedIds(next);
  }

  const clock = [Math.floor(remaining / 60), remaining % 60]
    .map(part => String(part).padStart(2, '0')).join(':');

  return (
    <main className="bag-screen" aria-labelledby={titleId}>
      <header className="bag-header">
        <p className="bag-location"><span aria-hidden="true">📍</span> {placeName}</p>
        <h1 id={titleId} className="bag-title">Pack your go-bag</h1>
        <p className="bag-story">A flash-flood warning just hit your phone. The water is rising. Grab what you need, then go.</p>
      </header>

      <div className="bag-controls" data-urgent={urgent}>
        <div className="bag-counter">
          <span className="bag-label">Time left</span>
          <span role="timer" aria-label={`${remaining} seconds left`} className="bag-number bag-clock">{clock}</span>
          <span className="bag-time-track" aria-hidden="true"><span className="bag-time-fill" style={{ width: `${timePercent}%` }} /></span>
        </div>
        <div className="bag-counter" aria-live="polite" aria-atomic="true">
          <span className="bag-label">Departure delay</span>
          <span className="bag-number">+{delay}<span className="bag-unit"> s</span></span>
          <span className="bag-tally">{packedItems.length} packed</span>
        </div>
        <div className="bag-water">
          <span className="bag-label">Simulated water rise</span>
          <div className="bag-gauge" role="meter" aria-label="Simulated water rise" aria-valuemin={0} aria-valuemax={100} aria-valuenow={water}>
            <div className="bag-gauge-fill" style={{ height: `${water}%` }} />
          </div>
        </div>
        <button type="button" className="bag-leave" disabled={submitted} onClick={finish}>{submitted ? 'Leaving…' : 'Leave now'} <span aria-hidden="true">→</span></button>
      </div>

      <ul className="bag-grid" aria-label="Go-bag supplies">
        {items.map((item, index) => {
          const isPacked = selected.has(item.id);
          const reasonId = `${titleId}-reason-${index}`;

          return (
            <li className="bag-slot" key={item.id}>
              <button type="button" className="bag-card" aria-pressed={isPacked} disabled={submitted} aria-describedby={reasonId} onClick={() => toggle(item.id)}>
                <span className="bag-card-top">
                  <span aria-hidden="true" className="bag-icon">
                    {ICON_FILE[item.id] ? (
                      <span
                        className="bag-svg"
                        style={{
                          maskImage: `url(${import.meta.env.BASE_URL}icons/${ICON_FILE[item.id]}.svg)`,
                          WebkitMaskImage: `url(${import.meta.env.BASE_URL}icons/${ICON_FILE[item.id]}.svg)`,
                        }}
                      />
                    ) : (
                      item.emoji
                    )}
                  </span>
                  <span className="bag-cost">+{item.seconds} s</span>
                </span>
                <span className="bag-card-bottom"><span className="bag-card-label">{item.label}</span><span aria-hidden="true" className="bag-indicator">{isPacked ? '✓' : '+'}</span></span>
              </button>
              <p role="tooltip" id={reasonId} className="bag-reason">{item.why}</p>
            </li>
          );
        })}
      </ul>
    </main>
  );
}
