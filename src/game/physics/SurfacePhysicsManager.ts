import { RoadSurfaceType, VehicleSpec, WeatherPresetId } from '../core/types';

export interface SurfacePhysicsProfile {
  surface: RoadSurfaceType;
  label: string;
  lateralGripMultiplier: number;
  accelTractionMultiplier: number;
  brakeMultiplier: number;
  steerResponseMultiplier: number;
  rollingDragExtra: number;
  driftThresholdScale: number;
  bumpAmplitudeM: number;
  bumpFrequencyHz: number;
  sprayColor: string;
  particleKickupRate: number;
}

export interface EffectiveSurfaceBehavior {
  surface: RoadSurfaceType;
  lateralGripMultiplier: number;
  accelTractionMultiplier: number;
  brakeMultiplier: number;
  steerResponseMultiplier: number;
  rollingDragExtra: number;
  driftThresholdScale: number;
  bumpAmplitudeM: number;
  bumpFrequencyHz: number;
  sprayColor: string;
  particleKickupRate: number;
}

export const SURFACE_PROFILES: Record<RoadSurfaceType, SurfacePhysicsProfile> = {
  dry_asphalt: {
    surface: 'dry_asphalt',
    label: 'Dry Tarmac',
    lateralGripMultiplier: 1.0,
    accelTractionMultiplier: 1.0,
    brakeMultiplier: 1.0,
    steerResponseMultiplier: 1.0,
    rollingDragExtra: 0.0,
    driftThresholdScale: 1.0,
    bumpAmplitudeM: 0.0,
    bumpFrequencyHz: 0,
    sprayColor: '#DCE4EE',
    particleKickupRate: 0.0,
  },
  wet_asphalt: {
    surface: 'wet_asphalt',
    label: 'Wet Asphalt',
    lateralGripMultiplier: 0.80,
    accelTractionMultiplier: 0.88,
    brakeMultiplier: 0.82,
    steerResponseMultiplier: 0.93,
    rollingDragExtra: 0.04,
    driftThresholdScale: 0.82,
    bumpAmplitudeM: 0.002,
    bumpFrequencyHz: 4.5,
    sprayColor: '#D6E8F7',
    particleKickupRate: 0.65,
  },
  sand: {
    surface: 'sand',
    label: 'Desert Sand',
    lateralGripMultiplier: 0.66,
    accelTractionMultiplier: 0.72,
    brakeMultiplier: 0.76,
    steerResponseMultiplier: 0.86,
    rollingDragExtra: 0.36,
    driftThresholdScale: 0.74,
    bumpAmplitudeM: 0.014,
    bumpFrequencyHz: 7.2,
    sprayColor: '#E5B87B',
    particleKickupRate: 0.92,
  },
  gravel: {
    surface: 'gravel',
    label: 'Loose Gravel',
    lateralGripMultiplier: 0.72,
    accelTractionMultiplier: 0.79,
    brakeMultiplier: 0.74,
    steerResponseMultiplier: 0.90,
    rollingDragExtra: 0.22,
    driftThresholdScale: 0.76,
    bumpAmplitudeM: 0.018,
    bumpFrequencyHz: 11.5,
    sprayColor: '#B5A694',
    particleKickupRate: 0.88,
  },
  dirt: {
    surface: 'dirt',
    label: 'Packed Dirt',
    lateralGripMultiplier: 0.76,
    accelTractionMultiplier: 0.82,
    brakeMultiplier: 0.78,
    steerResponseMultiplier: 0.92,
    rollingDragExtra: 0.18,
    driftThresholdScale: 0.78,
    bumpAmplitudeM: 0.015,
    bumpFrequencyHz: 9.8,
    sprayColor: '#9C7A54',
    particleKickupRate: 0.84,
  },
  grass: {
    surface: 'grass',
    label: 'Turf Grass',
    lateralGripMultiplier: 0.62,
    accelTractionMultiplier: 0.68,
    brakeMultiplier: 0.66,
    steerResponseMultiplier: 0.85,
    rollingDragExtra: 0.34,
    driftThresholdScale: 0.70,
    bumpAmplitudeM: 0.016,
    bumpFrequencyHz: 8.6,
    sprayColor: '#5B8C4A',
    particleKickupRate: 0.76,
  },
  snow: {
    surface: 'snow',
    label: 'Packed Snow',
    lateralGripMultiplier: 0.60,
    accelTractionMultiplier: 0.69,
    brakeMultiplier: 0.65,
    steerResponseMultiplier: 0.84,
    rollingDragExtra: 0.28,
    driftThresholdScale: 0.68,
    bumpAmplitudeM: 0.010,
    bumpFrequencyHz: 6.4,
    sprayColor: '#EDF6FF',
    particleKickupRate: 0.95,
  },
  ice: {
    surface: 'ice',
    label: 'Glacial Ice',
    lateralGripMultiplier: 0.44,
    accelTractionMultiplier: 0.54,
    brakeMultiplier: 0.48,
    steerResponseMultiplier: 0.74,
    rollingDragExtra: 0.01,
    driftThresholdScale: 0.52,
    bumpAmplitudeM: 0.004,
    bumpFrequencyHz: 4.0,
    sprayColor: '#D4EEFF',
    particleKickupRate: 0.48,
  },
  mud: {
    surface: 'mud',
    label: 'Forest Mud',
    lateralGripMultiplier: 0.56,
    accelTractionMultiplier: 0.62,
    brakeMultiplier: 0.60,
    steerResponseMultiplier: 0.82,
    rollingDragExtra: 0.44,
    driftThresholdScale: 0.66,
    bumpAmplitudeM: 0.022,
    bumpFrequencyHz: 9.0,
    sprayColor: '#6E553D',
    particleKickupRate: 0.96,
  },
};

