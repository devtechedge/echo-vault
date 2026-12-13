import { EnemyType, GadgetId, WeaponId } from './types';

export class GameAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private ambientGain: GainNode | null = null;
  private ambientStarted = false;
  private muted = false;
  private volume = 0.72;
  private hapticsEnabled = true;

  public unlock() {
    if (typeof window === 'undefined') return;
    const ua = (navigator as unknown as { userActivation?: { hasBeenActive: boolean } }).userActivation;
    if (!this.ctx && ua && !ua.hasBeenActive) return;
    if (!this.ctx) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : this.volume;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx
        .resume()
        .then(() => {
          if (this.ctx?.state === 'running' && !this.ambientStarted) {
            this.startAmbientDrone();
          }
        })
        .catch(() => undefined);
      return;
    }
    if (this.ctx.state === 'running' && !this.ambientStarted && this.masterGain) {
      this.startAmbientDrone();
    }
  }

  public configure(opts: { muted?: boolean; volume?: number; hapticsEnabled?: boolean }) {
    if (typeof opts.muted === 'boolean') this.muted = opts.muted;
    if (typeof opts.volume === 'number') this.volume = opts.volume;
    if (typeof opts.hapticsEnabled === 'boolean') this.hapticsEnabled = opts.hapticsEnabled;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : this.volume, this.ctx.currentTime, 0.04);
    }
  }

  public vibrate(pattern: number | number[]) {
    if (!this.hapticsEnabled || typeof navigator === 'undefined') return;
    if (typeof navigator.vibrate === 'function') {
      try {
        navigator.vibrate(pattern);
      } catch {
        // ignore unsupported
      }
    }
  }

  private canPlay(): boolean {
    return !!this.ctx && !!this.masterGain && !this.muted && this.ctx.state === 'running';
  }

  private connectPanned(node: AudioNode, pan = 0) {
    if (!this.ctx || !this.masterGain) return;
    if (Math.abs(pan) > 0.03 && typeof this.ctx.createStereoPanner === 'function') {
      const p = this.ctx.createStereoPanner();
      p.pan.value = Math.max(-1, Math.min(1, pan));
      node.connect(p);
      p.connect(this.masterGain);
    } else {
      node.connect(this.masterGain);
    }
  }

  private startAmbientDrone() {
    if (!this.ctx || !this.masterGain || this.ctx.state !== 'running') return;
    this.ambientStarted = true;
    this.ambientGain = this.ctx.createGain();
    this.ambientGain.gain.value = 0.075;
    this.ambientGain.connect(this.masterGain);

    const osc1 = this.ctx.createOscillator();
    osc1.type = 'sawtooth';
    osc1.frequency.value = 44;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 115;

    const osc2 = this.ctx.createOscillator();
    osc2.type = 'sine';
    osc2.frequency.value = 66.2;

    osc1.connect(filter);
    filter.connect(this.ambientGain);
    osc2.connect(this.ambientGain);
    osc1.start();
    osc2.start();
  }

  public setAmbientPaused(paused: boolean) {
    if (!this.ambientGain || !this.ctx) return;
    this.ambientGain.gain.setTargetAtTime(paused ? 0 : 0.075, this.ctx.currentTime, 0.08);
  }

  private noiseBuffer: AudioBuffer | null = null;
  private getNoiseBuffer(): AudioBuffer | null {
    if (!this.ctx) return null;
    if (this.noiseBuffer) return this.noiseBuffer;
    const len = Math.floor(this.ctx.sampleRate * 0.3);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    this.noiseBuffer = buf;
    return buf;
  }

  public playShoot(weapon: WeaponId, suppressed = false) {
    if (!this.canPlay() || !this.ctx || !this.masterGain) return;
    const t = this.ctx.currentTime;
    const jitter = 0.92 + Math.random() * 0.16;

    const gainScale = suppressed ? 0.45 : 1.0;
    const freqMap: Record<WeaponId, { noise: number; osc: number; dur: number; type: OscillatorType; vib: number }> = {
      kestrel: { noise: 1400, osc: 320, dur: 0.095, type: 'sawtooth', vib: 12 },
      arc9: { noise: 1900, osc: 480, dur: 0.11, type: 'triangle', vib: 16 },
      morrow12: { noise: 620, osc: 165, dur: 0.22, type: 'sawtooth', vib: 34 },
      vesper: { noise: 2200, osc: 620, dur: 0.17, type: 'square', vib: 24 },
      hush: { noise: 2400, osc: 420, dur: 0.068, type: 'triangle', vib: 8 },
      bastion: { noise: 980, osc: 260, dur: 0.28, type: 'sawtooth', vib: 40 },
    };
    const cfg = freqMap[weapon];

    const nb = this.getNoiseBuffer();
    if (nb) {
      const src = this.ctx.createBufferSource();
      src.buffer = nb;
      const filter = this.ctx.createBiquadFilter();
      filter.type = suppressed ? 'lowpass' : 'bandpass';
      filter.frequency.setValueAtTime((suppressed ? cfg.noise * 0.45 : cfg.noise) * jitter, t);
      filter.Q.value = weapon === 'morrow12' ? 0.7 : 1.2;

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.32 * gainScale, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + cfg.dur);

      src.connect(filter);
      filter.connect(g);
      g.connect(this.masterGain);
      src.start(t);
      src.stop(t + cfg.dur + 0.03);
    }

    const osc = this.ctx.createOscillator();
    osc.type = cfg.type;
    osc.frequency.setValueAtTime(cfg.osc * jitter, t);
    osc.frequency.exponentialRampToValueAtTime(weapon === 'bastion' ? 920 : 58, t + cfg.dur);

    const og = this.ctx.createGain();
    og.gain.setValueAtTime((weapon === 'bastion' ? 0.24 : 0.19) * gainScale, t);
    og.gain.exponentialRampToValueAtTime(0.001, t + cfg.dur);

    osc.connect(og);
    og.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + cfg.dur + 0.02);

    this.vibrate(suppressed ? Math.max(6, Math.round(cfg.vib * 0.5)) : cfg.vib);
  }

  public playHit(kind: 'hit' | 'crit' | 'shield' | 'kill' | 'emp') {
    if (!this.canPlay() || !this.ctx || !this.masterGain) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();

    if (kind === 'shield') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(820, t);
      osc.frequency.exponentialRampToValueAtTime(280, t + 0.14);
      g.gain.setValueAtTime(0.18, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
    } else if (kind === 'emp') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(980, t);
      osc.frequency.exponentialRampToValueAtTime(160, t + 0.24);
      g.gain.setValueAtTime(0.22, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
    } else if (kind === 'crit') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(1180, t);
      osc.frequency.exponentialRampToValueAtTime(1680, t + 0.06);
      g.gain.setValueAtTime(0.22, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
    } else if (kind === 'kill') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(420, t);
      osc.frequency.exponentialRampToValueAtTime(75, t + 0.28);
      g.gain.setValueAtTime(0.28, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
      this.vibrate([25, 20, 40]);
    } else {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(640, t);
      osc.frequency.exponentialRampToValueAtTime(320, t + 0.05);
      g.gain.setValueAtTime(0.14, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
    }

    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.32);
  }

  public playReload() {
    if (!this.canPlay() || !this.ctx || !this.masterGain) return;
    const t = this.ctx.currentTime;
    for (const [offset, freq] of [
      [0, 380],
      [0.18, 260],
      [0.85, 580],
    ]) {
      const osc = this.ctx.createOscillator();
      osc.type = 'square';
      osc.frequency.setValueAtTime(freq, t + offset);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.08, t + offset);
      g.gain.exponentialRampToValueAtTime(0.001, t + offset + 0.06);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(t + offset);
      osc.stop(t + offset + 0.07);
    }
  }

  public playScanner() {
    if (!this.canPlay() || !this.ctx || !this.masterGain) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(240, t);
    osc.frequency.exponentialRampToValueAtTime(1120, t + 0.55);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.24, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.72);