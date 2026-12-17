export type AppLifecyclePhase = 'loading' | 'ready';

export type GameStateMode = 'title' | 'playing' | 'paused' | 'gameover';

export type MenuScreenId =
  | 'main'
  | 'play'
  | 'activities'
  | 'career'
  | 'garage'
  | 'collection'
  | 'customization'
  | 'multiplayer'
  | 'settings'
  | 'profile';

export type DrivingPresetId = 'arcade' | 'easy' | 'sport' | 'simulation' | 'custom';
export type TransmissionMode = 'automatic' | 'manual';
export type SpeedUnit = 'kmh' | 'mph';
export type MobileControlLayout = 'pedals_arrows' | 'pedals_wheel';

export interface DrivingAssistsConfig {
  abs: boolean;
  tractionControl: boolean;
  stabilityControl: boolean;
  steeringAssist: boolean;
  racingLineAssist: boolean;
}

export interface DrivingSettings {
  drivingPreset: DrivingPresetId;
  transmission: TransmissionMode;
  speedUnit: SpeedUnit;
  steeringSensitivity: number; // 0.4..1.6
  throttleSensitivity: number; // 0.4..1.6
  brakeSensitivity: number; // 0.4..1.6
  mobileLayout: MobileControlLayout;
  cameraShakeEnabled?: boolean;
  reducedVfx?: boolean;
  assists: DrivingAssistsConfig;
}

export interface ControlBindings {
  accelerate: string[];
  brake: string[];
  steerLeft: string[];
  steerRight: string[];
  handbrake: string[];
  gearUp: string[];
  gearDown: string[];
  camera: string[];
  pause: string[];
  gamepadDeadzone: number;
}

export type QualityPreset = 'LOW' | 'MEDIUM' | 'HIGH' | 'ULTRA';
export type ShadowQuality = 'off' | 'low' | 'medium' | 'high';
export type ReflectionMode = 'off' | 'environment' | 'studio_enhanced';
export type ParticleDensity = 'low' | 'medium' | 'high';
export type DetailLevel = 'low' | 'medium' | 'high';

export type WeatherPresetId =
  | 'clear_sunset'
  | 'golden_hour'
  | 'cloudy'
  | 'light_rain'
  | 'heavy_rain'
  | 'night';

export interface GraphicsQualityProfile {
  preset: QualityPreset;
  renderResolution: number;
  pixelRatioCap: number;
  shadowMapSize: number;
  shadowsEnabled: boolean;
  reflectionIntensity: number;
  dynamicProbeEnabled: boolean;
  dynamicProbeSize: number;
  postProcessingEnabled: boolean;
  ssaoEnabled: boolean;
  bloomStrength: number;
  bloomThreshold: number;
  bloomRadius: number;
  motionBlurEnabled: boolean;
  particleMultiplier: number;
  rainMultiplier: number;
  oceanSegments: number;
  anisotropyCap: number;
}

export interface GraphicsSettings {
  preset: QualityPreset;
  renderResolution: number; // 0.65 | 0.85 | 1.0 | 1.25
  shadows: ShadowQuality;
  reflections: ReflectionMode;
  postProcessing: boolean;
  particles: ParticleDensity;
  environmentDetail: DetailLevel;
  textureQuality: DetailLevel;
}

export interface AudioSettings {
  masterVolume: number; // 0..1
  sfxVolume: number; // 0..1
  engineVolume: number; // 0..1
  ambienceVolume: number; // 0..1
  muted: boolean;
}

export interface GameSettings {
  graphics: GraphicsSettings;
  audio: AudioSettings;
  driving: DrivingSettings;
  controls: ControlBindings;
  showcaseAtmosphere: 'sunset' | 'night';
  weatherPreset: WeatherPresetId;
  cameraAutoOrbit: boolean;
}

