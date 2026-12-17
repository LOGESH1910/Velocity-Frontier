import RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';
import {
  DrivingInputState,
  DrivingSettings,
  VehicleDamageState,
  VehicleRuntimeState,
  VehicleSpec,
  VehicleTuningConfig,
  VehicleTuningSetup,
  VehicleUpgrades,
} from '../core/types';
import { createDefaultDrivingSettings } from '../../systems/settings/SettingsManager';
import { VortexXRig } from '../vehicles/VortexXBuilder';
import {
  computeCoupledRpm,
  computeEngineTorqueFactor,
  computeSpeedSensitiveSteer,
  createVehicleTuning,
  evaluateAutomaticGear,
  formatGearLabel,
} from './vehicleDynamics';
import {
  EffectiveSurfaceBehavior,
  SURFACE_PROFILES,
} from './SurfacePhysicsManager';
import {
  RacePhysicsWorld,
  TRACK_COLLISION_GROUPS,
  VEHICLE_COLLISION_GROUPS,
  WHEEL_RAY_FILTER_GROUPS,
} from './RacePhysicsWorld';

export interface TrimeshInput {
  vertices: Float32Array;
  indices: Uint32Array;
}

export interface VehiclePhysicsOptions {
  isAI?: boolean;
  drivingSettings?: DrivingSettings;
  upgrades?: VehicleUpgrades;
  tuningSetup?: VehicleTuningSetup;
  damage?: VehicleDamageState;
}

export class VehiclePhysicsController {
  private world: RAPIER.World | null = null;
  private ownsWorld = true;
  private chassisBody: RAPIER.RigidBody | null = null;
  private chassisCollider: RAPIER.Collider | null = null;

  private tuning: VehicleTuningConfig;
  private spec: VehicleSpec;
  private isAI: boolean;
  private drivingSettings: DrivingSettings;

  private accumulator = 0;
  private readonly fixedDt = 1 / 60;

  private prevPos = new THREE.Vector3();
  private currPos = new THREE.Vector3();
  private prevQuat = new THREE.Quaternion();
  private currQuat = new THREE.Quaternion();
  private renderPos = new THREE.Vector3();
  private renderQuat = new THREE.Quaternion();

  // Progressive input & powertrain state
  private throttleEffective = 0;
  private brakeEffective = 0;
  private smoothedSteer = 0;
  private smoothedSteerNorm = 0;
  private gearIndex = 1; // -1 = R, 0 = N, 1..6 = forward gears
  private currentRpm = 1050;
  private shiftTimerSec = 0;
  private rearGripReleaseBlend = 1;
  private overRevTimerSec = 0;
  private engineWarningTimerSec = 0;
  private longAccelMps2 = 0;
  private latAccelMps2 = 0;
  private lastForwardSpeed = 0;
  private lastLateralSpeed = 0;
  private preStepHorizSpeed = 0;
  private surfaceElapsed = 0;
  private visualPitch = 0;
  private visualRoll = 0;
  private wheelSpinAngle = 0;

  // Deliberate reverse gating (prevents accidental reverse on brake)
  private autoReverseArmed = false;
  private wasBrakingBeforeStop = false;
  private pendingGearUp = false;
  private pendingGearDown = false;
  private pendingReverse = false;
  private prevCanDrive = false;
  private powerUpAccelMult = 1.0;
  private powerUpGripMult = 1.0;
  private brakeBias = 0.55; // 0.40 (rear bias) .. 0.70 (front bias)
  private differentialLevel = 0;

  private surfaceBehavior: EffectiveSurfaceBehavior = {
    surface: 'dry_asphalt',
    lateralGripMultiplier: SURFACE_PROFILES.dry_asphalt.lateralGripMultiplier,
    accelTractionMultiplier: SURFACE_PROFILES.dry_asphalt.accelTractionMultiplier,
    brakeMultiplier: SURFACE_PROFILES.dry_asphalt.brakeMultiplier,
    steerResponseMultiplier: SURFACE_PROFILES.dry_asphalt.steerResponseMultiplier,
    rollingDragExtra: SURFACE_PROFILES.dry_asphalt.rollingDragExtra,
    driftThresholdScale: SURFACE_PROFILES.dry_asphalt.driftThresholdScale,
    bumpAmplitudeM: SURFACE_PROFILES.dry_asphalt.bumpAmplitudeM,
    bumpFrequencyHz: SURFACE_PROFILES.dry_asphalt.bumpFrequencyHz,
    sprayColor: SURFACE_PROFILES.dry_asphalt.sprayColor,
    particleKickupRate: SURFACE_PROFILES.dry_asphalt.particleKickupRate,
  };

  // Scratch vectors (zero per-frame allocations)
  private readonly _fwd = new THREE.Vector3();
  private readonly _right = new THREE.Vector3();
  private readonly _up = new THREE.Vector3();
  private readonly _vel = new THREE.Vector3();
  private readonly _wheelWorld = new THREE.Vector3();
  private readonly _rayDown = new THREE.Vector3();
  private readonly _quatScratch = new THREE.Quaternion();
  private readonly _posScratch = new THREE.Vector3();
  private readonly _targetUp = new THREE.Vector3();
  private readonly _uprightTorque = new THREE.Vector3();

  private runtime: VehicleRuntimeState;

  constructor(spec: VehicleSpec, options?: VehiclePhysicsOptions) {
    this.spec = spec;
    this.tuning = createVehicleTuning(
      spec,
      options?.upgrades,
      options?.tuningSetup,
      options?.damage,
    );
    this.isAI = Boolean(options?.isAI);
    this.brakeBias = options?.tuningSetup?.brakeBias ?? 0.55;
    this.differentialLevel = options?.upgrades?.differential ?? 0;
    this.drivingSettings = options?.drivingSettings
      ? {
          ...options.drivingSettings,
          assists: { ...options.drivingSettings.assists },
        }
      : createDefaultDrivingSettings();

    this.runtime = {
      speedKmh: 0,
      speedMps: 0,
      forwardSpeedMps: 0,
      rpm: this.tuning.idleRpm,
      gear: 'N',
      gearIndex: 0,
      transmissionMode: this.drivingSettings.transmission,
      isReversing: false,
      isDrifting: false,
      driftSlipRatio: 0,
      rearSlipRatio: 0,
      throttle: 0,
      brake: 0,
      throttleEffective: 0,
      brakeEffective: 0,
      handbrakeActive: false,
      steerAngle: 0,
      groundedWheels: 4,
      suspensionCompression: [0.3, 0.3, 0.3, 0.3],
      wheelSpinAngle: 0,
      collisionImpulse: 0,
      position: [0, 0, 0],
      headingRad: 0,
      surfaceType: 'dry_asphalt',
      absActive: false,
      tcsActive: false,
      escActive: false,
      steeringAssistActive: false,
      wheelLockRatio: 0,
      shiftIndicator: 'none',
      engineWarning: false,
      weightTransferPitch: 0,
      weightTransferRoll: 0,
      redlineRpm: this.tuning.redlineRpm,
      maxRpm: this.tuning.maxRpm,
    };
  }

