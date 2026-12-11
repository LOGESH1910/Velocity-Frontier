import * as THREE from 'three';

export interface GridSlotPose {
  slotIndex: number; // 0..7 (P1..P8)
  position: THREE.Vector3;
  yawRad: number;
  t: number;
  lateralOffset: number;
}

/**
 * Generates a staggered 2x4 starting grid behind the Start/Finish gantry (t = 0).
 * Slots 0..6 are front-to-back AI positions, Slot 7 (Row 4 right) is Player starting position
 * so all 7 AI opponents are visibly lined up ahead under the starting gantry lights.
 */
export function buildStaggeredStartingGrid(
  curve: THREE.CatmullRomCurve3,
  totalRacers = 8,
): GridSlotPose[] {
  const totalLen = Math.max(100, curve.getLength());
  const up = new THREE.Vector3(0, 1, 0);
  const firstRowBackM = 5.5;
  const rowSpacingM = 7.2;
  const staggerOffsetM = 2.6;
  const lateralOffsetM = 2.45;

  const slots: GridSlotPose[] = [];
  for (let i = 0; i < totalRacers; i++) {
    const row = Math.floor(i / 2);
    const col = i % 2; // 0 = left, 1 = right
    const distBackM = firstRowBackM + row * rowSpacingM + (col === 1 ? staggerOffsetM : 0);
    const t = (((1 - distBackM / totalLen) % 1) + 1) % 1;

    const pt = curve.getPointAt(t);
    const tan = curve.getTangentAt(t).normalize();
    const right = new THREE.Vector3().crossVectors(tan, up).normalize();
    const lat = col === 0 ? -lateralOffsetM : lateralOffsetM;

    const position = pt.clone().addScaledVector(right, lat);
    const yawRad = Math.atan2(-tan.x, -tan.z);

    slots.push({
      slotIndex: i,
      position,
      yawRad,
      t,
      lateralOffset: lat,
    });
  }
  return slots;
}
