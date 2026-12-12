import * as THREE from 'three';
import { RoadSurfaceType, WorldId } from '../core/types';

export interface SurfaceZoneBlueprint {
  tStart: number;
  tEnd: number;
  surface: RoadSurfaceType;
}

export interface TunnelBlueprint {
  tStart: number;
  tEnd: number;
  style?: 'rock' | 'concrete' | 'neon';
}

export interface BridgeBlueprint {
  tStart: number;
  tEnd: number;
  style: 'stone' | 'steel' | 'timber';
}

export interface CircuitBlueprint {
  trackId: string;
  worldId: WorldId;
  halfWidth: number;
  sampleCount: number;
  tension: number;
  defaultSurface: RoadSurfaceType;
  shoulderSurface: RoadSurfaceType;
  surfaceZones: SurfaceZoneBlueprint[];
  tunnels: TunnelBlueprint[];
  bridges: BridgeBlueprint[];
  controlPoints: THREE.Vector3[];
}

export function getAzureCoastControlPointsForTrack(trackId: string): THREE.Vector3[] {
  const stretch =
    trackId === 'sunset_cliff_challenge'
      ? 1.12
      : trackId === 'palmstorm_circuit'
        ? 1.06
        : trackId === 'coral_ridge_run' || trackId === 'skybridge_loop'
          ? 1.03
          : 1.0;
  const ridgeLift =
    trackId === 'sunset_cliff_challenge' ? 1.18 : trackId === 'coral_ridge_run' ? 1.1 : 1.0;

  return [
    new THREE.Vector3(0, 1.0, 0),
    new THREE.Vector3(0, 1.0, -140 * stretch),
    new THREE.Vector3(48 * stretch, 3.2 * ridgeLift, -245 * stretch),
    new THREE.Vector3(145 * stretch, 7.8 * ridgeLift, -280 * stretch),
    new THREE.Vector3(245 * stretch, 12.6 * ridgeLift, -220 * stretch),
    new THREE.Vector3(270 * stretch, 14.5 * ridgeLift, -105 * stretch),
    new THREE.Vector3(195 * stretch, 11.0 * ridgeLift, -25 * stretch),
    new THREE.Vector3(228 * stretch, 7.5 * ridgeLift, 78 * stretch),
    new THREE.Vector3(172 * stretch, 3.8 * ridgeLift, 178 * stretch),
    new THREE.Vector3(65 * stretch, 2.2 * ridgeLift, 225 * stretch),
    new THREE.Vector3(-32 * stretch, 1.5, 165 * stretch),
    new THREE.Vector3(-4 * stretch, 1.0, 78 * stretch),
    new THREE.Vector3(0, 1.0, 32 * stretch),
  ];
}

