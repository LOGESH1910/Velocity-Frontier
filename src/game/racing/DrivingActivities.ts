import * as THREE from 'three';
import {
  ActivityMedal,
  ActivityRecord,
  ActivityResultSummary,
  ActivityRuntimeTelemetry,
  ActivityTypeId,
  DrivingSkillTelemetry,
  VehicleRuntimeState,
  WorldId,
} from '../core/types';
import { AIRacingLine, TrackProjection } from '../ai/AIRacingLine';
import { WORLD_PRESENTATION, getTrackById } from '../tracks/worldCatalog';

export interface DrivingActivityDef {
  id: ActivityTypeId;
  title: string;
  subtitle: string;
  description: string;
  worldId: WorldId;
  trackId: string;
  imageUrl: string;
  withAiOpponents: boolean;
  laps: number;
  timeLimitMs: number | null;
  targetBronze: number;
  targetSilver: number;
  targetGold: number;
  metricUnit: string;
  higherIsBetter: boolean;
  rewardCredits: { bronze: number; silver: number; gold: number };
  rewardXp: { bronze: number; silver: number; gold: number };
}

export const DRIVING_ACTIVITIES: DrivingActivityDef[] = [
  {
    id: 'speed_trial',
    title: 'Speed Trial',
    subtitle: 'Velocity Hold · Azure Coast',
    description: 'Reach 235 km/h and hold peak velocity cleanly on Ocean Edge Sprint without wall contact.',
    worldId: 'azure_coast',
    trackId: 'ocean_edge_sprint',
    imageUrl: WORLD_PRESENTATION.azure_coast.imageUrl ?? '',
    withAiOpponents: false,
    laps: 1,
    timeLimitMs: 55000,
    targetBronze: 220,
    targetSilver: 250,
    targetGold: 280,
    metricUnit: 'KM/H',
    higherIsBetter: true,
    rewardCredits: { bronze: 2400, silver: 4000, gold: 6500 },
    rewardXp: { bronze: 260, silver: 420, gold: 680 },
  },
  {
    id: 'drift_challenge',
    title: 'Drift Challenge',
    subtitle: 'Controlled Slide · Dustline Desert',
    description: 'Initiate controlled rear-wheel drifts through canyon bends and build combo multipliers.',
    worldId: 'dustline_desert',
    trackId: 'red_canyon_run',
    imageUrl: WORLD_PRESENTATION.dustline_desert.imageUrl ?? '',
    withAiOpponents: false,
    laps: 1,
    timeLimitMs: 75000,
    targetBronze: 1600,
    targetSilver: 3000,
    targetGold: 4800,
    metricUnit: 'PTS',
    higherIsBetter: true,
    rewardCredits: { bronze: 2600, silver: 4400, gold: 7000 },
    rewardXp: { bronze: 280, silver: 450, gold: 720 },
  },
  {
    id: 'precision_cornering',
    title: 'Precision Cornering',
    subtitle: 'Apex Mastery · Apex Alpine',
    description: 'Carve mountain switchbacks at high speed along the apex line without excessive sliding.',
    worldId: 'apex_alpine',
    trackId: 'summit_pass',
    imageUrl: WORLD_PRESENTATION.apex_alpine.imageUrl ?? '',
    withAiOpponents: false,
    laps: 1,
    timeLimitMs: 85000,
    targetBronze: 1200,
    targetSilver: 2200,
    targetGold: 3400,
    metricUnit: 'PTS',
    higherIsBetter: true,
    rewardCredits: { bronze: 2800, silver: 4600, gold: 7200 },
    rewardXp: { bronze: 300, silver: 470, gold: 740 },
  },
  {
    id: 'braking_challenge',
    title: 'Braking Challenge',
    subtitle: 'Threshold Stop · Dustline Desert',
    description: 'Accelerate past 155 km/h down the straight and stop cleanly inside the target braking box.',
    worldId: 'dustline_desert',
    trackId: 'dune_velocity',
    imageUrl: WORLD_PRESENTATION.dustline_desert.imageUrl ?? '',
    withAiOpponents: false,
    laps: 1,
    timeLimitMs: 45000,
    targetBronze: 65,
    targetSilver: 82,
    targetGold: 94,
    metricUnit: '% ACC',
    higherIsBetter: true,
    rewardCredits: { bronze: 2500, silver: 4200, gold: 6600 },
    rewardXp: { bronze: 260, silver: 430, gold: 690 },
  },
  {
    id: 'slalom_challenge',
    title: 'Slalom Challenge',
    subtitle: 'Gate Agility · Wildshadow Forest',
    description: 'Thread through consecutive slalom gates alternating left and right without missing.',
    worldId: 'wildshadow_forest',
    trackId: 'forest_run',
    imageUrl: WORLD_PRESENTATION.wildshadow_forest.imageUrl ?? '',
    withAiOpponents: false,
    laps: 1,
    timeLimitMs: 65000,
    targetBronze: 6,
    targetSilver: 8,
    targetGold: 10,
    metricUnit: 'GATES',
    higherIsBetter: true,
    rewardCredits: { bronze: 2700, silver: 4500, gold: 7100 },
    rewardXp: { bronze: 290, silver: 460, gold: 730 },
  },
  {
    id: 'time_attack',
    title: 'Time Attack',
    subtitle: 'Hot Lap · Neon Metropolis',
    description: 'Deliver a blistering solo hot lap under target split time across wet neon highways.',
    worldId: 'neon_metropolis',
    trackId: 'skyline_rush',
    imageUrl: WORLD_PRESENTATION.neon_metropolis.imageUrl ?? '',
    withAiOpponents: false,
    laps: 1,
    timeLimitMs: 95000,
    targetBronze: 85000,
    targetSilver: 72000,
    targetGold: 62000,
    metricUnit: 'MS',
    higherIsBetter: false,
    rewardCredits: { bronze: 3000, silver: 5000, gold: 8000 },
    rewardXp: { bronze: 320, silver: 520, gold: 820 },
  },
  {
    id: 'clean_overtake',
    title: 'Clean Overtake',
    subtitle: 'Traffic Duel · Neon Metropolis',
    description: 'Thread past competitive rivals on Midnight Express without collisions.',
    worldId: 'neon_metropolis',
    trackId: 'midnight_express',
    imageUrl: WORLD_PRESENTATION.neon_metropolis.imageUrl ?? '',
    withAiOpponents: true,
    laps: 1,
    timeLimitMs: 90000,
    targetBronze: 3,
    targetSilver: 5,
    targetGold: 7,
    metricUnit: 'PASSES',
    higherIsBetter: true,
    rewardCredits: { bronze: 3200, silver: 5200, gold: 8400 },
    rewardXp: { bronze: 340, silver: 540, gold: 850 },
  },
  {
    id: 'perfect_lap',
    title: 'Perfect Lap',
    subtitle: 'Zero Error · Azure Coast',
    description: 'Complete a full lap on Sunset Cliff Challenge with zero wall impacts and clean lines.',
    worldId: 'azure_coast',
    trackId: 'sunset_cliff_challenge',
    imageUrl: WORLD_PRESENTATION.azure_coast.imageUrl ?? '',
    withAiOpponents: false,
    laps: 1,
    timeLimitMs: 110000,
    targetBronze: 70,
    targetSilver: 85,
    targetGold: 95,
    metricUnit: '% CLEAN',
    higherIsBetter: true,
    rewardCredits: { bronze: 3500, silver: 5600, gold: 9000 },
    rewardXp: { bronze: 360, silver: 580, gold: 900 },
  },
  {
    id: 'stunt_jump',
    title: 'Stunt Jump',
    subtitle: 'Airborne Velocity · Dustline Desert',
    description: 'Hit the desert canyon crest at full boost to achieve maximum airtime & speed.',
    worldId: 'dustline_desert',
    trackId: 'dune_velocity',
    imageUrl: WORLD_PRESENTATION.dustline_desert.imageUrl ?? '',
    withAiOpponents: false,
    laps: 1,
    timeLimitMs: 50000,
    targetBronze: 175,
    targetSilver: 215,
    targetGold: 255,
    metricUnit: 'KM/H JUMP',
    higherIsBetter: true,
    rewardCredits: { bronze: 2800, silver: 4600, gold: 7400 },
    rewardXp: { bronze: 290, silver: 470, gold: 750 },
  },
  {
    id: 'precision_parking',
    title: 'Precision Parking',
    subtitle: 'Tight Maneuver · Neon Metropolis',
    description: 'Thread into the marked downtown bay and come to a full stop centered in the box.',
    worldId: 'neon_metropolis',
    trackId: 'skyline_rush',
    imageUrl: WORLD_PRESENTATION.neon_metropolis.imageUrl ?? '',
    withAiOpponents: false,
    laps: 1,
    timeLimitMs: 45000,
    targetBronze: 70,
    targetSilver: 85,
    targetGold: 95,
    metricUnit: '% ALIGN',
    higherIsBetter: true,
    rewardCredits: { bronze: 2400, silver: 4100, gold: 6500 },
    rewardXp: { bronze: 250, silver: 420, gold: 660 },
  },
  {
    id: 'checkpoint_rush',
    title: 'Checkpoint Rush',
    subtitle: 'Gate Blitz · Azure Coast',
    description: 'Blast through 8 timed sector gates before the decaying clock hits zero.',
    worldId: 'azure_coast',
    trackId: 'palmstorm_circuit',
    imageUrl: WORLD_PRESENTATION.azure_coast.imageUrl ?? '',
    withAiOpponents: false,
    laps: 1,
    timeLimitMs: 68000,
    targetBronze: 5,
    targetSilver: 7,
    targetGold: 8,
    metricUnit: 'GATES',
    higherIsBetter: true,
    rewardCredits: { bronze: 2900, silver: 4800, gold: 7600 },
    rewardXp: { bronze: 310, silver: 490, gold: 780 },
  },
  {
    id: 'highway_speed',
    title: 'Highway Speed Trial',
    subtitle: 'Traffic Threading · Neon Metropolis',
    description: 'Sustain high speed through live highway traffic without collisions.',
    worldId: 'neon_metropolis',
    trackId: 'midnight_express',
    imageUrl: WORLD_PRESENTATION.neon_metropolis.imageUrl ?? '',
    withAiOpponents: false,
    laps: 1,
    timeLimitMs: 65000,
    targetBronze: 210,
    targetSilver: 245,
    targetGold: 275,
    metricUnit: 'KM/H',
    higherIsBetter: true,
    rewardCredits: { bronze: 3100, silver: 5100, gold: 8200 },
    rewardXp: { bronze: 330, silver: 520, gold: 820 },
  },
  {
    id: 'offroad_challenge',
    title: 'Off-Road Raid',
    subtitle: 'Mud & Gravel · Wildshadow Forest',
    description: 'Tame loose forest mud and timber bridges across Emerald Valley.',
    worldId: 'wildshadow_forest',
    trackId: 'emerald_valley',
    imageUrl: WORLD_PRESENTATION.wildshadow_forest.imageUrl ?? '',
    withAiOpponents: true,
    laps: 1,
    timeLimitMs: 95000,
    targetBronze: 1,
    targetSilver: 2,
    targetGold: 3,
    metricUnit: 'LAP CLEAR',
    higherIsBetter: true,
    rewardCredits: { bronze: 3300, silver: 5400, gold: 8600 },
    rewardXp: { bronze: 350, silver: 550, gold: 860 },
  },
  {
    id: 'endurance_drive',
    title: 'Endurance Drive',
    subtitle: 'Alpine Stamina · Apex Alpine',
    description: 'Complete 2 demanding high-altitude laps across Eagle Ridge in icy conditions.',
    worldId: 'apex_alpine',
    trackId: 'eagle_ridge',
    imageUrl: WORLD_PRESENTATION.apex_alpine.imageUrl ?? '',
    withAiOpponents: true,
    laps: 2,
    timeLimitMs: 185000,
    targetBronze: 1,
    targetSilver: 2,
    targetGold: 3,
    metricUnit: 'STAGES',
    higherIsBetter: true,
    rewardCredits: { bronze: 4000, silver: 6500, gold: 10500 },
    rewardXp: { bronze: 420, silver: 680, gold: 1050 },
  },
  {
    id: 'pursuit_escape',
    title: 'Pursuit Escape',
    subtitle: 'Heat Evade · Neon Metropolis',
    description: 'Outrun interceptor units in Midnight Express and maintain >38m separation for 5.5s.',
    worldId: 'neon_metropolis',
    trackId: 'cyber_district_gp',
    imageUrl: WORLD_PRESENTATION.neon_metropolis.imageUrl ?? '',
    withAiOpponents: true,
    laps: 1,
    timeLimitMs: 95000,
    targetBronze: 1,
    targetSilver: 2,
    targetGold: 3,
    metricUnit: 'HEAT',
    higherIsBetter: true,
    rewardCredits: { bronze: 3800, silver: 6200, gold: 9800 },
    rewardXp: { bronze: 400, silver: 640, gold: 980 },
  },
];

