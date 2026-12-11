import * as THREE from 'three';
import { VehicleVfxProfile } from './vfxLogic';

const TRAIL_SEGMENTS = 18;

export class CinematicEffects {
  // Twin aerodynamic wingtip slipstream ribbons (left & right endplates)
  private leftTrailPos: Float32Array;
  private rightTrailPos: Float32Array;
  private leftGeo: THREE.BufferGeometry;
  private rightGeo: THREE.BufferGeometry;
  private trailMat: THREE.MeshBasicMaterial;
  private leftMesh: THREE.Mesh;
  private rightMesh: THREE.Mesh;

  private leftHistory: THREE.Vector3[] = [];
  private rightHistory: THREE.Vector3[] = [];
  private trailInitialized = false;

  // Finish-line celebratory confetti / golden spark burst
  private readonly maxConfetti = 120;
  private confettiPos: Float32Array;
  private confettiVel: Float32Array;
  private confettiGeo: THREE.BufferGeometry;
  private confettiMat: THREE.PointsMaterial;
  private confettiPoints: THREE.Points;
  private finishActive = false;

  private readonly _carPos = new THREE.Vector3();
  private readonly _carQuat = new THREE.Quaternion();
  private readonly _tipWorld = new THREE.Vector3();
  private readonly _upOffset = new THREE.Vector3(0, 0.024, 0);

