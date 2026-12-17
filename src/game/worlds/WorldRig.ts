import * as THREE from 'three';
import { DetailLevel, RoadSurfaceType, WeatherPresetId, WorldId } from '../core/types';
import { TrimeshInput } from '../physics/VehiclePhysicsController';
import { CircuitCheckpoint } from '../tracks/AzureCoastCircuit';

export interface WorldCircuitRig {
  worldId?: WorldId;
  trackId?: string;
  root: THREE.Group;
  curve: THREE.CatmullRomCurve3;
  roadTrimesh: TrimeshInput;
  barrierTrimesh: TrimeshInput;
  spawnPosition: THREE.Vector3;
  spawnYawRad: number;
  checkpoints: CircuitCheckpoint[];
  resolveSurfaceAt?: (t: number, lateralOffset: number) => RoadSurfaceType;
  update: (
    elapsed: number,
    activeCheckpointIndex: number,
    playerPos?: THREE.Vector3,
    playerSpeedKmh?: number,
    countdownState?: { phase: string; countdownValue: number },
  ) => void;
  setAtmosphere: (mode: 'sunset' | 'night') => void;
  setWeather: (weatherId: WeatherPresetId) => void;
  setDetailLevel: (detail: DetailLevel) => void;
  dispose: () => void;
}
