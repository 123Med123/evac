/**
 * Synthesised sound (no audio files on venue Wi-Fi): rain bed, the emergency-alert tone,
 * splashes, pickup chime, arrival and failure stings. Started on a user gesture.
 */
export class Sound {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private rainGain: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  private engineOsc: { o: OscillatorNode; o2: OscillatorNode; f: BiquadFilterNode; g: GainNode } | null = null;
  /** Recorded CC0 samples (public/audio, see manifest.json); the synthesised sounds are the fallback. */
  private muted = false;
  private paused = false;

  private applyGain(): void {
    if (this.ctx && this.master) this.master.gain.setTargetAtTime(this.muted || this.paused ? 0 : 0.7, this.ctx.currentTime, 0.05);
  }

  /** Mute / unmute everything (remembered between visits). Returns the new state. */
  toggleMute(): boolean {
    this.muted = !this.muted;
    this.applyGain();
    try {
      localStorage.setItem('evac.muted', this.muted ? '1' : '0');
    } catch {
      /* storage may be unavailable */
    }
    return this.muted;
  }

  isMuted(): boolean {
    return this.muted;
  }

  /** Silence while the game is paused. */
  setPaused(p: boolean): void {
    this.paused = p;
    this.applyGain();
  }

  private samples = new Map<string, { buffer: AudioBuffer; volume: number; loop: boolean }>();
  private loops = new Map<string, { src: AudioBufferSourceNode; gain: GainNode }>();

  private async loadSamples(ctx: AudioContext): Promise<void> {
    try {
      const base = import.meta.env.BASE_URL;
      const res = await fetch(`${base}audio/manifest.json`);
      if (!res.ok) return;
      const list = (await res.json()) as { id: string; file: string; loop: boolean; volume: number }[];
      await Promise.all(
        list.map(async (m) => {
          try {
            const r = await fetch(`${base}${m.file}`);
            if (!r.ok) return;
            const buffer = await ctx.decodeAudioData(await r.arrayBuffer());
            this.samples.set(m.id, { buffer, volume: m.volume, loop: m.loop });
          } catch {
            /* keep the synthesised version */
          }
        }),
      );
    } catch {
      /* no samples available */
    }
  }

  private playSample(id: string, gain = 1, rate = 1): boolean {
    const ctx = this.ctx;
    const s = this.samples.get(id);
    if (!ctx || !this.master || !s) return false;
    const src = ctx.createBufferSource();
    src.buffer = s.buffer;
    src.playbackRate.value = rate;
    const g = ctx.createGain();
    g.gain.value = s.volume * gain;
    src.connect(g).connect(this.master);
    src.start();
    return true;
  }

  /** A looping sample whose loudness (and optionally pitch) we steer. Returns false if the sample isn't loaded. */
  private steerLoop(id: string, gain: number, rate = 1): boolean {
    const ctx = this.ctx;
    const s = this.samples.get(id);
    if (!ctx || !this.master || !s) return false;
    let l = this.loops.get(id);
    if (!l) {
      const src = ctx.createBufferSource();
      src.buffer = s.buffer;
      src.loop = true;
      const g = ctx.createGain();
      g.gain.value = 0;
      src.connect(g).connect(this.master);
      src.start();
      l = { src, gain: g };
      this.loops.set(id, l);
    }
    l.gain.gain.setTargetAtTime(s.volume * gain, ctx.currentTime, 0.25);
    l.src.playbackRate.setTargetAtTime(rate, ctx.currentTime, 0.15);
    return true;
  }

  /** Coin clink (shop purchase or sale). */
  coin(): void {
    if (!this.playSample('coin')) this.tone(1320, 0.12, 0, 0.12, 'triangle');
  }

  /** Rescue complete. */
  success(): void {
    if (!this.playSample('success_jingle')) this.arrive();
  }

  /** Small UI click. */
  click(): void {
    this.playSample('ui_click');
  }

  /** Car horn (H). */
  horn(): void {
    if (!this.playSample('car_horn')) this.tone(440, 0.3, 0, 0.1, 'square');
  }

  /** A heartbeat that fades in when health is low. */
  heartbeat(on: boolean): void {
    this.steerLoop('heartbeat_loop', on ? 1 : 0);
  }

  /** Background wind, plus the sleeping city at night. */
  ambient(night: boolean): void {
    this.steerLoop('wind_loop', 0.55);
    this.steerLoop('city_night_ambience_loop', night ? 0.6 : 0.15);
  }

  /** Silence the steered ambient loops when a drive ends. */
  steerOff(): void {
    this.steerLoop('wind_loop', 0);
    this.steerLoop('city_night_ambience_loop', 0);
  }

  /** Floodwater roar, louder the deeper the car is in it (0..1). */
  waterRush(depth01: number): void {
    this.steerLoop('water_rush_loop', Math.min(1, Math.max(0, depth01)));
  }

