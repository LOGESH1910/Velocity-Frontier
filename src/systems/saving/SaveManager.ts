import { VEHICLE_CATALOG } from '../../game/vehicles/vehicleCatalog';
import {
  createDefaultDamageState,
  createDefaultTuningSetup,
  createDefaultUpgrades,
  sanitizeDamageState,
  sanitizeTuningSetup,
  sanitizeUpgrades,
} from '../../game/vehicles/VehicleUpgrades';
import {
  ActivityMedal,
  ActivityRecord,
  ActivityTypeId,
  GameSettings,
  PlayerProfile,
  VehicleCustomization,
  VehicleDamageState,
  VehicleId,
  VehicleTuningSetup,
  VehicleUpgrades,
  WorldId,
} from '../../game/core/types';
import { createDefaultSettings, sanitizeSettings } from '../settings/SettingsManager';

const PROFILE_STORAGE_KEY = 'velocity_frontier_profile_v1';
const SETTINGS_STORAGE_KEY = 'velocity_frontier_settings_v1';

const VALID_WORLDS = new Set<WorldId>([
  'azure_coast',
  'dustline_desert',
  'apex_alpine',
  'neon_metropolis',
  'wildshadow_forest',
]);

export function migrateWorldId(rawId: unknown): WorldId {
  if (typeof rawId === 'string') {
    if (VALID_WORLDS.has(rawId as WorldId)) return rawId as WorldId;
    switch (rawId) {
      case 'solar_dunes':
        return 'dustline_desert';
      case 'aurora_peak':
        return 'apex_alpine';
      case 'neon_kirisame':
        return 'neon_metropolis';
      case 'verde_wild':
        return 'wildshadow_forest';
      case 'obsidian_rift':
        return 'azure_coast';
    }
  }
  return 'azure_coast';
}

export interface StoredGameData {
  profile: PlayerProfile;
  settings: GameSettings;
}

export function createDefaultProfile(): PlayerProfile {
  const customizations = {} as Record<VehicleId, VehicleCustomization>;
  const vehicleUpgrades = {} as Partial<Record<VehicleId, VehicleUpgrades>>;
  const vehicleTuning = {} as Partial<Record<VehicleId, VehicleTuningSetup>>;
  const vehicleDamage = {} as Partial<Record<VehicleId, VehicleDamageState>>;
  for (const v of VEHICLE_CATALOG) {
    customizations[v.id] = {
      paintColor: v.defaultPaint,
      finish: 'metallic',
      wheelColor: '#C8D1DE',
      caliperColor: v.caliperColor,
      underglowEnabled: false,
      secondaryColor: v.accentColor,
      stripeStyle: 'none',
      spoilerStyle: 'stock',
      bodyKit: 'stock',
      windowTint: 0.5,
    };
    vehicleUpgrades[v.id] = createDefaultUpgrades();
    vehicleTuning[v.id] = createDefaultTuningSetup();
    vehicleDamage[v.id] = createDefaultDamageState();
  }

  return {
    driverName: 'Apex Driver',
    credits: 12500,
    xp: 0,
    level: 1,
    reputation: 0,
    selectedVehicle: 'vortex_x',
    selectedWorld: 'azure_coast',
    selectedMode: 'career',
    selectedDifficulty: 'medium',
    unlockedVehicles: ['vortex_x', 'raven_gt', 'veloce_rs'],
    customizations,
    vehicleUpgrades,
    vehicleTuning,
    vehicleDamage,
    completedChallenges: [],
    completedCareerEvents: [],
    bestTrackPositions: {},
    bestTrackTimes: {},
    activityRecords: {},
    discoveredLocations: [],
    collectedTokens: [],
    speedTrapRecords: {},
    achievements: [],
    totalWins: 0,
    totalPodiums: 0,
    worldTrophies: {},
    championshipPoints: 0,
  };
}

