import * as THREE from 'three';
import { ParticleDensity, WeatherPresetId, WorldId } from '../core/types';
import { getWeatherAtmosphereParams, WeatherAtmosphereParams } from '../rendering/GraphicsQualityManager';
import { SURFACE_PROFILES } from '../physics/SurfacePhysicsManager';
import { AIDriver } from '../ai/AIDriver';

interface PooledSlot {
  active: boolean;
  life: number;
  maxLife: number;
  vx: number;
  vy: number;
  vz: number;
}

/**
 * Lightweight shared VFX pool for all 7 AI opponent vehicles:
 * - Pooled tire drift smoke & wet-road spray particles
 * - Pooled collision spark bursts on contact
 * - Per-car additive exhaust flame cones when accelerating hard at high RPM
 * Distance-culled beyond 130m from player to guarantee crisp 60fps across all 8 cars.
 */
export class MultiVehicleVfx {
  public readonly root = new THREE.Group();

  private softTex: THREE.CanvasTexture | null = null;
  private densityScale = 1.0;
  private weatherParams: WeatherAtmosphereParams = getWeatherAtmosphereParams('clear_sunset');

  private readonly maxSmoke = 96;
  private smokeSlots: PooledSlot[] = [];
  private smokePos: Float32Array;
  private smokeGeo: THREE.BufferGeometry;
  private smokeMat: THREE.PointsMaterial;
  private smokeCursor = 0;

  private readonly maxSpray = 96;
  private spraySlots: PooledSlot[] = [];
  private sprayPos: Float32Array;
  private sprayGeo: THREE.BufferGeometry;
  private sprayMat: THREE.PointsMaterial;
  private sprayCursor = 0;

  private readonly maxSparks = 64;
  private sparkSlots: PooledSlot[] = [];
  private sparkPos: Float32Array;
  private sparkGeo: THREE.BufferGeometry;
  private sparkMat: THREE.PointsMaterial;
  private sparkCursor = 0;

  private flameGeo: THREE.ConeGeometry;
  private flameMat: THREE.MeshBasicMaterial;
  private flamePairs: THREE.Group[] = [];

  private readonly _worldTip = new THREE.Vector3();
  private readonly _carBack = new THREE.Vector3();

