import type { ReactNode } from 'react';
import type { DemoTown } from '../contracts';
import type { Profile } from '../auth/profile';
import { Aurora, BlurText, CountUp, ShinyText, SpotlightCard, Stagger, StarBorder } from '../ui/bits';
import './home.css';

/**
 * The start screen: pick how to play (Easy or Standard), type an address or coordinates, or open one of the
 * saved flood towns. Pure presentation: App owns every action.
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
  themePill: ReactNode;
}

const COUNTRY_NAME: Record<string, string> = { US: 'United States', IN: 'India' };

export function Home(p: Props) {
  return (
    <main className="home">
      <Aurora />
      {p.themePill}

      <nav className="home-nav" aria-label="Game menu">
        <span className="home-brand">EVAC</span>
        <div className="home-nav-actions">
          <span className="home-chip">🪙 {p.coins.toLocaleString()}</span>
          <span className="home-chip">Best {p.bestScore.toLocaleString()}</span>
          <button type="button" onClick={p.onHowTo}>
            How to play
          </button>
          <button type="button" onClick={p.onShop}>
            Shop
          </button>
          <button type="button" onClick={p.onScores}>
            High scores
          </button>
          <button type="button" onClick={p.onSettings}>
            Comfort settings
          </button>
          {p.accountEnabled && (
            <button type="button" className="home-account" onClick={p.onAccount}>
              {p.accountName ? `Hi, ${p.accountName}` : 'Sign in'}
            </button>
          )}
        </div>
      </nav>

      <section className="home-hero">
        <p className="home-kicker">A flood evacuation game</p>
        <h1>
          <ShinyText>Know your way out.</ShinyText>
        </h1>
        <p className="home-tag">
          <BlurText text="Your real neighbourhood. A real flood. Minutes to get out." />
        </p>
        <ul className="home-stats">
          <li>
            <strong>
              <CountUp to={31} suffix="%" />
            </strong>
            <span>of people in FEMA's 2023 survey had learned their evacuation routes</span>
          </li>
          <li>
            <strong>
              <CountUp to={p.towns.length + 1} />
            </strong>
            <span>places to play with no internet</span>
          </li>
          <li>
            <strong>Any</strong>
            <span>address or coordinates on Earth, when you are online</span>
          </li>
        </ul>
      </section>

      {p.accountEnabled && (
        <section className="home-block home-welcome" aria-label="Your progress">
          {p.accountName ? (
            <>
              <div>
                <strong>Welcome back, {p.accountName}.</strong>
                <span>Your progress is saved to your account.</span>
              </div>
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
            <>
              <div>
                <strong>Keep your progress on any computer.</strong>
                <span>Sign in with email, an emailed link, or as a guest. You can also just play.</span>
              </div>
              <button type="button" onClick={p.onAccount}>
                Sign in or create an account
              </button>
            </>
          )}
        </section>
      )}

      <section className="home-block" aria-labelledby="mode-h">
        <h2 id="mode-h">1. How do you want to play?</h2>
        <div className="home-modes">
          <SpotlightCard active={p.mode === 'easy'} onClick={() => p.onPickMode('easy')}>
            <strong>Easy mode</strong>
            <span>The car steers itself. You choose when to go and stop. Big buttons, spoken help, no rush.</span>
          </SpotlightCard>
          <SpotlightCard active={p.mode === 'standard'} onClick={() => p.onPickMode('standard')}>
            <strong>Standard mode</strong>
            <span>The full game. You steer with the arrow keys and race the rising flood.</span>
          </SpotlightCard>
        </div>
      </section>

      <section className="home-block" aria-labelledby="where-h">
        <h2 id="where-h">2. Where do you live?</h2>
        {!p.online && (
          <p className="offline-banner" role="status">
            <img src={`${import.meta.env.BASE_URL}art/offline.svg`} alt="" width={56} height={42} />
            <span>You are offline. Everything still works with the saved towns. Searching a new address needs the internet.</span>
          </p>
        )}
        <form
          className="home-search"
          onSubmit={(e) => {
            e.preventDefault();
            p.onSearch();
          }}
        >
          <label htmlFor="addr">Your address or coordinates</label>
          <div>
            <input
              id="addr"
              value={p.query}
              onChange={(e) => p.onQuery(e.target.value)}
              placeholder="An address, or coordinates like 17.385, 78.487"
              autoComplete="street-address"
            />
            <StarBorder type="submit">Build my town</StarBorder>
          </div>
          <small>
            You can paste an address, a latitude and longitude, or a link from OpenStreetMap or Google Maps. The place is looked up on OpenStreetMap and
            the rounded coordinates go to Open-Meteo for the weather. Nothing is stored.
          </small>
        </form>
        {p.error && (
          <p className="start-error" role="alert">
            {p.error}
          </p>
        )}

        <h3>Or play a real flood town</h3>
        <Stagger className="home-towns" stepMs={50}>
          {[
            ...p.towns.map((t) => (
              <SpotlightCard key={t.id} onClick={() => p.onOpenTown(t)} className="home-town">
                <img className="home-thumb" src={`${import.meta.env.BASE_URL}thumbs/${t.id}.webp`} alt="" width={640} height={360} loading="lazy" />
                <em>{COUNTRY_NAME[p.countryOf(t.id) ?? ''] ?? 'Real flood'}</em>
                <strong>{t.name}</strong>
                <span>{t.blurb}</span>
              </SpotlightCard>
            )),
            <SpotlightCard key="practice" onClick={p.onPractice} className="home-town">
              <em>Generated</em>
              <strong>Practice valley</strong>
              <span>A made-up river town. Great for learning the controls.</span>
            </SpotlightCard>,
          ]}
        </Stagger>
      </section>

      <footer className="home-foot">Map data © OpenStreetMap contributors · Elevation: Mapzen Terrain Tiles (AWS Open Data)</footer>
    </main>
  );
}
