import { PlayerProfile, VehicleCustomization, VehicleId } from '../game/core/types';
import { getVehicleById } from '../game/vehicles/vehicleCatalog';

export class ProgressionManager {
  unlockVehicle(profile: PlayerProfile, vehicleId: VehicleId): { updated: PlayerProfile; success: boolean; reason?: string } {
    if (profile.unlockedVehicles.includes(vehicleId)) {
      return { updated: profile, success: true };
    }
    const spec = getVehicleById(vehicleId);
    if (profile.credits < spec.unlockCost) {
      return { updated: profile, success: false, reason: 'Insufficient credits' };
    }

    return {
      success: true,
      updated: {
        ...profile,
        credits: profile.credits - spec.unlockCost,
        unlockedVehicles: [...profile.unlockedVehicles, vehicleId],
        selectedVehicle: vehicleId,
      },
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
}
