import * as THREE from 'three';
import { AssetManager } from '../../systems/assets/AssetManager';

export interface RoadMaterialRig {
  material: THREE.MeshStandardMaterial;
  setWetness: (wetness: number, puddleCoverage: number, time?: number) => void;
}

export function createRoadMaterial(assetManager: AssetManager): RoadMaterialRig {
  const asphaltAlbedo = assetManager.getOrCreateCanvasTexture(
    'vf_azure_asphalt_albedo_v3',
    512,
    512,
    (ctx) => {
      ctx.fillStyle = '#1D222D';
      ctx.fillRect(0, 0, 512, 512);

      // Subtle tire rubber darkening along dual racing lanes
      const leftLane = ctx.createLinearGradient(70, 0, 210, 0);
      leftLane.addColorStop(0, 'rgba(8,10,14,0)');
      leftLane.addColorStop(0.5, 'rgba(8,10,14,0.22)');
      leftLane.addColorStop(1, 'rgba(8,10,14,0)');
      ctx.fillStyle = leftLane;
      ctx.fillRect(70, 0, 140, 512);

      const rightLane = ctx.createLinearGradient(302, 0, 442, 0);
      rightLane.addColorStop(0, 'rgba(8,10,14,0)');
      rightLane.addColorStop(0.5, 'rgba(8,10,14,0.22)');
      rightLane.addColorStop(1, 'rgba(8,10,14,0)');
      ctx.fillStyle = rightLane;
      ctx.fillRect(302, 0, 140, 512);

      // Mineral aggregate grain
      for (let i = 0; i < 9500; i++) {
        const h1 = Math.abs(Math.sin(i * 12.9898 + 78.233) * 43758.5453) % 1;
        const h2 = Math.abs(Math.sin(i * 93.9898 + 67.345) * 24634.6345) % 1;
        const x = Math.floor(h1 * 512);
        const y = Math.floor(h2 * 512);
        ctx.fillStyle = i % 3 === 0 ? 'rgba(255,255,255,0.032)' : 'rgba(0,0,0,0.085)';
        ctx.fillRect(x, y, 2, 2);
      }

      // Detailed FIA-style beveled red & white apex curbing along shoulders
      for (let y = 0; y < 512; y += 64) {
        ctx.fillStyle = (y / 64) % 2 === 0 ? '#D9383A' : '#E8EDF5';
        ctx.fillRect(0, y, 22, 64);
        ctx.fillRect(490, y, 22, 64);
        ctx.fillStyle = 'rgba(0,0,0,0.24)';
        ctx.fillRect(20, y, 3, 64);
        ctx.fillRect(489, y, 3, 64);
      }

      // Crisp shoulder boundary lines
      ctx.fillStyle = '#E6ECF5';
      ctx.fillRect(28, 0, 7, 512);
      ctx.fillRect(477, 0, 7, 512);

      // Amber dashed centerline
      ctx.fillStyle = '#F5B942';
      for (let y = 16; y < 512; y += 96) {
        ctx.fillRect(252, y, 8, 52);
      }
    },
    { colorSpace: THREE.SRGBColorSpace, repeatX: 1, repeatY: 165 },
  );

  const asphaltNormal = assetManager.getOrCreateCanvasTexture(
    'vf_azure_asphalt_normal_v3',
    256,
    256,
    (ctx) => {
      ctx.fillStyle = 'rgb(128, 128, 255)';
      ctx.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 6500; i++) {
        const h1 = Math.abs(Math.sin(i * 19.31 + 3.17) * 43758.5453) % 1;
        const h2 = Math.abs(Math.sin(i * 41.73 + 9.81) * 24634.6345) % 1;
        const nx = Math.round(108 + h1 * 40);
        const ny = Math.round(108 + h2 * 40);
        ctx.fillStyle = `rgb(${nx}, ${ny}, 242)`;
        ctx.fillRect(Math.floor(h1 * 256), Math.floor(h2 * 256), 2, 2);
      }
    },
    { repeatX: 6, repeatY: 220 },
  );

  const uniforms = {
    uWetness: { value: 0.0 },
    uPuddleCoverage: { value: 0.0 },
    uTime: { value: 0.0 },
  };

  const material = new THREE.MeshStandardMaterial({
    map: asphaltAlbedo,
    normalMap: asphaltNormal,
    normalScale: new THREE.Vector2(0.45, 0.45),
    roughness: 0.84,
    metalness: 0.08,
    envMapIntensity: 1.0,
  });

  material.onBeforeCompile = (shader) => {
    shader.uniforms.uWetness = uniforms.uWetness;
    shader.uniforms.uPuddleCoverage = uniforms.uPuddleCoverage;
    shader.uniforms.uTime = uniforms.uTime;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vRoadWorldPos;`,
      )
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>
        vRoadWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`,
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uWetness;
        uniform float uPuddleCoverage;
        uniform float uTime;
        varying vec3 vRoadWorldPos;

        float roadNoise2(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          float a = fract(sin(dot(i, vec2(127.1, 311.7))) * 43758.5453);
          float b = fract(sin(dot(i + vec2(1.0, 0.0), vec2(127.1, 311.7))) * 43758.5453);
          float c = fract(sin(dot(i + vec2(0.0, 1.0), vec2(127.1, 311.7))) * 43758.5453);
          float d = fract(sin(dot(i + vec2(1.0, 1.0), vec2(127.1, 311.7))) * 43758.5453);
          return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
        }`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float puddleSample = roadNoise2(vRoadWorldPos.xz * 0.14) * 0.65 + roadNoise2(vRoadWorldPos.xz * 0.39) * 0.35;
        float puddleThresh = mix(1.05, 0.36, uPuddleCoverage);
        float puddleMask = smoothstep(puddleThresh, puddleThresh + 0.16, puddleSample) * uWetness;
        // Wet asphalt darkens naturally; deep puddles look mirror-dark
        diffuseColor.rgb *= mix(1.0, 0.68, uWetness);
        diffuseColor.rgb *= mix(1.0, 0.56, puddleMask);`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        float pNoise = roadNoise2(vRoadWorldPos.xz * 0.14) * 0.65 + roadNoise2(vRoadWorldPos.xz * 0.39) * 0.35;
        float pThresh = mix(1.05, 0.36, uPuddleCoverage);
        float pMask = smoothstep(pThresh, pThresh + 0.16, pNoise) * uWetness;
        float dampRoughness = mix(roughnessFactor, 0.34, uWetness * 0.85);
        roughnessFactor = mix(dampRoughness, 0.05, pMask);`,
      );
  };
  material.customProgramCacheKey = () => 'vf-azure-road-wetness-v1';

  const setWetness = (wetness: number, puddleCoverage: number, time = 0) => {
    const w = THREE.MathUtils.clamp(wetness, 0, 1);
    uniforms.uWetness.value = w;
    uniforms.uPuddleCoverage.value = THREE.MathUtils.clamp(puddleCoverage, 0, 1);
    uniforms.uTime.value = time;
    material.normalScale.setScalar(THREE.MathUtils.lerp(0.45, 0.16, w));
    material.envMapIntensity = THREE.MathUtils.lerp(0.95, 1.48, w);
  };

  return { material, setWetness };
}
