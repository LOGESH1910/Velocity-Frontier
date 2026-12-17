import * as THREE from 'three';
import { AudioSettings } from '../core/types';
import { AIDriver } from '../ai/AIDriver';

interface VoiceChannel {
  osc: OscillatorNode;
  filter: BiquadFilterNode;
  gain: GainNode;
}

/**
 * Distance-attenuated multi-opponent Web Audio synthesizer.
 * Dynamically maps the 2 nearest AI opponents onto lightweight oscillator voices
 * and scales volume smoothly with proximity, preventing clipping or CPU overhead.
 */
export class OpponentAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private voices: VoiceChannel[] = [];
  private settings: AudioSettings;
  private active = false;
  private lastCollisionSfxTime = 0;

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

      for (let i = 0; i < 2; i++) {
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 340;

        const gain = this.ctx.createGain();
        gain.gain.value = 0;

        const osc = this.ctx.createOscillator();
        osc.type = i === 0 ? 'sawtooth' : 'triangle';
        osc.frequency.value = 60;

        osc.connect(filter);
        filter.connect(gain);
        gain.connect(this.masterGain);
        osc.start();

        this.voices.push({ osc, filter, gain });
      }
      this.active = true;
    } catch {
      // Ignore WebAudio restriction gracefully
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

  update(playerPos: THREE.Vector3, drivers: AIDriver[], paused: boolean): void {
    if (!this.active || !this.ctx) return;
    const now = this.ctx.currentTime;

    if (paused || this.settings.muted || drivers.length === 0) {
      for (const v of this.voices) {
        v.gain.gain.setTargetAtTime(0, now, 0.05);
      }
      return;
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }

    // Find 2 nearest AI vehicles within 65m hearing radius
    let nearestA: AIDriver | null = null;
    let distSqA = 65 * 65;
    let nearestB: AIDriver | null = null;
    let distSqB = 65 * 65;

    for (let i = 0; i < drivers.length; i++) {
      const drv = drivers[i];
      const rt = drv.getRuntimeState();
      const dx = rt.position[0] - playerPos.x;
      const dy = rt.position[1] - playerPos.y;
      const dz = rt.position[2] - playerPos.z;
      const dSq = dx * dx + dy * dy + dz * dz;

      if (rt.collisionImpulse > 0.16 && dSq < 42 * 42 && now - this.lastCollisionSfxTime > 0.25) {
        this.lastCollisionSfxTime = now;
        this.playNearbyImpact(rt.collisionImpulse * Math.max(0.15, 1 - Math.sqrt(dSq) / 42));
      }

      if (dSq < distSqA) {
        distSqB = distSqA;
        nearestB = nearestA;
        distSqA = dSq;
        nearestA = drv;
      } else if (dSq < distSqB) {
        distSqB = dSq;
        nearestB = drv;
      }
    }

    const pairs: [AIDriver | null, number][] = [
      [nearestA, distSqA],
      [nearestB, distSqB],
    ];

    for (let i = 0; i < this.voices.length; i++) {
      const voice = this.voices[i];
      const [drv, dSq] = pairs[i];
      if (!drv) {
        voice.gain.gain.setTargetAtTime(0, now, 0.06);
        continue;
      }
      const dist = Math.sqrt(dSq);
      const atten = Math.max(0, 1 - dist / 65);
      const rt = drv.getRuntimeState();
      const rpmNorm = Math.min(1, Math.max(0, (rt.rpm - 1000) / 7800));
      const freq = 52 + rpmNorm * 135 + i * 7;

      voice.osc.frequency.setTargetAtTime(freq, now, 0.04);
      voice.filter.frequency.setTargetAtTime(260 + rpmNorm * 950 * atten, now, 0.05);
      const targetGain = atten * atten * 0.048 * this.settings.engineVolume;
      voice.gain.gain.setTargetAtTime(targetGain, now, 0.05);
    }
  }

  private playNearbyImpact(strength: number): void {
    if (!this.ctx || !this.masterGain || this.settings.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(105, now);
    osc.frequency.exponentialRampToValueAtTime(32, now + 0.16);
    g.gain.setValueAtTime(Math.min(0.16, strength * 0.16) * this.settings.sfxVolume, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.19);
  }

  dispose(): void {
    this.active = false;
    try {
      for (const v of this.voices) {
        v.osc.stop();
      }
      void this.ctx?.close();
    } catch {
      // Ignore WebAudio teardown issues
    }
    this.voices = [];
    this.ctx = null;
  }
}
