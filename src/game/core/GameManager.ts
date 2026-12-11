import { AudioManager } from '../audio/AudioManager';
import { EngineAudio } from '../audio/EngineAudio';
import { OpponentAudio } from '../audio/OpponentAudio';
import { CameraManager } from '../camera/CameraManager';
import { RaceCamera } from '../camera/RaceCamera';
import { InputManager, TouchDrivingState } from '../controls/InputManager';
import { EventBus } from './EventBus';
import {
  AIDifficulty,
  AppLifecyclePhase,
  GameModeId,
  GameSettings,
  GameStateMode,
  LoadingProgress,
  MenuScreenId,
  PlayerProfile,
  QualityPreset,
  RaceResultSummary,
  RaceTelemetry,
  ShowcaseCameraPreset,
  VehicleCustomization,
  VehicleId,
  WeatherPresetId,
  WorldId,
} from './types';
import { SceneManager } from '../scenes/SceneManager';
import { ShowcaseScene } from '../scenes/ShowcaseScene';
import { RaceScene } from '../scenes/RaceScene';
import { VehicleManager } from '../vehicles/VehicleManager';
import { getVehicleById } from '../vehicles/vehicleCatalog';
import { TrackManager } from '../tracks/TrackManager';
import { getWorldById } from '../tracks/worldCatalog';
import { PhysicsEngine } from '../physics/PhysicsEngine';
import { AIManager } from '../ai/AIManager';
import { RaceManager } from '../racing/RaceManager';
import { PositionSnapshot, RacePositionManager } from '../racing/RacePositionManager';
import { RaceResultsManager } from '../racing/RaceResultsManager';
import { CareerEventManager } from '../racing/CareerEventManager';
import { AssetManager } from '../../systems/assets/AssetManager';
import { LoadingManager } from '../../systems/loading/LoadingManager';
import { SaveManager } from '../../systems/saving/SaveManager';
import { SettingsManager } from '../../systems/settings/SettingsManager';
import { ProgressionManager } from '../../progression/ProgressionManager';
import { GarageManager } from '../../garage/GarageManager';

export type PostRaceViewMode = 'podium' | 'results';

export interface GameSnapshot {
  phase: AppLifecyclePhase;
  loading: LoadingProgress;
  screen: MenuScreenId;
  gameState: GameStateMode;
  profile: PlayerProfile;
  settings: GameSettings;
  cameraPreset: ShowcaseCameraPreset['id'];
  statusBanner: string | null;
  raceTelemetry: RaceTelemetry | null;
  raceResult: RaceResultSummary | null;
  postRaceView: PostRaceViewMode;
  activeCareerEventId: string | null;
}

type GameEvents = {
  stateChanged: GameSnapshot;
  hudUpdated: { telemetry: RaceTelemetry | null; result: RaceResultSummary | null };
};

export class GameManager {
  public readonly events = new EventBus<GameEvents>();

  private saveManager = new SaveManager();
  private settingsManager: SettingsManager;
  private loadingManager = new LoadingManager();
  private assetManager = new AssetManager();
  private audioManager = new AudioManager();
  private engineAudio: EngineAudio | null = null;
  private opponentAudio: OpponentAudio | null = null;
  private inputManager = new InputManager();
  private progressionManager = new ProgressionManager();
  private garageManager = new GarageManager();
  private vehicleManager: VehicleManager;
  private trackManager = new TrackManager();
  private physicsEngine = new PhysicsEngine();
  private aiManager = new AIManager();
  private raceManager = new RaceManager();
  private positionManager = new RacePositionManager();
  private resultsManager = new RaceResultsManager();
  private careerEventManager = new CareerEventManager();
  private cameraManager = new CameraManager();
  private raceCamera = new RaceCamera();

  private sceneManager: SceneManager | null = null;
  private showcaseScene: ShowcaseScene | null = null;
  private raceScene: RaceScene | null = null;
  private detachInput: (() => void) | null = null;
  private initRunId = 0;