  constructor(opponentCount: number) {
    this.root.name = 'MultiVehicleVfxPool';
    if (typeof document !== 'undefined') {
      const canvas = document.createElement('canvas');
      canvas.width = 64;
      canvas.height = 64;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
        g.addColorStop(0, 'rgba(255,255,255,1)');
        g.addColorStop(0.5, 'rgba(255,255,255,0.45)');
        g.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, 64, 64);
        this.softTex = new THREE.CanvasTexture(canvas);
        this.softTex.colorSpace = THREE.SRGBColorSpace;
      }
    }

    const initPool = (count: number, size: number, color: string, additive: boolean, opacity: number) => {
      const slots: PooledSlot[] = [];
      const pos = new Float32Array(count * 3);
      for (let i = 0; i < count; i++) {
        slots.push({ active: false, life: 0, maxLife: 0.4, vx: 0, vy: 0, vz: 0 });
        pos[i * 3 + 1] = -999;
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      const mat = new THREE.PointsMaterial({
        color,
        map: this.softTex,
        size,
        transparent: true,
        opacity,
        depthWrite: false,
        blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      });
      const pts = new THREE.Points(geo, mat);
      pts.frustumCulled = false;
      this.root.add(pts);
      return { slots, pos, geo, mat };
    };

    const sm = initPool(this.maxSmoke, 0.95, '#DDE5F0', false, 0.28);
    this.smokeSlots = sm.slots;
    this.smokePos = sm.pos;
    this.smokeGeo = sm.geo;
    this.smokeMat = sm.mat;

    const sp = initPool(this.maxSpray, 0.65, '#D2E7F8', false, 0.34);
    this.spraySlots = sp.slots;
    this.sprayPos = sp.pos;
    this.sprayGeo = sp.geo;
    this.sprayMat = sp.mat;

    const sk = initPool(this.maxSparks, 0.32, '#FFA138', true, 0.9);
    this.sparkSlots = sk.slots;
    this.sparkPos = sk.pos;
    this.sparkGeo = sk.geo;
    this.sparkMat = sk.mat;

    this.flameGeo = new THREE.ConeGeometry(0.055, 0.46, 8, 1, true);
    this.flameGeo.rotateX(Math.PI / 2);
    this.flameGeo.translate(0, 0, 0.23);
    this.flameMat = new THREE.MeshBasicMaterial({
      color: '#FF7A2F',
      transparent: true,
      opacity: 0.78,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

    for (let i = 0; i < opponentCount; i++) {
      const pair = new THREE.Group();
      for (const ex of [-0.21, 0.21]) {
        const cone = new THREE.Mesh(this.flameGeo, this.flameMat);
        cone.position.set(ex, 0.45, 2.27);
        pair.add(cone);
      }
      pair.visible = false;
      this.flamePairs.push(pair);
      this.root.add(pair);
    }
  }

  setDensity(density: ParticleDensity): void {
    this.densityScale = density === 'low' ? 0.35 : density === 'medium' ? 0.72 : 1.0;
  }

  setWeather(weatherId: WeatherPresetId, worldId: WorldId = 'azure_coast'): void {
    this.weatherParams = getWeatherAtmosphereParams(weatherId, worldId);
    this.sprayMat.color.set(this.weatherParams.waterSprayColor);
  }

  reset(): void {
    const clearPool = (slots: PooledSlot[], pos: Float32Array, geo: THREE.BufferGeometry) => {
      for (let i = 0; i < slots.length; i++) {
        slots[i].active = false;
        pos[i * 3 + 1] = -999;
      }
      geo.getAttribute('position').needsUpdate = true;
    };
    clearPool(this.smokeSlots, this.smokePos, this.smokeGeo);
    clearPool(this.spraySlots, this.sprayPos, this.sprayGeo);
    clearPool(this.sparkSlots, this.sparkPos, this.sparkGeo);
    for (const pair of this.flamePairs) pair.visible = false;
  }

  private emit(
    slots: PooledSlot[],
    pos: Float32Array,
    cursor: number,
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    maxLife: number,
  ): number {
    const idx = cursor % slots.length;
    const s = slots[idx];
    s.active = true;
    s.life = 0;
    s.maxLife = maxLife;
    s.vx = vx;
    s.vy = vy;
    s.vz = vz;
    pos[idx * 3] = x;
    pos[idx * 3 + 1] = y;
    pos[idx * 3 + 2] = z;
    return (idx + 1) % slots.length;
  }

  update(dt: number, playerPos: THREE.Vector3, drivers: AIDriver[]): void {
    const wetness = this.weatherParams.asphaltWetness;
    const cullSq = 135 * 135;

    for (let i = 0; i < drivers.length; i++) {
      const drv = drivers[i];
      const rt = drv.getRuntimeState();
      const pair = this.flamePairs[i];

      const dx = rt.position[0] - playerPos.x;
      const dy = rt.position[1] - playerPos.y;
      const dz = rt.position[2] - playerPos.z;
      const distSq = dx * dx + dy * dy + dz * dz;

      if (distSq > cullSq) {
        if (pair) pair.visible = false;
        continue;
      }

      const showFlame = rt.throttle > 0.72 && rt.rpm > 6200;
      if (pair) {
        pair.visible = showFlame;
        if (showFlame) {
          pair.position.copy(drv.rig.root.position);
          pair.quaternion.copy(drv.rig.root.quaternion);
          const s = 0.75 + Math.random() * 0.45;
          pair.scale.set(1, 1, s);
        }
      }

      if (rt.isDrifting && Math.random() < 0.45 * this.densityScale) {
        this._worldTip.set(Math.random() < 0.5 ? -0.88 : 0.88, 0.16, 1.36)
          .applyQuaternion(drv.rig.root.quaternion)
          .add(drv.rig.root.position);
        this.smokeCursor = this.emit(
          this.smokeSlots,
          this.smokePos,
          this.smokeCursor,
          this._worldTip.x,
          this._worldTip.y,
          this._worldTip.z,
          (Math.random() - 0.5) * 1.4,
          0.6 + Math.random() * 0.6,
          (Math.random() - 0.5) * 1.4,
          0.6,
        );
      }

      const surfRate = SURFACE_PROFILES[rt.surfaceType ?? 'dry_asphalt']?.particleKickupRate ?? 0;
      const sprayRate = Math.max(wetness, surfRate);
      if (sprayRate > 0.25 && rt.speedKmh > 65 && Math.random() < sprayRate * 0.55 * this.densityScale) {
        this._carBack.set(0, 0, 1).applyQuaternion(drv.rig.root.quaternion).normalize();
        const wx = Math.random() < 0.5 ? -0.88 : 0.88;
        this._worldTip.set(wx, 0.16, 1.36)
          .applyQuaternion(drv.rig.root.quaternion)
          .add(drv.rig.root.position);
        const wake = rt.speedMps * 0.24;
        this.sprayCursor = this.emit(
          this.spraySlots,
          this.sprayPos,
          this.sprayCursor,
          this._worldTip.x,
          this._worldTip.y,
          this._worldTip.z,
          this._carBack.x * wake + (Math.random() - 0.5) * 1.8,
          0.8 + Math.random() * 1.4,
          this._carBack.z * wake + (Math.random() - 0.5) * 1.8,
          0.35,
        );
      }

      if (rt.collisionImpulse > 0.1) {
        const count = Math.min(8, Math.ceil(rt.collisionImpulse * 10 * this.densityScale));
        for (let k = 0; k < count; k++) {
          this.sparkCursor = this.emit(
            this.sparkSlots,
            this.sparkPos,
            this.sparkCursor,
            drv.rig.root.position.x + (Math.random() - 0.5) * 1.3,
            drv.rig.root.position.y + 0.5,
            drv.rig.root.position.z + (Math.random() - 0.5) * 2.0,
            (Math.random() - 0.5) * 8.5,
            2.2 + Math.random() * 4.0,
            (Math.random() - 0.5) * 8.5,
            0.3,
          );
        }
      }
    }

    const advPool = (slots: PooledSlot[], pos: Float32Array, geo: THREE.BufferGeometry, grav: number) => {
      for (let i = 0; i < slots.length; i++) {
        const s = slots[i];
        if (!s.active) continue;
        s.life += dt;
        if (s.life >= s.maxLife) {
          s.active = false;
          pos[i * 3 + 1] = -999;
        } else {
          s.vy -= grav * dt;
          pos[i * 3] += s.vx * dt;
          pos[i * 3 + 1] += s.vy * dt;
          pos[i * 3 + 2] += s.vz * dt;
        }
      }
      geo.getAttribute('position').needsUpdate = true;
    };

    advPool(this.smokeSlots, this.smokePos, this.smokeGeo, 0);
    advPool(this.spraySlots, this.sprayPos, this.sprayGeo, 5.2);
    advPool(this.sparkSlots, this.sparkPos, this.sparkGeo, 13.5);
  }

  dispose(): void {
    this.smokeGeo.dispose();
    this.smokeMat.dispose();
    this.sprayGeo.dispose();
    this.sprayMat.dispose();
    this.sparkGeo.dispose();
    this.sparkMat.dispose();
    this.flameGeo.dispose();
    this.flameMat.dispose();
    this.softTex?.dispose();
  }
}