export type VehicleId =
  | 'vortex_x'
  | 'raven_gt'
  | 'dune_hawk'
  | 'tempest_r'
  | 'titan_trail'
  | 'pulse_9'
  | 'ironclaw'
  | 'aero_nova'
  | 'veloce_rs'
  | 'apex_hatch'
  | 'kaze_s8'
  | 'solaris_gt'
  | 'brawler_707'
  | 'ridge_evo'
  | 'kurogane_d1'
  | 'spectre_lm';

export type VehicleClass =
  | 'Hypercar'
  | 'Grand Tourer'
  | 'Off-Road Buggy'
  | 'Rally'
  | 'Performance SUV'
  | 'Electric Racer'
  | 'Muscle'
  | 'Track Supercar'
  | 'Compact Performance'
  | 'Street Sports'
  | 'Drift Spec'
  | 'Track Special';

export interface VehicleStats {
  topSpeed: number; // 0..100 scale
  acceleration: number; // 0..100 scale
  handling: number; // 0..100 scale
  nitro: number; // 0..100 scale
  offroad: number; // 0..100 scale
  braking?: number; // 0..100 scale
}

export interface VehicleSpec {
  id: VehicleId;
  code: string;
  name: string;
  vehicleClass: VehicleClass;
  tagline: string;
  drivetrain: 'AWD' | 'RWD' | 'Dual-Motor AWD';
  powerKw: number;
  torqueNm?: number;
  weightKg: number;
  unlockCost: number;
  defaultPaint: string;
  accentColor: string;
  caliperColor: string;
  soundProfile?: 'v12_hyper' | 'v8_muscle' | 'flat6_track' | 'turbo_rally' | 'ev_tri' | 'i4_compact';
  stats: VehicleStats;
  modelUrl?: string; // Optional external Meshy AI GLB override
}

export type WorldId =
  | 'azure_coast'
  | 'dustline_desert'
  | 'apex_alpine'
  | 'neon_metropolis'
  | 'wildshadow_forest';

export type RoadSurfaceType =
  | 'dry_asphalt'
  | 'wet_asphalt'
  | 'sand'
  | 'gravel'
  | 'dirt'
  | 'grass'
  | 'snow'
  | 'ice'
  | 'mud';

export type GameModeId =
  | 'career'
  | 'quick_race'
  | 'time_trial'
  | 'championship'
  | 'elimination'
  | 'free_drive'
  | 'arcade_powerup'
  | 'street_race'
  | 'pursuit';

export interface TrackDefinition {
  id: string;
  name: string;
  lengthKm: number;
  difficulty: 'Beginner' | 'Intermediate' | 'Pro' | 'Apex';
  category?: string;
  description?: string;
  imageUrl?: string;
  surfaceType?: RoadSurfaceType;
  shoulderSurface?: RoadSurfaceType;
  supportedWeather?: WeatherPresetId[];
  defaultLaps?: number;
  playable?: boolean;
}

export interface WorldDefinition {
  id: WorldId;
  index: string;
  name: string;
  subtitle: string;
  atmosphere: string;
  palette: [string, string, string];
  unlockedInPhase: number;
  playable?: boolean;
  tracks: TrackDefinition[];
}

export type PaintFinish = 'metallic' | 'satin' | 'pearl' | 'matte';
export type StripeStyle = 'none' | 'racing' | 'dual' | 'side';
export type SpoilerStyle = 'stock' | 'gt_wing' | 'ducktail' | 'none';
export type BodyKitStyle = 'stock' | 'street' | 'track' | 'widebody';

export interface VehicleCustomization {
  paintColor: string;
  finish: PaintFinish;
  wheelColor: string;
  caliperColor: string;
  underglowEnabled: boolean;
  secondaryColor?: string;
  stripeStyle?: StripeStyle;
  spoilerStyle?: SpoilerStyle;
  bodyKit?: BodyKitStyle;
  windowTint?: number; // 0..1
}

