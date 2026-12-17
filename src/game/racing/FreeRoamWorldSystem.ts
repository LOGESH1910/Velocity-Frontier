import * as THREE from 'three';
import { AIRacingLine } from '../ai/AIRacingLine';
import { WorldId } from '../core/types';

export type FreeRoamPointKind =
  | 'landmark'
  | 'speed_trap'
  | 'drift_zone'
  | 'jump_zone'
  | 'event_beacon'
  | 'token';

export interface WorldDiscoveryPoint {
  id: string;
  label: string;
  kind: FreeRoamPointKind;
  t: number;
  lateralFraction: number;
  position: THREE.Vector3;
  triggered: boolean;
}

export interface DiscoveryEvent {
  id: string;
  label: string;
  kind: FreeRoamPointKind;
  credits: number;
  xp: number;
  reputation: number;
  speedKmh?: number;
}

export interface WorldPoiPreview {
  id: string;
  label: string;
  kind: FreeRoamPointKind | 'garage';
  t: number;
}

const WORLD_LANDMARKS: Record<WorldId, [string, string]> = {
  azure_coast: ['Limestone Cliff Overlook', 'Azure Ocean Span'],
  dustline_desert: ['Red Butte Observation', 'Abandoned Solar Station'],
  apex_alpine: ['Glacier Summit Belvedere', 'Alpine Viaduct Portal'],
  neon_metropolis: ['Cyber Plaza Overpass', 'Skyline Spire Terminal'],
  wildshadow_forest: ['Emerald Timber Crossing', 'Waterfall Mist Clearing'],
};

export function getWorldPoiSpecs(worldId: WorldId): WorldPoiPreview[] {
  const landmarkNames = WORLD_LANDMARKS[worldId] ?? WORLD_LANDMARKS.azure_coast;
  return [
    { id: `${worldId}_garage`, label: 'Regional Garage Hub', kind: 'garage', t: 0.03 },
    { id: `${worldId}_lm_1`, label: landmarkNames[0], kind: 'landmark', t: 0.16 },
    { id: `${worldId}_tok_1`, label: 'Velocity Token Alpha', kind: 'token', t: 0.27 },
    { id: `${worldId}_trap_1`, label: 'Sector Speed Trap', kind: 'speed_trap', t: 0.39 },
    { id: `${worldId}_drift_1`, label: 'Apex Drift Zone', kind: 'drift_zone', t: 0.51 },
    { id: `${worldId}_lm_2`, label: landmarkNames[1], kind: 'landmark', t: 0.62 },
    { id: `${worldId}_jump_1`, label: 'Stunt Launch Ramp', kind: 'jump_zone', t: 0.72 },
    { id: `${worldId}_tok_2`, label: 'Velocity Token Beta', kind: 'token', t: 0.81 },
    { id: `${worldId}_event_1`, label: 'Underground Street Meet', kind: 'event_beacon', t: 0.90 },
  ];
}

export class FreeRoamWorldSystem {
  public readonly root = new THREE.Group();
  public readonly points: WorldDiscoveryPoint[] = [];
  private meshes: THREE.Mesh[] = [];
  private geometries: THREE.BufferGeometry[] = [];
  private materials: THREE.Material[] = [];