export function resolveWeatherAdjustedSurface(
  baseSurface: RoadSurfaceType,
  weatherId: WeatherPresetId,
): RoadSurfaceType {
  if (weatherId === 'light_rain' || weatherId === 'heavy_rain') {
    if (baseSurface === 'dry_asphalt') return 'wet_asphalt';
    if (baseSurface === 'gravel') return weatherId === 'heavy_rain' ? 'mud' : 'gravel';
  }
  return baseSurface;
}

export function computeEffectiveSurfaceBehavior(
  surface: RoadSurfaceType,
  spec: Pick<VehicleSpec, 'stats'>,
  weatherId: WeatherPresetId = 'clear_sunset',
): EffectiveSurfaceBehavior {
  const effectiveSurface = resolveWeatherAdjustedSurface(surface, weatherId);
  const base = SURFACE_PROFILES[effectiveSurface] ?? SURFACE_PROFILES.dry_asphalt;

  // Offroad-oriented machines (0..100) recover significant traction & drag tolerance on loose terrain
  const offroadNorm = Math.max(0, Math.min(1, spec.stats.offroad / 100));
  const isLooseTerrain =
    effectiveSurface === 'sand' ||
    effectiveSurface === 'gravel' ||
    effectiveSurface === 'dirt' ||
    effectiveSurface === 'grass' ||
    effectiveSurface === 'snow' ||
    effectiveSurface === 'mud' ||
    effectiveSurface === 'ice';

  const gripBonus = isLooseTerrain ? 1 + offroadNorm * 0.24 : 1;
  const accelBonus = isLooseTerrain ? 1 + offroadNorm * 0.22 : 1;
  const brakeBonus = isLooseTerrain ? 1 + offroadNorm * 0.16 : 1;
  const dragReduction = isLooseTerrain ? 1 - offroadNorm * 0.42 : 1;

  // Heavy rain slightly lowers wet asphalt grip vs light drizzle
  const stormWetScale =
    effectiveSurface === 'wet_asphalt' && weatherId === 'heavy_rain' ? 0.92 : 1.0;

  return {
    surface: effectiveSurface,
    lateralGripMultiplier: Math.min(1.04, base.lateralGripMultiplier * gripBonus * stormWetScale),
    accelTractionMultiplier: Math.min(1.04, base.accelTractionMultiplier * accelBonus * stormWetScale),
    brakeMultiplier: Math.min(1.04, base.brakeMultiplier * brakeBonus * stormWetScale),
    steerResponseMultiplier: base.steerResponseMultiplier,
    rollingDragExtra: base.rollingDragExtra * dragReduction,
    driftThresholdScale: base.driftThresholdScale,
    bumpAmplitudeM: base.bumpAmplitudeM * (1 - offroadNorm * 0.35),
    bumpFrequencyHz: base.bumpFrequencyHz,
    sprayColor: base.sprayColor,
    particleKickupRate: base.particleKickupRate,
  };
}

export function computeAISurfaceGripHint(
  surface: RoadSurfaceType,
  weatherId: WeatherPresetId,
): { gripMultiplier: number; brakeMultiplier: number } {
  const effectiveSurface = resolveWeatherAdjustedSurface(surface, weatherId);
  const p = SURFACE_PROFILES[effectiveSurface] ?? SURFACE_PROFILES.dry_asphalt;
  const stormWetScale =
    effectiveSurface === 'wet_asphalt' && weatherId === 'heavy_rain' ? 0.92 : 1.0;
  return {
    gripMultiplier: Math.max(0.45, Math.min(1.0, p.lateralGripMultiplier * stormWetScale)),
    brakeMultiplier: Math.max(0.48, Math.min(1.0, p.brakeMultiplier * stormWetScale)),
  };
}
