import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { AIRacingLine } from '../ai/AIRacingLine';
import { DrivingSkillSystem } from './DrivingSkillSystem';
import { ActivitySessionRunner, DRIVING_ACTIVITIES } from './DrivingActivities';
import { FreeRoamWorldSystem } from './FreeRoamWorldSystem';
import { PowerUpSystem } from './PowerUpSystem';
import { PursuitSystem } from './PursuitSystem';
import { TrafficManager } from '../ai/TrafficManager';
import { RACE_CAMERA_PRESETS } from '../camera/RaceCamera';
import { EngineAudio } from '../audio/EngineAudio';
import { buildVortexXShowcaseModel } from '../vehicles/VortexXBuilder';
import { GAME_MODES } from '../tracks/worldCatalog';
import { VEHICLE_CATALOG, getVehicleById } from '../vehicles/vehicleCatalog';
import { createVehicleTuning } from '../physics/vehicleDynamics';
import { applyCollisionToDamage, createDefaultDamageState, createDefaultUpgrades } from '../vehicles/VehicleUpgrades';
import { ProgressionManager } from '../../progression/ProgressionManager';
import { PlayerProfile, VehicleRuntimeState } from '../core/types';
import { SettingsManager } from '../../systems/settings/SettingsManager';
import { createDefaultProfile, sanitizeProfile } from '../../systems/saving/SaveManager';

function makeRuntime(overrides: Partial<VehicleRuntimeState> = {}): VehicleRuntimeState {
  return {
    speedKmh: 0,
    speedMps: 0,
    forwardSpeedMps: 0,
    rpm: 1100,
    gear: '1',
    gearIndex: 1,
    transmissionMode: 'automatic',
    isReversing: false,
    isDrifting: false,
    driftSlipRatio: 0,
    rearSlipRatio: 0,
    throttle: 0,
    brake: 0,
    throttleEffective: 0,
    brakeEffective: 0,
    handbrakeActive: false,
    steerAngle: 0,
    groundedWheels: 4,
    suspensionCompression: [0.3, 0.3, 0.3, 0.3],
    wheelSpinAngle: 0,
    collisionImpulse: 0,
    position: [0, 0, 100],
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
    ...overrides,
  };
}

function makeTestLine(): AIRacingLine {
  const pts = [
    new THREE.Vector3(0, 0, 120),
    new THREE.Vector3(120, 0, 0),
    new THREE.Vector3(0, 0, -120),
    new THREE.Vector3(-120, 0, 0),
  ];
  const curve = new THREE.CatmullRomCurve3(pts, true);
  return new AIRacingLine(curve, 9, 200);
}

test('DrivingSkillSystem does NOT award points when stationary and awards real physics drift, near-miss, and overtake points', () => {
  const line = makeTestLine();
  const skill = new DrivingSkillSystem();
  skill.reset(8);

  const node = line.getNode(0);
  const proj = line.projectPosition(node.position);

  // Pressing throttle/handbrake while stationary (0 km/h) -> zero points!
  for (let i = 0; i < 60; i++) {
    const snap = skill.tick({
      dt: 1 / 60,
      canDrive: true,
      vehicle: makeRuntime({
        speedKmh: 0,
        speedMps: 0,
        forwardSpeedMps: 0,
        isDrifting: true,
        driftSlipRatio: 1,
        throttle: 1,
        handbrakeActive: true,
      }),
      racingLine: line,
      projection: proj,
      position: 8,
      nearbyAiPositions: [],
      raceTimeMs: 3000 + i * 16,
      targetSpeedMaxKmh: 340,
    });
    assert.equal(snap.totalScore, 0);
    assert.equal(snap.currentDriftScore, 0);
  }

  // Real drifting at 110 km/h -> accumulates drift score and banks with combo on exit
  for (let i = 0; i < 60; i++) {
    skill.tick({
      dt: 1 / 60,
      canDrive: true,
      vehicle: makeRuntime({
        speedKmh: 110,
        speedMps: 110 / 3.6,
        forwardSpeedMps: 27,
        isDrifting: true,
        driftSlipRatio: 0.72,
        position: [node.position.x, 0, node.position.z],
      }),
      racingLine: line,
      projection: proj,
      position: 8,
      nearbyAiPositions: [],
      raceTimeMs: 4500 + i * 16,
      targetSpeedMaxKmh: 340,
    });
  }
  assert.ok(skill.getSnapshot().currentDriftScore > 100);

  // Exit drift + clean overtake + near miss
  const finalSnap = skill.tick({
    dt: 1 / 60,
    canDrive: true,
    vehicle: makeRuntime({
      speedKmh: 165,
      speedMps: 165 / 3.6,
      forwardSpeedMps: 45,
      isDrifting: false,
      position: [node.position.x, 0, node.position.z],
    }),
    racingLine: line,
    projection: proj,
    position: 7,
    nearbyAiPositions: [{ x: node.position.x + 2.4, z: node.position.z, speedMps: 35 }],
    raceTimeMs: 6000,
    targetSpeedMaxKmh: 340,
  });

  assert.equal(finalSnap.cleanOvertakeCount, 1);
  assert.equal(finalSnap.nearMissCount, 1);
  assert.ok(finalSnap.totalScore > 600);
});