  constructor(worldRoot: THREE.Group, softParticleTex: THREE.Texture | null) {
    for (let i = 0; i < TRAIL_SEGMENTS; i++) {
      this.leftHistory.push(new THREE.Vector3(0, -999, 0));
      this.rightHistory.push(new THREE.Vector3(0, -999, 0));
    }

    const vertCount = TRAIL_SEGMENTS * 2;
    this.leftTrailPos = new Float32Array(vertCount * 3);
    this.rightTrailPos = new Float32Array(vertCount * 3);

    const indices: number[] = [];
    const uvs: number[] = [];
    for (let i = 0; i < TRAIL_SEGMENTS; i++) {
      const u = i / (TRAIL_SEGMENTS - 1);
      uvs.push(u, 0, u, 1);
      if (i < TRAIL_SEGMENTS - 1) {
        const b = i * 2;
        indices.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
      }
    }

    this.leftGeo = new THREE.BufferGeometry();
    this.leftGeo.setAttribute('position', new THREE.BufferAttribute(this.leftTrailPos, 3));
    this.leftGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    this.leftGeo.setIndex(indices);

    this.rightGeo = new THREE.BufferGeometry();
    this.rightGeo.setAttribute('position', new THREE.BufferAttribute(this.rightTrailPos, 3));
    this.rightGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    this.rightGeo.setIndex(indices);

    this.trailMat = new THREE.MeshBasicMaterial({
      color: '#BCEFFF',
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });

    this.leftMesh = new THREE.Mesh(this.leftGeo, this.trailMat);
    this.rightMesh = new THREE.Mesh(this.rightGeo, this.trailMat);
    this.leftMesh.frustumCulled = false;
    this.rightMesh.frustumCulled = false;
    worldRoot.add(this.leftMesh, this.rightMesh);

    // Celebratory finish burst
    this.confettiPos = new Float32Array(this.maxConfetti * 3);
    this.confettiVel = new Float32Array(this.maxConfetti * 3);
    for (let i = 0; i < this.maxConfetti; i++) {
      this.confettiPos[i * 3 + 1] = -999;
    }
    this.confettiGeo = new THREE.BufferGeometry();
    this.confettiGeo.setAttribute('position', new THREE.BufferAttribute(this.confettiPos, 3));
    this.confettiMat = new THREE.PointsMaterial({
      color: '#F5B942',
      map: softParticleTex,
      size: 0.45,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.confettiPoints = new THREE.Points(this.confettiGeo, this.confettiMat);
    this.confettiPoints.frustumCulled = false;
    this.confettiPoints.visible = false;
    worldRoot.add(this.confettiPoints);
  }

  triggerFinishBurst(centerPos: THREE.Vector3): void {
    this.finishActive = true;
    this.confettiPoints.visible = true;
    for (let i = 0; i < this.maxConfetti; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = 1.5 + Math.random() * 5.5;
      this.confettiPos[i * 3] = centerPos.x + Math.cos(a) * r;
      this.confettiPos[i * 3 + 1] = centerPos.y + 1.2 + Math.random() * 3.5;
      this.confettiPos[i * 3 + 2] = centerPos.z + Math.sin(a) * r;

      this.confettiVel[i * 3] = Math.cos(a) * (2.5 + Math.random() * 4.5);
      this.confettiVel[i * 3 + 1] = 4.5 + Math.random() * 6.5;
      this.confettiVel[i * 3 + 2] = Math.sin(a) * (2.5 + Math.random() * 4.5);
    }
    this.confettiGeo.getAttribute('position').needsUpdate = true;
  }

  reset(): void {
    this.trailInitialized = false;
    this.finishActive = false;
    this.confettiPoints.visible = false;
    this.trailMat.opacity = 0;
  }

  private writeRibbon(history: THREE.Vector3[], out: Float32Array, geo: THREE.BufferGeometry): void {
    for (let i = 0; i < TRAIL_SEGMENTS; i++) {
      const p = history[i];
      const taper = 1 - i / (TRAIL_SEGMENTS - 1);
      const halfH = 0.026 * taper;
      const b = i * 6;
      out[b] = p.x;
      out[b + 1] = p.y - halfH;
      out[b + 2] = p.z;
      out[b + 3] = p.x + this._upOffset.x * taper;
      out[b + 4] = p.y + halfH;
      out[b + 5] = p.z + this._upOffset.z * taper;
    }
    geo.getAttribute('position').needsUpdate = true;
  }

  update(dt: number, carObj: THREE.Object3D, profile: VehicleVfxProfile): void {
    carObj.getWorldPosition(this._carPos);
    carObj.getWorldQuaternion(this._carQuat);

    this._tipWorld.set(-0.97, 1.0, 2.18).applyQuaternion(this._carQuat).add(this._carPos);
    const leftPt = this._tipWorld.clone();
    this._tipWorld.set(0.97, 1.0, 2.18).applyQuaternion(this._carQuat).add(this._carPos);
    const rightPt = this._tipWorld.clone();

    if (!this.trailInitialized) {
      for (let i = 0; i < TRAIL_SEGMENTS; i++) {
        this.leftHistory[i].copy(leftPt);
        this.rightHistory[i].copy(rightPt);
      }
      this.trailInitialized = true;
    } else {
      for (let i = TRAIL_SEGMENTS - 1; i > 0; i--) {
        this.leftHistory[i].copy(this.leftHistory[i - 1]);
        this.rightHistory[i].copy(this.rightHistory[i - 1]);
      }
      this.leftHistory[0].copy(leftPt);
      this.rightHistory[0].copy(rightPt);
    }

    const showTrails = profile.slipstreamAlpha > 0.04;
    this.leftMesh.visible = showTrails;
    this.rightMesh.visible = showTrails;
    this.trailMat.opacity = profile.slipstreamAlpha * 0.42;
    if (showTrails) {
      this.writeRibbon(this.leftHistory, this.leftTrailPos, this.leftGeo);
      this.writeRibbon(this.rightHistory, this.rightTrailPos, this.rightGeo);
    }

    if (this.finishActive) {
      for (let i = 0; i < this.maxConfetti; i++) {
        const i3 = i * 3;
        this.confettiVel[i3 + 1] -= 5.8 * dt;
        this.confettiPos[i3] += this.confettiVel[i3] * dt;
        this.confettiPos[i3 + 1] += this.confettiVel[i3 + 1] * dt;
        this.confettiPos[i3 + 2] += this.confettiVel[i3 + 2] * dt;
      }
      this.confettiGeo.getAttribute('position').needsUpdate = true;
    }
  }

  dispose(): void {
    this.leftGeo.dispose();
    this.rightGeo.dispose();
    this.trailMat.dispose();
    this.confettiGeo.dispose();
    this.confettiMat.dispose();
  }
}
