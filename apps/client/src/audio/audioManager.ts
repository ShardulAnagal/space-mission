/**
 * The game's single audio engine (Web Audio API), shared by React screens and Phaser scenes.
 *
 * - All sound is synthesised in code: no audio files to download or license.
 * - Created lazily on the first user gesture (browser autoplay rule); anything requested before
 *   that (e.g. the menu track) starts as soon as audio is unlocked.
 * - One music track at a time. Asking for the track that is already playing does nothing, so
 *   music continues across screen changes; switching tracks crossfades.
 * - Separate music and sound-effect volumes plus mute, saved in localStorage.
 */
import { barEvents, barSeconds, TRACKS, type NoteEvent, type TrackName } from './music';
import {
  AUDIO_SETTINGS_KEY,
  parseAudioSettings,
  sliderToGain,
  type AudioSettings,
} from './settings';

export type Sfx =
  | 'click'
  | 'coin'
  | 'crash'
  | 'complete'
  | 'countdown'
  | 'go'
  | 'unlock'
  | 'checkpoint'
  | 'prompt'
  // Combat (Phase 5)
  | 'shot'
  | 'overheat'
  | 'bulletHit'
  | 'rockBreak'
  | 'enemyExplode'
  | 'playerHit'
  | 'shieldBreak'
  | 'shieldRecharge'
  | 'powerUp'
  | 'geyserWarning'
  | 'flareWarning'
  | 'bossWarning'
  | 'bossCharge'
  | 'gateUnlock'
  | 'lockOn'
  | 'enemyShot';

interface PlayingTrack {
  name: TrackName;
  gain: GainNode;
  bar: number;
  nextBarTime: number;
  timer: ReturnType<typeof setInterval>;
}

const LOOKAHEAD_SECONDS = 0.35;
const SCHEDULER_INTERVAL_MS = 60;
const CROSSFADE_SECONDS = 1.2;
/** Gestures that may unlock audio (pointerdown for mouse; click and touchend for touch). */
const UNLOCK_EVENTS = ['pointerdown', 'keydown', 'click', 'touchend'] as const;

function readSettings(): AudioSettings {
  try {
    return parseAudioSettings(window.localStorage.getItem(AUDIO_SETTINGS_KEY));
  } catch {
    return parseAudioSettings(null);
  }
}

export class AudioManager {
  private ctx: AudioContext | undefined;
  private master: GainNode | undefined;
  private musicBus: GainNode | undefined;
  private sfxBus: GainNode | undefined;
  private noiseBuffer: AudioBuffer | undefined;
  private settings: AudioSettings;
  private readonly listeners = new Set<() => void>();
  private wantedTrack: TrackName | null = null;
  private track: PlayingTrack | undefined;
  private thrust: { source: AudioBufferSourceNode; gain: GainNode } | undefined;
  private unlockInstalled = false;

  constructor() {
    this.settings = typeof window === 'undefined' ? parseAudioSettings(null) : readSettings();
  }

  // ── Lifecycle ──────────────────────────────────────────────────────────────

  /**
   * Starts listening for user gestures. Safe to call many times. The listeners stay until the
   * audio context is actually running: not every gesture lets a page start audio (Esc, or a touch
   * pointerdown, is not a "user activation"), so a context created on one of them starts suspended
   * and needs a later gesture to resume.
   */
  install(): void {
    if (this.unlockInstalled || typeof window === 'undefined') return;
    this.unlockInstalled = true;
    const unlock = () => {
      if (this.ctx?.state === 'running') {
        for (const type of UNLOCK_EVENTS) window.removeEventListener(type, unlock, true);
        return;
      }
      this.unlock();
    };
    for (const type of UNLOCK_EVENTS) window.addEventListener(type, unlock, true);
  }

  get unlocked(): boolean {
    return this.ctx !== undefined;
  }

