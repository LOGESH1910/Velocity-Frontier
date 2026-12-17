import { VehicleRuntimeState } from '../core/types';
import { WeatherAtmosphereParams } from '../rendering/GraphicsQualityManager';

export interface VehicleVfxProfile {
  exhaustFlameIntensity: number; // 0..1
  exhaustIsAfterburner: boolean;
  heatShimmerIntensity: number; // 0..1
  smokeEmissionRate: number; // 0..1
  waterSprayRate: number; // 0..1
  brakeGlowTarget: number; // 0..1
  slipstreamAlpha: number; // 0..1
  activeWingPitchRad: number;
  sparkBurstCount: number;
}

export function computeVehicleVfxProfile(
  state: VehicleRuntimeState,
  weather: Pick<WeatherAtmosphereParams, 'asphaltWetness' | 'rainIntensity'>,
  prevThrottle: number,
  densityScale: number,
  surfaceKickupRate = 0,
): VehicleVfxProfile {
  const highRpm = Math.max(0, (state.rpm - 5800) / 3000);
  const throttleDownshiftPop = prevThrottle > 0.65 && state.throttle < 0.15 && state.rpm > 5200;
  const exhaustFlameIntensity = Math.min(
    1,
    throttleDownshiftPop ? 0.95 : state.throttle > 0.68 ? highRpm * state.throttle * 1.15 : 0,
  );
  const exhaustIsAfterburner = state.rpm > 7700 || throttleDownshiftPop;

  const heatShimmerIntensity = Math.min(
    1,
    0.22 + (state.rpm / 9000) * 0.55 + (1 - Math.min(1, state.speedKmh / 140)) * 0.25,
  );

  const isBrakingHard = state.brake > 0.3 && state.speedKmh > 60;
  const grounded = state.groundedWheels >= 2;
  const wetness = Math.max(0, Math.min(1, weather.asphaltWetness));

  const dryTireSlip = grounded && (state.isDrifting || isBrakingHard) ? Math.min(1, 0.45 + state.driftSlipRatio * 0.85) : 0;
  const smokeEmissionRate = dryTireSlip * (1 - wetness * 0.72) * densityScale;

  const speedWetFactor = grounded && state.speedKmh > 42 ? Math.min(1, (state.speedKmh - 42) / 180) : 0;
  const surfaceRate = Math.max(wetness, Math.max(0, Math.min(1, surfaceKickupRate)));
  const waterSprayRate = surfaceRate * speedWetFactor * (0.45 + (state.isDrifting ? 0.55 : 0)) * densityScale;

  const brakeGlowTarget =
    state.brake > 0.25 && state.speedKmh > 45
      ? Math.min(1, state.brake * (state.speedKmh / 155))
      : 0;

  const slipstreamAlpha =
    state.speedKmh > 130 ? Math.min(0.82, ((state.speedKmh - 130) / 170) * 0.82) : 0;

  const isAirbrake = state.brake > 0.28 && state.speedKmh > 55;
  const speedAeroRatio = Math.max(0, Math.min(1, (state.speedKmh - 90) / 190));
  const activeWingPitchRad = isAirbrake ? 0.38 : -0.06 - speedAeroRatio * 0.09;

  const sparkBurstCount =
    state.collisionImpulse > 0.09 ? Math.ceil(14 * densityScale * state.collisionImpulse) : 0;

  return {
    exhaustFlameIntensity,
    exhaustIsAfterburner,
    heatShimmerIntensity,
    smokeEmissionRate,
    waterSprayRate,
    brakeGlowTarget,
    slipstreamAlpha,
    activeWingPitchRad,
    sparkBurstCount,
  };
}
