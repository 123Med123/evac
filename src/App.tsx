import { useCallback, useEffect, useRef, useState } from 'react';
import { searchAddress } from './app/search';
import type { BagItem, Bundle, DemoTown, PlanData, Wallet } from './contracts';
import { BAG_ITEMS } from './game/bagItems';
import { buildPlan } from './game/plan';
import { BREAKDOWN_ROWS, calculateFinalScore, type ScoreBreakdown } from './game/scoring';
import { cleanName, getScoreRepository, isHighScore, MAX_NAME, type PlayMode } from './game/highScores';
import { Scores } from './screens/Scores';
import { SHOP_ITEMS } from './game/shopItems';
import { sound } from './game/sound';
import { buy, equip, loadWallet, modsFromWallet, saveWallet, sell, settleRun, skinColor, type Result } from './game/wallet';
import { A11yPanel, ModePicker } from './screens/A11yPanel';
import { EasyBag } from './screens/EasyBag';
import { GoBag } from './screens/GoBag';
import { chooseMode, useSettings } from './a11y/settings';
import { PlanPage } from './screens/PlanPage';
import { Shop } from './screens/Shop';
import { DriveScreen } from './ui/DriveScreen';
import type { World } from './world/build';
import { fetchWeather, type CurrentWeather } from './data/weather';
import { curveFromGauge } from './world/flood';
import { departureTime, prepareWorld } from './world/setup';
import { syntheticBundle } from './world/synthetic';

/** Flow: start (+ shop) → build the neighbourhood → go-bag → drive (until health hits 0) → results + plan (+ shop). */

type Screen =
  | { kind: 'start'; error?: string }
  | { kind: 'loading'; label: string }
  | { kind: 'bag'; world: World }
  | { kind: 'drive'; world: World; departAt: number; packed: BagItem[]; packingSec: number }
  | { kind: 'plan'; world: World; plan: PlanData; run: RunSummary };

interface RunSummary {
  breakdown: ScoreBreakdown;
  mode: PlayMode;
  town: string;
  score: number;
  rescues: number;
  earned: number;
  best: boolean;
}

/** Country of each baked demo town (drives the emergency numbers on the printed plan). */
const DEMO_COUNTRY: Record<string, string> = {
  'ellicott-city': 'US',
  hoboken: 'US',
  johnstown: 'US',
  'hyderabad-hussainsagar': 'IN',
  'hyderabad-musi': 'IN',
  'chennai-velachery': 'IN',
  'mumbai-mithi': 'IN',
};

/** How long a place may take to build before we give up and say so (the public map services can be slow). */
const LOAD_TIMEOUT_MS = 40000;

type Theme = 'light' | 'dark';
/** Required: light and dark mode switch automatically every 30 seconds. */
const THEME_SECONDS = 30;

async function loadTowns(): Promise<DemoTown[]> {
  try {
    const res = await fetch('demo/index.json');
    if (!res.ok) return [];
    return (await res.json()) as DemoTown[];
  } catch {
    return [];
  }
}

function useAutoTheme(hold: boolean): { theme: Theme; left: number } {
  const [theme, setTheme] = useState<Theme>('dark');
  const [left, setLeft] = useState(THEME_SECONDS);
  useEffect(() => {
    if (hold) return; // comfort setting: keep one colour theme
    const start = performance.now();
    const t = window.setInterval(() => {
      const elapsed = (performance.now() - start) / 1000;
      setTheme(Math.floor(elapsed / THEME_SECONDS) % 2 === 0 ? 'dark' : 'light');
      setLeft(Math.ceil(THEME_SECONDS - (elapsed % THEME_SECONDS)));
    }, 250);
    return () => window.clearInterval(t);
  }, [hold]);
  const shown: Theme = hold ? 'light' : theme;
  useEffect(() => {
    document.documentElement.dataset.theme = shown;
  }, [shown]);
  return { theme: shown, left };
}