  private unlock(): void {
    if (this.ctx) {
      void this.ctx.resume();
      return;
    }
    const Context = window.AudioContext as typeof AudioContext | undefined;
    if (!Context) return;
    try {
      const ctx = new Context();
      this.ctx = ctx;
      this.master = ctx.createGain();
      this.master.connect(ctx.destination);
      this.musicBus = ctx.createGain();
      this.musicBus.connect(this.master);
      this.sfxBus = ctx.createGain();
      this.sfxBus.connect(this.master);
      this.noiseBuffer = this.makeNoise(ctx);
      this.applyGains();
      void ctx.resume();
      if (this.wantedTrack) this.startTrack(this.wantedTrack);
    } catch {
      this.ctx = undefined;
    }
  }

  private makeNoise(ctx: AudioContext): AudioBuffer {
    const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    return buffer;
  }

  // ── Settings ───────────────────────────────────────────────────────────────

  getSettings(): AudioSettings {
    return this.settings;
  }

  updateSettings(changes: Partial<AudioSettings>): void {
    this.settings = { ...this.settings, ...changes };
    try {
      window.localStorage.setItem(AUDIO_SETTINGS_KEY, JSON.stringify(this.settings));
    } catch {
      // Storage blocked: settings last for this session.
    }
    this.applyGains();
    this.listeners.forEach((listener) => listener());
  }

  toggleMute(): void {
    this.updateSettings({ muted: !this.settings.muted });
  }

  /** For React's useSyncExternalStore. */
  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  private applyGains(): void {
    const ctx = this.ctx;
    if (!ctx || !this.master || !this.musicBus || !this.sfxBus) return;
    const now = ctx.currentTime;
    this.master.gain.setTargetAtTime(this.settings.muted ? 0 : 1, now, 0.03);
    this.musicBus.gain.setTargetAtTime(sliderToGain(this.settings.musicVolume) * 0.55, now, 0.05);
    this.sfxBus.gain.setTargetAtTime(sliderToGain(this.settings.sfxVolume), now, 0.03);
  }

  // ── Music ──────────────────────────────────────────────────────────────────

  /** Requests a track (null = silence). The same track keeps playing without restarting. */
  setMusic(name: TrackName | null): void {
    this.wantedTrack = name;
    if (!this.ctx) return;
    if (this.track?.name === name) return;
    this.stopTrack();
    if (name) this.startTrack(name);
  }