export function getActivityById(id: ActivityTypeId): DrivingActivityDef {
  return DRIVING_ACTIVITIES.find((a) => a.id === id) ?? DRIVING_ACTIVITIES[0];
}

export function evaluateActivityMedal(def: DrivingActivityDef, metricValue: number, passed: boolean): ActivityMedal {
  if (!passed) return 'none';
  if (def.higherIsBetter) {
    if (metricValue >= def.targetGold) return 'gold';
    if (metricValue >= def.targetSilver) return 'silver';
    if (metricValue >= def.targetBronze) return 'bronze';
    return 'none';
  } else {
    if (metricValue <= def.targetGold) return 'gold';
    if (metricValue <= def.targetSilver) return 'silver';
    if (metricValue <= def.targetBronze) return 'bronze';
    return 'none';
  }
}

export interface ActivityGateMarker {
  index: number;
  position: THREE.Vector3;
  tangent: THREE.Vector3;
  lateralOffset: number;
  width: number;
  passed: boolean;
  kind: 'slalom' | 'braking_zone' | 'drift_zone';
}

export class ActivitySessionRunner {
  public readonly def: DrivingActivityDef;
  private elapsedMs = 0;
  private status: 'active' | 'passed' | 'failed' = 'active';
  private penaltyCount = 0;
  private peakSpeedKmh = 0;
  private speedHoldSec = 0;
  private brakingReachedEntrySpeed = false;
  private brakingAccuracy = 0;
  private gatesPassed = 0;
  private activeGateIdx = 0;
  private gates: ActivityGateMarker[] = [];
  private cleanSeconds = 0;
  private totalActiveSeconds = 0;
  private lapCompleted = false;

