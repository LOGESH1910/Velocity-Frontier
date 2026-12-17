import { AudioManager } from '../audio/AudioManager';
import { EngineAudio } from '../audio/EngineAudio';
import { OpponentAudio } from '../audio/OpponentAudio';
import { CameraManager } from '../camera/CameraManager';
import { RaceCamera } from '../camera/RaceCamera';
import { InputManager, TouchAnalogState, TouchDrivingState, TouchPulseAction } from '../controls/InputManager';
import { EventBus } from './EventBus';
import {
  ActivityResultSummary,
  ActivityTypeId,
  AIDifficulty,
  AppLifecyclePhase,
  ControlBindings,
  DrivingAssistsConfig,
  DrivingPresetId,
  DrivingSettings,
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
  VehicleTuningSetup,
  WeatherPresetId,
  WorldId,
} from './types';
import { GarageWorkshopZone } from '../environments/CoastalShowcaseEnv';
import { SceneManager } from '../scenes/SceneManager';
import { ShowcaseScene } from '../scenes/ShowcaseScene';
import { RaceScene } from '../scenes/RaceScene';
import { VehicleManager } from '../vehicles/VehicleManager';
import { getVehicleById } from '../vehicles/vehicleCatalog';
import { applyCollisionToDamage, getOverallCondition, UpgradePartKey } from '../vehicles/VehicleUpgrades';
import { TrackManager } from '../tracks/TrackManager';
import { getTrackById, getWorldById, getWorldForTrackId } from '../tracks/worldCatalog';
import { PhysicsEngine } from '../physics/PhysicsEngine';
import { AIManager } from '../ai/AIManager';
import { RaceManager } from '../racing/RaceManager';
import { PositionSnapshot, RacePositionManager } from '../racing/RacePositionManager';
import { RaceResultsManager } from '../racing/RaceResultsManager';
import { CareerEventManager } from '../racing/CareerEventManager';
import { DrivingSkillSystem } from '../racing/DrivingSkillSystem';
import { ActivitySessionRunner, getActivityById } from '../racing/DrivingActivities';
import { PursuitSystem } from '../racing/PursuitSystem';
import { CAREER_EVENTS, CAREER_RIVALS } from '../../career/CareerData';
import { COMPETITIVE_OPPONENT_ROSTER } from '../ai/AIManager';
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
  activityResult: ActivityResultSummary | null;
  postRaceView: PostRaceViewMode;
  activeCareerEventId: string | null;
  activeActivityId: ActivityTypeId | null;
}

