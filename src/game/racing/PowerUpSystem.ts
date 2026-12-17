import * as THREE from 'three';
import { AIRacingLine } from '../ai/AIRacingLine';
import { PowerUpTypeId } from '../core/types';

interface PowerUpOrb {
  type: PowerUpTypeId;
  position: THREE.Vector3;
  mesh: THREE.Mesh;
  respawnTimer: number;
}

const POWERUP_COLORS: Record<PowerUpTypeId, string> = {
  turbo_burst: '#00E5FF',
  grip_pulse: '#10B981',
  draft_charge: '#F5B942',
  temp_shield: '#A855F7',
};

const POWERUP_ORDER: PowerUpTypeId[] = ['turbo_burst', 'grip_pulse', 'draft_charge', 'temp_shield'];

export class PowerUpSystem {
  public readonly root = new THREE.Group();
  private orbs: PowerUpOrb[] = [];
  private orbGeo: THREE.BufferGeometry;
  private materials: THREE.Material[] = [];

  private heldPowerUp: PowerUpTypeId | null = null;
  private activePowerUp: PowerUpTypeId | null = null;
  private activeTimerSec = 0;

  constructor(racingLine: AIRacingLine, orbCount = 8) {
    this.orbGeo = new THREE.IcosahedronGeometry(0.95, 0);
    const nodeCount = racingLine.nodes.length;

    for (let i = 0; i < orbCount; i++) {
      const t = (0.1 + (i / orbCount) * 0.85) % 1;
      const idx = Math.floor(t * nodeCount) % nodeCount;
      const node = racingLine.getNode(idx);
      const lat = ((i % 3) - 1) * Math.min(2.6, racingLine.safeMaxLateral * 0.45);
      const pos = node.position.clone().addScaledVector(node.right, lat);
      const type = POWERUP_ORDER[i % POWERUP_ORDER.length];

      const mat = new THREE.MeshBasicMaterial({
        color: POWERUP_COLORS[type],
        wireframe: false,
      });
      this.materials.push(mat);

      const mesh = new THREE.Mesh(this.orbGeo, mat);
      mesh.position.set(pos.x, pos.y + 1.25, pos.z);
      this.root.add(mesh);

      this.orbs.push({ type, position: pos, mesh, respawnTimer: 0 });
    }
  }

  activateHeld(): boolean {
    if (!this.heldPowerUp) return false;
    this.activePowerUp = this.heldPowerUp;
    this.heldPowerUp = null;
    this.activeTimerSec = this.activePowerUp === 'temp_shield' ? 6.0 : 4.2;
    return true;
  }

  update(dt: number, playerPos: { x: number; z: number }): {
    accelMultiplier: number;
    gripMultiplier: number;
    shielded: boolean;
    held: PowerUpTypeId | null;
    active: PowerUpTypeId | null;
    timerSec: number;
  } {
    if (this.activeTimerSec > 0) {
      this.activeTimerSec = Math.max(0, this.activeTimerSec - dt);
      if (this.activeTimerSec === 0) {
        this.activePowerUp = null;
      }
    }

    for (const orb of this.orbs) {
      if (orb.respawnTimer > 0) {
        orb.respawnTimer = Math.max(0, orb.respawnTimer - dt);
        orb.mesh.visible = orb.respawnTimer === 0;
        continue;
      }

      orb.mesh.rotation.y += dt * 2.5;
      orb.mesh.rotation.x += dt * 1.2;

      const dx = playerPos.x - orb.position.x;
      const dz = playerPos.z - orb.position.z;
      if (dx * dx + dz * dz <= 4.2 * 4.2) {
        if (!this.heldPowerUp) {
          this.heldPowerUp = orb.type;
        } else {
          this.activePowerUp = orb.type;
          this.activeTimerSec = 4.0;
        }
        orb.respawnTimer = 9.0;
        orb.mesh.visible = false;
      }
    }

    const accelMultiplier =
      this.activePowerUp === 'turbo_burst' ? 1.32 : this.activePowerUp === 'draft_charge' ? 1.22 : 1.0;
    const gripMultiplier = this.activePowerUp === 'grip_pulse' ? 1.28 : 1.0;

    return {
      accelMultiplier,
      gripMultiplier,
      shielded: this.activePowerUp === 'temp_shield',
      held: this.heldPowerUp,
      active: this.activePowerUp,
      timerSec: this.activeTimerSec,
    };
  }

  dispose(): void {
    this.orbGeo.dispose();
    this.materials.forEach((m) => m.dispose());
    this.materials = [];
    this.orbs = [];
  }
}
