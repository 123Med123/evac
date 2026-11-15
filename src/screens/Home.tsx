import { useEffect, useRef, type KeyboardEvent, type ReactNode } from 'react';
import type { DemoTown } from '../contracts';
import type { Profile } from '../auth/profile';
import { prefersReducedMotion } from '../a11y/settings';
import { WaterLine } from '../ui/WaterLine';
import './home.css';

/**
 * The start screen: pick how to play (Easy or Standard), type an address or coordinates, or open one of the
 * saved flood towns. Pure presentation: App owns every action.
 * Design: quiet and Apple-like. One headline, one choice, one search box, one row of towns; colour from --h-* tokens in home.css.
 */
interface Props {
  towns: DemoTown[];
  countryOf: (id: string) => string | undefined;
  coins: number;
  bestScore: number;
  online: boolean;
  error?: string;
  mode: 'standard' | 'easy';
  query: string;
  onQuery: (v: string) => void;
  onSearch: () => void;
  onOpenTown: (t: DemoTown) => void;
  onPractice: () => void;
  onShop: () => void;
  onScores: () => void;
  onSettings: () => void;
  onHowTo: () => void;
  onAccount: () => void;
  /** Name of the signed-in player, or null. */
  accountName: string | null;
  /** False when this copy of the game has no online database (the sign-in button is hidden). */
  accountEnabled: boolean;
  profile: Profile | null;
  onPickMode: (m: 'standard' | 'easy') => void;
  /** Kept for the page contract; the colour theme no longer switches by itself, so this is normally empty. */
  themePill: ReactNode;
}

const COUNTRY_NAME: Record<string, string> = { US: 'United States', IN: 'India' };

const MODE_NOTE: Record<'standard' | 'easy', string> = {
  easy: 'The car steers itself. You choose when to go and stop. Big buttons, spoken help, no rush.',
  standard: 'The full game. You steer with the arrow keys and race the rising flood.',
};

