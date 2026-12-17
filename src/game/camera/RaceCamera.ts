import * as THREE from 'three';
import { RaceCameraPresetId, RacePhase, VehicleRuntimeState } from '../core/types';

export interface RaceCameraPresetDef {
  id: RaceCameraPresetId;
  label: string;
  backDist: number;
  height: number;
  lookAhead: number;
  baseFov: number;
}

export const RACE_CAMERA_PRESETS: RaceCameraPresetDef[] = [
  { id: 'chase', label: 'Chase', backDist: 6.2, height: 2.25, lookAhead: 5.5, baseFov: 56 },
  { id: 'far_chase', label: 'Far Chase', backDist: 8.6, height: 2.9, lookAhead: 7.0, baseFov: 58 },
  { id: 'bumper', label: 'Bumper', backDist: -2.15, height: 0.58, lookAhead: 16.0, baseFov: 68 },
  { id: 'hood', label: 'Hood', backDist: 0.4, height: 1.24, lookAhead: 14.0, baseFov: 64 },
  { id: 'cockpit', label: 'Cockpit', backDist: 0.15, height: 0.96, lookAhead: 14.5, baseFov: 70 },
  { id: 'drift', label: 'Drift Cam', backDist: 6.8, height: 2.45, lookAhead: 6.0, baseFov: 61 },
  { id: 'orbit_glance', label: 'Action', backDist: 7.1, height: 3.6, lookAhead: 4.5, baseFov: 54 },
];

export class RaceCamera {
  public readonly camera: THREE.PerspectiveCamera;
  private presetIndex = 0;
  private shakeIntensity = 0;
  private countdownElapsed = 0;
  private finishElapsed = 0;

  private smoothedPos = new THREE.Vector3();
  private smoothedLook = new THREE.Vector3();
  private smoothedSteerLook = 0;

  private readonly _fwd = new THREE.Vector3();
  private readonly _right = new THREE.Vector3();
  private readonly _desiredPos = new THREE.Vector3();
  private readonly _desiredLook = new THREE.Vector3();
  private readonly _quat = new THREE.Quaternion();
  private readonly _carPos = new THREE.Vector3();

  constructor(aspect = 16 / 9) {
    this.camera = new THREE.PerspectiveCamera(56, aspect, 0.15, 1600);
  }

  setAspect(aspect: number): void {
    this.camera.aspect = Math.max(0.4, aspect);
    this.camera.updateProjectionMatrix();
  }

  getActivePreset(): RaceCameraPresetDef {
    return RACE_CAMERA_PRESETS[this.presetIndex];
  }

  cyclePreset(): RaceCameraPresetDef {
    this.presetIndex = (this.presetIndex + 1) % RACE_CAMERA_PRESETS.length;
    return this.getActivePreset();
  }

  setPresetById(id: RaceCameraPresetId): void {
    const idx = RACE_CAMERA_PRESETS.findIndex((p) => p.id === id);
    if (idx >= 0) this.presetIndex = idx;
  }

  triggerShake(intensity: number): void {
    this.shakeIntensity = Math.min(0.65, Math.max(this.shakeIntensity, intensity * 0.45));
  }

  snapToVehicle(position: THREE.Vector3, headingYawRad: number): void {
    this.countdownElapsed = 0;
    this.finishElapsed = 0;
    const preset = this.getActivePreset();
    this._quat.setFromAxisAngle(new THREE.Vector3(0, 1, 0), headingYawRad);
    this._fwd.set(0, 0, -1).applyQuaternion(this._quat).normalize();

    this.smoothedPos
      .copy(position)
      .addScaledVector(this._fwd, -preset.backDist)
      .add(new THREE.Vector3(0, preset.height, 0));
    this.smoothedLook.copy(position).addScaledVector(this._fwd, preset.lookAhead);
    this.smoothedLook.y += 0.9;

    this.camera.position.copy(this.smoothedPos);
    this.camera.lookAt(this.smoothedLook);
    this.camera.fov = preset.baseFov;
    this.camera.updateProjectionMatrix();
  }

