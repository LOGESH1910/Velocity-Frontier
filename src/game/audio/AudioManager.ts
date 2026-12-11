import { AudioSettings } from '../core/types';

export class AudioManager {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private ambienceGain: GainNode | null = null;
  private ambienceOscA: OscillatorNode | null = null;
  private ambienceOscB: OscillatorNode | null = null;
  private settings: AudioSettings = {
    masterVolume: 0.8,
    sfxVolume: 0.85,
    engineVolume: 0.9,
    ambienceVolume: 0.7,
    muted: false,
  };
  private unlocked = false;

  unlock = (): void => {
    if (this.unlocked) return;
    if (typeof window === 'undefined') return;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    try {
      if (!this.ctx) {
        this.ctx = new AudioCtx();
        this.masterGain = this.ctx.createGain();
        this.masterGain.connect(this.ctx.destination);
        this.applyVolumeSettings();
      }
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      this.unlocked = true;
      this.startAmbientPad();
    } catch {
      // Ignore autoplay errors gracefully
    }
  };

  updateSettings(next: AudioSettings): void {
    this.settings = { ...next };
    this.applyVolumeSettings();
  }

  private applyVolumeSettings(): void {
    if (!this.ctx || !this.masterGain) return;
    const targetMaster = this.settings.muted ? 0 : this.settings.masterVolume;
    this.masterGain.gain.setTargetAtTime(targetMaster, this.ctx.currentTime, 0.04);

    if (this.ambienceGain) {
      this.ambienceGain.gain.setTargetAtTime(
        this.settings.muted ? 0 : this.settings.ambienceVolume * 0.06,
        this.ctx.currentTime,
        0.08,
      );
    }
  }

  private startAmbientPad(): void {
    if (!this.ctx || !this.masterGain || this.ambienceOscA) return;
    try {
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 340;

      this.ambienceGain = this.ctx.createGain();
      this.ambienceGain.gain.value = this.settings.muted ? 0 : this.settings.ambienceVolume * 0.06;

      this.ambienceOscA = this.ctx.createOscillator();
      this.ambienceOscA.type = 'sine';
      this.ambienceOscA.frequency.value = 55; // A1 warm drone

      this.ambienceOscB = this.ctx.createOscillator();
      this.ambienceOscB.type = 'triangle';
      this.ambienceOscB.frequency.value = 82.41; // E2 fifth harmonic

      this.ambienceOscA.connect(filter);
      this.ambienceOscB.connect(filter);
      filter.connect(this.ambienceGain);
      this.ambienceGain.connect(this.masterGain);

      this.ambienceOscA.start();
      this.ambienceOscB.start();
    } catch {
      // Ignore if context is blocked
    }
  }

  playMenuHover(): void {
    if (!this.ctx || !this.masterGain || this.settings.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(680, now + 0.045);

    const vol = 0.035 * this.settings.sfxVolume;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(vol, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.06);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.07);
  }

  playMenuConfirm(): void {
    if (!this.ctx || !this.masterGain || this.settings.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(310, now);
    osc.frequency.exponentialRampToValueAtTime(620, now + 0.09);

    const vol = 0.08 * this.settings.sfxVolume;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(vol, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  playScreenTransition(): void {
    if (!this.ctx || !this.masterGain || this.settings.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(110, now + 0.18);

    const vol = 0.05 * this.settings.sfxVolume;
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.2);
  }

  dispose(): void {
    try {
      this.ambienceOscA?.stop();
      this.ambienceOscB?.stop();
      this.ctx?.close();
    } catch {
      // Ignore cleanup issues
    }
    this.ambienceOscA = null;
    this.ambienceOscB = null;
    this.ctx = null;
    this.unlocked = false;
  }
}
