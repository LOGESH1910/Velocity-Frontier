import * as THREE from 'three';
import { VehicleRuntimeState } from '../core/types';
import { VehicleVfxProfile } from './vfxLogic';

interface ParticleSlot {
  active: boolean;
  life: number;
  maxLife: number;
  vx: number;
  vy: number;
  vz: number;
}

export class TireEffects {
  private readonly maxSmoke = 140;
  private smokeSlots: ParticleSlot[] = [];
  private smokePos: Float32Array;
  private smokeGeo: THREE.BufferGeometry;
  private smokeMat: THREE.PointsMaterial;
  private smokePoints: THREE.Points;
  private smokeCursor = 0;

  private readonly maxSpray = 140;
  private spraySlots: ParticleSlot[] = [];
  private sprayPos: Float32Array;
  private sprayGeo: THREE.BufferGeometry;
  private sprayMat: THREE.PointsMaterial;
  private sprayPoints: THREE.Points;
  private sprayCursor = 0;

  private readonly maxSparks = 90;
  private sparkSlots: ParticleSlot[] = [];
  private sparkPos: Float32Array;
  private sparkGeo: THREE.BufferGeometry;
  private sparkMat: THREE.PointsMaterial;
  private sparkPoints: THREE.Points;
  private sparkCursor = 0;

  private readonly maxSkids = 220;
  private skidMesh: THREE.InstancedMesh;
  private skidGeo: THREE.PlaneGeometry;
  private skidMat: THREE.MeshBasicMaterial;
  private skidCursor = 0;
  private skidTimer = 0;

  private readonly _dummy = new THREE.Object3D();
  private readonly _carPos = new THREE.Vector3();
  private readonly _carQuat = new THREE.Quaternion();
  private readonly _wheelWorld = new THREE.Vector3();
  private readonly _carBack = new THREE.Vector3();