  private phase: AppLifecyclePhase = 'loading';
  private screen: MenuScreenId = 'main';
  private gameState: GameStateMode = 'title';
  private profile: PlayerProfile;
  private cameraPreset: ShowcaseCameraPreset['id'] = 'hero';
  private statusBanner: string | null = null;
  private bannerTimer = 0;
  private activeTrackId = 'ocean_edge_sprint';
  private activeCareerEventId: string | null = null;
  private activeLaps = 2;
  private raceTelemetry: RaceTelemetry | null = null;
  private raceResult: RaceResultSummary | null = null;
  private lastPositionSnapshot: PositionSnapshot | null = null;
  private postRaceView: PostRaceViewMode = 'podium';
  private hudEmitAccum = 0;
  private rewardGrantedForCurrentRace = false;

  constructor() {
    this.profile = this.saveManager.loadProfile();
    this.settingsManager = new SettingsManager(this.saveManager.loadSettings());
    this.vehicleManager = new VehicleManager(this.assetManager);
    this.audioManager.updateSettings(this.settingsManager.getSettings().audio);
    this.cameraManager.setAutoOrbit(this.settingsManager.getSettings().cameraAutoOrbit);
    this.trackManager.selectWorld(this.profile.selectedWorld);

    this.loadingManager.events.on('progress', () => this.emitSnapshot());
    this.loadingManager.events.on('complete', () => {
      this.phase = 'ready';
      this.emitSnapshot();
    });
  }

  getSnapshot(): GameSnapshot {
    return {
      phase: this.phase,
      loading: this.loadingManager.getProgress(),
      screen: this.screen,
      gameState: this.gameState,
      profile: {
        ...this.profile,
        unlockedVehicles: [...this.profile.unlockedVehicles],
        customizations: { ...this.profile.customizations },
        completedCareerEvents: [...(this.profile.completedCareerEvents ?? [])],
        bestTrackPositions: { ...(this.profile.bestTrackPositions ?? {}) },
        bestTrackTimes: { ...(this.profile.bestTrackTimes ?? {}) },
      },
      settings: this.settingsManager.getSettings(),
      cameraPreset: this.cameraPreset,
      statusBanner: this.statusBanner,
      raceTelemetry: this.raceTelemetry,
      raceResult: this.raceResult,
      postRaceView: this.postRaceView,
      activeCareerEventId: this.activeCareerEventId,
    };
  }

  private emitSnapshot(): void {
    if (typeof document !== 'undefined') {
      document.body.dataset.state = this.gameState;
    }
    this.events.emit('stateChanged', this.getSnapshot());
  }

  async mountCanvas(container: HTMLElement): Promise<void> {
    this.unmountCanvas();
    const runId = ++this.initRunId;

    const settings = this.settingsManager.getSettings();
    const sceneMgr = new SceneManager(container, settings);
    this.sceneManager = sceneMgr;
    this.assetManager.setMaxAnisotropy(sceneMgr.getMaxAnisotropy());

    const showcase = new ShowcaseScene(this.assetManager, this.vehicleManager);
    this.showcaseScene = showcase;

    this.detachInput = this.inputManager.attach(container, this.audioManager.unlock);

    const instantBoot =
      this.phase === 'ready' ||
      (typeof window !== 'undefined' &&
        new URLSearchParams(window.location.search).get('autostart') === '1');

    await this.loadingManager.runSequence(
      [
        {
          label: 'Loading asset manifest & chassis blueprints',
          weight: 20,
          task: async () => {
            if (runId !== this.initRunId) return;
            await this.assetManager.loadManifest();
          },
        },
        {
          label: 'Generating studio IBL & coastal environment',
          weight: 30,
          task: () => {
            if (runId !== this.initRunId) return;
            showcase.initEnvironmentMap(sceneMgr.renderer);
            showcase.applySettings(this.settingsManager.getSettings(), sceneMgr.isSoftwareGl);
          },
        },
        {
          label: 'Sculpting VORTEX X hypercar showcase',
          weight: 35,
          task: async () => {
            if (runId !== this.initRunId) return;
            const vehicleId = this.profile.selectedVehicle;
            await showcase.setShowcaseVehicle(vehicleId, this.profile.customizations[vehicleId]);
          },
        },
        {
          label: 'Calibrating physics & audio subsystems',
          weight: 15,
          task: () => {
            if (runId !== this.initRunId) return;
            this.physicsEngine.initializeFoundation();
            this.aiManager.getCompetitiveRoster();
            this.raceManager.setState('title');
            sceneMgr.setActiveView(
              showcase.scene,
              this.cameraManager.camera,
              this.updateFrame,
              (aspect) => {
                this.cameraManager.setAspect(aspect);
                this.raceCamera.setAspect(aspect);
              },
            );
            sceneMgr.start();
          },
        },
      ],
      instantBoot,
    );
  }

