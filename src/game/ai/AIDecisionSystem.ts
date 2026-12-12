import * as THREE from 'three';
import {
  AIDifficulty,
  AIDriverBehaviorState,
  DrivingInputState,
  OpponentRosterEntry,
} from '../core/types';
import { AIRacingLine, getDifficultyLineParams, TrackProjection } from './AIRacingLine';

export interface NearbyRacerObservation {
  racerId: string;
  position: THREE.Vector3;
  speedMps: number;
  t: number;
  lateralOffset: number;
}

export interface AIDecisionInput {
  dt: number;
  racerId: string;
  difficulty: AIDifficulty;
  profile: OpponentRosterEntry;
  racingLine: AIRacingLine;
  projection: TrackProjection;
  vehiclePos: THREE.Vector3;
  headingRad: number;
  speedMps: number;
  vehicleMaxSpeedMps: number;
  nearbyRacers: NearbyRacerObservation[];
  finished: boolean;
  stuckTimerSec: number;
  mistakeTimerSec: number;
  laneHoldTimerSec: number;
  currentPreferredOffset: number;
  seedOffset: number;
  elapsedSec: number;
  surfaceHint?: { gripMultiplier: number; brakeMultiplier: number };
}

export interface AIDecisionOutput {
  state: AIDriverBehaviorState;
  input: DrivingInputState;
  targetSpeedMps: number;
  preferredLaneOffset: number;
  laneHoldTimerSec: number;
  needsRecovery: boolean;
}

function wrapDeltaT(fromT: number, toT: number): number {
  let d = toT - fromT;
  if (d > 0.5) d -= 1;
  if (d < -0.5) d += 1;
  return d;
}