  constructor(activityId: ActivityTypeId, racingLine: AIRacingLine) {
    this.def = getActivityById(activityId);
    this.buildGates(racingLine);
  }

  private buildGates(racingLine: AIRacingLine): void {
    const nodeCount = racingLine.nodes.length;
    this.gates = [];
    if (this.def.id === 'slalom_challenge') {
      const totalGates = 10;
      for (let i = 0; i < totalGates; i++) {
        const tFrac = 0.06 + (i / totalGates) * 0.56;
        const idx = Math.floor(tFrac * nodeCount) % nodeCount;
        const node = racingLine.getNode(idx);
        const side = i % 2 === 0 ? 1 : -1;
        const lat = side * Math.min(3.4, racingLine.trackHalfWidth * 0.45);
        const pos = node.position.clone().addScaledVector(node.right, lat);
        this.gates.push({
          index: i,
          position: pos,
          tangent: node.tangent.clone(),
          lateralOffset: lat,
          width: 4.8,
          passed: false,
          kind: 'slalom',
        });
      }
      } else if (this.def.id === 'braking_challenge' || this.def.id === 'precision_parking') {
      const idx = Math.floor((this.def.id === 'precision_parking' ? 0.08 : 0.16) * nodeCount) % nodeCount;
      const node = racingLine.getNode(idx);
      const lat = this.def.id === 'precision_parking' ? Math.min(3.5, racingLine.trackHalfWidth * 0.45) : 0;
      this.gates.push({
        index: 0,
        position: node.position.clone().addScaledVector(node.right, lat),
        tangent: node.tangent.clone(),
        lateralOffset: lat,
        width: this.def.id === 'precision_parking' ? 7.5 : 14.0,
        passed: false,
        kind: 'braking_zone',
      });
    } else if (this.def.id === 'checkpoint_rush' || this.def.id === 'stunt_jump') {
      const totalGates = this.def.id === 'stunt_jump' ? 1 : 8;
      for (let i = 0; i < totalGates; i++) {
        const tFrac = this.def.id === 'stunt_jump' ? 0.14 : 0.09 + (i / totalGates) * 0.72;
        const idx = Math.floor(tFrac * nodeCount) % nodeCount;
        const node = racingLine.getNode(idx);
        this.gates.push({
          index: i,
          position: node.position.clone(),
          tangent: node.tangent.clone(),
          lateralOffset: 0,
          width: 7.5,
          passed: false,
          kind: 'slalom',
        });
      }
    } else if (this.def.id === 'drift_challenge') {
      // Mark curved sections as drift zones
      for (let i = 0; i < 4; i++) {
        const idx = Math.floor((0.15 + i * 0.2) * nodeCount) % nodeCount;
        const node = racingLine.getNode(idx);
        this.gates.push({
          index: i,
          position: node.position.clone(),
          tangent: node.tangent.clone(),
          lateralOffset: 0,
          width: 12.0,
          passed: false,
          kind: 'drift_zone',
        });
      }
    }
  }

