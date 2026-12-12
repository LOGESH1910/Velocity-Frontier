import { MinimapRacerDot, RacerStanding, VehicleId } from '../core/types';
import { advanceCheckpointProgress } from '../physics/vehicleDynamics';

export interface RacerProgressInput {
  racerId: string;
  name: string;
  number: string;
  isPlayer: boolean;
  vehicleId: VehicleId;
  vehicleName: string;
  paintColor: string;
  position3D: { x: number; y: number; z: number };
  splineT: number; // 0..1 nearest spline coordinate
  minimapXY: [number, number];
  speedKmh: number;
  aiState?: RacerStanding['aiState'];
  gridOrder?: number;
}

export interface CheckpointTarget {
  index: number;
  position: { x: number; y: number; z: number };
  radius: number;
}

interface InternalRacerRecord {
  racerId: string;
  name: string;
  number: string;
  isPlayer: boolean;
  vehicleId: VehicleId;
  vehicleName: string;
  paintColor: string;
  gridOrder: number;
  currentLap: number;
  nextCheckpointIndex: number;
  lapProgress: number;
  totalProgress: number;
  sortProgress: number;
  speedKmh: number;
  topSpeedKmh: number;
  finished: boolean;
  finishOrder: number | null;
  finishTimeMs: number | null;
  currentLapTimeMs: number;
  bestLapTimeMs: number | null;
  minimapXY: [number, number];
  aiState?: RacerStanding['aiState'];
}

export interface PositionSnapshot {
  standings: RacerStanding[];
  minimapDots: MinimapRacerDot[];
  playerPosition: number;
  totalRacers: number;
  gapAheadMs: number | null;
  gapBehindMs: number | null;
  aheadName: string | null;
  behindName: string | null;
}

export class RacePositionManager {
  private totalLaps = 2;
  private totalCheckpoints = 8;
  private totalLengthM = 1600;
  private finishCounter = 0;
  private records = new Map<string, InternalRacerRecord>();

  reset(
    racers: Omit<
      RacerProgressInput,
      'position3D' | 'splineT' | 'minimapXY' | 'speedKmh'
    >[],
    totalLaps: number,
    totalCheckpoints: number,
    totalLengthM: number,
  ): void {
    this.totalLaps = totalLaps;
    this.totalCheckpoints = totalCheckpoints;
    this.totalLengthM = Math.max(200, totalLengthM);
    this.finishCounter = 0;
    this.records.clear();

    for (let i = 0; i < racers.length; i++) {
      const r = racers[i];
      this.records.set(r.racerId, {
        racerId: r.racerId,
        name: r.name,
        number: r.number,
        isPlayer: r.isPlayer,
        vehicleId: r.vehicleId,
        vehicleName: r.vehicleName,
        paintColor: r.paintColor,
        gridOrder: r.gridOrder ?? i,
        currentLap: 1,
        nextCheckpointIndex: 1,
        lapProgress: 0,
        totalProgress: 0,
        sortProgress: -0.001 * (r.gridOrder ?? i),
        speedKmh: 0,
        topSpeedKmh: 0,
        finished: false,
        finishOrder: null,
        finishTimeMs: null,
        currentLapTimeMs: 0,
        bestLapTimeMs: null,
        minimapXY: [0.5, 0.5],
        aiState: r.aiState,
      });
    }
  }