  unmountCanvas(): void {
    this.initRunId += 1;
    this.detachInput?.();
    this.detachInput = null;
    this.disposeRaceObjects();
    this.showcaseScene?.dispose();
    this.showcaseScene = null;
    this.sceneManager?.dispose();
    this.sceneManager = null;
  }

  private disposeRaceObjects(): void {
    this.engineAudio?.dispose();
    this.engineAudio = null;
    this.opponentAudio?.dispose();
    this.opponentAudio = null;
    this.raceScene?.dispose();
    this.raceScene = null;
    this.lastPositionSnapshot = null;
  }

  async startCareerEvent(eventId: string): Promise<void> {
    const evt = this.careerEventManager.getEventById(eventId);
    if (!evt) return;
    if (!this.careerEventManager.isEventUnlocked(eventId, this.profile)) {
      this.showBanner('Complete previous Career event to unlock');
      return;
    }

    this.profile = {
      ...this.profile,
      selectedMode: 'career',
      selectedWorld: evt.worldId,
      selectedDifficulty: evt.recommendedDifficulty,
    };
    this.saveManager.saveProfile(this.profile);
    this.updateSettings({ weatherPreset: evt.weatherPreset });

    await this.startRace(evt.trackId, {
      careerEventId: evt.id,
      laps: evt.laps,
      difficulty: evt.recommendedDifficulty,
    });
  }

