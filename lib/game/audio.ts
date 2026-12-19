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
        // Gracefully ignore when unsupported or blocked
      }
    }
  }

  private canPlay(): boolean {
    return !!this.ctx && !!this.masterGain && !this.muted && this.ctx.state === 'running';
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
    const len = Math.floor(this.ctx.sampleRate * 0.25);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    this.noiseBuffer = buf;
    return buf;
  }

  public playShoot(weapon: 'kestrel' | 'arc9') {
    if (!this.canPlay() || !this.ctx || !this.masterGain) return;
    const t = this.ctx.currentTime;
    const jitter = 0.92 + Math.random() * 0.16;

    // Punchy transient noise burst
    const nb = this.getNoiseBuffer();
    if (nb) {
      const src = this.ctx.createBufferSource();
      src.buffer = nb;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime((weapon === 'kestrel' ? 1400 : 1900) * jitter, t);
      filter.Q.value = weapon === 'kestrel' ? 1.1 : 1.5;

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(weapon === 'kestrel' ? 0.34 : 0.38, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + (weapon === 'kestrel' ? 0.095 : 0.13));

      src.connect(filter);
      filter.connect(g);
      g.connect(this.masterGain);
      src.start(t);
      src.stop(t + 0.15);
    }

    // Sci-fi pulse body
    const osc = this.ctx.createOscillator();
    osc.type = weapon === 'kestrel' ? 'sawtooth' : 'triangle';
    const startFreq = (weapon === 'kestrel' ? 320 : 480) * jitter;
    osc.frequency.setValueAtTime(startFreq, t);
    osc.frequency.exponentialRampToValueAtTime(68, t + (weapon === 'kestrel' ? 0.09 : 0.11));

    const og = this.ctx.createGain();
    og.gain.setValueAtTime(weapon === 'kestrel' ? 0.2 : 0.24, t);
    og.gain.exponentialRampToValueAtTime(0.001, t + 0.12);

    osc.connect(og);
    og.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.13);

    this.vibrate(weapon === 'kestrel' ? 12 : 18);
  }

  public playHit(kind: 'hit' | 'crit' | 'shield' | 'kill') {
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
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.75);
  }

  public playDecoyPing() {
    if (!this.canPlay() || !this.ctx || !this.masterGain) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(920, t);
    osc.frequency.exponentialRampToValueAtTime(520, t + 0.24);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.2, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.3);
  }

  public playCorePickup() {
    if (!this.canPlay() || !this.ctx || !this.masterGain) return;
    const t = this.ctx.currentTime;
    const notes = [440, 554.37, 659.25, 880];
    notes.forEach((f, idx) => {
      const osc = this.ctx!.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, t + idx * 0.08);
      const g = this.ctx!.createGain();
      g.gain.setValueAtTime(0.18, t + idx * 0.08);
      g.gain.exponentialRampToValueAtTime(0.001, t + idx * 0.08 + 0.35);
      osc.connect(g);
      g.connect(this.masterGain!);
      osc.start(t + idx * 0.08);
      osc.stop(t + idx * 0.08 + 0.38);
    });
    this.vibrate([20, 30, 45]);
  }

  public playPlayerHurt() {
    if (!this.canPlay() || !this.ctx || !this.masterGain) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(140, t);
    osc.frequency.exponentialRampToValueAtTime(48, t + 0.18);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.26, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.22);
    this.vibrate(50);
  }

  public playEnemyShoot(type: 'sentinel' | 'lurker' | 'bulwark') {
    if (!this.canPlay() || !this.ctx || !this.masterGain) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    const base = type === 'bulwark' ? 190 : type === 'lurker' ? 540 : 360;
    osc.frequency.setValueAtTime(base, t);
    osc.frequency.exponentialRampToValueAtTime(80, t + 0.1);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.11, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.13);
  }

  public playFootstep(sprinting: boolean) {
    if (!this.canPlay() || !this.ctx || !this.masterGain) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime((sprinting ? 95 : 78) + Math.random() * 14, t);
    osc.frequency.exponentialRampToValueAtTime(34, t + 0.055);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(sprinting ? 0.075 : 0.045, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.065);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.07);
  }

  public playOutcome(won: boolean) {
    if (!this.canPlay() || !this.ctx || !this.masterGain) return;
    const t = this.ctx.currentTime;
    const notes = won ? [330, 440, 554.37, 659.25, 880] : [220, 196, 165, 130];
    notes.forEach((f, idx) => {
      const osc = this.ctx!.createOscillator();
      osc.type = won ? 'triangle' : 'sawtooth';
      osc.frequency.setValueAtTime(f, t + idx * 0.12);
      const g = this.ctx!.createGain();
      g.gain.setValueAtTime(0.18, t + idx * 0.12);
      g.gain.exponentialRampToValueAtTime(0.001, t + idx * 0.12 + 0.45);
      osc.connect(g);
      g.connect(this.masterGain!);
      osc.start(t + idx * 0.12);
      osc.stop(t + idx * 0.12 + 0.48);
    });
  }

  public dispose() {
    if (this.ctx) {
      this.ctx.close().catch(() => undefined);
      this.ctx = null;
      this.masterGain = null;
      this.ambientGain = null;
      this.ambientStarted = false;
    }
  }
}