export function App() {
  const [screen, setScreen] = useState<Screen>({ kind: 'start' });
  const [towns, setTowns] = useState<DemoTown[]>([]);
  const [query, setQuery] = useState('');
  const [wallet, setWallet] = useState<Wallet>(loadWallet);
  const [shopOpen, setShopOpen] = useState(false);
  const [weather, setWeather] = useState<CurrentWeather | undefined>();
  const loadTicket = useRef(0);
  const a11y = useSettings();
  const easy = a11y.mode === 'easy';
  const [a11yOpen, setA11yOpen] = useState(false);
  const [scoresOpen, setScoresOpen] = useState(false);
  const { theme, left } = useAutoTheme(a11y.holdTheme);

  useEffect(() => {
    void loadTowns().then(setTowns);
  }, []);
  useEffect(() => saveWallet(wallet), [wallet]);

  const apply = (fn: (w: Wallet, id: string) => Result) => (id: string) => {
    const r = fn(wallet, id);
    if (!r.error && fn !== equip) sound.coin();
    setWallet(r.wallet);
    return r.error;
  };
  const closeShop = useCallback(() => setShopOpen(false), []);

  const open = async (label: string, get: () => Promise<Bundle>, getCurve?: () => Promise<[number, number][] | undefined>) => {
    sound.start();
    // Each load gets a ticket; pressing Cancel (or starting another load) invalidates it so a late result is ignored.
    const ticket = ++loadTicket.current;
    setScreen({ kind: 'loading', label });
    try {
      // The public map services can be slow or down: never leave the player waiting forever.
      const bundle = await Promise.race([
        get(),
        new Promise<never>((_, reject) =>
          window.setTimeout(() => reject(new Error('The map services are slow or unreachable right now. Try again in a moment, or pick a demo town.')), LOAD_TIMEOUT_MS),
        ),
      ]);
      const curve = await getCurve?.().catch(() => undefined);
      if (ticket !== loadTicket.current) return;
      await new Promise((r) => setTimeout(r, 30));
      const world = prepareWorld(bundle, curve, easy ? { durationScale: 1.8 } : {});
      sound.alert();
      // Real weather at that place right now (Open-Meteo; rounded coordinates only). Never blocks the game.
      setWeather(undefined);
      void fetchWeather(bundle.center.lat, bundle.center.lon).then(setWeather);
      setScreen({ kind: 'bag', world });
    } catch (e) {
      if (ticket !== loadTicket.current) return;
      setScreen({ kind: 'start', error: e instanceof Error ? e.message : 'Something went wrong loading that place.' });
    }
  };

  const themePill = a11y.holdTheme ? null : (
    <div className="theme-pill">
      {theme === 'dark' ? '🌙 Night' : '☀️ Day'} · {theme === 'dark' ? 'day' : 'night'} in {left}s
    </div>
  );
  const shop = shopOpen && <Shop items={SHOP_ITEMS} wallet={wallet} onBuy={apply(buy)} onSell={apply(sell)} onEquip={apply(equip)} onClose={closeShop} />;

  if (screen.kind === 'loading') {
    return (
      <main className="loading">
        {themePill}
        <div className="loading-ring" aria-hidden />
        <p>Building {screen.label}…</p>
        <small>Streets, buildings and terrain from OpenStreetMap</small>
        <button
          type="button"
          className="loading-cancel"
          onClick={() => {
            loadTicket.current++;
            setScreen({ kind: 'start' });
          }}
        >
          Cancel
        </button>
      </main>
    );
  }

  if (screen.kind === 'bag') {
    const world = screen.world;
    return (
      <>
        {themePill}
        {easy ? (
          <EasyBag
            items={BAG_ITEMS}
            placeName={world.name}
            onDone={(r) =>
              setScreen({ kind: 'drive', world, departAt: departureTime(world, r.delaySeconds), packed: BAG_ITEMS.filter((i) => r.packedIds.includes(i.id)), packingSec: r.delaySeconds })
            }
          />
        ) : (
          <GoBag
            items={BAG_ITEMS}
            placeName={world.name}
            onDone={(r) =>
              setScreen({ kind: 'drive', world, departAt: departureTime(world, r.delaySeconds), packed: BAG_ITEMS.filter((i) => r.packedIds.includes(i.id)), packingSec: r.delaySeconds })
            }
          />
        )}
      </>
    );
  }

  if (screen.kind === 'drive') {
    const { world, departAt, packed } = screen;
    return (
      <>
        {themePill}
        <DriveScreen
          world={world}
          departAt={departAt}
          mods={modsFromWallet(wallet)}
          skin={skinColor(wallet)}
          theme={theme}
          weather={weather}
          easy={easy}
          onQuit={() => setScreen({ kind: 'start' })}
          onFinish={(st, snap) => {
            const breakdown = calculateFinalScore({
              parts: st.parts,
              crashes: st.crashes,
              reachedSafety: st.reachedSafety,
              health: st.health,
              maxHealth: st.maxHealth,
              packed,
              allItems: BAG_ITEMS,
            });
            const finalScore = breakdown.total;
            const settled = settleRun(wallet, finalScore, st.repairKits);
            setWallet(settled.wallet);
            setScreen({
              kind: 'plan',
              world,
              plan: buildPlan(world, st, packed, BAG_ITEMS, snap, screen.packingSec),
              run: { score: finalScore, rescues: st.rescues, earned: settled.earned, best: finalScore > wallet.bestScore, breakdown, mode: easy ? 'easy' : 'standard', town: world.name },
            });
          }}
        />
      </>
    );
  }

  if (screen.kind === 'plan') {
    const { world, run } = screen;
    return (
      <>
        {themePill}
        <section className="results" aria-label="Run results">
          <div>
            <span className="results-label">Final score</span>
            <strong className="results-score">{run.score.toLocaleString()}</strong>
            {run.best && <span className="results-best">New best!</span>}
          </div>
          <div>
            <span className="results-label">People rescued</span>
            <strong>{run.rescues}</strong>
          </div>
          <div>
            <span className="results-label">Coins earned</span>
            <strong>🪙 +{run.earned}</strong>
          </div>
          <button type="button" className="results-shop" onClick={() => setShopOpen(true)}>
            Spend coins in the shop (🪙 {wallet.coins})
          </button>
          <table className="results-breakdown">
            <caption>Where your points came from</caption>
            <tbody>
              {BREAKDOWN_ROWS.map((r) => (
                <tr key={r.key}>
                  <th scope="row">{r.label}</th>
                  <td data-neg={run.breakdown[r.key] < 0}>{run.breakdown[r.key] > 0 ? '+' : ''}{run.breakdown[r.key].toLocaleString()}</td>
                </tr>
              ))}
              <tr className="results-total">
                <th scope="row">Final score</th>
                <td>{run.breakdown.total.toLocaleString()}</td>
              </tr>
            </tbody>
          </table>
          <SaveScore run={run} onViewScores={() => setScoresOpen(true)} />
        </section>
        <PlanPage plan={screen.plan} onPlayAgain={() => setScreen({ kind: 'bag', world })} onNewAddress={() => setScreen({ kind: 'start' })} />
        {shop}
        {scoresOpen && <Scores initialMode={run.mode} onClose={() => setScoresOpen(false)} />}
      </>
    );
  }

  const search = searchAddress;
  return (
    <main className="start">
      {themePill}
      <section className="start-hero">
        <p className="start-kicker">A flood evacuation game</p>
        <h1 className="start-title">EVAC</h1>
        <p className="start-tag">Your real neighbourhood. A real flood. Minutes to get out.</p>
        <p className="start-why">
          Only 31% of people in FEMA's 2023 survey had learned their evacuation routes. Evac builds the streets you actually live on, floods them using real
          terrain, and sends you home with a printable plan.
        </p>
        <div className="start-wallet">
          <span>🪙 {wallet.coins.toLocaleString()} coins</span>
          <span>Best score {wallet.bestScore.toLocaleString()}</span>
          <button type="button" onClick={() => setShopOpen(true)}>
            Open shop
          </button>
          <button type="button" onClick={() => setScoresOpen(true)}>
            High scores
          </button>
        </div>
      </section>

      <ModePicker mode={a11y.mode} onPick={chooseMode} onOpenSettings={() => setA11yOpen(true)} />

      <section className="start-pick">
        {search && (
          <form
            className="start-search"
            onSubmit={(e) => {
              e.preventDefault();
              const q = query.trim();
              if (q) void open(q, () => search(q));
            }}
          >
            <label htmlFor="addr">Your address or coordinates</label>
            <div>
              <input id="addr" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="An address, or coordinates like 17.385, 78.487" autoComplete="street-address" />
              <button type="submit">Build it</button>
            </div>
            <small>You can paste an address, a latitude and longitude (for example 17.385, 78.487), or a link from OpenStreetMap or Google Maps. Your address is sent to OpenStreetMap's search service to find it, and the place's rounded coordinates to Open-Meteo for the current weather. Nothing is stored.</small>
          </form>
        )}

        <h2>{search ? 'Or try a real flood town' : 'Choose a neighbourhood'}</h2>
        <ul className="start-towns">
          {towns.map((t) => (
            <li key={t.id}>
              <button
                type="button"
                onClick={() =>
                  void open(
                    t.name,
                    async () => {
                      const res = await fetch(t.file);
                      if (!res.ok) throw new Error(`Couldn't load ${t.name}.`);
                      const bundle = (await res.json()) as Bundle;
                      // The demo files predate the country field: fill it in from the town id.
                      return { ...bundle, country: bundle.country ?? DEMO_COUNTRY[t.id] };
                    },
                    // The real gauge record of this town's historic flood, if we have one.
                    async () => {
                      const res = await fetch(t.file.replace(/\.json$/, '.flood.json'));
                      if (!res.ok) return undefined;
                      const j = (await res.json()) as { points?: [number, number][] };
                      return j.points ? curveFromGauge(j.points) : undefined;
                    },
                  )
                }
              >
                <strong>{t.name}</strong>
                <span>{t.blurb}</span>
              </button>
            </li>
          ))}
          <li>
            <button type="button" onClick={() => void open('Practice valley', async () => syntheticBundle())}>
              <strong>Practice valley</strong>
              <span>A generated river town. Works with no internet.</span>
            </button>
          </li>
        </ul>
        {screen.error && (
          <p className="start-error" role="alert">
            {screen.error}
          </p>
        )}
      </section>
      <footer className="start-foot">Map data © OpenStreetMap contributors · Elevation: Mapzen Terrain Tiles (AWS Open Data)</footer>
      {shop}
      {a11yOpen && <A11yPanel onClose={() => setA11yOpen(false)} />}
      {scoresOpen && <Scores initialMode={a11y.mode} onClose={() => setScoresOpen(false)} />}
    </main>
  );
}

