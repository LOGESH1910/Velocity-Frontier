import { DrivingSkillTelemetry, VehicleRuntimeState } from '../core/types';
import { AIRacingLine, TrackProjection } from '../ai/AIRacingLine';

export interface SkillTickContext {
  dt: number;
  canDrive: boolean;
  vehicle: VehicleRuntimeState;
  racingLine: AIRacingLine;
  projection: TrackProjection;
  position: number; // current race rank 1..8
  nearbyAiPositions: { x: number; z: number; speedMps: number }[];
  checkpointCrossed?: number;
  raceTimeMs: number;
  targetSpeedMaxKmh: number;
}

const COMBO_TIERS = [1, 1.5, 2, 2.5, 3, 4, 5];
const COMBO_WINDOW_SEC = 4.2;

export class DrivingSkillSystem {
  private totalScore = 0;
  private currentDriftScore = 0;
  private driftComboIndex = 0;
  private driftComboTimerSec = 0;
  private nearMissCount = 0;
  private cleanOvertakeCount = 0;
  private highSpeedBonusTotal = 0;
  private hardBrakingScore = 0;
  private corneringScore = 0;
  private racingLineScore = 0;
  private checkpointBonusCount = 0;

  private recentBanner: string | null = null;
  private recentBannerPoints = 0;
  private bannerTimerSec = 0;

  private prevPosition = 8;
  private lastCollisionTimerSec = 99;
  private nearMissCooldowns = new Map<number, number>();
  private highSpeedAccum = 0;
  private racingLineAccum = 0;
  private corneringAccum = 0;
  private hardBrakePeakSpeedKmh = 0;
  private hardBrakeActive = false;
  private lastCheckpointTimeMs = 0;

  reset(initialPosition = 8): void {
    this.totalScore = 0;
    this.currentDriftScore = 0;
    this.driftComboIndex = 0;
    this.driftComboTimerSec = 0;
    this.nearMissCount = 0;
    this.cleanOvertakeCount = 0;
    this.highSpeedBonusTotal = 0;
    this.hardBrakingScore = 0;
    this.corneringScore = 0;
    this.racingLineScore = 0;
    this.checkpointBonusCount = 0;
    this.recentBanner = null;
    this.recentBannerPoints = 0;
    this.bannerTimerSec = 0;
    this.prevPosition = initialPosition;
    this.lastCollisionTimerSec = 99;
    this.nearMissCooldowns.clear();
    this.highSpeedAccum = 0;
    this.racingLineAccum = 0;
    this.corneringAccum = 0;
    this.hardBrakePeakSpeedKmh = 0;
    this.hardBrakeActive = false;
    this.lastCheckpointTimeMs = 0;
  }

  private pushBanner(label: string, points: number): void {
    this.recentBanner = label;
    this.recentBannerPoints = Math.round(points);
    this.bannerTimerSec = 2.1;
  }

  private bankCurrentDrift(): void {
    if (this.currentDriftScore < 40) {
      this.currentDriftScore = 0;
      return;
    }
    const mult = COMBO_TIERS[Math.min(COMBO_TIERS.length - 1, this.driftComboIndex)];
    const banked = Math.round(this.currentDriftScore * mult);
    this.totalScore += banked;
    this.pushBanner(`Drift x${mult.toFixed(1)}`, banked);
    this.currentDriftScore = 0;
    this.driftComboIndex = Math.min(COMBO_TIERS.length - 1, this.driftComboIndex + 1);
    this.driftComboTimerSec = COMBO_WINDOW_SEC;
  }

