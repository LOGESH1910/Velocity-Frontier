import test from 'node:test';
import assert from 'node:assert/strict';
import { VehicleRuntimeState } from '../core/types';
import { computeVehicleVfxProfile } from './vfxLogic';

function makeState(overrides: Partial<VehicleRuntimeState> = {}): VehicleRuntimeState {
  return {
    speedKmh: 0,
    speedMps: 0,
    forwardSpeedMps: 0,
    rpm: 1100,
    gear: '1',
    isReversing: false,
    isDrifting: false,
    driftSlipRatio: 0,
    throttle: 0,
    brake: 0,
    steerAngle: 0,
    groundedWheels: 4,
    suspensionCompression: [0.3, 0.3, 0.3, 0.3],
    wheelSpinAngle: 0,
    collisionImpulse: 0,
    position: [0, 1, 0],
    headingRad: 0,
    ...overrides,
  };
}

test('exhaust afterburner and slipstream activate at high RPM and speed', () => {
  const dryWeather = { asphaltWetness: 0, rainIntensity: 0 };
  const idle = computeVehicleVfxProfile(makeState(), dryWeather, 0, 1);
  assert.equal(idle.exhaustFlameIntensity, 0);
  assert.equal(idle.slipstreamAlpha, 0);

  const highSpeed = computeVehicleVfxProfile(
    makeState({ speedKmh: 255, rpm: 8200, throttle: 1 }),
    dryWeather,
    1,
    1,
  );
  assert.ok(highSpeed.exhaustFlameIntensity > 0.7);
  assert.equal(highSpeed.exhaustIsAfterburner, true);
  assert.ok(highSpeed.slipstreamAlpha > 0.4);
  assert.ok(highSpeed.activeWingPitchRad < 0);

  // Lift-off afterfire pop from high RPM
  const pop = computeVehicleVfxProfile(
    makeState({ speedKmh: 160, rpm: 6400, throttle: 0 }),
    dryWeather,
    0.9,
    1,
  );
  assert.ok(pop.exhaustFlameIntensity > 0.8);
  assert.equal(pop.exhaustIsAfterburner, true);
});

test('wet asphalt swaps dry tire smoke dominance for water wake spray and activates brake airbrake', () => {
  const dryDrift = computeVehicleVfxProfile(
    makeState({ speedKmh: 140, isDrifting: true, driftSlipRatio: 0.7 }),
    { asphaltWetness: 0, rainIntensity: 0 },
    0.8,
    1,
  );
  const wetDrift = computeVehicleVfxProfile(
    makeState({ speedKmh: 140, isDrifting: true, driftSlipRatio: 0.7 }),
    { asphaltWetness: 1, rainIntensity: 1 },
    0.8,
    1,
  );

  assert.ok(dryDrift.smokeEmissionRate > wetDrift.smokeEmissionRate);
  assert.equal(dryDrift.waterSprayRate, 0);
  assert.ok(wetDrift.waterSprayRate > 0.5);

  const braking = computeVehicleVfxProfile(
    makeState({ speedKmh: 170, brake: 0.9, collisionImpulse: 0.5 }),
    { asphaltWetness: 0, rainIntensity: 0 },
    0,
    1,
  );
  assert.ok(braking.activeWingPitchRad > 0.25);
  assert.ok(braking.brakeGlowTarget > 0.8);
  assert.ok(braking.sparkBurstCount > 0);
});
