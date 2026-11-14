import { useEffect, useRef, useState } from 'react';
import { NO_INPUT, finishRun, startDrive, stepDrive, type DriveInput, type DriveMods, type DriveState, type TurnPreview } from '../game/drive';
import type { CurrentWeather } from '../data/weather';
import type { Snapshot } from '../game/plan';
import { sound } from '../game/sound';
import { EvacRenderer } from '../render/scene';
import { NEVER, type World } from '../world/build';
import { levelAt } from '../world/flood';
import { bestRoute } from '../world/route';
import { t } from '../a11y/i18n';
import { TEXT_SCALES, getSettings, setSettings } from '../a11y/settings';
import { playCue } from '../a11y/cues';
import { say, speakKey, stopSpeaking } from '../a11y/voice';
import { A11yPanel } from '../screens/A11yPanel';
import { EasyHud } from './EasyHud';
import type { Arrow } from '../game/assist';

/**
 * The drive. One animation-frame loop: fixed 60 Hz sim steps → render → HUD snapshot at 10 Hz.
 * Keyboard (free driving): ↑/W go · ↓/S brake & reverse · ←/A and →/D steer · R repair kit.
 * Buildings and the barrier wall at the map edge are solid; grass is slow.
 */

interface Hud {
  time: number;
  speed: number;
  depth: number;
  rise: number;
  hint: string;
  turn: TurnPreview;
  health: number;
  maxHealth: number;
  score: number;
  rescues: number;
  kits: number;
  mission: { aboard: boolean; left: number; neighbour: boolean } | null;
  toast: string;
  outcome: DriveState['outcome'];
  autopilot: boolean;
  arrow: Arrow;
  distanceM: number;
  going: boolean;
  noRoad: boolean;
  /** The player has reached a shelter at least once, so the run can be finished with a score. */
  safe: boolean;
  /** Safe, and the next person to rescue cannot be reached over a dry road right now (Easy mode). */
  unreachable: boolean;
  /** Deepest water the car has been in this run (metres); tells a flood death from a crash. */
  maxDepth: number;
}

const fmt = (s: number) => `${Math.floor(Math.max(0, s) / 60)}:${String(Math.floor(Math.max(0, s) % 60)).padStart(2, '0')}`;

interface Props {
  world: World;
  departAt: number;
  mods: DriveMods;
  skin: string;
  theme: 'light' | 'dark';
  onFinish: (st: DriveState, snap: Snapshot) => void;
  /** Leave the drive and go back to the start screen (from the pause menu). */
  onQuit?: () => void;
  /** Current real weather at the place, if it could be fetched (Open-Meteo). */
  weather?: CurrentWeather;
  /** Easy mode: the car steers itself, big controls, spoken help. */
  easy?: boolean;
}

/** One friendly line about the real weather there right now. */
function weatherLine(w: CurrentWeather): string {
  const rain = w.rainMmPerHour < 0.1 ? 'dry' : w.rainMmPerHour < 2.5 ? `light rain (${w.rainMmPerHour.toFixed(1)} mm/h)` : w.rainMmPerHour < 7.6 ? `moderate rain (${w.rainMmPerHour.toFixed(1)} mm/h)` : `heavy rain (${w.rainMmPerHour.toFixed(1)} mm/h)`;
  return `${rain}, wind ${Math.round(w.windKmh)} km/h, ${Math.round(w.temperatureC)}°C`;
}