  constructor(
    worldId: WorldId,
    racingLine: AIRacingLine,
    alreadyDiscovered: string[] = [],
    alreadyTokens: string[] = [],
  ) {
    const landmarkNames = WORLD_LANDMARKS[worldId] ?? WORLD_LANDMARKS.azure_coast;
    const specs: { id: string; label: string; kind: FreeRoamPointKind; t: number; lat: number }[] = [
      { id: `${worldId}_lm_1`, label: landmarkNames[0], kind: 'landmark', t: 0.16, lat: 0.52 },
      { id: `${worldId}_tok_1`, label: 'Velocity Token Alpha', kind: 'token', t: 0.27, lat: -0.45 },
      { id: `${worldId}_trap_1`, label: 'Sector Speed Trap', kind: 'speed_trap', t: 0.39, lat: 0.0 },
      { id: `${worldId}_drift_1`, label: 'Apex Drift Zone', kind: 'drift_zone', t: 0.51, lat: 0.0 },
      { id: `${worldId}_lm_2`, label: landmarkNames[1], kind: 'landmark', t: 0.62, lat: -0.52 },
      { id: `${worldId}_jump_1`, label: 'Stunt Launch Zone', kind: 'jump_zone', t: 0.72, lat: 0.0 },
      { id: `${worldId}_tok_2`, label: 'Velocity Token Beta', kind: 'token', t: 0.81, lat: 0.45 },
      { id: `${worldId}_event_1`, label: 'Underground Street Meet', kind: 'event_beacon', t: 0.90, lat: -0.42 },
    ];

    const beaconGeo = new THREE.CylinderGeometry(0.4, 0.85, 6.5, 12, 1, true);
    const tokenGeo = new THREE.OctahedronGeometry(0.85, 0);
    const trapGeo = new THREE.TorusGeometry(3.8, 0.22, 8, 24, Math.PI);
    const zoneGeo = new THREE.RingGeometry(2.6, 4.2, 24);
    zoneGeo.rotateX(-Math.PI / 2);
    this.geometries.push(beaconGeo, tokenGeo, trapGeo, zoneGeo);

    const count = racingLine.nodes.length;
    const discoveredSet = new Set(alreadyDiscovered);
    const tokenSet = new Set(alreadyTokens);

    for (const sp of specs) {
      const idx = Math.floor(sp.t * count) % count;
      const node = racingLine.getNode(idx);
      const pos = node.position
        .clone()
        .addScaledVector(node.right, sp.lat * racingLine.safeMaxLateral);

      const alreadyDone =
        sp.kind === 'token' ? tokenSet.has(sp.id) : sp.kind === 'landmark' ? discoveredSet.has(sp.id) : false;

      let mesh: THREE.Mesh;
      if (sp.kind === 'token') {
        const mat = new THREE.MeshBasicMaterial({
          color: alreadyDone ? '#475569' : '#F5B942',
          transparent: true,
          opacity: alreadyDone ? 0.25 : 0.9,
        });
        this.materials.push(mat);
        mesh = new THREE.Mesh(tokenGeo, mat);
        mesh.position.set(pos.x, pos.y + 1.35, pos.z);
      } else if (sp.kind === 'speed_trap') {
        const mat = new THREE.MeshBasicMaterial({ color: '#FF6A2B' });
        this.materials.push(mat);
        mesh = new THREE.Mesh(trapGeo, mat);
        mesh.position.set(pos.x, pos.y + 0.1, pos.z);
        mesh.rotation.y = Math.atan2(-node.tangent.x, -node.tangent.z);
      } else if (sp.kind === 'drift_zone' || sp.kind === 'jump_zone') {
        const mat = new THREE.MeshBasicMaterial({
          color: sp.kind === 'drift_zone' ? '#A855F7' : '#F5B942',
          transparent: true,
          opacity: 0.72,
          side: THREE.DoubleSide,
          depthWrite: false,
        });
        this.materials.push(mat);
        mesh = new THREE.Mesh(zoneGeo, mat);
        mesh.position.set(pos.x, pos.y + 0.12, pos.z);
      } else {
        const mat = new THREE.MeshBasicMaterial({
          color: alreadyDone ? '#10B981' : sp.kind === 'event_beacon' ? '#F5B942' : '#00E5FF',
          transparent: true,
          opacity: alreadyDone ? 0.18 : 0.48,
          side: THREE.DoubleSide,
          depthWrite: false,
        });
        this.materials.push(mat);
        mesh = new THREE.Mesh(beaconGeo, mat);
        mesh.position.set(pos.x, pos.y + 3.2, pos.z);
      }

      this.root.add(mesh);
      this.meshes.push(mesh);
      this.points.push({
        id: sp.id,
        label: sp.label,
        kind: sp.kind,
        t: sp.t,
        lateralFraction: sp.lat,
        position: pos,
        triggered: alreadyDone,
      });
    }
  }

