import * as THREE from 'three';
import { WeatherPresetId, WorldId } from '../core/types';
import { getWeatherAtmosphereParams } from './GraphicsQualityManager';

/**
 * Generates physically-inspired HDR-like equirectangular reflections
 * calibrated for each weather/time-of-day preset and world geography,
 * and updates optional live reflection probes on desktop ULTRA GPUs.
 */
export class EnvironmentReflections {
  private pmremGenerator: THREE.PMREMGenerator;
  private envTargets = new Map<string, THREE.WebGLRenderTarget>();
  private cubeRT: THREE.WebGLCubeRenderTarget | null = null;
  private cubeCamera: THREE.CubeCamera | null = null;
  private probeFrameCounter = 0;

  constructor(renderer: THREE.WebGLRenderer) {
    this.pmremGenerator = new THREE.PMREMGenerator(renderer);
    this.pmremGenerator.compileEquirectangularShader();
  }

  private buildEquirectangularTexture(preset: WeatherPresetId, worldId: WorldId): THREE.DataTexture {
    const params = getWeatherAtmosphereParams(preset, worldId);
    const width = 128;
    const height = 64;
    const data = new Uint8Array(width * height * 4);

    const topCol = new THREE.Color(params.skyTop);
    const midCol = new THREE.Color(params.skyMid);
    const horCol = new THREE.Color(params.skyHorizon);
    const sunCol = new THREE.Color(params.sunGlow);
    const oceanCol = new THREE.Color(
      worldId === 'dustline_desert'
        ? '#4D2B19'
        : worldId === 'apex_alpine'
          ? '#243648'
          : worldId === 'neon_metropolis'
            ? '#101829'
            : worldId === 'wildshadow_forest'
              ? '#10241A'
              : params.oceanDeepColor,
    );
    const sunDir = new THREE.Vector3(...params.sunDirection).normalize();

    const dir = new THREE.Vector3();
    const out = new THREE.Color();

    for (let y = 0; y < height; y++) {
      // v = 0 at bottom (ground/ocean), v = 1 at top (zenith)
      const v = y / (height - 1);
      const theta = (1 - v) * Math.PI; // 0 = zenith, PI = nadir
      const sinTheta = Math.sin(theta);
      const cosTheta = Math.cos(theta);

      for (let x = 0; x < width; x++) {
        const u = x / width;
        const phi = u * Math.PI * 2;
        dir.set(sinTheta * Math.cos(phi), cosTheta, sinTheta * Math.sin(phi)).normalize();

        if (dir.y >= 0) {
          const h = dir.y;
          out.copy(horCol).lerp(midCol, THREE.MathUtils.smoothstep(h, 0.0, 0.3));
          out.lerp(topCol, THREE.MathUtils.smoothstep(h, 0.25, 0.88));

          const sunDot = Math.max(0, dir.dot(sunDir));
          if (params.sunDiscIntensity > 0.05) {
            const glowScale = Math.pow(sunDot, 10) * 0.65 * params.sunDiscIntensity;
            out.r += sunCol.r * glowScale;
            out.g += sunCol.g * glowScale;
            out.b += sunCol.b * glowScale;
            const disc = Math.pow(sunDot, 110) * 1.45 * params.sunDiscIntensity;
            out.r += disc;
            out.g += disc * 0.94;
            out.b += disc * 0.82;
          }

          // Overhead soft studio light strips + equatorial horizon softboxes for crisp car flank sculpting
          const strip = Math.exp(-Math.pow((dir.y - 0.70) * 4.8, 2)) * (0.5 + 0.5 * Math.cos(phi * 2));
          const horizonRim = Math.exp(-Math.pow((dir.y - 0.08) * 6.5, 2)) * (0.45 + 0.55 * Math.sin(phi * 2 + 0.6));
          const stripPower = params.id === 'night' ? 0.44 : params.id === 'heavy_rain' ? 0.34 : 0.28;
          const rimPower = params.id === 'night' ? 0.32 : params.id === 'heavy_rain' ? 0.28 : 0.22;
          out.r += strip * stripPower + horizonRim * rimPower * (0.7 + horCol.r * 0.4);
          out.g += strip * stripPower * 1.02 + horizonRim * rimPower * (0.75 + horCol.g * 0.4);
          out.b += strip * stripPower * 1.08 + horizonRim * rimPower * (0.85 + horCol.b * 0.4);
        } else {
          // Ground / ocean hemisphere reflection with soft studio apron bounce near horizon
          const depth = Math.min(1, -dir.y * 2.2);
          out.copy(horCol).multiplyScalar(0.54).lerp(oceanCol, depth);
          const sunReflect = Math.max(0, dir.x * sunDir.x + dir.z * sunDir.z);
          const reflectScale = Math.pow(sunReflect, 16) * 0.28 * params.sunDiscIntensity;
          out.r += sunCol.r * reflectScale;
          out.g += sunCol.g * reflectScale;
          out.b += sunCol.b * reflectScale;
        }

        const idx = (y * width + x) * 4;
        data[idx] = Math.min(255, Math.max(0, Math.round(out.r * 255)));
        data[idx + 1] = Math.min(255, Math.max(0, Math.round(out.g * 255)));
        data[idx + 2] = Math.min(255, Math.max(0, Math.round(out.b * 255)));
        data[idx + 3] = 255;
      }
    }

    const tex = new THREE.DataTexture(data, width, height, THREE.RGBAFormat);
    tex.mapping = THREE.EquirectangularReflectionMapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.magFilter = THREE.LinearFilter;
    tex.minFilter = THREE.LinearFilter;
    tex.needsUpdate = true;
    return tex;
  }

