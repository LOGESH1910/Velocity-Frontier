import * as THREE from 'three';
import { WeatherPresetId } from '../core/types';

export class EnvironmentalEffects {
  private readonly maxMotes = 110;
  private activeCount = 90;
  private offsets: Float32Array;
  private velocities: Float32Array;
  private positions: Float32Array;
  private geo: THREE.BufferGeometry;
  private mat: THREE.PointsMaterial;
  private points: THREE.Points;

  constructor(worldRoot: THREE.Group, softParticleTex: THREE.Texture | null) {
    this.offsets = new Float32Array(this.maxMotes * 3);
    this.velocities = new Float32Array(this.maxMotes * 3);
    this.positions = new Float32Array(this.maxMotes * 3);

    for (let i = 0; i < this.maxMotes; i++) {
      this.offsets[i * 3] = (Math.random() - 0.5) * 48;
      this.offsets[i * 3 + 1] = 0.4 + Math.random() * 8.5;
      this.offsets[i * 3 + 2] = (Math.random() - 0.5) * 48;
      this.velocities[i * 3] = (Math.random() - 0.3) * 1.4;
      this.velocities[i * 3 + 1] = 0.12 + Math.random() * 0.25;
      this.velocities[i * 3 + 2] = (Math.random() - 0.5) * 1.4;
    }

    this.geo = new THREE.BufferGeometry();
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    this.geo.setDrawRange(0, this.activeCount);

    this.mat = new THREE.PointsMaterial({
      color: '#FFD496',
      map: softParticleTex,
      size: 0.36,
      transparent: true,
      opacity: 0.34,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    this.points = new THREE.Points(this.geo, this.mat);
    this.points.frustumCulled = false;
    worldRoot.add(this.points);
  }

  setWeather(weatherId: WeatherPresetId, densityScale: number): void {
    this.activeCount = Math.floor(this.maxMotes * densityScale);
    this.geo.setDrawRange(0, this.activeCount);
    switch (weatherId) {
      case 'golden_hour':
        this.mat.color.set('#FFC978');
        this.mat.opacity = 0.44;
        this.mat.size = 0.42;
        break;
      case 'night':
        this.mat.color.set('#38E8FF');
        this.mat.opacity = 0.36;
        this.mat.size = 0.32;
        break;
      case 'light_rain':
      case 'heavy_rain':
        this.mat.color.set('#9AC4E6');
        this.mat.opacity = 0.22;
        this.mat.size = 0.78;
        break;
      case 'cloudy':
        this.mat.color.set('#B4C6D8');
        this.mat.opacity = 0.2;
        this.mat.size = 0.65;
        break;
      case 'clear_sunset':
      default:
        this.mat.color.set('#F5B942');
        this.mat.opacity = 0.32;
        this.mat.size = 0.34;
        break;
    }
  }

  update(dt: number, anchorPos: THREE.Vector3): void {
    for (let i = 0; i < this.activeCount; i++) {
      const i3 = i * 3;
      this.offsets[i3] += this.velocities[i3] * dt;
      this.offsets[i3 + 1] += this.velocities[i3 + 1] * dt;
      this.offsets[i3 + 2] += this.velocities[i3 + 2] * dt;

      if (
        this.offsets[i3 + 1] > 9.5 ||
        Math.abs(this.offsets[i3]) > 25 ||
        Math.abs(this.offsets[i3 + 2]) > 25
      ) {
        this.offsets[i3] = (Math.random() - 0.5) * 46;
        this.offsets[i3 + 1] = 0.3;
        this.offsets[i3 + 2] = (Math.random() - 0.5) * 46;
      }

      this.positions[i3] = anchorPos.x + this.offsets[i3];
      this.positions[i3 + 1] = anchorPos.y + this.offsets[i3 + 1];
      this.positions[i3 + 2] = anchorPos.z + this.offsets[i3 + 2];
    }
    this.geo.getAttribute('position').needsUpdate = true;
  }

  dispose(): void {
    this.geo.dispose();
    this.mat.dispose();
  }
}
