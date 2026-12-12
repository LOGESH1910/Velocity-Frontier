export type AppLifecyclePhase = 'loading' | 'ready';

export type GameStateMode = 'title' | 'playing' | 'paused' | 'gameover';

export type MenuScreenId =
  | 'main'
  | 'play'
  | 'career'
  | 'garage'
  | 'collection'
  | 'customization'
  | 'settings'
  | 'profile';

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
  | 'aero_nova';

export type VehicleClass =
  | 'Hypercar'
  | 'Grand Tourer'
  | 'Off-Road Buggy'
  | 'Rally'
  | 'Performance SUV'
  | 'Electric Racer'
  | 'Muscle'
  | 'Track Supercar';

export interface VehicleStats {
  topSpeed: number; // 0..100 scale
  acceleration: number; // 0..100 scale
  handling: number; // 0..100 scale
  nitro: number; // 0..100 scale
  offroad: number; // 0..100 scale
}

export interface VehicleSpec {
  id: VehicleId;
  code: string;
  name: string;
  vehicleClass: VehicleClass;
  tagline: string;
  drivetrain: 'AWD' | 'RWD' | 'Dual-Motor AWD';
  powerKw: number;
  weightKg: number;
  unlockCost: number;
  defaultPaint: string;
  accentColor: string;
  caliperColor: string;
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
  | 'snow'
  | 'ice'
  | 'mud';

export type GameModeId =
  | 'career'
  | 'quick_race'
  | 'time_trial'
  | 'championship'
  | 'elimination'
  | 'free_drive';

export interface TrackDefinition {
  id: string;
  name: string;
  lengthKm: number;
  difficulty: 'Beginner' | 'Intermediate' | 'Pro' | 'Apex';
  surfaceType?: RoadSurfaceType;
  shoulderSurface?: RoadSurfaceType;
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

export interface VehicleCustomization {
  paintColor: string;
  finish: 'metallic' | 'satin' | 'pearl';
  wheelColor: string;
  caliperColor: string;
  underglowEnabled: boolean;
}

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

export interface PlayerProfile {
  driverName: string;
  credits: number;
  xp: number;
  level: number;
  selectedVehicle: VehicleId;
  selectedWorld: WorldId;
  selectedMode: GameModeId;
  selectedDifficulty?: AIDifficulty;
  unlockedVehicles: VehicleId[];
  customizations: Record<VehicleId, VehicleCustomization>;
  completedChallenges: string[];
  completedCareerEvents?: string[];
  bestTrackPositions?: Record<string, number>;
  bestTrackTimes?: Record<string, number>;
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

export type RaceCameraPresetId = 'chase' | 'far_chase' | 'bumper' | 'hood' | 'orbit_glance';

export type RacePhase = 'countdown' | 'racing' | 'paused' | 'finished';

export interface DrivingInputState {
  throttle: number; // 0..1
  brake: number; // 0..1
  steer: number; // -1 (right) .. +1 (left) or signed turn axis
  handbrake: boolean;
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
}

export interface VehicleRuntimeState {
  speedKmh: number;
  speedMps: number;
  forwardSpeedMps: number;
  rpm: number;
  gear: string;
  isReversing: boolean;
  isDrifting: boolean;
  driftSlipRatio: number;
  throttle: number;
  brake: number;
  steerAngle: number;
  groundedWheels: number;
  suspensionCompression: [number, number, number, number];
  wheelSpinAngle: number;
  collisionImpulse: number;
  position: [number, number, number];
  headingRad: number;
  surfaceType?: RoadSurfaceType;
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
  gear: string;
  isDrifting: boolean;
  isReversing: boolean;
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
  difficultyMultiplier: number;
  standings: RacerStanding[];
  careerEventId?: string | null;
  careerEventTitle?: string | null;
  careerGoalMet?: boolean;
  careerRewardCredits?: number;
  careerUnlockedLabel?: string | null;
}