/** Ask for a name and save this run to the high-score table (local storage unless another store is plugged in). */
function SaveScore({ run, onViewScores }: { run: RunSummary; onViewScores: () => void }) {
  const [name, setName] = useState(() => {
    try {
      return window.localStorage.getItem('evac.name') ?? '';
    } catch {
      return '';
    }
  });
  const [state, setState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [high, setHigh] = useState(false);
  useEffect(() => {
    void isHighScore(run.score, run.mode).then(setHigh).catch(() => undefined);
  }, [run]);

  const save = async () => {
    setState('saving');
    try {
      const clean = cleanName(name);
      await getScoreRepository().add({ name: clean, score: run.score, mode: run.mode, town: run.town, rescues: run.rescues, breakdown: run.breakdown });
      try {
        window.localStorage.setItem('evac.name', clean);
      } catch {
        /* fine */
      }
      setState('saved');
    } catch {
      setState('error');
    }
  };

  return (
    <form
      className="results-save"
      onSubmit={(e) => {
        e.preventDefault();
        if (state !== 'saved' && state !== 'saving') void save();
      }}
    >
      {high && state !== 'saved' && <strong className="results-best">New high score!</strong>}
      <label htmlFor="player-name">Your name for the high-score table</label>
      <div>
        <input id="player-name" value={name} maxLength={MAX_NAME} onChange={(e) => setName(e.target.value)} placeholder="Your name" autoComplete="nickname" disabled={state === 'saved'} />
        <button type="submit" disabled={state === 'saved' || state === 'saving'}>
          {state === 'saved' ? 'Saved' : 'Save score'}
        </button>
        <button type="button" onClick={onViewScores}>
          See high scores
        </button>
      </div>
      {state === 'error' && <small role="alert">Could not save the score. Try again.</small>}
      {state === 'saved' && <small role="status">Saved. You can change or delete it in the high-score table.</small>}
    </form>
  );
}
