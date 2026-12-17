import * as THREE from 'three';
import { AIRacingLine } from '../ai/AIRacingLine';

export type PursuitStatus = 'chasing' | 'evading' | 'escaped' | 'busted';

export interface PursuitSnapshot {
  heatLevel: number;
  escapePct: number;
  status: PursuitStatus;
  nearestPursuerDistM: number;
  roadblockCount: number;
}

export class PursuitSystem {
  public readonly root = new THREE.Group();
  private heatLevel = 1;
  private escapeSeconds = 0;
  private bustedSeconds = 0;
  private elapsedSeconds = 0;
  private status: PursuitStatus = 'chasing';
  private roadblockPositions: THREE.Vector3[] = [];
  private geometries: THREE.BufferGeometry[] = [];
  private materials: THREE.Material[] = [];

  reset(): void {
    this.heatLevel = 1;
    this.escapeSeconds = 0;
    this.bustedSeconds = 0;
    this.elapsedSeconds = 0;
    this.status = 'chasing';
  }

  buildRoadblocks(racingLine: AIRacingLine): void {
    this.dispose();
    const blockGeo = new THREE.BoxGeometry(3.2, 0.95, 0.75);
    const flareGeo = new THREE.CylinderGeometry(0.18, 0.24, 0.65, 8);
    const blockMat = new THREE.MeshStandardMaterial({ color: '#1E293B', roughness: 0.45, metalness: 0.5 });
    const flareMat = new THREE.MeshBasicMaterial({ color: '#FF4B2B' });
    this.geometries.push(blockGeo, flareGeo);
    this.materials.push(blockMat, flareMat);

    // Place 2 tactical roadblocks on alternating sides of the road (leaving a clear navigable lane)
    const specs = [
      { t: 0.34, side: 1 },
      { t: 0.71, side: -1 },
    ];
    const count = racingLine.nodes.length;
    for (const sp of specs) {
      const idx = Math.floor(sp.t * count) % count;
      const node = racingLine.getNode(idx);
      const lat = sp.side * Math.max(1.8, racingLine.safeMaxLateral * 0.45);
      const pos = node.position.clone().addScaledVector(node.right, lat);
      const yaw = Math.atan2(-node.tangent.x, -node.tangent.z);

      const barrier = new THREE.Mesh(blockGeo, blockMat);
      barrier.position.set(pos.x, pos.y + 0.48, pos.z);
      barrier.rotation.y = yaw;
      this.root.add(barrier);

      for (const fx of [-1.2, 0, 1.2]) {
        const flare = new THREE.Mesh(flareGeo, flareMat);
        flare.position.set(pos.x, pos.y + 1.15, pos.z);
        flare.position.addScaledVector(node.right, fx * 0.8);
        this.root.add(flare);
      }

      this.roadblockPositions.push(pos);
    }
    this.root.visible = false;
  }

  update(
    dt: number,
    canDrive: boolean,
    playerPos: { x: number; z: number },
    playerSpeedKmh: number,
    interceptorPositions: { x: number; z: number }[],
  ): PursuitSnapshot {
    if (!canDrive || this.status === 'escaped' || this.status === 'busted') {
      return {
        heatLevel: this.heatLevel,
        escapePct: Math.round((this.escapeSeconds / 5.5) * 100),
        status: this.status,
        nearestPursuerDistM: 0,
        roadblockCount: this.root.visible ? this.roadblockPositions.length : 0,
      };
    }

    this.elapsedSeconds += dt;
    this.heatLevel = this.elapsedSeconds > 35 ? 3 : this.elapsedSeconds > 16 ? 2 : 1;
    this.root.visible = this.heatLevel >= 2;

    let minDist = 999;
    for (const p of interceptorPositions) {
      const d = Math.hypot(playerPos.x - p.x, playerPos.z - p.z);
      if (d < minDist) minDist = d;
    }
    if (this.root.visible) {
      for (const rb of this.roadblockPositions) {
        const d = Math.hypot(playerPos.x - rb.x, playerPos.z - rb.z);
        if (d < minDist) minDist = d;
      }
    }

    if (minDist > 38) {
      this.status = 'evading';
      this.escapeSeconds += dt;
      this.bustedSeconds = 0;
      if (this.escapeSeconds >= 5.5) {
        this.status = 'escaped';
      }
    } else if (minDist < 8.5 && playerSpeedKmh < 14) {
      this.status = 'chasing';
      this.bustedSeconds += dt;
      this.escapeSeconds = Math.max(0, this.escapeSeconds - dt * 2);
      if (this.bustedSeconds >= 3.8) {
        this.status = 'busted';
      }
    } else {
      this.status = 'chasing';
      this.bustedSeconds = 0;
      this.escapeSeconds = Math.max(0, this.escapeSeconds - dt * 0.6);
    }

    return {
      heatLevel: this.heatLevel,
      escapePct: Math.min(100, Math.round((this.escapeSeconds / 5.5) * 100)),
      status: this.status,
      nearestPursuerDistM: Math.round(minDist),
      roadblockCount: this.root.visible ? this.roadblockPositions.length : 0,
    };
  }

  dispose(): void {
    this.geometries.forEach((g) => g.dispose());
    this.materials.forEach((m) => m.dispose());
    this.geometries = [];
    this.materials = [];
    this.roadblockPositions = [];
    this.root.clear();
  }
}