  update(
    dt: number,
    targetObj: THREE.Object3D,
    state: VehicleRuntimeState,
    racePhase: RacePhase = 'racing',
  ): void {
    const preset = this.getActivePreset();
    targetObj.getWorldPosition(this._carPos);
    targetObj.getWorldQuaternion(this._quat);

    this._fwd.set(0, 0, -1).applyQuaternion(this._quat).normalize();
    this._right.set(1, 0, 0).applyQuaternion(this._quat).normalize();

    // Cinematic 3-2-1 countdown camera sweep settling cleanly behind car before GO
    if (racePhase === 'countdown' && preset.backDist > 0) {
      this.countdownElapsed += dt;
      const sweepRatio = Math.min(1, this.countdownElapsed / 2.6);
      const angle = (1 - sweepRatio) * 1.15;
      const radius = THREE.MathUtils.lerp(5.2, preset.backDist, sweepRatio);
      this._desiredPos
        .copy(this._carPos)
        .addScaledVector(this._fwd, -Math.cos(angle) * radius)
        .addScaledVector(this._right, Math.sin(angle) * radius * 0.85);
      this._desiredPos.y += THREE.MathUtils.lerp(1.45, preset.height, sweepRatio);

      this._desiredLook
        .copy(this._carPos)
        .addScaledVector(this._fwd, THREE.MathUtils.lerp(0.6, preset.lookAhead, sweepRatio));
      this._desiredLook.y += 0.88;

      this.smoothedPos.lerp(this._desiredPos, 1 - Math.exp(-7 * dt));
      this.smoothedLook.lerp(this._desiredLook, 1 - Math.exp(-8 * dt));
      this.camera.position.copy(this.smoothedPos);
      this.camera.lookAt(this.smoothedLook);
      return;
    }

    // Finish-line celebratory orbit around hypercar
    if (racePhase === 'finished') {
      this.finishElapsed += dt;
      const orbitAngle = this.finishElapsed * 0.55;
      this._desiredPos
        .copy(this._carPos)
        .addScaledVector(this._fwd, -Math.cos(orbitAngle) * 6.8)
        .addScaledVector(this._right, Math.sin(orbitAngle) * 6.8);
      this._desiredPos.y += 2.35;
      this._desiredLook.copy(this._carPos);
      this._desiredLook.y += 0.72;
      this.smoothedPos.lerp(this._desiredPos, 1 - Math.exp(-5 * dt));
      this.smoothedLook.lerp(this._desiredLook, 1 - Math.exp(-6 * dt));
      this.camera.position.copy(this.smoothedPos);
      this.camera.lookAt(this.smoothedLook);
      return;
    }

    const speedRatio = Math.min(1, state.speedKmh / 330);
    const speedPullback = preset.backDist > 0 ? speedRatio * 1.2 : 0;

    this.smoothedSteerLook = THREE.MathUtils.lerp(
      this.smoothedSteerLook,
      preset.id === 'drift'
        ? -state.steerAngle * 5.2 - (state.isDrifting ? Math.sign(state.steerAngle || 1) * 1.15 : 0)
        : -state.steerAngle * 3.8,
      1 - Math.exp(-6 * dt),
    );

    this._desiredPos
      .copy(this._carPos)
      .addScaledVector(this._fwd, -(preset.backDist + speedPullback))
      .addScaledVector(this._right, this.smoothedSteerLook * (preset.backDist > 0 ? 0.35 : 0));
    this._desiredPos.y += preset.height;

    this._desiredLook
      .copy(this._carPos)
      .addScaledVector(this._fwd, preset.lookAhead)
      .addScaledVector(this._right, this.smoothedSteerLook * 0.75);
    this._desiredLook.y += 0.95;

    const posLambda = preset.backDist <= 0.5 ? 1 : 1 - Math.exp(-9.5 * dt);
    const lookLambda = preset.backDist <= 0.5 ? 1 : 1 - Math.exp(-12.5 * dt);

    this.smoothedPos.lerp(this._desiredPos, posLambda);
    this.smoothedLook.lerp(this._desiredLook, lookLambda);

    this.camera.position.copy(this.smoothedPos);

    // Subtle high-speed aerodynamic micro-vibration (>195 km/h)
    if (state.speedKmh > 195 && preset.backDist > 0) {
      const vib = ((state.speedKmh - 195) / 150) * 0.018;
      this.camera.position.x += (Math.random() - 0.5) * vib;
      this.camera.position.y += (Math.random() - 0.5) * vib * 0.7;
    }

    // Damped collision camera shake
    if (this.shakeIntensity > 0.005) {
      this.camera.position.x += (Math.random() - 0.5) * this.shakeIntensity;
      this.camera.position.y += (Math.random() - 0.5) * this.shakeIntensity * 0.65;
      this.shakeIntensity *= Math.exp(-8.5 * dt);
    } else {
      this.shakeIntensity = 0;
    }

    this.camera.lookAt(this.smoothedLook);

    const targetFov = preset.baseFov + speedRatio * 15;
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, targetFov, 1 - Math.exp(-6 * dt));
      this.camera.updateProjectionMatrix();
    }
  }

  updatePodiumOrbit(dt: number, focusCenter: THREE.Vector3, forwardDir: THREE.Vector3): void {
    this.finishElapsed += dt;
    const sweep = Math.sin(this.finishElapsed * 0.42) * 0.58;
    const rightDir = this._right.set(-forwardDir.z, 0, forwardDir.x).normalize();

    const dist = 12.2;
    this._desiredPos
      .copy(focusCenter)
      .addScaledVector(forwardDir, Math.cos(sweep) * dist)
      .addScaledVector(rightDir, Math.sin(sweep) * dist * 0.85);
    this._desiredPos.y = focusCenter.y + 3.1 + Math.sin(this.finishElapsed * 0.5) * 0.35;

    this._desiredLook.copy(focusCenter).add(new THREE.Vector3(0, 0.25, 0));

    this.smoothedPos.lerp(this._desiredPos, 1 - Math.exp(-3.5 * dt));
    this.smoothedLook.lerp(this._desiredLook, 1 - Math.exp(-4.5 * dt));
    this.camera.position.copy(this.smoothedPos);
    this.camera.lookAt(this.smoothedLook);
    if (Math.abs(this.camera.fov - 50) > 0.1) {
      this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, 50, 1 - Math.exp(-4 * dt));
      this.camera.updateProjectionMatrix();
    }
  }
}
