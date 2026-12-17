import { VehicleSpec } from '../core/types';

export type SurfaceType = 'asphalt' | 'wet_asphalt' | 'sand' | 'snow' | 'mud' | 'volcanic_rock';

export interface SurfaceGripProfile {
  tractionMultiplier: number;
  rollingDrag: number;
  driftSlipFactor: number;
}

export const SURFACE_PROFILES: Record<SurfaceType, SurfaceGripProfile> = {
  asphalt: { tractionMultiplier: 1.0, rollingDrag: 0.014, driftSlipFactor: 0.22 },
  wet_asphalt: { tractionMultiplier: 0.82, rollingDrag: 0.018, driftSlipFactor: 0.34 },
  sand: { tractionMultiplier: 0.68, rollingDrag: 0.042, driftSlipFactor: 0.46 },
  snow: { tractionMultiplier: 0.64, rollingDrag: 0.036, driftSlipFactor: 0.52 },
  mud: { tractionMultiplier: 0.62, rollingDrag: 0.052, driftSlipFactor: 0.48 },
  volcanic_rock: { tractionMultiplier: 0.78, rollingDrag: 0.028, driftSlipFactor: 0.36 },
};

export interface PhysicsVehicleConfig {
  maxSpeedMps: number;
  peakAccelMps2: number;
  handlingFactor: number;
  offroadRating: number;
}

export function derivePhysicsConfig(spec: VehicleSpec): PhysicsVehicleConfig {
  return {
    maxSpeedMps: 62 + (spec.stats.topSpeed / 100) * 44, // ~223 - 381 km/h
    peakAccelMps2: 11 + (spec.stats.acceleration / 100) * 16,
    handlingFactor: 0.75 + (spec.stats.handling / 100) * 0.55,
    offroadRating: spec.stats.offroad / 100,
  };
}

/**
 * Phase 2 foundation: calculates speed-dependent steering response & surface traction.
 */
export function computeEffectiveGrip(spec: VehicleSpec, surface: SurfaceType): number {
  const base = SURFACE_PROFILES[surface].tractionMultiplier;
  if (surface === 'asphalt' || surface === 'wet_asphalt') {
    return base * (0.9 + (spec.stats.handling / 100) * 0.2);
  }
  const offroadBonus = (spec.stats.offroad / 100) * 0.28;
  return Math.min(1.05, base + offroadBonus);
}

export class PhysicsEngine {
  // Phase 2 will initialize Rapier world & vehicle rigidbody raycast suspension here
  private ready = false;

  isInitialized(): boolean {
    return this.ready;
  }

  initializeFoundation(): void {
    this.ready = true;
  }
}
