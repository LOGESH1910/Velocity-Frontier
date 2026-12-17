import * as THREE from 'three';
import { AssetManager } from '../../systems/assets/AssetManager';

export function createCarbonFiberMaterial(assetManager: AssetManager): THREE.MeshPhysicalMaterial {
  const carbonAlbedo = assetManager.getOrCreateCanvasTexture(
    'vf_carbon_twill_albedo_v2',
    128,
    128,
    (ctx) => {
      ctx.fillStyle = '#0B0E14';
      ctx.fillRect(0, 0, 128, 128);
      for (let y = 0; y < 128; y += 8) {
        for (let x = 0; x < 128; x += 8) {
          const diag = ((x + y) / 8) % 4;
          const shade = diag === 0 ? '#222A38' : diag === 1 ? '#181E28' : diag === 2 ? '#11161F' : '#090C11';
          ctx.fillStyle = shade;
          ctx.fillRect(x, y, 7, 7);
          ctx.fillStyle = 'rgba(255,255,255,0.035)';
          ctx.fillRect(x + 1, y + 1, 5, 2);
        }
      }
    },
    { colorSpace: THREE.SRGBColorSpace, repeatX: 7, repeatY: 7 },
  );

  const carbonNormal = assetManager.getOrCreateCanvasTexture(
    'vf_carbon_twill_normal_v2',
    128,
    128,
    (ctx) => {
      ctx.fillStyle = 'rgb(128, 128, 255)';
      ctx.fillRect(0, 0, 128, 128);
      for (let y = 0; y < 128; y += 8) {
        for (let x = 0; x < 128; x += 8) {
          const diag = ((x + y) / 8) % 2 === 0;
          ctx.fillStyle = diag ? 'rgb(146, 134, 248)' : 'rgb(112, 122, 248)';
          ctx.fillRect(x, y, 7, 4);
          ctx.fillStyle = diag ? 'rgb(120, 146, 248)' : 'rgb(138, 110, 248)';
          ctx.fillRect(x, y + 4, 7, 4);
        }
      }
    },
    { repeatX: 7, repeatY: 7 },
  );

  return new THREE.MeshPhysicalMaterial({
    color: '#E5EBF5',
    map: carbonAlbedo,
    normalMap: carbonNormal,
    normalScale: new THREE.Vector2(0.32, 0.32),
    roughness: 0.36,
    metalness: 0.24,
    clearcoat: 0.92,
    clearcoatRoughness: 0.14,
    sheen: 0.22,
    sheenColor: new THREE.Color('#64748B'),
    envMapIntensity: 0.95,
  });
}
