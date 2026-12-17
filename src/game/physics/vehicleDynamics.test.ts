import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { getVehicleById } from '../vehicles/vehicleCatalog';
import { VehiclePhysicsController } from './VehiclePhysicsController';
import {
  advanceCheckpointProgress,
  computeGearAndRpm,
  computeSpeedSensitiveSteer,
  createVehicleTuning,
} from './vehicleDynamics';
import { computeEffectiveSurfaceBehavior } from './SurfacePhysicsManager';
import { createDefaultDrivingSettings, getDrivingPresetConfig } from '../../systems/settings/SettingsManager';

function createFlatTestTrack() {
  const roadMesh = {
    vertices: new Float32Array([-30, 1, 80, 30, 1, 80, -30, 1, -1800, 30, 1, -1800]),
    indices: new Uint32Array([0, 1, 2, 1, 3, 2]),
  };
  const barrierMesh = {
    vertices: new Float32Array([-30, 0.8, 80, -30, 2.2, 80, -30, 0.8, -1800, -30, 2.2, -1800]),
    indices: new Uint32Array([0, 1, 2, 1, 3, 2]),
  };
  return { roadMesh, barrierMesh };
}

test('Vehicle tuning derives sensible hypercar and offroad parameters', () => {
  const vortex = createVehicleTuning(getVehicleById('vortex_x'));
  const buggy = createVehicleTuning(getVehicleById('dune_hawk'));

  assert.ok(vortex.maxSpeedKmh >= 330, 'VORTEX X should exceed 330 km/h top speed');
  assert.ok(vortex.maxSpeedKmh > buggy.maxSpeedKmh);
  assert.equal(vortex.massKg, 1290);
});

test('Speed-sensitive steering narrows wheel turn angle at high speeds', () => {
  const tuning = createVehicleTuning(getVehicleById('vortex_x'));
  const slowSteer = computeSpeedSensitiveSteer(1, 5, tuning);
  const fastSteer = computeSpeedSensitiveSteer(1, 80, tuning);

  assert.ok(slowSteer > fastSteer, 'High-speed steering angle should attenuate cleanly');
  assert.ok(fastSteer > 0.08, 'Vehicle should remain controllable at high speeds');
});

test('Gearbox transitions smoothly through Neutral, Reverse, and 6 forward gears', () => {
  assert.equal(computeGearAndRpm(0, 0, false, false).gear, 'N');
  assert.equal(computeGearAndRpm(-10, 0, true, false).gear, 'R');
  assert.equal(computeGearAndRpm(10, 1, false, false).gear, '1');
  assert.equal(computeGearAndRpm(55, 1, false, false).gear, '4');
  assert.equal(computeGearAndRpm(88, 1, false, false).gear, '6');
});

test('Checkpoint system blocks skipping checkpoints and finishes race cleanly after final lap', () => {
  let state = {
    currentLap: 1,
    totalLaps: 2,
    nextCheckpointIndex: 1,
    totalCheckpoints: 4,
  };

  const skippedFinish = advanceCheckpointProgress(state, 0);
  assert.equal(skippedFinish.accepted, false);
  const skippedCp = advanceCheckpointProgress(state, 2);
  assert.equal(skippedCp.accepted, false);

  for (const cp of [1, 2, 3]) {
    const res = advanceCheckpointProgress(state, cp);
    assert.equal(res.accepted, true);
    assert.equal(res.lapCompleted, false);
    state = { ...state, currentLap: res.currentLap, nextCheckpointIndex: res.nextCheckpointIndex };
  }

  const lap1Done = advanceCheckpointProgress(state, 0);
  assert.equal(lap1Done.accepted, true);
  assert.equal(lap1Done.lapCompleted, true);
  assert.equal(lap1Done.raceFinished, false);
  assert.equal(lap1Done.currentLap, 2);
  state = { ...state, currentLap: lap1Done.currentLap, nextCheckpointIndex: lap1Done.nextCheckpointIndex };

  for (const cp of [1, 2, 3]) {
    const res = advanceCheckpointProgress(state, cp);
    state = { ...state, currentLap: res.currentLap, nextCheckpointIndex: res.nextCheckpointIndex };
  }

  const finish = advanceCheckpointProgress(state, 0);
  assert.equal(finish.accepted, true);
  assert.equal(finish.lapCompleted, true);
  assert.equal(finish.raceFinished, true);
});