  constructor(worldRoot: THREE.Group, softParticleTex: THREE.Texture | null) {
    // 1. Soft Tire Drift Smoke
    this.smokePos = new Float32Array(this.maxSmoke * 3);
    for (let i = 0; i < this.maxSmoke; i++) {
      this.smokeSlots.push({ active: false, life: 0, maxLife: 0.85, vx: 0, vy: 0, vz: 0 });
      this.smokePos[i * 3 + 1] = -999;
    }
    this.smokeGeo = new THREE.BufferGeometry();
    this.smokeGeo.setAttribute('position', new THREE.BufferAttribute(this.smokePos, 3));
    this.smokeMat = new THREE.PointsMaterial({
      color: '#DFE7F2',
      map: softParticleTex,
      size: 1.05,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
    });
    this.smokePoints = new THREE.Points(this.smokeGeo, this.smokeMat);
    this.smokePoints.frustumCulled = false;
    worldRoot.add(this.smokePoints);

    // 2. Wet Tire Water Wake Spray
    this.sprayPos = new Float32Array(this.maxSpray * 3);
    for (let i = 0; i < this.maxSpray; i++) {
      this.spraySlots.push({ active: false, life: 0, maxLife: 0.45, vx: 0, vy: 0, vz: 0 });
      this.sprayPos[i * 3 + 1] = -999;
    }
    this.sprayGeo = new THREE.BufferGeometry();
    this.sprayGeo.setAttribute('position', new THREE.BufferAttribute(this.sprayPos, 3));
    this.sprayMat = new THREE.PointsMaterial({
      color: '#D6E8F7',
      map: softParticleTex,
      size: 0.72,
      transparent: true,
      opacity: 0.36,
      depthWrite: false,
    });
    this.sprayPoints = new THREE.Points(this.sprayGeo, this.sprayMat);
    this.sprayPoints.frustumCulled = false;
    worldRoot.add(this.sprayPoints);

    // 3. Collision Sparks & Debris
    this.sparkPos = new Float32Array(this.maxSparks * 3);
    for (let i = 0; i < this.maxSparks; i++) {
      this.sparkSlots.push({ active: false, life: 0, maxLife: 0.4, vx: 0, vy: 0, vz: 0 });
      this.sparkPos[i * 3 + 1] = -999;
    }
    this.sparkGeo = new THREE.BufferGeometry();
    this.sparkGeo.setAttribute('position', new THREE.BufferAttribute(this.sparkPos, 3));
    this.sparkMat = new THREE.PointsMaterial({
      color: '#FFA138',
      map: softParticleTex,
      size: 0.34,
      transparent: true,
      opacity: 0.94,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.sparkPoints = new THREE.Points(this.sparkGeo, this.sparkMat);
    this.sparkPoints.frustumCulled = false;
    worldRoot.add(this.sparkPoints);

    // 4. Instanced Asphalt Skid Marks
    this.skidGeo = new THREE.PlaneGeometry(0.35, 1.1);
    this.skidGeo.rotateX(-Math.PI / 2);
    this.skidMat = new THREE.MeshBasicMaterial({
      color: '#07090D',
      transparent: true,
      opacity: 0.56,
      depthWrite: false,
    });
    this.skidMesh = new THREE.InstancedMesh(this.skidGeo, this.skidMat, this.maxSkids);
    this.skidMesh.frustumCulled = false;
    for (let i = 0; i < this.maxSkids; i++) {
      this._dummy.position.set(0, -999, 0);
      this._dummy.updateMatrix();
      this.skidMesh.setMatrixAt(i, this._dummy.matrix);
    }
    worldRoot.add(this.skidMesh);
  }

  private emitSmoke(x: number, y: number, z: number): void {
    const idx = this.smokeCursor;
    this.smokeCursor = (this.smokeCursor + 1) % this.maxSmoke;
    const slot = this.smokeSlots[idx];
    slot.active = true;
    slot.life = 0;
    slot.maxLife = 0.55 + Math.random() * 0.45;
    slot.vx = (Math.random() - 0.5) * 1.5;
    slot.vy = 0.7 + Math.random() * 0.7;
    slot.vz = (Math.random() - 0.5) * 1.5;
    this.smokePos[idx * 3] = x;
    this.smokePos[idx * 3 + 1] = y;
    this.smokePos[idx * 3 + 2] = z;
  }

  private emitSpray(x: number, y: number, z: number, vx: number, vy: number, vz: number): void {
    const idx = this.sprayCursor;
    this.sprayCursor = (this.sprayCursor + 1) % this.maxSpray;
    const slot = this.spraySlots[idx];
    slot.active = true;
    slot.life = 0;
    slot.maxLife = 0.28 + Math.random() * 0.24;
    slot.vx = vx;
    slot.vy = vy;
    slot.vz = vz;
    this.sprayPos[idx * 3] = x;
    this.sprayPos[idx * 3 + 1] = y;
    this.sprayPos[idx * 3 + 2] = z;
  }

  private emitSpark(x: number, y: number, z: number): void {
    const idx = this.sparkCursor;
    this.sparkCursor = (this.sparkCursor + 1) % this.maxSparks;
    const slot = this.sparkSlots[idx];
    slot.active = true;
    slot.life = 0;
    slot.maxLife = 0.24 + Math.random() * 0.28;
    slot.vx = (Math.random() - 0.5) * 9.5;
    slot.vy = 2.0 + Math.random() * 4.8;
    slot.vz = (Math.random() - 0.5) * 9.5;
    this.sparkPos[idx * 3] = x;
    this.sparkPos[idx * 3 + 1] = y;
    this.sparkPos[idx * 3 + 2] = z;
  }

  private stampSkid(x: number, y: number, z: number, headingRad: number): void {
    const idx = this.skidCursor;
    this.skidCursor = (this.skidCursor + 1) % this.maxSkids;
    this._dummy.position.set(x, y + 0.032, z);
    this._dummy.rotation.set(0, headingRad, 0);
    this._dummy.scale.set(1, 1, 1);
    this._dummy.updateMatrix();
    this.skidMesh.setMatrixAt(idx, this._dummy.matrix);
    this.skidMesh.instanceMatrix.needsUpdate = true;
  }

  setSprayColor(hex: string, wetness: number): void {
    this.sprayMat.color.set(hex);
    this.skidMat.opacity = THREE.MathUtils.lerp(0.58, 0.24, wetness);
  }

  update(
    dt: number,
    carObj: THREE.Object3D,
    state: VehicleRuntimeState,
    profile: VehicleVfxProfile,
  ): void {
    carObj.getWorldPosition(this._carPos);
    carObj.getWorldQuaternion(this._carQuat);
    this._carBack.set(0, 0, 1).applyQuaternion(this._carQuat).normalize();

    this.skidTimer += dt;
    if (profile.smokeEmissionRate > 0.05) {
      for (const rx of [-0.88, 0.88]) {
        this._wheelWorld.set(rx, 0.14, 1.36).applyQuaternion(this._carQuat).add(this._carPos);
        if (Math.random() < profile.smokeEmissionRate * 0.9) {
          this.emitSmoke(this._wheelWorld.x, this._wheelWorld.y, this._wheelWorld.z);
        }
        if (this.skidTimer > 0.035) {
          this.stampSkid(this._wheelWorld.x, this._carPos.y, this._wheelWorld.z, state.headingRad);
        }
      }
      if (this.skidTimer > 0.035) this.skidTimer = 0;
    }

    if (profile.waterSprayRate > 0.04) {
      const wakeSpeed = Math.max(3, state.speedMps * 0.28);
      for (const [wx, wz] of [
        [-0.88, -1.36],
        [0.88, -1.36],
        [-0.88, 1.36],
        [0.88, 1.36],
      ] as const) {
        if (Math.random() < profile.waterSprayRate * 0.72) {
          this._wheelWorld.set(wx, 0.16, wz).applyQuaternion(this._carQuat).add(this._carPos);
          this.emitSpray(
            this._wheelWorld.x,
            this._wheelWorld.y,
            this._wheelWorld.z,
            this._carBack.x * wakeSpeed + (Math.random() - 0.5) * 2.2,
            0.8 + Math.random() * 1.8,
            this._carBack.z * wakeSpeed + (Math.random() - 0.5) * 2.2,
          );
        }
      }
    }

    if (profile.sparkBurstCount > 0) {
      for (let i = 0; i < profile.sparkBurstCount; i++) {
        this.emitSpark(
          this._carPos.x + (Math.random() - 0.5) * 1.4,
          this._carPos.y + 0.5,
          this._carPos.z + (Math.random() - 0.5) * 2.2,
        );
      }
    }

    for (let i = 0; i < this.maxSmoke; i++) {
      const s = this.smokeSlots[i];
      if (!s.active) continue;
      s.life += dt;
      if (s.life >= s.maxLife) {
        s.active = false;
        this.smokePos[i * 3 + 1] = -999;
      } else {
        this.smokePos[i * 3] += s.vx * dt;
        this.smokePos[i * 3 + 1] += s.vy * dt;
        this.smokePos[i * 3 + 2] += s.vz * dt;
      }
    }
    this.smokeGeo.getAttribute('position').needsUpdate = true;

    for (let i = 0; i < this.maxSpray; i++) {
      const s = this.spraySlots[i];
      if (!s.active) continue;
      s.life += dt;
      if (s.life >= s.maxLife) {
        s.active = false;
        this.sprayPos[i * 3 + 1] = -999;
      } else {
        s.vy -= 5.2 * dt;
        this.sprayPos[i * 3] += s.vx * dt;
        this.sprayPos[i * 3 + 1] += s.vy * dt;
        this.sprayPos[i * 3 + 2] += s.vz * dt;
      }
    }
    this.sprayGeo.getAttribute('position').needsUpdate = true;

    for (let i = 0; i < this.maxSparks; i++) {
      const s = this.sparkSlots[i];
      if (!s.active) continue;
      s.life += dt;
      if (s.life >= s.maxLife) {
        s.active = false;
        this.sparkPos[i * 3 + 1] = -999;
      } else {
        s.vy -= 14 * dt;
        this.sparkPos[i * 3] += s.vx * dt;
        this.sparkPos[i * 3 + 1] += s.vy * dt;
        this.sparkPos[i * 3 + 2] += s.vz * dt;
      }
    }
    this.sparkGeo.getAttribute('position').needsUpdate = true;
  }

  dispose(): void {
    this.smokeGeo.dispose();
    this.smokeMat.dispose();
    this.sprayGeo.dispose();
    this.sprayMat.dispose();
    this.sparkGeo.dispose();
    this.sparkMat.dispose();
    this.skidGeo.dispose();
    this.skidMat.dispose();
  }
}