export function Home(p: Props) {
  const rail = useRef<HTMLDivElement>(null);
  const radios = useRef<Record<string, HTMLButtonElement | null>>({});

  // The row of towns always starts at its first card.
  useEffect(() => {
    rail.current?.scrollTo({ left: 0 });
  }, [p.towns.length]);

  const scrollRail = (dir: 1 | -1) => {
    const el = rail.current;
    if (el) el.scrollBy({ left: dir * Math.max(280, el.clientWidth * 0.8), behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
  };
  const onModeKey = (e: KeyboardEvent) => {
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) return;
    e.preventDefault();
    const next = p.mode === 'easy' ? 'standard' : 'easy';
    p.onPickMode(next);
    radios.current[next]?.focus();
  };

  return (
    <main className="home">
      {p.themePill}

      <header className="h-nav">
        <nav aria-label="Game menu">
          <span className="h-brand">Evac</span>
          <div className="h-nav-links">
            <button type="button" onClick={p.onHowTo}>
              How to play
            </button>
            <button type="button" onClick={p.onScores}>
              High scores
            </button>
            <button type="button" onClick={p.onShop}>
              Shop
            </button>
            <button type="button" onClick={p.onSettings}>
              Comfort settings
            </button>
            {p.accountEnabled && (
              <button type="button" className="h-nav-account" onClick={p.onAccount}>
                {p.accountName ? `Hi, ${p.accountName}` : 'Sign in'}
              </button>
            )}
          </div>
        </nav>
      </header>

      <section className="h-hero" aria-labelledby="h-title">
        <p className="h-eyebrow">A flood evacuation game</p>
        <h1 id="h-title">Know your way out.</h1>
        <p className="h-lead">Your real neighbourhood. A real flood. Minutes to get out.</p>

        <div className="h-seg" role="radiogroup" aria-label="How do you want to play?" onKeyDown={onModeKey}>
          <span className="h-seg-thumb" data-pos={p.mode} aria-hidden="true" />
          {(['easy', 'standard'] as const).map((m) => (
            <button
              key={m}
              ref={(el) => {
                radios.current[m] = el;
              }}
              type="button"
              role="radio"
              aria-checked={p.mode === m}
              tabIndex={p.mode === m ? 0 : -1}
              onClick={() => p.onPickMode(m)}
            >
              {m === 'easy' ? 'Easy mode' : 'Standard mode'}
            </button>
          ))}
        </div>
        <p className="h-seg-note" aria-live="polite">
          {MODE_NOTE[p.mode]}
        </p>

        {!p.online && (
          <p className="h-offline" role="status">
            <img src={`${import.meta.env.BASE_URL}art/offline.svg`} alt="" width={40} height={30} />
            <span>You are offline. Everything still works with the saved towns. Searching a new address needs the internet.</span>
          </p>
        )}

        <form
          className="h-search"
          onSubmit={(e) => {
            e.preventDefault();
            p.onSearch();
          }}
        >
          <label htmlFor="addr">Where do you live?</label>
          <div className="h-search-field">
            <input
              id="addr"
              value={p.query}
              onChange={(e) => p.onQuery(e.target.value)}
              placeholder="An address, or coordinates like 17.385, 78.487"
              autoComplete="street-address"
              aria-describedby="addr-help"
            />
            <button type="submit">Build my town</button>
          </div>
          <p id="addr-help" className="h-help">
            Paste an address, a latitude and longitude, or a link from OpenStreetMap or Google Maps. The place is looked up on OpenStreetMap and the rounded
            coordinates go to Open-Meteo for the weather. Nothing is stored.
          </p>
        </form>
        {p.error && (
          <p className="h-error" role="alert">
            {p.error}
          </p>
        )}

        {p.accountEnabled && (
          <div className="h-welcome" aria-label="Your progress">
            {p.accountName ? (
              <>
                <p>
                  <strong>Welcome back, {p.accountName}.</strong> Your progress is saved to your account.
                </p>
                <ul>
                  <li>
                    <b>{(p.profile?.wallet?.coins ?? p.coins).toLocaleString()}</b> coins
                  </li>
                  <li>
                    <b>{(p.profile?.bestEasy ?? 0).toLocaleString()}</b> best, Easy
                  </li>
                  <li>
                    <b>{(p.profile?.bestStandard ?? 0).toLocaleString()}</b> best, Standard
                  </li>
                  <li>
                    <b>{p.profile?.runs ?? 0}</b> drives
                  </li>
                </ul>
              </>
            ) : (
              <p>
                Keep your progress on any computer.{' '}
                <button type="button" className="h-link" onClick={p.onAccount}>
                  Sign in or create an account
                </button>
              </p>
            )}
          </div>
        )}
        {!p.accountName && (
          <p className="h-meta">
            {p.coins.toLocaleString()} coins · Best score {p.bestScore.toLocaleString()}
          </p>
        )}

        <WaterLine />
      </section>

      <section className="h-towns" aria-labelledby="h-towns-title">
        <div className="h-section-head">
          <div>
            <h2 id="h-towns-title">Play where it really happened.</h2>
            <p>Seven real flood towns work with no internet.</p>
          </div>
          <div className="h-arrows">
            <button type="button" onClick={() => scrollRail(-1)} aria-label="Show earlier towns">
              ‹
            </button>
            <button type="button" onClick={() => scrollRail(1)} aria-label="Show more towns">
              ›
            </button>
          </div>
        </div>
        <div className="h-rail" ref={rail}>
          {p.towns.map((t) => (
            <button key={t.id} type="button" className="h-card" onClick={() => p.onOpenTown(t)}>
              <img src={`${import.meta.env.BASE_URL}thumbs/${t.id}.webp`} alt="" width={640} height={360} loading="lazy" />
              <span className="h-card-body">
                <em>{COUNTRY_NAME[p.countryOf(t.id) ?? ''] ?? 'Real flood'}</em>
                <strong>{t.name}</strong>
                <span>{t.blurb}</span>
              </span>
            </button>
          ))}
          <button type="button" className="h-card h-card-practice" onClick={p.onPractice}>
            <span className="h-practice-art" aria-hidden="true">
              <svg viewBox="0 0 320 180" preserveAspectRatio="xMidYMid slice">
                <path d="M0 120 C60 90 110 150 170 118 S270 90 320 112 V180 H0Z" fill="currentColor" opacity="0.22" />
                <path d="M0 138 C70 112 120 164 184 136 S274 114 320 130 V180 H0Z" fill="currentColor" opacity="0.32" />
                <path d="M0 156 C80 134 130 178 200 154 S282 140 320 150 V180 H0Z" fill="currentColor" opacity="0.5" />
              </svg>
            </span>
            <span className="h-card-body">
              <em>Generated</em>
              <strong>Practice valley</strong>
              <span>A made-up river town. Great for learning the controls.</span>
            </span>
          </button>
        </div>
      </section>

      <section className="h-statement" aria-label="Why Evac exists">
        <p className="h-big">
          In FEMA's 2023 survey, only <mark>31%</mark> of people had learned their evacuation routes.
        </p>
        <p className="h-sub">Evac is a place to learn yours before you need them.</p>
      </section>

      <section className="h-features" aria-label="What Evac does">
        <div>
          <h3>Works without the internet</h3>
          <p>The seven real towns and the practice valley are saved inside the game. No connection needed.</p>
        </div>
        <div>
          <h3>Any place on Earth</h3>
          <p>Type an address or coordinates and Evac builds your real streets from OpenStreetMap. This part needs the internet.</p>
        </div>
        <div>
          <h3>Made for everyone</h3>
          <p>In Easy mode the car steers itself, the buttons are big, spoken help guides you, and packing your bag has no timer.</p>
        </div>
      </section>

      <footer className="h-foot">Map data © OpenStreetMap contributors · Elevation: Mapzen Terrain Tiles (AWS Open Data)</footer>
    </main>
  );
}
