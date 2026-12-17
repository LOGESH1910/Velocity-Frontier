import { AudioSettings, VehicleRuntimeState, VehicleSpec } from '../core/types';

type SoundProfileId = NonNullable<VehicleSpec['soundProfile']>;

interface SynthProfile {
  oscAType: OscillatorType;
  oscBType: OscillatorType;
  baseFreq: number;
  maxFreqSpan: number;
  harmonicRatio: number;
  filterBase: number;
  filterSpan: number;
  filterQ: number;
  turboWhine: boolean;
  isElectric: boolean;
}

const SOUND_PROFILES: Record<SoundProfileId, SynthProfile> = {
  v12_hyper: {
    oscAType: 'sawtooth',
    oscBType: 'triangle',
    baseFreq: 56,
    maxFreqSpan: 165,
    harmonicRatio: 2.0,
    filterBase: 320,
    filterSpan: 1400,
    filterQ: 2.6,
    turboWhine: false,
    isElectric: false,
  },
  v8_muscle: {
    oscAType: 'sawtooth',
    oscBType: 'square',
    baseFreq: 34,
    maxFreqSpan: 102,
    harmonicRatio: 1.5,
    filterBase: 210,
    filterSpan: 860,
    filterQ: 2.1,
    turboWhine: false,
    isElectric: false,
  },
  flat6_track: {
    oscAType: 'sawtooth',
    oscBType: 'triangle',
    baseFreq: 50,
    maxFreqSpan: 148,
    harmonicRatio: 1.98,
    filterBase: 340,
    filterSpan: 1320,
    filterQ: 3.2,
    turboWhine: false,
    isElectric: false,
  },
  turbo_rally: {
    oscAType: 'sawtooth',
    oscBType: 'triangle',
    baseFreq: 44,
    maxFreqSpan: 125,
    harmonicRatio: 1.99,
    filterBase: 280,
    filterSpan: 1120,
    filterQ: 2.8,
    turboWhine: true,
    isElectric: false,
  },
  ev_tri: {
    oscAType: 'sine',
    oscBType: 'triangle',
    baseFreq: 110,
    maxFreqSpan: 520,
    harmonicRatio: 2.5,
    filterBase: 600,
    filterSpan: 2400,
    filterQ: 4.0,
    turboWhine: false,
    isElectric: true,
  },
  i4_compact: {
    oscAType: 'sawtooth',
    oscBType: 'triangle',
    baseFreq: 46,
    maxFreqSpan: 122,
    harmonicRatio: 2.01,
    filterBase: 270,
    filterSpan: 1050,
    filterQ: 2.2,
    turboWhine: true,
    isElectric: false,
  },
};

export class EngineAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private engineGain: GainNode | null = null;
  private engineOscA: OscillatorNode | null = null;
  private engineOscB: OscillatorNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;

  private turboOsc: OscillatorNode | null = null;
  private turboGain: GainNode | null = null;

  private screechGain: GainNode | null = null;
  private screechSource: AudioBufferSourceNode | null = null;
  private screechFilter: BiquadFilterNode | null = null;

  private settings: AudioSettings;
  private synth: SynthProfile;
  private lastGear = 'N';
  private lastThrottle = 0;
  private active = false;

  constructor(settings: AudioSettings, soundProfile: VehicleSpec['soundProfile'] = 'v12_hyper') {
    this.settings = { ...settings };
    this.synth = SOUND_PROFILES[soundProfile] ?? SOUND_PROFILES.v12_hyper;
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

      this.engineFilter = this.ctx.createBiquadFilter();
      this.engineFilter.type = 'lowpass';
      this.engineFilter.frequency.value = this.synth.filterBase;
      this.engineFilter.Q.value = this.synth.filterQ;

      this.engineGain = this.ctx.createGain();
      this.engineGain.gain.value = (this.synth.isElectric ? 0.02 : 0.08) * this.settings.engineVolume;

      this.engineOscA = this.ctx.createOscillator();
      this.engineOscA.type = this.synth.oscAType;
      this.engineOscA.frequency.value = this.synth.baseFreq;

      this.engineOscB = this.ctx.createOscillator();
      this.engineOscB.type = this.synth.oscBType;
      this.engineOscB.frequency.value = this.synth.baseFreq * this.synth.harmonicRatio;

      this.engineOscA.connect(this.engineFilter);
      this.engineOscB.connect(this.engineFilter);
      this.engineFilter.connect(this.engineGain);
      this.engineGain.connect(this.masterGain);

      this.engineOscA.start();
      this.engineOscB.start();

      // Optional turbo spool / EV inverter harmonic layer
      if (this.synth.turboWhine || this.synth.isElectric) {
        this.turboOsc = this.ctx.createOscillator();
        this.turboOsc.type = 'sine';
        this.turboOsc.frequency.value = 950;
        this.turboGain = this.ctx.createGain();
        this.turboGain.gain.value = 0;
        this.turboOsc.connect(this.turboGain);
        this.turboGain.connect(this.masterGain);
        this.turboOsc.start();
      }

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
      this.turboGain?.gain.setTargetAtTime(0, now, 0.05);
      this.screechGain?.gain.setTargetAtTime(0, now, 0.04);
      return;
    }

    const rpmNorm = Math.min(1, Math.max(0, (state.rpm - 1000) / 7800));
    const speedNorm = Math.min(1, state.speedKmh / 320);

    const freqA = this.synth.isElectric
      ? this.synth.baseFreq + speedNorm * this.synth.maxFreqSpan
      : this.synth.baseFreq + rpmNorm * this.synth.maxFreqSpan;
    const freqB = freqA * this.synth.harmonicRatio;

    this.engineOscA?.frequency.setTargetAtTime(freqA, now, 0.035);
    this.engineOscB?.frequency.setTargetAtTime(freqB, now, 0.035);
    this.engineFilter?.frequency.setTargetAtTime(
      this.synth.filterBase + rpmNorm * this.synth.filterSpan + state.throttle * 420,
      now,
      0.04,
    );

    const baseGain = this.synth.isElectric ? 0.015 + speedNorm * 0.04 : 0.065;
    const loadVol = (baseGain + state.throttle * 0.065 + rpmNorm * 0.04) * this.settings.engineVolume;
    this.engineGain?.gain.setTargetAtTime(loadVol, now, 0.04);

    if (this.turboOsc && this.turboGain) {
      const turboFreq = this.synth.isElectric
        ? 440 + speedNorm * 1600
        : 1200 + rpmNorm * 2200 * state.throttle;
      const turboVol = this.synth.isElectric
        ? (0.01 + speedNorm * 0.032) * this.settings.engineVolume
        : state.throttle * rpmNorm * 0.018 * this.settings.engineVolume;
      this.turboOsc.frequency.setTargetAtTime(turboFreq, now, 0.05);
      this.turboGain.gain.setTargetAtTime(turboVol, now, 0.06);
    }

    // Turbo blow-off flutter on rapid throttle lift
    if (this.synth.turboWhine && this.lastThrottle > 0.65 && state.throttle < 0.15 && state.rpm > 4500) {
      this.playGearShift();
    }
    this.lastThrottle = state.throttle;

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
      this.turboOsc?.stop();
      this.screechSource?.stop();
      void this.ctx?.close();
    } catch {
      // Ignore cleanup warnings
    }
    this.engineOscA = null;
    this.engineOscB = null;
    this.turboOsc = null;
    this.screechSource = null;
    this.ctx = null;
  }
}
