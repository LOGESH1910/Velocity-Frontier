import * as THREE from 'three';
import { AssetManager } from '../../systems/assets/AssetManager';
import { VehicleCustomization } from '../core/types';

export interface AutomotivePaintRig {
  material: THREE.MeshPhysicalMaterial;
  setCustomization: (cust: VehicleCustomization) => void;
  setWetness: (wetness: number, time?: number) => void;
}

function getFlakeNormalTexture(assetManager: AssetManager): THREE.CanvasTexture {
  return assetManager.getOrCreateCanvasTexture(
    'vf_automotive_flake_normal_v1',
    256,
    256,
    (ctx) => {
      ctx.fillStyle = 'rgb(128, 128, 255)';
      ctx.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 4200; i++) {
        const h1 = Math.abs(Math.sin(i * 12.9898 + 1.23) * 43758.5453) % 1;
        const h2 = Math.abs(Math.sin(i * 78.233 + 4.56) * 24634.6345) % 1;
        const h3 = Math.abs(Math.sin(i * 45.164 + 7.89) * 19283.1234) % 1;
        const x = Math.floor(h1 * 256);
        const y = Math.floor(h2 * 256);
        const nx = Math.round(112 + h3 * 32);
        const ny = Math.round(112 + ((h1 * 7) % 1) * 32);
        ctx.fillStyle = `rgb(${nx}, ${ny}, 252)`;
        ctx.fillRect(x, y, 2, 2);
      }
    },
    { repeatX: 16, repeatY: 16 },
  );
}

function getMicroImperfectionRoughnessMap(assetManager: AssetManager): THREE.CanvasTexture {
  return assetManager.getOrCreateCanvasTexture(
    'vf_automotive_clearcoat_roughness_v1',
    256,
    256,
    (ctx) => {
      ctx.fillStyle = 'rgb(28, 28, 28)';
      ctx.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 2400; i++) {
        const h1 = Math.abs(Math.sin(i * 31.71 + 5.1) * 43758.5453) % 1;
        const h2 = Math.abs(Math.sin(i * 63.19 + 9.4) * 24634.6345) % 1;
        const v = 18 + Math.floor(((h1 + h2) * 0.5) * 32);
        ctx.fillStyle = `rgb(${v}, ${v}, ${v})`;
        ctx.fillRect(Math.floor(h1 * 256), Math.floor(h2 * 256), 3, 3);
      }
    },
    { repeatX: 10, repeatY: 10 },
  );
}

export function createAutomotivePaintMaterial(
  assetManager: AssetManager,
  customization: VehicleCustomization,
): AutomotivePaintRig {
  const flakeNormal = getFlakeNormalTexture(assetManager);
  const microRoughness = getMicroImperfectionRoughnessMap(assetManager);

  const uniforms = {
    uWetness: { value: 0.0 },
    uTime: { value: 0.0 },
    uFlakeIntensity: { value: 0.65 },
  };

  const material = new THREE.MeshPhysicalMaterial({
    color: customization.paintColor,
    metalness:
      customization.finish === 'matte'
        ? 0.18
        : customization.finish === 'satin'
          ? 0.46
          : customization.finish === 'pearl'
            ? 0.68
            : 0.84,
    roughness:
      customization.finish === 'matte'
        ? 0.68
        : customization.finish === 'satin'
          ? 0.42
          : customization.finish === 'pearl'
            ? 0.14
            : 0.17,
    clearcoat: customization.finish === 'matte' ? 0.04 : customization.finish === 'satin' ? 0.24 : 1.0,
    clearcoatRoughness: customization.finish === 'matte' ? 0.65 : customization.finish === 'satin' ? 0.36 : 0.045,
    clearcoatRoughnessMap: microRoughness,
    normalMap: flakeNormal,
    normalScale: new THREE.Vector2(0.045, 0.045),
    iridescence: customization.finish === 'pearl' ? 0.82 : 0.08,
    iridescenceIOR: 1.42,
    specularIntensity: 1.0,
    envMapIntensity: 1.48,
  });

  material.onBeforeCompile = (shader) => {
    shader.uniforms.uWetness = uniforms.uWetness;
    shader.uniforms.uTime = uniforms.uTime;
    shader.uniforms.uFlakeIntensity = uniforms.uFlakeIntensity;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vPaintWorldPos;`,
      )
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>
        vPaintWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`,
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uWetness;
        uniform float uTime;
        uniform float uFlakeIntensity;
        varying vec3 vPaintWorldPos;

        float vfHash21(vec2 p) {
          p = fract(p * vec2(123.34, 456.21));
          p += dot(p, p + 45.32);
          return fract(p.x * p.y);
        }`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        // Multi-layer metallic flake glint + subtle Fresnel richness along curved shoulder panels
        float flakeSparkle = vfHash21(floor(vPaintWorldPos.xz * 280.0 + vPaintWorldPos.y * 190.0));
        float flakeBoost = smoothstep(0.84, 0.99, flakeSparkle) * uFlakeIntensity * 0.22;
        diffuseColor.rgb += diffuseColor.rgb * flakeBoost;

        // Subtle lower-sill coastal road dust / dark moisture weighting near y < 0.24
        float lowerWear = 1.0 - smoothstep(0.08, 0.28, vPaintWorldPos.y);
        diffuseColor.rgb *= mix(1.0, 0.84, lowerWear * (0.28 + uWetness * 0.35));`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        // Rain micro-beads tighten clearcoat reflectivity and vary lower-panel roughness
        float lowerSill = 1.0 - smoothstep(0.10, 0.26, vPaintWorldPos.y);
        roughnessFactor = clamp(roughnessFactor + lowerSill * 0.06 * (1.0 - uWetness * 0.7), 0.04, 0.85);
        roughnessFactor = mix(roughnessFactor, max(0.04, roughnessFactor * 0.68), uWetness);`,
      );
  };
  material.customProgramCacheKey = () => 'vf-automotive-paint-v1';

  const setCustomization = (cust: VehicleCustomization) => {
    material.color.set(cust.paintColor);
    material.metalness =
      cust.finish === 'matte' ? 0.18 : cust.finish === 'satin' ? 0.46 : cust.finish === 'pearl' ? 0.68 : 0.84;
    material.roughness =
      cust.finish === 'matte' ? 0.68 : cust.finish === 'satin' ? 0.42 : cust.finish === 'pearl' ? 0.14 : 0.17;
    material.clearcoat = cust.finish === 'matte' ? 0.04 : cust.finish === 'satin' ? 0.24 : 1.0;
    material.clearcoatRoughness = cust.finish === 'matte' ? 0.65 : cust.finish === 'satin' ? 0.36 : 0.045;
    material.iridescence = cust.finish === 'pearl' ? 0.82 : 0.08;
    uniforms.uFlakeIntensity.value =
      cust.finish === 'matte' ? 0.08 : cust.finish === 'satin' ? 0.28 : cust.finish === 'pearl' ? 0.85 : 0.68;
    material.normalScale.setScalar(cust.finish === 'matte' ? 0.012 : cust.finish === 'satin' ? 0.025 : 0.045);
    material.needsUpdate = true;
  };

  const setWetness = (wetness: number, time = 0) => {
    uniforms.uWetness.value = THREE.MathUtils.clamp(wetness, 0, 1);
    uniforms.uTime.value = time;
  };

  return {
    material,
    setCustomization,
    setWetness,
  };
}
