import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';
import { buildStaggeredStartingGrid } from '../racing/RaceGrid';
import { getWeatherMeta, getWeatherAtmosphereParams, WEATHER_CATALOG } from '../rendering/GraphicsQualityManager';
import { buildTrackMapGeometry } from './trackGeometry';
import { createCurveForTrack, getCircuitBlueprint, resolveBlueprintSurface } from './TrackRegistry';
import { WORLD_CATALOG, WORLD_PRESENTATION, getWorldForTrackId } from './worldCatalog';
import { buildWorldCircuit } from '../worlds/WorldFactory';
import { AssetManager } from '../../systems/assets/AssetManager';

function installHeadlessCanvasStub(): () => void {
  const g = globalThis as unknown as { document?: unknown };
  const hadDoc = typeof g.document !== 'undefined';
  if (hadDoc) return () => {};

  const noop = () => {};
  const gradStub = { addColorStop: noop };
  const ctxStub = {
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    globalAlpha: 1,
    fillRect: noop,
    clearRect: noop,
    beginPath: noop,
    moveTo: noop,
    lineTo: noop,
    stroke: noop,
    fill: noop,
    arc: noop,
    createLinearGradient: () => gradStub,
    createRadialGradient: () => gradStub,
    createImageData: (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h }),
    putImageData: noop,
  };
  g.document = {
    createElement: () => ({
      width: 128,
      height: 128,
      getContext: () => ctxStub,
    }),
  };
  return () => {
    delete g.document;
  };
}

test('All 5 worlds and 16 circuits are registered, playable, and map cleanly to spline & SVG geometry', () => {
  assert.equal(WORLD_CATALOG.length, 5);
  const allTracks = WORLD_CATALOG.flatMap((w) => w.tracks);
  assert.equal(allTracks.length, 16);

  const worldImgSet = new Set<string>();
  for (const world of WORLD_CATALOG) {
    assert.equal(world.playable, true, `${world.id} must be playable`);
    const wImg = WORLD_PRESENTATION[world.id]?.imageUrl;
    assert.ok(wImg, `${world.id} must have a cover image URL`);
    assert.ok(!worldImgSet.has(wImg), `${world.id} must have a unique cover image URL`);
    worldImgSet.add(wImg);
    assert.equal(fs.existsSync(path.resolve(process.cwd(), wImg.replace(/^\//, ''))), true, `Missing world image: ${wImg}`);

    for (const w of WEATHER_CATALOG) {
      const meta = getWeatherMeta(w.id, world.id);
      const params = getWeatherAtmosphereParams(w.id, world.id);
      assert.ok(meta.label.length > 0);
      assert.ok(params.skyHorizon.startsWith('#'));
      assert.ok(Number.isFinite(params.fogDensityRace));
    }
  }

  const trackImgSet = new Set<string>();
  for (const track of allTracks) {
    assert.equal(track.playable, true, `${track.id} must be playable`);
    assert.ok(track.category && track.category.length > 0, `${track.id} needs a category`);
    assert.ok(track.description && track.description.length > 0, `${track.id} needs a description`);
    assert.ok(track.imageUrl, `${track.id} needs an imageUrl`);
    assert.ok(!trackImgSet.has(track.imageUrl), `${track.id} must have a unique imageUrl`);
    trackImgSet.add(track.imageUrl);
    assert.equal(fs.existsSync(path.resolve(process.cwd(), track.imageUrl.replace(/^\//, ''))), true, `Missing track image: ${track.imageUrl}`);
    const bp = getCircuitBlueprint(track.id);
    assert.equal(bp.trackId, track.id);
    assert.equal(getWorldForTrackId(track.id).id, bp.worldId);

    const curve = createCurveForTrack(track.id);
    const len = curve.getLength();
    assert.ok(len > 800 && Number.isFinite(len), `${track.id} length should be valid (${len})`);

    const slots = buildStaggeredStartingGrid(curve, 8);
    assert.equal(slots.length, 8);
    for (let i = 0; i < slots.length; i++) {
      for (let j = i + 1; j < slots.length; j++) {
        assert.ok(
          slots[i].position.distanceTo(slots[j].position) > 4.2,
          `${track.id} slots ${i} & ${j} overlap`,
        );
      }
    }

    const svgMap = buildTrackMapGeometry(track.id);
    assert.equal(svgMap.trackId, track.id);
    assert.equal(svgMap.points.length, 180);
    assert.equal(svgMap.sectors.length, 3);
    assert.ok(svgMap.turnsCount >= 3);
    assert.ok(svgMap.maxElevationM >= svgMap.minElevationM);
  }
});

test('All 5 world 3D builders generate valid physics trimeshes, checkpoints, surface zones, and dispose cleanly', () => {
  const restoreDoc = installHeadlessCanvasStub();
  const assetManager = new AssetManager();

  try {
    const sampleTracks = [
      'ocean_edge_sprint',
      'dune_velocity',
      'red_canyon_run',
      'desert_storm_gp',
      'summit_pass',
      'glacier_run',
      'skyline_rush',
      'cyber_district_gp',
      'forest_run',
      'waterfall_circuit',
    ];

    for (const trackId of sampleTracks) {
      const rig = buildWorldCircuit(assetManager, trackId);
      assert.equal(rig.checkpoints.length, 8, `${trackId} must build 8 checkpoints`);
      assert.ok(rig.roadTrimesh.vertices.length > 600, `${trackId} roadTrimesh must be populated`);
      assert.ok(rig.roadTrimesh.indices.length > 600, `${trackId} roadTrimesh indices populated`);
      assert.ok(rig.barrierTrimesh.vertices.length > 600, `${trackId} barrierTrimesh populated`);
      assert.ok(Number.isFinite(rig.spawnPosition.y), `${trackId} spawn Y must be finite`);

      rig.setWeather('heavy_rain');
      rig.setDetailLevel('high');
      rig.update(1.5, 1, new THREE.Vector3(0, 2, -20), 180, { phase: 'racing', countdownValue: 0 });
      rig.setWeather('night');
      rig.dispose();
    }

    const desertBp = getCircuitBlueprint('dune_velocity');
    assert.equal(resolveBlueprintSurface(desertBp, 0.05, 0), 'dry_asphalt');
    assert.equal(resolveBlueprintSurface(desertBp, 0.31, 0), 'sand');
    assert.equal(resolveBlueprintSurface(desertBp, 0.05, desertBp.halfWidth - 0.5), 'sand');

    const alpineBp = getCircuitBlueprint('glacier_run');
    assert.equal(resolveBlueprintSurface(alpineBp, 0.05, 0), 'wet_asphalt');
    assert.equal(resolveBlueprintSurface(alpineBp, 0.42, 0), 'ice');
  } finally {
    assetManager.dispose();
    restoreDoc();
  }
});