  getEnvironmentTexture(preset: WeatherPresetId, worldId: WorldId = 'azure_coast'): THREE.Texture {
    const key = `${worldId}:${preset}`;
    const cached = this.envTargets.get(key);
    if (cached) return cached.texture;

    const equiTex = this.buildEquirectangularTexture(preset, worldId);
    const rt = this.pmremGenerator.fromEquirectangular(equiTex);
    equiTex.dispose();
    this.envTargets.set(key, rt);
    return rt.texture;
  }

  applyToScene(
    scene: THREE.Scene,
    preset: WeatherPresetId,
    intensity: number,
    worldId: WorldId = 'azure_coast',
  ): void {
    scene.environment = this.getEnvironmentTexture(preset, worldId);
    scene.environmentIntensity = intensity;
  }

  updateDynamicProbe(
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    focusObject: THREE.Object3D | null,
    enabled: boolean,
    probeSize: number,
  ): void {
    if (!enabled || !focusObject) return;
    this.probeFrameCounter += 1;
    if (this.probeFrameCounter % 16 !== 1) return;

    if (!this.cubeRT || this.cubeRT.width !== probeSize) {
      this.cubeRT?.dispose();
      this.cubeRT = new THREE.WebGLCubeRenderTarget(probeSize, {
        generateMipmaps: true,
        minFilter: THREE.LinearMipmapLinearFilter,
      });
      this.cubeCamera = new THREE.CubeCamera(0.5, 450, this.cubeRT);
    }

    if (!this.cubeCamera) return;
    focusObject.getWorldPosition(this.cubeCamera.position);
    this.cubeCamera.position.y += 1.05;
    const prevVisible = focusObject.visible;
    focusObject.visible = false;
    this.cubeCamera.update(renderer, scene);
    focusObject.visible = prevVisible;
    scene.environment = this.cubeRT.texture;
  }

  dispose(): void {
    for (const rt of this.envTargets.values()) {
      rt.dispose();
    }
    this.envTargets.clear();
    this.cubeRT?.dispose();
    this.cubeRT = null;
    this.cubeCamera = null;
    this.pmremGenerator.dispose();
  }
}
