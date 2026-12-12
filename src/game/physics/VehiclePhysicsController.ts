import RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';
import {
  DrivingInputState,
  VehicleRuntimeState,
  VehicleSpec,
  VehicleTuningConfig,
} from '../core/types';
import { VortexXRig } from '../vehicles/VortexXBuilder';
import {
  computeGearAndRpm,
  computeSpeedSensitiveSteer,
  createVehicleTuning,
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

export class VehiclePhysicsController {
  private world: RAPIER.World | null = null;
  private ownsWorld = true;
  private chassisBody: RAPIER.RigidBody | null = null;
  private chassisCollider: RAPIER.Collider | null = null;

  private tuning: VehicleTuningConfig;
  private spec: VehicleSpec;

  private accumulator = 0;
  private readonly fixedDt = 1 / 60;

  private prevPos = new THREE.Vector3();
  private currPos = new THREE.Vector3();
  private prevQuat = new THREE.Quaternion();
  private currQuat = new THREE.Quaternion();
  private renderPos = new THREE.Vector3();
  private renderQuat = new THREE.Quaternion();

  private smoothedSteer = 0;
  private visualPitch = 0;
  private visualRoll = 0;
  private wheelSpinAngle = 0;
  private lastSpeedMps = 0;
  private preStepHorizSpeed = 0;
  private surfaceElapsed = 0;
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

  private runtime: VehicleRuntimeState = {
    speedKmh: 0,
    speedMps: 0,
    forwardSpeedMps: 0,
    rpm: 1050,
    gear: 'N',
    isReversing: false,
    isDrifting: false,
    driftSlipRatio: 0,
    throttle: 0,
    brake: 0,
    steerAngle: 0,
    groundedWheels: 4,
    suspensionCompression: [0.3, 0.3, 0.3, 0.3],
    wheelSpinAngle: 0,
    collisionImpulse: 0,
    position: [0, 0, 0],
    headingRad: 0,
    surfaceType: 'dry_asphalt',
  };

  constructor(spec: VehicleSpec) {
    this.spec = spec;
    this.tuning = createVehicleTuning(spec);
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
    const rideHeight = 0.56;
    const spawnQuat = new THREE.Quaternion().setFromAxisAngle(
      new THREE.Vector3(0, 1, 0),
      spawnYawRad,
    );
    const bodyDesc = RAPIER.RigidBodyDesc.dynamic()
      .setTranslation(spawnPosition.x, spawnPosition.y + rideHeight, spawnPosition.z)
      .setRotation({ x: spawnQuat.x, y: spawnQuat.y, z: spawnQuat.z, w: spawnQuat.w })
      .setLinearDamping(0.05)
      .setAngularDamping(4.2)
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
    this.runtime = {
      ...this.runtime,
      speedKmh: 0,
      speedMps: 0,
      forwardSpeedMps: 0,
      rpm: 1050,
      gear: 'N',
      throttle: 0,
      brake: 0,
      steerAngle: 0,
      collisionImpulse: 0,
      position: [startT.x, startT.y, startT.z],
      headingRad: spawnYawRad,
    };
  }

  resetPose(spawnPosition: THREE.Vector3, spawnYawRad: number): void {
    if (!this.chassisBody) return;
    const rideHeight = 0.56;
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
    this.lastSpeedMps = 0;
    this.smoothedSteer = 0;
    this.visualPitch = 0;
    this.visualRoll = 0;
    this.runtime.speedKmh = 0;
    this.runtime.speedMps = 0;
    this.runtime.forwardSpeedMps = 0;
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

    const rideHeight = 0.56;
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
      // Filter rays strictly against static track colliders (0x0001) so neighboring cars never snag wheel suspension!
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
    const rawTargetSteer = computeSpeedSensitiveSteer(input.steer, forwardSpeed, this.tuning);
    const targetSteer = rawTargetSteer * surf.steerResponseMultiplier;
    this.smoothedSteer = THREE.MathUtils.lerp(this.smoothedSteer, targetSteer, 1 - Math.exp(-14 * dt));

    const maxSpeedMps = this.tuning.maxSpeedKmh / 3.6;
    const isReversing = !input.handbrake && input.brake > 0.1 && forwardSpeed < 1.2;

    let accelX = 0;
    let accelY = 0;
    let accelZ = 0;

    if (isGrounded) {
      let driveAccel = 0;
      if (input.handbrake && input.throttle <= 0.02 && Math.abs(forwardSpeed) <= 1.5) {
        driveAccel = -forwardSpeed * 14.0;
      } else if (input.throttle > 0.02 && forwardSpeed < maxSpeedMps) {
        const speedNorm = Math.max(0, forwardSpeed / maxSpeedMps);
        const torqueCurve = 1.05 - 0.55 * speedNorm * speedNorm;
        driveAccel =
          (this.tuning.peakAccelForce / this.tuning.massKg) *
          input.throttle *
          torqueCurve *
          surf.accelTractionMultiplier;
      } else if (input.brake > 0.02 && !input.handbrake) {
        if (forwardSpeed > 1.2) {
          driveAccel =
            -(this.tuning.brakeForce / this.tuning.massKg) *
            input.brake *
            surf.brakeMultiplier;
        } else if (forwardSpeed > -24) {
          driveAccel =
            -(this.tuning.reverseForce / this.tuning.massKg) *
            input.brake *
            surf.accelTractionMultiplier;
        }
      } else {
        driveAccel = -forwardSpeed * (0.28 + surf.rollingDragExtra * 0.45);
      }

      if (input.handbrake && Math.abs(forwardSpeed) > 1.0) {
        driveAccel -= Math.sign(forwardSpeed) * 9.5 * surf.brakeMultiplier;
      }

      const aeroDrag = 0.0022 * forwardSpeed * Math.abs(forwardSpeed);
      const looseSurfaceDrag = surf.rollingDragExtra * Math.abs(forwardSpeed) * 0.12 * Math.sign(forwardSpeed);
      driveAccel -= aeroDrag + looseSurfaceDrag;

      const driftLateralThresh = 5.2 * surf.driftThresholdScale;
      const drifting =
        (input.handbrake && speedKmh > 32) ||
        (Math.abs(lateralSpeed) > driftLateralThresh && speedKmh > 46);
      const baseGrip = drifting ? this.tuning.driftLateralGrip : this.tuning.lateralGrip;
      const grip = baseGrip * surf.lateralGripMultiplier;
      const latCorrection = -lateralSpeed * grip;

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

      const turnDir = forwardSpeed >= -0.4 ? 1 : -1;
      const speedAuthority = Math.min(1, Math.abs(forwardSpeed) / 7.5);
      const driftYawBoost = input.handbrake && speedKmh > 30 ? 1.38 : 1.0;
      const surfaceYawDamp = 0.78 + 0.22 * surf.steerResponseMultiplier;
      const targetYawRate =
        this.smoothedSteer * 3.15 * speedAuthority * turnDir * driftYawBoost * surfaceYawDamp;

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
      body.setAngvel(
        {
          x: THREE.MathUtils.clamp(this._uprightTorque.x * 10.0 + curAng.x * 0.32, -3.5, 3.5),
          y: THREE.MathUtils.lerp(curAng.y, targetYawRate, 1 - Math.exp(-15 * dt)),
          z: THREE.MathUtils.clamp(this._uprightTorque.z * 10.0 + curAng.z * 0.32, -3.5, 3.5),
        },
        true,
      );

      this.runtime.isDrifting = drifting;
      this.runtime.driftSlipRatio = Math.min(1, Math.abs(lateralSpeed) / Math.max(8, speedMps * 0.55));
    } else {
      // Gentle upright stabilization in mid-air / bump contacts so cars never flip upside down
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
    this.runtime.isReversing = isReversing;
    this.runtime.throttle = input.throttle;
    this.runtime.brake = input.brake;
    this.runtime.steerAngle = this.smoothedSteer;
    this.runtime.groundedWheels = grounded;
    this.runtime.suspensionCompression = compressions;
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
    // Damp unintended extreme vertical bounce / spin impulses from side-swiping cars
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

    const longAccel = (forwardSpeed - this.lastSpeedMps) / dt;
    this.lastSpeedMps = forwardSpeed;
    const targetPitch = THREE.MathUtils.clamp(-longAccel * 0.0022, -0.045, 0.045);
    const targetRoll = THREE.MathUtils.clamp(
      -lateralSpeed * 0.0045 - this.smoothedSteer * (speedMps / 90) * 0.05,
      -0.06,
      0.06,
    );
    this.visualPitch = THREE.MathUtils.lerp(this.visualPitch, targetPitch, 1 - Math.exp(-10 * dt));
    this.visualRoll = THREE.MathUtils.lerp(this.visualRoll, targetRoll, 1 - Math.exp(-10 * dt));

    const isReversing = !input.handbrake && input.brake > 0.1 && forwardSpeed < 1.2;
    const { gear, rpm } = computeGearAndRpm(
      forwardSpeed,
      input.throttle,
      isReversing,
      this.runtime.isDrifting,
    );
    const headingRad = Math.atan2(-this._fwd.x, -this._fwd.z);

    this.runtime.speedKmh = speedKmh;
    this.runtime.speedMps = speedMps;
    this.runtime.forwardSpeedMps = forwardSpeed;
    this.runtime.rpm = rpm;
    this.runtime.gear = gear;
    this.runtime.isReversing = isReversing;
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
    rig.root.position.set(this.renderPos.x, this.renderPos.y - 0.56, this.renderPos.z);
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