export interface VehicleUpgrades {
  engine: number; // 0..3
  transmission: number; // 0..3
  tires: number; // 0..3
  suspension: number; // 0..3
  brakes: number; // 0..3
  aero: number; // 0..3
  differential: number; // 0..3
}

export interface VehicleTuningSetup {
  gearRatioScale: number; // 0.85..1.15
  steerResponse: number; // 0.8..1.2
  suspensionStiffness: number; // 0.8..1.25
  rideHeightOffset: number; // -0.06..0.08
  brakeBias: number; // 0.4..0.7
  downforceLevel: number; // 0.7..1.35
}

export interface VehicleDamageState {
  body: number; // 0..100 (100 = mint)
  engine: number; // 0..100
  suspension: number; // 0..100
  tires: number; // 0..100
}

export type PowerUpTypeId = 'turbo_burst' | 'grip_pulse' | 'draft_charge' | 'temp_shield';

export type AIDifficulty = 'easy' | 'easy_medium' | 'medium' | 'medium_hard' | 'hard';

export type AIDriverBehaviorState =
  | 'Racing'
  | 'ApproachingCorner'
  | 'Braking'
  | 'Accelerating'
  | 'Overtaking'
  | 'DefendingPosition'
  | 'AvoidingCollision'
  | 'Recovering'
  | 'Finishing';

export interface OpponentRosterEntry {
  id: string;
  name: string;
  number: string;
  vehicleId: VehicleId;
  paintColor: string;
  finish: VehicleCustomization['finish'];
  wheelColor: string;
  caliperColor: string;
  accentColor: string;
  baseSkill: number; // 0.85..1.05 subtle personality variance
  aggression: number; // 0..1
  consistency: number; // 0..1
}

export interface RacerStanding {
  racerId: string;
  name: string;
  number: string;
  isPlayer: boolean;
  vehicleId: VehicleId;
  vehicleName: string;
  paintColor: string;
  position: number; // 1..8
  currentLap: number;
  totalLaps: number;
  nextCheckpointIndex: number;
  lapProgress: number; // 0..1
  totalProgress: number; // 0..totalLaps
  speedKmh: number;
  topSpeedKmh: number;
  gapMs: number | null; // gap behind leader (0 for P1)
  finished: boolean;
  finishTimeMs: number | null;
  bestLapTimeMs: number | null;
  aiState?: AIDriverBehaviorState;
}

export interface MinimapRacerDot {
  racerId: string;
  isPlayer: boolean;
  x: number; // normalized 0..1
  y: number; // normalized 0..1
  color: string;
  position: number;
}

export type ActivityTypeId =
  | 'speed_trial'
  | 'drift_challenge'
  | 'precision_cornering'
  | 'braking_challenge'
  | 'slalom_challenge'
  | 'time_attack'
  | 'clean_overtake'
  | 'perfect_lap'
  | 'stunt_jump'
  | 'precision_parking'
  | 'checkpoint_rush'
  | 'highway_speed'
  | 'offroad_challenge'
  | 'endurance_drive'
  | 'pursuit_escape';

export type ActivityMedal = 'none' | 'bronze' | 'silver' | 'gold';

export interface ActivityRecord {
  activityId: ActivityTypeId;
  bestScore: number;
  bestTimeMs: number | null;
  bestMetric: number;
  medal: ActivityMedal;
  attempts: number;
  completed: boolean;
}

export interface DrivingSkillTelemetry {
  totalScore: number;
  currentDriftScore: number;
  driftCombo: number;
  driftComboTimer: number; // 0..1 remaining fraction
  nearMissCount: number;
  cleanOvertakeCount: number;
  highSpeedBonusTotal: number;
  hardBrakingScore: number;
  corneringScore: number;
  racingLineScore: number;
  checkpointBonusCount: number;
  recentBanner: string | null;
  recentBannerPoints: number;
}