  private startTrack(name: TrackName): void {
    const ctx = this.ctx;
    if (!ctx || !this.musicBus) return;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, ctx.currentTime);
    gain.gain.linearRampToValueAtTime(1, ctx.currentTime + CROSSFADE_SECONDS);
    gain.connect(this.musicBus);
    const playing: PlayingTrack = {
      name,
      gain,
      bar: 0,
      nextBarTime: ctx.currentTime + 0.1,
      timer: setInterval(() => this.schedule(playing), SCHEDULER_INTERVAL_MS),
    };
    this.track = playing;
    this.schedule(playing);
  }

  private stopTrack(): void {
    const playing = this.track;
    const ctx = this.ctx;
    if (!playing || !ctx) return;
    this.track = undefined;
    clearInterval(playing.timer);
    playing.gain.gain.cancelScheduledValues(ctx.currentTime);
    playing.gain.gain.setValueAtTime(playing.gain.gain.value, ctx.currentTime);
    playing.gain.gain.linearRampToValueAtTime(0, ctx.currentTime + CROSSFADE_SECONDS);
    setTimeout(() => playing.gain.disconnect(), (CROSSFADE_SECONDS + 4) * 1000);
  }

  /** Schedules whole bars ahead of time (sample-accurate, so the loop is seamless). */
  private schedule(playing: PlayingTrack): void {
    const ctx = this.ctx;
    if (!ctx || this.track !== playing) return;
    const track = TRACKS[playing.name];
    while (playing.nextBarTime < ctx.currentTime + LOOKAHEAD_SECONDS) {
      for (const event of barEvents(track, playing.bar)) {
        this.playNote(event, playing.nextBarTime + event.at, playing.gain);
      }
      playing.nextBarTime += barSeconds(track);
      playing.bar += 1;
    }
  }

  private envelope(
    gain: GainNode,
    start: number,
    attack: number,
    peak: number,
    end: number,
    release: number,
  ): void {
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(peak, start + attack);
    gain.gain.setValueAtTime(peak, Math.max(start + attack, end - release));
    gain.gain.exponentialRampToValueAtTime(0.0001, end);
  }

  private playNote(event: NoteEvent, start: number, destination: AudioNode): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const end = start + event.duration;
    const gain = ctx.createGain();
    gain.connect(destination);
    const v = event.velocity;

    if (event.voice === 'hat' || event.voice === 'kick' || event.voice === 'snare') {
      if (event.voice === 'snare' && this.noiseBuffer) {
        const source = ctx.createBufferSource();
        source.buffer = this.noiseBuffer;
        const filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.value = 1800;
        filter.Q.value = 0.8;
        source.connect(filter).connect(gain);
        this.envelope(gain, start, 0.002, v * 0.6, start + 0.14, 0.12);
        source.start(start);
        source.stop(start + 0.16);
      } else if (event.voice === 'hat' && this.noiseBuffer) {
        const source = ctx.createBufferSource();
        source.buffer = this.noiseBuffer;
        const filter = ctx.createBiquadFilter();
        filter.type = 'highpass';
        filter.frequency.value = 7000;
        source.connect(filter).connect(gain);
        this.envelope(gain, start, 0.002, v * 0.5, start + 0.06, 0.05);
        source.start(start);
        source.stop(start + 0.08);
      } else {
        const osc = ctx.createOscillator();
        osc.frequency.setValueAtTime(130, start);
        osc.frequency.exponentialRampToValueAtTime(45, start + 0.16);
        osc.connect(gain);
        this.envelope(gain, start, 0.004, v, start + 0.22, 0.2);
        osc.start(start);
        osc.stop(start + 0.25);
      }
      return;
    }

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.connect(gain);
    const oscillators: OscillatorNode[] = [];
    const osc = (type: OscillatorType, detune = 0, multiple = 1) => {
      const o = ctx.createOscillator();
      o.type = type;
      o.frequency.value = event.frequency * multiple;
      o.detune.value = detune;
      o.connect(filter);
      oscillators.push(o);
    };

    switch (event.voice) {
      case 'pad':
        osc('triangle', -6);
        osc('sine', 7);
        filter.frequency.value = 1400;
        this.envelope(gain, start, Math.min(1.2, event.duration / 3), v * 0.5, end, 0.9);
        break;
      case 'bass':
        osc(this.track?.name === 'gameplay' ? 'sawtooth' : 'sine');
        filter.frequency.value = 420;
        this.envelope(gain, start, 0.01, v * 0.7, end, Math.min(0.25, event.duration * 0.6));
        break;
      case 'arp':
        osc('square');
        filter.frequency.value = 1900;
        this.envelope(gain, start, 0.005, v * 0.45, end, event.duration * 0.8);
        break;
      case 'pluck':
        osc('triangle');
        osc('sine', 0, 2);
        filter.frequency.value = 2600;
        this.envelope(gain, start, 0.008, v * 0.6, end, event.duration * 0.9);
        break;
    }
    for (const o of oscillators) {
      o.start(start);
      o.stop(end + 0.05);
    }
  }

  // ── Sound effects ──────────────────────────────────────────────────────────

  /** Short tone helper for effects. */
  private tone(
    frequency: number,
    start: number,
    duration: number,
    options: { type?: OscillatorType; peak?: number; slideTo?: number } = {},
  ): void {
    const ctx = this.ctx;
    if (!ctx || !this.sfxBus) return;
    const osc = ctx.createOscillator();
    osc.type = options.type ?? 'sine';
    osc.frequency.setValueAtTime(frequency, start);
    if (options.slideTo)
      osc.frequency.exponentialRampToValueAtTime(options.slideTo, start + duration);
    const gain = ctx.createGain();
    osc.connect(gain).connect(this.sfxBus);
    this.envelope(gain, start, 0.005, options.peak ?? 0.3, start + duration, duration * 0.85);
    osc.start(start);
    osc.stop(start + duration + 0.05);
  }

  private noiseBurst(
    start: number,
    duration: number,
    from: number,
    to: number,
    peak: number,
  ): void {
    const ctx = this.ctx;
    if (!ctx || !this.sfxBus || !this.noiseBuffer) return;
    const source = ctx.createBufferSource();
    source.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(from, start);
    filter.frequency.exponentialRampToValueAtTime(to, start + duration);
    const gain = ctx.createGain();
    source.connect(filter).connect(gain).connect(this.sfxBus);
    this.envelope(gain, start, 0.004, peak, start + duration, duration * 0.9);
    source.start(start);
    source.stop(start + duration + 0.05);
  }

  /** Plays a one-shot effect. `index` is used by "star" (rising pitch per star). */
  play(effect: Sfx): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const t = ctx.currentTime + 0.005;
    switch (effect) {
      case 'click':
        this.tone(1250, t, 0.045, { peak: 0.12 });
        break;
      case 'coin':
        this.tone(987.8, t, 0.09, { type: 'triangle', peak: 0.25 });
        this.tone(1318.5, t + 0.06, 0.22, { type: 'triangle', peak: 0.25 });
        break;
      case 'prompt':
        [784, 988, 1175].forEach((f, i) => this.tone(f, t + i * 0.05, 0.3, { peak: 0.12 }));
        break;
      case 'checkpoint':
        [523, 659, 784].forEach((f, i) =>
          this.tone(f, t + i * 0.08, 0.25, { type: 'triangle', peak: 0.2 }),
        );
        break;
      case 'crash':
        this.noiseBurst(t, 0.7, 2400, 160, 0.6);
        this.tone(110, t, 0.45, { slideTo: 38, peak: 0.55 });
        break;
      case 'complete':
        [523.3, 659.3, 784, 1046.5].forEach((f, i) =>
          this.tone(f, t + i * 0.09, 0.35 + i * 0.05, { type: 'triangle', peak: 0.24 }),
        );
        break;
      case 'countdown':
        this.tone(660, t, 0.14, { peak: 0.22 });
        break;
      case 'go':
        this.tone(990, t, 0.3, { peak: 0.24 });
        this.tone(1485, t, 0.3, { type: 'triangle', peak: 0.1 });
        break;
      case 'shot':
        this.tone(1650, t, 0.06, { type: 'square', peak: 0.05, slideTo: 900 });
        break;
      case 'enemyShot':
        this.tone(520, t, 0.14, { type: 'triangle', peak: 0.12, slideTo: 300 });
        break;
      case 'overheat':
        this.noiseBurst(t, 0.45, 5000, 600, 0.22);
        this.tone(330, t, 0.35, { type: 'sawtooth', peak: 0.08, slideTo: 160 });
        break;
      case 'bulletHit':
        this.tone(900, t, 0.05, { type: 'triangle', peak: 0.08, slideTo: 500 });
        break;
      case 'rockBreak':
        this.noiseBurst(t, 0.35, 1800, 200, 0.35);
        this.tone(150, t, 0.25, { slideTo: 60, peak: 0.25 });
        break;
      case 'enemyExplode':
        this.noiseBurst(t, 0.5, 3000, 300, 0.4);
        this.tone(220, t, 0.3, { type: 'square', slideTo: 55, peak: 0.12 });
        break;
      case 'playerHit':
        this.tone(200, t, 0.3, { type: 'sawtooth', slideTo: 80, peak: 0.22 });
        this.noiseBurst(t, 0.25, 2500, 400, 0.3);
        break;
      case 'shieldBreak':
        [1200, 900, 600].forEach((f, i) =>
          this.tone(f, t + i * 0.04, 0.18, { type: 'triangle', peak: 0.16 }),
        );
        break;
      case 'shieldRecharge':
        [600, 900, 1200].forEach((f, i) => this.tone(f, t + i * 0.06, 0.2, { peak: 0.1 }));
        break;
      case 'powerUp':
        [660, 880, 1100, 1320].forEach((f, i) =>
          this.tone(f, t + i * 0.05, 0.2, { type: 'triangle', peak: 0.18 }),
        );
        break;
      case 'geyserWarning':
        this.tone(110, t, 0.6, { type: 'sawtooth', peak: 0.06, slideTo: 220 });
        this.noiseBurst(t, 0.6, 400, 900, 0.12);
        break;
      case 'flareWarning':
        [880, 660].forEach((f, i) =>
          this.tone(f, t + i * 0.18, 0.16, { type: 'square', peak: 0.08 }),
        );
        break;
      case 'bossWarning':
        [0, 0.45].forEach((d) =>
          this.tone(220, t + d, 0.35, { type: 'sawtooth', peak: 0.14, slideTo: 330 }),
        );
        break;
      case 'bossCharge':
        this.tone(300, t, 0.5, { type: 'sine', peak: 0.1, slideTo: 900 });
        break;
      case 'lockOn':
        [1400, 1400].forEach((f, i) =>
          this.tone(f, t + i * 0.12, 0.07, { type: 'square', peak: 0.06 }),
        );
        break;
      case 'gateUnlock':
        [523.3, 784, 1046.5, 1568].forEach((f, i) =>
          this.tone(f, t + i * 0.08, 0.6, { type: 'triangle', peak: 0.18 }),
        );
        break;
      case 'unlock':
        [392, 523.3, 659.3, 784, 1046.5].forEach((f, i) =>
          this.tone(f, t + i * 0.11, 0.9 - i * 0.08, { type: 'sawtooth', peak: 0.09 }),
        );
        [523.3, 659.3, 784].forEach((f) =>
          this.tone(f, t + 0.55, 1.1, { type: 'triangle', peak: 0.12 }),
        );
        break;
    }
  }

  /** One bell per star on the results screen; each star is higher than the last. */
  playStar(index: number): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const t = ctx.currentTime + 0.005;
    const f = 784 * 1.26 ** index;
    this.tone(f, t, 0.6, { type: 'triangle', peak: 0.26 });
    this.tone(f * 2, t, 0.4, { peak: 0.08 });
  }

  /** Engine rumble that loops while the player holds thrust. */
  setThrust(on: boolean): void {
    const ctx = this.ctx;
    if (!ctx || !this.sfxBus || !this.noiseBuffer) return;
    if (on && !this.thrust) {
      const source = ctx.createBufferSource();
      source.buffer = this.noiseBuffer;
      source.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 520;
      filter.Q.value = 0.7;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, ctx.currentTime);
      gain.gain.linearRampToValueAtTime(0.22, ctx.currentTime + 0.08);
      source.connect(filter).connect(gain).connect(this.sfxBus);
      source.start();
      this.thrust = { source, gain };
    } else if (!on && this.thrust) {
      const { source, gain } = this.thrust;
      this.thrust = undefined;
      gain.gain.cancelScheduledValues(ctx.currentTime);
      gain.gain.setValueAtTime(gain.gain.value, ctx.currentTime);
      gain.gain.linearRampToValueAtTime(0.0001, ctx.currentTime + 0.15);
      source.stop(ctx.currentTime + 0.2);
    }
  }
}

/** The one shared instance. */
export const audio = new AudioManager();
