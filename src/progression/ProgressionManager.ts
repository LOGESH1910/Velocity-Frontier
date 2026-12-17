import {
  PlayerProfile,
  VehicleCustomization,
  VehicleId,
  VehicleTuningSetup,
} from '../game/core/types';
import { getVehicleById } from '../game/vehicles/vehicleCatalog';
import {
  computeRepairCost,
  createDefaultDamageState,
  createDefaultTuningSetup,
  createDefaultUpgrades,
  getOverallCondition,
  getUpgradeCost,
  UpgradePartKey,
} from '../game/vehicles/VehicleUpgrades';

export interface AchievementDef {
  id: string;
  title: string;
  description: string;
  check: (p: PlayerProfile) => boolean;
}

export const ACHIEVEMENTS_CATALOG: AchievementDef[] = [
  { id: 'first_win', title: 'Podium Debut', description: 'Win your first competitive race', check: (p) => (p.totalWins ?? 0) >= 1 },
  { id: 'collector_5', title: 'Garage Curator', description: 'Own 5 or more vehicles', check: (p) => p.unlockedVehicles.length >= 5 },
  { id: 'collector_10', title: 'Motorsport Mogul', description: 'Own 10 or more vehicles', check: (p) => p.unlockedVehicles.length >= 10 },
  { id: 'explorer_5', title: 'Horizon Scout', description: 'Discover 5 open-world landmarks or zones', check: (p) => (p.discoveredLocations?.length ?? 0) >= 5 },
  { id: 'activity_pro', title: 'Skill Specialist', description: 'Complete 4 different Driving Activities', check: (p) => Object.values(p.activityRecords ?? {}).filter((r) => r?.completed).length >= 4 },
  { id: 'world_champ', title: 'World Tour Champion', description: 'Earn at least 3 World Trophies', check: (p) => Object.values(p.worldTrophies ?? {}).filter(Boolean).length >= 3 },
];

export class ProgressionManager {
  unlockVehicle(
    profile: PlayerProfile,
    vehicleId: VehicleId,
  ): { updated: PlayerProfile; success: boolean; reason?: string } {
    if (profile.unlockedVehicles.includes(vehicleId)) {
      return { updated: profile, success: true };
    }
    const spec = getVehicleById(vehicleId);
    if (profile.credits < spec.unlockCost) {
      return { updated: profile, success: false, reason: 'Insufficient credits' };
    }

    return {
      success: true,
      updated: this.syncAchievements({
        ...profile,
        credits: profile.credits - spec.unlockCost,
        unlockedVehicles: [...profile.unlockedVehicles, vehicleId],
        selectedVehicle: vehicleId,
      }),
    };
  }

  updateCustomization(
    profile: PlayerProfile,
    vehicleId: VehicleId,
    patch: Partial<VehicleCustomization>,
  ): PlayerProfile {
    const current = profile.customizations[vehicleId];
    return {
      ...profile,
      customizations: {
        ...profile.customizations,
        [vehicleId]: {
          ...current,
          ...patch,
        },
      },
    };
  }

  purchaseUpgrade(
    profile: PlayerProfile,
    vehicleId: VehicleId,
    part: UpgradePartKey,
  ): { updated: PlayerProfile; success: boolean; reason?: string } {
    const currentUpgrades = {
      ...createDefaultUpgrades(),
      ...(profile.vehicleUpgrades?.[vehicleId] ?? {}),
    };
    const lvl = currentUpgrades[part];
    if (lvl >= 3) {
      return { updated: profile, success: false, reason: 'Max Stage 3 reached' };
    }
    const cost = getUpgradeCost(part, lvl);
    if (profile.credits < cost) {
      return { updated: profile, success: false, reason: `Need ${cost.toLocaleString()} CR` };
    }
    const nextUpgrades = { ...currentUpgrades, [part]: lvl + 1 };
    return {
      success: true,
      updated: {
        ...profile,
        credits: profile.credits - cost,
        vehicleUpgrades: {
          ...(profile.vehicleUpgrades ?? {}),
          [vehicleId]: nextUpgrades,
        },
      },
    };
  }

  updateTuningSetup(
    profile: PlayerProfile,
    vehicleId: VehicleId,
    patch: Partial<VehicleTuningSetup>,
  ): PlayerProfile {
    const current = {
      ...createDefaultTuningSetup(),
      ...(profile.vehicleTuning?.[vehicleId] ?? {}),
    };
    return {
      ...profile,
      vehicleTuning: {
        ...(profile.vehicleTuning ?? {}),
        [vehicleId]: {
          ...current,
          ...patch,
        },
      },
    };
  }

  repairVehicle(
    profile: PlayerProfile,
    vehicleId: VehicleId,
  ): { updated: PlayerProfile; success: boolean; reason?: string } {
    const dmg = profile.vehicleDamage?.[vehicleId] ?? createDefaultDamageState();
    if (getOverallCondition(dmg) >= 100) {
      return { updated: profile, success: false, reason: 'Vehicle is already in mint condition' };
    }
    const cost = computeRepairCost(dmg);
    if (profile.credits < cost) {
      return { updated: profile, success: false, reason: `Need ${cost.toLocaleString()} CR to repair` };
    }
    return {
      success: true,
      updated: {
        ...profile,
        credits: profile.credits - cost,
        vehicleDamage: {
          ...(profile.vehicleDamage ?? {}),
          [vehicleId]: createDefaultDamageState(),
        },
      },
    };
  }

  syncAchievements(profile: PlayerProfile): PlayerProfile {
    const existing = new Set(profile.achievements ?? []);
    for (const ach of ACHIEVEMENTS_CATALOG) {
      if (ach.check(profile)) {
        existing.add(ach.id);
      }
    }
    return {
      ...profile,
      achievements: Array.from(existing),
    };
  }
}
