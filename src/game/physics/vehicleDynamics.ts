import {
  DrivingAssistsConfig,
  VehicleDamageState,
  VehicleSpec,
  VehicleTuningConfig,
  VehicleTuningSetup,
  VehicleUpgrades,
} from '../core/types';
import {
  createDefaultDamageState,
  createDefaultTuningSetup,
  createDefaultUpgrades,
} from '../vehicles/VehicleUpgrades';

export function createVehicleTuning(
  spec: VehicleSpec,
  upgrades?: VehicleUpgrades | null,
  setup?: VehicleTuningSetup | null,
  damage?: VehicleDamageState | null,
): VehicleTuningConfig {
  const up = upgrades ?? createDefaultUpgrades();
  const st = setup ?? createDefaultTuningSetup();
  const dmg = damage ?? createDefaultDamageState();

  const speedRatio = spec.stats.topSpeed / 100;
  const accelRatio = spec.stats.acceleration / 100;
  const handlingRatio = spec.stats.handling / 100;
  const brakingRatio = (spec.stats.braking ?? 82) / 100;

  const engineHealth = 0.78 + 0.22 * (dmg.engine / 100);
  const tireHealth = 0.80 + 0.20 * (dmg.tires / 100);
  const suspHealth = 0.82 + 0.18 * (dmg.suspension / 100);

  const upgradeTopSpeedBonus = up.engine * 8 + up.transmission * 3 + (1 - st.gearRatioScale) * 28;
  const maxSpeedKmh = Math.round((235 + speedRatio * 115 + upgradeTopSpeedBonus) * engineHealth);

  const wheelRadiusM =
    spec.vehicleClass === 'Off-Road Buggy' || spec.vehicleClass === 'Performance SUV' ? 0.38 : 0.34;
  const gearRatios: [number, number, number, number, number, number] = [3.42, 2.30, 1.66, 1.27, 1.00, 0.80];
  const idleRpm = 1050;
  const redlineRpm = 8100;
  const maxRpm = 8800;

  // Calibrate final drive so 6th gear reaches maxSpeedKmh right around redlineRpm
  const maxSpeedMps = maxSpeedKmh / 3.6;
  const wheelRpsAtMax = maxSpeedMps / (2 * Math.PI * wheelRadiusM);
  const finalDrive = Number(
    (((redlineRpm / 60) / (wheelRpsAtMax * gearRatios[5])) * st.gearRatioScale).toFixed(3),
  );

  // Class-specific driving personality
  const isDrift = spec.vehicleClass === 'Drift Spec';
  const isMuscle = spec.vehicleClass === 'Muscle';
  const isTrack = spec.vehicleClass === 'Track Supercar' || spec.vehicleClass === 'Track Special' || spec.vehicleClass === 'Hypercar';
  const isOffroad = spec.vehicleClass === 'Off-Road Buggy' || spec.vehicleClass === 'Performance SUV';

  const upgradeAccelBoost = 1 + up.engine * 0.055 + up.transmission * 0.045 + up.differential * 0.03;
  const upgradeBrakeBoost = 1 + up.brakes * 0.08 + up.tires * 0.04;
  const upgradeGripBoost = 1 + up.tires * 0.065 + up.suspension * 0.045 + up.aero * 0.03;

  const baseSteerRad = (isDrift ? 0.56 : 0.44) + handlingRatio * 0.10;
  const baseLateralGrip = (isMuscle ? 6.8 : 7.4) + handlingRatio * 3.4;

  return {
    massKg: spec.weightKg,
    maxSpeedKmh,
    peakAccelForce:
      spec.weightKg *
      (7.8 + accelRatio * 6.4) *
      upgradeAccelBoost *
      st.gearRatioScale *
      engineHealth,
    brakeForce: spec.weightKg * (16.5 + brakingRatio * 5.0) * upgradeBrakeBoost * tireHealth,
    reverseForce: spec.weightKg * 7.2,
    steerMaxRad: baseSteerRad * st.steerResponse,
    steerSpeedFalloff: isDrift ? 0.0155 : 0.0175,
    lateralGrip: baseLateralGrip * upgradeGripBoost * tireHealth * suspHealth,
    driftLateralGrip: (isDrift ? 1.85 : 2.2) + handlingRatio * 0.85,
    suspensionStiffness: (isOffroad ? 34.0 : 42.0) * st.suspensionStiffness * (1 + up.suspension * 0.04),
    suspensionDamping: isOffroad ? 5.6 : 6.4,
    suspensionRestLength: (isOffroad ? 0.42 : 0.34) + st.rideHeightOffset,
    downforceFactor:
      (isTrack ? 2.25 : 1.5) * (1 + up.aero * 0.12) * st.downforceLevel,
    drivetrain: spec.drivetrain,
    gearRatios,
    reverseRatio: 3.10,
    finalDrive,
    wheelRadiusM,
    idleRpm,
    redlineRpm,
    maxRpm,
    engineBrakeFactor: spec.drivetrain === 'Dual-Motor AWD' ? 1.45 : 1.85,
  };
}

export function computeSpeedSensitiveSteer(
  rawSteer: number,
  speedMps: number,
  tuning: VehicleTuningConfig,
  steeringSensitivity = 1.0,
): number {
  const absSpeed = Math.abs(speedMps);
  // Progressive falloff: full tight turn radius at low speed, steady controlled angle at 250+ km/h
  const reduction = 1 / (1 + absSpeed * tuning.steerSpeedFalloff + absSpeed * absSpeed * 0.00018);
  const minRatio = 0.24;
  const clampedSteer = Math.max(-1, Math.min(1, rawSteer * steeringSensitivity));
  return clampedSteer * tuning.steerMaxRad * Math.max(minRatio, reduction);
}

