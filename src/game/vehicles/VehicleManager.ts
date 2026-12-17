import * as THREE from 'three';
import { AssetManager } from '../../systems/assets/AssetManager';
import { VehicleCustomization, VehicleId, VehicleSpec } from '../core/types';
import { getVehicleById } from './vehicleCatalog';
import { VortexXRig, buildVortexXShowcaseModel } from './VortexXBuilder';

export class VehicleManager {
  private activeRig: VortexXRig | null = null;
  private activeExternalGroup: THREE.Group | null = null;
  private activeVehicleId: VehicleId = 'vortex_x';
  private assetManager: AssetManager;

  constructor(assetManager: AssetManager) {
    this.assetManager = assetManager;
  }

  private createCarbonTexture(): THREE.CanvasTexture {
    return this.assetManager.getOrCreateCanvasTexture(
      'procedural_carbon_2x2',
      64,
      64,
      (ctx) => {
        ctx.fillStyle = '#0A0D12';
        ctx.fillRect(0, 0, 64, 64);
        for (let y = 0; y < 64; y += 8) {
          for (let x = 0; x < 64; x += 8) {
            ctx.fillStyle = ((x + y) / 8) % 2 === 0 ? '#181E28' : '#080A0E';
            ctx.fillRect(x, y, 6, 4);
          }
        }
      },
      { colorSpace: THREE.SRGBColorSpace, repeatX: 6, repeatY: 6 },
    );
  }

  private createTreadTexture(): THREE.CanvasTexture {
    return this.assetManager.getOrCreateCanvasTexture(
      'procedural_tire_tread',
      128,
      256,
      (ctx) => {
        ctx.fillStyle = '#15181F';
        ctx.fillRect(0, 0, 128, 256);
        ctx.strokeStyle = '#090A0D';
        ctx.lineWidth = 4;
        for (let y = 0; y < 256; y += 16) {
          ctx.beginPath();
          ctx.moveTo(22, y);
          ctx.lineTo(54, y + 10);
          ctx.moveTo(106, y);
          ctx.lineTo(74, y + 10);
          ctx.stroke();
        }
      },
      { colorSpace: THREE.SRGBColorSpace, repeatX: 1, repeatY: 3 },
    );
  }

  async mountShowcaseVehicle(
    parent: THREE.Object3D,
    vehicleId: VehicleId,
    customization: VehicleCustomization,
  ): Promise<THREE.Object3D> {
    this.clearCurrent(parent);
    this.activeVehicleId = vehicleId;
    const spec: VehicleSpec = getVehicleById(vehicleId);

    // Ready for Meshy AI GLB models when modelUrl is provided
    if (spec.modelUrl) {
      const gltfScene = await this.assetManager.loadGltfModel(spec.modelUrl);
      if (gltfScene) {
        this.assetManager.inspectModel(gltfScene);
        this.activeExternalGroup = gltfScene;
        parent.add(gltfScene);
        return gltfScene;
      }
    }

    const rig = buildVortexXShowcaseModel(
      spec,
      customization,
      this.createCarbonTexture(),
      this.createTreadTexture(),
      this.assetManager,
    );

    // Give subtle stance/scale nuance when inspecting different vehicle classes in Phase 1
    if (spec.vehicleClass === 'Off-Road Buggy' || spec.vehicleClass === 'Performance SUV') {
      rig.root.position.y = 0.08;
      rig.root.scale.set(1.04, 1.12, 0.98);
    } else if (spec.vehicleClass === 'Muscle') {
      rig.root.scale.set(1.02, 1.04, 1.02);
    }

    this.activeRig = rig;
    parent.add(rig.root);
    return rig.root;
  }

  getActiveRig(): VortexXRig | null {
    return this.activeRig;
  }

  setWeatherState(wetness: number, time: number): void {
    this.activeRig?.setWeatherState(wetness, time);
  }

  setDamageState(overallConditionPct: number): void {
    this.activeRig?.setDamageState?.(overallConditionPct);
  }

  updateCustomization(customization: VehicleCustomization): void {
    if (!this.activeRig) return;
    const spec = getVehicleById(this.activeVehicleId);
    this.activeRig.applyCustomization(customization, spec);
  }

  clearCurrent(parent?: THREE.Object3D): void {
    if (this.activeRig) {
      parent?.remove(this.activeRig.root);
      this.activeRig.dispose();
      this.activeRig = null;
    }
    if (this.activeExternalGroup) {
      parent?.remove(this.activeExternalGroup);
      this.activeExternalGroup = null;
    }
  }

  dispose(): void {
    this.clearCurrent();
  }
}
