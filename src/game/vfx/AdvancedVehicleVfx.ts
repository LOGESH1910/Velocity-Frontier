import * as THREE from 'three';
import { ParticleDensity, VehicleRuntimeState, WeatherPresetId, WorldId } from '../core/types';
import { getWeatherAtmosphereParams, WeatherAtmosphereParams } from '../rendering/GraphicsQualityManager';
import { SURFACE_PROFILES } from '../physics/SurfacePhysicsManager';
import { CinematicEffects } from './CinematicEffects';
import { EnvironmentalEffects } from './EnvironmentalEffects';
import { ExhaustEffects } from './ExhaustEffects';
import { TireEffects } from './TireEffects';
import { computeVehicleVfxProfile } from './vfxLogic';
import { WeatherEffects } from './WeatherEffects';

function createSoftParticleSprite(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.45, 'rgba(255,255,255,0.58)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class AdvancedVehicleVfx {
  public readonly root = new THREE.Group();

  private softTex: THREE.CanvasTexture | null;
  private exhaust: ExhaustEffects;
  private tires: TireEffects;
  private weatherVfx: WeatherEffects;
  private envVfx: EnvironmentalEffects;
  private cinematic: CinematicEffects;

  private densityScale = 1.0;
  private worldId: WorldId = 'azure_coast';
  private weatherId: WeatherPresetId = 'clear_sunset';
  private weatherParams: WeatherAtmosphereParams = getWeatherAtmosphereParams('clear_sunset');
  private prevThrottle = 0;
  private readonly _carPos = new THREE.Vector3();

  constructor() {
    this.root.name = 'AdvancedVehicleVfxRoot';
    this.softTex = createSoftParticleSprite();
    this.exhaust = new ExhaustEffects(this.root, this.softTex);
    this.tires = new TireEffects(this.root, this.softTex);
    this.weatherVfx = new WeatherEffects(this.root, this.softTex);
    this.envVfx = new EnvironmentalEffects(this.root, this.softTex);
    this.cinematic = new CinematicEffects(this.root, this.softTex);
  }

  setDensity(density: ParticleDensity): void {
    this.densityScale = density === 'low' ? 0.35 : density === 'medium' ? 0.72 : 1.0;
    this.applyWeatherState();
  }

  setWeather(weatherId: WeatherPresetId, worldId: WorldId = this.worldId): void {
    this.weatherId = weatherId;
    this.worldId = worldId;
    this.weatherParams = getWeatherAtmosphereParams(weatherId, worldId);
    this.applyWeatherState();
  }

  private applyWeatherState(): void {
    this.tires.setSprayColor(this.weatherParams.waterSprayColor, this.weatherParams.asphaltWetness);
    this.weatherVfx.setWeather(
      this.weatherParams.rainIntensity,
      this.weatherParams.windStrength,
      this.densityScale,
      this.weatherParams.precipitationKind ?? 'rain',
    );
    this.envVfx.setWeather(this.weatherId, this.densityScale, this.worldId);
  }

  triggerFinishBurst(carPos: THREE.Vector3): void {
    this.cinematic.triggerFinishBurst(carPos);
  }

  reset(): void {
    this.prevThrottle = 0;
    this.cinematic.reset();
  }

  update(dt: number, carObj: THREE.Object3D, state: VehicleRuntimeState): void {
    carObj.getWorldPosition(this._carPos);
    const surfProfile = SURFACE_PROFILES[state.surfaceType ?? 'dry_asphalt'];
    const kickup = surfProfile?.particleKickupRate ?? 0;
    if (kickup > 0.1) {
      this.tires.setSprayColor(surfProfile.sprayColor, Math.max(this.weatherParams.asphaltWetness, 0.25));
    } else {
      this.tires.setSprayColor(this.weatherParams.waterSprayColor, this.weatherParams.asphaltWetness);
    }

    const profile = computeVehicleVfxProfile(
      state,
      this.weatherParams,
      this.prevThrottle,
      this.densityScale,
      kickup,
    );
    this.prevThrottle = state.throttle;

    this.exhaust.update(dt, carObj, state, profile, this.densityScale);
    this.tires.update(dt, carObj, state, profile);
    this.weatherVfx.update(dt, this._carPos);
    this.envVfx.update(dt, this._carPos);
    this.cinematic.update(dt, carObj, profile);
  }

  dispose(): void {
    this.exhaust.dispose();
    this.tires.dispose();
    this.weatherVfx.dispose();
    this.envVfx.dispose();
    this.cinematic.dispose();
    this.softTex?.dispose();
  }
}