/**
 * Computes normalized engine torque multiplier (0..1.05) for a given RPM & drivetrain.
 */
export function computeEngineTorqueFactor(
  rpm: number,
  drivetrain: VehicleSpec['drivetrain'],
  tuning: Pick<VehicleTuningConfig, 'idleRpm' | 'redlineRpm' | 'maxRpm'>,
): number {
  const norm = Math.max(0, Math.min(1, (rpm - tuning.idleRpm) / Math.max(1, tuning.maxRpm - tuning.idleRpm)));

  if (rpm >= tuning.maxRpm - 60) {
    // Hard rev-limiter cut
    return 0.05;
  }

  if (drivetrain === 'Dual-Motor AWD') {
    // Electric tri-motor: strong flat torque from low RPM, gentle taper at top end
    if (norm < 0.6) return 0.86 + norm * 0.28;
    return Math.max(0.55, 1.03 - (norm - 0.6) * 1.1);
  }

  // High-revving ICE racing powerband: progressive build from idle to peak around 60-82% RPM
  if (norm < 0.62) {
    return 0.62 + 0.38 * Math.pow(norm / 0.62, 0.78);
  }
  if (norm < 0.86) {
    return 1.0 - (norm - 0.62) * 0.28;
  }
  const overRedline = (norm - 0.86) / 0.14;
  return Math.max(0.25, 0.93 - overRedline * 0.68);
}

/**
 * Computes coupled engine RPM for a given forward/reverse speed and gear index (-1=R, 0=N, 1..6).
 */
export function computeCoupledRpm(
  forwardSpeedMps: number,
  gearIndex: number,
  throttle: number,
  wheelSlipRatio: number,
  prevRpm: number,
  dt: number,
  tuning: VehicleTuningConfig,
): number {
  const wheelCirc = 2 * Math.PI * tuning.wheelRadiusM;
  const absSpeed = Math.abs(forwardSpeedMps);

  if (gearIndex === 0) {
    // Neutral: engine revs freely with throttle
    const targetFreeRpm = tuning.idleRpm + throttle * (tuning.redlineRpm - tuning.idleRpm);
    const rate = throttle > 0.05 ? 11.0 : 5.5;
    return Math.round(prevRpm + (targetFreeRpm - prevRpm) * (1 - Math.exp(-rate * dt)));
  }

  const ratio =
    gearIndex < 0
      ? tuning.reverseRatio
      : tuning.gearRatios[Math.max(0, Math.min(5, gearIndex - 1))];

  const wheelRps = absSpeed / wheelCirc;
  const mechanicalRpm = wheelRps * 60 * ratio * tuning.finalDrive;

  // Clutch engagement & launch slip below ~18 km/h + wheelspin flare during drift/launch
  const launchBlend = Math.min(1, absSpeed / 5.0);
  const clutchSlipRpm = tuning.idleRpm + throttle * 2400 * (1 - launchBlend);
  const slipFlare = wheelSlipRatio * throttle * 1100;
  const rawTarget = Math.max(tuning.idleRpm, mechanicalRpm + slipFlare, clutchSlipRpm);
  const clampedTarget = Math.min(tuning.maxRpm, rawTarget);

  const response = clampedTarget > prevRpm ? 15.0 : 10.5;
  return Math.round(prevRpm + (clampedTarget - prevRpm) * (1 - Math.exp(-response * dt)));
}

/**
 * Automatic transmission shift evaluator with RPM hysteresis so gears don't hunt on corner exit.
 */
export function evaluateAutomaticGear(
  currentGear: number,
  rpm: number,
  forwardSpeedMps: number,
  throttle: number,
  isReversing: boolean,
  tuning: VehicleTuningConfig,
): number {
  if (isReversing) return -1;
  if (Math.abs(forwardSpeedMps) < 0.8 && throttle < 0.04) {
    return 0; // Neutral at standstill with no throttle
  }
  if (currentGear <= 0 && forwardSpeedMps >= -0.8) {
    return 1;
  }

  const gear = Math.max(1, Math.min(6, currentGear));
  // Shift up later under heavy throttle, earlier when cruising lightly
  const upshiftRpm = 6100 + throttle * (tuning.redlineRpm - 6100 - 150);
  const downshiftRpm = 2700 + throttle * 950;

  if (gear < 6 && rpm >= upshiftRpm && forwardSpeedMps > 4.0) {
    return gear + 1;
  }
  if (gear > 1 && rpm <= downshiftRpm) {
    // Check that downshifting won't exceed redline
    const lowerRatio = tuning.gearRatios[gear - 2];
    const upperRatio = tuning.gearRatios[gear - 1];
    const projectedRpm = rpm * (lowerRatio / upperRatio);
    if (projectedRpm < tuning.redlineRpm - 500) {
      return gear - 1;
    }
  }
  return gear;
}

export function formatGearLabel(gearIndex: number): string {
  if (gearIndex < 0) return 'R';
  if (gearIndex === 0) return 'N';
  return String(Math.min(6, Math.max(1, gearIndex)));
}

export function computeDefaultDrivingAssists(): DrivingAssistsConfig {
  return {
    abs: true,
    tractionControl: true,
    stabilityControl: true,
    steeringAssist: false,
    racingLineAssist: false,
  };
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