  getGates(): ActivityGateMarker[] {
    return this.gates;
  }

  markLapCompleted(): void {
    this.lapCompleted = true;
  }

  tick(
    dt: number,
    canDrive: boolean,
    vehicle: VehicleRuntimeState,
    projection: TrackProjection,
    racingLine: AIRacingLine,
    skill: DrivingSkillTelemetry,
  ): ActivityRuntimeTelemetry {
    if (!canDrive || this.status !== 'active') {
      return this.getTelemetry(skill);
    }

    this.elapsedMs += dt * 1000;
    this.totalActiveSeconds += dt;
    if (vehicle.speedKmh > this.peakSpeedKmh) {
      this.peakSpeedKmh = vehicle.speedKmh;
    }

    const offTrack = Math.abs(projection.lateralOffset) > racingLine.trackHalfWidth - 0.3;
    if (vehicle.collisionImpulse > 0.16) {
      this.penaltyCount += 1;
    } else if (!offTrack) {
      this.cleanSeconds += dt;
    }

    switch (this.def.id) {
      case 'speed_trial': {
        if (vehicle.speedKmh >= this.def.targetBronze) {
          this.speedHoldSec += dt;
        } else {
          this.speedHoldSec = Math.max(0, this.speedHoldSec - dt * 0.5);
        }
        if (this.speedHoldSec >= 3.0) {
          this.status = 'passed';
        }
        break;
      }

      case 'drift_challenge': {
        if (skill.totalScore >= this.def.targetGold) {
          this.status = 'passed';
        } else if (this.lapCompleted && skill.totalScore >= this.def.targetBronze) {
          this.status = 'passed';
        }
        break;
      }

      case 'precision_cornering': {
        const netCornerScore = Math.max(0, skill.corneringScore + skill.racingLineScore - this.penaltyCount * 200);
        if (netCornerScore >= this.def.targetGold || (this.lapCompleted && netCornerScore >= this.def.targetBronze)) {
          this.status = 'passed';
        }
        break;
      }

      case 'braking_challenge': {
        if (vehicle.speedKmh >= 145) {
          this.brakingReachedEntrySpeed = true;
        }
        const zone = this.gates[0];
        if (zone) {
          const dist = Math.hypot(
            vehicle.position[0] - zone.position.x,
            vehicle.position[2] - zone.position.z,
          );
          if (dist < 16 && this.brakingReachedEntrySpeed && vehicle.speedKmh < 8) {
            zone.passed = true;
            this.brakingAccuracy = Math.round(Math.max(55, Math.min(100, 100 - dist * 2.6)));
            this.status = 'passed';
          }
        }
        break;
      }

      case 'slalom_challenge': {
        const gate = this.gates[this.activeGateIdx];
        if (gate) {
          const dx = vehicle.position[0] - gate.position.x;
          const dz = vehicle.position[2] - gate.position.z;
          const dist = Math.hypot(dx, dz);
          if (dist <= gate.width) {
            gate.passed = true;
            this.gatesPassed += 1;
            this.activeGateIdx += 1;
            if (this.gatesPassed >= this.gates.length) {
              this.status = 'passed';
            }
          }
        }
        break;
      }

      case 'time_attack': {
        if (this.lapCompleted) {
          this.status = this.elapsedMs <= this.def.targetBronze ? 'passed' : 'failed';
        }
        break;
      }

      case 'clean_overtake': {
        if (skill.cleanOvertakeCount >= this.def.targetGold || (this.lapCompleted && skill.cleanOvertakeCount >= this.def.targetBronze)) {
          this.status = 'passed';
        }
        break;
      }

      case 'perfect_lap': {
        if (this.penaltyCount >= 3) {
          this.status = 'failed';
        } else if (this.lapCompleted) {
          const cleanliness = this.getCleanlinessPercent();
          this.status = cleanliness >= this.def.targetBronze ? 'passed' : 'failed';
        }
        break;
      }

      case 'stunt_jump': {
        const gate = this.gates[0];
        if (gate) {
          const dist = Math.hypot(
            vehicle.position[0] - gate.position.x,
            vehicle.position[2] - gate.position.z,
          );
          if (dist <= gate.width && vehicle.speedKmh >= this.def.targetBronze) {
            gate.passed = true;
            this.status = 'passed';
          }
        }
        break;
      }

      case 'precision_parking': {
        const zone = this.gates[0];
        if (zone) {
          const dist = Math.hypot(
            vehicle.position[0] - zone.position.x,
            vehicle.position[2] - zone.position.z,
          );
          if (dist <= 6.5 && vehicle.speedKmh < 4) {
            zone.passed = true;
            this.brakingAccuracy = Math.round(Math.max(60, Math.min(100, 100 - dist * 5.2)));
            this.status = 'passed';
          }
        }
        break;
      }

      case 'checkpoint_rush': {
        const gate = this.gates[this.activeGateIdx];
        if (gate) {
          const dist = Math.hypot(
            vehicle.position[0] - gate.position.x,
            vehicle.position[2] - gate.position.z,
          );
          if (dist <= gate.width) {
            gate.passed = true;
            this.gatesPassed += 1;
            this.activeGateIdx += 1;
            if (this.gatesPassed >= this.gates.length) {
              this.status = 'passed';
            }
          }
        }
        break;
      }

      case 'highway_speed': {
        if (vehicle.speedKmh >= this.def.targetBronze && this.penaltyCount < 2) {
          this.speedHoldSec += dt;
        } else {
          this.speedHoldSec = Math.max(0, this.speedHoldSec - dt * 0.4);
        }
        if (this.speedHoldSec >= 3.2) {
          this.status = 'passed';
        }
        break;
      }

      case 'offroad_challenge':
      case 'endurance_drive': {
        if (this.lapCompleted) {
          this.status = 'passed';
        }
        break;
      }

      case 'pursuit_escape': {
        // Handled by PursuitSystem via markPursuitOutcome
        break;
      }
    }

    if (this.status === 'active' && this.def.timeLimitMs !== null && this.elapsedMs >= this.def.timeLimitMs) {
      const metric = this.getMetricValue(skill);
      if (
        this.def.id === 'drift_challenge' ||
        this.def.id === 'precision_cornering' ||
        this.def.id === 'slalom_challenge' ||
        this.def.id === 'checkpoint_rush' ||
        this.def.id === 'clean_overtake'
      ) {
        this.status = metric >= this.def.targetBronze ? 'passed' : 'failed';
      } else {
        this.status = 'failed';
      }
    }

    return this.getTelemetry(skill);
  }

