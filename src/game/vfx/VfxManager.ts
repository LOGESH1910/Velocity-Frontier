import * as THREE from 'three';
import { ParticleDensity, WeatherPresetId } from '../core/types';
import { getWeatherAtmosphereParams } from '../rendering/GraphicsQualityManager';
import { WeatherEffects } from './WeatherEffects';

function createShowcaseGlowSprite(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const grad = ctx.createRadialGradient(32, 32, 1, 32, 32, 30);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.5, 'rgba(255,255,255,0.5)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class VfxManager {
  public readonly root = new THREE.Group();
  private readonly maxParticles = 110;
  private activeCount = 110;
  private densityScale = 1.0;
  private positions: Float32Array;
  private velocities: Float32Array;
  private geometry: THREE.BufferGeometry;
  private material: THREE.PointsMaterial;
  private spriteTex: THREE.CanvasTexture | null;
  public readonly points: THREE.Points;

  private weatherVfx: WeatherEffects;
  private readonly _origin = new THREE.Vector3(0, 0, 0);

  constructor() {
    this.root.name = 'ShowcaseVfxRoot';
    this.positions = new Float32Array(this.maxParticles * 3);
    this.velocities = new Float32Array(this.maxParticles * 3);

    for (let i = 0; i < this.maxParticles; i++) {
      this.resetParticle(i, true);
    }

    this.geometry = new THREE.BufferGeometry();
    this.geometry.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    this.geometry.setDrawRange(0, this.activeCount);

    this.spriteTex = createShowcaseGlowSprite();
    this.material = new THREE.PointsMaterial({
      color: '#F5B942',
      map: this.spriteTex,
      size: 0.14,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    this.points = new THREE.Points(this.geometry, this.material);
    this.points.name = 'AmbientParticles';
    this.points.frustumCulled = false;
    this.root.add(this.points);

    this.weatherVfx = new WeatherEffects(this.root, this.spriteTex);
  }

  private resetParticle(index: number, initial = false): void {
    const i3 = index * 3;
    this.positions[i3] = (Math.random() - 0.5) * 18;
    this.positions[i3 + 1] = initial ? Math.random() * 4.5 + 0.1 : 0.1;
    this.positions[i3 + 2] = (Math.random() - 0.5) * 18;

    this.velocities[i3] = (Math.random() - 0.3) * 0.35;
    this.velocities[i3 + 1] = 0.15 + Math.random() * 0.28;
    this.velocities[i3 + 2] = (Math.random() - 0.5) * 0.35;
  }

  setDensity(density: ParticleDensity): void {
    this.densityScale = density === 'low' ? 0.35 : density === 'medium' ? 0.72 : 1.0;
    this.activeCount = Math.floor(this.maxParticles * this.densityScale);
    this.geometry.setDrawRange(0, this.activeCount);
  }

  setAtmosphere(mode: 'sunset' | 'night'): void {
    this.setWeather(mode === 'night' ? 'night' : 'clear_sunset');
  }

  setWeather(weatherId: WeatherPresetId): void {
    const p = getWeatherAtmosphereParams(weatherId);
    this.material.color.set(
      weatherId === 'night'
        ? '#00E5FF'
        : weatherId === 'cloudy' || weatherId === 'light_rain' || weatherId === 'heavy_rain'
          ? '#9FC2E0'
          : '#F5B942',
    );
    this.material.opacity = p.rainIntensity > 0.2 ? 0.24 : 0.46;
    this.weatherVfx.setWeather(p.rainIntensity, p.windStrength, this.densityScale);
  }

  update(dt: number): void {
    const posAttr = this.geometry.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < this.activeCount; i++) {
      const i3 = i * 3;
      this.positions[i3] += this.velocities[i3] * dt;
      this.positions[i3 + 1] += this.velocities[i3 + 1] * dt;
      this.positions[i3 + 2] += this.velocities[i3 + 2] * dt;

      if (this.positions[i3 + 1] > 4.8 || Math.abs(this.positions[i3]) > 10) {
        this.resetParticle(i, false);
      }
    }
    posAttr.needsUpdate = true;
    this.weatherVfx.update(dt, this._origin);
  }

  dispose(): void {
    this.geometry.dispose();
    this.material.dispose();
    this.weatherVfx.dispose();
    this.spriteTex?.dispose();
  }
}
