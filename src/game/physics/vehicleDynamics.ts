import { VehicleSpec, VehicleTuningConfig } from '../core/types';

export function createVehicleTuning(spec: VehicleSpec): VehicleTuningConfig {
  const speedRatio = spec.stats.topSpeed / 100;
  const accelRatio = spec.stats.acceleration / 100;
  const handlingRatio = spec.stats.handling / 100;

  return {
    massKg: spec.weightKg,
    maxSpeedKmh: Math.round(235 + speedRatio * 115), // VORTEX X ~348 km/h
    peakAccelForce: spec.weightKg * (11.5 + accelRatio * 10.5),
    brakeForce: spec.weightKg * 26.0,
    reverseForce: spec.weightKg * 9.5,
    steerMaxRad: 0.44 + handlingRatio * 0.10,
    steerSpeedFalloff: 0.0155,
    lateralGrip: 7.4 + handlingRatio * 3.4,
    driftLateralGrip: 2.3 + handlingRatio * 0.85,
    suspensionStiffness: 42.0,
    suspensionDamping: 6.4,
    suspensionRestLength: 0.34,
    downforceFactor: 1.85,
  };
}

export function computeSpeedSensitiveSteer(
  rawSteer: number,
  speedMps: number,
  tuning: VehicleTuningConfig,
): number {
  const absSpeed = Math.abs(speedMps);
  const reduction = 1 / (1 + absSpeed * tuning.steerSpeedFalloff);
  return rawSteer * tuning.steerMaxRad * Math.max(0.32, reduction);
}

const GEAR_THRESHOLDS_KMH = [0, 56, 108, 162, 218, 278, 360];

export function computeGearAndRpm(
  speedMps: number,
  throttle: number,
  isReversing: boolean,
  isDrifting: boolean,
): { gear: string; rpm: number } {
  const kmh = Math.abs(speedMps) * 3.6;

  if (isReversing && kmh > 1.5) {
    const revRpm = Math.min(7200, 1400 + (kmh / 85) * 5200);
    return { gear: 'R', rpm: Math.round(revRpm) };
  }

  if (kmh < 1.2 && throttle < 0.05) {
    return { gear: 'N', rpm: 1050 };
  }

  let gearNum = 1;
  for (let i = 1; i < GEAR_THRESHOLDS_KMH.length - 1; i++) {
    if (kmh >= GEAR_THRESHOLDS_KMH[i]) {
      gearNum = i + 1;
    }
  }

  const low = GEAR_THRESHOLDS_KMH[gearNum - 1];
  const high = GEAR_THRESHOLDS_KMH[gearNum];
  const ratio = Math.min(1, Math.max(0, (kmh - low) / Math.max(1, high - low)));
  const baseRpm = 2200 + ratio * 6100;
  const loadBoost = throttle * 450 + (isDrifting ? 650 : 0);
  const rpm = Math.min(8800, Math.max(1150, baseRpm + loadBoost));

  return {
    gear: String(gearNum),
    rpm: Math.round(rpm),
  };
}

export interface CheckpointProgressState {
  currentLap: number;
  totalLaps: number;
  nextCheckpointIndex: number;
  totalCheckpoints: number;
}

export interface CheckpointTransitionResult {
  currentLap: number;
  nextCheckpointIndex: number;
  lapCompleted: boolean;
  raceFinished: boolean;
  accepted: boolean;
}

/**
 * Validates strictly sequential checkpoint crossings (0..totalCheckpoints-1, then 0 finish gate).
 * Prevents checkpoint skipping and reverse finish-line exploits.
 */
export function advanceCheckpointProgress(
  state: CheckpointProgressState,
  crossedIndex: number,
): CheckpointTransitionResult {
  if (crossedIndex !== state.nextCheckpointIndex) {
    return {
      currentLap: state.currentLap,
      nextCheckpointIndex: state.nextCheckpointIndex,
      lapCompleted: false,
      raceFinished: false,
      accepted: false,
    };
  }

  const nextCp = (state.nextCheckpointIndex + 1) % state.totalCheckpoints;

  // Completing the final checkpoint (crossing back through gate 0 after finishing all gates)
  // Note: gate 0 is Start/Finish line; race starts needing checkpoint 1..N-1, then gate 0 completes lap.
  if (crossedIndex === 0) {
    const finished = state.currentLap >= state.totalLaps;
    return {
      currentLap: finished ? state.totalLaps : state.currentLap + 1,
      nextCheckpointIndex: 1 % state.totalCheckpoints,
      lapCompleted: true,
      raceFinished: finished,
      accepted: true,
    };
  }

  return {
    currentLap: state.currentLap,
    nextCheckpointIndex: nextCp,
    lapCompleted: false,
    raceFinished: false,
    accepted: true,
  };
}