  private getCleanlinessPercent(): number {
    const ratio = this.totalActiveSeconds > 0 ? this.cleanSeconds / this.totalActiveSeconds : 1;
    return Math.round(Math.max(0, Math.min(100, ratio * 100 - this.penaltyCount * 12)));
  }

  private getMetricValue(skill: DrivingSkillTelemetry): number {
    switch (this.def.id) {
      case 'speed_trial':
        return Math.round(this.peakSpeedKmh);
      case 'drift_challenge':
        return Math.round(skill.totalScore);
      case 'precision_cornering':
        return Math.max(0, Math.round(skill.corneringScore + skill.racingLineScore - this.penaltyCount * 200));
      case 'braking_challenge':
        return this.brakingAccuracy;
      case 'slalom_challenge':
        return this.gatesPassed;
      case 'time_attack':
        return Math.round(this.elapsedMs);
      case 'clean_overtake':
        return skill.cleanOvertakeCount;
      case 'perfect_lap':
        return this.getCleanlinessPercent();
      case 'stunt_jump':
      case 'highway_speed':
        return Math.round(this.peakSpeedKmh);
      case 'precision_parking':
        return this.brakingAccuracy;
      case 'checkpoint_rush':
        return this.gatesPassed;
      case 'offroad_challenge':
      case 'endurance_drive':
        return this.lapCompleted ? (this.penaltyCount === 0 ? 3 : this.penaltyCount <= 2 ? 2 : 1) : 0;
      case 'pursuit_escape':
        return this.pursuitHeatOutcome;
    }
  }

