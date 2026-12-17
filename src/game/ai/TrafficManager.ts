import * as THREE from 'three';
import { WorldId } from '../core/types';
import { AIRacingLine } from './AIRacingLine';

type TrafficVehicleKind = 'sedan' | 'suv' | 'van';

interface TrafficVehicle {
  group: THREE.Group;
  kind: TrafficVehicleKind;
  splineT: number;
  laneOffset: number;
  speedMps: number;
  baseSpeedMps: number;
}

const WORLD_TRAFFIC_PALETTES: Record<WorldId, string[]> = {
  azure_coast: ['#F4F6FA', '#38BDF8', '#F5B942', '#0FB8B3', '#64748B'],
  dustline_desert: ['#E2E8F0', '#D97706', '#78716C', '#B45309', '#CBD5E1'],
  apex_alpine: ['#F8FAFC', '#3B82F6', '#475569', '#0EA5E9', '#CBD5E1'],
  neon_metropolis: ['#1E293B', '#00E5FF', '#A855F7', '#F4F6FA', '#64748B'],
  wildshadow_forest: ['#10B981', '#64748B', '#D97706', '#E2E8F0', '#334155'],
};

export class TrafficManager {
  public readonly root = new THREE.Group();
  private vehicles: TrafficVehicle[] = [];
  private geometries: THREE.BufferGeometry[] = [];
  private materials: THREE.Material[] = [];

  constructor(racingLine: AIRacingLine, count = 7, worldId: WorldId = 'azure_coast') {
    const sedanBodyGeo = new THREE.BoxGeometry(1.78, 0.66, 4.15);
    const sedanCabinGeo = new THREE.BoxGeometry(1.50, 0.52, 2.05);
    const suvBodyGeo = new THREE.BoxGeometry(1.92, 0.82, 4.45);
    const suvCabinGeo = new THREE.BoxGeometry(1.68, 0.68, 2.75);
    const vanBodyGeo = new THREE.BoxGeometry(1.96, 1.38, 4.85);
    const wheelGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.24, 12);
    wheelGeo.rotateZ(Math.PI / 2);
    const tailGeo = new THREE.BoxGeometry(1.42, 0.12, 0.08);
    const headGeo = new THREE.BoxGeometry(1.42, 0.12, 0.08);
    this.geometries.push(sedanBodyGeo, sedanCabinGeo, suvBodyGeo, suvCabinGeo, vanBodyGeo, wheelGeo, tailGeo, headGeo);

    const glassMat = new THREE.MeshStandardMaterial({ color: '#0B111A', roughness: 0.2, metalness: 0.5 });
    const tireMat = new THREE.MeshStandardMaterial({ color: '#15181E', roughness: 0.85 });
    const tailMat = new THREE.MeshBasicMaterial({ color: '#FF3344' });
    const headMat = new THREE.MeshBasicMaterial({ color: '#E0F7FF' });
    this.materials.push(glassMat, tireMat, tailMat, headMat);

    const palette = WORLD_TRAFFIC_PALETTES[worldId] ?? WORLD_TRAFFIC_PALETTES.azure_coast;
    const safeLat = Math.max(2.4, racingLine.trackHalfWidth * 0.48);
    const kinds: TrafficVehicleKind[] = ['sedan', 'suv', 'van'];