  async startRace(
    trackId?: string,
    options?: { careerEventId?: string | null; laps?: number; difficulty?: AIDifficulty },
  ): Promise<void> {
    if (!this.sceneManager) return;

    this.audioManager.unlock();
    this.audioManager.playMenuConfirm();

    const chosenTrackId = trackId || this.activeTrackId || 'ocean_edge_sprint';
    this.activeTrackId = chosenTrackId;
    this.activeCareerEventId = options?.careerEventId ?? null;
    if (options?.difficulty) {
      this.profile = { ...this.profile, selectedDifficulty: options.difficulty };
      this.saveManager.saveProfile(this.profile);
    }

    this.trackManager.selectWorld('azure_coast');
    this.trackManager.selectTrack(chosenTrackId);

    const azureWorld = getWorldById('azure_coast');
    const trackDef = azureWorld.tracks.find((t) => t.id === chosenTrackId) ?? azureWorld.tracks[0];
    const vehicleId = this.profile.selectedVehicle;
    const spec = getVehicleById(vehicleId);
    const difficulty: AIDifficulty = this.profile.selectedDifficulty ?? 'medium';
    const laps = options?.laps ?? 2;
    this.activeLaps = laps;

    this.disposeRaceObjects();

    const settings = this.settingsManager.getSettings();
    const raceScene = new RaceScene(this.assetManager, trackDef.id, vehicleId);
    await raceScene.init(
      this.sceneManager.renderer,
      vehicleId,
      this.profile.customizations[vehicleId],
      settings,
      this.sceneManager.isSoftwareGl,
      this.profile.driverName,
    );

    this.raceScene = raceScene;
    this.engineAudio = new EngineAudio(settings.audio);
    this.engineAudio.start();
    this.opponentAudio = new OpponentAudio(settings.audio);
    this.opponentAudio.start();

    this.raceCamera.snapToVehicle(raceScene.playerSlot.position, raceScene.playerSlot.yawRad);
    const camPreset = this.raceCamera.getActivePreset();
    this.raceManager.setCameraInfo(camPreset.id, camPreset.label);
    this.raceManager.startRace(
      trackDef.name,
      spec.name,
      laps,
      raceScene.circuit.checkpoints.length,
      difficulty,
    );

    this.positionManager.reset(
      raceScene.getAllGridRosterMetadata(),
      laps,
      raceScene.circuit.checkpoints.length,
      raceScene.racingLine.totalLengthM,
    );

    const initialState = raceScene.physics.getRuntimeState();
    this.lastPositionSnapshot = this.positionManager.updateAll(
      0,
      0,
      raceScene.collectRacerProgressInputs(initialState),
      raceScene.circuit.checkpoints,
      false,
    );

    this.rewardGrantedForCurrentRace = false;
    this.raceResult = null;
    this.postRaceView = 'podium';
    this.gameState = 'playing';

    this.sceneManager.setActiveView(
      raceScene.scene,
      this.raceCamera.camera,
      this.updateFrame,
      (aspect) => {
        this.cameraManager.setAspect(aspect);
        this.raceCamera.setAspect(aspect);
      },
    );

    this.raceTelemetry = this.raceManager.buildTelemetry(
      initialState,
      this.lastPositionSnapshot,
      raceScene.racingLine.minimapPath,
    );

    this.emitSnapshot();
  }

  pauseRace(): void {
    if (this.gameState !== 'playing') return;
    this.raceManager.pause();
    this.gameState = 'paused';
    this.inputManager.resetTouchControls();
    this.emitSnapshot();
  }

  resumeRace(): void {
    if (this.gameState !== 'paused') return;
    this.raceManager.resume();
    this.gameState = 'playing';
    this.emitSnapshot();
  }

  restartRace(): void {
    if (!this.raceScene) return;
    this.raceScene.resetToStartingGrid();
    this.sceneManager?.setSpeedFactor(0);
    this.raceCamera.snapToVehicle(
      this.raceScene.playerSlot.position,
      this.raceScene.playerSlot.yawRad,
    );

    const spec = getVehicleById(this.profile.selectedVehicle);
    const azureWorld = getWorldById('azure_coast');
    const trackDef = azureWorld.tracks.find((t) => t.id === this.activeTrackId) ?? azureWorld.tracks[0];
    const difficulty: AIDifficulty = this.profile.selectedDifficulty ?? 'medium';

    this.raceManager.startRace(
      trackDef.name,
      spec.name,
      this.activeLaps,
      this.raceScene.circuit.checkpoints.length,
      difficulty,
    );
    this.positionManager.reset(
      this.raceScene.getAllGridRosterMetadata(),
      this.activeLaps,
      this.raceScene.circuit.checkpoints.length,
      this.raceScene.racingLine.totalLengthM,
    );

    const initialState = this.raceScene.physics.getRuntimeState();
    this.lastPositionSnapshot = this.positionManager.updateAll(
      0,
      0,
      this.raceScene.collectRacerProgressInputs(initialState),
      this.raceScene.circuit.checkpoints,
      false,
    );

    this.rewardGrantedForCurrentRace = false;
    this.raceResult = null;
    this.postRaceView = 'podium';
    this.gameState = 'playing';
    this.raceTelemetry = this.raceManager.buildTelemetry(
      initialState,
      this.lastPositionSnapshot,
      this.raceScene.racingLine.minimapPath,
    );
    this.emitSnapshot();
  }

  setPostRaceView(mode: PostRaceViewMode): void {
    this.audioManager.playMenuConfirm();
    this.postRaceView = mode;
    this.emitSnapshot();
  }

