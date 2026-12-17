import {
  VehicleDamageState,
  VehicleSpec,
  VehicleStats,
  VehicleTuningSetup,
  VehicleUpgrades,
} from '../core/types';

export type UpgradePartKey = keyof VehicleUpgrades;

export interface UpgradePartMeta {
  key: UpgradePartKey;
  label: string;
  description: string;
  baseCost: number;
}

export const UPGRADE_PARTS: UpgradePartMeta[] = [
  { key: 'engine', label: 'Engine Block & ECU', description: 'Increases peak power, torque & top speed', baseCost: 3500 },
  { key: 'transmission', label: 'Racing Gearbox', description: 'Faster gear shifts & crisper launch torque', baseCost: 2800 },
  { key: 'tires', label: 'Compound Tires', description: 'Improves lateral & longitudinal grip on all surfaces', baseCost: 2600 },
  { key: 'suspension', label: 'Coilover Suspension', description: 'Enhances cornering stability & off-road damping', baseCost: 2400 },
  { key: 'brakes', label: 'Carbon-Ceramic Brakes', description: 'Stronger progressive stopping power & fade control', baseCost: 2200 },
  { key: 'aero', label: 'Active Aero Kit', description: 'Increases high-speed downforce & cornering stability', baseCost: 3000 },
  { key: 'differential', label: 'Limited-Slip Diff', description: 'Optimizes corner-exit traction & drift control', baseCost: 2500 },
];

export function createDefaultUpgrades(): VehicleUpgrades {
  return {
    engine: 0,
    transmission: 0,
    tires: 0,
    suspension: 0,
    brakes: 0,
    aero: 0,
    differential: 0,
  };
}

export function createDefaultTuningSetup(): VehicleTuningSetup {
  return {
    gearRatioScale: 1.0,
    steerResponse: 1.0,
    suspensionStiffness: 1.0,
    rideHeightOffset: 0.0,
    brakeBias: 0.55,
    downforceLevel: 1.0,
  };
}

export function createDefaultDamageState(): VehicleDamageState {
  return {
    body: 100,
    engine: 100,
    suspension: 100,
    tires: 100,
  };
}

export function sanitizeUpgrades(raw?: Partial<VehicleUpgrades> | null): VehicleUpgrades {
  const def = createDefaultUpgrades();
  if (!raw) return def;
  const clampLvl = (v: unknown) =>
    typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(3, Math.round(v))) : 0;
  return {
    engine: clampLvl(raw.engine),
    transmission: clampLvl(raw.transmission),
    tires: clampLvl(raw.tires),
    suspension: clampLvl(raw.suspension),
    brakes: clampLvl(raw.brakes),
    aero: clampLvl(raw.aero),
    differential: clampLvl(raw.differential),
  };
}

export function sanitizeTuningSetup(raw?: Partial<VehicleTuningSetup> | null): VehicleTuningSetup {
  const def = createDefaultTuningSetup();
  if (!raw) return def;
  const clamp = (v: unknown, min: number, max: number, fb: number) =>
    typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : fb;
  return {
    gearRatioScale: clamp(raw.gearRatioScale, 0.85, 1.15, def.gearRatioScale),
    steerResponse: clamp(raw.steerResponse, 0.8, 1.2, def.steerResponse),
    suspensionStiffness: clamp(raw.suspensionStiffness, 0.8, 1.25, def.suspensionStiffness),
    rideHeightOffset: clamp(raw.rideHeightOffset, -0.06, 0.08, def.rideHeightOffset),
    brakeBias: clamp(raw.brakeBias, 0.4, 0.7, def.brakeBias),
    downforceLevel: clamp(raw.downforceLevel, 0.7, 1.35, def.downforceLevel),
  };
}

export function sanitizeDamageState(raw?: Partial<VehicleDamageState> | null): VehicleDamageState {
  const def = createDefaultDamageState();
  if (!raw) return def;
  const clampPct = (v: unknown) =>
    typeof v === 'number' && Number.isFinite(v) ? Math.min(100, Math.max(15, Math.round(v))) : 100;
  return {
    body: clampPct(raw.body),
    engine: clampPct(raw.engine),
    suspension: clampPct(raw.suspension),
    tires: clampPct(raw.tires),
  };
}

export function getUpgradeCost(part: UpgradePartKey, currentLevel: number): number {
  const meta = UPGRADE_PARTS.find((p) => p.key === part);
  const base = meta?.baseCost ?? 2500;
  return Math.round(base * (currentLevel + 1) * 1.15);
}

export function getOverallCondition(damage?: VehicleDamageState | null): number {
  const d = damage ?? createDefaultDamageState();
  return Math.round((d.body + d.engine + d.suspension + d.tires) / 4);
}

export function computeRepairCost(damage?: VehicleDamageState | null): number {
  const overall = getOverallCondition(damage);
  const missing = Math.max(0, 100 - overall);
  return missing === 0 ? 0 : Math.round(missing * 32 + 120);
}

export function applyCollisionToDamage(
  damage: VehicleDamageState,
  impulse: number,
  shielded = false,
): VehicleDamageState {
  if (shielded || impulse < 0.14) return damage;
  const loss = Math.min(12, Math.max(1, Math.round((impulse - 0.1) * 14)));
  return {
    body: Math.max(20, damage.body - loss),
    engine: Math.max(30, damage.engine - Math.round(loss * 0.65)),
    suspension: Math.max(25, damage.suspension - Math.round(loss * 0.8)),
    tires: Math.max(25, damage.tires - Math.round(loss * 0.5)),
  };
}

export function computeEffectiveVehicleStats(
  spec: VehicleSpec,
  upgrades?: VehicleUpgrades | null,
  damage?: VehicleDamageState | null,
): VehicleStats {
  const up = upgrades ?? createDefaultUpgrades();
  const dmg = damage ?? createDefaultDamageState();
  const enginePenalty = 0.78 + 0.22 * (dmg.engine / 100);
  const tirePenalty = 0.80 + 0.20 * (dmg.tires / 100);

  return {
    topSpeed: Math.min(100, Math.round((spec.stats.topSpeed + up.engine * 2.5 + up.transmission * 1.2) * enginePenalty)),
    acceleration: Math.min(100, Math.round((spec.stats.acceleration + up.engine * 2.2 + up.transmission * 2.5 + up.differential * 1.4) * enginePenalty)),
    handling: Math.min(100, Math.round((spec.stats.handling + up.tires * 2.4 + up.suspension * 2.2 + up.aero * 1.6) * tirePenalty)),
    nitro: Math.min(100, Math.round(spec.stats.nitro + up.engine * 1.5)),
    offroad: Math.min(100, Math.round(spec.stats.offroad + up.suspension * 3.0 + up.tires * 2.0)),
    braking: Math.min(100, Math.round(((spec.stats.braking ?? 80) + up.brakes * 4.5 + up.tires * 2.0) * tirePenalty)),
  };
}
