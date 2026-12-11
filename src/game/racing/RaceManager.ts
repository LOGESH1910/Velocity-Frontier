import {
  AIDifficulty,
  GameModeId,
  GameStateMode,
  RaceCameraPresetId,
  RacePhase,
  RaceResultSummary,
  RaceTelemetry,
  VehicleRuntimeState,
} from '../core/types';
import { advanceCheckpointProgress } from '../physics/vehicleDynamics';
import { CircuitCheckpoint } from '../tracks/AzureCoastCircuit';
import { PositionSnapshot } from './RacePositionManager';

declare global {
  interface Window {
    CrazyGames?: {
      SDK?: {
        init?: () => Promise<void>;
        game?: {
          gameplayStart?: () => void;
          gameplayStop?: () => void;
          happytime?: () => void;
          loadingStart?: () => void;
          loadingStop?: () => void;
        };
      };
    };
  }
}

export class CrazyGamesBridge {
  private initialized = false;

  async initSafely(): Promise<void> {
    if (this.initialized) return;
    try {
      const sdk = window.CrazyGames?.SDK;
      if (sdk?.init) {
        await sdk.init();
        this.initialized = true;
      }
    } catch {
      // Runs smoothly offline / locally when CrazyGames SDK is absent
    }
  }

  notifyLoadingStart(): void {
    try {
      window.CrazyGames?.SDK?.game?.loadingStart?.();
    } catch {
      // No-op locally
    }
  }

  notifyLoadingStop(): void {
    try {
      window.CrazyGames?.SDK?.game?.loadingStop?.();
    } catch {
      // No-op locally
    }
  }

  notifyGameplayStart(): void {
    try {
      window.CrazyGames?.SDK?.game?.gameplayStart?.();
    } catch {
      // No-op locally
    }
  }

  notifyGameplayStop(): void {
    try {
      window.CrazyGames?.SDK?.game?.gameplayStop?.();
    } catch {
      // No-op locally
    }
  }
}

export interface RaceTickEvents {
  countdownTick?: { value: number; isGo: boolean };
  checkpointCrossed?: number;
  lapCompleted?: number;
  raceFinished?: RaceResultSummary;
}

export class RaceManager {
  private state: GameStateMode = 'title';
  private activeMode: GameModeId = 'career';
  public readonly crazyGames = new CrazyGamesBridge();

  private phase: RacePhase = 'countdown';
  private countdownTimer = 3.2;
  private lastAnnouncedCount = 4;
  private goBannerTimer = 0;

  private currentLap = 1;
  private totalLaps = 2;
  private nextCheckpointIndex = 1;
  private totalCheckpoints = 8;

  private raceTimeMs = 0;
  private currentLapTimeMs = 0;
  private bestLapTimeMs: number | null = null;
  private topSpeedKmh = 0;

  private trackName = 'Ocean Edge Sprint';
  private vehicleName = 'VORTEX X';
  private difficulty: AIDifficulty = 'medium';
  private cameraPreset: RaceCameraPresetId = 'chase';
  private cameraLabel = 'Chase';
  private resultSummary: RaceResultSummary | null = null;

  getState(): GameStateMode {
    return this.state;
  }

  setState(next: GameStateMode): void {
    this.state = next;
    if (typeof document !== 'undefined') {
      document.body.dataset.state = next;
    }
  }

  getActiveMode(): GameModeId {
    return this.activeMode;
  }

  setActiveMode(mode: GameModeId): void {
    this.activeMode = mode;
  }