  /**
   * Maps raw splineT (0..1) into validated lap progress bounded to the current sequential
   * checkpoint sector so driving backwards behind Start/Finish never registers 0.99 progress!
   */
  static computeValidatedLapProgress(
    nextCheckpointIndex: number,
    totalCheckpoints: number,
    splineT: number,
  ): number {
    const sectorSize = 1 / Math.max(1, totalCheckpoints);
    // Sector currently being traversed ends at nextCheckpointIndex
    // Before gate 1 is crossed (nextCp=1): valid sector is [0, sectorSize] (behind gate 0 maps to 0)
    const sectorIdx =
      nextCheckpointIndex === 0 ? totalCheckpoints - 1 : nextCheckpointIndex - 1;
    const minT = sectorIdx * sectorSize;
    const maxT = nextCheckpointIndex === 0 ? 1.0 : nextCheckpointIndex * sectorSize;

    // Handle pre-start grid behind start/finish (t ~ 0.96..0.999 while nextCp === 1)
    if (nextCheckpointIndex === 1 && splineT > 0.75) {
      return 0;
    }
    // Near finish on final sector (nextCp === 0)
    if (nextCheckpointIndex === 0 && splineT < 0.25) {
      return 1.0;
    }

    const clamped = Math.min(maxT + sectorSize * 0.15, Math.max(minT - sectorSize * 0.08, splineT));
    return Math.min(1, Math.max(0, clamped));
  }