test('All 15 Driving Activities are registered and Speed Trial + Slalom runners evaluate objectives accurately', () => {
  assert.equal(DRIVING_ACTIVITIES.length, 15);
  const ids = new Set(DRIVING_ACTIVITIES.map((a) => a.id));
  for (const expected of [
    'speed_trial',
    'drift_challenge',
    'precision_cornering',
    'braking_challenge',
    'slalom_challenge',
    'time_attack',
    'clean_overtake',
    'perfect_lap',
    'stunt_jump',
    'precision_parking',
    'checkpoint_rush',
    'highway_speed',
    'offroad_challenge',
    'endurance_drive',
    'pursuit_escape',
  ]) {
    assert.ok(ids.has(expected as any), `Missing activity ${expected}`);
  }

  const line = makeTestLine();
  const speedRunner = new ActivitySessionRunner('speed_trial', line);
  const skill = new DrivingSkillSystem();
  const node = line.getNode(0);
  const proj = line.projectPosition(node.position);

  // Hold 260 km/h for 3.1s -> passes Speed Trial with Silver medal
  for (let i = 0; i < 190; i++) {
    speedRunner.tick(
      1 / 60,
      true,
      makeRuntime({ speedKmh: 260, speedMps: 260 / 3.6, forwardSpeedMps: 72 }),
      proj,
      line,
      skill.getSnapshot(),
    );
  }
  assert.equal(speedRunner.isFinished(), true);
  const res = speedRunner.buildResult('VORTEX X', skill.getSnapshot());
  assert.equal(res.summary.passed, true);
  assert.equal(res.summary.medal, 'silver');
  assert.equal(res.updatedRecord.completed, true);

  // Slalom runner places 10 gates and passes when driven sequentially through each gate
  const slalomRunner = new ActivitySessionRunner('slalom_challenge', line);
  const gates = slalomRunner.getGates();
  assert.equal(gates.length, 10);
  for (const gate of gates) {
    slalomRunner.tick(
      0.1,
      true,
      makeRuntime({
        speedKmh: 120,
        position: [gate.position.x, gate.position.y, gate.position.z],
      }),
      proj,
      line,
      skill.getSnapshot(),
    );
  }
  assert.equal(slalomRunner.isFinished(), true);
  const slalomRes = slalomRunner.buildResult('VORTEX X', skill.getSnapshot());
  assert.equal(slalomRes.summary.medal, 'gold');
});