export interface ActivityRuntimeTelemetry {
  activityId: ActivityTypeId;
  title: string;
  objectiveLabel: string;
  progressText: string;
  progressFraction: number; // 0..1
  timeRemainingMs: number | null;
  score: number;
  penaltyCount: number;
  status: 'active' | 'passed' | 'failed';
}

export interface ActivityResultSummary {
  activityId: ActivityTypeId;
  title: string;
  trackName: string;
  vehicleName: string;
  passed: boolean;
  medal: ActivityMedal;
  score: number;
  metricValue: number;
  metricLabel: string;
  elapsedMs: number;
  creditsEarned: number;
  xpEarned: number;
  isNewBest: boolean;
  skillBreakdown: DrivingSkillTelemetry;
}

export interface PlayerProfile {
  driverName: string;
  credits: number;
  xp: number;
  level: number;
  reputation?: number;
  selectedVehicle: VehicleId;
  selectedWorld: WorldId;
  selectedMode: GameModeId;
  selectedDifficulty?: AIDifficulty;
  unlockedVehicles: VehicleId[];
  customizations: Record<VehicleId, VehicleCustomization>;
  vehicleUpgrades?: Partial<Record<VehicleId, VehicleUpgrades>>;
  vehicleTuning?: Partial<Record<VehicleId, VehicleTuningSetup>>;
  vehicleDamage?: Partial<Record<VehicleId, VehicleDamageState>>;
  completedChallenges: string[];
  completedCareerEvents?: string[];
  bestTrackPositions?: Record<string, number>;
  bestTrackTimes?: Record<string, number>;
  activityRecords?: Partial<Record<ActivityTypeId, ActivityRecord>>;
  discoveredLocations?: string[];
  collectedTokens?: string[];
  speedTrapRecords?: Record<string, number>;
  achievements?: string[];
  totalWins?: number;
  totalPodiums?: number;
  worldTrophies?: Partial<Record<WorldId, boolean>>;
  championshipPoints?: number;
}

export interface LoadingProgress {
  progress: number; // 0..100
  stageLabel: string;
  ready: boolean;
}

export interface ShowcaseCameraPreset {
  id: 'hero' | 'front_three_quarter' | 'rear_three_quarter' | 'profile' | 'cockpit';
  label: string;
}

export type RaceCameraPresetId =
  | 'chase'
  | 'far_chase'
  | 'bumper'
  | 'hood'
  | 'cockpit'
  | 'drift'
  | 'orbit_glance';

export type RacePhase = 'countdown' | 'racing' | 'paused' | 'finished';

export interface DrivingInputState {
  throttle: number; // 0..1
  brake: number; // 0..1
  steer: number; // -1 (right) .. +1 (left) or signed turn axis
  handbrake: boolean;
  gearUpPressed?: boolean;
  gearDownPressed?: boolean;
  reverseRequested?: boolean;
  isAnalogThrottle?: boolean;
  isAnalogBrake?: boolean;
  isAnalogSteer?: boolean;
}

export interface VehicleTuningConfig {
  massKg: number;
  maxSpeedKmh: number;
  peakAccelForce: number;
  brakeForce: number;
  reverseForce: number;
  steerMaxRad: number;
  steerSpeedFalloff: number;
  lateralGrip: number;
  driftLateralGrip: number;
  suspensionStiffness: number;
  suspensionDamping: number;
  suspensionRestLength: number;
  downforceFactor: number;
  drivetrain: 'AWD' | 'RWD' | 'Dual-Motor AWD';
  gearRatios: [number, number, number, number, number, number];
  reverseRatio: number;
  finalDrive: number;
  wheelRadiusM: number;
  idleRpm: number;
  redlineRpm: number;
  maxRpm: number;
  engineBrakeFactor: number;
}