function buildBlueprints(): Record<string, CircuitBlueprint> {
  const map: Record<string, CircuitBlueprint> = {};

  // WORLD 1 — AZURE COAST
  for (const trackId of [
    'ocean_edge_sprint',
    'coral_ridge_run',
    'palmstorm_circuit',
    'sunset_cliff_challenge',
  ]) {
    map[trackId] = {
      trackId,
      worldId: 'azure_coast',
      halfWidth: 8.0,
      sampleCount: 340,
      tension: 0.45,
      defaultSurface: 'dry_asphalt',
      shoulderSurface: 'gravel',
      surfaceZones: [],
      tunnels: [],
      bridges: [],
      controlPoints: getAzureCoastControlPointsForTrack(trackId),
    };
  }

  // WORLD 2 — DUSTLINE DESERT
  map.dune_velocity = {
    trackId: 'dune_velocity',
    worldId: 'dustline_desert',
    halfWidth: 9.0,
    sampleCount: 340,
    tension: 0.45,
    defaultSurface: 'dry_asphalt',
    shoulderSurface: 'sand',
    surfaceZones: [
      { tStart: 0.28, tEnd: 0.36, surface: 'sand' },
      { tStart: 0.68, tEnd: 0.75, surface: 'gravel' },
    ],
    tunnels: [],
    bridges: [],
    controlPoints: [
      new THREE.Vector3(0, 1.5, 0),
      new THREE.Vector3(0, 2.0, -210),
      new THREE.Vector3(65, 5.5, -355),
      new THREE.Vector3(210, 10.5, -380),
      new THREE.Vector3(345, 7.2, -265),
      new THREE.Vector3(365, 4.0, -90),
      new THREE.Vector3(295, 2.5, 65),
      new THREE.Vector3(220, 6.5, 185),
      new THREE.Vector3(95, 4.2, 245),
      new THREE.Vector3(-45, 2.2, 180),
      new THREE.Vector3(-25, 1.6, 85),
      new THREE.Vector3(0, 1.5, 36),
    ],
  };

  map.red_canyon_run = {
    trackId: 'red_canyon_run',
    worldId: 'dustline_desert',
    halfWidth: 8.6,
    sampleCount: 360,
    tension: 0.45,
    defaultSurface: 'dry_asphalt',
    shoulderSurface: 'sand',
    surfaceZones: [
      { tStart: 0.18, tEnd: 0.28, surface: 'gravel' },
      { tStart: 0.56, tEnd: 0.66, surface: 'sand' },
    ],
    tunnels: [{ tStart: 0.41, tEnd: 0.47, style: 'rock' }],
    bridges: [],
    controlPoints: [
      new THREE.Vector3(0, 2.0, 0),
      new THREE.Vector3(0, 2.4, -170),
      new THREE.Vector3(82, 9.0, -295),
      new THREE.Vector3(205, 16.5, -310),
      new THREE.Vector3(310, 19.0, -215),
      new THREE.Vector3(250, 14.5, -105),
      new THREE.Vector3(335, 10.5, 25),
      new THREE.Vector3(270, 5.2, 165),
      new THREE.Vector3(145, 8.8, 250),
      new THREE.Vector3(35, 5.5, 195),
      new THREE.Vector3(-58, 3.0, 118),
      new THREE.Vector3(-14, 2.0, 56),
      new THREE.Vector3(0, 2.0, 26),
    ],
  };

  map.desert_storm_gp = {
    trackId: 'desert_storm_gp',
    worldId: 'dustline_desert',
    halfWidth: 9.2,
    sampleCount: 380,
    tension: 0.45,
    defaultSurface: 'dry_asphalt',
    shoulderSurface: 'sand',
    surfaceZones: [
      { tStart: 0.22, tEnd: 0.34, surface: 'sand' },
      { tStart: 0.62, tEnd: 0.72, surface: 'gravel' },
      { tStart: 0.84, tEnd: 0.90, surface: 'sand' },
    ],
    tunnels: [],
    bridges: [{ tStart: 0.46, tEnd: 0.54, style: 'steel' }],
    controlPoints: [
      new THREE.Vector3(0, 2.0, 0),
      new THREE.Vector3(0, 2.2, -230),
      new THREE.Vector3(75, 7.0, -400),
      new THREE.Vector3(235, 14.0, -425),
      new THREE.Vector3(395, 17.5, -310),
      new THREE.Vector3(415, 12.0, -135),
      new THREE.Vector3(305, 8.5, -18),
      new THREE.Vector3(365, 13.5, 120),
      new THREE.Vector3(260, 7.5, 270),
      new THREE.Vector3(105, 4.0, 295),
      new THREE.Vector3(-48, 3.2, 225),
      new THREE.Vector3(-68, 2.4, 105),
      new THREE.Vector3(-8, 2.0, 44),
    ],
  };

  // WORLD 3 — APEX ALPINE
  map.summit_pass = {
    trackId: 'summit_pass',
    worldId: 'apex_alpine',
    halfWidth: 8.2,
    sampleCount: 360,
    tension: 0.45,
    defaultSurface: 'wet_asphalt',
    shoulderSurface: 'snow',
    surfaceZones: [
      { tStart: 0.28, tEnd: 0.42, surface: 'snow' },
      { tStart: 0.68, tEnd: 0.78, surface: 'ice' },
    ],
    tunnels: [{ tStart: 0.50, tEnd: 0.57, style: 'rock' }],
    bridges: [{ tStart: 0.16, tEnd: 0.23, style: 'stone' }],
    controlPoints: [
      new THREE.Vector3(0, 4.0, 0),
      new THREE.Vector3(0, 6.5, -155),
      new THREE.Vector3(68, 13.5, -265),
      new THREE.Vector3(195, 22.0, -285),
      new THREE.Vector3(305, 29.0, -195),
      new THREE.Vector3(325, 25.0, -65),
      new THREE.Vector3(235, 18.5, 35),
      new THREE.Vector3(275, 14.0, 155),
      new THREE.Vector3(165, 9.5, 235),
      new THREE.Vector3(42, 6.8, 200),
      new THREE.Vector3(-42, 4.5, 118),
      new THREE.Vector3(-12, 4.0, 48),
    ],
  };

  map.eagle_ridge = {
    trackId: 'eagle_ridge',
    worldId: 'apex_alpine',
    halfWidth: 8.0,
    sampleCount: 360,
    tension: 0.45,
    defaultSurface: 'wet_asphalt',
    shoulderSurface: 'snow',
    surfaceZones: [
      { tStart: 0.20, tEnd: 0.32, surface: 'snow' },
      { tStart: 0.52, tEnd: 0.62, surface: 'ice' },
      { tStart: 0.78, tEnd: 0.86, surface: 'snow' },
    ],
    tunnels: [{ tStart: 0.34, tEnd: 0.41, style: 'rock' }],
    bridges: [{ tStart: 0.65, tEnd: 0.73, style: 'stone' }],
    controlPoints: [
      new THREE.Vector3(0, 5.0, 0),
      new THREE.Vector3(0, 7.5, -170),
      new THREE.Vector3(78, 17.0, -295),
      new THREE.Vector3(215, 27.5, -310),
      new THREE.Vector3(330, 34.0, -210),
      new THREE.Vector3(270, 28.0, -90),
      new THREE.Vector3(345, 21.0, 40),
      new THREE.Vector3(245, 14.5, 175),
      new THREE.Vector3(120, 11.0, 255),
      new THREE.Vector3(12, 8.0, 210),
      new THREE.Vector3(-56, 6.0, 120),
      new THREE.Vector3(-10, 5.0, 52),
    ],
  };

  map.glacier_run = {
    trackId: 'glacier_run',
    worldId: 'apex_alpine',
    halfWidth: 8.4,
    sampleCount: 380,
    tension: 0.45,
    defaultSurface: 'snow',
    shoulderSurface: 'ice',
    surfaceZones: [
      { tStart: 0.0, tEnd: 0.14, surface: 'wet_asphalt' },
      { tStart: 0.35, tEnd: 0.50, surface: 'ice' },
      { tStart: 0.75, tEnd: 0.88, surface: 'ice' },
    ],
    tunnels: [{ tStart: 0.22, tEnd: 0.29, style: 'rock' }],
    bridges: [{ tStart: 0.54, tEnd: 0.64, style: 'stone' }],
    controlPoints: [
      new THREE.Vector3(0, 5.0, 0),
      new THREE.Vector3(0, 8.0, -195),
      new THREE.Vector3(85, 19.0, -335),
      new THREE.Vector3(245, 31.0, -355),
      new THREE.Vector3(375, 36.0, -245),
      new THREE.Vector3(395, 27.5, -85),
      new THREE.Vector3(285, 20.0, 20),
      new THREE.Vector3(340, 14.0, 165),
      new THREE.Vector3(210, 10.0, 275),
      new THREE.Vector3(65, 8.0, 240),
      new THREE.Vector3(-55, 6.2, 155),
      new THREE.Vector3(-16, 5.0, 62),
    ],
  };

  // WORLD 4 — NEON VELOCITY METROPOLIS
  map.skyline_rush = {
    trackId: 'skyline_rush',
    worldId: 'neon_metropolis',
    halfWidth: 9.0,
    sampleCount: 340,
    tension: 0.42,
    defaultSurface: 'wet_asphalt',
    shoulderSurface: 'dry_asphalt',
    surfaceZones: [{ tStart: 0.45, tEnd: 0.58, surface: 'dry_asphalt' }],
    tunnels: [{ tStart: 0.46, tEnd: 0.56, style: 'neon' }],
    bridges: [{ tStart: 0.14, tEnd: 0.30, style: 'steel' }],
    controlPoints: [
      new THREE.Vector3(0, 3.0, 0),
      new THREE.Vector3(0, 5.0, -195),
      new THREE.Vector3(75, 12.0, -320),
      new THREE.Vector3(215, 15.0, -330),
      new THREE.Vector3(325, 11.0, -225),
      new THREE.Vector3(340, 6.0, -70),
      new THREE.Vector3(260, 2.5, 70),
      new THREE.Vector3(280, 4.0, 190),
      new THREE.Vector3(165, 5.5, 255),
      new THREE.Vector3(45, 4.5, 215),
      new THREE.Vector3(-42, 3.5, 130),
      new THREE.Vector3(-4, 3.0, 48),
    ],
  };

  map.midnight_express = {
    trackId: 'midnight_express',
    worldId: 'neon_metropolis',
    halfWidth: 9.2,
    sampleCount: 360,
    tension: 0.42,
    defaultSurface: 'wet_asphalt',
    shoulderSurface: 'dry_asphalt',
    surfaceZones: [{ tStart: 0.62, tEnd: 0.74, surface: 'dry_asphalt' }],
    tunnels: [{ tStart: 0.63, tEnd: 0.73, style: 'neon' }],
    bridges: [{ tStart: 0.20, tEnd: 0.42, style: 'steel' }],
    controlPoints: [
      new THREE.Vector3(0, 4.0, 0),
      new THREE.Vector3(0, 7.0, -230),
      new THREE.Vector3(85, 15.0, -380),
      new THREE.Vector3(245, 18.0, -395),
      new THREE.Vector3(385, 14.0, -275),
      new THREE.Vector3(405, 8.0, -105),
      new THREE.Vector3(305, 4.5, 25),
      new THREE.Vector3(355, 7.5, 175),
      new THREE.Vector3(220, 4.0, 275),
      new THREE.Vector3(75, 4.0, 255),
      new THREE.Vector3(-55, 4.0, 170),
      new THREE.Vector3(-12, 4.0, 58),
    ],
  };

  map.cyber_district_gp = {
    trackId: 'cyber_district_gp',
    worldId: 'neon_metropolis',
    halfWidth: 9.0,
    sampleCount: 380,
    tension: 0.42,
    defaultSurface: 'wet_asphalt',
    shoulderSurface: 'dry_asphalt',
    surfaceZones: [{ tStart: 0.34, tEnd: 0.46, surface: 'dry_asphalt' }],
    tunnels: [{ tStart: 0.35, tEnd: 0.45, style: 'neon' }],
    bridges: [
      { tStart: 0.12, tEnd: 0.28, style: 'steel' },
      { tStart: 0.68, tEnd: 0.80, style: 'steel' },
    ],
    controlPoints: [
      new THREE.Vector3(0, 4.0, 0),
      new THREE.Vector3(0, 7.5, -210),
      new THREE.Vector3(95, 16.0, -365),
      new THREE.Vector3(260, 19.0, -370),
      new THREE.Vector3(390, 12.0, -255),
      new THREE.Vector3(325, 6.0, -120),
      new THREE.Vector3(395, 8.0, 25),
      new THREE.Vector3(315, 13.0, 185),
      new THREE.Vector3(175, 10.5, 290),
      new THREE.Vector3(35, 6.0, 255),
      new THREE.Vector3(-62, 4.5, 155),
      new THREE.Vector3(-14, 4.0, 56),
    ],
  };

  // WORLD 5 — WILDSHADOW FOREST
  map.forest_run = {
    trackId: 'forest_run',
    worldId: 'wildshadow_forest',
    halfWidth: 8.0,
    sampleCount: 340,
    tension: 0.46,
    defaultSurface: 'dry_asphalt',
    shoulderSurface: 'gravel',
    surfaceZones: [
      { tStart: 0.34, tEnd: 0.45, surface: 'gravel' },
      { tStart: 0.72, tEnd: 0.80, surface: 'mud' },
    ],
    tunnels: [],
    bridges: [{ tStart: 0.56, tEnd: 0.64, style: 'timber' }],
    controlPoints: [
      new THREE.Vector3(0, 2.0, 0),
      new THREE.Vector3(0, 2.5, -165),
      new THREE.Vector3(62, 6.5, -275),
      new THREE.Vector3(185, 12.0, -295),
      new THREE.Vector3(290, 15.0, -205),
      new THREE.Vector3(250, 10.5, -90),
      new THREE.Vector3(305, 6.5, 35),
      new THREE.Vector3(225, 4.0, 170),
      new THREE.Vector3(95, 3.5, 225),
      new THREE.Vector3(-35, 2.8, 165),
      new THREE.Vector3(-18, 2.2, 76),
      new THREE.Vector3(0, 2.0, 30),
    ],
  };

  map.emerald_valley = {
    trackId: 'emerald_valley',
    worldId: 'wildshadow_forest',
    halfWidth: 8.0,
    sampleCount: 360,
    tension: 0.46,
    defaultSurface: 'wet_asphalt',
    shoulderSurface: 'mud',
    surfaceZones: [
      { tStart: 0.24, tEnd: 0.36, surface: 'gravel' },
      { tStart: 0.62, tEnd: 0.72, surface: 'mud' },
    ],
    tunnels: [],
    bridges: [{ tStart: 0.46, tEnd: 0.55, style: 'timber' }],
    controlPoints: [
      new THREE.Vector3(0, 2.0, 0),
      new THREE.Vector3(0, 3.0, -185),
      new THREE.Vector3(75, 9.5, -315),
      new THREE.Vector3(215, 16.0, -335),
      new THREE.Vector3(340, 18.0, -225),
      new THREE.Vector3(345, 11.5, -80),
      new THREE.Vector3(255, 7.5, 25),
      new THREE.Vector3(295, 4.5, 165),
      new THREE.Vector3(170, 5.0, 255),
      new THREE.Vector3(45, 4.0, 215),
      new THREE.Vector3(-48, 3.0, 130),
      new THREE.Vector3(-10, 2.0, 48),
    ],
  };

  map.waterfall_circuit = {
    trackId: 'waterfall_circuit',
    worldId: 'wildshadow_forest',
    halfWidth: 8.2,
    sampleCount: 380,
    tension: 0.46,
    defaultSurface: 'wet_asphalt',
    shoulderSurface: 'mud',
    surfaceZones: [
      { tStart: 0.18, tEnd: 0.28, surface: 'gravel' },
      { tStart: 0.50, tEnd: 0.60, surface: 'mud' },
      { tStart: 0.80, tEnd: 0.88, surface: 'gravel' },
    ],
    tunnels: [],
    bridges: [
      { tStart: 0.34, tEnd: 0.43, style: 'timber' },
      { tStart: 0.68, tEnd: 0.76, style: 'timber' },
    ],
    controlPoints: [
      new THREE.Vector3(0, 2.5, 0),
      new THREE.Vector3(0, 4.0, -205),
      new THREE.Vector3(82, 11.0, -350),
      new THREE.Vector3(235, 19.0, -370),
      new THREE.Vector3(365, 22.0, -250),
      new THREE.Vector3(375, 14.5, -95),
      new THREE.Vector3(270, 9.0, 20),
      new THREE.Vector3(330, 5.0, 175),
      new THREE.Vector3(205, 4.5, 275),
      new THREE.Vector3(65, 5.0, 245),
      new THREE.Vector3(-56, 3.5, 155),
      new THREE.Vector3(-14, 2.5, 56),
    ],
  };

  return map;
}

export const CIRCUIT_BLUEPRINTS: Record<string, CircuitBlueprint> = buildBlueprints();

export function getCircuitBlueprint(trackId: string): CircuitBlueprint {
  return CIRCUIT_BLUEPRINTS[trackId] ?? CIRCUIT_BLUEPRINTS.ocean_edge_sprint;
}

export function createCurveForTrack(trackId: string): THREE.CatmullRomCurve3 {
  const bp = getCircuitBlueprint(trackId);
  return new THREE.CatmullRomCurve3(bp.controlPoints, true, 'catmullrom', bp.tension);
}

export function resolveBlueprintSurface(
  blueprint: CircuitBlueprint,
  t: number,
  lateralOffset: number,
): RoadSurfaceType {
  const normT = ((t % 1) + 1) % 1;
  if (Math.abs(lateralOffset) > blueprint.halfWidth - 1.35) {
    return blueprint.shoulderSurface;
  }
  for (let i = 0; i < blueprint.surfaceZones.length; i++) {
    const z = blueprint.surfaceZones[i];
    if (normT >= z.tStart && normT <= z.tEnd) {
      return z.surface;
    }
  }
  return blueprint.defaultSurface;
}
