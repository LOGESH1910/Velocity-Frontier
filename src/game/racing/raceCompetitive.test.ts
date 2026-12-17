import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { buildStaggeredStartingGrid } from './RaceGrid';
import { RacePositionManager } from './RacePositionManager';
import { RaceResultsManager } from './RaceResultsManager';
import { CareerEventManager } from './CareerEventManager';
import { createDefaultProfile, sanitizeProfile } from '../../systems/saving/SaveManager';
import { RacePhysicsWorld } from '../physics/RacePhysicsWorld';
import { VehiclePhysicsController } from '../physics/VehiclePhysicsController';
import { getVehicleById } from '../vehicles/vehicleCatalog';

function buildStraightRoadAndWalls(): {
  road: { vertices: Float32Array; indices: Uint32Array };
  walls: { vertices: Float32Array; indices: Uint32Array };
} {
  // Wide flat road quad (x in [-20,20], z in [-80,80], y = 0) split into 2 triangles
  const roadVerts = new Float32Array([
    -20, 0, -80,
    20, 0, -80,
    20, 0, 80,
    -20, 0, 80,
  ]);
  const roadIndices = new Uint32Array([0, 2, 1, 0, 3, 2]);
  // Tiny distant barrier triangle so barrier trimesh is valid
  const wallVerts = new Float32Array([
    -20, 0, -80,
    -20, 2, -80,
    -20, 0, 80,
  ]);
  const wallIndices = new Uint32Array([0, 1, 2]);
  return {
    road: { vertices: roadVerts, indices: roadIndices },
    walls: { vertices: wallVerts, indices: wallIndices },
  };
}

test('buildStaggeredStartingGrid produces 8 distinct slots behind t=0 with player in P8', () => {
  const pts = [
    new THREE.Vector3(0, 0, 100),
    new THREE.Vector3(100, 0, 0),
    new THREE.Vector3(0, 0, -100),
    new THREE.Vector3(-100, 0, 0),
  ];
  const curve = new THREE.CatmullRomCurve3(pts, true);
  const slots = buildStaggeredStartingGrid(curve, 8);

  assert.equal(slots.length, 8);
  for (let i = 0; i < slots.length; i++) {
    assert.ok(slots[i].t > 0.75 && slots[i].t < 1.0, `Slot ${i} must sit just behind start t=0`);
    for (let j = i + 1; j < slots.length; j++) {
      const dist = slots[i].position.distanceTo(slots[j].position);
      assert.ok(dist > 4.2, `Slots ${i} and ${j} must maintain safe physical clearance (${dist.toFixed(2)}m)`);
    }
  }
  assert.ok(slots[0].t > slots[7].t, 'P1 pole slot must be further forward than P8 player slot');
});

test('RacePositionManager prevents start-line reverse glitch, sorts multi-lap leaders, and tracks gaps', () => {
  // Verify reversing behind start/finish (t=0.98 while nextCheckpointIndex=1) stays 0 progress
  const reversed = RacePositionManager.computeValidatedLapProgress(1, 8, 0.985);
  assert.equal(reversed, 0);

  const forward = RacePositionManager.computeValidatedLapProgress(2, 8, 0.21);
  assert.ok(forward > 0.18 && forward < 0.25);

  const mgr = new RacePositionManager();
  const meta = Array.from({ length: 8 }, (_, idx) => ({
    racerId: idx === 7 ? 'player' : `ai_${idx}`,
    name: idx === 7 ? 'Player' : `Rival ${idx + 1}`,
    number: `0${idx + 1}`,
    isPlayer: idx === 7,
    vehicleId: 'vortex_x' as const,
    vehicleName: 'VORTEX X',
    paintColor: '#00E5FF',
  }));
  mgr.reset(meta, 2, 4, 1000);

  const checkpoints = [
    { index: 0, position: { x: 0, y: 0, z: 0 }, radius: 14 },
    { index: 1, position: { x: 100, y: 0, z: 0 }, radius: 14 },
    { index: 2, position: { x: 100, y: 0, z: 100 }, radius: 14 },
    { index: 3, position: { x: 0, y: 0, z: 100 }, radius: 14 },
  ];

  // Player hits gate 1 while AI stays behind gate 1
  const inputs = meta.map((m) => ({
    ...m,
    position3D: m.isPlayer ? { x: 100, y: 0, z: 0 } : { x: 40, y: 0, z: 0 },
    splineT: m.isPlayer ? 0.26 : 0.11,
    minimapXY: [0.5, 0.5] as [number, number],
    speedKmh: m.isPlayer ? 180 : 140,
  }));

  const snap = mgr.updateAll(0.5, 4500, inputs, checkpoints, true);
  assert.equal(snap.playerPosition, 1, 'Player ahead through gate 1 should rank P1');
  assert.equal(snap.totalRacers, 8);
  assert.equal(snap.gapAheadMs, null);
  assert.ok((snap.gapBehindMs ?? 0) > 0, 'Leader should have positive gap to P2 behind');
});