test('SettingsManager applies Easy/Sport/Simulation presets and SaveManager persists activityRecords', () => {
  const mgr = new SettingsManager();
  assert.equal(mgr.getSettings().driving.drivingPreset, 'sport');
  assert.equal(mgr.getSettings().driving.transmission, 'automatic');

  const sim = mgr.applyDrivingPreset('simulation');
  assert.equal(sim.driving.assists.abs, false);
  assert.equal(sim.driving.assists.tractionControl, false);
  assert.equal(sim.driving.assists.stabilityControl, false);

  const easy = mgr.applyDrivingPreset('easy');
  assert.equal(easy.driving.assists.abs, true);
  assert.equal(easy.driving.assists.steeringAssist, true);
  assert.equal(easy.driving.assists.racingLineAssist, true);

  const manual = mgr.updateDriving({ transmission: 'manual', speedUnit: 'mph' });
  assert.equal(manual.driving.transmission, 'manual');
  assert.equal(manual.driving.speedUnit, 'mph');

  const baseProfile = createDefaultProfile();
  const saved = sanitizeProfile({
    ...baseProfile,
    activityRecords: {
      speed_trial: {
        activityId: 'speed_trial',
        bestScore: 5400,
        bestTimeMs: 18500,
        bestMetric: 288,
        medal: 'gold',
        attempts: 2,
        completed: true,
      },
    },
  });
  assert.equal(saved.activityRecords?.speed_trial?.medal, 'gold');
  assert.equal(saved.activityRecords?.speed_trial?.bestMetric, 288);
});