  update(
    dt: number,
    playerPos: { x: number; z: number },
    speedKmh: number,
    isDrifting = false,
  ): DiscoveryEvent | null {
    let emitted: DiscoveryEvent | null = null;
    for (let i = 0; i < this.points.length; i++) {
      const pt = this.points[i];
      const mesh = this.meshes[i];
      if (pt.kind === 'token') {
        mesh.rotation.y += dt * 2.1;
      }

      const dx = playerPos.x - pt.position.x;
      const dz = playerPos.z - pt.position.z;
      const radius = pt.kind === 'speed_trap' || pt.kind === 'drift_zone' ? 10.0 : 8.0;
      if (dx * dx + dz * dz <= radius * radius) {
        if (pt.kind === 'speed_trap' && !pt.triggered && speedKmh > 60) {
          pt.triggered = true;
          emitted = {
            id: pt.id,
            label: `${pt.label}: ${Math.round(speedKmh)} KM/H`,
            kind: 'speed_trap',
            credits: Math.round(speedKmh * 6),
            xp: 120,
            reputation: 45,
            speedKmh: Math.round(speedKmh),
          };
        } else if (pt.kind === 'drift_zone' && !pt.triggered && (isDrifting || speedKmh > 55)) {
          pt.triggered = true;
          const mat = mesh.material as THREE.MeshBasicMaterial;
          mat.color.set('#10B981');
          emitted = {
            id: pt.id,
            label: `${pt.label} Cleared!`,
            kind: 'drift_zone',
            credits: isDrifting ? 1800 : 950,
            xp: isDrifting ? 210 : 120,
            reputation: isDrifting ? 90 : 45,
          };
        } else if (pt.kind === 'jump_zone' && !pt.triggered && speedKmh > 95) {
          pt.triggered = true;
          const mat = mesh.material as THREE.MeshBasicMaterial;
          mat.color.set('#10B981');
          emitted = {
            id: pt.id,
            label: `${pt.label}: ${Math.round(speedKmh)} KM/H Launch`,
            kind: 'jump_zone',
            credits: Math.round(speedKmh * 8),
            xp: 160,
            reputation: 65,
            speedKmh: Math.round(speedKmh),
          };
        } else if (!pt.triggered && pt.kind !== 'speed_trap' && pt.kind !== 'drift_zone' && pt.kind !== 'jump_zone') {
          pt.triggered = true;
          const mat = mesh.material as THREE.MeshBasicMaterial;
          mat.color.set('#10B981');
          mat.opacity = 0.22;
          emitted = {
            id: pt.id,
            label:
              pt.kind === 'token'
                ? `Collected ${pt.label}`
                : pt.kind === 'event_beacon'
                  ? `Scouted ${pt.label}`
                  : `Discovered ${pt.label}`,
            kind: pt.kind,
            credits: pt.kind === 'token' ? 1200 : pt.kind === 'event_beacon' ? 1600 : 1500,
            xp: pt.kind === 'token' ? 150 : 180,
            reputation: pt.kind === 'event_beacon' ? 110 : pt.kind === 'token' ? 60 : 75,
          };
        }
      }
    }
    return emitted;
  }

  getNearestGpsTarget(playerPos: { x: number; z: number }): {
    label: string;
    kind: FreeRoamPointKind;
    distanceM: number;
  } | null {
    let best: { label: string; kind: FreeRoamPointKind; distanceM: number } | null = null;
    for (const pt of this.points) {
      if (pt.triggered) continue;
      const dist = Math.round(Math.hypot(pt.position.x - playerPos.x, pt.position.z - playerPos.z));
      if (!best || dist < best.distanceM) {
        best = { label: pt.label, kind: pt.kind, distanceM: dist };
      }
    }
    return best;
  }

  dispose(): void {
    this.geometries.forEach((g) => g.dispose());
    this.materials.forEach((m) => m.dispose());
    this.geometries = [];
    this.materials = [];
    this.meshes = [];
  }
}