  exitRaceToGarage(): void {
    this.disposeRaceObjects();
    this.raceTelemetry = null;
    this.raceResult = null;
    this.gameState = 'title';
    this.raceManager.setState('title');
    this.screen = 'garage';
    this.cameraPreset = 'front_three_quarter';
    this.cameraManager.focusForScreen('garage');
    this.inputManager.resetTouchControls();

    this.sceneManager?.setSpeedFactor(0);
    if (this.sceneManager && this.showcaseScene) {
      this.sceneManager.setActiveView(
        this.showcaseScene.scene,
        this.cameraManager.camera,
        this.updateFrame,
        (aspect) => {
          this.cameraManager.setAspect(aspect);
          this.raceCamera.setAspect(aspect);
        },
      );
    }
    this.emitSnapshot();
  }

  cycleRaceCamera(): void {
    const preset = this.raceCamera.cyclePreset();
    this.raceManager.setCameraInfo(preset.id, preset.label);
    this.audioManager.playMenuConfirm();
    if (this.raceTelemetry) {
      this.raceTelemetry = {
        ...this.raceTelemetry,
        cameraPreset: preset.id,
        cameraLabel: preset.label,
      };
      this.events.emit('hudUpdated', { telemetry: this.raceTelemetry, result: this.raceResult });
    }
  }

  setTouchControl(key: keyof TouchDrivingState, active: boolean): void {
    this.inputManager.setTouchControl(key, active);
  }