test('16-car catalog, Upgrades, Tuning, Damage/Repair, Free Roam, Power-Ups, Pursuit, and Cameras work end-to-end', () => {
  assert.equal(VEHICLE_CATALOG.length, 16);
  assert.ok(GAME_MODES.some((m) => m.id === 'arcade_powerup'));
  assert.ok(GAME_MODES.some((m) => m.id === 'street_race'));
  assert.ok(GAME_MODES.some((m) => m.id === 'pursuit'));
  assert.equal(RACE_CAMERA_PRESETS.length, 7);

  // Verify upgrades & damage meaningfully change real vehicle physics tuning
  const spec = getVehicleById('veloce_rs');
  const stockTuning = createVehicleTuning(spec);
  const upgradedTuning = createVehicleTuning(spec, { ...createDefaultUpgrades(), engine: 3, tires: 3, brakes: 3 });
  assert.ok(upgradedTuning.maxSpeedKmh > stockTuning.maxSpeedKmh);
  assert.ok(upgradedTuning.lateralGrip > stockTuning.lateralGrip);
  assert.ok(upgradedTuning.brakeForce > stockTuning.brakeForce);

  const damaged = applyCollisionToDamage(createDefaultDamageState(), 0.5, false);
  assert.ok(damaged.body < 100 && damaged.engine < 100);
  const damagedTuning = createVehicleTuning(spec, null, null, damaged);
  assert.ok(damagedTuning.maxSpeedKmh < stockTuning.maxSpeedKmh);

  // Progression upgrade + repair transactions
  const prog = new ProgressionManager();
  let prof: PlayerProfile = { ...createDefaultProfile(), credits: 50000, vehicleDamage: { veloce_rs: damaged } };
  const upRes = prog.purchaseUpgrade(prof, 'veloce_rs', 'engine');
  assert.equal(upRes.success, true);
  assert.equal(upRes.updated.vehicleUpgrades?.veloce_rs?.engine, 1);
  prof = upRes.updated;
  const repRes = prog.repairVehicle(prof, 'veloce_rs');
  assert.equal(repRes.success, true);
  assert.equal(repRes.updated.vehicleDamage?.veloce_rs?.body, 100);

  // Free Roam discovery, Traffic, Power-Up, and Pursuit systems
  const line = makeTestLine();
  const traffic = new TrafficManager(line, 5, 'neon_metropolis');
  traffic.update(0.5, line, { x: 0, z: 0 });
  assert.equal(traffic.getTrafficPositions().length, 5);
  traffic.dispose();

  const freeRoam = new FreeRoamWorldSystem('azure_coast', line);
  assert.ok(freeRoam.points.length >= 8);
  const firstLandmark = freeRoam.points[0];
  const disc = freeRoam.update(0.1, { x: firstLandmark.position.x, z: firstLandmark.position.z }, 140);
  assert.ok(disc && disc.credits > 0);
  const driftZone = freeRoam.points.find((p) => p.kind === 'drift_zone');
  assert.ok(driftZone);
  const driftDisc = freeRoam.update(0.1, { x: driftZone.position.x, z: driftZone.position.z }, 110, true);
  assert.ok(driftDisc && driftDisc.credits >= 1800);
  const nearestGps = freeRoam.getNearestGpsTarget({ x: 0, z: 0 });
  assert.ok(nearestGps && nearestGps.distanceM >= 0);
  freeRoam.dispose();

  const pwr = new PowerUpSystem(line, 4);
  pwr.update(0.1, { x: 0, z: 0 });
  pwr.dispose();

  const pursuit = new PursuitSystem();
  pursuit.buildRoadblocks(line);
  assert.equal(pursuit.root.children.length > 0, true);
  let pSnap = pursuit.update(0.1, true, { x: 0, z: 0 }, 120, [{ x: 10, z: 0 }]);
  assert.equal(pSnap.status, 'chasing');
  for (let i = 0; i < 60; i++) {
    pSnap = pursuit.update(0.1, true, { x: 0, z: 0 }, 180, [{ x: 100, z: 0 }]);
  }
  assert.equal(pSnap.status, 'escaped');
  pursuit.dispose();

  // Distinct 3D vehicle silhouettes, body kits, visual damage & repair, and sound profiles
  const carbonTex = new THREE.Texture();
  const treadTex = new THREE.Texture();
  const baseCust = createDefaultProfile().customizations.vortex_x;

  const hyperRig = buildVortexXShowcaseModel(getVehicleById('vortex_x'), baseCust, carbonTex, treadTex);
  const hatchRig = buildVortexXShowcaseModel(getVehicleById('veloce_rs'), baseCust, carbonTex, treadTex);
  const buggyRig = buildVortexXShowcaseModel(getVehicleById('dune_hawk'), baseCust, carbonTex, treadTex);
  const muscleRig = buildVortexXShowcaseModel(getVehicleById('ironclaw'), baseCust, carbonTex, treadTex);

  const hyperBox = new THREE.Box3().setFromObject(hyperRig.root).getSize(new THREE.Vector3());
  const hatchBox = new THREE.Box3().setFromObject(hatchRig.root).getSize(new THREE.Vector3());
  const buggyBox = new THREE.Box3().setFromObject(buggyRig.root).getSize(new THREE.Vector3());
  assert.notEqual(Math.round(hyperBox.z * 100), Math.round(hatchBox.z * 100), 'Hypercar and Compact Hatch should have distinct lengths');
  assert.ok(buggyBox.y > hyperBox.y, 'Off-road buggy silhouette should be taller than hypercar');

  // Verify visual damage & repair reset on 3D rig
  hyperRig.setDamageState?.(45);
  assert.ok(hyperRig.headlightMat.emissiveIntensity < 2.0);
  hyperRig.setDamageState?.(100);
  assert.ok(hyperRig.headlightMat.emissiveIntensity >= 2.0);

  hyperRig.applyCustomization({ ...baseCust, bodyKit: 'widebody', spoilerStyle: 'gt_wing', underglowEnabled: true }, getVehicleById('vortex_x'));
  assert.equal(hyperRig.underglowMesh.visible, true);

  hyperRig.dispose();
  hatchRig.dispose();
  buggyRig.dispose();
  muscleRig.dispose();
  carbonTex.dispose();
  treadTex.dispose();

  // All 6 sound profiles instantiate and dispose safely
  const profiles: NonNullable<ReturnType<typeof getVehicleById>['soundProfile']>[] = [
    'v12_hyper',
    'v8_muscle',
    'flat6_track',
    'turbo_rally',
    'ev_tri',
    'i4_compact',
  ];
  for (const sp of profiles) {
    const audio = new EngineAudio({ masterVolume: 0.8, sfxVolume: 0.8, engineVolume: 0.9, ambienceVolume: 0.7, muted: false }, sp);
    audio.dispose();
  }
});
