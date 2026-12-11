import * as THREE from 'three';
import { GLTFLoader, GLTF } from 'three/addons/loaders/GLTFLoader.js';

export interface InspectedModelMeta {
  dimensions: THREE.Vector3;
  center: THREE.Vector3;
  meshCount: number;
  materialNames: string[];
}

export class AssetManager {
  private gltfLoader = new GLTFLoader();
  private gltfCache = new Map<string, GLTF>();
  private textureCache = new Map<string, THREE.Texture>();
  private maxAnisotropy = 4;

  setMaxAnisotropy(aniso: number): void {
    this.maxAnisotropy = Math.max(1, aniso);
    for (const tex of this.textureCache.values()) {
      tex.anisotropy = this.maxAnisotropy;
      tex.needsUpdate = true;
    }
  }

  async loadManifest(): Promise<Record<string, unknown> | null> {
    try {
      const res = await fetch('/assets/manifest.json');
      if (!res.ok) return null;
      return (await res.json()) as Record<string, unknown>;
    } catch {
      return null;
    }
  }

  /**
   * Loads a Meshy AI / external GLB or GLTF model when provided and caches the parsed scene.
   * Returns null cleanly if no URL is available so procedural vehicle builders take over.
   */
  async loadGltfModel(url: string): Promise<THREE.Group | null> {
    if (!url) return null;
    const cached = this.gltfCache.get(url);
    if (cached) return cached.scene.clone(true);

    try {
      const gltf = await this.gltfLoader.loadAsync(url);
      this.gltfCache.set(url, gltf);
      return gltf.scene.clone(true);
    } catch {
      return null;
    }
  }

  /**
   * Inspects imported GLB/GLTF hierarchy for dimensions, ground pivot alignment, and materials.
   */
  inspectModel(group: THREE.Object3D): InspectedModelMeta {
    const box = new THREE.Box3().setFromObject(group);
    const dimensions = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(dimensions);
    box.getCenter(center);

    let meshCount = 0;
    const matNames = new Set<string>();
    group.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        meshCount += 1;
        const m = (obj as THREE.Mesh).material;
        if (Array.isArray(m)) {
          m.forEach((entry) => matNames.add(entry.name || entry.type));
        } else if (m) {
          matNames.add(m.name || m.type);
        }
      }
    });

    return {
      dimensions,
      center,
      meshCount,
      materialNames: Array.from(matNames),
    };
  }

  getOrCreateCanvasTexture(
    key: string,
    width: number,
    height: number,
    draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
    options?: {
      colorSpace?: THREE.ColorSpace;
      repeatX?: number;
      repeatY?: number;
    },
  ): THREE.CanvasTexture {
    const existing = this.textureCache.get(key);
    if (existing instanceof THREE.CanvasTexture) return existing;

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d')!;
    draw(ctx, width, height);

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(options?.repeatX ?? 1, options?.repeatY ?? 1);
    tex.colorSpace = options?.colorSpace ?? THREE.NoColorSpace;
    tex.anisotropy = this.maxAnisotropy;
    tex.needsUpdate = true;

    this.textureCache.set(key, tex);
    return tex;
  }

  dispose(): void {
    for (const tex of this.textureCache.values()) {
      tex.dispose();
    }
    this.textureCache.clear();
    this.gltfCache.clear();
  }
}