export function DriveScreen({ world, departAt, mods, skin, theme, onFinish, onQuit, weather, easy = false }: Props) {
  const [paused, setPaused] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [showA11y, setShowA11y] = useState(false);
  const goRef = useRef<() => void>(() => {});
  const stopRef = useRef<() => void>(() => {});
  const helpToggleRef = useRef<() => void>(() => {});
  const skipIntroRef = useRef<() => void>(() => {});
  const [muted, setMuted] = useState(sound.isMuted());
  const pausedRef = useRef(false);
  const togglePauseRef = useRef<() => void>(() => {});
  const finishNowRef = useRef<() => void>(() => {});
  const stRef = useRef<DriveState | null>(null);
  const [exporting, setExporting] = useState(false);

  /** Save the flooded town as a .glb (for path-traced renders in Blender). */
  const saveTown = async () => {
    const r = rendererRef.current;
    const s = stRef.current;
    if (!r || !s || exporting) return;
    setExporting(true);
    try {
      const blob = await r.exportTown(levelAt(world.schedule, s.time));
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `evac-${world.name.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}-flood.glb`;
      a.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 5000);
    } catch {
      /* the export is a bonus feature: ignore failures */
    }
    setExporting(false);
  };
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const miniRef = useRef<HTMLCanvasElement>(null);
  const rendererRef = useRef<EvacRenderer | null>(null);
  const [hud, setHud] = useState<Hud | null>(null);
  const [intro, setIntro] = useState(true);
  const finishRef = useRef(onFinish);
  finishRef.current = onFinish;
  const themeRef = useRef(theme);
  themeRef.current = theme;

  useEffect(() => {
    if (easy) say(`${t('drive.intro.title')}. ${t('drive.intro.body')}`);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    rendererRef.current?.setTheme(theme);
  }, [theme]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const renderer = new EvacRenderer(canvas, world);
    rendererRef.current = renderer;
    renderer.setSkin(skin);
    renderer.setTheme(themeRef.current);
    renderer.onThunder = () => sound.thunder();
    // Free driving: steer anywhere. Buildings are solid and the map edge is a wall of barriers.
    const assistMode = getSettings().assist === 'auto' ? 'auto' : 'steer';
    const st = startDrive(world, departAt, mods, true, easy ? { mode: assistMode } : undefined);
    stRef.current = st;
    let stopPulse = 0;
    goRef.current = () => {
      const a = st.assist;
      if (!a) return;
      a.cruise = true;
      a.waiting = false;
    };
    stopRef.current = () => {
      const a = st.assist;
      if (!a) return;
      a.cruise = false;
      if (a.mode === 'auto') a.waiting = true;
      stopPulse = 0.7;
    };
    helpToggleRef.current = () => setHelpOpen((v) => !v);
    const keys = new Set<string>();
    let uturn = false;
    let repair = false;
    let autopilot: number[] | null = null;

    const togglePause = () => {
      if (st.outcome || introLeft > 0) return;
      pausedRef.current = !pausedRef.current;
      setPaused(pausedRef.current);
      sound.setPaused(pausedRef.current);
      if (easy) {
        if (pausedRef.current) speakKey('paused', 'drive.paused.title');
        else speakKey('resumed', 'drive.paused.resume');
      }
      keys.clear();
      last = performance.now();
    };
    togglePauseRef.current = togglePause;
    // End the run on purpose and go to the score screen (from the pause menu or the Finish button).
    finishNowRef.current = () => {
      if (st.outcome || introLeft > 0) return;
      if (pausedRef.current) {
        pausedRef.current = false;
        setPaused(false);
        sound.setPaused(false);
        last = performance.now();
      }
      keys.clear();
      if (st.reachedSafety) sound.success();
      finishRun(st);
    };

    const down = (e: KeyboardEvent) => {
      if (introLeft > 0 && (e.code === 'Space' || e.code === 'Enter' || e.code === 'ArrowUp' || e.code === 'KeyW')) {
        e.preventDefault();
        skipIntroRef.current();
        return;
      }
      // While paused the pause dialog owns the keyboard: leave Space/Enter/Tab alone so focused buttons work.
      if (pausedRef.current && e.code !== 'Escape' && e.code !== 'KeyP' && e.code !== 'KeyM') return;
      if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault();
      if (e.repeat) return;
      if (e.code === 'Escape' || e.code === 'KeyP') {
        togglePause();
        return;
      }
      if (e.code === 'KeyM') {
        setMuted(sound.toggleMute());
        return;
      }
      if (easy && !pausedRef.current) {
        if (e.code === 'KeyH') {
          setHelpOpen((v) => !v);
          return;
        }
        if (e.code === 'KeyV') {
          const on = !getSettings().voice;
          setSettings({ voice: on });
          if (on) say('Spoken help is on.', { force: true });
          else stopSpeaking();
          return;
        }
        const step = e.code === 'Equal' || e.code === 'NumpadAdd' ? 1 : e.code === 'Minus' || e.code === 'NumpadSubtract' ? -1 : 0;
        if (step) {
          const cur = getSettings().textScale;
          const i = Math.max(0, TEXT_SCALES.findIndex((t) => t >= cur));
          setSettings({ textScale: TEXT_SCALES[Math.max(0, Math.min(TEXT_SCALES.length - 1, i + step))]! });
          return;
        }
      }
      if (e.code === 'KeyH' && !pausedRef.current) {
        sound.horn();
        return;
      }
      if (pausedRef.current) return;
      keys.add(e.code);
      if (e.code === 'Space' && !easy) uturn = true;
      if (e.code === 'KeyR') repair = true;
      // Autopilot follows the road graph, so it only exists in the road-riding mode (not free driving).
      if (e.code === 'KeyP' && !st.free) {
        if (autopilot) autopilot = null;
        else {
          const e0 = world.edges[st.edge]!;
          const next = st.dir === 1 ? e0.b : e0.a;
          const goal = st.mission && !st.mission.aboard && st.reachedSafety ? [st.mission.node] : world.shelters.map((s) => s.node);
          const r = bestRoute(world, next, st.time, goal);
          autopilot = r ? r.edges : [];
        }
      }
    };
    const up = (e: KeyboardEvent) => keys.delete(e.code);
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);

    sound.rain(1);
    let frame = 0;
    let last = performance.now();
    let acc = 0;
    let hudAt = 0;
    let introLeft = 2.6;
    // The opening fly-over can be skipped (a slow computer can take a long time to play it).
    skipIntroRef.current = () => {
      if (introLeft <= 0) return;
      introLeft = 0;
      setIntro(false);
      renderer.setOverview(0);
    };
    let endAt: number | null = null;
    let finished = false;

    const loop = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      if (pausedRef.current) {
        frame = requestAnimationFrame(loop);
        return;
      }
      if (introLeft > 0) {
        introLeft -= dt;
        renderer.setOverview(Math.max(0, introLeft / 2.6));
        if (introLeft <= 0) setIntro(false);
      } else if (!st.outcome) {
        acc += dt;
        while (acc >= 1 / 60) {
          acc -= 1 / 60;
          if (stopPulse > 0) stopPulse -= 1 / 60;
          const input: DriveInput = easy
            ? {
                ...NO_INPUT,
                throttle: keys.has('Space') || keys.has('ArrowUp') || keys.has('KeyW'),
                brake: keys.has('ArrowDown') || keys.has('KeyS') || stopPulse > 0,
                repair,
              }
            : autopilot
            ? { ...NO_INPUT, throttle: true, plan: autopilot, repair }
            : {
                throttle: keys.has('ArrowUp') || keys.has('KeyW'),
                brake: keys.has('ArrowDown') || keys.has('KeyS'),
                left: keys.has('ArrowLeft') || keys.has('KeyA'),
                right: keys.has('ArrowRight') || keys.has('KeyD'),
                uturn,
                repair,
              };
          uturn = false;
          repair = false;
          const ev = stepDrive(world, st, input, 1 / 60);
          if (ev.splash) {
            sound.splash();
            renderer.splash();
          }
          if (ev.crash) sound.bump();
          if (easy) {
            if (ev.pickedUp) speakKey('person_aboard', 'drive.goal.deliver');
            if (ev.delivered) {
              playCue('success');
              speakKey('rescue_done', 'drive.arrived');
            } else if (ev.arrived) {
              playCue('arrive');
              speakKey('arrived_safe', 'drive.arrived');
            }
            if (ev.crash) {
              playCue('error');
              speakKey('crash', 'drive.crash');
            }
          }
          if (ev.pickedUp) sound.pickup();
          if (ev.delivered) sound.success();
          else if (ev.arrived) sound.arrive();
          // Autopilot drives one leg at a time: press P again for the next one.
          if (ev.pickedUp || ev.arrived) autopilot = null;
          if (ev.missionFailed) sound.splash();
          if (ev.swept) sound.fail();
          if (st.outcome) break;
        }
      }

      if (st.outcome && endAt === null) {
        endAt = now;
        renderer.setOverview(1);
        renderer.setMarkersVisible(false);
      }
      const level = levelAt(world.schedule, st.time);
      const target = st.mission && !st.mission.aboard ? world.nodes[st.mission.node]! : null;
      renderer.render({ x: st.x, y: st.y, heading: st.heading, speed: st.speed, depth: st.depth, braking: keys.has('ArrowDown') || keys.has('KeyS') }, level, target, dt);
      sound.engine(Math.min(1, Math.abs(st.speed) / 15), st.outcome || introLeft > 0 ? 0 : 1);
      sound.waterRush(st.outcome || introLeft > 0 ? 0 : Math.min(1, st.depth / 1.2));

      if (now - hudAt > 100) {
        hudAt = now;
        sound.heartbeat(!st.outcome && st.health / st.maxHealth < 0.3);
        sound.ambient(themeRef.current === 'dark');
        drawMinimap(miniRef.current, world, st);
        const m = st.mission;
        setHud({
          time: st.time,
          speed: st.speed,
          depth: st.depth,
          rise: level - world.schedule.startLevel,
          hint: st.hint,
          turn: st.nextTurn,
          health: st.health,
          maxHealth: st.maxHealth,
          score: Math.round(st.score),
          rescues: st.rescues,
          kits: st.repairKits,
          mission: m ? { aboard: m.aboard, left: Number.isFinite(m.deadline) ? m.deadline - st.time : -1, neighbour: m.neighbour } : null,
          toast: st.time - st.toastAt < 2.5 ? st.toast : '',
          outcome: st.outcome,
          maxDepth: st.maxDepth,
          autopilot: !!autopilot,
          arrow: st.assist?.arrow ?? 'none',
          distanceM: st.assist?.distanceM ?? 0,
          going: !!st.assist && (st.assist.cruise || (st.assist.mode === 'auto' && !st.assist.waiting) || keys.has('Space') || keys.has('ArrowUp') || keys.has('KeyW')),
          noRoad: !!st.assist && !st.assist.path && !st.outcome,
          safe: st.reachedSafety,
          unreachable: st.reachedSafety && !!st.assist && !!m && !m.aboard && !st.assist.chasing,
        });
      }

      if (endAt !== null && !finished && now - endAt > 3200) {
        finished = true;
        sound.rain(0);
        finishRef.current(st, renderer.snapshot(level));
        return;
      }
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      sound.rain(0);
      sound.engine(0, 0);
      sound.waterRush(0);
      sound.heartbeat(false);
      sound.steerOff();
      sound.setPaused(false);
      stopSpeaking();
      renderer.dispose();
      rendererRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [world, departAt]);

  const peakIn = hud ? world.schedule.duration - hud.time : world.schedule.duration;
  const target = world.shelters[0];
  const hp = hud ? Math.max(0, hud.health / hud.maxHealth) : 1;
  return (
    <div className={hud?.outcome ? 'drive drive-over' : 'drive'} data-easy={easy}>
      <canvas ref={canvasRef} className="drive-canvas" aria-label={`3D view of ${world.name} flooding`} />
      <canvas ref={miniRef} className="minimap" width={260} height={260} aria-hidden />

      {hud && (
        <>
          <div className="hud-top">
            <div className="hud-block hud-health" data-low={hp < 0.3}>
              <span className="hud-label">Car health</span>
              <div className="health-bar" role="meter" aria-label="Car health" aria-valuemin={0} aria-valuemax={hud.maxHealth} aria-valuenow={Math.round(hud.health)}>
                <span style={{ width: `${hp * 100}%` }} />
              </div>
              <span className="health-num">
                {Math.ceil(hud.health)} / {hud.maxHealth}
                {hud.kits > 0 && <> · 🧰 ×{hud.kits} (R)</>}
              </span>
            </div>
            <div className="hud-block">
              <span className="hud-label">Score</span>
              <span className="hud-big hud-score">{hud.score.toLocaleString()}</span>
            </div>
            <div className="hud-block">
              <span className="hud-label">{peakIn > 0 ? 'Flood peak in' : 'Flood at peak'}</span>
              <span className="hud-big" data-danger={peakIn > 0 && peakIn < 45}>
                {peakIn > 0 ? fmt(peakIn) : `+${hud.rise.toFixed(1)} m`}
              </span>
            </div>
            {hud.mission && (
              <div className="hud-chip" data-on={hud.mission.aboard} data-urgent={hud.mission.left >= 0 && hud.mission.left < 15}>
                {hud.mission.aboard
                  ? `✓ Aboard: get to a shelter${hud.mission.left >= 0 ? ` · ${Math.ceil(hud.mission.left)}s` : ''}`
                  : `⚠ ${hud.mission.neighbour ? 'Neighbour' : 'Someone'} needs a ride${hud.mission.left >= 0 ? ` · ${Math.ceil(hud.mission.left)}s` : ''}`}
              </div>
            )}
          </div>

          {hud.toast && !hud.outcome && (
            <div className="hud-toast" key={hud.toast}>
              {hud.toast}
            </div>
          )}
          {hud.hint && !hud.outcome && (
            <div className="hud-hint" data-danger={hud.hint.includes('Deep') || hud.hint.includes('Dead')}>
              {hud.hint}
            </div>
          )}

          <div className="hud-bottom">
            <div className="hud-speed">
              <strong>{Math.round(Math.abs(hud.speed) * 3.6)}</strong>
              <span>km/h{hud.speed < -0.3 ? ' · reverse' : ''}</span>
            </div>
            <div className="hud-depth" data-wet={hud.depth > 0.03}>
              <span className="hud-label">Water under car</span>
              <div className="depth-bar">
                <span style={{ width: `${Math.min(100, (hud.depth / 0.3) * 100)}%` }} />
              </div>
              <span>{Math.round(hud.depth * 100)} cm{hud.depth > 0.04 ? ' · taking damage!' : ''}</span>
            </div>
            {hud.safe && !easy && !hud.outcome && (
              <button type="button" className="hud-finish" onClick={() => finishNowRef.current()}>
                Finish and see my score
              </button>
            )}
            <p className="hud-keys">
              <kbd>↑</kbd> go · <kbd>↓</kbd> brake / reverse · <kbd>←</kbd>/<kbd>→</kbd> steer · <kbd>R</kbd> repair · <kbd>Esc</kbd> pause · <kbd>M</kbd> {muted ? 'unmute' : 'mute'}
              {hud.autopilot ? ' · AUTOPILOT' : ''}
            </p>
          </div>
        </>
      )}

      {easy && hud && !hud.outcome && !intro && (
        <EasyHud
          data={{
            arrow: hud.arrow,
            distanceM: hud.distanceM,
            going: hud.going,
            noRoad: hud.noRoad,
            health: hud.health,
            maxHealth: hud.maxHealth,
            score: hud.score,
            rescues: hud.rescues,
            floodIn: peakIn,
            mission: hud.mission ? { aboard: hud.mission.aboard, neighbour: hud.mission.neighbour, left: hud.mission.left } : null,
            toast: hud.toast,
            depth: hud.depth,
            safe: hud.safe,
            unreachable: hud.unreachable,
          }}
          shelterName={target?.name ?? 'the shelter'}
          helpOpen={helpOpen}
          onGo={() => goRef.current()}
          onStop={() => stopRef.current()}
          onPause={() => togglePauseRef.current()}
          onHelp={() => helpToggleRef.current()}
          onFinish={() => finishNowRef.current()}
        />
      )}

      {paused && (
        <div className="drive-pause" role="dialog" aria-label="Game paused">
          <h2>Paused</h2>
          <p>The flood waits for you.</p>
          <div className="drive-pause-actions">
            <button type="button" onClick={() => togglePauseRef.current()}>Resume</button>
            <button type="button" onClick={() => finishNowRef.current()}>Finish and see my score</button>
            <button type="button" onClick={() => setMuted(sound.toggleMute())}>{muted ? 'Unmute sound' : 'Mute sound'}</button>
            <button type="button" onClick={() => setShowA11y(true)}>Comfort settings</button>
            <button type="button" onClick={() => void saveTown()} disabled={exporting}>{exporting ? 'Exporting…' : 'Export 3D town (.glb)'}</button>
            {onQuit && (
              <button type="button" onClick={onQuit}>Quit to menu</button>
            )}
          </div>
          <small>Esc or P resumes · arrow keys / WASD drive · M mutes</small>
        </div>
      )}

      {showA11y && <A11yPanel onClose={() => setShowA11y(false)} />}

      {intro && (
        <div className="drive-intro" onClick={() => skipIntroRef.current()} role="presentation">
          <p className="hud-label">{world.name}</p>
          <h1>{easy ? t('drive.intro.title') : 'Get to the green beacon.'}</h1>
          {easy && <p>{t('drive.intro.body')}</p>}
          <p>
            Nearest shelter: <strong>{target?.name ?? 'high ground'}</strong>. Floodwater damages your car. Then keep rescuing people (orange) for points.
          </p>
          {weather && (
            <p className="drive-weather">
              Real weather there right now: {weatherLine(weather)} <small>(Open-Meteo)</small>
            </p>
          )}
        </div>
      )}

      {hud?.outcome && (
        <div className="drive-outcome" data-outcome={hud.outcome}>
          {hud.outcome === 'swept' ? (
            <>
              <h1>Car wrecked</h1>
              {hud.maxDepth >= 0.1 ? (
                <p>Just 12 inches of moving water can carry away most cars.</p>
              ) : (
                <p>Crashes did this, not the flood. Slow down near buildings, trees and barriers.</p>
              )}
            </>
          ) : (
            <>
              <h1>{hud.outcome === 'escaped' ? 'You made it' : 'Run finished'}</h1>
              <p>{hud.outcome === 'escaped' ? 'You reached safety. Here is your score.' : 'You ended the run before reaching a shelter.'}</p>
            </>
          )}
          <p>
            Final score <strong>{hud.score.toLocaleString()}</strong> · {hud.rescues} rescued
          </p>
        </div>
      )}
      <p className="attribution">{world.attribution}</p>
    </div>
  );
}