export function sanitizeProfile(raw: Partial<PlayerProfile> | null | undefined): PlayerProfile {
  const defaults = createDefaultProfile();
  if (!raw) return defaults;

  const customizations = { ...defaults.customizations };
  const vehicleUpgrades: Partial<Record<VehicleId, VehicleUpgrades>> = { ...defaults.vehicleUpgrades };
  const vehicleTuning: Partial<Record<VehicleId, VehicleTuningSetup>> = { ...defaults.vehicleTuning };
  const vehicleDamage: Partial<Record<VehicleId, VehicleDamageState>> = { ...defaults.vehicleDamage };

  for (const v of VEHICLE_CATALOG) {
    const saved = raw.customizations?.[v.id];
    if (saved) {
      customizations[v.id] = {
        paintColor: typeof saved.paintColor === 'string' ? saved.paintColor : defaults.customizations[v.id].paintColor,
        finish:
          saved.finish === 'satin' || saved.finish === 'pearl' || saved.finish === 'matte'
            ? saved.finish
            : 'metallic',
        wheelColor: typeof saved.wheelColor === 'string' ? saved.wheelColor : defaults.customizations[v.id].wheelColor,
        caliperColor: typeof saved.caliperColor === 'string' ? saved.caliperColor : defaults.customizations[v.id].caliperColor,
        underglowEnabled: Boolean(saved.underglowEnabled),
        secondaryColor: typeof saved.secondaryColor === 'string' ? saved.secondaryColor : defaults.customizations[v.id].secondaryColor,
        stripeStyle:
          saved.stripeStyle === 'racing' || saved.stripeStyle === 'dual' || saved.stripeStyle === 'side'
            ? saved.stripeStyle
            : 'none',
        spoilerStyle:
          saved.spoilerStyle === 'gt_wing' || saved.spoilerStyle === 'ducktail' || saved.spoilerStyle === 'none'
            ? saved.spoilerStyle
            : 'stock',
        bodyKit:
          saved.bodyKit === 'street' || saved.bodyKit === 'track' || saved.bodyKit === 'widebody'
            ? saved.bodyKit
            : 'stock',
        windowTint:
          typeof saved.windowTint === 'number' && Number.isFinite(saved.windowTint)
            ? Math.min(1, Math.max(0, saved.windowTint))
            : 0.5,
      };
    }
    if (raw.vehicleUpgrades?.[v.id]) {
      vehicleUpgrades[v.id] = sanitizeUpgrades(raw.vehicleUpgrades[v.id]);
    }
    if (raw.vehicleTuning?.[v.id]) {
      vehicleTuning[v.id] = sanitizeTuningSetup(raw.vehicleTuning[v.id]);
    }
    if (raw.vehicleDamage?.[v.id]) {
      vehicleDamage[v.id] = sanitizeDamageState(raw.vehicleDamage[v.id]);
    }
  }

  const validVehicleIds = new Set(VEHICLE_CATALOG.map((v) => v.id));
  const unlocked = Array.isArray(raw.unlockedVehicles)
    ? raw.unlockedVehicles.filter((id): id is VehicleId => validVehicleIds.has(id))
    : defaults.unlockedVehicles;
  if (!unlocked.includes('vortex_x')) unlocked.unshift('vortex_x');

  const difficulty =
    raw.selectedDifficulty === 'easy' ||
    raw.selectedDifficulty === 'easy_medium' ||
    raw.selectedDifficulty === 'medium' ||
    raw.selectedDifficulty === 'medium_hard' ||
    raw.selectedDifficulty === 'hard'
      ? raw.selectedDifficulty
      : 'medium';

  const bestTrackPositions: Record<string, number> = {};
  if (raw.bestTrackPositions && typeof raw.bestTrackPositions === 'object') {
    for (const [k, v] of Object.entries(raw.bestTrackPositions)) {
      if (typeof v === 'number' && Number.isFinite(v) && v >= 1 && v <= 8) {
        bestTrackPositions[k] = Math.round(v);
      }
    }
  }

  const bestTrackTimes: Record<string, number> = {};
  if (raw.bestTrackTimes && typeof raw.bestTrackTimes === 'object') {
    for (const [k, v] of Object.entries(raw.bestTrackTimes)) {
      if (typeof v === 'number' && Number.isFinite(v) && v > 0) {
        bestTrackTimes[k] = Math.round(v);
      }
    }
  }

  const worldTrophies: Partial<Record<WorldId, boolean>> = {};
  if (raw.worldTrophies && typeof raw.worldTrophies === 'object') {
    for (const [k, v] of Object.entries(raw.worldTrophies)) {
      const migrated = migrateWorldId(k);
      if (v) worldTrophies[migrated] = true;
    }
  }

  const activityRecords: Partial<Record<ActivityTypeId, ActivityRecord>> = {};
  const validActivities = new Set<ActivityTypeId>([
    'speed_trial',
    'drift_challenge',
    'precision_cornering',
    'braking_challenge',
    'slalom_challenge',
    'time_attack',
    'clean_overtake',
    'perfect_lap',
    'stunt_jump',
    'precision_parking',
    'checkpoint_rush',
    'highway_speed',
    'offroad_challenge',
    'endurance_drive',
    'pursuit_escape',
  ]);
  const validMedals = new Set<ActivityMedal>(['none', 'bronze', 'silver', 'gold']);
  if (raw.activityRecords && typeof raw.activityRecords === 'object') {
    for (const [k, v] of Object.entries(raw.activityRecords)) {
      if (!validActivities.has(k as ActivityTypeId) || !v || typeof v !== 'object') continue;
      const rec = v as Partial<ActivityRecord>;
      activityRecords[k as ActivityTypeId] = {
        activityId: k as ActivityTypeId,
        bestScore: typeof rec.bestScore === 'number' && Number.isFinite(rec.bestScore) ? Math.max(0, Math.round(rec.bestScore)) : 0,
        bestTimeMs: typeof rec.bestTimeMs === 'number' && Number.isFinite(rec.bestTimeMs) && rec.bestTimeMs > 0 ? Math.round(rec.bestTimeMs) : null,
        bestMetric: typeof rec.bestMetric === 'number' && Number.isFinite(rec.bestMetric) ? rec.bestMetric : 0,
        medal: rec.medal && validMedals.has(rec.medal) ? rec.medal : 'none',
        attempts: typeof rec.attempts === 'number' && Number.isFinite(rec.attempts) ? Math.max(0, Math.round(rec.attempts)) : 0,
        completed: Boolean(rec.completed),
      };
    }
  }

  const speedTrapRecords: Record<string, number> = {};
  if (raw.speedTrapRecords && typeof raw.speedTrapRecords === 'object') {
    for (const [k, v] of Object.entries(raw.speedTrapRecords)) {
      if (typeof v === 'number' && Number.isFinite(v) && v > 0) {
        speedTrapRecords[k] = Math.round(v);
      }
    }
  }

  return {
    driverName:
      typeof raw.driverName === 'string' && raw.driverName.trim().length > 0
        ? raw.driverName.trim().slice(0, 24)
        : defaults.driverName,
    credits: typeof raw.credits === 'number' && raw.credits >= 0 ? Math.round(raw.credits) : defaults.credits,
    xp: typeof raw.xp === 'number' && raw.xp >= 0 ? Math.round(raw.xp) : defaults.xp,
    level: typeof raw.level === 'number' && raw.level >= 1 ? Math.round(raw.level) : defaults.level,
    reputation: typeof raw.reputation === 'number' && raw.reputation >= 0 ? Math.round(raw.reputation) : 0,
    selectedVehicle: raw.selectedVehicle && validVehicleIds.has(raw.selectedVehicle) ? raw.selectedVehicle : 'vortex_x',
    selectedWorld: migrateWorldId(raw.selectedWorld),
    selectedMode: raw.selectedMode ?? defaults.selectedMode,
    selectedDifficulty: difficulty,
    unlockedVehicles: unlocked,
    customizations,
    vehicleUpgrades,
    vehicleTuning,
    vehicleDamage,
    completedChallenges: Array.isArray(raw.completedChallenges) ? raw.completedChallenges : [],
    completedCareerEvents: Array.isArray(raw.completedCareerEvents)
      ? raw.completedCareerEvents.filter((id): id is string => typeof id === 'string')
      : [],
    bestTrackPositions,
    bestTrackTimes,
    activityRecords,
    discoveredLocations: Array.isArray(raw.discoveredLocations)
      ? raw.discoveredLocations.filter((id): id is string => typeof id === 'string')
      : [],
    collectedTokens: Array.isArray(raw.collectedTokens)
      ? raw.collectedTokens.filter((id): id is string => typeof id === 'string')
      : [],
    speedTrapRecords,
    achievements: Array.isArray(raw.achievements)
      ? raw.achievements.filter((id): id is string => typeof id === 'string')
      : [],
    totalWins: typeof raw.totalWins === 'number' && raw.totalWins >= 0 ? Math.round(raw.totalWins) : 0,
    totalPodiums: typeof raw.totalPodiums === 'number' && raw.totalPodiums >= 0 ? Math.round(raw.totalPodiums) : 0,
    worldTrophies,
    championshipPoints:
      typeof raw.championshipPoints === 'number' && raw.championshipPoints >= 0
        ? Math.round(raw.championshipPoints)
        : 0,
  };
}