  private pursuitHeatOutcome = 0;

  markPursuitOutcome(escaped: boolean, heatLevel: number): void {
    if (this.def.id !== 'pursuit_escape' || this.status !== 'active') return;
    this.pursuitHeatOutcome = escaped ? Math.max(1, Math.min(3, heatLevel)) : 0;
    this.status = escaped ? 'passed' : 'failed';
  }

  getTelemetry(skill: DrivingSkillTelemetry): ActivityRuntimeTelemetry {
    const metric = this.getMetricValue(skill);
    let progressFraction = 0;
    let progressText = '';
    let objectiveLabel = '';

    switch (this.def.id) {
      case 'speed_trial':
        objectiveLabel = `Hold ${this.def.targetBronze}+ KM/H for 3.0s`;
        progressFraction = Math.min(1, this.speedHoldSec / 3.0);
        progressText = `${this.speedHoldSec.toFixed(1)}s / 3.0s · Peak ${metric} KM/H`;
        break;
      case 'drift_challenge':
        objectiveLabel = `Target ${this.def.targetBronze.toLocaleString()} Drift PTS`;
        progressFraction = Math.min(1, metric / this.def.targetGold);
        progressText = `${metric.toLocaleString()} / ${this.def.targetGold.toLocaleString()} PTS`;
        break;
      case 'precision_cornering':
        objectiveLabel = `Apex & Line Score (${this.def.targetBronze}+)`;
        progressFraction = Math.min(1, metric / this.def.targetGold);
        progressText = `${metric.toLocaleString()} PTS · ${this.penaltyCount} Hits`;
        break;
      case 'braking_challenge':
        objectiveLabel = this.brakingReachedEntrySpeed
          ? 'Stop inside target braking box!'
          : 'Accelerate past 145 KM/H toward box';
        progressFraction = this.brakingReachedEntrySpeed ? (this.status === 'passed' ? 1 : 0.65) : 0.25;
        progressText = this.status === 'passed' ? `${metric}% Accuracy` : this.brakingReachedEntrySpeed ? 'BRAKE ZONE AHEAD' : 'BUILD SPEED';
        break;
      case 'slalom_challenge':
        objectiveLabel = `Pass Slalom Gates (${this.gatesPassed}/${this.gates.length})`;
        progressFraction = this.gatesPassed / Math.max(1, this.gates.length);
        progressText = `${this.gatesPassed} / ${this.gates.length} Gates`;
        break;
      case 'time_attack':
        objectiveLabel = `Beat ${(this.def.targetBronze / 1000).toFixed(1)}s Lap`;
        progressFraction = Math.min(1, this.elapsedMs / this.def.targetBronze);
        progressText = `${(this.elapsedMs / 1000).toFixed(2)}s`;
        break;
      case 'clean_overtake':
        objectiveLabel = `Clean Overtakes (${metric}/${this.def.targetBronze}+)`;
        progressFraction = Math.min(1, metric / this.def.targetGold);
        progressText = `${metric} Clean Passes`;
        break;
      case 'perfect_lap':
        objectiveLabel = `Zero-Error Lap (${metric}% Clean)`;
        progressFraction = metric / 100;
        progressText = `${metric}% Clean · ${this.penaltyCount} Hits`;
        break;
      case 'stunt_jump':
        objectiveLabel = `Hit Jump Gate at ${this.def.targetBronze}+ KM/H`;
        progressFraction = Math.min(1, this.peakSpeedKmh / this.def.targetGold);
        progressText = `Peak ${metric} KM/H`;
        break;
      case 'precision_parking':
        objectiveLabel = 'Park cleanly inside Target Bay';
        progressFraction = this.status === 'passed' ? 1 : 0.4;
        progressText = this.status === 'passed' ? `${metric}% Alignment` : 'BAY AHEAD ON RIGHT';
        break;
      case 'checkpoint_rush':
        objectiveLabel = `Clear ${this.gates.length} Timed Gates`;
        progressFraction = this.gatesPassed / Math.max(1, this.gates.length);
        progressText = `${this.gatesPassed} / ${this.gates.length} Gates`;
        break;
      case 'highway_speed':
        objectiveLabel = `Hold ${this.def.targetBronze}+ KM/H in Traffic`;
        progressFraction = Math.min(1, this.speedHoldSec / 3.2);
        progressText = `${this.speedHoldSec.toFixed(1)}s / 3.2s · ${metric} KM/H`;
        break;
      case 'offroad_challenge':
      case 'endurance_drive':
        objectiveLabel = `Complete ${this.def.laps} Lap(s) Cleanly`;
        progressFraction = this.lapCompleted ? 1 : Math.min(0.95, this.elapsedMs / (this.def.timeLimitMs ?? 90000));
        progressText = `${this.penaltyCount} Hits`;
        break;
      case 'pursuit_escape':
        objectiveLabel = 'Outrun Interceptors (>38m for 5.5s)';
        progressFraction = this.status === 'passed' ? 1 : 0.5;
        progressText = this.status === 'passed' ? 'ESCAPED!' : 'EVADE PURSUIT';
        break;
    }

    return {
      activityId: this.def.id,
      title: this.def.title,
      objectiveLabel,
      progressText,
      progressFraction,
      timeRemainingMs: this.def.timeLimitMs !== null ? Math.max(0, Math.round(this.def.timeLimitMs - this.elapsedMs)) : null,
      score: skill.totalScore,
      penaltyCount: this.penaltyCount,
      status: this.status,
    };
  }

