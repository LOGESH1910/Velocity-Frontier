import * as THREE from 'three';
import { AssetManager } from '../../systems/assets/AssetManager';

export interface GlassMaterialRig {
  material: THREE.MeshPhysicalMaterial;
  setWetness: (wetness: number, time: number) => void;
}

export function createAutomotiveGlassMaterial(assetManager: AssetManager): GlassMaterialRig {
  const rainBeadNormal = assetManager.getOrCreateCanvasTexture(
    'vf_glass_raindrop_normal_v1',
    128,
    128,
    (ctx) => {
      ctx.fillStyle = 'rgb(128, 128, 255)';
      ctx.fillRect(0, 0, 128, 128);
      for (let i = 0; i < 90; i++) {
        const x = ((i * 47) % 118) + 5;
        const y = ((i * 83) % 118) + 5;
        const r = 1.5 + (i % 3);
        const grad = ctx.createRadialGradient(x - 1, y - 1, 0, x, y, r);
        grad.addColorStop(0, 'rgb(165, 165, 255)');
        grad.addColorStop(0.7, 'rgb(110, 145, 245)');
        grad.addColorStop(1, 'rgb(128, 128, 255)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
    },
    { repeatX: 3, repeatY: 3 },
  );

  const material = new THREE.MeshPhysicalMaterial({
    color: '#060D18',
    metalness: 0.14,
    roughness: 0.04,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
    ior: 1.52,
    reflectivity: 0.98,
    specularIntensity: 1.0,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
    normalMap: rainBeadNormal,
    normalScale: new THREE.Vector2(0, 0),
    envMapIntensity: 1.35,
  });

  const setWetness = (wetness: number, time: number) => {
    const w = THREE.MathUtils.clamp(wetness, 0, 1);
    const scale = w > 0.3 ? (w - 0.3) * 0.22 : 0;
    material.normalScale.set(scale, scale);
    rainBeadNormal.offset.y = (time * 0.16 * w) % 1;
  };

  return { material, setWetness };
}
