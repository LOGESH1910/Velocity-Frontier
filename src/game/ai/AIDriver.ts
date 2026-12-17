import * as THREE from 'three';
import { AssetManager } from '../../systems/assets/AssetManager';
import {
  AIDifficulty,
  AIDriverBehaviorState,
  DrivingInputState,
  OpponentRosterEntry,
  VehicleCustomization,
  VehicleRuntimeState,
  VehicleSpec,
} from '../core/types';
import { RacePhysicsWorld } from '../physics/RacePhysicsWorld';
import { VehiclePhysicsController } from '../physics/VehiclePhysicsController';
import { GridSlotPose } from '../racing/RaceGrid';
import { getVehicleById } from '../vehicles/vehicleCatalog';
import { buildVortexXShowcaseModel, VortexXRig } from '../vehicles/VortexXBuilder';
import { AIDecisionSystem, NearbyRacerObservation } from './AIDecisionSystem';
import { AIRacingLine, TrackProjection } from './AIRacingLine';

export class AIDriver {
  public readonly entry: OpponentRosterEntry;
  public readonly spec: VehicleSpec;
  public readonly physics: VehiclePhysicsController;
  public readonly rig: VortexXRig;
  public readonly spawnSlot: GridSlotPose;

  private decisionSystem = new AIDecisionSystem();
  private lastInput: DrivingInputState = { throttle: 0, brake: 0, steer: 0, handbrake: false };
  private state: AIDriverBehaviorState = 'Racing';
  private projection: TrackProjection;
  private minimapXY: [number, number] = [0.5, 0.5];

  private stuckTimerSec = 0;
  private mistakeTimerSec = 0;
  private mistakeCooldownSec = 4;
  private laneHoldTimerSec = 0;
  private preferredLaneOffset: number;
  private elapsedSec = 0;
  private finished = false;
  private readonly seedOffset: number;

  private readonly _posScratch = new THREE.Vector3();
  private readonly _recoverPos = new THREE.Vector3();

  constructor(
    entry: OpponentRosterEntry,
    slot: GridSlotPose,
    racingLine: AIRacingLine,
    sharedWorld: RacePhysicsWorld,
    carbonTex: THREE.Texture,
    treadTex: THREE.Texture,
    assetManager: AssetManager,
    seedIndex: number,
  ) {
    this.entry = entry;
    this.spec = getVehicleById(entry.vehicleId);
    this.spawnSlot = slot;
    this.seedOffset = seedIndex * 1.73;
    this.preferredLaneOffset = slot.lateralOffset * 0.5;

    const customization: VehicleCustomization = {
      paintColor: entry.paintColor,
      finish: entry.finish,
      wheelColor: entry.wheelColor,
      caliperColor: entry.caliperColor,
      underglowEnabled: false,
    };

    this.rig = buildVortexXShowcaseModel(
      this.spec,
      customization,
      carbonTex,
      treadTex,
      assetManager,
      entry.number,
    );
    this.rig.root.position.copy(slot.position);
    this.rig.root.rotation.y = slot.yawRad;

    this.physics = new VehiclePhysicsController(this.spec, { isAI: true });
    this.physics.initInSharedWorld(sharedWorld, slot.position, slot.yawRad);
    this.projection = racingLine.projectPosition(slot.position);
    this.minimapXY = racingLine.normalizePointToMinimap(slot.position.x, slot.position.z);
  }

  resetToGrid(racingLine: AIRacingLine): void {
    this.physics.resetPose(this.spawnSlot.position, this.spawnSlot.yawRad);
    this.rig.root.position.copy(this.spawnSlot.position);
    this.rig.root.rotation.y = this.spawnSlot.yawRad;
    this.lastInput = { throttle: 0, brake: 0, steer: 0, handbrake: false };
    this.state = 'Racing';
    this.stuckTimerSec = 0;
    this.mistakeTimerSec = 0;
    this.mistakeCooldownSec = 3.5 + (this.seedOffset % 4);
    this.laneHoldTimerSec = 0;
    this.preferredLaneOffset = this.spawnSlot.lateralOffset * 0.5;
    this.elapsedSec = 0;
    this.finished = false;
    this.projection = racingLine.projectPosition(this.spawnSlot.position);
    this.minimapXY = racingLine.normalizePointToMinimap(
      this.spawnSlot.position.x,
      this.spawnSlot.position.z,
    );
  }

