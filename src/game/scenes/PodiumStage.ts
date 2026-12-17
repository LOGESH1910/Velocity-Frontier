import * as THREE from 'three';
import { RacerStanding } from '../core/types';
import { VortexXRig } from '../vehicles/VortexXBuilder';

interface ConfettiParticle {
  vx: number;
  vy: number;
  vz: number;
  phase: number;
}

/**
 * 3D Championship Podium Stage mounted cleanly at a scenic coastal overlook terrace
 * beside the Azure Coast start/finish straight. Displays the Top 3 finishing vehicles
 * on stepped illuminated risers (P1 center, P2 left, P3 right) with celebratory confetti.
 */
export class PodiumStage {
  public readonly root = new THREE.Group();
  public readonly centerWorld = new THREE.Vector3(0, 1.0, 26);

  private geometries: THREE.BufferGeometry[] = [];
  private materials: THREE.Material[] = [];
  private podiumLights: THREE.PointLight[] = [];
  private confettiPoints: THREE.Points;
  private confettiPos: Float32Array;
  private confettiData: ConfettiParticle[] = [];
  private readonly maxConfetti = 180;
  private active = false;

  // Save/restore transforms of staged cars if user restarts race cleanly
  private readonly riserOffsets: [number, number, number][] = [
    [0, 0.85, 0],     // P1 center elevated
    [-3.6, 0.48, 0.9], // P2 left
    [3.6, 0.30, 1.1],  // P3 right
  ];

  constructor(startPosition: THREE.Vector3, forwardTangent: THREE.Vector3) {
    this.root.name = 'RacePodiumStage';
    // Position podium directly on the wide start/finish straight behind the gantry, facing incoming camera
    this.centerWorld.copy(startPosition).addScaledVector(forwardTangent, -14);
    this.root.position.copy(this.centerWorld);
    this.root.rotation.y = Math.atan2(-forwardTangent.x, -forwardTangent.z);
    this.root.visible = false;

    const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
      this.geometries.push(g);
      return g;
    };
    const trackMat = <T extends THREE.Material>(m: T): T => {
      this.materials.push(m);
      return m;
    };