  setDrivingSettings(settings: DrivingSettings): void {
    const prevTransmission = this.drivingSettings.transmission;
    this.drivingSettings = {
      ...settings,
      assists: { ...settings.assists },
    };
    this.runtime.transmissionMode = this.isAI ? 'automatic' : this.drivingSettings.transmission;
    if (prevTransmission !== this.drivingSettings.transmission && !this.isAI) {
      if (this.drivingSettings.transmission === 'manual' && this.gearIndex === 0 && this.runtime.forwardSpeedMps >= -0.5) {
        this.gearIndex = 1;
      }
    }
  }

  applyBuildConfig(
    upgrades?: VehicleUpgrades | null,
    setup?: VehicleTuningSetup | null,
    damage?: VehicleDamageState | null,
  ): void {
    this.tuning = createVehicleTuning(this.spec, upgrades, setup, damage);
    this.brakeBias = setup?.brakeBias ?? 0.55;
    this.differentialLevel = upgrades?.differential ?? 0;
  }

  private getRideHeight(): number {
    return Math.max(0.46, Math.min(0.76, 0.22 + this.tuning.suspensionRestLength));
  }

  setPowerUpModifiers(accelMultiplier: number, gripMultiplier: number): void {
    this.powerUpAccelMult = Math.max(0.8, Math.min(1.65, accelMultiplier));
    this.powerUpGripMult = Math.max(0.8, Math.min(1.65, gripMultiplier));
  }

  getDrivingSettings(): DrivingSettings {
    return {
      ...this.drivingSettings,
      assists: { ...this.drivingSettings.assists },
    };
  }

  setSurfaceBehavior(behavior: EffectiveSurfaceBehavior): void {
    this.surfaceBehavior = behavior;
    this.runtime.surfaceType = behavior.surface;
  }

  getSurfaceBehavior(): EffectiveSurfaceBehavior {
    return this.surfaceBehavior;
  }

  async init(
    roadMesh: TrimeshInput,
    barrierMesh: TrimeshInput,
    spawnPosition: THREE.Vector3,
    spawnYawRad: number,
  ): Promise<void> {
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

    this.ownsWorld = true;
    this.createVehicleBodyInWorld(world, spawnPosition, spawnYawRad);
    world.step();
    this.syncInitialTransforms(spawnYawRad);
  }

  initInSharedWorld(
    sharedWorld: RacePhysicsWorld,
    spawnPosition: THREE.Vector3,
    spawnYawRad: number,
  ): void {
    this.dispose();
    if (!sharedWorld.world) return;
    this.ownsWorld = false;
    this.createVehicleBodyInWorld(sharedWorld.world, spawnPosition, spawnYawRad);
    this.syncInitialTransforms(spawnYawRad);
  }

  private createVehicleBodyInWorld(
    world: RAPIER.World,
    spawnPosition: THREE.Vector3,
    spawnYawRad: number,
  ): void {
    const rideHeight = this.getRideHeight();
    const spawnQuat = new THREE.Quaternion().setFromAxisAngle(
      new THREE.Vector3(0, 1, 0),
      spawnYawRad,
    );
    const bodyDesc = RAPIER.RigidBodyDesc.dynamic()
      .setTranslation(spawnPosition.x, spawnPosition.y + rideHeight, spawnPosition.z)
      .setRotation({ x: spawnQuat.x, y: spawnQuat.y, z: spawnQuat.z, w: spawnQuat.w })
      .setLinearDamping(0.04)
      .setAngularDamping(4.0)
      .setCcdEnabled(true);

    const chassisBody = world.createRigidBody(bodyDesc);
    const colliderDesc = RAPIER.ColliderDesc.roundCuboid(0.84, 0.24, 2.02, 0.08)
      .setMass(this.tuning.massKg)
      .setFriction(0.04)
      .setRestitution(0.24)
      .setCollisionGroups(VEHICLE_COLLISION_GROUPS);
    const chassisCollider = world.createCollider(colliderDesc, chassisBody);

    this.world = world;
    this.chassisBody = chassisBody;
    this.chassisCollider = chassisCollider;
  }

  private resetDynamicState(): void {
    this.throttleEffective = 0;
    this.brakeEffective = 0;
    this.smoothedSteer = 0;
    this.smoothedSteerNorm = 0;
    this.gearIndex = 0;
    this.currentRpm = this.tuning.idleRpm;
    this.shiftTimerSec = 0;
    this.rearGripReleaseBlend = 1;
    this.overRevTimerSec = 0;
    this.engineWarningTimerSec = 0;
    this.longAccelMps2 = 0;
    this.latAccelMps2 = 0;
    this.lastForwardSpeed = 0;
    this.lastLateralSpeed = 0;
    this.visualPitch = 0;
    this.visualRoll = 0;
    this.autoReverseArmed = false;
    this.wasBrakingBeforeStop = false;
    this.pendingGearUp = false;
    this.pendingGearDown = false;
    this.pendingReverse = false;
    this.prevCanDrive = false;
  }

  private syncInitialTransforms(spawnYawRad: number): void {
    if (!this.chassisBody) return;
    const startT = this.chassisBody.translation();
    const startR = this.chassisBody.rotation();
    this.prevPos.set(startT.x, startT.y, startT.z);
    this.currPos.copy(this.prevPos);
    this.prevQuat.set(startR.x, startR.y, startR.z, startR.w);
    this.currQuat.copy(this.prevQuat);
    this.renderPos.copy(this.currPos);
    this.renderQuat.copy(this.currQuat);
    this.accumulator = 0;
    this.resetDynamicState();
    this.runtime = {
      ...this.runtime,
      speedKmh: 0,
      speedMps: 0,
      forwardSpeedMps: 0,
      rpm: this.tuning.idleRpm,
      gear: 'N',
      gearIndex: 0,
      transmissionMode: this.isAI ? 'automatic' : this.drivingSettings.transmission,
      isReversing: false,
      isDrifting: false,
      driftSlipRatio: 0,
      rearSlipRatio: 0,
      throttle: 0,
      brake: 0,
      throttleEffective: 0,
      brakeEffective: 0,
      handbrakeActive: false,
      steerAngle: 0,
      collisionImpulse: 0,
      position: [startT.x, startT.y, startT.z],
      headingRad: spawnYawRad,
      absActive: false,
      tcsActive: false,
      escActive: false,
      steeringAssistActive: false,
      wheelLockRatio: 0,
      shiftIndicator: 'none',
      engineWarning: false,
      weightTransferPitch: 0,
      weightTransferRoll: 0,
    };
  }