  private updateFrame = (dt: number) => {
    // Showcase Mode
    if (this.gameState === 'title') {
      if (this.inputManager.consumeJustPressed('Escape') && this.screen !== 'main') {
        this.setScreen('main');
      }
      const pointer = this.inputManager.consumePointerSnapshot();
      this.cameraManager.update(dt, performance.now() / 1000, pointer);
      this.showcaseScene?.update(dt, this.garageManager.isTurntableSpinning());
      this.inputManager.endFrame();
      return;
    }

    // Active Racing / Paused / Finished Mode
    if (this.inputManager.consumeJustPressed('Escape')) {
      if (this.gameState === 'playing') {
        this.pauseRace();
      } else if (this.gameState === 'paused') {
        this.resumeRace();
      }
    }

    if (this.inputManager.consumeJustPressed('KeyC') && this.gameState === 'playing') {
      this.cycleRaceCamera();
    }

    this.inputManager.consumePointerSnapshot();

    // Podium / Post-Race Ceremony Orbit Camera
    if (this.raceScene && this.gameState === 'gameover') {
      const podiumInfo = this.raceScene.getPodiumInfo();
      if (podiumInfo) {
        this.raceCamera.updatePodiumOrbit(dt, podiumInfo.lookTarget, podiumInfo.forwardDir);
      }
      this.raceScene.updateScenery(dt, 0);
      if (this.raceScene.aiManager) {
        this.opponentAudio?.update(
          this.raceScene.podiumStage.centerWorld,
          this.raceScene.aiManager.drivers,
          true,
        );
      }
      this.engineAudio?.update(this.raceScene.physics.getRuntimeState(), true);
      this.inputManager.endFrame();
      return;
    }

    if (this.raceScene && this.gameState === 'playing') {
      const drivingInput = this.inputManager.getDrivingInput();
      const canDrive = this.raceManager.canDrive();
      const difficulty: AIDifficulty = this.profile.selectedDifficulty ?? 'medium';

      const vState = this.raceScene.stepAllVehicles(dt, drivingInput, canDrive, difficulty);

      if (vState.collisionImpulse > 0.08) {
        this.raceCamera.triggerShake(vState.collisionImpulse);
      }

      if (this.raceScene.vehicleRig) {
        this.raceCamera.update(
          dt,
          this.raceScene.vehicleRig.root,
          vState,
          this.raceManager.getPhase(),
        );
        if (this.raceScene.aiManager) {
          this.opponentAudio?.update(
            this.raceScene.vehicleRig.root.position,
            this.raceScene.aiManager.drivers,
            false,
          );
        }
      }

      this.sceneManager?.setSpeedFactor(vState.speedKmh);
      this.engineAudio?.update(vState, false);

      const events = this.raceManager.tick(
        dt,
        { x: vState.position[0], y: vState.position[1], z: vState.position[2] },
        vState,
        this.raceScene.circuit.checkpoints,
      );

      // Update live checkpoint-validated standings for all 8 racers
      const progressInputs = this.raceScene.collectRacerProgressInputs(vState);
      this.lastPositionSnapshot = this.positionManager.updateAll(
        dt,
        this.raceManager.getRaceTimeMs(),
        progressInputs,
        this.raceScene.circuit.checkpoints,
        canDrive,
      );
      this.raceScene.aiManager?.syncFinishedFlags(this.lastPositionSnapshot.standings);

      const countdownTel = this.raceManager.buildTelemetry(
        vState,
        this.lastPositionSnapshot,
        this.raceScene.racingLine.minimapPath,
      );

      this.raceScene.updateScenery(
        dt,
        this.raceManager.getNextCheckpointIndex(),
        vState,
        { phase: countdownTel.phase, countdownValue: countdownTel.countdownValue },
      );

      if (events.countdownTick) {
        this.engineAudio?.playCountdownBeep(events.countdownTick.isGo);
      }
      if (events.checkpointCrossed !== undefined) {
        this.audioManager.playMenuConfirm();
      }

      if (events.raceFinished && !this.rewardGrantedForCurrentRace) {
        this.rewardGrantedForCurrentRace = true;
        if (this.raceScene.vehicleRig) {
          this.raceScene.vfx.triggerFinishBurst(this.raceScene.vehicleRig.root.position);
        }
        this.engineAudio?.playFinishFanfare();

        const playerStanding = this.lastPositionSnapshot.standings.find((s) => s.isPlayer);
        const finalPos = playerStanding?.position ?? 1;

        const careerOutcome = this.activeCareerEventId
          ? this.careerEventManager.evaluateCompletion(
              this.profile,
              this.activeCareerEventId,
              finalPos,
            )
          : null;

        const azureWorld = getWorldById('azure_coast');
        const trackDef =
          azureWorld.tracks.find((t) => t.id === this.activeTrackId) ?? azureWorld.tracks[0];
        const spec = getVehicleById(this.profile.selectedVehicle);

        const summary = this.resultsManager.buildSummary({
          trackId: trackDef.id,
          trackName: trackDef.name,
          vehicleName: spec.name,
          totalLaps: this.activeLaps,
          totalLengthM: this.raceScene.racingLine.totalLengthM,
          raceTimeMs: this.raceManager.getRaceTimeMs(),
          bestLapTimeMs: this.raceManager.getBestLapTimeMs(),
          topSpeedKmh: this.raceManager.getTopSpeedKmh(),
          difficulty,
          standings: this.lastPositionSnapshot.standings,
          careerOutcome,
        });

        this.raceScene.enterPodium(summary.standings.slice(0, 3));
        this.postRaceView = 'podium';
        this.raceResult = summary;
        this.gameState = 'gameover';

        const baseProfile = careerOutcome ? careerOutcome.updatedProfile : this.profile;
        const nextBestPos = { ...(baseProfile.bestTrackPositions ?? {}) };
        if (!nextBestPos[trackDef.id] || finalPos < nextBestPos[trackDef.id]) {
          nextBestPos[trackDef.id] = finalPos;
        }
        const nextBestTimes = { ...(baseProfile.bestTrackTimes ?? {}) };
        if (!nextBestTimes[trackDef.id] || summary.totalTimeMs < nextBestTimes[trackDef.id]) {
          nextBestTimes[trackDef.id] = summary.totalTimeMs;
        }

        const newXp = baseProfile.xp + summary.xpEarned;
        this.profile = {
          ...baseProfile,
          credits: baseProfile.credits + summary.creditsEarned,
          xp: newXp,
          level: Math.max(1, 1 + Math.floor(newXp / 1000)),
          bestTrackPositions: nextBestPos,
          bestTrackTimes: nextBestTimes,
          totalWins: (baseProfile.totalWins ?? 0) + (finalPos === 1 ? 1 : 0),
          totalPodiums: (baseProfile.totalPodiums ?? 0) + (finalPos <= 3 ? 1 : 0),
        };
        this.saveManager.saveProfile(this.profile);
        this.raceTelemetry = countdownTel;
        this.emitSnapshot();
      } else {
        this.hudEmitAccum += dt;
        if (this.hudEmitAccum >= 0.05 || events.countdownTick || events.checkpointCrossed !== undefined) {
          this.hudEmitAccum = 0;
          this.raceTelemetry = countdownTel;
          this.events.emit('hudUpdated', { telemetry: this.raceTelemetry, result: this.raceResult });
        }
      }
    } else if (this.raceScene && this.gameState === 'paused') {
      const idleState = this.raceScene.physics.getRuntimeState();
      this.engineAudio?.update(idleState, true);
      if (this.raceScene.aiManager && this.raceScene.vehicleRig) {
        this.opponentAudio?.update(
          this.raceScene.vehicleRig.root.position,
          this.raceScene.aiManager.drivers,
          true,
        );
      }
    }

    this.inputManager.endFrame();
  };