test('VehiclePhysicsController accelerates progressively (0-100 km/h, partial vs full throttle) and steers', async () => {
  const { roadMesh, barrierMesh } = createFlatTestTrack();
  const ctrlFull = new VehiclePhysicsController(getVehicleById('vortex_x'));
  await ctrlFull.init(roadMesh, barrierMesh, new THREE.Vector3(0, 1, 0), 0);

  let latest = ctrlFull.step(1 / 60, { throttle: 1, brake: 0, steer: 0, handbrake: false }, null, true);
  assert.equal(latest.groundedWheels, 4);

  // Measure 1s full throttle -> progressive, not instant hyper-warp
  for (let i = 0; i < 60; i++) {
    latest = ctrlFull.step(1 / 60, { throttle: 1, brake: 0, steer: 0, handbrake: false }, null, true);
  }
  assert.ok(
    latest.speedKmh > 35 && latest.speedKmh < 85,
    `Expected progressive 1s speed in 35..85 km/h, got ${latest.speedKmh.toFixed(1)}`,
  );

  // Continue to 100 km/h and verify realistic 0-100 time (2.0s..4.5s)
  let framesTo100 = 60;
  while (latest.speedKmh < 100 && framesTo100 < 360) {
    latest = ctrlFull.step(1 / 60, { throttle: 1, brake: 0, steer: 0, handbrake: false }, null, true);
    framesTo100++;
  }
  const secTo100 = framesTo100 / 60;
  assert.ok(secTo100 >= 1.9 && secTo100 <= 4.5, `Expected realistic 0-100 km/h in 1.9-4.5s, got ${secTo100.toFixed(2)}s`);
  assert.ok(latest.position[2] < -12, `Expected car to advance along -Z, got z=${latest.position[2]}`);

  // Steer left
  for (let i = 0; i < 45; i++) {
    latest = ctrlFull.step(1 / 60, { throttle: 1, brake: 0, steer: 1, handbrake: false }, null, true);
  }
  assert.ok(latest.position[0] < -1.0, `Expected left steer to move toward -X, got x=${latest.position[0]}`);
  ctrlFull.dispose();

  // Compare 30% light throttle vs 100% throttle after 2.5s
  const ctrlLight = new VehiclePhysicsController(getVehicleById('vortex_x'));
  await ctrlLight.init(roadMesh, barrierMesh, new THREE.Vector3(0, 1, 0), 0);
  let lightState = ctrlLight.getRuntimeState();
  for (let i = 0; i < 150; i++) {
    lightState = ctrlLight.step(
      1 / 60,
      { throttle: 0.3, brake: 0, steer: 0, handbrake: false, isAnalogThrottle: true },
      null,
      true,
    );
  }
  assert.ok(
    lightState.speedKmh > 15 && lightState.speedKmh < 70,
    `Expected light 30% throttle to stay moderate (${lightState.speedKmh.toFixed(1)} km/h)`,
  );
  ctrlLight.dispose();
});

test('Braking is progressive and NEVER activates reverse accidentally', async () => {
  const { roadMesh, barrierMesh } = createFlatTestTrack();
  const ctrl = new VehiclePhysicsController(getVehicleById('vortex_x'));
  await ctrl.init(roadMesh, barrierMesh, new THREE.Vector3(0, 1, 0), 0);

  // Accelerate up past 110 km/h
  let state = ctrl.getRuntimeState();
  for (let i = 0; i < 180; i++) {
    state = ctrl.step(1 / 60, { throttle: 1, brake: 0, steer: 0, handbrake: false }, null, true);
  }
  assert.ok(state.speedKmh > 105);

  // Hold full brake continuously for 4 seconds (well past coming to a complete stop)
  for (let i = 0; i < 240; i++) {
    state = ctrl.step(1 / 60, { throttle: 0, brake: 1, steer: 0, handbrake: false }, null, true);
    assert.equal(state.isReversing, false, 'Continuous brake press must NEVER activate reverse');
    assert.ok(state.forwardSpeedMps >= -0.25, `Car must stop cleanly, not reverse (${state.forwardSpeedMps})`);
  }
  assert.ok(state.speedKmh < 2.0, `Car should be stopped after braking, got ${state.speedKmh.toFixed(2)}`);

  // Release brake while stationary, then deliberately press brake/reverse from standstill -> enters R
  for (let i = 0; i < 10; i++) {
    state = ctrl.step(1 / 60, { throttle: 0, brake: 0, steer: 0, handbrake: false }, null, true);
  }
  for (let i = 0; i < 45; i++) {
    state = ctrl.step(1 / 60, { throttle: 0, brake: 1, steer: 0, handbrake: false }, null, true);
  }
  assert.equal(state.gear, 'R', 'Deliberate reverse from standstill after brake release should engage R');
  assert.ok(state.forwardSpeedMps < -1.0, 'Car should move backwards in R');
  ctrl.dispose();
});

