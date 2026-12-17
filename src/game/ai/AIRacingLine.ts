import * as THREE from 'three';
import { AIDifficulty } from '../core/types';

export interface RacingLineNode {
  index: number;
  t: number;
  arcDistanceM: number;
  position: THREE.Vector3;
  tangent: THREE.Vector3;
  right: THREE.Vector3;
  curvature: number; // unsigned 1/radius (rad/m)
  signedCurvature: number; // positive = right turn, negative = left turn
  optimalLateralOffset: number; // meters along `right` inside track bounds
  baseTargetSpeedMps: number;
  minimapX: number; // normalized 0..1
  minimapY: number; // normalized 0..1
}

export interface TrackProjection {
  sampleIndex: number;
  t: number;
  closestPoint: THREE.Vector3;
  tangent: THREE.Vector3;
  right: THREE.Vector3;
  lateralOffset: number; // signed meters along `right`
  distanceSq: number;
  isOffTrack: boolean;
}

export interface CornerLookaheadAnalysis {
  upcomingMaxCurvature: number;
  cornerDistanceM: number;
  cornerTargetSpeedMps: number;
  shouldBrake: boolean;
  isApproachingCorner: boolean;
  turnDirection: number; // -1 left, 0 straight, +1 right
}

export interface DifficultyLineParams {
  speedScale: number;
  cornerSpeedScale: number;
  brakeDecelMps2: number;
  linePrecision: number;
}

const DIFFICULTY_LINE_MAP: Record<AIDifficulty, DifficultyLineParams> = {
  easy: {
    speedScale: 0.78,
    cornerSpeedScale: 0.74,
    brakeDecelMps2: 14.5,
    linePrecision: 0.68,
  },
  easy_medium: {
    speedScale: 0.84,
    cornerSpeedScale: 0.82,
    brakeDecelMps2: 16.0,
    linePrecision: 0.77,
  },
  medium: {
    speedScale: 0.90,
    cornerSpeedScale: 0.89,
    brakeDecelMps2: 17.5,
    linePrecision: 0.86,
  },
  medium_hard: {
    speedScale: 0.945,
    cornerSpeedScale: 0.945,
    brakeDecelMps2: 19.3,
    linePrecision: 0.92,
  },
  hard: {
    speedScale: 0.985,
    cornerSpeedScale: 0.99,
    brakeDecelMps2: 21.0,
    linePrecision: 0.97,
  },
};

export function getDifficultyLineParams(difficulty: AIDifficulty): DifficultyLineParams {
  return DIFFICULTY_LINE_MAP[difficulty] ?? DIFFICULTY_LINE_MAP.medium;
}

export class AIRacingLine {
  public readonly nodes: RacingLineNode[] = [];
  public readonly totalLengthM: number;
  public readonly trackHalfWidth: number;
  public readonly safeMaxLateral: number;
  public readonly minimapPath: [number, number][] = [];

  private readonly sampleCount: number;
  private readonly stepLengthM: number;