  start(): void {
    if (this.ctx) {
      void this.ctx.resume();
      return;
    }
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;
    const ctx = new Ctor();
    this.ctx = ctx;
    this.master = ctx.createGain();
    try {
      this.muted = localStorage.getItem('evac.muted') === '1';
    } catch {
      /* storage may be unavailable */
    }
    this.master.gain.value = this.muted || this.paused ? 0 : 0.7;
    this.master.connect(ctx.destination);
    this.noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // Rain: looping filtered noise.
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    src.loop = true;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 2600;
    this.rainGain = ctx.createGain();
    this.rainGain.gain.value = 0;
    src.connect(lp).connect(this.rainGain).connect(this.master);
    src.start();
    void this.loadSamples(ctx);
  }

  rain(level: number): void {
    // Real rain recording once loaded; until then (or if it fails) the synthesised bed.
    if (this.steerLoop('rain_loop', level)) {
      if (this.ctx && this.rainGain) this.rainGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.4);
      return;
    }
    if (this.ctx && this.rainGain) this.rainGain.gain.setTargetAtTime(level * 0.22, this.ctx.currentTime, 0.4);
  }

  /** Two-tone emergency alert, in the style of wireless emergency alerts. */
  alert(): void {
    for (let i = 0; i < 3; i++) {
      this.tone(853, 0.45, i * 0.55, 0.12, 'square');
      this.tone(960, 0.45, i * 0.55, 0.12, 'square');
    }
  }

  /** Thunder: a sharp crack, then a long low rumble that rolls away. */
  thunder(): void {
    const ctx = this.ctx;
    if (!ctx || !this.master || !this.noise) return;
    if (this.playSample(`thunder_${1 + Math.floor(Math.random() * 3)}`, 1, 0.92 + Math.random() * 0.16)) return;
    const t = ctx.currentTime;
    this.burst(0.35, 3200, 400, 0.5);
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    src.loop = true;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(420, t);
    lp.frequency.exponentialRampToValueAtTime(70, t + 4.5);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(1.1, t + 0.25);
    g.gain.exponentialRampToValueAtTime(0.35, t + 1.6);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 5);
    src.connect(lp).connect(g).connect(this.master);
    src.start(t);
    src.stop(t + 5.1);
  }

  /** Engine note follows road speed; `level` 0 silences it. */
  engine(speed01: number, level: number): void {
    const ctx = this.ctx;
    if (!ctx || !this.master) return;
    // Recorded engine: pitch and loudness follow road speed.
    if (this.samples.has('engine_loop')) {
      this.steerLoop('engine_loop', level * (0.45 + speed01 * 0.55), 0.8 + speed01 * 0.9);
      if (this.engineOsc) this.engineOsc.g.gain.setTargetAtTime(0, ctx.currentTime, 0.1);
      return;
    }
    if (!this.engineOsc) {
      const o = ctx.createOscillator();
      const o2 = ctx.createOscillator();
      const f = ctx.createBiquadFilter();
      const g = ctx.createGain();
      o.type = 'sawtooth';
      o2.type = 'square';
      o2.detune.value = -1200;
      f.type = 'lowpass';
      f.frequency.value = 500;
      g.gain.value = 0;
      o.connect(f);
      o2.connect(f);
      f.connect(g).connect(this.master);
      o.start();
      o2.start();
      this.engineOsc = { o, o2, f, g };
    }
    const now = ctx.currentTime;
    const hz = 38 + speed01 * 70;
    this.engineOsc.o.frequency.setTargetAtTime(hz, now, 0.12);
    this.engineOsc.o2.frequency.setTargetAtTime(hz, now, 0.12);
    this.engineOsc.f.frequency.setTargetAtTime(300 + speed01 * 900, now, 0.15);
    this.engineOsc.g.gain.setTargetAtTime(level * (0.035 + speed01 * 0.03), now, 0.2);
  }

  /** A dull thud and a short metallic scrape: hitting a building or barrier. */
  bump(): void {
    this.burst(0.28, 700, 90, 0.7);
    this.tone(110, 0.18, 0, 0.18, 'square');
  }

  splash(): void {
    if (this.playSample(Math.random() < 0.5 ? 'splash_big' : 'splash_small')) return;
    this.burst(0.5, 1800, 300, 0.5);
  }

  pickup(): void {
    this.playSample('door');
    [660, 880, 1100].forEach((f, i) => this.tone(f, 0.18, i * 0.1 + 0.15, 0.18));
  }

  arrive(): void {
    [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.4, i * 0.12, 0.2, 'triangle'));
  }

  fail(): void {
    this.playSample('wreck');
    for (const l of this.loops.values()) l.gain.gain.setTargetAtTime(0, this.ctx?.currentTime ?? 0, 0.3);
    this.burst(1.4, 900, 80, 0.8);
    [330, 262, 196].forEach((f, i) => this.tone(f, 0.5, 0.3 + i * 0.25, 0.15, 'sawtooth'));
  }

  private tone(freq: number, dur: number, delay: number, gain: number, type: OscillatorType = 'sine') {
    const ctx = this.ctx;
    if (!ctx || !this.master) return;
    const t = ctx.currentTime + delay;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.master);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  private burst(dur: number, f0: number, f1: number, gain: number) {
    const ctx = this.ctx;
    if (!ctx || !this.master || !this.noise) return;
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(f0, t);
    f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(this.master);
    src.start(t);
    src.stop(t + dur);
  }
}

export const sound = new Sound();