  setFinished(finished: boolean): void {
    this.finished = finished;
  }

  updateSpatial(racingLine: AIRacingLine): void {
    const rt = this.physics.getRuntimeState();
    this._posScratch.set(rt.position[0], rt.position[1], rt.position[2]);
    this.projection = racingLine.projectPosition(this._posScratch, this.projection.sampleIndex);
    this.minimapXY = racingLine.normalizePointToMinimap(rt.position[0], rt.position[2]);
  }

  evaluateDecision(
    dt: number,
    canDrive: boolean,
    difficulty: AIDifficulty,
    racingLine: AIRacingLine,
    nearbyRacers: NearbyRacerObservation[],
    surfaceHint?: { gripMultiplier: number; brakeMultiplier: number },
  ): DrivingInputState {
    if (!canDrive) {
      this.lastInput = { throttle: 0, brake: 0, steer: 0, handbrake: true };
      return this.lastInput;
    }

    this.elapsedSec += dt;
    const rt = this.physics.getRuntimeState();
    this._posScratch.set(rt.position[0], rt.position[1], rt.position[2]);

    if (!this.finished && rt.speedMps < 2.4) {
      this.stuckTimerSec += dt;
    } else {
      this.stuckTimerSec = Math.max(0, this.stuckTimerSec - dt * 1.5);
    }

    // Subtle progressive human imperfection timer scaling from Easy up to Hard
    if (difficulty !== 'hard' && !this.finished) {
      if (this.mistakeTimerSec > 0) {
        this.mistakeTimerSec = Math.max(0, this.mistakeTimerSec - dt);
      } else {
        this.mistakeCooldownSec -= dt;
        if (this.mistakeCooldownSec <= 0) {
          const interval =
            difficulty === 'easy'
              ? 7.5
              : difficulty === 'easy_medium'
                ? 10.0
                : difficulty === 'medium'
                  ? 13.0
                  : 17.5;
          this.mistakeCooldownSec = interval + ((this.seedOffset * 3.1) % 5);
          this.mistakeTimerSec =
            difficulty === 'easy'
              ? 1.1
              : difficulty === 'easy_medium'
                ? 0.85
                : difficulty === 'medium'
                  ? 0.65
                  : 0.42;
        }
      }
    } else {
      this.mistakeTimerSec = 0;
    }

    const maxSpeedMps = this.physics.getTuning().maxSpeedKmh / 3.6;
    const out = this.decisionSystem.evaluate({
      dt,
      racerId: this.entry.id,
      difficulty,
      profile: this.entry,
      racingLine,
      projection: this.projection,
      vehiclePos: this._posScratch,
      headingRad: rt.headingRad,
      speedMps: rt.speedMps,
      vehicleMaxSpeedMps: maxSpeedMps,
      nearbyRacers,
      finished: this.finished,
      stuckTimerSec: this.stuckTimerSec,
      mistakeTimerSec: this.mistakeTimerSec,
      laneHoldTimerSec: this.laneHoldTimerSec,
      currentPreferredOffset: this.preferredLaneOffset,
      seedOffset: this.seedOffset,
      elapsedSec: this.elapsedSec,
      surfaceHint,
    });

    this.state = out.state;
    this.preferredLaneOffset = out.preferredLaneOffset;
    this.laneHoldTimerSec = out.laneHoldTimerSec;
    this.lastInput = out.input;

    // Hard track respawn if an AI vehicle gets pushed completely over/stuck off-course
    if (out.needsRecovery && !this.finished) {
      const node = racingLine.getNode(this.projection.sampleIndex);
      this._recoverPos.copy(node.position);
      const yaw = Math.atan2(-node.tangent.x, -node.tangent.z);
      this.physics.resetPose(this._recoverPos, yaw);
      this.stuckTimerSec = 0;
    }

    return this.lastInput;
  }

  getLastInput(): DrivingInputState {
    return this.lastInput;
  }

  getBehaviorState(): AIDriverBehaviorState {
    return this.state;
  }

  getProjection(): TrackProjection {
    return this.projection;
  }

  getMinimapXY(): [number, number] {
    return this.minimapXY;
  }

  getRuntimeState(): VehicleRuntimeState {
    return this.physics.getRuntimeState();
  }

  dispose(): void {
    this.physics.dispose();
    this.rig.dispose();
  }
}
