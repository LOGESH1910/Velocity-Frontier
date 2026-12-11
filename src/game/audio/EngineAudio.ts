import { AudioSettings, VehicleRuntimeState } from '../core/types';

export class EngineAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private engineGain: GainNode | null = null;
  private engineOscA: OscillatorNode | null = null;
  private engineOscB: OscillatorNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;

  private screechGain: GainNode | null = null;
  private screechSource: AudioBufferSourceNode | null = null;
  private screechFilter: BiquadFilterNode | null = null;

  private settings: AudioSettings;
  private lastGear = 'N';
  private active = false;

  constructor(settings: AudioSettings) {
    this.settings = { ...settings };
  }

  start(): void {
    if (this.active || typeof window === 'undefined') return;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    try {
      this.ctx = new AudioCtx();
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.settings.muted ? 0 : this.settings.masterVolume;
      this.masterGain.connect(this.ctx.destination);

      // Dual-oscillator hypercar engine synth
      this.engineFilter = this.ctx.createBiquadFilter();
      this.engineFilter.type = 'lowpass';
      this.engineFilter.frequency.value = 320;
      this.engineFilter.Q.value = 2.4;

      this.engineGain = this.ctx.createGain();
      this.engineGain.gain.value = 0.08 * this.settings.engineVolume;

      this.engineOscA = this.ctx.createOscillator();
      this.engineOscA.type = 'sawtooth';
      this.engineOscA.frequency.value = 54;

      this.engineOscB = this.ctx.createOscillator();
      this.engineOscB.type = 'triangle';
      this.engineOscB.frequency.value = 108;

      this.engineOscA.connect(this.engineFilter);
      this.engineOscB.connect(this.engineFilter);
      this.engineFilter.connect(this.engineGain);
      this.engineGain.connect(this.masterGain);

      this.engineOscA.start();
      this.engineOscB.start();

      // Bandpass-filtered procedural tire drift noise
      const noiseLen = this.ctx.sampleRate * 1.5;
      const noiseBuffer = this.ctx.createBuffer(1, noiseLen, this.ctx.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      for (let i = 0; i < noiseLen; i++) {
        data[i] = Math.random() * 2 - 1;
      }

      this.screechFilter = this.ctx.createBiquadFilter();
      this.screechFilter.type = 'bandpass';
      this.screechFilter.frequency.value = 1450;
      this.screechFilter.Q.value = 6.0;

      this.screechGain = this.ctx.createGain();
      this.screechGain.gain.value = 0.0;

      this.screechSource = this.ctx.createBufferSource();
      this.screechSource.buffer = noiseBuffer;
      this.screechSource.loop = true;

      this.screechSource.connect(this.screechFilter);
      this.screechFilter.connect(this.screechGain);
      this.screechGain.connect(this.masterGain);
      this.screechSource.start();

      this.active = true;
    } catch {
      // Ignore AudioContext restriction errors gracefully
    }
  }

  updateSettings(next: AudioSettings): void {
    this.settings = { ...next };
    if (this.ctx && this.masterGain) {
      this.masterGain.gain.setTargetAtTime(
        this.settings.muted ? 0 : this.settings.masterVolume,
        this.ctx.currentTime,
        0.04,
      );
    }
  }

  update(state: VehicleRuntimeState, paused: boolean): void {
    if (!this.active || !this.ctx) return;
    if (this.ctx.state === 'suspended' && !paused) {
      void this.ctx.resume();
    }

    const now = this.ctx.currentTime;
    if (paused || this.settings.muted) {
      this.engineGain?.gain.setTargetAtTime(0, now, 0.05);
      this.screechGain?.gain.setTargetAtTime(0, now, 0.04);
      return;
    }

    const rpmNorm = Math.min(1, Math.max(0, (state.rpm - 1000) / 7800));
    const freqA = 46 + rpmNorm * 145;
    const freqB = freqA * 1.98;

    this.engineOscA?.frequency.setTargetAtTime(freqA, now, 0.035);
    this.engineOscB?.frequency.setTargetAtTime(freqB, now, 0.035);
    this.engineFilter?.frequency.setTargetAtTime(280 + rpmNorm * 1250 + state.throttle * 420, now, 0.04);

    const loadVol = (0.065 + state.throttle * 0.07 + rpmNorm * 0.04) * this.settings.engineVolume;
    this.engineGain?.gain.setTargetAtTime(loadVol, now, 0.04);

    // Gear-shift transient
    if (state.gear !== this.lastGear && this.lastGear !== 'N' && state.gear !== 'N' && state.gear !== 'R') {
      this.playGearShift();
    }
    this.lastGear = state.gear;

    // Tire drift & hard braking screech
    const screechAmount = state.isDrifting
      ? Math.max(0.25, state.driftSlipRatio)
      : state.brake > 0.3 && state.speedKmh > 65
        ? 0.22
        : 0;
    const targetScreech = screechAmount * 0.065 * this.settings.sfxVolume;
    this.screechGain?.gain.setTargetAtTime(targetScreech, now, 0.04);
    this.screechFilter?.frequency.setTargetAtTime(1250 + screechAmount * 650, now, 0.05);

    if (state.collisionImpulse > 0.08) {
      this.playCollision(state.collisionImpulse);
    }
  }

  playGearShift(): void {
    if (!this.ctx || !this.masterGain || this.settings.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(55, now + 0.075);
    g.gain.setValueAtTime(0.08 * this.settings.engineVolume, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.085);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  playCollision(intensity: number): void {
    if (!this.ctx || !this.masterGain || this.settings.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(125, now);
    osc.frequency.exponentialRampToValueAtTime(34, now + 0.2);
    g.gain.setValueAtTime(Math.min(0.24, intensity * 0.24) * this.settings.sfxVolume, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.23);
  }

  playCountdownBeep(isGo: boolean): void {
    if (!this.ctx || !this.masterGain || this.settings.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(isGo ? 880 : 440, now);
    g.gain.setValueAtTime(0.11 * this.settings.sfxVolume, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + (isGo ? 0.34 : 0.16));
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + (isGo ? 0.36 : 0.18));
  }

  playFinishFanfare(): void {
    if (!this.ctx || !this.masterGain || this.settings.muted) return;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      const now = this.ctx!.currentTime + idx * 0.09;
      const osc = this.ctx!.createOscillator();
      const g = this.ctx!.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      g.gain.setValueAtTime(0.09 * this.settings.sfxVolume, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);
      osc.connect(g);
      g.connect(this.masterGain!);
      osc.start(now);
      osc.stop(now + 0.3);
    });
  }

  dispose(): void {
    this.active = false;
    try {
      this.engineOscA?.stop();
      this.engineOscB?.stop();
      this.screechSource?.stop();
      void this.ctx?.close();
    } catch {
      // Ignore cleanup warnings
    }
    this.engineOscA = null;
    this.engineOscB = null;
    this.screechSource = null;
    this.ctx = null;
  }
}
