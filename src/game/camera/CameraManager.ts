import * as THREE from 'three';
import { MenuScreenId, ShowcaseCameraPreset } from '../core/types';
import { PointerState } from '../controls/InputManager';

interface CameraTargetPose {
  position: THREE.Vector3;
  lookAt: THREE.Vector3;
  fov: number;
}

const PRESET_POSES: Record<
  ShowcaseCameraPreset['id'],
  { pos: [number, number, number]; target: [number, number, number]; fov: number }
> = {
  hero: {
    pos: [3.9, 1.38, -4.4],
    target: [-0.95, 0.56, 0.15],
    fov: 38,
  },
  front_three_quarter: {
    pos: [3.4, 1.28, -4.2],
    target: [0, 0.56, -0.1],
    fov: 38,
  },
  rear_three_quarter: {
    pos: [-3.6, 1.38, 4.4],
    target: [0, 0.58, 0.15],
    fov: 39,
  },
  profile: {
    pos: [5.5, 1.08, 0.1],
    target: [0, 0.56, 0],
    fov: 34,
  },
  cockpit: {
    pos: [-0.36, 1.02, 0.05],
    target: [0.0, 0.72, -2.5],
    fov: 54,
  },
};

function wrapAngleDelta(current: number, target: number): number {
  let diff = (target - current) % (Math.PI * 2);
  if (diff > Math.PI) diff -= Math.PI * 2;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return current + diff;
}

export class CameraManager {
  public readonly camera: THREE.PerspectiveCamera;
  private desiredPose: CameraTargetPose;
  private currentLookAt = new THREE.Vector3(-0.95, 0.56, 0.15);
  private currentYaw = 0;
  private currentPitch = 0.2;
  private currentDist = 5.9;

  private orbitYawOffset = 0;
  private orbitPitchOffset = 0;
  private zoomOffset = 0;
  private activePreset: ShowcaseCameraPreset['id'] = 'hero';
  private autoOrbitEnabled = true;

  private readonly _offset = new THREE.Vector3();
  private readonly _desiredPos = new THREE.Vector3();

  constructor(aspect = 16 / 9) {
    this.camera = new THREE.PerspectiveCamera(38, aspect, 0.1, 800);
    const initial = PRESET_POSES.hero;
    this.desiredPose = {
      position: new THREE.Vector3(...initial.pos),
      lookAt: new THREE.Vector3(...initial.target),
      fov: initial.fov,
    };

    this._offset.subVectors(this.desiredPose.position, this.desiredPose.lookAt);
    this.currentDist = this._offset.length();
    this.currentYaw = Math.atan2(this._offset.x, this._offset.z);
    this.currentPitch = Math.asin(THREE.MathUtils.clamp(this._offset.y / this.currentDist, -0.95, 0.95));

    this.camera.position.copy(this.desiredPose.position);
    this.camera.lookAt(this.currentLookAt);
  }

  setAspect(aspect: number): void {
    this.camera.aspect = Math.max(0.4, aspect);
    this.camera.updateProjectionMatrix();
  }

  setAutoOrbit(enabled: boolean): void {
    this.autoOrbitEnabled = enabled;
  }

  setPreset(preset: ShowcaseCameraPreset['id']): void {
    this.activePreset = preset;
    const def = PRESET_POSES[preset];
    this.desiredPose.position.set(...def.pos);
    this.desiredPose.lookAt.set(...def.target);
    this.desiredPose.fov = def.fov;
    this.orbitYawOffset = 0;
    this.orbitPitchOffset = 0;
    this.zoomOffset = 0;
  }

  focusForScreen(screen: MenuScreenId): void {
    switch (screen) {
      case 'garage':
      case 'customization':
        this.setPreset('front_three_quarter');
        break;
      case 'collection':
        this.setPreset('profile');
        break;
      case 'play':
      case 'career':
        this.setPreset('rear_three_quarter');
        break;
      default:
        this.setPreset('hero');
        break;
    }
  }

  update(dt: number, elapsed: number, pointer: PointerState): void {
    if (pointer.isDragging) {
      this.orbitYawOffset -= pointer.dragDeltaX * 0.0055;
      this.orbitPitchOffset = THREE.MathUtils.clamp(
        this.orbitPitchOffset + pointer.dragDeltaY * 0.0035,
        -0.25,
        0.48,
      );
    } else if (
      this.autoOrbitEnabled &&
      (this.activePreset === 'hero' || this.activePreset === 'front_three_quarter')
    ) {
      const amp = this.activePreset === 'hero' ? 0.14 : 0.06;
      this.orbitYawOffset = Math.sin(elapsed * 0.28) * amp;
      this.orbitPitchOffset = Math.sin(elapsed * 0.21) * 0.028;
    }

    if (pointer.wheelDelta !== 0) {
      this.zoomOffset = THREE.MathUtils.clamp(this.zoomOffset + pointer.wheelDelta * 0.0022, -1.35, 2.2);
    }

    const parallaxYaw = pointer.isDragging ? 0 : -pointer.normalizedX * 0.06;
    const parallaxPitch = pointer.isDragging ? 0 : pointer.normalizedY * 0.03;

    const lambda = 1 - Math.exp(-6.5 * dt);
    this.currentLookAt.lerp(this.desiredPose.lookAt, lambda);

    if (this.activePreset === 'cockpit') {
      this._desiredPos.copy(this.desiredPose.position);
      this.camera.position.lerp(this._desiredPos, lambda);
    } else {
      // Spherical interpolation sweeps cleanly around the exterior of the hypercar without clipping inside
      this._offset.subVectors(this.desiredPose.position, this.desiredPose.lookAt);
      const baseDist = this._offset.length();
      const targetDist = Math.max(2.2, baseDist + this.zoomOffset);
      const baseYaw = Math.atan2(this._offset.x, this._offset.z);
      const basePitch = Math.asin(THREE.MathUtils.clamp(this._offset.y / baseDist, -0.95, 0.95));

      const targetYaw = wrapAngleDelta(this.currentYaw, baseYaw + this.orbitYawOffset + parallaxYaw);
      const targetPitch = THREE.MathUtils.clamp(
        basePitch + this.orbitPitchOffset + parallaxPitch,
        0.06,
        0.95,
      );

      this.currentDist = THREE.MathUtils.lerp(this.currentDist, targetDist, lambda);
      this.currentYaw = THREE.MathUtils.lerp(this.currentYaw, targetYaw, lambda);
      this.currentPitch = THREE.MathUtils.lerp(this.currentPitch, targetPitch, lambda);

      const cosP = Math.cos(this.currentPitch);
      const sinP = Math.sin(this.currentPitch);
      this.camera.position.set(
        this.currentLookAt.x + Math.sin(this.currentYaw) * cosP * this.currentDist,
        Math.max(0.42, this.currentLookAt.y + sinP * this.currentDist),
        this.currentLookAt.z + Math.cos(this.currentYaw) * cosP * this.currentDist,
      );
    }

    this.camera.lookAt(this.currentLookAt);

    if (Math.abs(this.camera.fov - this.desiredPose.fov) > 0.05) {
      this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, this.desiredPose.fov, lambda);
      this.camera.updateProjectionMatrix();
    }
  }
}