export interface VehicleRuntimeState {
  speedKmh: number;
  speedMps: number;
  forwardSpeedMps: number;
  rpm: number;
  gear: string;
  gearIndex: number; // -1=R, 0=N, 1..6=forward
  transmissionMode: TransmissionMode;
  isReversing: boolean;
  isDrifting: boolean;
  driftSlipRatio: number;
  rearSlipRatio: number;
  throttle: number;
  brake: number;
  throttleEffective: number;
  brakeEffective: number;
  handbrakeActive: boolean;
  steerAngle: number;
  groundedWheels: number;
  suspensionCompression: [number, number, number, number];
  wheelSpinAngle: number;
  collisionImpulse: number;
  position: [number, number, number];
  headingRad: number;
  surfaceType?: RoadSurfaceType;
  absActive: boolean;
  tcsActive: boolean;
  escActive: boolean;
  steeringAssistActive: boolean;
  wheelLockRatio: number;
  shiftIndicator: 'up' | 'down' | 'redline' | 'none';
  engineWarning: boolean;
  weightTransferPitch: number;
  weightTransferRoll: number;
  redlineRpm: number;
  maxRpm: number;
}

export interface RaceTelemetry {
  phase: RacePhase;
  countdownValue: number;
  countdownText: string;
  currentLap: number;
  totalLaps: number;
  nextCheckpointIndex: number;
  totalCheckpoints: number;
  raceTimeMs: number;
  currentLapTimeMs: number;
  bestLapTimeMs: number | null;
  trackProgress: number; // 0..1 overall race progress
  speedKmh: number;
  topSpeedKmh: number;
  rpm: number;
  redlineRpm: number;
  maxRpm: number;
  gear: string;
  gearIndex: number;
  transmissionMode: TransmissionMode;
  throttle: number;
  brake: number;
  handbrake: boolean;
  steerAngle: number;
  isDrifting: boolean;
  isReversing: boolean;
  shiftIndicator: 'up' | 'down' | 'redline' | 'none';
  engineWarning: boolean;
  absActive: boolean;
  tcsActive: boolean;
  escActive: boolean;
  steeringAssistActive: boolean;
  assists: DrivingAssistsConfig;
  speedUnit: SpeedUnit;
  skill: DrivingSkillTelemetry;
  activity: ActivityRuntimeTelemetry | null;
  gameMode?: GameModeId;
  heldPowerUp?: PowerUpTypeId | null;
  activePowerUp?: PowerUpTypeId | null;
  powerUpTimerSec?: number;
  pursuitHeat?: number; // 0..3
  pursuitEscapePct?: number; // 0..100
  pursuitStatus?: 'chasing' | 'evading' | 'escaped' | 'busted' | 'none';
  damageOverall?: number; // 0..100
  freeRoamBanner?: string | null;
  gpsGuidance?: string | null;
  eliminationTimerSec?: number | null;
  eliminatedCount?: number;
  cameraPreset: RaceCameraPresetId;
  cameraLabel: string;
  vehicleName: string;
  trackName: string;
  position: number;
  totalRacers: number;
  gapAheadMs: number | null;
  gapBehindMs: number | null;
  aheadName: string | null;
  behindName: string | null;
  aiDifficulty: AIDifficulty;
  standings: RacerStanding[];
  minimapDots: MinimapRacerDot[];
  minimapPath: [number, number][];
}

export interface RaceResultSummary {
  trackName: string;
  trackId?: string;
  vehicleName: string;
  totalTimeMs: number;
  bestLapTimeMs: number | null;
  topSpeedKmh: number;
  creditsEarned: number;
  xpEarned: number;
  totalLaps: number;
  finalPosition: number;
  totalRacers: number;
  difficulty: AIDifficulty;
  positionCredits: number;
  speedBonus: number;
  skillBonusCredits?: number;
  skillBreakdown?: DrivingSkillTelemetry;
  difficultyMultiplier: number;
  standings: RacerStanding[];
  careerEventId?: string | null;
  careerEventTitle?: string | null;
  careerGoalMet?: boolean;
  careerRewardCredits?: number;
  careerUnlockedLabel?: string | null;
}