  setScreen(screen: MenuScreenId): void {
    this.audioManager.unlock();
    this.audioManager.playScreenTransition();
    this.screen = screen;
    this.cameraManager.focusForScreen(screen);
    this.cameraPreset =
      screen === 'garage' || screen === 'customization'
        ? 'front_three_quarter'
        : screen === 'collection'
          ? 'profile'
          : screen === 'play' || screen === 'career'
            ? 'rear_three_quarter'
            : 'hero';
    this.emitSnapshot();
  }

  setCameraPreset(preset: ShowcaseCameraPreset['id']): void {
    this.audioManager.unlock();
    this.audioManager.playMenuConfirm();
    this.cameraPreset = preset;
    this.cameraManager.setPreset(preset);
    this.emitSnapshot();
  }

  playHoverSound(): void {
    this.audioManager.playMenuHover();
  }

  playConfirmSound(): void {
    this.audioManager.unlock();
    this.audioManager.playMenuConfirm();
  }

  async selectVehicle(vehicleId: VehicleId): Promise<void> {
    this.audioManager.unlock();
    this.audioManager.playMenuConfirm();

    this.profile = {
      ...this.profile,
      selectedVehicle: vehicleId,
    };
    this.saveManager.saveProfile(this.profile);

    if (this.showcaseScene) {
      await this.showcaseScene.setShowcaseVehicle(vehicleId, this.profile.customizations[vehicleId]);
    }
    this.emitSnapshot();
  }

  async unlockVehicle(vehicleId: VehicleId): Promise<boolean> {
    this.audioManager.unlock();
    const res = this.progressionManager.unlockVehicle(this.profile, vehicleId);
    if (!res.success) {
      this.showBanner(res.reason ?? 'Insufficient credits');
      return false;
    }

    this.audioManager.playMenuConfirm();
    this.profile = res.updated;
    this.saveManager.saveProfile(this.profile);

    if (this.showcaseScene) {
      await this.showcaseScene.setShowcaseVehicle(vehicleId, this.profile.customizations[vehicleId]);
    }
    this.showBanner('Vehicle acquired and mounted in garage');
    this.emitSnapshot();
    return true;
  }

  updateCustomization(patch: Partial<VehicleCustomization>): void {
    this.audioManager.unlock();
    const vid = this.profile.selectedVehicle;
    this.profile = this.progressionManager.updateCustomization(this.profile, vid, patch);
    this.saveManager.saveProfile(this.profile);
    this.showcaseScene?.updateCustomization(this.profile.customizations[vid]);
    this.emitSnapshot();
  }