    for (let i = 0; i < count; i++) {
      const kind = kinds[i % kinds.length];
      const g = new THREE.Group();
      const bodyMat = new THREE.MeshStandardMaterial({
        color: palette[i % palette.length],
        roughness: 0.35,
        metalness: 0.52,
      });
      this.materials.push(bodyMat);

      if (kind === 'van') {
        const vanBody = new THREE.Mesh(vanBodyGeo, bodyMat);
        vanBody.position.y = 0.94;
        vanBody.castShadow = true;
        g.add(vanBody);
      } else if (kind === 'suv') {
        const body = new THREE.Mesh(suvBodyGeo, bodyMat);
        body.position.y = 0.64;
        body.castShadow = true;
        g.add(body);
        const cabin = new THREE.Mesh(suvCabinGeo, glassMat);
        cabin.position.set(0, 1.32, 0.18);
        g.add(cabin);
      } else {
        const body = new THREE.Mesh(sedanBodyGeo, bodyMat);
        body.position.y = 0.54;
        body.castShadow = true;
        g.add(body);
        const cabin = new THREE.Mesh(sedanCabinGeo, glassMat);
        cabin.position.set(0, 1.08, 0.12);
        g.add(cabin);
      }

      const zExtent = kind === 'van' ? 2.43 : kind === 'suv' ? 2.23 : 2.08;
      const tail = new THREE.Mesh(tailGeo, tailMat);
      tail.position.set(0, 0.64, zExtent);
      g.add(tail);

      const head = new THREE.Mesh(headGeo, headMat);
      head.position.set(0, 0.56, -zExtent);
      g.add(head);

      const wheelX = kind === 'sedan' ? 0.86 : 0.94;
      const wheelZ = kind === 'van' ? 1.56 : 1.36;
      for (const [wx, wz] of [
        [-wheelX, -wheelZ],
        [wheelX, -wheelZ],
        [-wheelX, wheelZ],
        [wheelX, wheelZ],
      ]) {
        const w = new THREE.Mesh(wheelGeo, tireMat);
        w.position.set(wx, 0.32, wz);
        g.add(w);
      }

      const laneSign = i % 2 === 0 ? 1 : -1;
      const laneOffset = laneSign * safeLat * 0.65;
      const splineT = (0.08 + i / count) % 1;
      const baseSpeedMps = kind === 'van' ? 12.5 : kind === 'suv' ? 15.5 : 18.0;

      this.vehicles.push({
        group: g,
        kind,
        splineT,
        laneOffset,
        speedMps: baseSpeedMps,
        baseSpeedMps,
      });
      this.root.add(g);
    }

    this.syncPositions(racingLine);
  }

  private syncPositions(racingLine: AIRacingLine): void {
    const count = racingLine.nodes.length;
    for (const v of this.vehicles) {
      const idx = Math.floor(v.splineT * count) % count;
      const node = racingLine.getNode(idx);
      v.group.position.copy(node.position).addScaledVector(node.right, v.laneOffset);
      v.group.rotation.y = Math.atan2(-node.tangent.x, -node.tangent.z);
    }
  }

  update(dt: number, racingLine: AIRacingLine, playerPos: { x: number; z: number }): void {
    const totalLen = Math.max(200, racingLine.totalLengthM);
    for (let i = 0; i < this.vehicles.length; i++) {
      const v = this.vehicles[i];
      const dx = v.group.position.x - playerPos.x;
      const dz = v.group.position.z - playerPos.z;
      const distSq = dx * dx + dz * dz;
      let targetSpeed = distSq < 11 * 11 ? v.baseSpeedMps * 0.35 : v.baseSpeedMps;

      // Safe spacing between same-lane traffic vehicles
      for (let j = 0; j < this.vehicles.length; j++) {
        if (i === j) continue;
        const other = this.vehicles[j];
        if (Math.sign(other.laneOffset) !== Math.sign(v.laneOffset)) continue;
        const tDiff = (other.splineT - v.splineT + 1) % 1;
        if (tDiff > 0 && tDiff * totalLen < 18) {
          targetSpeed = Math.min(targetSpeed, other.speedMps * 0.85);
        }
      }

      v.speedMps = THREE.MathUtils.lerp(v.speedMps, targetSpeed, 1 - Math.exp(-3.5 * dt));
      v.splineT = (v.splineT + (v.speedMps * dt) / totalLen) % 1;
    }
    this.syncPositions(racingLine);
  }

  getTrafficPositions(): { x: number; z: number; speedMps: number }[] {
    return this.vehicles.map((v) => ({
      x: v.group.position.x,
      z: v.group.position.z,
      speedMps: v.speedMps,
    }));
  }

  dispose(): void {
    this.geometries.forEach((g) => g.dispose());
    this.materials.forEach((m) => m.dispose());
    this.geometries = [];
    this.materials = [];
    this.vehicles = [];
  }
}