test('RaceResultsManager applies difficulty multipliers and completes unfinished AI standings cleanly', () => {
  const resultsMgr = new RaceResultsManager();
  const baseStandings = [
    {
      racerId: 'player',
      name: 'Apex Driver',
      number: '01',
      isPlayer: true,
      vehicleId: 'vortex_x' as const,
      vehicleName: 'VORTEX X',
      paintColor: '#131A26',
      position: 1,
      currentLap: 2,
      totalLaps: 2,
      nextCheckpointIndex: 0,
      lapProgress: 1,
      totalProgress: 2,
      speedKmh: 250,
      topSpeedKmh: 310,
      gapMs: 0,
      finished: true,
      finishTimeMs: 74200,
      bestLapTimeMs: 36800,
    },
    {
      racerId: 'ai_0',
      name: 'Sora Takahashi',
      number: '07',
      isPlayer: false,
      vehicleId: 'vortex_x' as const,
      vehicleName: 'VORTEX X',
      paintColor: '#C82235',
      position: 2,
      currentLap: 2,
      totalLaps: 2,
      nextCheckpointIndex: 0,
      lapProgress: 0.92,
      totalProgress: 1.92,
      speedKmh: 215,
      topSpeedKmh: 280,
      gapMs: 2200,
      finished: false,
      finishTimeMs: null,
      bestLapTimeMs: 38100,
    },
  ];

  const easyRes = resultsMgr.buildSummary({
    trackId: 'ocean_edge_sprint',
    trackName: 'Ocean Edge Sprint',
    vehicleName: 'VORTEX X',
    totalLaps: 2,
    totalLengthM: 1800,
    raceTimeMs: 74200,
    bestLapTimeMs: 36800,
    topSpeedKmh: 310,
    difficulty: 'easy',
    standings: baseStandings,
  });

  const hardRes = resultsMgr.buildSummary({
    trackId: 'ocean_edge_sprint',
    trackName: 'Ocean Edge Sprint',
    vehicleName: 'VORTEX X',
    totalLaps: 2,
    totalLengthM: 1800,
    raceTimeMs: 74200,
    bestLapTimeMs: 36800,
    topSpeedKmh: 310,
    difficulty: 'hard',
    standings: baseStandings,
  });

  assert.equal(easyRes.standings[1].finished, true);
  assert.ok((easyRes.standings[1].finishTimeMs ?? 0) > 74200);
  assert.equal(easyRes.difficultyMultiplier, 1.0);
  assert.equal(hardRes.difficultyMultiplier, 1.55);
  assert.ok(hardRes.creditsEarned > easyRes.creditsEarned);
});