/** North-up minimap: roads turn blue as they flood; car, shelters and the rescue target marked. */
function drawMinimap(canvas: HTMLCanvasElement | null, w: World, st: DriveState) {
  const ctx = canvas?.getContext('2d');
  if (!canvas || !ctx) return;
  const t = w.terrain;
  const S = canvas.width;
  const sx = (x: number) => ((x - t.minX) / (t.maxX - t.minX)) * S;
  const sy = (y: number) => ((t.maxY - y) / (t.maxY - t.minY)) * S;
  ctx.clearRect(0, 0, S, S);
  ctx.fillStyle = 'rgba(7,11,18,0.82)';
  ctx.fillRect(0, 0, S, S);
  ctx.lineCap = 'round';
  for (const e of w.edges) {
    const flooded = e.blockTime < NEVER && e.blockTime <= st.time;
    ctx.strokeStyle = flooded ? '#2f9cff' : 'rgba(238,243,251,0.35)';
    ctx.lineWidth = flooded ? 3 : 1.6;
    ctx.beginPath();
    e.points.forEach(([x, y], i) => (i ? ctx.lineTo(sx(x), sy(y)) : ctx.moveTo(sx(x), sy(y))));
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(255,209,102,0.8)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  st.trail.forEach(([x, y], i) => (i ? ctx.lineTo(sx(x), sy(y)) : ctx.moveTo(sx(x), sy(y))));
  ctx.stroke();
  const dot = (x: number, y: number, r: number, c: string) => {
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.arc(sx(x), sy(y), r, 0, Math.PI * 2);
    ctx.fill();
  };
  for (const s of w.shelters) dot(s.x, s.y, 6, '#3ddc97');
  if (st.mission && !st.mission.aboard) {
    const n = w.nodes[st.mission.node]!;
    dot(n.x, n.y, 6, '#ffb547');
  }
  ctx.save();
  ctx.translate(sx(st.x), sy(st.y));
  ctx.rotate(-st.heading);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(8, 0);
  ctx.lineTo(-6, 5);
  ctx.lineTo(-3, 0);
  ctx.lineTo(-6, -5);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}