  constructor(curve: THREE.CatmullRomCurve3, trackHalfWidth = 8.0, sampleCount = 280) {
    this.sampleCount = sampleCount;
    this.trackHalfWidth = trackHalfWidth;
    this.safeMaxLateral = Math.max(2.5, trackHalfWidth - 2.25);
    this.totalLengthM = curve.getLength();
    this.stepLengthM = this.totalLengthM / sampleCount;

    const up = new THREE.Vector3(0, 1, 0);
    const positions: THREE.Vector3[] = [];
    const tangents: THREE.Vector3[] = [];
    const rights: THREE.Vector3[] = [];

    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;

    for (let i = 0; i < sampleCount; i++) {
      const t = i / sampleCount;
      const pt = curve.getPointAt(t);
      const tan = curve.getTangentAt(t).normalize();
      const right = new THREE.Vector3().crossVectors(tan, up).normalize();
      positions.push(pt);
      tangents.push(tan);
      rights.push(right);

      if (pt.x < minX) minX = pt.x;
      if (pt.x > maxX) maxX = pt.x;
      if (pt.z < minZ) minZ = pt.z;
      if (pt.z > maxZ) maxZ = pt.z;
    }

    const spanX = Math.max(10, maxX - minX);
    const spanZ = Math.max(10, maxZ - minZ);
    const pad = 0.08;
    const maxSpan = Math.max(spanX, spanZ);
    const offsetX = (maxSpan - spanX) * 0.5;
    const offsetZ = (maxSpan - spanZ) * 0.5;

    const rawCurvatures: number[] = [];
    for (let i = 0; i < sampleCount; i++) {
      const prevTan = tangents[(i - 2 + sampleCount) % sampleCount];
      const nextTan = tangents[(i + 2) % sampleCount];
      const spanDist = this.stepLengthM * 4;
      const dot = THREE.MathUtils.clamp(prevTan.dot(nextTan), -1, 1);
      const angle = Math.acos(dot);
      const crossY = prevTan.x * nextTan.z - prevTan.z * nextTan.x;
      // right-hand turn when tangent turns clockwise in XZ (crossY > 0 -> +right)
      const sign = crossY === 0 ? 0 : Math.sign(crossY);
      rawCurvatures.push((angle / Math.max(1, spanDist)) * sign);
    }

    // Smooth curvature slightly to avoid spline micro-jitter
    for (let i = 0; i < sampleCount; i++) {
      let sum = 0;
      for (let k = -2; k <= 2; k++) {
        sum += rawCurvatures[(i + k + sampleCount) % sampleCount];
      }
      const signedCurv = sum / 5;
      const absCurv = Math.abs(signedCurv);

      // Lateral apex offset: lean gently toward inside of curve while staying safely within lane
      const apexOffset = THREE.MathUtils.clamp(
        signedCurv * 115,
        -(this.safeMaxLateral * 0.58),
        this.safeMaxLateral * 0.58,
      );

      // Physics-derived corner speed limit v = sqrt(mu_lat * r)
      // At straight (absCurv < 0.002), allow ~98 m/s (352 km/h); tight corners down to ~28 m/s (100 km/h)
      const lateralGripBudget = 24.5;
      const rawSpeed =
        absCurv > 0.0018
          ? Math.sqrt(lateralGripBudget / Math.max(0.0018, absCurv))
          : 98.0;
      const baseTargetSpeedMps = THREE.MathUtils.clamp(rawSpeed, 26.0, 98.0);

      const p = positions[i];
      const mx = pad + ((p.x - minX + offsetX) / maxSpan) * (1 - pad * 2);
      const my = pad + ((p.z - minZ + offsetZ) / maxSpan) * (1 - pad * 2);

      this.nodes.push({
        index: i,
        t: i / sampleCount,
        arcDistanceM: i * this.stepLengthM,
        position: p,
        tangent: tangents[i],
        right: rights[i],
        curvature: absCurv,
        signedCurvature: signedCurv,
        optimalLateralOffset: apexOffset,
        baseTargetSpeedMps,
        minimapX: mx,
        minimapY: my,
      });

      if (i % 4 === 0) {
        this.minimapPath.push([Number(mx.toFixed(4)), Number(my.toFixed(4))]);
      }
    }
  }

  getNode(index: number): RacingLineNode {
    const idx = ((index % this.sampleCount) + this.sampleCount) % this.sampleCount;
    return this.nodes[idx];
  }

  getTForDistanceOffset(baseT: number, deltaMeters: number): number {
    const dt = deltaMeters / Math.max(1, this.totalLengthM);
    return (((baseT + dt) % 1) + 1) % 1;
  }

  projectPosition(
    pos: { x: number; y: number; z: number },
    hintIndex?: number,
  ): TrackProjection {
    let bestIdx = 0;
    let bestDistSq = Infinity;

    const scanNode = (idx: number) => {
      const n = this.nodes[idx];
      const dx = pos.x - n.position.x;
      const dy = (pos.y - n.position.y) * 0.45;
      const dz = pos.z - n.position.z;
      const dSq = dx * dx + dy * dy + dz * dz;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        bestIdx = idx;
      }
    };

    if (hintIndex !== undefined && hintIndex >= 0 && hintIndex < this.sampleCount) {
      for (let off = -22; off <= 28; off++) {
        scanNode((hintIndex + off + this.sampleCount) % this.sampleCount);
      }
      // If vehicle jumped far away (e.g. reset), run global scan
      if (bestDistSq > 900) {
        for (let i = 0; i < this.sampleCount; i++) scanNode(i);
      }
    } else {
      for (let i = 0; i < this.sampleCount; i++) scanNode(i);
    }

    const node = this.nodes[bestIdx];
    const dx = pos.x - node.position.x;
    const dz = pos.z - node.position.z;
    const lateralOffset = dx * node.right.x + dz * node.right.z;