test('CareerEventManager unlocks sequential events, grants vehicle unlocks, and SaveManager migrates legacy profiles safely', () => {
  const careerMgr = new CareerEventManager();
  // Simulate legacy Phase 2 profile missing Phase 3 fields
  const legacyRaw = {
    driverName: 'Legacy Ace',
    credits: 12000,
    xp: 500,
    level: 2,
    selectedVehicle: 'vortex_x',
    unlockedVehicles: ['vortex_x'],
  };
  const migrated = sanitizeProfile(legacyRaw as unknown as ReturnType<typeof createDefaultProfile>);
  assert.equal(migrated.driverName, 'Legacy Ace');
  assert.equal(migrated.selectedDifficulty, 'medium');
  assert.deepEqual(migrated.completedCareerEvents, []);
  assert.deepEqual(migrated.bestTrackPositions, {});
  assert.equal(migrated.totalWins, 0);

  assert.equal(careerMgr.isEventUnlocked('evt_azure_1_opener', migrated), true);
  assert.equal(careerMgr.isEventUnlocked('evt_azure_2_bridge', migrated), false);

  // Passing P2 clears event 1 & unlocks event 2
  const clear1 = careerMgr.evaluateCompletion(migrated, 'evt_azure_1_opener', 2);
  assert.ok(clear1 && clear1.goalMet && clear1.firstTimeClear);
  const after1 = clear1.updatedProfile;
  assert.equal(careerMgr.isEventUnlocked('evt_azure_2_bridge', after1), true);
  assert.equal(careerMgr.isEventCompleted('evt_azure_1_opener', after1), true);

  // Replaying cleared event does NOT re-award bonusCredits
  const replay1 = careerMgr.evaluateCompletion(after1, 'evt_azure_1_opener', 1);
  assert.ok(replay1 && replay1.goalMet && !replay1.firstTimeClear);
  assert.equal(replay1.bonusCredits, 0);

  // Clearing event 2 grants dune_hawk unlock
  const clear2 = careerMgr.evaluateCompletion(after1, 'evt_azure_2_bridge', 1);
  assert.ok(clear2 && clear2.updatedProfile.unlockedVehicles.includes('dune_hawk'));
});

test('RacePhysicsWorld steps two adjacent Rapier vehicles without wheel-raycast snagging or NaN transforms', async () => {
  const { road, walls } = buildStraightRoadAndWalls();
  const shared = new RacePhysicsWorld();
  await shared.init(road, walls);
  assert.ok(shared.world !== null);

  const spec = getVehicleById('vortex_x');
  const carA = new VehiclePhysicsController(spec);
  const carB = new VehiclePhysicsController(spec);

  carA.initInSharedWorld(shared, new THREE.Vector3(-2.2, 0, 10), 0);
  carB.initInSharedWorld(shared, new THREE.Vector3(2.2, 0, 10), 0);

  const accelInput = { throttle: 1, brake: 0, steer: 0, handbrake: false };
  // Step 45 fixed substeps (~0.75s) while accelerating both cars side-by-side
  for (let i = 0; i < 45; i++) {
    carA.prepareFixedSubstep(shared.fixedDt, accelInput);
    carB.prepareFixedSubstep(shared.fixedDt, accelInput);
    shared.stepSimulation();
    carA.finalizeFixedSubstep(shared.fixedDt, accelInput);
    carB.finalizeFixedSubstep(shared.fixedDt, accelInput);
  }

  const stateA = carA.getRuntimeState();
  const stateB = carB.getRuntimeState();

  assert.equal(stateA.groundedWheels, 4, 'Car A must keep all 4 wheels grounded on road');
  assert.equal(stateB.groundedWheels, 4, 'Car B must keep all 4 wheels grounded on road');
  assert.ok(stateA.speedKmh > 18 && stateB.speedKmh > 18, 'Both cars must accelerate forward cleanly');
  assert.ok(Number.isFinite(stateA.position[1]) && Math.abs(stateA.position[1]) < 1.5);
  assert.ok(Math.abs(stateA.position[0] - stateB.position[0]) > 2.0, 'Lateral separation must hold');

  carA.dispose();
  carB.dispose();
  shared.dispose();
});