    const deckMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: '#0D131D',
        roughness: 0.32,
        metalness: 0.72,
      }),
    );

    const riserColors = ['#F5B942', '#00E5FF', '#FF6A2B'];
    const riserDims: [number, number, number][] = [
      [3.1, 0.85, 5.4],
      [2.9, 0.48, 5.2],
      [2.9, 0.30, 5.2],
    ];

    for (let i = 0; i < 3; i++) {
      const [ox, oy, oz] = this.riserOffsets[i];
      const [w, h, d] = riserDims[i];

      const block = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, h, d)), deckMat);
      block.position.set(ox, h * 0.5, oz);
      block.receiveShadow = true;
      this.root.add(block);

      const trimMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: riserColors[i],
          emissive: riserColors[i],
          emissiveIntensity: i === 0 ? 2.4 : 1.6,
          roughness: 0.2,
        }),
      );
      const trim = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w + 0.08, 0.06, d + 0.08)), trimMat);
      trim.position.set(ox, oy - 0.03, oz);
      this.root.add(trim);

      const spot = new THREE.PointLight(riserColors[i], 3.2, 16, 1.8);
      spot.position.set(ox, oy + 3.6, oz - 1.2);
      this.root.add(spot);
      this.podiumLights.push(spot);
    }

    // Celebratory Confetti Particle Fountain
    this.confettiPos = new Float32Array(this.maxConfetti * 3);
    const colors = new Float32Array(this.maxConfetti * 3);
    const palette = [
      new THREE.Color('#F5B942'),
      new THREE.Color('#00E5FF'),
      new THREE.Color('#FFFFFF'),
      new THREE.Color('#FF6A2B'),
    ];
    for (let i = 0; i < this.maxConfetti; i++) {
      this.confettiData.push({
        vx: (Math.random() - 0.5) * 4.5,
        vy: 3.5 + Math.random() * 5.0,
        vz: (Math.random() - 0.5) * 4.5,
        phase: Math.random() * Math.PI * 2,
      });
      this.resetConfettiSlot(i, true);
      const c = palette[i % palette.length];
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
    }

    const cGeo = trackGeo(new THREE.BufferGeometry());
    cGeo.setAttribute('position', new THREE.BufferAttribute(this.confettiPos, 3));
    cGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    const cMat = trackMat(
      new THREE.PointsMaterial({
        size: 0.24,
        vertexColors: true,
        transparent: true,
        opacity: 0.92,
        depthWrite: false,
      }),
    );
    this.confettiPoints = new THREE.Points(cGeo, cMat);
    this.confettiPoints.frustumCulled = false;
    this.root.add(this.confettiPoints);
  }

  private resetConfettiSlot(i: number, initial = false): void {
    const i3 = i * 3;
    this.confettiPos[i3] = (Math.random() - 0.5) * 11;
    this.confettiPos[i3 + 1] = initial ? 1.0 + Math.random() * 6 : 6.2 + Math.random() * 2;
    this.confettiPos[i3 + 2] = (Math.random() - 0.5) * 8;
  }

  activate(
    top3: RacerStanding[],
    getRigByRacerId: (racerId: string) => VortexXRig | null,
    allRigs: { id: string; rig: VortexXRig | null }[],
  ): { lookTarget: THREE.Vector3; forwardDir: THREE.Vector3 } {
    this.active = true;
    this.root.visible = true;

    const topIds = new Set(top3.slice(0, 3).map((s) => s.racerId));
    for (const item of allRigs) {
      if (item.rig) {
        item.rig.root.visible = topIds.has(item.id);
      }
    }

    const stageQuat = this.root.quaternion;
    const localPos = new THREE.Vector3();

    for (let i = 0; i < Math.min(3, top3.length); i++) {
      const rig = getRigByRacerId(top3[i].racerId);
      if (!rig) continue;
      const [ox, oy, oz] = this.riserOffsets[i];
      localPos.set(ox, oy, oz).applyQuaternion(stageQuat).add(this.root.position);
      rig.root.position.copy(localPos);
      rig.root.quaternion.copy(stageQuat);
      rig.root.visible = true;
      rig.headlightMat.emissiveIntensity = 3.0;
      rig.taillightMat.emissiveIntensity = 2.0;
      for (const p of rig.steerPivots) p.rotation.y = i === 1 ? -0.18 : i === 2 ? 0.18 : 0;
    }

    const forwardDir = new THREE.Vector3(0, 0, -1).applyQuaternion(stageQuat).normalize();
    const lookTarget = this.root.position.clone().add(new THREE.Vector3(0, 1.35, 0));
    return { lookTarget, forwardDir };
  }

  deactivate(allRigs: { id: string; rig: VortexXRig | null }[]): void {
    this.active = false;
    this.root.visible = false;
    for (const item of allRigs) {
      if (item.rig) item.rig.root.visible = true;
    }
  }

  update(dt: number, elapsed: number): void {
    if (!this.active) return;
    for (let i = 0; i < this.maxConfetti; i++) {
      const d = this.confettiData[i];
      const i3 = i * 3;
      this.confettiPos[i3] += Math.sin(elapsed * 2.4 + d.phase) * 0.7 * dt;
      this.confettiPos[i3 + 1] -= (1.8 + (i % 3) * 0.4) * dt;
      this.confettiPos[i3 + 2] += Math.cos(elapsed * 2.0 + d.phase) * 0.6 * dt;
      if (this.confettiPos[i3 + 1] < 0.2) {
        this.resetConfettiSlot(i, false);
      }
    }
    this.confettiPoints.geometry.getAttribute('position').needsUpdate = true;
  }

  dispose(): void {
    this.geometries.forEach((g) => g.dispose());
    this.materials.forEach((m) => m.dispose());
  }
}