  resetPose(spawnPosition: THREE.Vector3, spawnYawRad: number): void {
    if (!this.chassisBody) return;
    const rideHeight = this.getRideHeight();
    const q = this._quatScratch.setFromAxisAngle(new THREE.Vector3(0, 1, 0), spawnYawRad);
    this.chassisBody.setTranslation(
      { x: spawnPosition.x, y: spawnPosition.y + rideHeight, z: spawnPosition.z },
      true,
    );
    this.chassisBody.setRotation({ x: q.x, y: q.y, z: q.z, w: q.w }, true);
    this.chassisBody.setLinvel({ x: 0, y: 0, z: 0 }, true);
    this.chassisBody.setAngvel({ x: 0, y: 0, z: 0 }, true);
    this.prevPos.set(spawnPosition.x, spawnPosition.y + rideHeight, spawnPosition.z);
    this.currPos.copy(this.prevPos);
    this.prevQuat.copy(q);
    this.currQuat.copy(q);
    this.renderPos.copy(this.currPos);
    this.renderQuat.copy(this.currQuat);
    this.resetDynamicState();
    this.runtime.speedKmh = 0;
    this.runtime.speedMps = 0;
    this.runtime.forwardSpeedMps = 0;
    this.runtime.rpm = this.tuning.idleRpm;
    this.runtime.gear = 'N';
    this.runtime.gearIndex = 0;
    this.runtime.isReversing = false;
    this.runtime.isDrifting = false;
    this.runtime.collisionImpulse = 0;
    this.runtime.position = [this.currPos.x, this.currPos.y, this.currPos.z];
    this.runtime.headingRad = spawnYawRad;
  }

  step(
    dt: number,
    input: DrivingInputState,
    rig: VortexXRig | null,
    canDrive: boolean,
  ): VehicleRuntimeState {
    if (!this.world || !this.chassisBody) return this.runtime;

    const effectiveInput: DrivingInputState = canDrive
      ? input
      : { throttle: 0, brake: 0, steer: 0, handbrake: true };

    if (!this.prevCanDrive && canDrive && !this.isAI) {
      if (this.drivingSettings.transmission === 'manual' && this.gearIndex === 0) {
        this.gearIndex = 1;
      }
    }
    this.prevCanDrive = canDrive;

    // Latch discrete frame-level gear/reverse pulses across substeps
    if (effectiveInput.gearUpPressed) this.pendingGearUp = true;
    if (effectiveInput.gearDownPressed) this.pendingGearDown = true;
    if (effectiveInput.reverseRequested) this.pendingReverse = true;

    this.accumulator = Math.min(0.16, this.accumulator + dt);
    let maxImpulse = 0;

    while (this.accumulator >= this.fixedDt) {
      this.prepareFixedSubstep(this.fixedDt, effectiveInput);
      this.world.step();
      const impulse = this.finalizeFixedSubstep(this.fixedDt, effectiveInput);
      if (impulse > maxImpulse) maxImpulse = impulse;
      this.accumulator -= this.fixedDt;
    }

    const alpha = this.accumulator / this.fixedDt;
    this.applyVisualInterpolation(dt, alpha, effectiveInput, rig);
    this.runtime.collisionImpulse = maxImpulse;
    return { ...this.runtime };
  }

  /** Called by RaceScene when an input pulse arrives outside step() */
  queueDiscreteInput(input: DrivingInputState, canDrive: boolean): void {
    if (!this.prevCanDrive && canDrive && !this.isAI) {
      if (this.drivingSettings.transmission === 'manual' && this.gearIndex === 0) {
        this.gearIndex = 1;
      }
    }
    this.prevCanDrive = canDrive;
    if (!canDrive) return;
    if (input.gearUpPressed) this.pendingGearUp = true;
    if (input.gearDownPressed) this.pendingGearDown = true;
    if (input.reverseRequested) this.pendingReverse = true;
  }