  startRace(
    trackName: string,
    vehicleName: string,
    totalLaps = 2,
    totalCheckpoints = 8,
    difficulty: AIDifficulty = 'medium',
  ): void {
    this.trackName = trackName;
    this.vehicleName = vehicleName;
    this.totalLaps = totalLaps;
    this.totalCheckpoints = totalCheckpoints;
    this.difficulty = difficulty;
    this.currentLap = 1;
    this.nextCheckpointIndex = 1;
    this.countdownTimer = 3.0;
    this.lastAnnouncedCount = 4;
    this.goBannerTimer = 0;
    this.raceTimeMs = 0;
    this.currentLapTimeMs = 0;
    this.bestLapTimeMs = null;
    this.topSpeedKmh = 0;
    this.resultSummary = null;
    this.phase = 'countdown';
    this.setState('playing');
    this.crazyGames.notifyGameplayStart();
  }

  setCameraInfo(preset: RaceCameraPresetId, label: string): void {
    this.cameraPreset = preset;
    this.cameraLabel = label;
  }

  pause(): void {
    if (this.phase === 'racing' || this.phase === 'countdown') {
      this.phase = 'paused';
      this.setState('paused');
    }
  }

  resume(): void {
    if (this.phase === 'paused') {
      this.phase = this.countdownTimer > 0 ? 'countdown' : 'racing';
      this.setState('playing');
    }
  }

  canDrive(): boolean {
    return this.phase === 'racing';
  }

  getPhase(): RacePhase {
    return this.phase;
  }

  getRaceTimeMs(): number {
    return this.raceTimeMs;
  }

  getBestLapTimeMs(): number | null {
    return this.bestLapTimeMs;
  }

  getTopSpeedKmh(): number {
    return this.topSpeedKmh;
  }

  getNextCheckpointIndex(): number {
    return this.nextCheckpointIndex;
  }

  getResultSummary(): RaceResultSummary | null {
    return this.resultSummary ? { ...this.resultSummary } : null;
  }

  tick(
    dt: number,
    carPosition: { x: number; y: number; z: number },
    vehicleState: VehicleRuntimeState,
    checkpoints: Pick<CircuitCheckpoint, 'index' | 'position' | 'radius'>[],
  ): RaceTickEvents {
    const events: RaceTickEvents = {};

    if (this.phase === 'paused' || this.phase === 'finished') {
      return events;
    }

    if (this.phase === 'countdown') {
      this.countdownTimer -= dt;
      const ceilCount = Math.max(0, Math.ceil(this.countdownTimer));
      if (ceilCount < this.lastAnnouncedCount && ceilCount >= 1) {
        this.lastAnnouncedCount = ceilCount;
        events.countdownTick = { value: ceilCount, isGo: false };
      }
      if (this.countdownTimer <= 0) {
        this.phase = 'racing';
        this.goBannerTimer = 1.0;
        events.countdownTick = { value: 0, isGo: true };
      }
      return events;
    }

    if (this.goBannerTimer > 0) {
      this.goBannerTimer = Math.max(0, this.goBannerTimer - dt);
    }

    const dtMs = dt * 1000;
    this.raceTimeMs += dtMs;
    this.currentLapTimeMs += dtMs;
    if (vehicleState.speedKmh > this.topSpeedKmh) {
      this.topSpeedKmh = vehicleState.speedKmh;
    }

    const targetCp = checkpoints[this.nextCheckpointIndex];
    if (targetCp) {
      const dx = carPosition.x - targetCp.position.x;
      const dy = carPosition.y - targetCp.position.y;
      const dz = carPosition.z - targetCp.position.z;
      const distSq = dx * dx + dy * dy * 0.4 + dz * dz;
      const triggerR = targetCp.radius + 3.0;

      if (distSq <= triggerR * triggerR) {
        const res = advanceCheckpointProgress(
          {
            currentLap: this.currentLap,
            totalLaps: this.totalLaps,
            nextCheckpointIndex: this.nextCheckpointIndex,
            totalCheckpoints: this.totalCheckpoints,
          },
          targetCp.index,
        );

        if (res.accepted) {
          events.checkpointCrossed = targetCp.index;
          this.nextCheckpointIndex = res.nextCheckpointIndex;

          if (res.lapCompleted) {
            if (this.bestLapTimeMs === null || this.currentLapTimeMs < this.bestLapTimeMs) {
              this.bestLapTimeMs = this.currentLapTimeMs;
            }
            events.lapCompleted = this.currentLap;
            this.currentLapTimeMs = 0;
          }

          if (res.raceFinished) {
            this.phase = 'finished';
            this.setState('gameover');
            this.crazyGames.notifyGameplayStop();

            const speedBonus = Math.round(this.topSpeedKmh * 6);
            const positionCredits = 3500 + this.totalLaps * 1250;
            const creditsEarned = positionCredits + speedBonus;
            const xpEarned = 420 + this.totalLaps * 180;
            this.resultSummary = {
              trackName: this.trackName,
              vehicleName: this.vehicleName,
              totalTimeMs: Math.round(this.raceTimeMs),
              bestLapTimeMs: this.bestLapTimeMs ? Math.round(this.bestLapTimeMs) : null,
              topSpeedKmh: Math.round(this.topSpeedKmh),
              creditsEarned,
              xpEarned,
              totalLaps: this.totalLaps,
              finalPosition: 1,
              totalRacers: 1,
              difficulty: this.difficulty,
              positionCredits,
              speedBonus,
              difficultyMultiplier: 1,
              standings: [],
            };
            events.raceFinished = { ...this.resultSummary };
          } else {
            this.currentLap = res.currentLap;
          }
        }
      }
    }

    return events;
  }

