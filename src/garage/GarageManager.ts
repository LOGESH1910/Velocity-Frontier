import { ShowcaseCameraPreset } from '../game/core/types';

export const GARAGE_CAMERA_PRESETS: ShowcaseCameraPreset[] = [
  { id: 'hero', label: 'Showcase' },
  { id: 'front_three_quarter', label: 'Front 3/4' },
  { id: 'profile', label: 'Profile' },
  { id: 'rear_three_quarter', label: 'Rear 3/4' },
  { id: 'cockpit', label: 'Cockpit' },
];

export class GarageManager {
  private turntableSpinEnabled = true;

  isTurntableSpinning(): boolean {
    return this.turntableSpinEnabled;
  }

  setTurntableSpin(enabled: boolean): void {
    this.turntableSpinEnabled = enabled;
  }
}