test('RacePositionManager preserves starting grid P8 rank pre-start and VehiclePhysicsController holds neutral during countdown', async () => {
  const mgr = new RacePositionManager();
  const meta = Array.from({ length: 8 }, (_, idx) => ({
    racerId: idx === 7 ? 'player' : `ai_${idx}`,
    name: idx === 7 ? 'Player' : `Rival ${idx + 1}`,
    number: `0${idx + 1}`,
    isPlayer: idx === 7,
    vehicleId: 'vortex_x' as const,
    vehicleName: 'VORTEX X',
    paintColor: '#00E5FF',
    gridOrder: idx,
  }));
  mgr.reset(meta, 2, 4, 1000);

  const checkpoints = [
    { index: 0, position: { x: 0, y: 0, z: 0 }, radius: 14 },
    { index: 1, position: { x: 100, y: 0, z: 0 }, radius: 14 },
    { index: 2, position: { x: 100, y: 0, z: 100 }, radius: 14 },
    { index: 3, position: { x: 0, y: 0, z: 100 }, radius: 14 },
  ];

  // All racers sit just behind start line (t ~ 0.96..0.99); before race start (raceStarted=false)
  const inputs = meta.map((m, idx) => ({
    ...m,
    position3D: { x: 0, y: 0, z: 5 + idx * 5 },
    splineT: 0.99 - idx * 0.004,
    minimapXY: [0.5, 0.5] as [number, number],
    speedKmh: 0,
  }));

  const snap = mgr.updateAll(1 / 60, 0, inputs, checkpoints, false);
  assert.equal(snap.playerPosition, 8, 'Player must display P8 at grid countdown');
  assert.equal(snap.standings[0].position, 1);
  assert.equal(snap.standings[7].isPlayer, true);

  // Physics neutral hold under countdown (brake=0, handbrake=true, throttle=0) must NOT reverse into gear R
  const { road, walls } = buildStraightRoadAndWalls();
  const shared = new RacePhysicsWorld();
  await shared.init(road, walls);
  const spec = getVehicleById('vortex_x');
  const car = new VehiclePhysicsController(spec);
  car.initInSharedWorld(shared, new THREE.Vector3(0, 0, 0), 0);

  const holdInput = { throttle: 0, brake: 0, steer: 0, handbrake: true };
  for (let i = 0; i < 40; i++) {
    car.prepareFixedSubstep(shared.fixedDt, holdInput);
    shared.stepSimulation();
    car.finalizeFixedSubstep(shared.fixedDt, holdInput);
  }
  const st = car.getRuntimeState();
  assert.notEqual(st.gear, 'R', 'Handbrake hold during countdown must never engage Reverse gear');
  assert.ok(st.speedKmh < 0.8, `Countdown grid car must stay stationary (got ${st.speedKmh} km/h)`);

  car.dispose();
  shared.dispose();
});

test('5-tier progressive AI difficulties scale pace and payouts monotonically', async () => {
  const { getDifficultyLineParams } = await import('../ai/AIRacingLine');
  const tiers = ['easy', 'easy_medium', 'medium', 'medium_hard', 'hard'] as const;
  for (let i = 1; i < tiers.length; i++) {
    const prev = getDifficultyLineParams(tiers[i - 1]);
    const curr = getDifficultyLineParams(tiers[i]);
    assert.ok(curr.speedScale > prev.speedScale, `${tiers[i]} speedScale must exceed ${tiers[i - 1]}`);
    assert.ok(curr.cornerSpeedScale > prev.cornerSpeedScale, `${tiers[i]} cornerSpeedScale must exceed ${tiers[i - 1]}`);
  }

  const resultsMgr = new RaceResultsManager();
  const mk = (difficulty: (typeof tiers)[number]) =>
    resultsMgr.buildSummary({
      trackId: 'ocean_edge_sprint',
      trackName: 'Ocean Edge Sprint',
      vehicleName: 'VORTEX X',
      totalLaps: 2,
      totalLengthM: 1800,
      raceTimeMs: 74200,
      bestLapTimeMs: 36800,
      topSpeedKmh: 310,
      difficulty,
      standings: [
        {
          racerId: 'player',
          name: 'Apex Driver',
          number: '01',
          isPlayer: true,
          vehicleId: 'vortex_x',
          vehicleName: 'VORTEX X',
          paintColor: '#131A26',
          position: 1,
          currentLap: 2,
          totalLaps: 2,
          nextCheckpointIndex: 0,
          lapProgress: 1,
          totalProgress: 2,
          speedKmh: 250,
          topSpeedKmh: 310,
          gapMs: 0,
          finished: true,
          finishTimeMs: 74200,
          bestLapTimeMs: 36800,
        },
      ],
    });

  for (let i = 1; i < tiers.length; i++) {
    assert.ok(mk(tiers[i]).difficultyMultiplier > mk(tiers[i - 1]).difficultyMultiplier);
  }
});