  updateAll(
    dt: number,
    raceTimeMs: number,
    inputs: RacerProgressInput[],
    checkpoints: CheckpointTarget[],
    canAdvanceCheckpoints: boolean,
  ): PositionSnapshot {
    const dtMs = dt * 1000;

    for (let i = 0; i < inputs.length; i++) {
      const inp = inputs[i];
      const rec = this.records.get(inp.racerId);
      if (!rec) continue;

      rec.speedKmh = inp.speedKmh;
      if (inp.speedKmh > rec.topSpeedKmh) rec.topSpeedKmh = inp.speedKmh;
      rec.minimapXY = inp.minimapXY;
      rec.aiState = inp.aiState;

      if (!canAdvanceCheckpoints || rec.finished) {
        if (!rec.finished && rec.currentLap === 1 && rec.nextCheckpointIndex === 1 && inp.splineT > 0.75) {
          rec.sortProgress = inp.splineT - 1.0;
        }
        continue;
      }

      rec.currentLapTimeMs += dtMs;

      // Validate sequential checkpoint crossing (same rules for AI & player)
      const cp = checkpoints[rec.nextCheckpointIndex];
      if (cp) {
        const dx = inp.position3D.x - cp.position.x;
        const dy = inp.position3D.y - cp.position.y;
        const dz = inp.position3D.z - cp.position.z;
        const triggerR = cp.radius + 3.0;
        if (dx * dx + dy * dy * 0.4 + dz * dz <= triggerR * triggerR) {
          const res = advanceCheckpointProgress(
            {
              currentLap: rec.currentLap,
              totalLaps: this.totalLaps,
              nextCheckpointIndex: rec.nextCheckpointIndex,
              totalCheckpoints: this.totalCheckpoints,
            },
            cp.index,
          );
          if (res.accepted) {
            rec.nextCheckpointIndex = res.nextCheckpointIndex;
            if (res.lapCompleted) {
              if (rec.bestLapTimeMs === null || rec.currentLapTimeMs < rec.bestLapTimeMs) {
                rec.bestLapTimeMs = rec.currentLapTimeMs;
              }
              rec.currentLapTimeMs = 0;
            }
            if (res.raceFinished) {
              rec.finished = true;
              rec.finishOrder = ++this.finishCounter;
              rec.finishTimeMs = Math.round(raceTimeMs);
              rec.lapProgress = 1;
              rec.totalProgress = this.totalLaps;
              rec.sortProgress = this.totalLaps;
            } else {
              rec.currentLap = res.currentLap;
            }
          }
        }
      }

      if (!rec.finished) {
        rec.lapProgress = RacePositionManager.computeValidatedLapProgress(
          rec.nextCheckpointIndex,
          this.totalCheckpoints,
          inp.splineT,
        );
        rec.totalProgress = rec.currentLap - 1 + rec.lapProgress;
        rec.sortProgress =
          rec.currentLap === 1 && rec.nextCheckpointIndex === 1 && inp.splineT > 0.75
            ? inp.splineT - 1.0
            : rec.totalProgress;
      }
    }

    // Sort finishers first by finishOrder, then active racers by sortProgress desc (grid order tiebreak)
    const sorted = Array.from(this.records.values()).sort((a, b) => {
      if (a.finished && b.finished) {
        return (a.finishOrder ?? 99) - (b.finishOrder ?? 99);
      }
      if (a.finished) return -1;
      if (b.finished) return 1;
      if (Math.abs(b.sortProgress - a.sortProgress) > 1e-5) {
        return b.sortProgress - a.sortProgress;
      }
      if (a.gridOrder !== b.gridOrder) {
        return a.gridOrder - b.gridOrder;
      }
      return b.speedKmh - a.speedKmh;
    });

    const leader = sorted[0];
    const refSpeedMps = Math.max(24, (leader?.speedKmh ?? 160) / 3.6);
    const standings: RacerStanding[] = [];
    const minimapDots: MinimapRacerDot[] = [];

    for (let i = 0; i < sorted.length; i++) {
      const r = sorted[i];
      const position = i + 1;
      let gapMs: number | null = 0;

      if (i > 0 && leader) {
        if (r.finished && leader.finished && r.finishTimeMs !== null && leader.finishTimeMs !== null) {
          gapMs = Math.max(0, r.finishTimeMs - leader.finishTimeMs);
        } else {
          const progressDiff = Math.max(0, leader.sortProgress - r.sortProgress);
          const distDiffM = progressDiff * this.totalLengthM;
          const avgSpeed = Math.max(22, ((r.speedKmh + leader.speedKmh) * 0.5) / 3.6 || refSpeedMps);
          gapMs = Math.round((distDiffM / avgSpeed) * 1000);
        }
      }

      standings.push({
        racerId: r.racerId,
        name: r.name,
        number: r.number,
        isPlayer: r.isPlayer,
        vehicleId: r.vehicleId,
        vehicleName: r.vehicleName,
        paintColor: r.paintColor,
        position,
        currentLap: r.currentLap,
        totalLaps: this.totalLaps,
        nextCheckpointIndex: r.nextCheckpointIndex,
        lapProgress: r.lapProgress,
        totalProgress: r.totalProgress,
        speedKmh: Math.round(r.speedKmh),
        topSpeedKmh: Math.round(r.topSpeedKmh),
        gapMs,
        finished: r.finished,
        finishTimeMs: r.finishTimeMs,
        bestLapTimeMs: r.bestLapTimeMs ? Math.round(r.bestLapTimeMs) : null,
        aiState: r.aiState,
      });

      minimapDots.push({
        racerId: r.racerId,
        isPlayer: r.isPlayer,
        x: r.minimapXY[0],
        y: r.minimapXY[1],
        color: r.isPlayer ? '#00E5FF' : r.paintColor,
        position,
      });
    }

    const playerIdx = standings.findIndex((s) => s.isPlayer);
    const playerStanding = playerIdx >= 0 ? standings[playerIdx] : standings[0];
    const aheadStanding = playerIdx > 0 ? standings[playerIdx - 1] : null;
    const behindStanding = playerIdx >= 0 && playerIdx < standings.length - 1 ? standings[playerIdx + 1] : null;

    const gapAheadMs =
      aheadStanding && playerStanding && playerStanding.gapMs !== null && aheadStanding.gapMs !== null
        ? Math.max(0, playerStanding.gapMs - aheadStanding.gapMs)
        : null;
    const gapBehindMs =
      behindStanding && playerStanding && playerStanding.gapMs !== null && behindStanding.gapMs !== null
        ? Math.max(0, behindStanding.gapMs - playerStanding.gapMs)
        : null;

    return {
      standings,
      minimapDots,
      playerPosition: playerStanding?.position ?? 1,
      totalRacers: standings.length,
      gapAheadMs,
      gapBehindMs,
      aheadName: aheadStanding?.name ?? null,
      behindName: behindStanding?.name ?? null,
    };
  }
}