  /** Called by RaceScene before sharedWorld.stepSimulation() */
  prepareFixedSubstep(dt: number, input: DrivingInputState): void {
    if (!this.world || !this.chassisBody) return;

    this.prevPos.copy(this.currPos);
    this.prevQuat.copy(this.currQuat);

    const world = this.world;
    const body = this.chassisBody;

    const t = body.translation();
    const r = body.rotation();
    this._quatScratch.set(r.x, r.y, r.z, r.w);
    this._posScratch.set(t.x, t.y, t.z);

    // Vehicle local axes (-Z is forward on VortexXBuilder)
    this._fwd.set(0, 0, -1).applyQuaternion(this._quatScratch).normalize();
    this._right.set(1, 0, 0).applyQuaternion(this._quatScratch).normalize();
    this._up.set(0, 1, 0).applyQuaternion(this._quatScratch).normalize();
    this._rayDown.copy(this._up).negate();

    const lv = body.linvel();
    this._vel.set(lv.x, lv.y, lv.z);
    const forwardSpeed = this._vel.dot(this._fwd);
    const lateralSpeed = this._vel.dot(this._right);
    const speedMps = this._vel.length();
    const speedKmh = speedMps * 3.6;

    const rideHeight = this.getRideHeight();
    const wheelOffsets: [number, number, number][] = [
      [-0.86, 0.0, -1.36],
      [0.86, 0.0, -1.36],
      [-0.86, 0.0, 1.36],
      [0.86, 0.0, 1.36],
    ];
    let grounded = 0;
    let groundYSum = 0;
    let frontGroundYSum = 0;
    let frontHits = 0;
    let rearGroundYSum = 0;
    let rearHits = 0;
    const compressions: [number, number, number, number] = [0, 0, 0, 0];
    const rayMax = rideHeight + 0.55;

    for (let i = 0; i < 4; i++) {
      const [wx, wy, wz] = wheelOffsets[i];
      this._wheelWorld.set(wx, wy, wz).applyQuaternion(this._quatScratch).add(this._posScratch);
      const ray = new RAPIER.Ray(
        { x: this._wheelWorld.x, y: this._wheelWorld.y, z: this._wheelWorld.z },
        { x: this._rayDown.x, y: this._rayDown.y, z: this._rayDown.z },
      );
      const hit = world.castRay(
        ray,
        rayMax,
        true,
        undefined,
        WHEEL_RAY_FILTER_GROUPS,
        this.chassisCollider ?? undefined,
      );
      if (hit) {
        grounded++;
        const hitY = this._wheelWorld.y + this._rayDown.y * hit.timeOfImpact;
        groundYSum += hitY;
        if (i < 2) {
          frontGroundYSum += hitY;
          frontHits++;
        } else {
          rearGroundYSum += hitY;
          rearHits++;
        }
        const comp = Math.max(0, Math.min(1, (rideHeight + 0.16 - hit.timeOfImpact) / 0.36));
        compressions[i] = comp;
      }
    }

    const isGrounded = grounded >= 2;
    const surf = this.surfaceBehavior;
    this.surfaceElapsed += dt;

    const assists = this.isAI
      ? {
          abs: true,
          tractionControl: true,
          stabilityControl: true,
          steeringAssist: false,
          racingLineAssist: false,
        }
      : this.drivingSettings.assists;
    const throttleSens = this.isAI ? 1.0 : this.drivingSettings.throttleSensitivity;
    const brakeSens = this.isAI ? 1.0 : this.drivingSettings.brakeSensitivity;
    const steerSens = this.isAI ? 1.0 : this.drivingSettings.steeringSensitivity;
    const transmissionMode = this.isAI ? 'automatic' : this.drivingSettings.transmission;

    // 1. Progressive Throttle & Brake smoothing (key taps ramp smoothly; analog triggers track cleanly)
    const rawThrottle = THREE.MathUtils.clamp(input.throttle, 0, 1);
    const rawBrake = THREE.MathUtils.clamp(input.brake, 0, 1);

    const throttleUpRate = (input.isAnalogThrottle ? 14.0 : 3.4) * throttleSens;
    const throttleDownRate = 7.5;
    const throttleRate = rawThrottle >= this.throttleEffective ? throttleUpRate : throttleDownRate;
    this.throttleEffective = THREE.MathUtils.lerp(
      this.throttleEffective,
      rawThrottle,
      1 - Math.exp(-throttleRate * dt),
    );
    if (this.throttleEffective < 0.005 && rawThrottle === 0) this.throttleEffective = 0;

    const brakeUpRate = (input.isAnalogBrake ? 15.0 : 4.6) * brakeSens;
    const brakeDownRate = 9.0;
    const brakeRate = rawBrake >= this.brakeEffective ? brakeUpRate : brakeDownRate;
    this.brakeEffective = THREE.MathUtils.lerp(
      this.brakeEffective,
      rawBrake,
      1 - Math.exp(-brakeRate * dt),
    );
    if (this.brakeEffective < 0.005 && rawBrake === 0) this.brakeEffective = 0;

    // 2. Reverse gating & Transmission control
    const almostStationary = Math.abs(forwardSpeed) < 1.15;

    // Track whether player was holding brake while slowing down to avoid accidental reverse
    if (forwardSpeed >= 1.15 && rawBrake > 0.08) {
      this.wasBrakingBeforeStop = true;
      this.autoReverseArmed = false;
    } else if (almostStationary && rawBrake <= 0.04) {
      // Player released brake while stopped -> deliberate next brake press can engage reverse in Auto
      this.wasBrakingBeforeStop = false;
      this.autoReverseArmed = true;
    } else if (forwardSpeed >= 1.8) {
      this.wasBrakingBeforeStop = false;
      this.autoReverseArmed = false;
    }

    if (this.shiftTimerSec > 0) {
      this.shiftTimerSec = Math.max(0, this.shiftTimerSec - dt);
    }

    // Consume discrete gear shifts
    const gearUpPulse = this.pendingGearUp || Boolean(input.gearUpPressed);
    const gearDownPulse = this.pendingGearDown || Boolean(input.gearDownPressed);
    const reversePulse = this.pendingReverse || Boolean(input.reverseRequested);
    this.pendingGearUp = false;
    this.pendingGearDown = false;
    this.pendingReverse = false;

    if (transmissionMode === 'manual') {
      if (gearUpPulse) {
        if (this.gearIndex < 6) {
          if (this.gearIndex === -1 && forwardSpeed < -1.5) {
            // Only shift out of R to N smoothly at low speed
            this.gearIndex = 0;
          } else {
            this.gearIndex += 1;
            this.shiftTimerSec = 0.095;
          }
        }
      }
      if (gearDownPulse) {
        if (this.gearIndex > 1) {
          this.gearIndex -= 1;
          this.shiftTimerSec = 0.085;
        } else if (this.gearIndex === 1) {
          this.gearIndex = 0; // Neutral
          this.shiftTimerSec = 0.06;
        } else if (this.gearIndex === 0 && forwardSpeed < 2.2) {
          // Reverse only selectable when nearly stationary
          this.gearIndex = -1;
          this.shiftTimerSec = 0.08;
        }
      }
      if (reversePulse && almostStationary) {
        this.gearIndex = this.gearIndex === -1 ? 1 : -1;
      }
      // Manual safety: pressing brake NEVER shifts into reverse!
    } else {
      // Automatic transmission
      if (reversePulse && almostStationary) {
        this.gearIndex = this.gearIndex === -1 ? 1 : -1;
      } else if (gearDownPulse && almostStationary) {
        this.gearIndex = -1;
      } else if (gearUpPulse && this.gearIndex <= 0) {
        this.gearIndex = 1;
      }

      if (this.gearIndex === -1) {
        // Exit reverse cleanly if player accelerates forward or presses throttle when stopped/slow
        if (rawThrottle > 0.12 && forwardSpeed > -1.2) {
          this.gearIndex = 1;
          this.autoReverseArmed = false;
        }
      } else {
        // Only enter Reverse in Auto if nearly stationary AND deliberately requested or armed after brake release
        const deliberateAutoReverse =
          almostStationary &&
          !input.handbrake &&
          rawThrottle <= 0.05 &&
          ((this.autoReverseArmed && !this.wasBrakingBeforeStop && rawBrake > 0.25) ||
            (gearDownPulse && almostStationary));

        if (deliberateAutoReverse) {
          this.gearIndex = -1;
        } else {
          const prevGear = this.gearIndex;
          const nextAutoGear = evaluateAutomaticGear(
            this.gearIndex,
            this.currentRpm,
            forwardSpeed,
            this.throttleEffective,
            false,
            this.tuning,
          );
          if (nextAutoGear !== prevGear) {
            this.gearIndex = nextAutoGear;
            if (prevGear > 0 && nextAutoGear > prevGear) {
              this.shiftTimerSec = 0.095;
            }
          }
        }
      }
    }

    const inReverseGear = this.gearIndex === -1;

    // 3. Speed-sensitive steering with progressive rate limit & self-aligning return-to-center
    const rawSteerInput = THREE.MathUtils.clamp(input.steer, -1, 1);
    const speedRatio = Math.min(1, Math.abs(forwardSpeed) / (this.tuning.maxSpeedKmh / 3.6));
    const steerInRate = (input.isAnalogSteer ? 16.0 : THREE.MathUtils.lerp(10.5, 4.4, speedRatio)) * steerSens;
    const returnToCenterRate = THREE.MathUtils.lerp(8.5, 14.5, speedRatio);
    const steerLerpRate = Math.abs(rawSteerInput) < 0.04 ? returnToCenterRate : steerInRate;
    this.smoothedSteerNorm = THREE.MathUtils.lerp(
      this.smoothedSteerNorm,
      rawSteerInput,
      1 - Math.exp(-steerLerpRate * dt),
    );
    if (Math.abs(rawSteerInput) < 0.01 && Math.abs(this.smoothedSteerNorm) < 0.005) {
      this.smoothedSteerNorm = 0;
    }

    const baseTargetSteer = computeSpeedSensitiveSteer(
      this.smoothedSteerNorm,
      forwardSpeed,
      this.tuning,
      1.0,
    );

    // Steering assist: countersteer blending when sliding + gentle high-speed smoothing
    let steeringAssistActive = false;
    let assistSteerOffset = 0;
    if (assists.steeringAssist && isGrounded && speedKmh > 35) {
      const slipAngle = Math.atan2(lateralSpeed, Math.max(5, Math.abs(forwardSpeed)));
      if (Math.abs(slipAngle) > 0.11) {
        steeringAssistActive = true;
        // Positive lateralSpeed means sliding right -> countersteer left (+1 in our coordinate system? Let's verify sign!)
        // In prepareFixedSubstep: +1 steer -> +yaw (left turn, rotates -Z toward -X).
        // If car noses left while velocity goes right (+right = +lateralSpeed), countersteering right (-steer) aligns nose with velocity!
        assistSteerOffset = THREE.MathUtils.clamp(-slipAngle * 0.38, -0.18, 0.18);
      }
    }

    const targetSteer = baseTargetSteer * surf.steerResponseMultiplier + assistSteerOffset;
    this.smoothedSteer = THREE.MathUtils.lerp(
      this.smoothedSteer,
      THREE.MathUtils.clamp(targetSteer, -this.tuning.steerMaxRad, this.tuning.steerMaxRad),
      1 - Math.exp(-16 * dt),
    );

    // 4. Longitudinal Dynamics: Engine Torque, Gearing, Engine Braking, Progressive Braking, ABS, TCS
    let accelX = 0;
    let accelY = 0;
    let accelZ = 0;
    let absActive = false;
    let tcsActive = false;
    let escActive = false;
    let wheelLockRatio = 0;
    let rearSlipRatio = 0;

    // Aerodynamic downforce increases normal load & grip at high speed
    const downforceNorm = 1 + Math.min(0.45, (speedMps * speedMps * this.tuning.downforceFactor) / 14000);
    const maxSpeedMps = this.tuning.maxSpeedKmh / 3.6;

    // Weight transfer from previous substep longitudinal & lateral accelerations
    const weightTransferPitch = THREE.MathUtils.clamp(-this.longAccelMps2 / 14.0, -0.45, 0.45);
    const weightTransferRoll = THREE.MathUtils.clamp(this.latAccelMps2 / 14.0, -0.45, 0.45);

    if (isGrounded) {
      let driveAccel = 0;
      const tractionLimitAccel =
        (this.tuning.drivetrain === 'RWD' ? 11.4 : 12.8) *
        surf.accelTractionMultiplier *
        downforceNorm *
        this.powerUpAccelMult *
        this.powerUpGripMult;
      const brakeTractionLimit = (this.tuning.brakeForce / this.tuning.massKg) * surf.brakeMultiplier * downforceNorm;

      // Determine active throttle vs brake intents
      // In Manual mode: in Reverse gear, throttle drives backward & brake slows down!
      // In Auto mode: in Reverse gear, either brake (from standstill armed) or throttle? In Auto if gear === -1, holding brake drives backward up to reverse max, or throttle shifts back to 1.
      const shiftCut = this.shiftTimerSec > 0 ? 0.25 : 1.0;

      if (input.handbrake && this.throttleEffective <= 0.04 && Math.abs(forwardSpeed) <= 1.2) {
        // Holding handbrake stationary
        driveAccel = -forwardSpeed * 14.0;
      } else if (inReverseGear) {
        const revDriveInput =
          transmissionMode === 'manual'
            ? this.throttleEffective
            : Math.max(this.brakeEffective, this.throttleEffective);
        const revBrakeInput = transmissionMode === 'manual' ? this.brakeEffective : 0;

        if (revBrakeInput > 0.04 && forwardSpeed < -0.2) {
          driveAccel = (this.tuning.brakeForce / this.tuning.massKg) * revBrakeInput * surf.brakeMultiplier;
        } else if (revDriveInput > 0.02 && forwardSpeed > -22.5) {
          const torqueFactor = computeEngineTorqueFactor(this.currentRpm, this.tuning.drivetrain, this.tuning);
          const revMaxAccel = (this.tuning.reverseForce / this.tuning.massKg) * revDriveInput * torqueFactor;
          driveAccel = -revMaxAccel * surf.accelTractionMultiplier;
        } else {
          driveAccel = -forwardSpeed * 1.4;
        }
      } else {
        // Forward gears 1..6 or Neutral (0)
        // Foot braking ALWAYS takes priority over throttle and NEVER activates reverse
        if (this.brakeEffective > 0.03 && forwardSpeed > 0.08) {
          const requestedBrake =
            (this.tuning.brakeForce / this.tuning.massKg) *
            this.brakeEffective *
            surf.brakeMultiplier *
            downforceNorm;

          const surfaceGripLimit = 12.8 * surf.brakeMultiplier * downforceNorm;
          if (requestedBrake > surfaceGripLimit) {
            if (assists.abs) {
              absActive = true;
              // ABS modulates right near peak traction
              driveAccel = -surfaceGripLimit * (0.95 + 0.04 * Math.sin(this.surfaceElapsed * 38));
              wheelLockRatio = 0.15;
            } else {
              // Wheel lockup: excessive brake pressure reduces stopping power & steering grip
              const excessRatio = Math.min(1, (requestedBrake - surfaceGripLimit) / Math.max(1, surfaceGripLimit));
              wheelLockRatio = Math.min(1, 0.35 + excessRatio * 0.65);
              driveAccel = -surfaceGripLimit * (1 - 0.28 * excessRatio);
            }
          } else {
            driveAccel = -Math.min(brakeTractionLimit, requestedBrake);
          }
        } else if (this.brakeEffective > 0.03 && forwardSpeed <= 0.08) {
          // Hold stationary at 0 km/h when foot brake is held
          driveAccel = -forwardSpeed * 14.0;
        } else if (this.gearIndex > 0 && this.throttleEffective > 0.02) {
          // Forward acceleration scaled by gear ratio, RPM torque curve, and progressive throttle
          const gearIdx = Math.max(0, Math.min(5, this.gearIndex - 1));
          const gearRatio = this.tuning.gearRatios[gearIdx];
          const gearMultiplier = gearRatio / this.tuning.gearRatios[2]; // 3rd gear ~1.0, 1st ~2.06, 6th ~0.48
          const torqueFactor = computeEngineTorqueFactor(
            this.currentRpm,
            this.tuning.drivetrain,
            this.tuning,
          );

          // Prevent exceeding vehicle top speed cleanly
          const topSpeedTaper = forwardSpeed > maxSpeedMps * 0.96
            ? Math.max(0, 1 - (forwardSpeed - maxSpeedMps * 0.96) / (maxSpeedMps * 0.06))
            : 1;

          const rawDriveAccel =
            (this.tuning.peakAccelForce / this.tuning.massKg) *
            this.throttleEffective *
            torqueFactor *
            gearMultiplier *
            shiftCut *
            topSpeedTaper *
            this.powerUpAccelMult;

          // Tire traction / Wheelspin / Traction Control (TCS)
          const rwdRearLoad = this.tuning.drivetrain === 'RWD' ? Math.max(0.75, 1 - weightTransferPitch * 0.25) : 1.0;
          const surfaceTractionCap = tractionLimitAccel * rwdRearLoad;

          if (rawDriveAccel > surfaceTractionCap) {
            if (assists.tractionControl) {
              tcsActive = true;
              driveAccel = surfaceTractionCap * 0.96;
              rearSlipRatio = Math.max(rearSlipRatio, 0.14);
            } else {
              // Excess torque breaks rear traction slightly -> wheelspin & oversteer tendency
              const wheelspinExcess = Math.min(1, (rawDriveAccel - surfaceTractionCap) / surfaceTractionCap);
              rearSlipRatio = Math.min(1, wheelspinExcess * 0.85);
              driveAccel = surfaceTractionCap * (1 - 0.14 * wheelspinExcess);
            }
          } else {
            driveAccel = rawDriveAccel;
          }
        } else if (this.gearIndex > 0) {
          // Off-throttle engine braking proportional to RPM and gear ratio
          const gearRatio = this.tuning.gearRatios[Math.max(0, Math.min(5, this.gearIndex - 1))];
          const rpmNorm = this.currentRpm / this.tuning.redlineRpm;
          const engineBrake =
            this.tuning.engineBrakeFactor * rpmNorm * (gearRatio / 1.45) * (forwardSpeed > 0.5 ? 1 : 0);
          driveAccel = -engineBrake - forwardSpeed * (0.14 + surf.rollingDragExtra * 0.42);
        } else {
          // Neutral coasting: only rolling resistance + aero drag (zero engine braking)
          driveAccel = -forwardSpeed * (0.09 + surf.rollingDragExtra * 0.35);
        }
      }

      // Independent Handbrake: rear-wheel braking + rear lateral grip release
      if (input.handbrake) {
        this.rearGripReleaseBlend = THREE.MathUtils.lerp(
          this.rearGripReleaseBlend,
          0.26,
          1 - Math.exp(-18 * dt),
        );
        if (Math.abs(forwardSpeed) > 0.6) {
          driveAccel -= Math.sign(forwardSpeed) * 7.8 * surf.brakeMultiplier;
        }
      } else {
        this.rearGripReleaseBlend = THREE.MathUtils.lerp(
          this.rearGripReleaseBlend,
          1.0,
          1 - Math.exp(-8.5 * dt),
        );
      }

      // Calibrated Aerodynamic Drag so top speed naturally stabilizes near tuning.maxSpeedKmh
      const aeroCoeff = 0.00145 * (348 / Math.max(200, this.tuning.maxSpeedKmh));
      const aeroDrag = aeroCoeff * forwardSpeed * Math.abs(forwardSpeed);
      const looseSurfaceDrag = surf.rollingDragExtra * Math.abs(forwardSpeed) * 0.12 * Math.sign(forwardSpeed);
      driveAccel -= aeroDrag + looseSurfaceDrag;

      // 5. Lateral Grip, Drift Behavior, Weight Transfer, Driving Mode & Stability Control (ESC)
      const preset = this.isAI ? 'sport' : this.drivingSettings.drivingPreset;
      const presetGripScale =
        preset === 'arcade' || preset === 'easy' ? 1.08 : preset === 'simulation' ? 0.94 : 1.0;
      const presetDriftScale =
        preset === 'arcade' || preset === 'easy' ? 0.88 : preset === 'simulation' ? 0.92 : 1.0;

      const driftLateralThresh = 4.9 * surf.driftThresholdScale * presetDriftScale;
      const drifting =
        (input.handbrake && speedKmh > 26) ||
        (Math.abs(lateralSpeed) > driftLateralThresh && speedKmh > 38) ||
        (rearSlipRatio > 0.45 && Math.abs(this.smoothedSteerNorm) > 0.35 && speedKmh > 32);

      // Weight transfer, differential lock, & wheel lock modulate effective lateral grip cleanly
      const lockGripPenalty = 1 - wheelLockRatio * 0.38;
      const diffCornerExitBoost =
        this.throttleEffective > 0.2 ? 1 + this.differentialLevel * 0.025 : 1.0;
      const baseGrip = drifting ? this.tuning.driftLateralGrip : this.tuning.lateralGrip;
      const rearGripFactor = Math.max(0.28, this.rearGripReleaseBlend * (1 - rearSlipRatio * 0.35));
      const effectiveGrip =
        baseGrip *
        surf.lateralGripMultiplier *
        presetGripScale *
        downforceNorm *
        this.powerUpGripMult *
        diffCornerExitBoost *
        lockGripPenalty *
        (0.52 + 0.48 * rearGripFactor);

      const latCorrection = -lateralSpeed * effectiveGrip;

      const bumpOsc =
        surf.bumpAmplitudeM > 0 && speedMps > 2
          ? Math.sin(this.surfaceElapsed * surf.bumpFrequencyHz * Math.min(2.2, speedMps / 20)) *
            surf.bumpAmplitudeM *
            Math.min(1, speedMps / 25)
          : 0;
      const avgGroundY = groundYSum / grounded;
      const targetCenterY = avgGroundY + rideHeight + bumpOsc;
      const springAccelY = 11.5 + (targetCenterY - t.y) * 145 - lv.y * 16;

      accelX = this._fwd.x * driveAccel + this._right.x * latCorrection;
      accelY = this._fwd.y * driveAccel + this._right.y * latCorrection + springAccelY;
      accelZ = this._fwd.z * driveAccel + this._right.z * latCorrection;

      // 6. Yaw Dynamics: Grip-based steering limit, brake-bias trail braking, countersteering & ESC
      const turnDir = forwardSpeed >= -0.4 ? 1 : -1;
      const speedAuthority = Math.min(1, Math.abs(forwardSpeed) / 7.5);
      // Grip-based understeer limit at high speed or brake lockup
      const gripYawLimit =
        (0.68 + 0.32 * surf.lateralGripMultiplier) *
        (1 - wheelLockRatio * 0.45) *
        downforceNorm;

      // Brake bias shifts trail-braking rotation: rear bias (<0.55) rotates sharper; front bias (>0.55) stabilizes
      const trailBrakingFactor =
        this.brakeEffective > 0.15 && speedKmh > 35
          ? 1 + (0.55 - this.brakeBias) * 1.1 * this.brakeEffective
          : 1.0;

      const driftYawBoost = input.handbrake && speedKmh > 26 ? 1.44 : drifting ? 1.15 : 1.0;
      const surfaceYawDamp = 0.78 + 0.22 * surf.steerResponseMultiplier;

      let targetYawRate =
        this.smoothedSteer *
        3.25 *
        speedAuthority *
        turnDir *
        driftYawBoost *
        trailBrakingFactor *
        surfaceYawDamp *
        gripYawLimit;

      // Countersteer stabilization: steering into the slide damps excessive spin smoothly
      if (drifting && Math.abs(lateralSpeed) > 2.5) {
        const isCountersteering = Math.sign(this.smoothedSteerNorm) !== Math.sign(lateralSpeed) * -1 &&
          Math.abs(this.smoothedSteerNorm) > 0.12;
        if (isCountersteering) {
          targetYawRate *= 0.88;
        }
      }

      // Stability Control (ESC): detects excessive slip angle & dampens spinout yaw
      const slipRatioAbs = Math.min(1, Math.abs(lateralSpeed) / Math.max(7.5, speedMps * 0.55));
      if (assists.stabilityControl && !input.handbrake && slipRatioAbs > 0.48 && speedKmh > 45) {
        escActive = true;
        targetYawRate *= 0.74;
        // Gently add stabilizing lateral restoring force
        accelX += this._right.x * (-lateralSpeed * 1.9);
        accelZ += this._right.z * (-lateralSpeed * 1.9);
      }

      const roadPitchAngle =
        frontHits > 0 && rearHits > 0
          ? Math.atan2(frontGroundYSum / frontHits - rearGroundYSum / rearHits, 2.72)
          : 0;
      this._targetUp
        .set(0, 1, 0)
        .addScaledVector(this._fwd, -Math.sin(roadPitchAngle))
        .normalize();
      this._uprightTorque.crossVectors(this._up, this._targetUp);

      const curAng = body.angvel();
      const yawFollowRate = drifting ? 11.5 : 15.0;
      body.setAngvel(
        {
          x: THREE.MathUtils.clamp(this._uprightTorque.x * 10.0 + curAng.x * 0.32, -3.5, 3.5),
          y: THREE.MathUtils.lerp(curAng.y, targetYawRate, 1 - Math.exp(-yawFollowRate * dt)),
          z: THREE.MathUtils.clamp(this._uprightTorque.z * 10.0 + curAng.z * 0.32, -3.5, 3.5),
        },
        true,
      );

      this.runtime.isDrifting = drifting;
      this.runtime.driftSlipRatio = slipRatioAbs;
      this.runtime.rearSlipRatio = Math.max(rearSlipRatio, input.handbrake && speedKmh > 25 ? 0.85 : slipRatioAbs * 0.7);
    } else {
      const curAng = body.angvel();
      body.setAngvel(
        {
          x: curAng.x * 0.8,
          y: curAng.y * 0.9,
          z: curAng.z * 0.8,
        },
        true,
      );
      this.runtime.isDrifting = false;
      this.runtime.driftSlipRatio = 0;
      this.runtime.rearSlipRatio = 0;
    }

    const nextVx = lv.x + accelX * dt;
    const nextVy = Math.min(6.5, lv.y + accelY * dt);
    const nextVz = lv.z + accelZ * dt;

    body.setLinvel({ x: nextVx, y: nextVy, z: nextVz }, true);
    this.preStepHorizSpeed = Math.hypot(nextVx, nextVz);

    // Partial runtime snapshot (updated post-step in finalizeFixedSubstep)
    this.runtime.speedKmh = speedKmh;
    this.runtime.speedMps = speedMps;
    this.runtime.forwardSpeedMps = forwardSpeed;
    this.runtime.isReversing = inReverseGear;
    this.runtime.throttle = rawThrottle;
    this.runtime.brake = rawBrake;
    this.runtime.throttleEffective = this.throttleEffective;
    this.runtime.brakeEffective = this.brakeEffective;
    this.runtime.handbrakeActive = input.handbrake;
    this.runtime.steerAngle = this.smoothedSteer;
    this.runtime.groundedWheels = grounded;
    this.runtime.suspensionCompression = compressions;
    this.runtime.absActive = absActive;
    this.runtime.tcsActive = tcsActive;
    this.runtime.escActive = escActive;
    this.runtime.steeringAssistActive = steeringAssistActive;
    this.runtime.wheelLockRatio = wheelLockRatio;
    this.runtime.weightTransferPitch = weightTransferPitch;
    this.runtime.weightTransferRoll = weightTransferRoll;
    this.runtime.transmissionMode = transmissionMode;
  }