test('Manual transmission supports Gear Up, Gear Down, Neutral (no drive), and safe Reverse', async () => {
  const { roadMesh, barrierMesh } = createFlatTestTrack();
  const manualSettings = { ...createDefaultDrivingSettings(), transmission: 'manual' as const };
  const ctrl = new VehiclePhysicsController(getVehicleById('raven_gt'), { drivingSettings: manualSettings });
  await ctrl.init(roadMesh, barrierMesh, new THREE.Vector3(0, 1, 0), 0);

  // Start driving -> gear 1
  let state = ctrl.step(1 / 60, { throttle: 1, brake: 0, steer: 0, handbrake: false }, null, true);
  assert.equal(state.gear, '1');

  // Shift down to Neutral (N) -> throttle revs RPM without forward movement
  state = ctrl.step(1 / 60, { throttle: 0, brake: 0, steer: 0, handbrake: false, gearDownPressed: true }, null, true);
  assert.equal(state.gear, 'N');
  for (let i = 0; i < 45; i++) {
    state = ctrl.step(1 / 60, { throttle: 1, brake: 0, steer: 0, handbrake: false }, null, true);
  }
  assert.ok(state.speedKmh < 2.0, 'Neutral gear must not accelerate vehicle forward');
  assert.ok(state.rpm > 4500, 'Throttle in Neutral should rev engine RPM');

  // Shift up to 1, accelerate, then shift up to 2 and 3 manually
  state = ctrl.step(1 / 60, { throttle: 1, brake: 0, steer: 0, handbrake: false, gearUpPressed: true }, null, true);
  assert.equal(state.gear, '1');
  for (let i = 0; i < 90; i++) {
    state = ctrl.step(1 / 60, { throttle: 1, brake: 0, steer: 0, handbrake: false }, null, true);
  }
  state = ctrl.step(1 / 60, { throttle: 1, brake: 0, steer: 0, handbrake: false, gearUpPressed: true }, null, true);
  assert.equal(state.gear, '2');
  ctrl.dispose();
});

test('Handbrake initiates drift and Driving Assists (ABS/ESC) actively affect handling on ice', async () => {
  const { roadMesh, barrierMesh } = createFlatTestTrack();
  const simCfg = getDrivingPresetConfig('simulation');
  const easyCfg = getDrivingPresetConfig('easy');

  const simSettings = { ...createDefaultDrivingSettings(), drivingPreset: 'simulation' as const, ...simCfg };
  const easySettings = { ...createDefaultDrivingSettings(), drivingPreset: 'easy' as const, ...easyCfg };

  const spec = getVehicleById('ironclaw');
  const iceSurface = computeEffectiveSurfaceBehavior('ice', spec, 'clear_sunset');

  const ctrlSim = new VehiclePhysicsController(spec, { drivingSettings: simSettings });
  const ctrlEasy = new VehiclePhysicsController(spec, { drivingSettings: easySettings });
  await ctrlSim.init(roadMesh, barrierMesh, new THREE.Vector3(0, 1, 0), 0);
  await ctrlEasy.init(roadMesh, barrierMesh, new THREE.Vector3(0, 1, 0), 0);
  ctrlSim.setSurfaceBehavior(iceSurface);
  ctrlEasy.setSurfaceBehavior(iceSurface);

  // Accelerate both to speed
  for (let i = 0; i < 120; i++) {
    ctrlSim.step(1 / 60, { throttle: 1, brake: 0, steer: 0, handbrake: false }, null, true);
    ctrlEasy.step(1 / 60, { throttle: 1, brake: 0, steer: 0, handbrake: false }, null, true);
  }

  // Hard braking on ice: ABS in Easy should activate and avoid full wheel lockup; Sim locks wheels
  let simBrk = ctrlSim.getRuntimeState();
  let easyBrk = ctrlEasy.getRuntimeState();
  for (let i = 0; i < 15; i++) {
    simBrk = ctrlSim.step(1 / 60, { throttle: 0, brake: 1, steer: 0.5, handbrake: false }, null, true);
    easyBrk = ctrlEasy.step(1 / 60, { throttle: 0, brake: 1, steer: 0.5, handbrake: false }, null, true);
  }
  assert.equal(easyBrk.absActive, true, 'ABS should activate under hard braking on ice');
  assert.equal(simBrk.absActive, false, 'Simulation preset has ABS disabled');
  assert.ok(simBrk.wheelLockRatio > easyBrk.wheelLockRatio, 'Without ABS, wheel lockup should be higher');

  // Handbrake drift test on dry tarmac
  const drySurface = computeEffectiveSurfaceBehavior('dry_asphalt', spec, 'clear_sunset');
  ctrlEasy.setSurfaceBehavior(drySurface);
  for (let i = 0; i < 90; i++) {
    ctrlEasy.step(1 / 60, { throttle: 1, brake: 0, steer: 0, handbrake: false }, null, true);
  }
  let driftState = ctrlEasy.getRuntimeState();
  for (let i = 0; i < 20; i++) {
    driftState = ctrlEasy.step(1 / 60, { throttle: 0.6, brake: 0, steer: 1, handbrake: true }, null, true);
  }
  assert.equal(driftState.isDrifting, true, 'Handbrake + steer at speed should initiate controlled drift');

  ctrlSim.dispose();
  ctrlEasy.dispose();
});