  selectWorld(worldId: WorldId): void {
    this.audioManager.unlock();
    this.audioManager.playMenuConfirm();
    this.trackManager.selectWorld(worldId);
    this.profile = { ...this.profile, selectedWorld: worldId };
    this.saveManager.saveProfile(this.profile);
    this.emitSnapshot();
  }

  selectMode(modeId: GameModeId): void {
    this.audioManager.unlock();
    this.audioManager.playMenuConfirm();
    this.profile = { ...this.profile, selectedMode: modeId };
    this.saveManager.saveProfile(this.profile);
    this.emitSnapshot();
  }

  selectDifficulty(difficulty: AIDifficulty): void {
    this.audioManager.unlock();
    this.audioManager.playMenuConfirm();
    this.profile = { ...this.profile, selectedDifficulty: difficulty };
    this.saveManager.saveProfile(this.profile);
    this.emitSnapshot();
  }

  updateDriverName(name: string): void {
    const clean = name.trim().slice(0, 24) || 'Apex Driver';
    this.profile = { ...this.profile, driverName: clean };
    this.saveManager.saveProfile(this.profile);
    this.emitSnapshot();
  }

  applyQualityPreset(preset: QualityPreset): void {
    this.audioManager.unlock();
    this.audioManager.playMenuConfirm();
    const next = this.settingsManager.applyQualityPreset(preset);
    this.syncSettingsToEngine(next);
  }

  updateSettings(patch: {
    graphics?: Partial<GameSettings['graphics']>;
    audio?: Partial<GameSettings['audio']>;
    showcaseAtmosphere?: 'sunset' | 'night';
    weatherPreset?: WeatherPresetId;
    cameraAutoOrbit?: boolean;
  }): void {
    this.audioManager.unlock();
    let next = this.settingsManager.getSettings();
    if (patch.graphics) next = this.settingsManager.updateGraphics(patch.graphics);
    if (patch.audio) next = this.settingsManager.updateAudio(patch.audio);
    if (
      patch.showcaseAtmosphere !== undefined ||
      patch.weatherPreset !== undefined ||
      patch.cameraAutoOrbit !== undefined
    ) {
      next = this.settingsManager.updateGeneral({
        showcaseAtmosphere: patch.showcaseAtmosphere,
        weatherPreset: patch.weatherPreset,
        cameraAutoOrbit: patch.cameraAutoOrbit,
      });
    }
    this.syncSettingsToEngine(next);
  }

  resetSettingsDefaults(): void {
    this.audioManager.unlock();
    this.audioManager.playMenuConfirm();
    const next = this.settingsManager.resetDefaults();
    this.syncSettingsToEngine(next);
    this.showBanner('Restored default graphics & audio configuration');
  }

  private syncSettingsToEngine(settings: GameSettings): void {
    this.saveManager.saveSettings(settings);
    this.audioManager.updateSettings(settings.audio);
    this.engineAudio?.updateSettings(settings.audio);
    this.opponentAudio?.updateSettings(settings.audio);
    this.cameraManager.setAutoOrbit(settings.cameraAutoOrbit);
    if (this.sceneManager) {
      this.sceneManager.applySettings(settings);
      this.showcaseScene?.applySettings(settings, this.sceneManager.isSoftwareGl);
      this.raceScene?.applySettings(settings, this.sceneManager.isSoftwareGl);
    }
    this.emitSnapshot();
  }

  private showBanner(message: string): void {
    this.statusBanner = message;
    this.emitSnapshot();
    window.clearTimeout(this.bannerTimer);
    this.bannerTimer = window.setTimeout(() => {
      this.statusBanner = null;
      this.emitSnapshot();
    }, 3200);
  }

  dispose(): void {
    window.clearTimeout(this.bannerTimer);
    this.unmountCanvas();
    this.assetManager.dispose();
    this.audioManager.dispose();
    this.events.clear();
  }
}