  /** Called by RaceScene right after sharedWorld.stepSimulation() */
  finalizeFixedSubstep(dt: number, input: DrivingInputState): number {
    if (!this.chassisBody) return 0;
    const body = this.chassisBody;

    const postPos = body.translation();
    const postRot = body.rotation();
    this.currPos.set(postPos.x, postPos.y, postPos.z);
    this.currQuat.set(postRot.x, postRot.y, postRot.z, postRot.w);

    const postLv = body.linvel();
    if (postLv.y > 4.2) {
      body.setLinvel({ x: postLv.x, y: 4.2, z: postLv.z }, true);
    }
    const postAng = body.angvel();
    if (Math.abs(postAng.y) > 4.6) {
      body.setAngvel(
        {
          x: THREE.MathUtils.clamp(postAng.x, -2.5, 2.5),
          y: THREE.MathUtils.clamp(postAng.y, -4.6, 4.6),
          z: THREE.MathUtils.clamp(postAng.z, -2.5, 2.5),
        },
        true,
      );
    }

    this._fwd.set(0, 0, -1).applyQuaternion(this.currQuat).normalize();
    this._right.set(1, 0, 0).applyQuaternion(this.currQuat).normalize();
    this._vel.set(postLv.x, postLv.y, postLv.z);

    const forwardSpeed = this._vel.dot(this._fwd);
    const lateralSpeed = this._vel.dot(this._right);
    const speedMps = this._vel.length();
    const speedKmh = speedMps * 3.6;

    const afterHorizSpeed = Math.hypot(postLv.x, postLv.z);
    const speedDrop = Math.max(0, this.preStepHorizSpeed - afterHorizSpeed);
    const collisionImpulse =
      !input.brake && !input.handbrake && speedDrop > 3.0 ? Math.min(1, speedDrop / 18) : 0;

    this.longAccelMps2 = (forwardSpeed - this.lastForwardSpeed) / dt;
    this.latAccelMps2 = (lateralSpeed - this.lastLateralSpeed) / dt;
    this.lastForwardSpeed = forwardSpeed;
    this.lastLateralSpeed = lateralSpeed;

    const targetPitch = THREE.MathUtils.clamp(-this.longAccelMps2 * 0.0024, -0.05, 0.05);
    const targetRoll = THREE.MathUtils.clamp(
      -lateralSpeed * 0.0046 - this.smoothedSteer * (speedMps / 90) * 0.05,
      -0.065,
      0.065,
    );
    this.visualPitch = THREE.MathUtils.lerp(this.visualPitch, targetPitch, 1 - Math.exp(-10 * dt));
    this.visualRoll = THREE.MathUtils.lerp(this.visualRoll, targetRoll, 1 - Math.exp(-10 * dt));

    // Coupled RPM from actual wheel speed + active gear ratio + slip
    const slipFlare = Math.max(this.runtime.driftSlipRatio, this.runtime.rearSlipRatio);
    this.currentRpm = computeCoupledRpm(
      forwardSpeed,
      this.gearIndex,
      this.throttleEffective,
      slipFlare,
      this.currentRpm,
      dt,
      this.tuning,
    );

    if (this.currentRpm >= this.tuning.redlineRpm) {
      this.overRevTimerSec += dt;
    } else {
      this.overRevTimerSec = Math.max(0, this.overRevTimerSec - dt * 2);
    }

    if (collisionImpulse > 0.35) {
      this.engineWarningTimerSec = 2.5;
    } else {
      this.engineWarningTimerSec = Math.max(0, this.engineWarningTimerSec - dt);
    }

    let shiftIndicator: VehicleRuntimeState['shiftIndicator'] = 'none';
    if (this.gearIndex >= 1 && this.gearIndex < 6) {
      if (this.currentRpm >= this.tuning.redlineRpm - 150) {
        shiftIndicator = 'redline';
      } else if (this.currentRpm >= this.tuning.redlineRpm - 800) {
        shiftIndicator = 'up';
      }
    } else if (this.gearIndex > 1 && this.currentRpm < 2100 && speedKmh > 25) {
      shiftIndicator = 'down';
    }

    const headingRad = Math.atan2(-this._fwd.x, -this._fwd.z);

    this.runtime.speedKmh = speedKmh;
    this.runtime.speedMps = speedMps;
    this.runtime.forwardSpeedMps = forwardSpeed;
    this.runtime.rpm = this.currentRpm;
    this.runtime.gearIndex = this.gearIndex;
    this.runtime.gear = formatGearLabel(this.gearIndex);
    this.runtime.isReversing = this.gearIndex === -1;
    this.runtime.shiftIndicator = shiftIndicator;
    this.runtime.engineWarning = this.overRevTimerSec > 1.8 || this.engineWarningTimerSec > 0;
    this.runtime.collisionImpulse = collisionImpulse;
    this.runtime.position = [postPos.x, postPos.y, postPos.z];
    this.runtime.headingRad = headingRad;

    return collisionImpulse;
  }