type GameEvents = {
  stateChanged: GameSnapshot;
  hudUpdated: {
    telemetry: RaceTelemetry | null;
    result: RaceResultSummary | null;
    activityResult: ActivityResultSummary | null;
  };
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
  private skillSystem = new DrivingSkillSystem();
  private pursuitSystem = new PursuitSystem();
  private activityRunner: ActivitySessionRunner | null = null;
  private activeGameMode: GameModeId = 'career';
  private freeRoamBanner: string | null = null;
  private freeRoamBannerTimer = 0;
  private eliminationTimerSec = 22.0;
  private eliminatedIds = new Set<string>();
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
  private activeActivityId: ActivityTypeId | null = null;
  private activeLaps = 2;
  private raceTelemetry: RaceTelemetry | null = null;
  private raceResult: RaceResultSummary | null = null;
  private activityResult: ActivityResultSummary | null = null;
  private lastPositionSnapshot: PositionSnapshot | null = null;
  private postRaceView: PostRaceViewMode = 'podium';
  private hudEmitAccum = 0;
  private rewardGrantedForCurrentRace = false;

  constructor() {
    this.profile = this.saveManager.loadProfile();
    this.settingsManager = new SettingsManager(this.saveManager.loadSettings());
    this.vehicleManager = new VehicleManager(this.assetManager);
    this.audioManager.updateSettings(this.settingsManager.getSettings().audio);
    this.inputManager.setBindings(this.settingsManager.getSettings().controls);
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
        activityRecords: { ...(this.profile.activityRecords ?? {}) },
        vehicleUpgrades: { ...(this.profile.vehicleUpgrades ?? {}) },
        vehicleTuning: { ...(this.profile.vehicleTuning ?? {}) },
        vehicleDamage: { ...(this.profile.vehicleDamage ?? {}) },
        discoveredLocations: [...(this.profile.discoveredLocations ?? [])],
        collectedTokens: [...(this.profile.collectedTokens ?? [])],
        speedTrapRecords: { ...(this.profile.speedTrapRecords ?? {}) },
        achievements: [...(this.profile.achievements ?? [])],
      },
      settings: this.settingsManager.getSettings(),
      cameraPreset: this.cameraPreset,
      statusBanner: this.statusBanner,
      raceTelemetry: this.raceTelemetry,
      raceResult: this.raceResult,
      activityResult: this.activityResult,
      postRaceView: this.postRaceView,
      activeCareerEventId: this.activeCareerEventId,
      activeActivityId: this.activeActivityId,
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
            await showcase.setShowcaseVehicle(
              vehicleId,
              this.profile.customizations[vehicleId],
              getOverallCondition(this.profile.vehicleDamage?.[vehicleId]),
            );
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
    this.pursuitSystem.dispose();
    this.raceScene?.dispose();
    this.raceScene = null;
    this.lastPositionSnapshot = null;
    this.activityRunner = null;
  }

  async startActivity(activityId: ActivityTypeId): Promise<void> {
    const def = getActivityById(activityId);
    await this.startRace(def.trackId, {
      activityId: def.id,
      laps: def.laps,
      spawnOpponents: def.withAiOpponents,
      modeOverride: activityId === 'pursuit_escape' ? 'pursuit' : 'time_trial',
    });
  }

  async startFreeRoam(worldId?: WorldId): Promise<void> {
    const targetWorld = getWorldById(worldId ?? this.profile.selectedWorld);
    this.selectWorld(targetWorld.id);
    this.selectMode('free_drive');
    await this.startRace(targetWorld.tracks[0].id, {
      laps: 99,
      spawnOpponents: false,
      modeOverride: 'free_drive',
    });
  }

  async testDriveSelectedVehicle(): Promise<void> {
    const world = getWorldById(this.profile.selectedWorld);
    await this.startRace(world.tracks[0].id, {
      laps: 99,
      spawnOpponents: false,
      modeOverride: 'free_drive',
    });
  }

  async continueCareer(): Promise<void> {
    const nextEvt =
      CAREER_EVENTS.find(
        (evt) =>
          this.careerEventManager.isEventUnlocked(evt.id, this.profile) &&
          !this.careerEventManager.isEventCompleted(evt.id, this.profile),
      ) ?? CAREER_EVENTS[0];
    if (nextEvt) {
      await this.startCareerEvent(nextEvt.id);
    } else {
      this.setScreen('career');
    }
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
    options?: {
      careerEventId?: string | null;
      activityId?: ActivityTypeId | null;
      laps?: number;
      difficulty?: AIDifficulty;
      spawnOpponents?: boolean;
      modeOverride?: GameModeId;
    },
  ): Promise<void> {
    if (!this.sceneManager) return;

    this.audioManager.unlock();
    this.audioManager.playMenuConfirm();

    const chosenTrackId = trackId || this.activeTrackId || 'ocean_edge_sprint';
    this.activeTrackId = chosenTrackId;
    this.activeCareerEventId = options?.careerEventId ?? null;
    this.activeActivityId = options?.activityId ?? null;
    this.activeGameMode = options?.modeOverride ?? this.profile.selectedMode;
    this.freeRoamBanner = null;
    this.freeRoamBannerTimer = 0;

    if (options?.difficulty) {
      this.profile = { ...this.profile, selectedDifficulty: options.difficulty };
      this.saveManager.saveProfile(this.profile);
    }

    const targetWorld = getWorldForTrackId(chosenTrackId);
    this.trackManager.selectWorld(targetWorld.id);
    this.trackManager.selectTrack(chosenTrackId);
    if (this.profile.selectedWorld !== targetWorld.id) {
      this.profile = { ...this.profile, selectedWorld: targetWorld.id };
      this.saveManager.saveProfile(this.profile);
    }

    const trackDef = getTrackById(chosenTrackId);
    const vehicleId = this.profile.selectedVehicle;
    const spec = getVehicleById(vehicleId);
    const difficulty: AIDifficulty = this.profile.selectedDifficulty ?? 'medium';
    const laps = options?.laps ?? (this.activeGameMode === 'free_drive' ? 99 : 2);
    this.activeLaps = laps;

    this.disposeRaceObjects();

    const settings = this.settingsManager.getSettings();
    const spawnOpponents =
      options?.spawnOpponents !== undefined
        ? options.spawnOpponents
        : this.activeGameMode !== 'time_trial' && this.activeGameMode !== 'free_drive';
    const enableTraffic =
      this.activeGameMode === 'free_drive' || this.activeActivityId === 'highway_speed';
    const enableFreeRoamDiscovery = this.activeGameMode === 'free_drive';
    const enablePowerUps =
      this.activeGameMode === 'arcade_powerup' ||
      (this.activeGameMode === 'free_drive' && settings.driving.drivingPreset === 'arcade');

    const rosterOverride = (() => {
      if (!this.activeCareerEventId) return undefined;
      const evt = this.careerEventManager.getEventById(this.activeCareerEventId);
      const rival = evt ? CAREER_RIVALS.find((r) => r.chapterId === evt.chapterId) : null;
      if (!rival) return undefined;
      const base = [...COMPETITIVE_OPPONENT_ROSTER];
      base[0] = {
        ...base[0],
        id: rival.id,
        name: `${rival.name} ★`,
        vehicleId: rival.vehicleId,
        accentColor: rival.accentColor,
        baseSkill: 1.04,
        aggression: 0.78,
        consistency: 0.94,
      };
      return base;
    })();

    const raceScene = new RaceScene(this.assetManager, trackDef.id, vehicleId);
    await raceScene.init(
      this.sceneManager.renderer,
      vehicleId,
      this.profile.customizations[vehicleId],
      settings,
      this.sceneManager.isSoftwareGl,
      this.profile.driverName,
      {
        spawnOpponents,
        activityId: this.activeActivityId,
        gameMode: this.activeGameMode,
        upgrades: this.profile.vehicleUpgrades?.[vehicleId],
        tuningSetup: this.profile.vehicleTuning?.[vehicleId],
        damage: this.profile.vehicleDamage?.[vehicleId],
        enableTraffic,
        enableFreeRoamDiscovery,
        enablePowerUps,
        discoveredLocations: this.profile.discoveredLocations,
        collectedTokens: this.profile.collectedTokens,
        rosterOverride,
      },
    );

    this.raceScene = raceScene;
    this.skillSystem.reset(spawnOpponents ? 8 : 1);
    this.pursuitSystem.reset();
    this.eliminationTimerSec = 22.0;
    this.eliminatedIds.clear();
    if (this.activeGameMode === 'pursuit' || this.activeActivityId === 'pursuit_escape') {
      this.pursuitSystem.buildRoadblocks(raceScene.racingLine);
      raceScene.scene.add(this.pursuitSystem.root);
    }
    if (this.activeActivityId) {
      this.activityRunner = new ActivitySessionRunner(this.activeActivityId, raceScene.racingLine);
      raceScene.setActivityGates(this.activityRunner.getGates());
    } else {
      this.activityRunner = null;
    }

    this.engineAudio = new EngineAudio(settings.audio, spec.soundProfile);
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
    this.activityResult = null;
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

    const skillSnap = this.skillSystem.getSnapshot();
    this.raceTelemetry = this.raceManager.buildTelemetry(
      initialState,
      this.lastPositionSnapshot,
      raceScene.racingLine.minimapPath,
      {
        assists: settings.driving.assists,
        speedUnit: settings.driving.speedUnit,
        skill: skillSnap,
        activity: this.activityRunner?.getTelemetry(skillSnap) ?? null,
        gameMode: this.activeGameMode,
        damageOverall: getOverallCondition(this.profile.vehicleDamage?.[vehicleId]),
      },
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
    const vehicleId = this.profile.selectedVehicle;
    const trackDef = getTrackById(this.activeTrackId);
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
    this.activityResult = null;
    this.postRaceView = 'podium';
    this.gameState = 'playing';

    this.skillSystem.reset(this.raceScene.aiManager ? 8 : 1);
    this.pursuitSystem.reset();
    this.eliminationTimerSec = 22.0;
    this.eliminatedIds.clear();
    if (this.activeActivityId) {
      this.activityRunner = new ActivitySessionRunner(this.activeActivityId, this.raceScene.racingLine);
      this.raceScene.setActivityGates(this.activityRunner.getGates());
    } else {
      this.activityRunner = null;
    }

    const settings = this.settingsManager.getSettings();
    const skillSnap = this.skillSystem.getSnapshot();
    this.raceTelemetry = this.raceManager.buildTelemetry(
      initialState,
      this.lastPositionSnapshot,
      this.raceScene.racingLine.minimapPath,
      {
        assists: settings.driving.assists,
        speedUnit: settings.driving.speedUnit,
        skill: skillSnap,
        activity: this.activityRunner?.getTelemetry(skillSnap) ?? null,
        gameMode: this.activeGameMode,
        damageOverall: getOverallCondition(this.profile.vehicleDamage?.[vehicleId]),
      },
    );
    this.emitSnapshot();
  }

  setPostRaceView(mode: PostRaceViewMode): void {
    this.audioManager.playMenuConfirm();
    this.postRaceView = mode;
    this.emitSnapshot();
  }

  exitRaceToGarage(): void {
    const wasActivity = Boolean(this.activeActivityId);
    this.disposeRaceObjects();
    this.raceTelemetry = null;
    this.raceResult = null;
    this.activityResult = null;
    this.activeActivityId = null;
    this.gameState = 'title';
    this.raceManager.setState('title');
    this.screen = wasActivity ? 'activities' : 'garage';
    this.cameraPreset = 'front_three_quarter';
    this.cameraManager.focusForScreen(this.screen);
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
      this.events.emit('hudUpdated', {
        telemetry: this.raceTelemetry,
        result: this.raceResult,
        activityResult: this.activityResult,
      });
    }
  }

  setTouchControl(key: keyof TouchDrivingState, active: boolean): void {
    this.inputManager.setTouchControl(key, active);
  }

  setTouchAnalog(patch: Partial<TouchAnalogState>): void {
    this.inputManager.setTouchAnalog(patch);
  }

  triggerTouchAction(action: TouchPulseAction): void {
    this.inputManager.triggerTouchAction(action);
  }

  activatePowerUp(): void {
    if (this.raceScene?.powerUpSystem?.activateHeld()) {
      this.audioManager.playMenuConfirm();
    }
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
    if (this.inputManager.consumeActionPressed('pause')) {
      if (this.gameState === 'playing') {
        this.pauseRace();
      } else if (this.gameState === 'paused') {
        this.resumeRace();
      }
    }

    if (this.inputManager.consumeActionPressed('camera') && this.gameState === 'playing') {
      this.cycleRaceCamera();
    }

    if (this.inputManager.consumeJustPressed('KeyF') && this.gameState === 'playing') {
      this.activatePowerUp();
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
      const settings = this.settingsManager.getSettings();
      const drivingInput = this.inputManager.getDrivingInput();
      const canDrive = this.raceManager.canDrive();
      const difficulty: AIDifficulty = this.profile.selectedDifficulty ?? 'medium';

      const vState = this.raceScene.stepAllVehicles(dt, drivingInput, canDrive, difficulty);

      if (this.freeRoamBannerTimer > 0) {
        this.freeRoamBannerTimer = Math.max(0, this.freeRoamBannerTimer - dt);
        if (this.freeRoamBannerTimer === 0) this.freeRoamBanner = null;
      }

      // Power-ups update (Arcade / Power-Up events)
      let powerUpState: {
        accelMultiplier: number;
        gripMultiplier: number;
        shielded: boolean;
        held: RaceTelemetry['heldPowerUp'];
        active: RaceTelemetry['activePowerUp'];
        timerSec: number;
      } = {
        accelMultiplier: 1,
        gripMultiplier: 1,
        shielded: false,
        held: null,
        active: null,
        timerSec: 0,
      };
      if (this.raceScene.powerUpSystem) {
        powerUpState = this.raceScene.powerUpSystem.update(dt, {
          x: vState.position[0],
          z: vState.position[2],
        });
        this.raceScene.physics.setPowerUpModifiers(
          powerUpState.accelMultiplier,
          powerUpState.gripMultiplier,
        );
      }

      // Traffic & Free-Roam discoveries
      this.raceScene.trafficManager?.update(dt, this.raceScene.racingLine, {
        x: vState.position[0],
        z: vState.position[2],
      });
      if (this.raceScene.freeRoamSystem && canDrive) {
        const disc = this.raceScene.freeRoamSystem.update(
          dt,
          { x: vState.position[0], z: vState.position[2] },
          vState.speedKmh,
          vState.isDrifting,
        );
        if (disc) {
          this.audioManager.playMenuConfirm();
          this.freeRoamBanner = `${disc.label} (+${disc.credits} CR)`;
          this.freeRoamBannerTimer = 3.2;

          const nextDisc = [...(this.profile.discoveredLocations ?? [])];
          const nextTokens = [...(this.profile.collectedTokens ?? [])];
          const nextTraps = { ...(this.profile.speedTrapRecords ?? {}) };
          if (disc.kind === 'landmark' && !nextDisc.includes(disc.id)) nextDisc.push(disc.id);
          if (disc.kind === 'token' && !nextTokens.includes(disc.id)) nextTokens.push(disc.id);
          if (disc.kind === 'speed_trap' && disc.speedKmh) {
            nextTraps[disc.id] = Math.max(nextTraps[disc.id] ?? 0, disc.speedKmh);
          }

          const newXp = this.profile.xp + disc.xp;
          this.profile = this.progressionManager.syncAchievements({
            ...this.profile,
            credits: this.profile.credits + disc.credits,
            xp: newXp,
            level: Math.max(1, 1 + Math.floor(newXp / 1000)),
            reputation: (this.profile.reputation ?? 0) + disc.reputation,
            discoveredLocations: nextDisc,
            collectedTokens: nextTokens,
            speedTrapRecords: nextTraps,
          });
          this.saveManager.saveProfile(this.profile);
        }
      }

      // Vehicle collision damage accumulation
      if (vState.collisionImpulse > 0.14 && canDrive) {
        const vid = this.profile.selectedVehicle;
        const curDmg = this.profile.vehicleDamage?.[vid];
        if (curDmg) {
          const nextDmg = applyCollisionToDamage(curDmg, vState.collisionImpulse, powerUpState.shielded);
          this.profile = {
            ...this.profile,
            vehicleDamage: { ...(this.profile.vehicleDamage ?? {}), [vid]: nextDmg },
          };
          this.raceScene.physics.applyBuildConfig(
            this.profile.vehicleUpgrades?.[vid],
            this.profile.vehicleTuning?.[vid],
            nextDmg,
          );
          this.raceScene.vehicleRig?.setDamageState?.(getOverallCondition(nextDmg));
        }
      }

      if (vState.collisionImpulse > 0.08 && settings.driving.cameraShakeEnabled !== false) {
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

      const playerProj = this.raceScene.racingLine.projectPosition({
        x: vState.position[0],
        y: vState.position[1],
        z: vState.position[2],
      });
      const aiPositions = [
        ...(this.raceScene.aiManager?.drivers.map((d) => {
          const rt = d.getRuntimeState();
          return { x: rt.position[0], z: rt.position[2], speedMps: rt.speedMps };
        }) ?? []),
        ...(this.raceScene.trafficManager?.getTrafficPositions() ?? []),
      ];

      let pursuitSnap = { heatLevel: 0, escapePct: 0, status: 'none' as RaceTelemetry['pursuitStatus'] };
      let pursuitStandaloneFinished: 'escaped' | 'busted' | null = null;
      if (this.activeGameMode === 'pursuit' || this.activeActivityId === 'pursuit_escape') {
        const interceptorPositions =
          this.raceScene.aiManager?.drivers.map((d) => {
            const rt = d.getRuntimeState();
            return { x: rt.position[0], z: rt.position[2] };
          }) ?? [];
        const pRes = this.pursuitSystem.update(
          dt,
          canDrive,
          { x: vState.position[0], z: vState.position[2] },
          vState.speedKmh,
          interceptorPositions,
        );
        pursuitSnap = {
          heatLevel: pRes.heatLevel,
          escapePct: pRes.escapePct,
          status: pRes.status,
        };
        if (this.activityRunner && (pRes.status === 'escaped' || pRes.status === 'busted')) {
          this.activityRunner.markPursuitOutcome(pRes.status === 'escaped', pRes.heatLevel);
        } else if (!this.activityRunner && (pRes.status === 'escaped' || pRes.status === 'busted')) {
          pursuitStandaloneFinished = pRes.status;
        }
      }

      // Elimination Mode countdown & knockout evaluation
      let eliminationEnded = false;
      if (this.activeGameMode === 'elimination' && canDrive && !this.rewardGrantedForCurrentRace) {
        this.eliminationTimerSec -= dt;
        if (this.eliminationTimerSec <= 0) {
          this.eliminationTimerSec = 22.0;
          const activeStandings = this.lastPositionSnapshot.standings.filter(
            (s) => !this.eliminatedIds.has(s.racerId),
          );
          if (activeStandings.length > 1) {
            const lastRacer = activeStandings[activeStandings.length - 1];
            this.eliminatedIds.add(lastRacer.racerId);
            if (lastRacer.isPlayer) {
              eliminationEnded = true;
            } else {
              const drv = this.raceScene.aiManager?.drivers.find((d) => d.entry.id === lastRacer.racerId);
              drv?.setFinished(true);
              this.freeRoamBanner = `ELIMINATED: ${lastRacer.name}`;
              this.freeRoamBannerTimer = 2.8;
              if (activeStandings.length - 1 <= 1) {
                eliminationEnded = true;
              }
            }
          }
        }
      }

      const skillSnap = this.skillSystem.tick({
        dt,
        canDrive,
        vehicle: vState,
        racingLine: this.raceScene.racingLine,
        projection: playerProj,
        position: this.lastPositionSnapshot.playerPosition,
        nearbyAiPositions: aiPositions,
        checkpointCrossed: events.checkpointCrossed,
        raceTimeMs: this.raceManager.getRaceTimeMs(),
        targetSpeedMaxKmh: this.raceScene.physics.getTuning().maxSpeedKmh,
      });

      let activityTel = null;
      if (this.activityRunner) {
        if (events.lapCompleted) {
          this.activityRunner.markLapCompleted();
        }
        activityTel = this.activityRunner.tick(
          dt,
          canDrive,
          vState,
          playerProj,
          this.raceScene.racingLine,
          skillSnap,
        );
        this.raceScene.syncActivityGates(this.activityRunner.getGates());
      }

      const countdownTel = this.raceManager.buildTelemetry(
        vState,
        this.lastPositionSnapshot,
        this.raceScene.racingLine.minimapPath,
        {
          assists: settings.driving.assists,
          speedUnit: settings.driving.speedUnit,
          skill: skillSnap,
          activity: activityTel,
          gameMode: this.activeGameMode,
          heldPowerUp: powerUpState.held,
          activePowerUp: powerUpState.active,
          powerUpTimerSec: powerUpState.timerSec,
          pursuitHeat: pursuitSnap.heatLevel,
          pursuitEscapePct: pursuitSnap.escapePct,
          pursuitStatus: pursuitSnap.status,
          damageOverall: getOverallCondition(this.profile.vehicleDamage?.[this.profile.selectedVehicle]),
          freeRoamBanner: this.freeRoamBanner,
          eliminationTimerSec: this.activeGameMode === 'elimination' ? Math.max(0, this.eliminationTimerSec) : null,
          eliminatedCount: this.eliminatedIds.size,
          gpsGuidance: (() => {
            const tgt = this.raceScene.freeRoamSystem?.getNearestGpsTarget({
              x: vState.position[0],
              z: vState.position[2],
            });
            return tgt ? `GPS: ${tgt.distanceM}m → ${tgt.label}` : null;
          })(),
        },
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

      // Check Driving Activity completion first
      if (this.activityRunner && this.activityRunner.isFinished() && !this.rewardGrantedForCurrentRace) {
        this.rewardGrantedForCurrentRace = true;
        const spec = getVehicleById(this.profile.selectedVehicle);
        const prevRec = this.profile.activityRecords?.[this.activityRunner.def.id];
        const { summary, updatedRecord } = this.activityRunner.buildResult(spec.name, skillSnap, prevRec);
        if (summary.passed) {
          this.engineAudio?.playFinishFanfare();
        }
        this.activityResult = summary;
        this.gameState = 'gameover';

        const newXp = this.profile.xp + summary.xpEarned;
        this.profile = this.progressionManager.syncAchievements({
          ...this.profile,
          credits: this.profile.credits + summary.creditsEarned,
          xp: newXp,
          level: Math.max(1, 1 + Math.floor(newXp / 1000)),
          reputation: (this.profile.reputation ?? 0) + (summary.passed ? 140 : 25),
          activityRecords: {
            ...(this.profile.activityRecords ?? {}),
            [summary.activityId]: updatedRecord,
          },
        });
        this.saveManager.saveProfile(this.profile);
        this.raceTelemetry = countdownTel;
        this.emitSnapshot();
      } else if (
        (events.raceFinished || pursuitStandaloneFinished || eliminationEnded) &&
        !this.rewardGrantedForCurrentRace
      ) {
        this.rewardGrantedForCurrentRace = true;
        if (this.raceScene.vehicleRig) {
          this.raceScene.vfx.triggerFinishBurst(this.raceScene.vehicleRig.root.position);
        }
        this.engineAudio?.playFinishFanfare();

        const playerStanding = this.lastPositionSnapshot.standings.find((s) => s.isPlayer);
        const finalPos = pursuitStandaloneFinished === 'escaped'
          ? 1
          : pursuitStandaloneFinished === 'busted'
            ? 8
            : (playerStanding?.position ?? 1);

        const careerOutcome = this.activeCareerEventId
          ? this.careerEventManager.evaluateCompletion(
              this.profile,
              this.activeCareerEventId,
              finalPos,
            )
          : null;

        const trackDef = getTrackById(this.activeTrackId);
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
          skillBreakdown: skillSnap,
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
        const repGain = Math.max(50, (9 - finalPos) * 45) + (this.activeGameMode === 'street_race' ? 140 : 0);
        const champGain = this.activeGameMode === 'championship' ? Math.max(2, 10 - finalPos) * 5 : 0;
        this.profile = this.progressionManager.syncAchievements({
          ...baseProfile,
          credits: baseProfile.credits + summary.creditsEarned,
          xp: newXp,
          level: Math.max(1, 1 + Math.floor(newXp / 1000)),
          reputation: (baseProfile.reputation ?? 0) + repGain,
          championshipPoints: (baseProfile.championshipPoints ?? 0) + champGain,
          bestTrackPositions: nextBestPos,
          bestTrackTimes: nextBestTimes,
          totalWins: (baseProfile.totalWins ?? 0) + (finalPos === 1 ? 1 : 0),
          totalPodiums: (baseProfile.totalPodiums ?? 0) + (finalPos <= 3 ? 1 : 0),
        });
        this.saveManager.saveProfile(this.profile);
        this.raceTelemetry = countdownTel;
        this.emitSnapshot();
      } else {
        this.hudEmitAccum += dt;
        if (this.hudEmitAccum >= 0.05 || events.countdownTick || events.checkpointCrossed !== undefined) {
          this.hudEmitAccum = 0;
          this.raceTelemetry = countdownTel;
          this.events.emit('hudUpdated', {
            telemetry: this.raceTelemetry,
            result: this.raceResult,
            activityResult: this.activityResult,
          });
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
    if (this.showcaseScene) {
      this.showcaseScene.setWorkshopZone(
        screen === 'garage' || screen === 'customization' ? 'paint_studio' : 'showroom',
      );
      this.showcaseScene.setVehicleDamageState(
        getOverallCondition(this.profile.vehicleDamage?.[this.profile.selectedVehicle]),
      );
    }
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

  setWorkshopZone(zone: GarageWorkshopZone): void {
    this.showcaseScene?.setWorkshopZone(zone);
    if (zone === 'damage_bay') {
      this.setCameraPreset('front_three_quarter');
    } else if (zone === 'performance_bay') {
      this.setCameraPreset('rear_three_quarter');
    } else if (zone === 'paint_studio') {
      this.setCameraPreset('hero');
    }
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
      await this.showcaseScene.setShowcaseVehicle(
        vehicleId,
        this.profile.customizations[vehicleId],
        getOverallCondition(this.profile.vehicleDamage?.[vehicleId]),
      );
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
      await this.showcaseScene.setShowcaseVehicle(
        vehicleId,
        this.profile.customizations[vehicleId],
        getOverallCondition(this.profile.vehicleDamage?.[vehicleId]),
      );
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

  purchaseUpgrade(part: UpgradePartKey): void {
    this.audioManager.unlock();
    const vid = this.profile.selectedVehicle;
    const res = this.progressionManager.purchaseUpgrade(this.profile, vid, part);
    if (!res.success) {
      this.showBanner(res.reason ?? 'Upgrade unavailable');
      return;
    }
    this.audioManager.playMenuConfirm();
    this.profile = res.updated;
    this.saveManager.saveProfile(this.profile);
    this.showBanner(`${part.toUpperCase()} upgraded`);
    this.emitSnapshot();
  }

  updateTuningSetup(patch: Partial<VehicleTuningSetup>): void {
    this.audioManager.unlock();
    const vid = this.profile.selectedVehicle;
    this.profile = this.progressionManager.updateTuningSetup(this.profile, vid, patch);
    this.saveManager.saveProfile(this.profile);
    this.emitSnapshot();
  }

  repairSelectedVehicle(): void {
    this.audioManager.unlock();
    const vid = this.profile.selectedVehicle;
    const res = this.progressionManager.repairVehicle(this.profile, vid);
    if (!res.success) {
      this.showBanner(res.reason ?? 'Repair unavailable');
      return;
    }
    this.audioManager.playMenuConfirm();
    this.profile = res.updated;
    this.saveManager.saveProfile(this.profile);
    this.showcaseScene?.setVehicleDamageState(100);
    this.showBanner('Vehicle restored to 100% condition');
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

  applyDrivingPreset(preset: Exclude<DrivingPresetId, 'custom'>): void {
    this.audioManager.unlock();
    this.audioManager.playMenuConfirm();
    const next = this.settingsManager.applyDrivingPreset(preset);
    this.syncSettingsToEngine(next);
  }

  resetControlBindings(): void {
    this.audioManager.unlock();
    this.audioManager.playMenuConfirm();
    const next = this.settingsManager.resetControls();
    this.syncSettingsToEngine(next);
    this.showBanner('Restored default keyboard & gamepad bindings');
  }

  updateSettings(patch: {
    graphics?: Partial<GameSettings['graphics']>;
    audio?: Partial<GameSettings['audio']>;
    driving?: Partial<Omit<DrivingSettings, 'assists'>> & { assists?: Partial<DrivingAssistsConfig> };
    controls?: Partial<ControlBindings>;
    showcaseAtmosphere?: 'sunset' | 'night';
    weatherPreset?: WeatherPresetId;
    cameraAutoOrbit?: boolean;
  }): void {
    this.audioManager.unlock();
    let next = this.settingsManager.getSettings();
    if (patch.graphics) next = this.settingsManager.updateGraphics(patch.graphics);
    if (patch.audio) next = this.settingsManager.updateAudio(patch.audio);
    if (patch.driving) next = this.settingsManager.updateDriving(patch.driving);
    if (patch.controls) next = this.settingsManager.updateControls(patch.controls);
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
    this.showBanner('Restored default configuration');
  }

  private syncSettingsToEngine(settings: GameSettings): void {
    this.saveManager.saveSettings(settings);
    this.audioManager.updateSettings(settings.audio);
    this.engineAudio?.updateSettings(settings.audio);
    this.opponentAudio?.updateSettings(settings.audio);
    this.inputManager.setBindings(settings.controls);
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