  buildTelemetry(
    vehicle: VehicleRuntimeState,
    posSnapshot?: PositionSnapshot | null,
    minimapPath: [number, number][] = [],
  ): RaceTelemetry {
    const completedCheckpointsInLap =
      this.nextCheckpointIndex === 0 ? this.totalCheckpoints - 1 : this.nextCheckpointIndex - 1;
    const totalSteps = this.totalLaps * this.totalCheckpoints;
    const completedSteps = (this.currentLap - 1) * this.totalCheckpoints + completedCheckpointsInLap;
    const trackProgress =
      this.phase === 'finished' ? 1 : Math.min(1, Math.max(0, completedSteps / Math.max(1, totalSteps)));

    let countdownValue = 0;
    let countdownText = '';
    if (this.phase === 'countdown') {
      countdownValue = Math.max(1, Math.ceil(this.countdownTimer));
      countdownText = String(countdownValue);
    } else if (this.goBannerTimer > 0) {
      countdownText = 'GO!';
    }

    return {
      phase: this.phase,
      countdownValue,
      countdownText,
      currentLap: this.currentLap,
      totalLaps: this.totalLaps,
      nextCheckpointIndex: this.nextCheckpointIndex,
      totalCheckpoints: this.totalCheckpoints,
      raceTimeMs: Math.round(this.raceTimeMs),
      currentLapTimeMs: Math.round(this.currentLapTimeMs),
      bestLapTimeMs: this.bestLapTimeMs ? Math.round(this.bestLapTimeMs) : null,
      trackProgress,
      speedKmh: Math.round(vehicle.speedKmh),
      topSpeedKmh: Math.round(this.topSpeedKmh),
      rpm: vehicle.rpm,
      gear: vehicle.gear,
      isDrifting: vehicle.isDrifting,
      isReversing: vehicle.isReversing,
      cameraPreset: this.cameraPreset,
      cameraLabel: this.cameraLabel,
      vehicleName: this.vehicleName,
      trackName: this.trackName,
      position: posSnapshot?.playerPosition ?? 1,
      totalRacers: posSnapshot?.totalRacers ?? 8,
      gapAheadMs: posSnapshot?.gapAheadMs ?? null,
      gapBehindMs: posSnapshot?.gapBehindMs ?? null,
      aheadName: posSnapshot?.aheadName ?? null,
      behindName: posSnapshot?.behindName ?? null,
      aiDifficulty: this.difficulty,
      standings: posSnapshot?.standings ?? [],
      minimapDots: posSnapshot?.minimapDots ?? [],
      minimapPath,
    };
  }
}

