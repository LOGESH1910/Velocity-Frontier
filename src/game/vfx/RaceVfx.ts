import * as THREE from 'three';
import { ParticleDensity, VehicleRuntimeState } from '../core/types';

interface ParticleSlot {
  active: boolean;
  life: number;
  maxLife: number;
  vx: number;
  vy: number;
  vz: number;
}

export class RaceVfx {
  public readonly root = new THREE.Group();

  // Smoke particles
  private readonly maxSmoke = 120;
  private smokeSlots: ParticleSlot[] = [];
  private smokePos: Float32Array;
  private smokeGeo: THREE.BufferGeometry;
  private smokeMat: THREE.PointsMaterial;
  private smokePoints: THREE.Points;
  private smokeCursor = 0;

  // Sparks & Exhaust flames
  private readonly maxSparks = 80;
  private sparkSlots: ParticleSlot[] = [];
  private sparkPos: Float32Array;
  private sparkGeo: THREE.BufferGeometry;
  private sparkMat: THREE.PointsMaterial;
  private sparkPoints: THREE.Points;
  private sparkCursor = 0;

  // Twin exhaust flame meshes attached near car rear
  private flameGroup = new THREE.Group();
  private flameMeshes: THREE.Mesh[] = [];
  private flameMat: THREE.MeshBasicMaterial;
  private flameGeo: THREE.ConeGeometry;

  // Ring-buffered asphalt skid marks
  private readonly maxSkids = 180;
  private skidMesh: THREE.InstancedMesh;
  private skidGeo: THREE.PlaneGeometry;
  private skidMat: THREE.MeshBasicMaterial;
  private skidCursor = 0;
  private skidTimer = 0;

  private densityScale = 1.0;

  private readonly _dummy = new THREE.Object3D();
  private readonly _carPos = new THREE.Vector3();
  private readonly _carQuat = new THREE.Quaternion();
  private readonly _worldOffset = new THREE.Vector3();