  tick(ctx: SkillTickContext): DrivingSkillTelemetry {
    const { dt, canDrive, vehicle, racingLine, projection } = ctx;
    if (!canDrive) {
      return this.getSnapshot();
    }

    if (this.bannerTimerSec > 0) {
      this.bannerTimerSec = Math.max(0, this.bannerTimerSec - dt);
      if (this.bannerTimerSec === 0) {
        this.recentBanner = null;
        this.recentBannerPoints = 0;
      }
    }

    this.lastCollisionTimerSec += dt;
    if (vehicle.collisionImpulse > 0.12) {
      this.lastCollisionTimerSec = 0;
      // Heavy impact cancels unbanked drift & resets combo
      if (vehicle.collisionImpulse > 0.24) {
        this.currentDriftScore = 0;
        this.driftComboIndex = 0;
        this.driftComboTimerSec = 0;
        this.hardBrakeActive = false;
      }
    }

    const onTrack = Math.abs(projection.lateralOffset) <= racingLine.trackHalfWidth - 0.5;
    const movingForward = vehicle.forwardSpeedMps > 8.0 && vehicle.groundedWheels >= 2;

    // 1. Controlled Drifting + Combo Multiplier (requires real velocity & slip, not stationary spin)
    if (vehicle.isDrifting && vehicle.speedKmh >= 36 && vehicle.forwardSpeedMps > 6.5 && vehicle.groundedWheels >= 2) {
      const slipFactor = Math.min(1.4, Math.max(0.25, vehicle.driftSlipRatio * 1.35));
      const speedFactor = Math.min(2.2, vehicle.speedKmh / 95);
      this.currentDriftScore += 220 * slipFactor * speedFactor * dt;
      this.driftComboTimerSec = COMBO_WINDOW_SEC;
    } else if (this.currentDriftScore > 0) {
      this.bankCurrentDrift();
    }

    if (this.driftComboTimerSec > 0) {
      this.driftComboTimerSec = Math.max(0, this.driftComboTimerSec - dt);
      if (this.driftComboTimerSec === 0 && this.currentDriftScore === 0) {
        this.driftComboIndex = 0;
      }
    }

    // 2. Near-Miss Detection (passing within 3.9m of an AI opponent at >60 km/h cleanly)
    for (let i = 0; i < ctx.nearbyAiPositions.length; i++) {
      const cd = Math.max(0, (this.nearMissCooldowns.get(i) ?? 0) - dt);
      this.nearMissCooldowns.set(i, cd);
      if (cd > 0 || this.lastCollisionTimerSec < 0.7 || vehicle.speedKmh < 60) continue;

      const ai = ctx.nearbyAiPositions[i];
      const dx = vehicle.position[0] - ai.x;
      const dz = vehicle.position[2] - ai.z;
      const distSq = dx * dx + dz * dz;
      const relSpeed = Math.abs(vehicle.speedMps - ai.speedMps);
      if (distSq <= 3.9 * 3.9 && distSq >= 1.5 * 1.5 && relSpeed > 2.2) {
        this.nearMissCooldowns.set(i, 4.0);
        this.nearMissCount += 1;
        const pts = Math.round(180 + Math.min(220, vehicle.speedKmh * 0.7));
        this.totalScore += pts;
        this.pushBanner('Near Miss!', pts);
      }
    }

    // 3. Clean Overtaking Bonus
    if (ctx.position < this.prevPosition && ctx.raceTimeMs > 2500 && this.lastCollisionTimerSec > 1.4) {
      const gained = this.prevPosition - ctx.position;
      this.cleanOvertakeCount += gained;
      const pts = 320 * gained;
      this.totalScore += pts;
      this.pushBanner('Clean Overtake!', pts);
    }
    this.prevPosition = ctx.position;

    // 4. High-Speed Bonus (> 72% of vehicle max speed cleanly on-track)
    const highSpeedThresh = Math.max(190, ctx.targetSpeedMaxKmh * 0.72);
    if (onTrack && movingForward && vehicle.speedKmh >= highSpeedThresh && this.lastCollisionTimerSec > 1.0) {
      this.highSpeedAccum += (vehicle.speedKmh - highSpeedThresh + 35) * 0.85 * dt;
      if (this.highSpeedAccum >= 120) {
        const chunk = Math.round(this.highSpeedAccum);
        this.highSpeedAccum = 0;
        this.highSpeedBonusTotal += chunk;
        this.totalScore += chunk;
        this.pushBanner('High Speed', chunk);
      }
    } else {
      this.highSpeedAccum = 0;
    }

    // 5. Hard Braking Challenge (clean high-speed deceleration under strong brake pressure)
    if (vehicle.brakeEffective > 0.45 && vehicle.speedKmh > 125 && !vehicle.handbrakeActive && movingForward) {
      if (!this.hardBrakeActive) {
        this.hardBrakeActive = true;
        this.hardBrakePeakSpeedKmh = vehicle.speedKmh;
      } else {
        this.hardBrakePeakSpeedKmh = Math.max(this.hardBrakePeakSpeedKmh, vehicle.speedKmh);
      }
    } else if (this.hardBrakeActive) {
      const dropKmh = this.hardBrakePeakSpeedKmh - vehicle.speedKmh;
      if (dropKmh >= 52 && this.lastCollisionTimerSec > 1.2 && !vehicle.isDrifting) {
        const pts = Math.round(Math.min(340, dropKmh * 2.4));
        this.hardBrakingScore += pts;
        this.totalScore += pts;
        this.pushBanner('Threshold Braking', pts);
      }
      this.hardBrakeActive = false;
      this.hardBrakePeakSpeedKmh = 0;
    }

    // 6. Cornering Skill Score & 7. Perfect Racing-Line Bonus
    const node = racingLine.getNode(projection.sampleIndex);
    const absCurv = Math.abs(node.curvature);
    if (onTrack && movingForward && this.lastCollisionTimerSec > 1.0) {
      if (absCurv > 0.0085 && vehicle.speedKmh >= 75 && vehicle.driftSlipRatio < 0.42) {
        this.corneringAccum += vehicle.speedKmh * 0.9 * dt;
        if (this.corneringAccum >= 110) {
          const pts = Math.round(this.corneringAccum);
          this.corneringAccum = 0;
          this.corneringScore += pts;
          this.totalScore += pts;
          this.pushBanner('Clean Apex', pts);
        }
      }

      const lineError = Math.abs(projection.lateralOffset - node.optimalLateralOffset);
      if (lineError <= 1.75 && vehicle.speedKmh >= 95) {
        this.racingLineAccum += 65 * dt;
        if (this.racingLineAccum >= 95) {
          const pts = Math.round(this.racingLineAccum);
          this.racingLineAccum = 0;
          this.racingLineScore += pts;
          this.totalScore += pts;
          this.pushBanner('Perfect Line', pts);
        }
      }
    }

    // 8. Checkpoint Time Challenge Bonus
    if (ctx.checkpointCrossed !== undefined) {
      const splitMs = ctx.raceTimeMs - this.lastCheckpointTimeMs;
      this.lastCheckpointTimeMs = ctx.raceTimeMs;
      if (splitMs > 1200 && splitMs < 13500 && this.lastCollisionTimerSec > 1.5) {
        this.checkpointBonusCount += 1;
        const pts = 200;
        this.totalScore += pts;
        this.pushBanner('Fast Sector Split', pts);
      }
    }

    return this.getSnapshot();
  }

  getSnapshot(): DrivingSkillTelemetry {
    const mult = COMBO_TIERS[Math.min(COMBO_TIERS.length - 1, this.driftComboIndex)];
    return {
      totalScore: Math.round(this.totalScore),
      currentDriftScore: Math.round(this.currentDriftScore),
      driftCombo: mult,
      driftComboTimer: this.driftComboTimerSec / COMBO_WINDOW_SEC,
      nearMissCount: this.nearMissCount,
      cleanOvertakeCount: this.cleanOvertakeCount,
      highSpeedBonusTotal: Math.round(this.highSpeedBonusTotal),
      hardBrakingScore: Math.round(this.hardBrakingScore),
      corneringScore: Math.round(this.corneringScore),
      racingLineScore: Math.round(this.racingLineScore),
      checkpointBonusCount: this.checkpointBonusCount,
      recentBanner: this.recentBanner,
      recentBannerPoints: this.recentBannerPoints,
    };
  }
}
