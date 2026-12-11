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
  assert.ok(fastSteer > 0.1, 'Vehicle should remain controllable at high speeds');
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

  // Attempt to skip straight to Finish (0) or Checkpoint 2 -> rejected!
  const skippedFinish = advanceCheckpointProgress(state, 0);
  assert.equal(skippedFinish.accepted, false);
  const skippedCp = advanceCheckpointProgress(state, 2);
  assert.equal(skippedCp.accepted, false);

  // Drive sequentially through CP 1 -> 2 -> 3 -> 0 (completes Lap 1)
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

  // Complete Lap 2 checkpoints 1 -> 2 -> 3 -> 0
  for (const cp of [1, 2, 3]) {
    const res = advanceCheckpointProgress(state, cp);
    state = { ...state, currentLap: res.currentLap, nextCheckpointIndex: res.nextCheckpointIndex };
  }

  const finish = advanceCheckpointProgress(state, 0);
  assert.equal(finish.accepted, true);
  assert.equal(finish.lapCompleted, true);
  assert.equal(finish.raceFinished, true);
});

test('VehiclePhysicsController grounds on road trimesh, accelerates forward, and steers', async () => {
  const ctrl = new VehiclePhysicsController(getVehicleById('vortex_x'));
  const roadMesh = {
    vertices: new Float32Array([-12, 1, 20, 12, 1, 20, -12, 1, -220, 12, 1, -220]),
    indices: new Uint32Array([0, 1, 2, 1, 3, 2]),
  };
  const barrierMesh = {
    vertices: new Float32Array([-12, 0.8, 20, -12, 2.2, 20, -12, 0.8, -220, -12, 2.2, -220]),
    indices: new Uint32Array([0, 1, 2, 1, 3, 2]),
  };

  await ctrl.init(roadMesh, barrierMesh, new THREE.Vector3(0, 1, 0), 0);

  let latest = ctrl.step(1 / 60, { throttle: 1, brake: 0, steer: 0, handbrake: false }, null, true);
  assert.equal(latest.groundedWheels, 4);

  for (let i = 0; i < 60; i++) {
    latest = ctrl.step(1 / 60, { throttle: 1, brake: 0, steer: 0, handbrake: false }, null, true);
  }
  assert.ok(latest.speedKmh > 60, `Expected >60 km/h after 1s throttle, got ${latest.speedKmh}`);
  assert.ok(latest.position[2] < -8, `Expected car to advance along -Z, got z=${latest.position[2]}`);

  for (let i = 0; i < 45; i++) {
    latest = ctrl.step(1 / 60, { throttle: 1, brake: 0, steer: 1, handbrake: false }, null, true);
  }
  assert.ok(latest.position[0] < -1.0, `Expected left steer to move toward -X, got x=${latest.position[0]}`);
  ctrl.dispose();
});

