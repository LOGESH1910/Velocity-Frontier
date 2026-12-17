import * as THREE from 'three';
import { AssetManager } from '../../systems/assets/AssetManager';
import { GameSettings, GraphicsQualityProfile, VehicleCustomization, VehicleId, WeatherPresetId } from '../core/types';
import { buildCoastalShowcaseEnv, GarageWorkshopZone, ShowcaseEnvironmentRig } from '../environments/CoastalShowcaseEnv';
import { AdvancedLighting } from '../rendering/AdvancedLighting';
import { EnvironmentReflections } from '../rendering/EnvironmentReflections';
import { getWeatherAtmosphereParams, resolveQualityProfile } from '../rendering/GraphicsQualityManager';
import { VehicleManager } from '../vehicles/VehicleManager';
import { VfxManager } from '../vfx/VfxManager';

export class ShowcaseScene {
  public readonly scene: THREE.Scene;
  private envRig: ShowcaseEnvironmentRig;
  private vehicleManager: VehicleManager;
  private vfxManager: VfxManager;
  private lighting: AdvancedLighting;
  private reflections: EnvironmentReflections | null = null;
  private rendererRef: THREE.WebGLRenderer | null = null;

  private activeWeather: WeatherPresetId = 'clear_sunset';
  private activeProfile: GraphicsQualityProfile | null = null;
  private wetness = 0;
  private elapsed = 0;

  constructor(_assetManager: AssetManager, vehicleManager: VehicleManager) {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#080B10');

    this.vehicleManager = vehicleManager;
    this.envRig = buildCoastalShowcaseEnv(_assetManager);
    this.scene.add(this.envRig.root);

    this.vfxManager = new VfxManager();
    this.scene.add(this.vfxManager.root);

    this.lighting = new AdvancedLighting(this.scene, { mode: 'showcase' });
  }

  initEnvironmentMap(renderer: THREE.WebGLRenderer): void {
    if (this.reflections) return;
    this.rendererRef = renderer;
    this.reflections = new EnvironmentReflections(renderer);
    this.reflections.applyToScene(this.scene, this.activeWeather, 1.0);
  }

  async setShowcaseVehicle(
    vehicleId: VehicleId,
    customization: VehicleCustomization,
    damageConditionPct = 100,
  ): Promise<void> {
    await this.vehicleManager.mountShowcaseVehicle(
      this.envRig.turntableGroup,
      vehicleId,
      customization,
    );
    this.vehicleManager.setDamageState(damageConditionPct);
    this.vehicleManager.setWeatherState(this.wetness, this.elapsed);
  }

  setVehicleDamageState(overallConditionPct: number): void {
    this.vehicleManager.setDamageState(overallConditionPct);
  }

  setWorkshopZone(zone: GarageWorkshopZone): void {
    this.envRig.setWorkshopZone?.(zone);
  }

  updateCustomization(customization: VehicleCustomization): void {
    this.vehicleManager.updateCustomization(customization);
  }

  applySettings(settings: GameSettings, isSoftwareGl: boolean): void {
    const { graphics, weatherPreset } = settings;
    this.activeWeather = weatherPreset;
    const profile = resolveQualityProfile(graphics, isSoftwareGl, false);
    this.activeProfile = profile;

    const weatherParams = getWeatherAtmosphereParams(weatherPreset);
    this.wetness = weatherParams.asphaltWetness;

    this.envRig.setWeather(weatherPreset);
    this.envRig.setDetailLevel(graphics.environmentDetail);
    this.vfxManager.setDensity(graphics.particles);
    this.vfxManager.setWeather(weatherPreset);
    this.lighting.applyWeatherAndQuality(weatherPreset, profile, isSoftwareGl);
    this.reflections?.applyToScene(this.scene, weatherPreset, profile.reflectionIntensity);
    this.vehicleManager.setWeatherState(this.wetness, this.elapsed);
  }

  update(dt: number, spinTurntable: boolean): void {
    this.elapsed += dt;
    this.envRig.update(spinTurntable ? dt : 0, this.elapsed);
    this.vfxManager.update(dt);
    this.vehicleManager.setWeatherState(this.wetness, this.elapsed);

    if (this.rendererRef && this.reflections && this.activeProfile) {
      this.reflections.updateDynamicProbe(
        this.rendererRef,
        this.scene,
        this.vehicleManager.getActiveRig()?.root ?? null,
        this.activeProfile.dynamicProbeEnabled,
        this.activeProfile.dynamicProbeSize,
      );
    }
  }

  dispose(): void {
    this.vehicleManager.dispose();
    this.envRig.dispose();
    this.vfxManager.dispose();
    this.lighting.dispose();
    this.reflections?.dispose();
    this.reflections = null;
  }
}
