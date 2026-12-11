import RAPIER from '@dimforge/rapier3d-compat';
import { TrimeshInput } from './VehiclePhysicsController';

// Rapier interaction groups bit layout: upper 16 bits = membership, lower 16 bits = filter
export const COLLISION_GROUP_TRACK_MEMBERSHIP = 0x0001;
export const COLLISION_GROUP_VEHICLE_MEMBERSHIP = 0x0002;

export const TRACK_COLLISION_GROUPS =
  (COLLISION_GROUP_TRACK_MEMBERSHIP << 16) | COLLISION_GROUP_VEHICLE_MEMBERSHIP; // 0x00010002
export const VEHICLE_COLLISION_GROUPS =
  (COLLISION_GROUP_VEHICLE_MEMBERSHIP << 16) |
  (COLLISION_GROUP_TRACK_MEMBERSHIP | COLLISION_GROUP_VEHICLE_MEMBERSHIP); // 0x00020003
export const WHEEL_RAY_FILTER_GROUPS =
  (COLLISION_GROUP_VEHICLE_MEMBERSHIP << 16) | COLLISION_GROUP_TRACK_MEMBERSHIP; // 0x00020001 (hits static track only)

export class RacePhysicsWorld {
  private static rapierReady: Promise<void> | null = null;

  public world: RAPIER.World | null = null;
  public readonly fixedDt = 1 / 60;
  private accumulator = 0;

  static ensureRapier(): Promise<void> {
    if (!RacePhysicsWorld.rapierReady) {
      RacePhysicsWorld.rapierReady = RAPIER.init();
    }
    return RacePhysicsWorld.rapierReady;
  }

  async init(roadMesh: TrimeshInput, barrierMesh: TrimeshInput): Promise<void> {
    await RacePhysicsWorld.ensureRapier();
    this.dispose();

    const world = new RAPIER.World({ x: 0, y: -11.5, z: 0 });
    world.timestep = this.fixedDt;
    world.numSolverIterations = 6;

    const roadDesc = RAPIER.ColliderDesc.trimesh(roadMesh.vertices, roadMesh.indices)
      .setFriction(0.05)
      .setRestitution(0.05)
      .setCollisionGroups(TRACK_COLLISION_GROUPS);
    world.createCollider(roadDesc);

    const wallDesc = RAPIER.ColliderDesc.trimesh(barrierMesh.vertices, barrierMesh.indices)
      .setFriction(0.12)
      .setRestitution(0.28)
      .setCollisionGroups(TRACK_COLLISION_GROUPS);
    world.createCollider(wallDesc);

    this.world = world;
    this.accumulator = 0;
    world.step();
  }

  consumeFixedSteps(dt: number, stepCallback: (fixedDt: number) => void): number {
    if (!this.world) return 0;
    this.accumulator = Math.min(0.16, this.accumulator + dt);
    while (this.accumulator >= this.fixedDt) {
      stepCallback(this.fixedDt);
      this.accumulator -= this.fixedDt;
    }
    return this.accumulator / this.fixedDt;
  }

  stepSimulation(): void {
    this.world?.step();
  }

  dispose(): void {
    if (this.world) {
      this.world.free();
      this.world = null;
    }
    this.accumulator = 0;
  }
}