export class SaveManager {
  private hasStorage(): boolean {
    try {
      return typeof window !== 'undefined' && Boolean(window.localStorage);
    } catch {
      return false;
    }
  }

  loadProfile(): PlayerProfile {
    if (!this.hasStorage()) return createDefaultProfile();
    try {
      const raw = window.localStorage.getItem(PROFILE_STORAGE_KEY);
      if (!raw) return createDefaultProfile();
      return sanitizeProfile(JSON.parse(raw) as Partial<PlayerProfile>);
    } catch {
      return createDefaultProfile();
    }
  }

  saveProfile(profile: PlayerProfile): void {
    if (!this.hasStorage()) return;
    try {
      window.localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(profile));
    } catch {
      // Ignore storage quota issues safely
    }
  }

  loadSettings(): GameSettings {
    if (!this.hasStorage()) return createDefaultSettings();
    try {
      const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
      if (!raw) return createDefaultSettings();
      return sanitizeSettings(JSON.parse(raw) as Partial<GameSettings>);
    } catch {
      return createDefaultSettings();
    }
  }

  saveSettings(settings: GameSettings): void {
    if (!this.hasStorage()) return;
    try {
      window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // Ignore storage quota issues safely
    }
  }

  clearAll(): void {
    if (!this.hasStorage()) return;
    try {
      window.localStorage.removeItem(PROFILE_STORAGE_KEY);
      window.localStorage.removeItem(SETTINGS_STORAGE_KEY);
    } catch {
      // Ignore
    }
  }
}