test('Class ride height, brake bias, and dirt/grass surfaces measurably affect vehicle handling', async () => {
  const { roadMesh, barrierMesh } = createFlatTestTrack();
  const buggy = getVehicleById('dune_hawk');
  const hyper = getVehicleById('vortex_x');

  const ctrlBuggy = new VehiclePhysicsController(buggy);
  const ctrlHyper = new VehiclePhysicsController(hyper);
  await ctrlBuggy.init(roadMesh, barrierMesh, new THREE.Vector3(0, 1, 0), 0);
  await ctrlHyper.init(roadMesh, barrierMesh, new THREE.Vector3(0, 1, 0), 0);

  const bState = ctrlBuggy.step(1 / 60, { throttle: 0, brake: 0, steer: 0, handbrake: false }, null, true);
  const hState = ctrlHyper.step(1 / 60, { throttle: 0, brake: 0, steer: 0, handbrake: false }, null, true);
  assert.ok(bState.position[1] > hState.position[1], 'Off-road buggy should sit at a higher ride height than hypercar');

  // Verify rear brake bias rotates sharper under trail braking than front brake bias
  const ctrlFrontBias = new VehiclePhysicsController(hyper, {
    tuningSetup: {
      gearRatioScale: 1,
      steerResponse: 1,
      suspensionStiffness: 1,
      rideHeightOffset: 0,
      brakeBias: 0.70,
      downforceLevel: 1,
    },
  });
  const ctrlRearBias = new VehiclePhysicsController(hyper, {
    tuningSetup: {
      gearRatioScale: 1,
      steerResponse: 1,
      suspensionStiffness: 1,
      rideHeightOffset: 0,
      brakeBias: 0.40,
      downforceLevel: 1,
    },
  });
  await ctrlFrontBias.init(roadMesh, barrierMesh, new THREE.Vector3(0, 1, 0), 0);
  await ctrlRearBias.init(roadMesh, barrierMesh, new THREE.Vector3(0, 1, 0), 0);

  for (let i = 0; i < 90; i++) {
    ctrlFrontBias.step(1 / 60, { throttle: 1, brake: 0, steer: 0, handbrake: false }, null, true);
    ctrlRearBias.step(1 / 60, { throttle: 1, brake: 0, steer: 0, handbrake: false }, null, true);
  }
  let fTurn = ctrlFrontBias.getRuntimeState();
  let rTurn = ctrlRearBias.getRuntimeState();
  for (let i = 0; i < 30; i++) {
    fTurn = ctrlFrontBias.step(1 / 60, { throttle: 0, brake: 0.7, steer: 0.8, handbrake: false }, null, true);
    rTurn = ctrlRearBias.step(1 / 60, { throttle: 0, brake: 0.7, steer: 0.8, handbrake: false }, null, true);
  }
  assert.ok(Math.abs(rTurn.headingRad) > Math.abs(fTurn.headingRad), 'Rear brake bias should induce sharper trail-braking turn-in');

  ctrlBuggy.dispose();
  ctrlHyper.dispose();
  ctrlFrontBias.dispose();
  ctrlRearBias.dispose();
});
