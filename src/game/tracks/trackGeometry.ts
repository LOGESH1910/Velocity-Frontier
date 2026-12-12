import * as THREE from 'three';
import { createCurveForTrack } from './TrackRegistry';

export interface TrackMapCornerMarker {
  id: string;
  label: string;
  x: number; // 0..100 normalized SVG space
  y: number; // 0..100 normalized SVG space
  severity: 'fast' | 'medium' | 'hairpin';
}

export interface TrackMapSectorAnchor {
  sector: number;
  label: string;
  x: number;
  y: number;
  tStart: number;
  tEnd: number;
}

export interface TrackMapGeometryData {
  trackId: string;
  points: [number, number][]; // 0..100 SVG coords
  sectorPoints: [[number, number][], [number, number][], [number, number][]];
  startFinish: {
    x: number;
    y: number;
    nx: number;
    ny: number;
    tx: number;
    ty: number;
  };
  directionArrows: {
    x: number;
    y: number;
    angleDeg: number;
  }[];
  corners: TrackMapCornerMarker[];
  sectors: TrackMapSectorAnchor[];
  elevationProfile: number[]; // Normalized 0..1 values along lap for clean elevation telemetry
  minElevationM: number;
  maxElevationM: number;
  lengthMeters: number;
  turnsCount: number;
}

export function getAzureCoastStretch(trackId: string): number {
  if (trackId === 'sunset_cliff_challenge') return 1.12;
  if (trackId === 'palmstorm_circuit') return 1.06;
  if (trackId === 'coral_ridge_run' || trackId === 'skybridge_loop') return 1.03;
  return 1.0;
}

export function getAzureCoastControlPoints(trackId: string): THREE.Vector3[] {
  const stretch = getAzureCoastStretch(trackId);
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

export function createAzureCoastCurve(trackId: string): THREE.CatmullRomCurve3 {
  return new THREE.CatmullRomCurve3(
    getAzureCoastControlPoints(trackId),
    true,
    'catmullrom',
    0.45,
  );
}

/**
 * Computes exact SVG map coordinates, sectors, direction arrows, corner markers,
 * and elevation telemetry directly from the playable 3D CatmullRomCurve3.
 */
export function buildTrackMapGeometry(trackId: string): TrackMapGeometryData {
  const curve = createCurveForTrack(trackId);
  const sampleCount = 180;
  const rawPts: THREE.Vector3[] = [];
  const tangents: THREE.Vector3[] = [];

  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;

  for (let i = 0; i < sampleCount; i++) {
    const t = i / sampleCount;
    const p = curve.getPointAt(t);
    const tan = curve.getTangentAt(t).normalize();
    rawPts.push(p);
    tangents.push(tan);
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.z < minZ) minZ = p.z;
    if (p.z > maxZ) maxZ = p.z;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
  }

  const spanX = Math.max(20, maxX - minX);
  const spanZ = Math.max(20, maxZ - minZ);
  const pad = 11;
  const maxSpan = Math.max(spanX, spanZ);
  const offsetX = (maxSpan - spanX) * 0.5;
  const offsetZ = (maxSpan - spanZ) * 0.5;
  const toSvg = (p: THREE.Vector3): [number, number] => [
    Number((pad + ((p.x - minX + offsetX) / maxSpan) * (100 - pad * 2)).toFixed(2)),
    Number((pad + ((p.z - minZ + offsetZ) / maxSpan) * (100 - pad * 2)).toFixed(2)),
  ];

  const points: [number, number][] = rawPts.map(toSvg);

  // Split into 3 equal sectors cleanly for telemetry visualization
  const s1End = Math.floor(sampleCount / 3);
  const s2End = Math.floor((sampleCount * 2) / 3);
  const sectorPoints: [[number, number][], [number, number][], [number, number][]] = [
    points.slice(0, s1End + 1),
    points.slice(s1End, s2End + 1),
    [...points.slice(s2End), points[0]],
  ];

  // Start/finish geometry at t = 0
  const sfPt = points[0];
  const sfNext = points[2];
  const dxSf = sfNext[0] - sfPt[0];
  const dySf = sfNext[1] - sfPt[1];
  const lenSf = Math.hypot(dxSf, dySf) || 1;
  const tx = dxSf / lenSf;
  const ty = dySf / lenSf;

  // Direction arrows placed cleanly along the route
  const arrowIndices = [16, 62, 108, 152];
  const directionArrows = arrowIndices.map((idx) => {
    const a = points[idx];
    const b = points[(idx + 2) % sampleCount];
    const angleDeg = (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI;
    return { x: a[0], y: a[1], angleDeg };
  });

  // Detect peak curvature corners automatically from actual spline geometry
  const curvatures: number[] = [];
  for (let i = 0; i < sampleCount; i++) {
    const prev = tangents[(i - 4 + sampleCount) % sampleCount];
    const next = tangents[(i + 4) % sampleCount];
    const dot = THREE.MathUtils.clamp(prev.dot(next), -1, 1);
    curvatures.push(Math.acos(dot));
  }

  const corners: TrackMapCornerMarker[] = [];
  let cornerCounter = 1;
  let lastCornerIdx = -24;
  for (let i = 8; i < sampleCount - 8; i++) {
    const c = curvatures[i];
    if (
      c > 0.24 &&
      c >= curvatures[i - 1] &&
      c >= curvatures[i + 1] &&
      i - lastCornerIdx >= 16
    ) {
      const [cx, cy] = points[i];
      corners.push({
        id: `t_${cornerCounter}`,
        label: `T${cornerCounter}`,
        x: cx,
        y: cy,
        severity: c > 0.56 ? 'hairpin' : c > 0.36 ? 'medium' : 'fast',
      });
      cornerCounter++;
      lastCornerIdx = i;
    }
  }

  const sectorMidIndices = [
    Math.floor(s1End * 0.5),
    Math.floor((s1End + s2End) * 0.5),
    Math.floor((s2End + sampleCount) * 0.5) % sampleCount,
  ];
  const sectors: TrackMapSectorAnchor[] = [
    { sector: 1, label: 'S1', x: points[sectorMidIndices[0]][0], y: points[sectorMidIndices[0]][1], tStart: 0, tEnd: 0.33 },
    { sector: 2, label: 'S2', x: points[sectorMidIndices[1]][0], y: points[sectorMidIndices[1]][1], tStart: 0.33, tEnd: 0.66 },
    { sector: 3, label: 'S3', x: points[sectorMidIndices[2]][0], y: points[sectorMidIndices[2]][1], tStart: 0.66, tEnd: 1.0 },
  ];

  // Elevation sparkline (32 samples around loop)
  const elevSpan = Math.max(1, maxY - minY);
  const elevationProfile: number[] = [];
  for (let i = 0; i < 32; i++) {
    const idx = Math.floor((i / 32) * sampleCount);
    elevationProfile.push(Number(((rawPts[idx].y - minY) / elevSpan).toFixed(3)));
  }

  return {
    trackId,
    points,
    sectorPoints,
    startFinish: {
      x: sfPt[0],
      y: sfPt[1],
      nx: -ty,
      ny: tx,
      tx,
      ty,
    },
    directionArrows,
    corners,
    sectors,
    elevationProfile,
    minElevationM: Number(minY.toFixed(1)),
    maxElevationM: Number(maxY.toFixed(1)),
    lengthMeters: Math.round(curve.getLength()),
    turnsCount: corners.length,
  };
}
