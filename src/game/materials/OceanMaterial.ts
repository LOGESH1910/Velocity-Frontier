import * as THREE from 'three';
import { AssetManager } from '../../systems/assets/AssetManager';

export interface OceanMaterialRig {
  material: THREE.MeshStandardMaterial;
  setState: (params: {
    deepColor: string;
    shallowColor: string;
    waveScale: number;
    chop: number;
    sunColor: string;
    time: number;
  }) => void;
}

export function createOceanMaterial(assetManager: AssetManager, repeat = 44): OceanMaterialRig {
  const waterNormal = assetManager.getOrCreateCanvasTexture(
    'vf_ocean_normal_v3',
    256,
    256,
    (ctx, w, h) => {
      const img = ctx.createImageData(w, h);
      const data = img.data;
      const tau = Math.PI * 2;
      const waveHeight = (u: number, v: number): number => {
        const a = u * tau;
        const b = v * tau;
        return (
          Math.sin(a * 2 + b * 3) * 0.34 +
          Math.cos(a * 5 - b * 4 + 0.9) * 0.24 +
          Math.sin(a * 7 + b * 9 + 1.7) * 0.16 +
          Math.cos(a * 11 - b * 13 + 2.4) * 0.11 +
          Math.sin(a * 17 + b * 15 + 0.4) * 0.06
        );
      };
      const eps = 1 / w;
      for (let py = 0; py < h; py++) {
        const v = py / h;
        for (let px = 0; px < w; px++) {
          const u = px / w;
          const dx = (waveHeight(u + eps, v) - waveHeight(u - eps, v)) * 1.85;
          const dy = (waveHeight(u, v + eps) - waveHeight(u, v - eps)) * 1.85;
          const invLen = 1 / Math.sqrt(dx * dx + dy * dy + 1);
          const nx = -dx * invLen;
          const ny = -dy * invLen;
          const nz = invLen;
          const idx = (py * w + px) * 4;
          data[idx] = Math.round((nx * 0.5 + 0.5) * 255);
          data[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
          data[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
          data[idx + 3] = 255;
        }
      }
      ctx.putImageData(img, 0, 0);
    },
    { repeatX: repeat, repeatY: repeat },
  );

  const uniforms = {
    uTime: { value: 0 },
    uWaveScale: { value: 1.0 },
    uChop: { value: 0.42 },
    uDeepColor: { value: new THREE.Color('#0A5E6C') },
    uShallowColor: { value: new THREE.Color('#14979A') },
    uSunColor: { value: new THREE.Color('#FF9F54') },
  };

  const material = new THREE.MeshStandardMaterial({
    color: '#0E7B85',
    roughness: 0.18,
    metalness: 0.38,
    normalMap: waterNormal,
    normalScale: new THREE.Vector2(0.18, 0.18),
    envMapIntensity: 1.35,
  });

  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uniforms.uTime;
    shader.uniforms.uWaveScale = uniforms.uWaveScale;
    shader.uniforms.uChop = uniforms.uChop;
    shader.uniforms.uDeepColor = uniforms.uDeepColor;
    shader.uniforms.uShallowColor = uniforms.uShallowColor;
    shader.uniforms.uSunColor = uniforms.uSunColor;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uTime;
        uniform float uWaveScale;
        uniform float uChop;
        varying vec3 vOceanWorldPos;
        varying float vWaveCrest;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vec4 preWorld = modelMatrix * vec4(transformed, 1.0);
        float horizonAtten = 1.0 - smoothstep(90.0, 260.0, length(preWorld.xz));
        float s1 = sin(dot(preWorld.xz, vec2(0.037, 0.023)) + uTime * 1.15);
        float s2 = sin(dot(preWorld.xz, vec2(-0.029, 0.051)) - uTime * 1.48) * 0.6;
        float s3 = sin(dot(preWorld.xz, vec2(0.068, -0.044)) + uTime * 1.95) * 0.35;
        float waveHeight = (s1 + (s2 + s3) * uChop) * 0.42 * uWaveScale * horizonAtten;
        transformed.z += waveHeight;
        vWaveCrest = clamp((s1 + s2 + s3) * 0.32 + 0.5, 0.0, 1.0);`,
      )
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>
        vOceanWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`,
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uTime;
        uniform float uChop;
        uniform vec3 uDeepColor;
        uniform vec3 uShallowColor;
        uniform vec3 uSunColor;
        varying vec3 vOceanWorldPos;
        varying float vWaveCrest;`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        // Bathymetry variation + animated whitecap / shoreline foam streaks with horizon fade
        float distFade = 1.0 - smoothstep(75.0, 220.0, length(vOceanWorldPos.xz));
        float coastalBand = exp(-length(vOceanWorldPos.xz - vec2(95.0, -40.0)) * 0.0038);
        vec3 baseWater = mix(uDeepColor, uShallowColor, clamp(coastalBand * 0.85 + vWaveCrest * 0.24, 0.0, 1.0));
        float foamNoise = sin(dot(vOceanWorldPos.xz, vec2(0.21, 0.14)) + uTime * 1.4) * cos(dot(vOceanWorldPos.xz, vec2(-0.17, 0.24)) - uTime * 1.1);
        float whitecap = smoothstep(0.79 - uChop * 0.14, 0.96, vWaveCrest + foamNoise * 0.16) * distFade;
        diffuseColor.rgb = mix(baseWater, vec3(0.86, 0.93, 0.98), whitecap * (0.24 + uChop * 0.24));
        diffuseColor.rgb += uSunColor * pow(vWaveCrest, 5.0) * 0.06 * (0.35 + 0.65 * distFade);`,
      );
  };
  material.customProgramCacheKey = () => 'vf-ocean-gerstner-v3';

  const setState = (params: {
    deepColor: string;
    shallowColor: string;
    waveScale: number;
    chop: number;
    sunColor: string;
    time: number;
  }) => {
    uniforms.uDeepColor.value.set(params.deepColor);
    uniforms.uShallowColor.value.set(params.shallowColor);
    uniforms.uWaveScale.value = params.waveScale;
    uniforms.uChop.value = params.chop;
    uniforms.uSunColor.value.set(params.sunColor);
    uniforms.uTime.value = params.time;
    waterNormal.offset.x = (params.time * 0.018) % 1;
    waterNormal.offset.y = (params.time * 0.013) % 1;
  };

  return { material, setState };
}
