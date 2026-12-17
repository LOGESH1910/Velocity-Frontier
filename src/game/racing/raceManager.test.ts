import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { VehicleRuntimeState } from '../core/types';
import { RaceManager } from './RaceManager';

function makeVehicleState(speedKmh = 210): VehicleRuntimeState {
  return {
    speedKmh,
    speedMps: speedKmh / 3.6,
    forwardSpeedMps: speedKmh / 3.6,
    rpm: 6200,
    gear: '4',
    gearIndex: 4,
    transmissionMode: 'automatic',
    isReversing: false,
    isDrifting: false,
    driftSlipRatio: 0,
    rearSlipRatio: 0,
    throttle: 1,
    brake: 0,
    throttleEffective: 1,
    brakeEffective: 0,
    handbrakeActive: false,
    steerAngle: 0,
    groundedWheels: 4,
    suspensionCompression: [0.3, 0.3, 0.3, 0.3],
    wheelSpinAngle: 0,
    collisionImpulse: 0,
    position: [0, 1, 0],
    headingRad: 0,
    absActive: false,
    tcsActive: false,
    escActive: false,
    steeringAssistActive: false,
    wheelLockRatio: 0,
    shiftIndicator: 'none',
    engineWarning: false,
    weightTransferPitch: 0,
    weightTransferRoll: 0,
    redlineRpm: 8100,
    maxRpm: 8800,
  };
}

test('RaceManager handles countdown, sequential checkpoints, lap timing, and finish rewards', () => {
  const rm = new RaceManager();
  rm.startRace('Ocean Edge Sprint', 'VORTEX X', 1, 3);

  const cps = [
    { index: 0, position: new THREE.Vector3(0, 1, 0), radius: 8 },
    { index: 1, position: new THREE.Vector3(0, 1, -100), radius: 8 },
    { index: 2, position: new THREE.Vector3(100, 1, -100), radius: 8 },
  ];

  // Countdown should block driving until 3 seconds elapse
  assert.equal(rm.canDrive(), false);
  for (let i = 0; i < 4; i++) {
    rm.tick(1.0, { x: 0, y: 1, z: 10 }, makeVehicleState(0), cps);
  }
  assert.equal(rm.canDrive(), true);

  // Attempting to skip CP 1 by crossing finish line directly must be ignored
  rm.tick(0.5, { x: 0, y: 1, z: 0 }, makeVehicleState(220), cps);
  assert.equal(rm.getNextCheckpointIndex(), 1);
  assert.equal(rm.getPhase(), 'racing');

  // Cross CP 1 -> CP 2 -> Finish (CP 0)
  const e1 = rm.tick(2.0, { x: 0, y: 1, z: -100 }, makeVehicleState(245), cps);
  assert.equal(e1.checkpointCrossed, 1);
  const e2 = rm.tick(2.0, { x: 100, y: 1, z: -100 }, makeVehicleState(280), cps);
  assert.equal(e2.checkpointCrossed, 2);
  const e3 = rm.tick(2.0, { x: 0, y: 1, z: 0 }, makeVehicleState(310), cps);
  assert.equal(e3.lapCompleted, 1);
  assert.ok(e3.raceFinished, 'Race should finish on completing final lap');
  assert.equal(rm.getPhase(), 'finished');
  assert.ok((e3.raceFinished?.creditsEarned ?? 0) > 4000);
  assert.equal(e3.raceFinished?.topSpeedKmh, 310);
});