  applyVisualInterpolation(
    dt: number,
    alpha: number,
    input: DrivingInputState,
    rig: VortexXRig | null,
  ): void {
    this.renderPos.lerpVectors(this.prevPos, this.currPos, alpha);
    this.renderQuat.slerpQuaternions(this.prevQuat, this.currQuat, alpha);

    if (!rig) return;
    rig.root.position.set(this.renderPos.x, this.renderPos.y - this.getRideHeight(), this.renderPos.z);
    rig.root.quaternion.copy(this.renderQuat);
    rig.root.rotateX(this.visualPitch);
    rig.root.rotateZ(this.visualRoll);

    this.wheelSpinAngle =
      (this.wheelSpinAngle - this.runtime.forwardSpeedMps * dt * 2.75) % (Math.PI * 2);
    for (const pivot of rig.steerPivots) {
      pivot.rotation.y = this.smoothedSteer;
    }
    for (const w of rig.wheels) {
      w.rotation.x = this.wheelSpinAngle;
    }

    if (rig.taillightMat) {
      rig.taillightMat.emissiveIntensity =
        input.brake > 0.1 || input.handbrake ? 4.4 : 2.1;
    }
  }

  getRuntimeState(): VehicleRuntimeState {
    return { ...this.runtime };
  }

  getTuning(): VehicleTuningConfig {
    return { ...this.tuning };
  }

  getSpec(): VehicleSpec {
    return this.spec;
  }

  dispose(): void {
    if (this.ownsWorld && this.world) {
      this.world.free();
    } else if (!this.ownsWorld && this.world && this.chassisBody) {
      try {
        this.world.removeRigidBody(this.chassisBody);
      } catch {
        // World may already be freed
      }
    }
    this.world = null;
    this.chassisBody = null;
    this.chassisCollider = null;
  }
}