    return {
      sampleIndex: bestIdx,
      t: node.t,
      closestPoint: node.position,
      tangent: node.tangent,
      right: node.right,
      lateralOffset,
      distanceSq: bestDistSq,
      isOffTrack: Math.abs(lateralOffset) > this.trackHalfWidth - 1.1,
    };
  }

  analyzeLookahead(
    sampleIndex: number,
    currentSpeedMps: number,
    difficulty: AIDifficulty,
    vehicleMaxSpeedMps: number,
    surfaceHint?: { gripMultiplier: number; brakeMultiplier: number },
  ): CornerLookaheadAnalysis {
    const diff = getDifficultyLineParams(difficulty);
    const gripScale = surfaceHint ? Math.sqrt(Math.max(0.35, Math.min(1.05, surfaceHint.gripMultiplier))) : 1.0;
    const brakeScale = surfaceHint ? Math.max(0.45, Math.min(1.05, surfaceHint.brakeMultiplier)) : 1.0;
    const effectiveBrakeDecel = diff.brakeDecelMps2 * brakeScale;

    // Look ahead proportionally to speed squared / braking capability
    const brakeScanDistM = Math.max(
      28,
      Math.min(220, (currentSpeedMps * currentSpeedMps) / (2 * effectiveBrakeDecel) + 24),
    );
    const stepsAhead = Math.max(5, Math.ceil(brakeScanDistM / this.stepLengthM));

    let maxCurv = 0;
    let minCornerSpeed = vehicleMaxSpeedMps * diff.speedScale;
    let cornerStep = stepsAhead;
    let turnDir = 0;
    let shouldBrake = false;

    for (let s = 1; s <= stepsAhead; s++) {
      const node = this.getNode(sampleIndex + s);
      const distM = s * this.stepLengthM;
      const allowedCornerSpeed = Math.min(
        vehicleMaxSpeedMps * diff.speedScale,
        node.baseTargetSpeedMps * diff.cornerSpeedScale * gripScale,
      );

      if (node.curvature > maxCurv) {
        maxCurv = node.curvature;
        turnDir = Math.abs(node.signedCurvature) > 0.004 ? Math.sign(node.signedCurvature) : 0;
      }
      if (allowedCornerSpeed < minCornerSpeed) {
        minCornerSpeed = allowedCornerSpeed;
        cornerStep = s;
      }

      // Kinematic braking check: d_req = (v^2 - v_target^2) / (2 * a_brake)
      if (currentSpeedMps > allowedCornerSpeed + 2.2) {
        const reqDist =
          (currentSpeedMps * currentSpeedMps - allowedCornerSpeed * allowedCornerSpeed) /
          (2 * effectiveBrakeDecel);
        if (reqDist + 6.5 >= distM) {
          shouldBrake = true;
        }
      }
    }

    return {
      upcomingMaxCurvature: maxCurv,
      cornerDistanceM: cornerStep * this.stepLengthM,
      cornerTargetSpeedMps: minCornerSpeed,
      shouldBrake,
      isApproachingCorner: maxCurv > 0.0065 && !shouldBrake,
      turnDirection: turnDir,
    };
  }

  getTargetWorldPoint(
    sampleIndex: number,
    lookaheadMeters: number,
    desiredLateralOffset: number,
    out: THREE.Vector3,
  ): THREE.Vector3 {
    const stepAdvance = Math.max(1, Math.round(lookaheadMeters / this.stepLengthM));
    const targetNode = this.getNode(sampleIndex + stepAdvance);
    const clampedLateral = THREE.MathUtils.clamp(
      desiredLateralOffset,
      -this.safeMaxLateral,
      this.safeMaxLateral,
    );
    out.copy(targetNode.position).addScaledVector(targetNode.right, clampedLateral);
    return out;
  }

  normalizePointToMinimap(x: number, z: number): [number, number] {
    // Find nearest node quickly using coarse stride then fine window
    let best = 0;
    let bestD = Infinity;
    for (let i = 0; i < this.sampleCount; i += 4) {
      const p = this.nodes[i].position;
      const d = (x - p.x) * (x - p.x) + (z - p.z) * (z - p.z);
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
    for (let off = -3; off <= 3; off++) {
      const idx = (best + off + this.sampleCount) % this.sampleCount;
      const p = this.nodes[idx].position;
      const d = (x - p.x) * (x - p.x) + (z - p.z) * (z - p.z);
      if (d < bestD) {
        bestD = d;
        best = idx;
      }
    }
    const n = this.nodes[best];
    return [n.minimapX, n.minimapY];
  }
}
