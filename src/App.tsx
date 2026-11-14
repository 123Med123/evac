import { useCallback, useEffect, useRef, useState } from 'react';
import { searchAddress } from './app/search';
import type { BagItem, Bundle, DemoTown, PlanData, Wallet } from './contracts';
import { BAG_ITEMS } from './game/bagItems';
import { buildPlan } from './game/plan';
import { BREAKDOWN_ROWS, calculateFinalScore, type ScoreBreakdown } from './game/scoring';
import { cleanName, getScoreRepository, isHighScore, MAX_NAME, type PlayMode } from './game/highScores';
import { Scores } from './screens/Scores';
import { Account } from './screens/Account';
import { HowTo } from './screens/HowTo';
import { useAuth } from './auth/auth';
import { clearProfile, pushProgress, syncOnSignIn, useProfile } from './auth/profile';
import { SHOP_ITEMS } from './game/shopItems';
import { sound } from './game/sound';
import { buy, equip, loadWallet, modsFromWallet, saveWallet, sell, settleRun, skinColor, type Result } from './game/wallet';
import { A11yPanel } from './screens/A11yPanel';
import { Home } from './screens/Home';
import { parseCoordinates } from './app/coordinates';
import { EasyBag } from './screens/EasyBag';
import { GoBag } from './screens/GoBag';
import { chooseMode, useSettings } from './a11y/settings';
import { useOnline } from './app/network';
import { searchOffline } from './data/offlineSearch';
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
  const online = useOnline();
  const auth = useAuth();
  const { profile } = useProfile();
  const [accountOpen, setAccountOpen] = useState(false);
  const [howToOpen, setHowToOpen] = useState(false);
  // Opening a password-reset link brings the player straight to the new-password form.
  useEffect(() => {
    if (auth.recovery) setAccountOpen(true);
  }, [auth.recovery]);
  const walletRef = useRef<Wallet | null>(null);
  const { theme, left } = useAutoTheme(a11y.holdTheme);

  useEffect(() => {
    void loadTowns().then(setTowns);
  }, []);
  useEffect(() => saveWallet(wallet), [wallet]);
  walletRef.current = wallet;

  // Signing in merges the saved progress with this computer's wallet; signing out forgets the online copy.
  const userId = auth.user?.id ?? null;
  const userName = auth.user?.name ?? 'Player';
  useEffect(() => {
    if (!userId) {
      clearProfile();
      return;
    }
    let live = true;
    void syncOnSignIn(userId, userName, walletRef.current ?? loadWallet()).then((w) => {
      if (live) setWallet(w);
    });
    return () => {
      live = false;
    };
  }, [userId, userName]);

  // Shop purchases and the like are saved online a moment after they happen.
  useEffect(() => {
    if (!userId) return;
    const t = window.setTimeout(() => void pushProgress(userId, wallet), 1500);
    return () => window.clearTimeout(t);
  }, [userId, wallet]);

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
      if (navigator.onLine) void fetchWeather(bundle.center.lat, bundle.center.lon).then(setWeather);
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
            if (userId) void pushProgress(userId, settled.wallet, { mode: easy ? 'easy' : 'standard', score: finalScore });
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
        {scoresOpen && <Scores initialMode={run.mode} userId={auth.user?.id} onClose={() => setScoresOpen(false)} />}
      </>
    );
  }

  const openTown = (t: DemoTown) =>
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
    );

  const search = searchAddress;
  const runSearch = () => {
    const q = query.trim();
    if (!q || !search) return;
    if (online) {
      void open(q, () => search(q));
      return;
    }
    if (parseCoordinates(q)) {
      setScreen({ kind: 'start', error: 'You are offline, so a new map cannot be downloaded. Pick one of the saved towns below.' });
      return;
    }
    // Offline: look through the towns saved inside the game.
    const hit = searchOffline(q, towns)[0];
    if (hit) openTown(hit);
    else setScreen({ kind: 'start', error: 'You are offline, so only the saved towns can be opened. Try Ellicott City, Hoboken, Hyderabad, Chennai or Mumbai.' });
  };
  return (
    <>
      <Home
        towns={towns}
        countryOf={(id) => DEMO_COUNTRY[id]}
        coins={wallet.coins}
        bestScore={wallet.bestScore}
        online={online}
        error={screen.error}
        mode={a11y.mode}
        query={query}
        onQuery={setQuery}
        onSearch={runSearch}
        onOpenTown={openTown}
        onPractice={() => void open('Practice valley', async () => syntheticBundle())}
        onShop={() => setShopOpen(true)}
        onScores={() => setScoresOpen(true)}
        onSettings={() => setA11yOpen(true)}
        onAccount={() => setAccountOpen(true)}
        onHowTo={() => setHowToOpen(true)}
        accountName={auth.status === 'in' ? auth.user?.name ?? null : null}
        accountEnabled={auth.status !== 'off'}
        profile={auth.status === 'in' ? profile : null}
        onPickMode={chooseMode}
        themePill={themePill}
      />
      {shop}
      {a11yOpen && <A11yPanel onClose={() => setA11yOpen(false)} />}
      {accountOpen && <Account onClose={() => setAccountOpen(false)} />}
      {howToOpen && <HowTo onClose={() => setHowToOpen(false)} />}
      {scoresOpen && <Scores initialMode={a11y.mode} userId={auth.user?.id} onClose={() => setScoresOpen(false)} />}
    </>
  );
}

/** Ask for a name and save this run to the high-score table (local storage unless another store is plugged in). */
function SaveScore({ run, onViewScores }: { run: RunSummary; onViewScores: () => void }) {
  const signedInName = useAuth().user?.name;
  const [name, setName] = useState(() => {
    if (signedInName) return signedInName;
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
