import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { AIDecisionSystem } from '../ai/AIDecisionSystem';
import { AIRacingLine } from '../ai/AIRacingLine';
import { COMPETITIVE_OPPONENT_ROSTER } from '../ai/AIManager';
import {
  computeAISurfaceGripHint,
  computeEffectiveSurfaceBehavior,
  resolveWeatherAdjustedSurface,
  SURFACE_PROFILES,
} from '../physics/SurfacePhysicsManager';
import { CareerEventManager } from '../racing/CareerEventManager';
import { getVehicleById } from '../vehicles/vehicleCatalog';
import { createDefaultProfile, sanitizeProfile } from '../../systems/saving/SaveManager';
import { CAREER_EVENTS } from '../../career/CareerData';

test('Multi-surface physics differentiates all 9 surfaces and compensates off-road machines', () => {
  const vortex = getVehicleById('vortex_x');
  const duneHawk = getVehicleById('dune_hawk');

  const dry = computeEffectiveSurfaceBehavior('dry_asphalt', vortex, 'clear_sunset');
  const wet = computeEffectiveSurfaceBehavior('wet_asphalt', vortex, 'light_rain');
  const sand = computeEffectiveSurfaceBehavior('sand', vortex, 'clear_sunset');
  const gravel = computeEffectiveSurfaceBehavior('gravel', vortex, 'clear_sunset');
  const dirt = computeEffectiveSurfaceBehavior('dirt', vortex, 'clear_sunset');
  const grass = computeEffectiveSurfaceBehavior('grass', vortex, 'clear_sunset');
  const snow = computeEffectiveSurfaceBehavior('snow', vortex, 'clear_sunset');
  const ice = computeEffectiveSurfaceBehavior('ice', vortex, 'clear_sunset');
  const mud = computeEffectiveSurfaceBehavior('mud', vortex, 'clear_sunset');

  assert.equal(Object.keys(SURFACE_PROFILES).length, 9);
  assert.ok(dry.lateralGripMultiplier > wet.lateralGripMultiplier);
  assert.ok(wet.lateralGripMultiplier > snow.lateralGripMultiplier);
  assert.ok(snow.lateralGripMultiplier > ice.lateralGripMultiplier);
  assert.ok(dirt.lateralGripMultiplier > grass.lateralGripMultiplier);
  assert.ok(grass.rollingDragExtra > dirt.rollingDragExtra);
  assert.ok(mud.rollingDragExtra > gravel.rollingDragExtra);
  assert.ok(sand.particleKickupRate > dry.particleKickupRate);

  assert.equal(resolveWeatherAdjustedSurface('dry_asphalt', 'light_rain'), 'wet_asphalt');
  assert.equal(resolveWeatherAdjustedSurface('gravel', 'heavy_rain'), 'mud');

  const hawkSand = computeEffectiveSurfaceBehavior('sand', duneHawk, 'clear_sunset');
  assert.ok(hawkSand.lateralGripMultiplier > sand.lateralGripMultiplier);
  assert.ok(hawkSand.rollingDragExtra < sand.rollingDragExtra);
});

test('AI surface lookahead modulates corner target speed cleanly on low-grip ice vs dry tarmac', () => {
  const pts = [
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, 0, -140),
    new THREE.Vector3(80, 0, -210),
    new THREE.Vector3(160, 0, -120),
    new THREE.Vector3(120, 0, 40),
    new THREE.Vector3(20, 0, 70),
  ];
  const curve = new THREE.CatmullRomCurve3(pts, true);
  const line = new AIRacingLine(curve, 8.5, 220);
  const dryHint = computeAISurfaceGripHint('dry_asphalt', 'clear_sunset');
  const iceHint = computeAISurfaceGripHint('ice', 'clear_sunset');

  const sampleIdx = 32;
  const dryLook = line.analyzeLookahead(sampleIdx, 55, 'medium', 82, dryHint);
  const iceLook = line.analyzeLookahead(sampleIdx, 55, 'medium', 82, iceHint);
  assert.ok(iceLook.cornerTargetSpeedMps < dryLook.cornerTargetSpeedMps);

  const sys = new AIDecisionSystem();
  const node = line.getNode(sampleIdx);
  const proj = line.projectPosition(node.position);
  const out = sys.evaluate({
    dt: 1 / 60,
    racerId: 'ai_0',
    difficulty: 'medium',
    profile: COMPETITIVE_OPPONENT_ROSTER[0],
    racingLine: line,
    projection: proj,
    vehiclePos: node.position.clone(),
    headingRad: Math.atan2(-node.tangent.x, -node.tangent.z),
    speedMps: 50,
    vehicleMaxSpeedMps: 82,
    nearbyRacers: [],
    finished: false,
    stuckTimerSec: 0,
    mistakeTimerSec: 0,
    laneHoldTimerSec: 0,
    currentPreferredOffset: 0,
    seedOffset: 0.25,
    elapsedSec: 4.0,
    surfaceHint: iceHint,
  });
  assert.ok(Number.isFinite(out.input.throttle) && Number.isFinite(out.input.steer));
});

test('SaveManager migrates legacy WorldIds safely and CareerEventManager grants world trophies', () => {
  const cases: [string, string][] = [
    ['solar_dunes', 'dustline_desert'],
    ['aurora_peak', 'apex_alpine'],
    ['neon_kirisame', 'neon_metropolis'],
    ['verde_wild', 'wildshadow_forest'],
    ['obsidian_rift', 'azure_coast'],
  ];
  for (const [legacyWorld, expectedWorld] of cases) {
    const migrated = sanitizeProfile({
      ...createDefaultProfile(),
      selectedWorld: legacyWorld as unknown as ReturnType<typeof createDefaultProfile>['selectedWorld'],
    });
    assert.equal(migrated.selectedWorld, expectedWorld);
  }

  const cm = new CareerEventManager();
  assert.equal(CAREER_EVENTS.length, 16);
  let profile = createDefaultProfile();
  const azureFinale = cm.evaluateCompletion(profile, 'evt_azure_4_apex', 1);
  assert.ok(azureFinale && azureFinale.firstTimeClear);
  assert.equal(azureFinale.updatedProfile.worldTrophies?.azure_coast, true);
  assert.ok((azureFinale.updatedProfile.championshipPoints ?? 0) > 0);
  profile = azureFinale.updatedProfile;
  assert.equal(cm.isEventUnlocked('evt_desert_1_dune', profile), true);
});