function clampAngle(rad: number): number {
  let a = rad;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export class AIDecisionSystem {
  private readonly _targetPt = new THREE.Vector3();

  evaluate(obs: AIDecisionInput): AIDecisionOutput {
    const {
      dt,
      difficulty,
      profile,
      racingLine,
      projection,
      vehiclePos,
      headingRad,
      speedMps,
      vehicleMaxSpeedMps,
      nearbyRacers,
      finished,
      stuckTimerSec,
      mistakeTimerSec,
      elapsedSec,
    } = obs;

    if (finished) {
      return {
        state: 'Finishing',
        input: { throttle: 0.25, brake: speedMps > 22 ? 0.45 : 0, steer: 0, handbrake: false },
        targetSpeedMps: 18,
        preferredLaneOffset: 0,
        laneHoldTimerSec: 0,
        needsRecovery: false,
      };
    }

    const diffParams = getDifficultyLineParams(difficulty);
    const skillFactor = THREE.MathUtils.clamp(profile.baseSkill, 0.86, 1.04);
    const totalLen = racingLine.totalLengthM;
    const node = racingLine.getNode(projection.sampleIndex);

    // 1. Stuck or severe off-track detection -> Recovery mode
    const headingFwdX = -Math.sin(headingRad);
    const headingFwdZ = -Math.cos(headingRad);
    const headingDot = headingFwdX * node.tangent.x + headingFwdZ * node.tangent.z;
    const wrongWay = headingDot < -0.25 && speedMps > 4;
    const offTrackTooFar = Math.abs(projection.lateralOffset) > racingLine.trackHalfWidth - 0.6;
    const needsHardReset = stuckTimerSec > 2.6 || Math.abs(projection.lateralOffset) > racingLine.trackHalfWidth + 4.0;

    if (needsHardReset || wrongWay || offTrackTooFar || stuckTimerSec > 1.2) {
      // Steer strongly back toward center racing line ahead
      racingLine.getTargetWorldPoint(projection.sampleIndex, 16, 0, this._targetPt);
      const steer = this.computeSteerToPoint(vehiclePos, headingRad, this._targetPt, speedMps);
      return {
        state: 'Recovering',
        input: {
          throttle: wrongWay ? 0.45 : 0.72,
          brake: wrongWay && speedMps > 12 ? 0.5 : 0,
          steer,
          handbrake: false,
        },
        targetSpeedMps: 26,
        preferredLaneOffset: 0,
        laneHoldTimerSec: 0,
        needsRecovery: needsHardReset,
      };
    }

    // 2. Corner lookahead & target corner speed
    const lookahead = racingLine.analyzeLookahead(
      projection.sampleIndex,
      speedMps,
      difficulty,
      vehicleMaxSpeedMps * skillFactor,
      obs.surfaceHint,
    );

    let targetSpeedMps = Math.min(
      vehicleMaxSpeedMps * diffParams.speedScale * skillFactor,
      lookahead.cornerTargetSpeedMps * skillFactor,
    );

    // Subtle periodic human-like imperfection scaling across Easy -> Medium-Hard
    if (mistakeTimerSec > 0) {
      const mistakeScale =
        difficulty === 'easy'
          ? 0.78
          : difficulty === 'easy_medium'
            ? 0.84
            : difficulty === 'medium'
              ? 0.90
              : 0.94;
      targetSpeedMps *= mistakeScale;
    }

    // 3. Spatial awareness: check cars directly ahead, alongside, or close behind
    let nearestAhead: { distM: number; latDiff: number; obs: NearbyRacerObservation } | null = null;
    let nearestBeside: { distM: number; latDiff: number; obs: NearbyRacerObservation } | null = null;
    let closeBehind = false;

    for (let i = 0; i < nearbyRacers.length; i++) {
      const other = nearbyRacers[i];
      if (other.racerId === obs.racerId) continue;

      const dT = wrapDeltaT(projection.t, other.t);
      const longDistM = dT * totalLen;
      const latDiff = other.lateralOffset - projection.lateralOffset;

      if (longDistM > 1.5 && longDistM < 30.0) {
        if (!nearestAhead || longDistM < nearestAhead.distM) {
          nearestAhead = { distM: longDistM, latDiff, obs: other };
        }
      }
      if (Math.abs(longDistM) <= 5.8 && Math.abs(latDiff) < 4.2) {
        if (!nearestBeside || Math.abs(longDistM) < nearestBeside.distM) {
          nearestBeside = { distM: Math.abs(longDistM), latDiff, obs: other };
        }
      }
      if (longDistM < -2.0 && longDistM > -16.0 && Math.abs(latDiff) < 3.4) {
        closeBehind = true;
      }
    }

    // 4. Determine racing state & desired lateral lane offset
    let state: AIDriverBehaviorState = 'Racing';
    let laneHoldTimer = Math.max(0, obs.laneHoldTimerSec - dt);
    let desiredOffset =
      laneHoldTimer > 0
        ? obs.currentPreferredOffset
        : node.optimalLateralOffset * diffParams.linePrecision +
          Math.sin(elapsedSec * 0.35 + obs.seedOffset) * (1 - diffParams.linePrecision) * 1.1;

    let extraBrake = 0;

    // Immediate collision avoidance if a car is right in our path or rubbing alongside
    if (nearestAhead && nearestAhead.distM < 8.5 && Math.abs(nearestAhead.latDiff) < 2.25) {
      state = 'AvoidingCollision';
      const passDir =
        nearestAhead.obs.lateralOffset > 0.6
          ? -1
          : nearestAhead.obs.lateralOffset < -0.6
            ? 1
            : projection.lateralOffset >= nearestAhead.obs.lateralOffset
              ? 1
              : -1;
      desiredOffset = THREE.MathUtils.clamp(
        nearestAhead.obs.lateralOffset + passDir * 3.1,
        -racingLine.safeMaxLateral,
        racingLine.safeMaxLateral,
      );
      laneHoldTimer = 0.7;
      targetSpeedMps = Math.min(targetSpeedMps, nearestAhead.obs.speedMps + 3.5);
      if (nearestAhead.distM < 5.6 && speedMps > nearestAhead.obs.speedMps + 3) {
        extraBrake = 0.65;
      }
    } else if (nearestBeside && Math.abs(nearestBeside.latDiff) < 2.55) {
      state = 'AvoidingCollision';
      const pushSide = nearestBeside.latDiff >= 0 ? -1 : 1;
      desiredOffset = THREE.MathUtils.clamp(
        projection.lateralOffset + pushSide * 1.9,
        -racingLine.safeMaxLateral,
        racingLine.safeMaxLateral,
      );
      laneHoldTimer = 0.45;
    } else if (
      nearestAhead &&
      nearestAhead.distM < 24.0 &&
      Math.abs(nearestAhead.latDiff) < 2.6 &&
      (targetSpeedMps > nearestAhead.obs.speedMps + 1.8 ||
        (difficulty !== 'easy' && profile.aggression > (difficulty === 'hard' ? 0.62 : 0.72))) &&
      !lookahead.shouldBrake
    ) {
      // Tactical Overtake: pick wider open side inside track boundaries
      const leftSpace = racingLine.safeMaxLateral + nearestAhead.obs.lateralOffset;
      const rightSpace = racingLine.safeMaxLateral - nearestAhead.obs.lateralOffset;
      const passRight = rightSpace >= leftSpace;
      const candidateOffset = nearestAhead.obs.lateralOffset + (passRight ? 3.2 : -3.2);
      desiredOffset = THREE.MathUtils.clamp(
        candidateOffset,
        -racingLine.safeMaxLateral,
        racingLine.safeMaxLateral,
      );
      laneHoldTimer = 1.1;
      state = 'Overtaking';
      // Slight overtake push within physical limits
      targetSpeedMps = Math.min(vehicleMaxSpeedMps, targetSpeedMps * 1.03);
    } else if (
      closeBehind &&
      difficulty !== 'easy' &&
      profile.aggression > (difficulty === 'easy_medium' ? 0.82 : difficulty === 'medium' ? 0.74 : 0.64) &&
      !lookahead.shouldBrake
    ) {
      // DefendingPosition: hold inside/center line smoothly without erratic swerving
      state = 'DefendingPosition';
      desiredOffset = THREE.MathUtils.clamp(
        node.optimalLateralOffset * 0.6,
        -racingLine.safeMaxLateral * 0.65,
        racingLine.safeMaxLateral * 0.65,
      );
    } else if (lookahead.shouldBrake) {
      state = 'Braking';
    } else if (lookahead.isApproachingCorner) {
      state = 'ApproachingCorner';
    } else if (speedMps < targetSpeedMps - 5 && lookahead.upcomingMaxCurvature < 0.004) {
      state = 'Accelerating';
    }

    // Smoothly blend lane change so AI cars never snap sideways unrealistically
    const blendedOffset = THREE.MathUtils.lerp(
      obs.currentPreferredOffset,
      desiredOffset,
      1 - Math.exp(-3.4 * dt),
    );

    // Lookahead distance scales with speed for smooth, non-oscillating steering
    const lookaheadM = THREE.MathUtils.clamp(11.5 + speedMps * 0.34, 11.5, 31.0);
    racingLine.getTargetWorldPoint(projection.sampleIndex, lookaheadM, blendedOffset, this._targetPt);

    const steer = this.computeSteerToPoint(vehiclePos, headingRad, this._targetPt, speedMps);

    // 5. Longitudinal throttle/brake controller
    let throttle = 1.0;
    let brake = extraBrake;
    const speedErr = speedMps - targetSpeedMps;

    if (lookahead.shouldBrake && speedErr > 1.5) {
      brake = Math.max(brake, THREE.MathUtils.clamp(speedErr / 14, 0.25, 0.95));
      throttle = 0;
    } else if (speedErr > 3.5) {
      brake = Math.max(brake, THREE.MathUtils.clamp((speedErr - 3.5) / 16, 0.15, 0.8));
      throttle = 0;
    } else if (speedErr > 0.5) {
      throttle = THREE.MathUtils.clamp(1 - speedErr / 4.0, 0.15, 0.8);
    } else {
      // Reduce throttle slightly on sharp steering angles to keep cornering clean
      const steerPenalty = Math.abs(steer) > 0.65 ? 0.86 : 1.0;
      throttle = THREE.MathUtils.clamp(steerPenalty, 0.45, 1.0);
    }

    return {
      state,
      input: {
        throttle,
        brake,
        steer,
        handbrake: false,
      },
      targetSpeedMps,
      preferredLaneOffset: blendedOffset,
      laneHoldTimerSec: laneHoldTimer,
      needsRecovery: false,
    };
  }

  private computeSteerToPoint(
    carPos: THREE.Vector3,
    headingRad: number,
    targetPt: THREE.Vector3,
    speedMps: number,
  ): number {
    const dx = targetPt.x - carPos.x;
    const dz = targetPt.z - carPos.z;
    // Vehicle forward vector is (-sin(heading), 0, -cos(heading))
    const desiredHeading = Math.atan2(-dx, -dz);
    const angleDiff = clampAngle(desiredHeading - headingRad);
    // VehiclePhysicsController positive steer (+1) turns left (+yaw)
    const gain = speedMps > 32 ? 2.15 : 2.6;
    return THREE.MathUtils.clamp(angleDiff * gain, -1, 1);
  }
}