  constructor() {
    this.root.name = 'RaceVfxGroup';

    // 1. Tire Smoke Pool
    this.smokePos = new Float32Array(this.maxSmoke * 3);
    for (let i = 0; i < this.maxSmoke; i++) {
      this.smokeSlots.push({ active: false, life: 0, maxLife: 0.8, vx: 0, vy: 0, vz: 0 });
      this.smokePos[i * 3 + 1] = -999;
    }
    this.smokeGeo = new THREE.BufferGeometry();
    this.smokeGeo.setAttribute('position', new THREE.BufferAttribute(this.smokePos, 3));
    this.smokeMat = new THREE.PointsMaterial({
      color: '#D8E0EB',
      size: 0.72,
      transparent: true,
      opacity: 0.32,
      depthWrite: false,
    });
    this.smokePoints = new THREE.Points(this.smokeGeo, this.smokeMat);
    this.smokePoints.frustumCulled = false;
    this.root.add(this.smokePoints);

    // 2. Collision Sparks Pool
    this.sparkPos = new Float32Array(this.maxSparks * 3);
    for (let i = 0; i < this.maxSparks; i++) {
      this.sparkSlots.push({ active: false, life: 0, maxLife: 0.4, vx: 0, vy: 0, vz: 0 });
      this.sparkPos[i * 3 + 1] = -999;
    }
    this.sparkGeo = new THREE.BufferGeometry();
    this.sparkGeo.setAttribute('position', new THREE.BufferAttribute(this.sparkPos, 3));
    this.sparkMat = new THREE.PointsMaterial({
      color: '#FF9E2C',
      size: 0.28,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.sparkPoints = new THREE.Points(this.sparkGeo, this.sparkMat);
    this.sparkPoints.frustumCulled = false;
    this.root.add(this.sparkPoints);

    // 3. Exhaust Flames
    this.flameGeo = new THREE.ConeGeometry(0.06, 0.42, 8);
    this.flameGeo.rotateX(Math.PI / 2);
    this.flameMat = new THREE.MeshBasicMaterial({
      color: '#00E5FF',
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    for (const ex of [-0.21, 0.21]) {
      const m = new THREE.Mesh(this.flameGeo, this.flameMat);
      m.position.set(ex, 0.45, 2.48);
      this.flameGroup.add(m);
      this.flameMeshes.push(m);
    }
    this.flameGroup.visible = false;
    this.root.add(this.flameGroup);

    // 4. Instanced Skid Marks
    this.skidGeo = new THREE.PlaneGeometry(0.34, 1.05);
    this.skidGeo.rotateX(-Math.PI / 2);
    this.skidMat = new THREE.MeshBasicMaterial({
      color: '#07090D',
      transparent: true,
      opacity: 0.58,
      depthWrite: false,
    });
    this.skidMesh = new THREE.InstancedMesh(this.skidGeo, this.skidMat, this.maxSkids);
    this.skidMesh.frustumCulled = false;
    for (let i = 0; i < this.maxSkids; i++) {
      this._dummy.position.set(0, -999, 0);
      this._dummy.updateMatrix();
      this.skidMesh.setMatrixAt(i, this._dummy.matrix);
    }
    this.root.add(this.skidMesh);
  }

  setDensity(density: ParticleDensity): void {
    this.densityScale = density === 'low' ? 0.35 : density === 'medium' ? 0.7 : 1.0;
  }

  private emitSmoke(x: number, y: number, z: number): void {
    const idx = this.smokeCursor;
    this.smokeCursor = (this.smokeCursor + 1) % this.maxSmoke;
    const slot = this.smokeSlots[idx];
    slot.active = true;
    slot.life = 0;
    slot.maxLife = 0.55 + Math.random() * 0.35;
    slot.vx = (Math.random() - 0.5) * 1.4;
    slot.vy = 0.7 + Math.random() * 0.65;
    slot.vz = (Math.random() - 0.5) * 1.4;

    this.smokePos[idx * 3] = x;
    this.smokePos[idx * 3 + 1] = y;
    this.smokePos[idx * 3 + 2] = z;
  }

  private emitSpark(x: number, y: number, z: number): void {
    const idx = this.sparkCursor;
    this.sparkCursor = (this.sparkCursor + 1) % this.maxSparks;
    const slot = this.sparkSlots[idx];
    slot.active = true;
    slot.life = 0;
    slot.maxLife = 0.25 + Math.random() * 0.25;
    slot.vx = (Math.random() - 0.5) * 8.5;
    slot.vy = 1.8 + Math.random() * 4.5;
    slot.vz = (Math.random() - 0.5) * 8.5;

    this.sparkPos[idx * 3] = x;
    this.sparkPos[idx * 3 + 1] = y;
    this.sparkPos[idx * 3 + 2] = z;
  }

  private stampSkid(x: number, y: number, z: number, headingRad: number): void {
    const idx = this.skidCursor;
    this.skidCursor = (this.skidCursor + 1) % this.maxSkids;
    this._dummy.position.set(x, y + 0.03, z);
    this._dummy.rotation.set(0, headingRad, 0);
    this._dummy.scale.set(1, 1, 1);
    this._dummy.updateMatrix();
    this.skidMesh.setMatrixAt(idx, this._dummy.matrix);
    this.skidMesh.instanceMatrix.needsUpdate = true;
  }

  update(dt: number, carObj: THREE.Object3D, state: VehicleRuntimeState): void {
    carObj.getWorldPosition(this._carPos);
    carObj.getWorldQuaternion(this._carQuat);

    // Exhaust flames follow car transform and pulse on high throttle / high RPM
    this.flameGroup.position.copy(this._carPos);
    this.flameGroup.quaternion.copy(this._carQuat);
    const showFlame = state.throttle > 0.7 && state.rpm > 6400;
    this.flameGroup.visible = showFlame;
    if (showFlame) {
      const flicker = 0.75 + Math.random() * 0.65;
      for (const m of this.flameMeshes) {
        m.scale.set(1, 1, flicker);
      }
      this.flameMat.color.set(state.rpm > 7800 ? '#00E5FF' : '#FF7B2E');
    }

    // Drift smoke + skid marks at rear wheels
    const emitDrift = state.isDrifting || (state.brake > 0.3 && state.speedKmh > 65);
    this.skidTimer += dt;
    if (emitDrift && state.groundedWheels >= 2) {
      for (const rx of [-0.88, 0.88]) {
        this._worldOffset.set(rx, 0.14, 1.36).applyQuaternion(this._carQuat).add(this._carPos);
        if (Math.random() < this.densityScale * 0.85) {
          this.emitSmoke(this._worldOffset.x, this._worldOffset.y, this._worldOffset.z);
        }
        if (this.skidTimer > 0.035) {
          this.stampSkid(this._worldOffset.x, this._carPos.y, this._worldOffset.z, state.headingRad);
        }
      }
      if (this.skidTimer > 0.035) this.skidTimer = 0;
    }

    // Collision sparks burst
    if (state.collisionImpulse > 0.1) {
      const count = Math.ceil(12 * this.densityScale * state.collisionImpulse);
      for (let i = 0; i < count; i++) {
        this.emitSpark(
          this._carPos.x + (Math.random() - 0.5) * 1.4,
          this._carPos.y + 0.5,
          this._carPos.z + (Math.random() - 0.5) * 2.2,
        );
      }
    }

    // Advance particle pools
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
    this.sparkGeo.dispose();
    this.sparkMat.dispose();
    this.flameGeo.dispose();
    this.flameMat.dispose();
    this.skidGeo.dispose();
    this.skidMat.dispose();
  }
}
