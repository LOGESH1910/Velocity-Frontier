import * as THREE from 'three';
import { AssetManager } from '../../systems/assets/AssetManager';
import { VehicleCustomization, VehicleSpec } from '../core/types';
import { createAutomotivePaintMaterial } from '../materials/AutomotivePaintMaterial';
import { createCarbonFiberMaterial } from '../materials/CarbonFiberMaterial';
import { createAutomotiveGlassMaterial } from '../materials/GlassMaterial';

export interface VortexXRig {
  root: THREE.Group;
  paintMaterials: THREE.MeshPhysicalMaterial[];
  wheelMat: THREE.MeshStandardMaterial;
  caliperMat: THREE.MeshStandardMaterial;
  rotorMat: THREE.MeshStandardMaterial;
  headlightMat: THREE.MeshStandardMaterial;
  taillightMat: THREE.MeshStandardMaterial;
  exhaustGlowMat: THREE.MeshStandardMaterial;
  activeWingGroup: THREE.Group;
  underglowMesh: THREE.Mesh;
  underglowMat: THREE.MeshBasicMaterial;
  wheels: THREE.Group[];
  steerPivots: THREE.Group[];
  applyCustomization: (cust: VehicleCustomization, spec: VehicleSpec) => void;
  setDamageState?: (overallConditionPct: number) => void;
  setWeatherState: (wetness: number, time: number) => void;
  updateDynamics: (
    dt: number,
    state: { speedKmh: number; brake: number; throttle: number; rpm: number },
  ) => void;
  dispose: () => void;
}

interface HullStation {
  z: number;
  wBot: number;
  wMid: number;
  wBelt: number;
  wCrest: number;
  wDeck: number;
  yBot: number;
  yMid: number;
  yBelt: number;
  yCrest: number;
  yDeck: number;
  yCenter: number;
}

function catmullRom1D(vals: number[], u: number): number {
  const n = vals.length;
  if (n < 2) return vals[0] ?? 0;
  const scaled = THREE.MathUtils.clamp(u, 0, 1) * (n - 1);
  const idx = Math.min(n - 2, Math.floor(scaled));
  const t = scaled - idx;
  const p0 = vals[Math.max(0, idx - 1)];
  const p1 = vals[idx];
  const p2 = vals[idx + 1];
  const p3 = vals[Math.min(n - 1, idx + 2)];
  const t2 = t * t;
  const t3 = t2 * t;
  return (
    0.5 *
    (2 * p1 +
      (-p0 + p2) * t +
      (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 +
      (-p0 + 3 * p1 - 3 * p2 + p3) * t3)
  );
}

function buildLoftedSurface(rings: [number, number, number][][]): THREE.BufferGeometry {
  const stationCount = rings.length;
  const ringCount = rings[0].length;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i < stationCount; i++) {
    const v = i / (stationCount - 1);
    for (let j = 0; j < ringCount; j++) {
      const [x, y, z] = rings[i][j];
      positions.push(x, y, z);
      uvs.push(j / (ringCount - 1), v);
    }
  }

  for (let i = 0; i < stationCount - 1; i++) {
    for (let j = 0; j < ringCount - 1; j++) {
      const a = i * ringCount + j;
      const b = (i + 1) * ringCount + j;
      const c = i * ringCount + (j + 1);
      const d = (i + 1) * ringCount + (j + 1);
      indices.push(a, b, c, b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function buildVortexXHullGeometry(
  raw: HullStation[],
  frontAxleZ: number,
  rearAxleZ: number,
  frontWheelR: number,
  rearWheelR: number,
): THREE.BufferGeometry {
  const keys = [
    'z',
    'wBot',
    'wMid',
    'wBelt',
    'wCrest',
    'wDeck',
    'yBot',
    'yMid',
    'yBelt',
    'yCrest',
    'yDeck',
    'yCenter',
  ] as const;
  const arrays = Object.fromEntries(keys.map((k) => [k, raw.map((s) => s[k])])) as Record<
    (typeof keys)[number],
    number[]
  >;

  const sampleCount = 104;
  const dense: HullStation[] = [];
  for (let i = 0; i <= sampleCount; i++) {
    const u = i / sampleCount;
    dense.push({
      z: catmullRom1D(arrays.z, u),
      wBot: catmullRom1D(arrays.wBot, u),
      wMid: catmullRom1D(arrays.wMid, u),
      wBelt: catmullRom1D(arrays.wBelt, u),
      wCrest: catmullRom1D(arrays.wCrest, u),
      wDeck: catmullRom1D(arrays.wDeck, u),
      yBot: catmullRom1D(arrays.yBot, u),
      yMid: catmullRom1D(arrays.yMid, u),
      yBelt: catmullRom1D(arrays.yBelt, u),
      yCrest: catmullRom1D(arrays.yCrest, u),
      yDeck: catmullRom1D(arrays.yDeck, u),
      yCenter: catmullRom1D(arrays.yCenter, u),
    });
  }

  const frontArchR = frontWheelR + 0.062;
  const rearArchR = rearWheelR + 0.062;
  const rings: [number, number, number][][] = [];

  for (const st of dense) {
    let archCutY = 0;
    let archFlare = 0;
    const df = Math.abs(st.z - frontAxleZ);
    const dr = Math.abs(st.z - rearAxleZ);
    if (df < frontArchR) {
      const u = df / frontArchR;
      const sin = Math.sqrt(Math.max(0, 1 - u * u));
      archCutY = Math.max(archCutY, frontWheelR + sin * (frontArchR - 0.015));
      archFlare = Math.max(archFlare, sin * 0.044);
    }
    if (dr < rearArchR) {
      const u = dr / rearArchR;
      const sin = Math.sqrt(Math.max(0, 1 - u * u));
      archCutY = Math.max(archCutY, rearWheelR + sin * (rearArchR - 0.015));
      archFlare = Math.max(archFlare, sin * 0.052);
    }

    const yBelt = Math.max(st.yBelt, archCutY + 0.032);
    const yCrest = Math.max(st.yCrest, yBelt + 0.025);
    const yL = archCutY > st.yBot ? Math.min(archCutY, yBelt - 0.045) : st.yBot;
    const yMid = Math.max(st.yMid, yL + 0.024);

    const wBot = st.wBot + archFlare;
    const wMid = st.wMid + archFlare * 0.84;
    const wBelt = st.wBelt + archFlare * 0.44;

    rings.push([
      [-(wBot - 0.14), Math.max(0.08, yL - 0.015), st.z],
      [-wBot, yL + 0.016, st.z],
      [-wMid, yMid, st.z],
      [-wBelt, yBelt, st.z],
      [-st.wCrest, yCrest, st.z],
      [-st.wDeck, st.yDeck, st.z],
      [0, st.yCenter, st.z],
      [st.wDeck, st.yDeck, st.z],
      [st.wCrest, yCrest, st.z],
      [wBelt, yBelt, st.z],
      [wMid, yMid, st.z],
      [wBot, yL + 0.016, st.z],
      [wBot - 0.14, Math.max(0.08, yL - 0.015), st.z],
    ]);
  }

  return buildLoftedSurface(rings);
}

function buildNacaAirfoil(span: number, chord: number, thickness: number): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-chord * 0.5, 0);
  shape.bezierCurveTo(
    -chord * 0.46,
    thickness * 1.15,
    -chord * 0.1,
    thickness * 0.9,
    chord * 0.5,
    -thickness * 0.25,
  );
  shape.bezierCurveTo(
    chord * 0.15,
    -thickness * 0.2,
    -chord * 0.28,
    -thickness * 0.35,
    -chord * 0.5,
    0,
  );
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: span,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.006,
    bevelSegments: 2,
    curveSegments: 12,
  });
  geo.center();
  geo.rotateY(Math.PI / 2);
  return geo;
}

function buildTireGeometry(radius: number, width: number): THREE.BufferGeometry {
  const profile = [
    new THREE.Vector2(radius * 0.68, -width * 0.44),
    new THREE.Vector2(radius * 0.87, -width * 0.49),
    new THREE.Vector2(radius * 0.96, -width * 0.46),
    new THREE.Vector2(radius, -width * 0.35),
    new THREE.Vector2(radius, width * 0.35),
    new THREE.Vector2(radius * 0.96, width * 0.46),
    new THREE.Vector2(radius * 0.87, width * 0.49),
    new THREE.Vector2(radius * 0.68, width * 0.44),
  ];
  const geo = new THREE.LatheGeometry(profile, 34);
  geo.rotateZ(Math.PI / 2);
  return geo;
}

function createSlottedRotorTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.fillStyle = '#7C8796';
  ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = '#3B424D';
  ctx.lineWidth = 2;
  for (let r = 24; r <= 56; r += 8) {
    ctx.beginPath();
    ctx.arc(64, 64, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.strokeStyle = '#252B33';
  ctx.lineWidth = 2.5;
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(64 + Math.cos(a) * 24, 64 + Math.sin(a) * 24);
    ctx.lineTo(64 + Math.cos(a + 0.25) * 58, 64 + Math.sin(a + 0.25) * 58);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function resolveClassProfile(spec: VehicleSpec) {
  switch (spec.vehicleClass) {
    case 'Compact Performance':
      return {
        widthScale: 0.94,
        heightScale: 1.12,
        lengthScale: 0.87,
        rideOffset: 0.02,
        wheelScale: 0.92,
        hoodScoop: false,
        rollCage: false,
        sharkFin: false,
        roofRack: false,
        blower: false,
        hatchbackTail: true,
        spareTire: false,
        rallyLights: false,
        evLightbar: false,
      };
    case 'Street Sports':
      return {
        widthScale: 0.98,
        heightScale: 1.02,
        lengthScale: 0.96,
        rideOffset: 0.0,
        wheelScale: 0.98,
        hoodScoop: true,
        rollCage: false,
        sharkFin: false,
        roofRack: false,
        blower: false,
        hatchbackTail: false,
        spareTire: false,
        rallyLights: false,
        evLightbar: false,
      };
    case 'Drift Spec':
      return {
        widthScale: 1.05,
        heightScale: 0.98,
        lengthScale: 0.97,
        rideOffset: -0.02,
        wheelScale: 0.98,
        hoodScoop: true,
        rollCage: true,
        sharkFin: false,
        roofRack: false,
        blower: false,
        hatchbackTail: false,
        spareTire: false,
        rallyLights: false,
        evLightbar: false,
      };
    case 'Muscle':
      return {
        widthScale: 1.07,
        heightScale: 1.08,
        lengthScale: 1.03,
        rideOffset: 0.02,
        wheelScale: 1.03,
        hoodScoop: false,
        rollCage: false,
        sharkFin: false,
        roofRack: false,
        blower: true,
        hatchbackTail: false,
        spareTire: false,
        rallyLights: false,
        evLightbar: false,
      };
    case 'Rally':
      return {
        widthScale: 1.01,
        heightScale: 1.14,
        lengthScale: 0.94,
        rideOffset: 0.06,
        wheelScale: 1.04,
        hoodScoop: true,
        rollCage: true,
        sharkFin: false,
        roofRack: false,
        blower: false,
        hatchbackTail: true,
        spareTire: false,
        rallyLights: true,
        evLightbar: false,
      };
    case 'Off-Road Buggy':
      return {
        widthScale: 1.08,
        heightScale: 1.12,
        lengthScale: 0.92,
        rideOffset: 0.14,
        wheelScale: 1.18,
        hoodScoop: false,
        rollCage: true,
        sharkFin: false,
        roofRack: true,
        blower: false,
        hatchbackTail: false,
        spareTire: true,
        rallyLights: true,
        evLightbar: false,
      };
    case 'Performance SUV':
      return {
        widthScale: 1.09,
        heightScale: 1.28,
        lengthScale: 1.02,
        rideOffset: 0.12,
        wheelScale: 1.14,
        hoodScoop: false,
        rollCage: false,
        sharkFin: false,
        roofRack: true,
        blower: false,
        hatchbackTail: true,
        spareTire: false,
        rallyLights: false,
        evLightbar: false,
      };
    case 'Grand Tourer':
      return {
        widthScale: 1.01,
        heightScale: 1.02,
        lengthScale: 1.04,
        rideOffset: 0.0,
        wheelScale: 1.0,
        hoodScoop: false,
        rollCage: false,
        sharkFin: false,
        roofRack: false,
        blower: false,
        hatchbackTail: false,
        spareTire: false,
        rallyLights: false,
        evLightbar: false,
      };
    case 'Track Special':
    case 'Track Supercar':
      return {
        widthScale: 1.04,
        heightScale: 0.94,
        lengthScale: 1.03,
        rideOffset: -0.02,
        wheelScale: 1.01,
        hoodScoop: false,
        rollCage: false,
        sharkFin: true,
        roofRack: false,
        blower: false,
        hatchbackTail: false,
        spareTire: false,
        rallyLights: false,
        evLightbar: false,
      };
    case 'Electric Racer':
      return {
        widthScale: 1.01,
        heightScale: 0.96,
        lengthScale: 1.0,
        rideOffset: -0.01,
        wheelScale: 1.0,
        hoodScoop: false,
        rollCage: false,
        sharkFin: true,
        roofRack: false,
        blower: false,
        hatchbackTail: false,
        spareTire: false,
        rallyLights: false,
        evLightbar: true,
      };
    case 'Hypercar':
    default:
      return {
        widthScale: 1.0,
        heightScale: 1.0,
        lengthScale: 1.0,
        rideOffset: 0.0,
        wheelScale: 1.0,
        hoodScoop: false,
        rollCage: false,
        sharkFin: false,
        roofRack: false,
        blower: false,
        hatchbackTail: false,
        spareTire: false,
        rallyLights: false,
        evLightbar: false,
      };
  }
}

function resolveSilhouetteStations(spec: VehicleSpec): {
  hullStations: HullStation[];
  roofStations: { z: number; hw: number; yEdge: number; yPeak: number }[];
} {
  const cls = spec.vehicleClass;
  if (cls === 'Compact Performance' || cls === 'Rally' || cls === 'Performance SUV') {
    // Upright hatchback / SUV silhouette with high tall greenhouse & steep rear tailgate
    const tallRearY = cls === 'Performance SUV' ? 0.96 : 0.89;
    return {
      hullStations: [
        { z: -2.22, wBot: 0.68, wMid: 0.72, wBelt: 0.68, wCrest: 0.56, wDeck: 0.34, yBot: 0.16, yMid: 0.30, yBelt: 0.44, yCrest: 0.47, yDeck: 0.45, yCenter: 0.44 },
        { z: -1.98, wBot: 0.88, wMid: 0.92, wBelt: 0.88, wCrest: 0.72, wDeck: 0.46, yBot: 0.14, yMid: 0.34, yBelt: 0.52, yCrest: 0.56, yDeck: 0.54, yCenter: 0.53 },
        { z: -1.62, wBot: 0.95, wMid: 0.98, wBelt: 0.95, wCrest: 0.78, wDeck: 0.50, yBot: 0.14, yMid: 0.44, yBelt: 0.66, yCrest: 0.70, yDeck: 0.66, yCenter: 0.66 },
        { z: -1.24, wBot: 0.97, wMid: 1.00, wBelt: 0.97, wCrest: 0.78, wDeck: 0.52, yBot: 0.14, yMid: 0.48, yBelt: 0.72, yCrest: 0.75, yDeck: 0.71, yCenter: 0.72 },
        { z: -0.78, wBot: 0.94, wMid: 0.92, wBelt: 0.95, wCrest: 0.76, wDeck: 0.62, yBot: 0.14, yMid: 0.42, yBelt: 0.73, yCrest: 0.75, yDeck: 0.22, yCenter: 0.22 },
        { z: -0.18, wBot: 0.93, wMid: 0.88, wBelt: 0.94, wCrest: 0.75, wDeck: 0.62, yBot: 0.14, yMid: 0.40, yBelt: 0.74, yCrest: 0.76, yDeck: 0.22, yCenter: 0.22 },
        { z: 0.52, wBot: 0.95, wMid: 0.92, wBelt: 0.96, wCrest: 0.76, wDeck: 0.60, yBot: 0.14, yMid: 0.44, yBelt: 0.78, yCrest: 0.80, yDeck: 0.36, yCenter: 0.35 },
        { z: 1.14, wBot: 0.99, wMid: 1.02, wBelt: 0.99, wCrest: 0.78, wDeck: 0.54, yBot: 0.15, yMid: 0.50, yBelt: 0.82, yCrest: 0.85, yDeck: 0.78, yCenter: 0.79 },
        { z: 1.66, wBot: 0.96, wMid: 0.98, wBelt: 0.95, wCrest: 0.75, wDeck: 0.52, yBot: 0.18, yMid: 0.48, yBelt: 0.82, yCrest: 0.84, yDeck: 0.80, yCenter: 0.81 },
        { z: 2.08, wBot: 0.86, wMid: 0.89, wBelt: 0.85, wCrest: 0.68, wDeck: 0.48, yBot: 0.26, yMid: 0.46, yBelt: 0.80, yCrest: 0.82, yDeck: 0.78, yCenter: 0.79 },
      ],
      roofStations: [
        { z: -0.34, hw: 0.56, yEdge: 1.05, yPeak: 1.11 },
        { z: 0.15, hw: 0.58, yEdge: 1.08, yPeak: 1.14 },
        { z: 0.78, hw: 0.58, yEdge: 1.07, yPeak: 1.12 },
        { z: 1.38, hw: 0.58, yEdge: 1.03, yPeak: 1.07 },
        { z: 1.88, hw: 0.58, yEdge: tallRearY, yPeak: tallRearY + 0.03 },
      ],
    };
  }

  if (cls === 'Muscle' || cls === 'Grand Tourer') {
    // Long muscular front hood, tall beltline, sculpted fastback rear deck
    return {
      hullStations: [
        { z: -2.38, wBot: 0.74, wMid: 0.79, wBelt: 0.76, wCrest: 0.62, wDeck: 0.36, yBot: 0.14, yMid: 0.28, yBelt: 0.42, yCrest: 0.46, yDeck: 0.44, yCenter: 0.44 },
        { z: -2.06, wBot: 0.94, wMid: 0.98, wBelt: 0.96, wCrest: 0.78, wDeck: 0.44, yBot: 0.12, yMid: 0.34, yBelt: 0.56, yCrest: 0.62, yDeck: 0.58, yCenter: 0.59 },
        { z: -1.56, wBot: 0.99, wMid: 1.03, wBelt: 1.01, wCrest: 0.82, wDeck: 0.48, yBot: 0.12, yMid: 0.44, yBelt: 0.70, yCrest: 0.74, yDeck: 0.68, yCenter: 0.70 },
        { z: -0.96, wBot: 0.98, wMid: 1.00, wBelt: 0.99, wCrest: 0.80, wDeck: 0.50, yBot: 0.12, yMid: 0.44, yBelt: 0.74, yCrest: 0.76, yDeck: 0.70, yCenter: 0.72 },
        { z: -0.52, wBot: 0.96, wMid: 0.92, wBelt: 0.96, wCrest: 0.76, wDeck: 0.62, yBot: 0.12, yMid: 0.38, yBelt: 0.74, yCrest: 0.76, yDeck: 0.20, yCenter: 0.20 },
        { z: 0.22, wBot: 0.95, wMid: 0.88, wBelt: 0.96, wCrest: 0.76, wDeck: 0.62, yBot: 0.12, yMid: 0.38, yBelt: 0.76, yCrest: 0.78, yDeck: 0.20, yCenter: 0.20 },
        { z: 0.88, wBot: 1.02, wMid: 1.06, wBelt: 1.05, wCrest: 0.82, wDeck: 0.56, yBot: 0.12, yMid: 0.46, yBelt: 0.84, yCrest: 0.88, yDeck: 0.74, yCenter: 0.75 },
        { z: 1.44, wBot: 1.04, wMid: 1.08, wBelt: 1.05, wCrest: 0.80, wDeck: 0.52, yBot: 0.13, yMid: 0.50, yBelt: 0.86, yCrest: 0.88, yDeck: 0.78, yCenter: 0.79 },
        { z: 2.02, wBot: 0.94, wMid: 0.97, wBelt: 0.94, wCrest: 0.74, wDeck: 0.48, yBot: 0.22, yMid: 0.48, yBelt: 0.82, yCrest: 0.84, yDeck: 0.77, yCenter: 0.78 },
        { z: 2.26, wBot: 0.86, wMid: 0.89, wBelt: 0.86, wCrest: 0.68, wDeck: 0.44, yBot: 0.30, yMid: 0.48, yBelt: 0.78, yCrest: 0.79, yDeck: 0.75, yCenter: 0.76 },
      ],
      roofStations: [
        { z: -0.18, hw: 0.54, yEdge: 1.02, yPeak: 1.07 },
        { z: 0.28, hw: 0.55, yEdge: 1.05, yPeak: 1.09 },
        { z: 0.78, hw: 0.57, yEdge: 1.00, yPeak: 1.04 },
        { z: 1.34, hw: 0.61, yEdge: 0.90, yPeak: 0.93 },
        { z: 1.78, hw: 0.64, yEdge: 0.83, yPeak: 0.85 },
      ],
    };
  }

  if (cls === 'Off-Road Buggy') {
    // Tapered dune-buggy nose & exposed rear-engine chassis tub
    return {
      hullStations: [
        { z: -2.14, wBot: 0.42, wMid: 0.46, wBelt: 0.42, wCrest: 0.34, wDeck: 0.22, yBot: 0.24, yMid: 0.34, yBelt: 0.42, yCrest: 0.45, yDeck: 0.43, yCenter: 0.43 },
        { z: -1.70, wBot: 0.62, wMid: 0.68, wBelt: 0.64, wCrest: 0.50, wDeck: 0.34, yBot: 0.22, yMid: 0.38, yBelt: 0.52, yCrest: 0.56, yDeck: 0.54, yCenter: 0.54 },
        { z: -1.10, wBot: 0.78, wMid: 0.84, wBelt: 0.80, wCrest: 0.62, wDeck: 0.44, yBot: 0.20, yMid: 0.42, yBelt: 0.62, yCrest: 0.66, yDeck: 0.62, yCenter: 0.62 },
        { z: -0.45, wBot: 0.82, wMid: 0.78, wBelt: 0.82, wCrest: 0.66, wDeck: 0.54, yBot: 0.20, yMid: 0.40, yBelt: 0.64, yCrest: 0.67, yDeck: 0.22, yCenter: 0.22 },
        { z: 0.35, wBot: 0.84, wMid: 0.80, wBelt: 0.84, wCrest: 0.66, wDeck: 0.54, yBot: 0.20, yMid: 0.42, yBelt: 0.66, yCrest: 0.69, yDeck: 0.22, yCenter: 0.22 },
        { z: 1.05, wBot: 0.82, wMid: 0.86, wBelt: 0.82, wCrest: 0.64, wDeck: 0.42, yBot: 0.22, yMid: 0.46, yBelt: 0.72, yCrest: 0.75, yDeck: 0.68, yCenter: 0.69 },
        { z: 1.65, wBot: 0.72, wMid: 0.76, wBelt: 0.72, wCrest: 0.56, wDeck: 0.38, yBot: 0.26, yMid: 0.46, yBelt: 0.68, yCrest: 0.70, yDeck: 0.66, yCenter: 0.66 },
        { z: 2.04, wBot: 0.58, wMid: 0.60, wBelt: 0.56, wCrest: 0.44, wDeck: 0.30, yBot: 0.32, yMid: 0.46, yBelt: 0.62, yCrest: 0.64, yDeck: 0.60, yCenter: 0.60 },
      ],
      roofStations: [
        { z: -0.30, hw: 0.50, yEdge: 1.04, yPeak: 1.09 },
        { z: 0.15, hw: 0.52, yEdge: 1.07, yPeak: 1.12 },
        { z: 0.65, hw: 0.52, yEdge: 1.02, yPeak: 1.06 },
        { z: 1.15, hw: 0.50, yEdge: 0.90, yPeak: 0.93 },
      ],
    };
  }

  // Hypercar / Track Prototype / Street Coupe / Drift / Electric wedge silhouette
  return {
    hullStations: [
      { z: -2.36, wBot: 0.56, wMid: 0.58, wBelt: 0.52, wCrest: 0.38, wDeck: 0.22, yBot: 0.14, yMid: 0.23, yBelt: 0.30, yCrest: 0.32, yDeck: 0.29, yCenter: 0.28 },
      { z: -2.20, wBot: 0.83, wMid: 0.87, wBelt: 0.82, wCrest: 0.62, wDeck: 0.32, yBot: 0.11, yMid: 0.27, yBelt: 0.40, yCrest: 0.43, yDeck: 0.36, yCenter: 0.34 },
      { z: -1.94, wBot: 0.94, wMid: 0.99, wBelt: 0.94, wCrest: 0.71, wDeck: 0.36, yBot: 0.11, yMid: 0.34, yBelt: 0.54, yCrest: 0.59, yDeck: 0.47, yCenter: 0.45 },
      { z: -1.64, wBot: 1.00, wMid: 1.04, wBelt: 1.01, wCrest: 0.75, wDeck: 0.39, yBot: 0.11, yMid: 0.44, yBelt: 0.69, yCrest: 0.74, yDeck: 0.56, yCenter: 0.55 },
      { z: -1.36, wBot: 1.03, wMid: 1.07, wBelt: 1.04, wCrest: 0.77, wDeck: 0.41, yBot: 0.11, yMid: 0.48, yBelt: 0.75, yCrest: 0.80, yDeck: 0.63, yCenter: 0.63 },
      { z: -1.04, wBot: 0.98, wMid: 0.98, wBelt: 0.98, wCrest: 0.75, wDeck: 0.44, yBot: 0.11, yMid: 0.42, yBelt: 0.72, yCrest: 0.75, yDeck: 0.67, yCenter: 0.68 },
      { z: -0.80, wBot: 0.93, wMid: 0.86, wBelt: 0.92, wCrest: 0.74, wDeck: 0.62, yBot: 0.11, yMid: 0.37, yBelt: 0.71, yCrest: 0.73, yDeck: 0.18, yCenter: 0.18 },
      { z: -0.28, wBot: 0.90, wMid: 0.73, wBelt: 0.89, wCrest: 0.73, wDeck: 0.62, yBot: 0.11, yMid: 0.35, yBelt: 0.71, yCrest: 0.73, yDeck: 0.18, yCenter: 0.18 },
      { z: 0.26,  wBot: 0.91, wMid: 0.72, wBelt: 0.90, wCrest: 0.73, wDeck: 0.62, yBot: 0.11, yMid: 0.36, yBelt: 0.73, yCrest: 0.75, yDeck: 0.18, yCenter: 0.18 },
      { z: 0.64,  wBot: 0.96, wMid: 0.88, wBelt: 0.98, wCrest: 0.75, wDeck: 0.58, yBot: 0.11, yMid: 0.41, yBelt: 0.78, yCrest: 0.80, yDeck: 0.58, yCenter: 0.56 },
      { z: 1.02,  wBot: 1.03, wMid: 1.08, wBelt: 1.05, wCrest: 0.77, wDeck: 0.50, yBot: 0.11, yMid: 0.47, yBelt: 0.84, yCrest: 0.87, yDeck: 0.70, yCenter: 0.71 },
      { z: 1.36,  wBot: 1.07, wMid: 1.11, wBelt: 1.08, wCrest: 0.77, wDeck: 0.48, yBot: 0.12, yMid: 0.52, yBelt: 0.86, yCrest: 0.89, yDeck: 0.72, yCenter: 0.73 },
      { z: 1.82,  wBot: 1.00, wMid: 1.04, wBelt: 1.00, wCrest: 0.73, wDeck: 0.46, yBot: 0.14, yMid: 0.47, yBelt: 0.82, yCrest: 0.84, yDeck: 0.73, yCenter: 0.74 },
      { z: 2.16,  wBot: 0.88, wMid: 0.91, wBelt: 0.88, wCrest: 0.66, wDeck: 0.43, yBot: 0.24, yMid: 0.46, yBelt: 0.77, yCrest: 0.79, yDeck: 0.73, yCenter: 0.74 },
      { z: 2.28,  wBot: 0.81, wMid: 0.84, wBelt: 0.81, wCrest: 0.62, wDeck: 0.39, yBot: 0.31, yMid: 0.46, yBelt: 0.74, yCrest: 0.75, yDeck: 0.72, yCenter: 0.73 },
    ],
    roofStations: [
      { z: -0.26, hw: 0.50, yEdge: 1.01, yPeak: 1.06 },
      { z: 0.04, hw: 0.51, yEdge: 1.06, yPeak: 1.10 },
      { z: 0.38, hw: 0.52, yEdge: 1.04, yPeak: 1.08 },
      { z: 0.76, hw: 0.55, yEdge: 0.96, yPeak: 1.00 },
      { z: 1.24, hw: 0.60, yEdge: 0.87, yPeak: 0.90 },
      { z: 1.66, hw: 0.64, yEdge: 0.81, yPeak: 0.83 },
    ],
  };
}

export function buildVortexXShowcaseModel(
  spec: VehicleSpec,
  customization: VehicleCustomization,
  carbonTex: THREE.Texture,
  treadTex: THREE.Texture,
  assetManager?: AssetManager,
  racingNumber?: string,
): VortexXRig {
  const root = new THREE.Group();
  root.name = `Vehicle_${spec.id}`;
  const classProfile = resolveClassProfile(spec);

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const ownedTextures: THREE.Texture[] = [];
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  // Next-gen Automotive Paint, Carbon Fiber Twill & Optical Glass
  const paintRig = assetManager ? createAutomotivePaintMaterial(assetManager, customization) : null;
  const paintMat = trackMat(
    paintRig
      ? paintRig.material
      : new THREE.MeshPhysicalMaterial({
          color: customization.paintColor,
          metalness:
            customization.finish === 'satin' ? 0.42 : customization.finish === 'pearl' ? 0.65 : 0.82,
          roughness:
            customization.finish === 'satin' ? 0.42 : customization.finish === 'pearl' ? 0.14 : 0.18,
          clearcoat: customization.finish === 'satin' ? 0.18 : 1.0,
          clearcoatRoughness: customization.finish === 'satin' ? 0.4 : 0.05,
          iridescence: customization.finish === 'pearl' ? 0.72 : 0.0,
          iridescenceIOR: 1.38,
        }),
  );

  const carbonMat = trackMat(
    assetManager
      ? createCarbonFiberMaterial(assetManager)
      : new THREE.MeshStandardMaterial({
          color: '#FFFFFF',
          map: carbonTex,
          roughness: 0.42,
          metalness: 0.24,
          envMapIntensity: 0.78,
        }),
  );

  const grilleMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#070A0F',
      roughness: 0.64,
      metalness: 0.48,
    }),
  );

  const diffuserMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#0B0F16',
      roughness: 0.78,
      metalness: 0.14,
      envMapIntensity: 0.35,
    }),
  );

  const glassRig = assetManager ? createAutomotiveGlassMaterial(assetManager) : null;
  const glassMat = trackMat(
    glassRig
      ? glassRig.material
      : new THREE.MeshPhysicalMaterial({
          color: '#050912',
          metalness: 0.18,
          roughness: 0.04,
          clearcoat: 1.0,
          transparent: true,
          opacity: 0.74,
          depthWrite: false,
        }),
  );

  const rubberMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#FFFFFF',
      map: treadTex,
      roughness: 0.84,
      metalness: 0.06,
    }),
  );

  const wheelMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: customization.wheelColor,
      metalness: 0.94,
      roughness: 0.15,
      envMapIntensity: 1.25,
    }),
  );

  const rotorTex = assetManager
    ? assetManager.getOrCreateCanvasTexture('slotted_brake_rotor', 128, 128, (ctx) => {
        ctx.fillStyle = '#7C8796';
        ctx.fillRect(0, 0, 128, 128);
        ctx.strokeStyle = '#3B424D';
        ctx.lineWidth = 2;
        for (let r = 24; r <= 56; r += 8) {
          ctx.beginPath();
          ctx.arc(64, 64, r, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.strokeStyle = '#252B33';
        ctx.lineWidth = 2.5;
        for (let i = 0; i < 16; i++) {
          const a = (i / 16) * Math.PI * 2;
          ctx.beginPath();
          ctx.moveTo(64 + Math.cos(a) * 24, 64 + Math.sin(a) * 24);
          ctx.lineTo(64 + Math.cos(a + 0.25) * 58, 64 + Math.sin(a + 0.25) * 58);
          ctx.stroke();
        }
      })
    : createSlottedRotorTexture();
  if (rotorTex && !assetManager) ownedTextures.push(rotorTex);
  const rotorMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#9BA6B5',
      map: rotorTex ?? null,
      metalness: 0.88,
      roughness: 0.24,
      emissive: '#FF4500',
      emissiveIntensity: 0.0,
    }),
  );

  const caliperMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: customization.caliperColor,
      metalness: 0.48,
      roughness: 0.24,
    }),
  );

  const headlightMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#E6FBFF',
      emissive: spec.accentColor,
      emissiveIntensity: 2.5,
      roughness: 0.08,
    }),
  );

  const taillightMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#991B1B',
      emissive: '#FF2A3B',
      emissiveIntensity: 2.2,
      roughness: 0.1,
    }),
  );

  // Heat-discolored titanium exhaust shrouds + inner thermal glow bore
  const titaniumMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: '#B8C4D8',
      metalness: 0.94,
      roughness: 0.18,
      iridescence: 0.55,
      iridescenceIOR: 1.45,
    }),
  );

  const exhaustGlowMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#1A1512',
      emissive: '#FF6A2B',
      emissiveIntensity: 0.12,
      roughness: 0.5,
      metalness: 0.5,
    }),
  );

  const leatherMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#11151D',
      roughness: 0.82,
      metalness: 0.08,
    }),
  );

  const frontZ = -1.36 * classProfile.lengthScale;
  const rearZ = 1.36 * classProfile.lengthScale;
  const halfTrack = 0.895 * classProfile.widthScale;
  const frontR = 0.355 * classProfile.wheelScale;
  const frontW = 0.275 * Math.max(0.95, classProfile.widthScale);
  const rearR = 0.38 * classProfile.wheelScale;
  const rearW = 0.345 * Math.max(0.95, classProfile.widthScale);

  const secondaryMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: customization.secondaryColor ?? spec.accentColor,
      metalness: 0.72,
      roughness: 0.22,
      clearcoat: 0.85,
    }),
  );

  // 1. Primary Sculpted Chassis Hull + Roof + Class Silhouette Scaling
  const chassisGroup = new THREE.Group();
  chassisGroup.name = 'ChassisSilhouette';
  chassisGroup.scale.set(classProfile.widthScale, classProfile.heightScale, classProfile.lengthScale);
  chassisGroup.position.y = classProfile.rideOffset;

  const bodyGroup = new THREE.Group();
  bodyGroup.name = 'Body';

  const { hullStations, roofStations } = resolveSilhouetteStations(spec);

  const hullMesh = new THREE.Mesh(
    trackGeo(buildVortexXHullGeometry(hullStations, frontZ, rearZ, frontR, rearR)),
    paintMat,
  );
  hullMesh.castShadow = true;
  hullMesh.receiveShadow = true;
  bodyGroup.add(hullMesh);

  // Roof Canopy Spine
  const roofRings: [number, number, number][][] = roofStations.map((s) => [
    [-s.hw, s.yEdge, s.z],
    [-s.hw * 0.52, s.yPeak - 0.008, s.z],
    [0, s.yPeak, s.z],
    [s.hw * 0.52, s.yPeak - 0.008, s.z],
    [s.hw, s.yEdge, s.z],
  ]);
  const roofMesh = new THREE.Mesh(trackGeo(buildLoftedSurface(roofRings)), paintMat);
  roofMesh.castShadow = true;
  bodyGroup.add(roofMesh);

  // Undertray Pan & Solid Wheel-Well Arch Liners
  const undertray = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.74, 0.036, 3.84)), carbonMat);
  undertray.position.set(0, 0.088, -0.14);
  bodyGroup.add(undertray);

  const wellConfigs = [
    { x: -halfTrack + 0.03, y: frontR, z: frontZ, r: frontR + 0.036, w: frontW + 0.12 },
    { x: halfTrack - 0.03, y: frontR, z: frontZ, r: frontR + 0.036, w: frontW + 0.12 },
    { x: -halfTrack + 0.02, y: rearR, z: rearZ, r: rearR + 0.036, w: rearW + 0.12 },
    { x: halfTrack - 0.02, y: rearR, z: rearZ, r: rearR + 0.036, w: rearW + 0.12 },
  ];
  for (const ww of wellConfigs) {
    const archShape = new THREE.Shape();
    archShape.absarc(0, 0, ww.r + 0.028, 0, Math.PI, false);
    archShape.absarc(0, 0, ww.r, Math.PI, 0, true);
    archShape.closePath();
    const archGeo = trackGeo(
      new THREE.ExtrudeGeometry(archShape, { depth: ww.w, bevelEnabled: false, curveSegments: 20 }),
    );
    archGeo.center();
    archGeo.rotateY(Math.PI / 2);
    const liner = new THREE.Mesh(archGeo, grilleMat);
    liner.position.set(ww.x, ww.y + ww.r * 0.48, ww.z);
    bodyGroup.add(liner);

    const backGeo = trackGeo(
      new THREE.CircleGeometry(ww.r - 0.01, 20).rotateY(ww.x < 0 ? -Math.PI / 2 : Math.PI / 2),
    );
    const back = new THREE.Mesh(backGeo, grilleMat);
    back.position.set(ww.x + (ww.x < 0 ? 0.17 : -0.17), ww.y, ww.z);
    bodyGroup.add(back);
  }

  for (const s of [-1, 1] as const) {
    const hoodVent = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.18, 0.018, 0.34)), grilleMat);
    hoodVent.position.set(s * 0.25, 0.56, -1.60);
    hoodVent.rotation.x = 0.22;
    hoodVent.rotation.z = s * -0.10;
    bodyGroup.add(hoodVent);

    const aPillar = new THREE.Mesh(
      trackGeo(
        new THREE.TubeGeometry(
          new THREE.CatmullRomCurve3([
            new THREE.Vector3(s * 0.72, 0.70, -0.90),
            new THREE.Vector3(s * 0.57, 0.89, -0.54),
            new THREE.Vector3(s * 0.50, 1.02, -0.22),
          ]),
          10,
          0.022,
          8,
          false,
        ),
      ),
      carbonMat,
    );
    bodyGroup.add(aPillar);

    const buttress = new THREE.Mesh(
      trackGeo(
        new THREE.TubeGeometry(
          new THREE.CatmullRomCurve3([
            new THREE.Vector3(s * 0.52, 1.02, 0.36),
            new THREE.Vector3(s * 0.62, 0.94, 0.96),
            new THREE.Vector3(s * 0.72, 0.84, 1.56),
          ]),
          10,
          0.045,
          8,
          false,
        ),
      ),
      paintMat,
    );
    buttress.scale.set(0.85, 0.55, 1);
    bodyGroup.add(buttress);

    // Sculpted aerodynamic mirror stem & teardrop nacelle
    const mirrorGroup = new THREE.Group();
    mirrorGroup.position.set(s * 0.84, 0.72, -0.54);
    const arm = new THREE.Mesh(
      trackGeo(
        new THREE.TubeGeometry(
          new THREE.CatmullRomCurve3([
            new THREE.Vector3(0, 0, 0),
            new THREE.Vector3(s * 0.08, 0.025, 0.02),
            new THREE.Vector3(s * 0.13, 0.04, 0.04),
          ]),
          8,
          0.015,
          8,
          false,
        ),
      ),
      carbonMat,
    );
    mirrorGroup.add(arm);

    const mirrorGeo = trackGeo(
      new THREE.LatheGeometry(
        [
          new THREE.Vector2(0.001, -0.075),
          new THREE.Vector2(0.036, -0.04),
          new THREE.Vector2(0.048, 0.015),
          new THREE.Vector2(0.044, 0.055),
          new THREE.Vector2(0.024, 0.065),
          new THREE.Vector2(0.001, 0.065),
        ],
        14,
      ),
    );
    mirrorGeo.rotateX(Math.PI / 2);
    mirrorGeo.scale(1.45, 0.76, 1.0);
    const mirrorCap = new THREE.Mesh(mirrorGeo, carbonMat);
    mirrorCap.position.set(s * 0.145, 0.045, 0.045);
    mirrorCap.rotation.y = s * -0.14;
    mirrorGroup.add(mirrorCap);
    bodyGroup.add(mirrorGroup);
  }
  chassisGroup.add(bodyGroup);

  // 2. Canopy Glass
  const canopyStations = [
    { z: -0.94, hwBot: 0.72, hwTop: 0.58, yBot: 0.67, yTop: 0.69 },
    { z: -0.56, hwBot: 0.71, hwTop: 0.54, yBot: 0.68, yTop: 0.87 },
    { z: -0.22, hwBot: 0.70, hwTop: 0.50, yBot: 0.69, yTop: 1.01 },
    { z: 0.14, hwBot: 0.71, hwTop: 0.51, yBot: 0.70, yTop: 1.06 },
    { z: 0.54, hwBot: 0.72, hwTop: 0.52, yBot: 0.73, yTop: 1.00 },
    { z: 1.02, hwBot: 0.70, hwTop: 0.54, yBot: 0.77, yTop: 0.89 },
    { z: 1.56, hwBot: 0.68, hwTop: 0.56, yBot: 0.78, yTop: 0.82 },
  ];
  const canopyRings: [number, number, number][][] = canopyStations.map((s) => [
    [-s.hwBot, s.yBot, s.z],
    [-s.hwTop, s.yTop, s.z],
    [-s.hwTop * 0.48, s.yTop + 0.024, s.z],
    [0, s.yTop + 0.032, s.z],
    [s.hwTop * 0.48, s.yTop + 0.024, s.z],
    [s.hwTop, s.yTop, s.z],
    [s.hwBot, s.yBot, s.z],
  ]);
  const glassMesh = new THREE.Mesh(trackGeo(buildLoftedSurface(canopyRings)), glassMat);
  glassMesh.name = 'CanopyGlass';
  glassMesh.renderOrder = 2;
  chassisGroup.add(glassMesh);

  // 3. Minimal Cockpit Silhouette
  const interior = new THREE.Group();
  interior.name = 'Interior';
  interior.position.set(0, 0.22, -0.04);
  const cockpitFloor = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.36, 0.04, 1.38)), leatherMat);
  interior.add(cockpitFloor);
  for (const sx of [-0.34, 0.34]) {
    const seatBack = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.38, 0.56, 0.10)), leatherMat);
    seatBack.position.set(sx, 0.36, 0.28);
    seatBack.rotation.x = -0.22;
    interior.add(seatBack);
  }
  const wheelRim = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.12, 0.017, 10, 22)), leatherMat);
  wheelRim.position.set(-0.34, 0.42, -0.22);
  wheelRim.rotation.x = 0.32;
  interior.add(wheelRim);
  chassisGroup.add(interior);

  // 4. Mid-Engine Louvered Carbon Deck
  const engineDeck = new THREE.Group();
  engineDeck.name = 'EngineDeck';
  for (let l = 0; l < 5; l++) {
    const slat = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.74 - l * 0.03, 0.018, 0.085)),
      carbonMat,
    );
    slat.position.set(0, 0.81 - l * 0.015, 0.96 + l * 0.20);
    slat.rotation.x = -0.18;
    engineDeck.add(slat);
  }
  chassisGroup.add(engineDeck);

  // 5. Front Grille, Corner Air Ducts & Contoured Splitter
  const frontAero = new THREE.Group();
  frontAero.name = 'FrontAero';
  const centerGrille = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.84, 0.14, 0.08)), grilleMat);
  centerGrille.position.set(0, 0.21, -2.31);
  centerGrille.rotation.x = 0.12;
  frontAero.add(centerGrille);
  for (let gx = -0.32; gx <= 0.321; gx += 0.16) {
    const vane = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.018, 0.14, 0.09)), carbonMat);
    vane.position.set(gx, 0.21, -2.32);
    vane.rotation.x = 0.12;
    frontAero.add(vane);
  }
  for (const s of [-1, 1] as const) {
    const duct = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.30, 0.12, 0.11)), grilleMat);
    duct.position.set(s * 0.64, 0.22, -2.20);
    duct.rotation.y = s * -0.30;
    frontAero.add(duct);
  }

  const spShape = new THREE.Shape();
  spShape.moveTo(-0.88, 0);
  spShape.quadraticCurveTo(-0.86, -0.34, -0.56, -0.43);
  spShape.quadraticCurveTo(0, -0.47, 0.56, -0.43);
  spShape.quadraticCurveTo(0.86, -0.34, 0.88, 0);
  spShape.closePath();
  const spGeo = trackGeo(new THREE.ExtrudeGeometry(spShape, { depth: 0.024, bevelEnabled: false }));
  spGeo.rotateX(Math.PI / 2);
  const splitterMesh = new THREE.Mesh(spGeo, carbonMat);
  splitterMesh.position.set(0, 0.112, -1.94);
  frontAero.add(splitterMesh);
  chassisGroup.add(frontAero);

  // 6. Narrow Flush LED Headlight Signatures + Projector Optics
  const headlights = new THREE.Group();
  headlights.name = 'Headlights';
  for (const s of [-1, 1] as const) {
    const hl = new THREE.Group();
    hl.position.set(s * 0.64, 0.352, -2.18);
    hl.rotation.y = s * 0.28;
    hl.rotation.x = 0.28;
    hl.rotation.z = s * -0.10;

    hl.add(new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.24, 0.032, 0.062)), carbonMat));
    const drl = new THREE.Mesh(
      trackGeo(new THREE.CapsuleGeometry(0.0055, 0.21, 3, 6).rotateZ(Math.PI / 2)),
      headlightMat,
    );
    drl.position.set(0, 0.008, -0.030);
    hl.add(drl);
    for (const px of [-0.045, 0.025]) {
      const proj = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.012, 0.014, 0.020, 12).rotateX(Math.PI / 2)),
        headlightMat,
      );
      proj.position.set(s * px, -0.004, -0.028);
      hl.add(proj);
    }
    headlights.add(hl);
  }
  chassisGroup.add(headlights);

  // 7. Side Intakes & Carbon Skirts
  const sideAero = new THREE.Group();
  sideAero.name = 'SideAero';
  for (const s of [-1, 1] as const) {
    const intake = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.06, 0.30, 0.30)), grilleMat);
    intake.position.set(s * 0.87, 0.48, 0.62);
    intake.rotation.y = s * -0.18;
    sideAero.add(intake);

    const skirt = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.095, 0.026, 1.80)), carbonMat);
    skirt.position.set(s * 0.89, 0.102, -0.02);
    sideAero.add(skirt);

    const winglet = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.020, 0.13, 0.20)), carbonMat);
    winglet.position.set(s * 0.94, 0.155, 0.80);
    winglet.rotation.x = 0.22;
    sideAero.add(winglet);
  }
  chassisGroup.add(sideAero);

  // 7B. Class-Specific Sculptural Accessories & Customization Parts (Stripes, Bodykit, Blower, Roof Rack, Shark Fin)
  const stripeCenterGroup = new THREE.Group();
  const singleStripe = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.24, 0.014, 3.6)), secondaryMat);
  singleStripe.position.set(0, 0.76, -0.1);
  stripeCenterGroup.add(singleStripe);
  bodyGroup.add(stripeCenterGroup);

  const stripeDualGroup = new THREE.Group();
  for (const sx of [-0.15, 0.15]) {
    const dual = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.11, 0.014, 3.6)), secondaryMat);
    dual.position.set(sx, 0.76, -0.1);
    stripeDualGroup.add(dual);
  }
  bodyGroup.add(stripeDualGroup);

  const stripeSideGroup = new THREE.Group();
  for (const s of [-1, 1] as const) {
    const sideStr = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.025, 0.11, 2.9)), secondaryMat);
    sideStr.position.set(s * 0.94, 0.48, 0.02);
    stripeSideGroup.add(sideStr);
  }
  bodyGroup.add(stripeSideGroup);

  const streetKitGroup = new THREE.Group();
  const streetLip = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.78, 0.032, 0.20)), carbonMat);
  streetLip.position.set(0, 0.09, -2.32);
  streetKitGroup.add(streetLip);
  bodyGroup.add(streetKitGroup);

  const trackKitGroup = new THREE.Group();
  for (const s of [-1, 1] as const) {
    const canard = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.16, 0.024, 0.28)), carbonMat);
    canard.position.set(s * 0.96, 0.22, -2.14);
    canard.rotation.z = s * 0.25;
    trackKitGroup.add(canard);
  }
  const trackSplitter = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.94, 0.036, 0.26)), carbonMat);
  trackSplitter.position.set(0, 0.082, -2.36);
  trackKitGroup.add(trackSplitter);
  bodyGroup.add(trackKitGroup);

  const widebodyGroup = new THREE.Group();
  for (const wf of [
    [-1.06, frontR, -1.36],
    [1.06, frontR, -1.36],
    [-1.08, rearR, 1.36],
    [1.08, rearR, 1.36],
  ]) {
    const flare = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.10, 0.16, 0.76)), secondaryMat);
    flare.position.set(wf[0], wf[1] + 0.18, wf[2]);
    widebodyGroup.add(flare);
  }
  const frontLipExt = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.96, 0.036, 0.24)), carbonMat);
  frontLipExt.position.set(0, 0.08, -2.35);
  widebodyGroup.add(frontLipExt);
  bodyGroup.add(widebodyGroup);

  // Additional class-distinctive exterior silhouette hardware
  if (classProfile.spareTire) {
    const spare = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.28, 0.10, 10, 20)), rubberMat);
    spare.position.set(0, 0.96, 1.56);
    spare.rotation.x = 0.62;
    bodyGroup.add(spare);
  }
  if (classProfile.rallyLights) {
    for (const lx of [-0.34, -0.12, 0.12, 0.34]) {
      const fog = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.065, 0.065, 0.05, 12).rotateX(Math.PI / 2)), headlightMat);
      fog.position.set(lx, 0.42, -2.24);
      bodyGroup.add(fog);
    }
  }
  if (classProfile.evLightbar) {
    const evBar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.48, 0.032, 0.04)), headlightMat);
    evBar.position.set(0, 0.38, -2.30);
    bodyGroup.add(evBar);
  }

  // Visual Damage Overlays (revealed dynamically when integrity < 85%)
  const damageScuffMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: '#1E242D',
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    }),
  );
  const damageScuffsGroup = new THREE.Group();
  for (const [sx, sy, sz] of [
    [-0.92, 0.44, -1.65],
    [0.92, 0.46, 0.45],
    [0, 0.38, -2.28],
  ]) {
    const scuff = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.14, 0.12, 0.56)), damageScuffMat);
    scuff.position.set(sx, sy, sz);
    damageScuffsGroup.add(scuff);
  }
  damageScuffsGroup.visible = false;
  bodyGroup.add(damageScuffsGroup);

  const crackedWindshieldMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: '#DCE7F5',
      transparent: true,
      opacity: 0.42,
      wireframe: true,
      depthWrite: false,
    }),
  );
  const crackedWindshield = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(0.92, 0.52, 5, 4)),
    crackedWindshieldMat,
  );
  crackedWindshield.position.set(0, 0.88, -0.58);
  crackedWindshield.rotation.x = -0.95;
  crackedWindshield.visible = false;
  chassisGroup.add(crackedWindshield);

  if (classProfile.blower) {
    const blower = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.42, 0.15, 0.62)), titaniumMat);
    blower.position.set(0, 0.68, -1.35);
    bodyGroup.add(blower);
  } else if (classProfile.hoodScoop) {
    const scoop = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.38, 0.065, 0.48)), carbonMat);
    scoop.position.set(0, 0.63, -1.35);
    bodyGroup.add(scoop);
  }

  if (classProfile.sharkFin) {
    const fin = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.024, 0.20, 0.95)), carbonMat);
    fin.position.set(0, 1.05, 0.95);
    fin.rotation.x = -0.18;
    bodyGroup.add(fin);
  }

  if (classProfile.roofRack) {
    const rack = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.96, 0.05, 1.15)), grilleMat);
    rack.position.set(0, 1.13, 0.25);
    bodyGroup.add(rack);
    const lightBar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.84, 0.06, 0.08)), headlightMat);
    lightBar.position.set(0, 1.16, -0.28);
    bodyGroup.add(lightBar);
  }

  if (classProfile.rollCage) {
    for (const s of [-1, 1] as const) {
      const bar = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.024, 0.024, 1.35, 8)), secondaryMat);
      bar.rotation.x = Math.PI / 2;
      bar.position.set(s * 0.44, 0.98, 0.25);
      bodyGroup.add(bar);
    }
  }

  // 8. Rear Fascia, Flush Venturi Diffuser, Titanium Exhausts, Taillight & Active Swan-Neck Wing
  const rearAero = new THREE.Group();
  rearAero.name = 'RearAero';
  const fasciaBezel = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.48, 0.29, 0.08)), carbonMat);
  fasciaBezel.position.set(0, 0.52, 2.21);
  rearAero.add(fasciaBezel);
  const fasciaCore = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.34, 0.22, 0.07)), grilleMat);
  fasciaCore.position.set(0, 0.50, 2.23);
  rearAero.add(fasciaCore);

  const diffBase = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.40, 0.034, 0.48)), diffuserMat);
  diffBase.position.set(0, 0.18, 1.94);
  diffBase.rotation.x = -0.22;
  rearAero.add(diffBase);
  for (let i = 0; i < 6; i++) {
    const fin = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.018, 0.11, 0.44)), diffuserMat);
    fin.position.set(-0.60 + (i / 5) * 1.20, 0.16, 1.96);
    fin.rotation.x = -0.22;
    rearAero.add(fin);
  }

  const tailBarCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.78, 0.68, 2.235),
    new THREE.Vector3(-0.40, 0.705, 2.28),
    new THREE.Vector3(0, 0.71, 2.29),
    new THREE.Vector3(0.40, 0.705, 2.28),
    new THREE.Vector3(0.78, 0.68, 2.235),
  ]);
  rearAero.add(
    new THREE.Mesh(trackGeo(new THREE.TubeGeometry(tailBarCurve, 22, 0.013, 8, false)), taillightMat),
  );

  for (const ex of [-0.21, 0.21]) {
    const shroud = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.056, 0.062, 0.11, 10).rotateX(Math.PI / 2)),
      titaniumMat,
    );
    shroud.scale.set(1.42, 0.80, 1.0);
    shroud.position.set(ex, 0.45, 2.25);
    rearAero.add(shroud);
    const bore = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.044, 0.048, 0.12, 10).rotateX(Math.PI / 2)),
      exhaustGlowMat,
    );
    bore.scale.set(1.38, 0.76, 1.0);
    bore.position.set(ex, 0.45, 2.256);
    rearAero.add(bore);
  }

  // Swan-neck Spoiler with articulated active aero foil
  const spoiler = new THREE.Group();
  spoiler.name = 'Spoiler';
  spoiler.position.set(0, 0.80, 2.08);
  for (const s of [-1, 1] as const) {
    const pylon = new THREE.Mesh(
      trackGeo(
        new THREE.TubeGeometry(
          new THREE.CatmullRomCurve3([
            new THREE.Vector3(s * 0.36, -0.02, -0.10),
            new THREE.Vector3(s * 0.36, 0.16, 0.0),
            new THREE.Vector3(s * 0.36, 0.24, 0.08),
            new THREE.Vector3(s * 0.36, 0.20, 0.09),
          ]),
          10,
          0.017,
          6,
          false,
        ),
      ),
      carbonMat,
    );
    spoiler.add(pylon);
  }

  const activeWingGroup = new THREE.Group();
  activeWingGroup.name = 'ActiveAeroWing';
  activeWingGroup.position.set(0, 0.20, 0.08);

  const foil = new THREE.Mesh(trackGeo(buildNacaAirfoil(1.94, 0.29, 0.042)), carbonMat);
  foil.castShadow = true;
  activeWingGroup.add(foil);

  for (const s of [-1, 1] as const) {
    const epShape = new THREE.Shape();
    epShape.moveTo(-0.17, -0.08);
    epShape.lineTo(0.17, -0.06);
    epShape.quadraticCurveTo(0.19, 0.11, 0.08, 0.13);
    epShape.lineTo(-0.14, 0.10);
    epShape.closePath();
    const epGeo = trackGeo(
      new THREE.ExtrudeGeometry(epShape, {
        depth: 0.018,
        bevelEnabled: true,
        bevelThickness: 0.004,
        bevelSize: 0.004,
        bevelSegments: 1,
      }),
    );
    epGeo.center();
    epGeo.rotateY(Math.PI / 2);
    const ep = new THREE.Mesh(epGeo, paintMat);
    ep.position.set(s * 0.97, 0, 0);
    activeWingGroup.add(ep);
  }
  spoiler.add(activeWingGroup);

  const ducktailMesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.66, 0.12, 0.18)), paintMat);
  ducktailMesh.position.set(0, -0.02, 0.06);
  ducktailMesh.rotation.x = 0.28;
  spoiler.add(ducktailMesh);

  rearAero.add(spoiler);
  chassisGroup.add(rearAero);
  // Move bodyGroup inside chassisGroup for uniform class silhouette scaling
  if (bodyGroup.parent === root) {
    root.remove(bodyGroup);
  }
  chassisGroup.add(bodyGroup);
  root.add(chassisGroup);

  // 9. Staggered Forged 5-Y Wheels + Slotted Carbon-Ceramic Brakes
  const wheels: THREE.Group[] = [];
  const steerPivots: THREE.Group[] = [];
  const wheelDefs = [
    { name: 'FL', x: -halfTrack, y: frontR, z: frontZ, r: frontR, w: frontW, isLeft: true, steer: true },
    { name: 'FR', x: halfTrack, y: frontR, z: frontZ, r: frontR, w: frontW, isLeft: false, steer: true },
    { name: 'RL', x: -halfTrack, y: rearR, z: rearZ, r: rearR, w: rearW, isLeft: true, steer: false },
    { name: 'RR', x: halfTrack, y: rearR, z: rearZ, r: rearR, w: rearW, isLeft: false, steer: false },
  ];

  for (const wd of wheelDefs) {
    const steerPivot = new THREE.Group();
    steerPivot.name = `Steer_${wd.name}`;
    steerPivot.position.set(wd.x, wd.y, wd.z);
    if (wd.steer) steerPivots.push(steerPivot);

    const spinGroup = new THREE.Group();
    spinGroup.name = `Wheel_${wd.name}`;
    wheels.push(spinGroup);

    const tire = new THREE.Mesh(trackGeo(buildTireGeometry(wd.r, wd.w)), rubberMat);
    tire.castShadow = true;
    spinGroup.add(tire);

    const rimR = wd.r * 0.74;
    const outerSign = wd.isLeft ? -1 : 1;
    const outerFaceX = outerSign * (wd.w * 0.36);

    const barrelGeo = trackGeo(
      new THREE.CylinderGeometry(rimR, rimR, wd.w * 0.74, 28, 1, true).rotateZ(Math.PI / 2),
    );
    spinGroup.add(new THREE.Mesh(barrelGeo, wheelMat));

    const lipGeo = trackGeo(
      new THREE.TorusGeometry(rimR * 0.96, 0.016, 8, 30).rotateY(Math.PI / 2),
    );
    const lip = new THREE.Mesh(lipGeo, wheelMat);
    lip.position.x = outerFaceX;
    spinGroup.add(lip);

    const hub = new THREE.Mesh(
      trackGeo(
        new THREE.CylinderGeometry(rimR * 0.22, rimR * 0.25, wd.w * 0.62, 16).rotateZ(Math.PI / 2),
      ),
      grilleMat,
    );
    spinGroup.add(hub);

    const stemGeo = trackGeo(new THREE.BoxGeometry(0.022, rimR * 0.44, 0.024));
    const forkGeo = trackGeo(new THREE.BoxGeometry(0.018, rimR * 0.56, 0.016));
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const stem = new THREE.Mesh(stemGeo, wheelMat);
      stem.position.set(
        outerSign * (wd.w * 0.14),
        Math.cos(a) * rimR * 0.26,
        Math.sin(a) * rimR * 0.26,
      );
      stem.rotation.x = a;
      spinGroup.add(stem);

      for (const delta of [-0.19, 0.19]) {
        const fork = new THREE.Mesh(forkGeo, wheelMat);
        const fa = a + delta;
        fork.position.set(
          outerSign * (wd.w * 0.24),
          Math.cos(fa) * rimR * 0.66,
          Math.sin(fa) * rimR * 0.66,
        );
        fork.rotation.x = fa + delta * 0.4;
        spinGroup.add(fork);
      }
    }

    const rotor = new THREE.Mesh(
      trackGeo(
        new THREE.CylinderGeometry(wd.r * 0.56, wd.r * 0.56, 0.026, 24).rotateZ(Math.PI / 2),
      ),
      rotorMat,
    );
    rotor.position.x = outerSign * -0.02;
    spinGroup.add(rotor);

    const caliper = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.056, wd.r * 0.34, wd.r * 0.22)),
      caliperMat,
    );
    caliper.position.set(outerSign * 0.02, wd.r * 0.18, wd.z < 0 ? 0.14 : -0.14);
    steerPivot.add(caliper);

    steerPivot.add(spinGroup);
    root.add(steerPivot);
  }

  // 10. Subtle Underglow Neon Trim Strip
  const underglowMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: spec.accentColor,
      transparent: true,
      opacity: customization.underglowEnabled ? 0.35 : 0.0,
      depthWrite: false,
    }),
  );
  const underglowMesh = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(2.4, 4.8).rotateX(-Math.PI / 2)),
    underglowMat,
  );
  underglowMesh.position.set(0, 0.02, 0);
  underglowMesh.visible = customization.underglowEnabled;
  root.add(underglowMesh);

  // 11. Optional Racing Number Roundel on Hood & Flanks (when racing on grid)
  if (racingNumber && typeof document !== 'undefined') {
    const numTex = assetManager
      ? assetManager.getOrCreateCanvasTexture(
          `race_number_${racingNumber}_${spec.accentColor}`,
          128,
          128,
          (ctx) => {
            ctx.fillStyle = '#0B0F17';
            ctx.fillRect(0, 0, 128, 128);
            ctx.strokeStyle = spec.accentColor;
            ctx.lineWidth = 8;
            ctx.strokeRect(6, 6, 116, 116);
            ctx.fillStyle = '#F4F6FA';
            ctx.font = 'bold 64px sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(racingNumber, 64, 68);
          },
          { colorSpace: THREE.SRGBColorSpace },
        )
      : null;

    if (numTex) {
      const decalMat = trackMat(
        new THREE.MeshBasicMaterial({
          map: numTex,
          polygonOffset: true,
          polygonOffsetFactor: -2,
        }),
      );
      const hoodBadge = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.46, 0.46)), decalMat);
      hoodBadge.position.set(0, 0.565, -1.62);
      hoodBadge.rotation.x = -Math.PI / 2 + 0.23;
      root.add(hoodBadge);
    }
  }

  let rotorHeat = 0;
  let wingPitch = 0;
  let wingLift = 0;

  const applyCustomization = (cust: VehicleCustomization, activeSpec: VehicleSpec) => {
    if (paintRig) {
      paintRig.setCustomization(cust);
    } else {
      paintMat.color.set(cust.paintColor);
      paintMat.metalness =
        cust.finish === 'matte' ? 0.18 : cust.finish === 'satin' ? 0.42 : cust.finish === 'pearl' ? 0.65 : 0.82;
      paintMat.roughness =
        cust.finish === 'matte' ? 0.68 : cust.finish === 'satin' ? 0.42 : cust.finish === 'pearl' ? 0.14 : 0.18;
      paintMat.clearcoat = cust.finish === 'matte' ? 0.04 : cust.finish === 'satin' ? 0.18 : 1.0;
      paintMat.clearcoatRoughness = cust.finish === 'matte' ? 0.65 : cust.finish === 'satin' ? 0.4 : 0.05;
      paintMat.iridescence = cust.finish === 'pearl' ? 0.72 : 0.0;
      paintMat.needsUpdate = true;
    }

    secondaryMat.color.set(cust.secondaryColor ?? activeSpec.accentColor);
    const stripe = cust.stripeStyle ?? 'none';
    stripeCenterGroup.visible = stripe === 'racing';
    stripeDualGroup.visible = stripe === 'dual';
    stripeSideGroup.visible = stripe === 'side';

    const kit = cust.bodyKit ?? 'stock';
    streetKitGroup.visible = kit === 'street';
    trackKitGroup.visible = kit === 'track';
    widebodyGroup.visible = kit === 'widebody';

    const spoilerMode = cust.spoilerStyle ?? 'stock';
    spoiler.visible = spoilerMode !== 'none';
    activeWingGroup.visible = spoilerMode === 'stock' || spoilerMode === 'gt_wing';
    activeWingGroup.scale.set(
      spoilerMode === 'gt_wing' ? 1.12 : 1.0,
      1.0,
      spoilerMode === 'gt_wing' ? 1.18 : 1.0,
    );
    ducktailMesh.visible = spoilerMode === 'ducktail';

    const tint = cust.windowTint ?? 0.5;
    glassMat.opacity = 0.56 + tint * 0.36;

    wheelMat.color.set(cust.wheelColor);
    caliperMat.color.set(cust.caliperColor);
    headlightMat.emissive.set(activeSpec.accentColor);
    underglowMat.color.set(activeSpec.accentColor);
    underglowMesh.visible = cust.underglowEnabled;
    underglowMat.opacity = cust.underglowEnabled ? 0.32 : 0.0;
  };

  // Initialize customization visibility immediately
  applyCustomization(customization, spec);

  let damageTilt = 0;

  const setDamageState = (overallConditionPct: number) => {
    const dmgNorm = Math.max(0, Math.min(1, (100 - overallConditionPct) / 85));
    headlightMat.emissiveIntensity = Math.max(0.35, 2.5 - dmgNorm * 2.0);
    damageScuffsGroup.visible = overallConditionPct < 88;
    damageScuffMat.opacity = Math.min(0.85, 0.25 + dmgNorm * 0.6);
    crackedWindshield.visible = overallConditionPct < 72;
    damageTilt = overallConditionPct < 60 ? (1 - overallConditionPct / 60) * 0.14 : 0;
    spoiler.rotation.z = damageTilt;
    if (!paintRig) {
      paintMat.roughness = Math.min(0.88, paintMat.roughness + dmgNorm * 0.35);
    }
  };

  const setWeatherState = (wetness: number, time: number) => {
    paintRig?.setWetness(wetness, time);
    glassRig?.setWetness(wetness, time);
  };

  const updateDynamics = (
    dt: number,
    state: { speedKmh: number; brake: number; throttle: number; rpm: number },
  ) => {
    // Active aero rear wing pitch + height deployment
    const isAirbraking = state.brake > 0.28 && state.speedKmh > 55;
    const highSpeedFactor = THREE.MathUtils.clamp((state.speedKmh - 90) / 190, 0, 1);
    const targetPitch = isAirbraking ? 0.38 : -0.06 - highSpeedFactor * 0.09;
    const targetLift = isAirbraking ? 0.07 : highSpeedFactor * 0.045;
    const lerpRate = 1 - Math.exp(-8.5 * dt);
    wingPitch = THREE.MathUtils.lerp(wingPitch, targetPitch, lerpRate);
    wingLift = THREE.MathUtils.lerp(wingLift, targetLift, lerpRate);
    activeWingGroup.rotation.x = wingPitch;
    activeWingGroup.position.y = 0.20 + wingLift;

    // Brake disc thermal glow under high-speed braking
    const heatGain = state.brake > 0.25 && state.speedKmh > 45 ? state.brake * (state.speedKmh / 140) : 0;
    rotorHeat = THREE.MathUtils.clamp(
      rotorHeat + (heatGain * 1.15 - 0.42) * dt,
      0,
      1.6,
    );
    rotorMat.emissiveIntensity = Math.max(0, rotorHeat - 0.12) * 1.4;

    // Taillight braking intensity boost
    const targetTail = state.brake > 0.15 ? 4.4 : 2.1;
    taillightMat.emissiveIntensity = THREE.MathUtils.lerp(
      taillightMat.emissiveIntensity,
      targetTail,
      1 - Math.exp(-14 * dt),
    );

    // Inner exhaust thermal bore glow at high RPM
    const rpmNorm = THREE.MathUtils.clamp((state.rpm - 4500) / 4200, 0, 1);
    const targetExhaust = 0.1 + rpmNorm * (0.45 + state.throttle * 1.4);
    exhaustGlowMat.emissiveIntensity = THREE.MathUtils.lerp(
      exhaustGlowMat.emissiveIntensity,
      targetExhaust,
      1 - Math.exp(-10 * dt),
    );
  };

  return {
    root,
    paintMaterials: [paintMat],
    wheelMat,
    caliperMat,
    rotorMat,
    headlightMat,
    taillightMat,
    exhaustGlowMat,
    activeWingGroup,
    underglowMesh,
    underglowMat,
    wheels,
    steerPivots,
    applyCustomization,
    setDamageState,
    setWeatherState,
    updateDynamics,
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      ownedTextures.forEach((t) => t.dispose());
    },
  };
}