  isFinished(): boolean {
    return this.status !== 'active';
  }

  buildResult(
    vehicleName: string,
    skill: DrivingSkillTelemetry,
    prevRecord?: ActivityRecord,
  ): { summary: ActivityResultSummary; updatedRecord: ActivityRecord } {
    const passed = this.status === 'passed';
    const metricValue = this.getMetricValue(skill);
    const medal = evaluateActivityMedal(this.def, metricValue, passed);
    const trackDef = getTrackById(this.def.trackId);

    const creditsEarned =
      medal === 'gold'
        ? this.def.rewardCredits.gold
        : medal === 'silver'
          ? this.def.rewardCredits.silver
          : medal === 'bronze'
            ? this.def.rewardCredits.bronze
            : 350;
    const xpEarned =
      medal === 'gold'
        ? this.def.rewardXp.gold
        : medal === 'silver'
          ? this.def.rewardXp.silver
          : medal === 'bronze'
            ? this.def.rewardXp.bronze
            : 60;

    const score = Math.max(skill.totalScore, this.def.higherIsBetter ? metricValue : Math.round(100000 / Math.max(1, metricValue / 1000)));
    const prevBest = prevRecord?.bestScore ?? 0;
    const isNewBest = passed && score > prevBest;

    const medalRank: Record<ActivityMedal, number> = { none: 0, bronze: 1, silver: 2, gold: 3 };
    const bestMedal =
      prevRecord && medalRank[prevRecord.medal] > medalRank[medal] ? prevRecord.medal : medal;

    const updatedRecord: ActivityRecord = {
      activityId: this.def.id,
      bestScore: Math.max(prevBest, score),
      bestTimeMs:
        passed && (prevRecord?.bestTimeMs == null || this.elapsedMs < prevRecord.bestTimeMs)
          ? Math.round(this.elapsedMs)
          : (prevRecord?.bestTimeMs ?? null),
      bestMetric: prevRecord
        ? this.def.higherIsBetter
          ? Math.max(prevRecord.bestMetric, metricValue)
          : Math.min(prevRecord.bestMetric || metricValue, metricValue)
        : metricValue,
      medal: bestMedal,
      attempts: (prevRecord?.attempts ?? 0) + 1,
      completed: Boolean(prevRecord?.completed || passed),
    };

    return {
      summary: {
        activityId: this.def.id,
        title: this.def.title,
        trackName: trackDef.name,
        vehicleName,
        passed,
        medal,
        score,
        metricValue,
        metricLabel: this.def.metricUnit,
        elapsedMs: Math.round(this.elapsedMs),
        creditsEarned,
        xpEarned,
        isNewBest,
        skillBreakdown: skill,
      },
      updatedRecord,
    };
  }
}
