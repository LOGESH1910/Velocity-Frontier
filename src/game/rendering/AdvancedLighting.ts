import * as THREE from 'three';
import { GraphicsQualityProfile, WeatherPresetId, WorldId } from '../core/types';
import { getWeatherAtmosphereParams, WeatherAtmosphereParams } from './GraphicsQualityManager';

export interface AdvancedLightingOptions {
  mode: 'showcase' | 'race';
}

export class AdvancedLighting {
  public readonly group = new THREE.Group();
  public readonly hemiLight: THREE.HemisphereLight;
  public readonly keyLight: THREE.DirectionalLight;
  public readonly rimLight: THREE.DirectionalLight;
  public readonly turntableSpot: THREE.PointLight;
  public readonly fog: THREE.FogExp2;

  private sunHaloGroup = new THREE.Group();
  private sunHaloMat: THREE.ShaderMaterial;
  private headlightSpotLeft: THREE.SpotLight | null = null;
  private headlightSpotRight: THREE.SpotLight | null = null;
  private headlightPoolMesh: THREE.Mesh | null = null;
  private headlightPoolMat: THREE.MeshBasicMaterial | null = null;

  private mode: 'showcase' | 'race';
  private activeParams: WeatherAtmosphereParams = getWeatherAtmosphereParams('clear_sunset');
  private readonly _carPos = new THREE.Vector3();
  private readonly _carFwd = new THREE.Vector3();
  private readonly _carRight = new THREE.Vector3();
  private readonly _carQuat = new THREE.Quaternion();

  constructor(scene: THREE.Scene, options: AdvancedLightingOptions) {
    this.mode = options.mode;
    this.group.name = 'AdvancedLightingRig';

    this.fog = new THREE.FogExp2('#284664', this.mode === 'showcase' ? 0.0038 : 0.0019);
    scene.fog = this.fog;

    this.hemiLight = new THREE.HemisphereLight('#8DC6FF', '#1C2533', 0.82);
    this.group.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight('#FFE0B8', 2.45);
    if (this.mode === 'showcase') {
      this.keyLight.position.set(-7.5, 9.5, 10.5);
      this.keyLight.shadow.camera.near = 2;
      this.keyLight.shadow.camera.far = 32;
      this.keyLight.shadow.camera.left = -9;
      this.keyLight.shadow.camera.right = 9;
      this.keyLight.shadow.camera.top = 9;
      this.keyLight.shadow.camera.bottom = -9;
    } else {
      this.keyLight.position.set(80, 120, -60);
      this.keyLight.shadow.camera.near = 10;
      this.keyLight.shadow.camera.far = 340;
      this.keyLight.shadow.camera.left = -95;
      this.keyLight.shadow.camera.right = 95;
      this.keyLight.shadow.camera.top = 95;
      this.keyLight.shadow.camera.bottom = -95;
    }
    this.keyLight.shadow.bias = -0.00045;
    this.keyLight.shadow.normalBias = 0.02;
    this.group.add(this.keyLight);
    this.group.add(this.keyLight.target);

    this.rimLight = new THREE.DirectionalLight('#4CC9F0', 1.35);
    this.rimLight.position.set(8.5, 4.2, -9.0);
    this.group.add(this.rimLight);

    this.turntableSpot = new THREE.PointLight('#00E5FF', 1.15, 13, 1.8);
    this.turntableSpot.position.set(0, 2.7, -2.6);
    if (this.mode === 'showcase') {
      this.group.add(this.turntableSpot);
    }

    // Subtle atmospheric solar scatter / god-ray cone
    this.sunHaloMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      uniforms: {
        uColor: { value: new THREE.Color('#FF9F54') },
        uStrength: { value: 0.45 },
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 uColor;
        uniform float uStrength;
        varying vec2 vUv;
        void main() {
          float fade = pow(1.0 - vUv.y, 1.9) * smoothstep(0.0, 0.25, vUv.y);
          float edge = sin(vUv.x * 3.14159265);
          float alpha = fade * edge * 0.14 * uStrength;
          gl_FragColor = vec4(uColor, alpha);
        }
      `,
    });

    const rayGeo = new THREE.PlaneGeometry(this.mode === 'showcase' ? 28 : 140, this.mode === 'showcase' ? 38 : 190);
    for (let i = 0; i < 3; i++) {
      const m = new THREE.Mesh(rayGeo, this.sunHaloMat);
      m.position.set((i - 1) * (this.mode === 'showcase' ? 5.5 : 34), 0, 0);
      m.rotation.z = (i - 1) * 0.14;
      m.rotation.y = i * 0.35;
      this.sunHaloGroup.add(m);
    }
    this.sunHaloGroup.position.set(
      this.mode === 'showcase' ? -18 : 165,
      this.mode === 'showcase' ? 8 : 55,
      this.mode === 'showcase' ? 28 : -210,
    );
    this.group.add(this.sunHaloGroup);

    // Race-mode dynamic headlight illumination (light pool + twin spotlights on GPU)
    if (this.mode === 'race') {
      const poolCanvas = typeof document !== 'undefined' ? document.createElement('canvas') : null;
      let poolTex: THREE.Texture | null = null;
      if (poolCanvas) {
        poolCanvas.width = 128;
        poolCanvas.height = 128;
        const ctx = poolCanvas.getContext('2d');
        if (ctx) {
          const grad = ctx.createRadialGradient(64, 112, 4, 64, 58, 60);
          grad.addColorStop(0, 'rgba(220, 248, 255, 0.78)');
          grad.addColorStop(0.45, 'rgba(130, 224, 255, 0.34)');
          grad.addColorStop(1, 'rgba(0, 229, 255, 0.0)');
          ctx.fillStyle = grad;
          ctx.fillRect(0, 0, 128, 128);
          poolTex = new THREE.CanvasTexture(poolCanvas);
          poolTex.colorSpace = THREE.SRGBColorSpace;
        }
      }
      this.headlightPoolMat = new THREE.MeshBasicMaterial({
        map: poolTex,
        color: '#D8F8FF',
        transparent: true,
        opacity: 0.25,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      this.headlightPoolMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(7.2, 18.0).rotateX(-Math.PI / 2),
        this.headlightPoolMat,
      );
      this.headlightPoolMesh.visible = false;
      this.group.add(this.headlightPoolMesh);

      this.headlightSpotLeft = new THREE.SpotLight('#DFF7FF', 0, 48, 0.52, 0.65, 1.3);
      this.headlightSpotRight = new THREE.SpotLight('#DFF7FF', 0, 48, 0.52, 0.65, 1.3);
      this.group.add(
        this.headlightSpotLeft,
        this.headlightSpotLeft.target,
        this.headlightSpotRight,
        this.headlightSpotRight.target,
      );
    }

    scene.add(this.group);
  }

  applyWeatherAndQuality(
    weatherId: WeatherPresetId,
    profile: GraphicsQualityProfile,
    isSoftwareGl: boolean,
    worldId: WorldId = 'azure_coast',
  ): void {
    const params = getWeatherAtmosphereParams(weatherId, worldId);
    this.activeParams = params;

    this.fog.color.set(params.fogColor);
    this.fog.density =
      this.mode === 'showcase' ? params.fogDensityShowcase : params.fogDensityRace;

    this.hemiLight.color.set(params.hemiSky);
    this.hemiLight.groundColor.set(params.hemiGround);
    this.hemiLight.intensity = params.hemiIntensity;

    this.keyLight.color.set(params.keyColor);
    this.keyLight.intensity = params.keyIntensity;
    if (this.mode === 'showcase') {
      this.keyLight.position.set(
        params.sunDirection[0] * -16,
        Math.max(4.5, params.sunDirection[1] * 26 + 5),
        params.sunDirection[2] * -14,
      );
    }

    this.rimLight.color.set(params.rimColor);
    this.rimLight.intensity = params.rimIntensity;

    this.turntableSpot.color.set(params.turntableSpotColor);
    this.turntableSpot.intensity = params.turntableSpotIntensity;

    this.sunHaloMat.uniforms.uColor.value.set(params.sunGlow);
    this.sunHaloMat.uniforms.uStrength.value = params.volumetricSunStrength;
    this.sunHaloGroup.visible = params.volumetricSunStrength > 0.04;

    if (this.headlightPoolMat && this.headlightPoolMesh) {
      this.headlightPoolMat.opacity = params.headlightBeamStrength * 0.42;
      this.headlightPoolMesh.visible = params.headlightBeamStrength > 0.25;
    }

    const spotPower = isSoftwareGl ? 0 : params.headlightBeamStrength * 14.0;
    if (this.headlightSpotLeft && this.headlightSpotRight) {
      this.headlightSpotLeft.intensity = spotPower;
      this.headlightSpotRight.intensity = spotPower;
    }

    if (!profile.shadowsEnabled) {
      this.keyLight.castShadow = false;
    } else {
      this.keyLight.castShadow = true;
      const mapSize = profile.shadowMapSize || 1024;
      if (this.keyLight.shadow.mapSize.width !== mapSize) {
        this.keyLight.shadow.mapSize.set(mapSize, mapSize);
        this.keyLight.shadow.map?.dispose();
        this.keyLight.shadow.map = null;
      }
    }
  }

  updateForVehicle(vehicleObj: THREE.Object3D | null): void {
    if (!vehicleObj || this.mode !== 'race') return;

    vehicleObj.getWorldPosition(this._carPos);
    vehicleObj.getWorldQuaternion(this._carQuat);

    this.keyLight.position.set(
      this._carPos.x + this.activeParams.sunDirection[0] * 110,
      this._carPos.y + Math.max(45, this.activeParams.sunDirection[1] * 140 + 42),
      this._carPos.z + this.activeParams.sunDirection[2] * 110,
    );
    this.keyLight.target.position.copy(this._carPos);

    this._carFwd.set(0, 0, -1).applyQuaternion(this._carQuat).normalize();
    this._carRight.set(1, 0, 0).applyQuaternion(this._carQuat).normalize();

    if (this.headlightPoolMesh && this.headlightPoolMesh.visible) {
      this.headlightPoolMesh.position
        .copy(this._carPos)
        .addScaledVector(this._carFwd, 10.8);
      this.headlightPoolMesh.position.y = this._carPos.y + 0.05;
      this.headlightPoolMesh.quaternion.copy(this._carQuat);
    }

    if (this.headlightSpotLeft && this.headlightSpotRight && this.headlightSpotLeft.intensity > 0.1) {
      for (const [idx, spot] of [
        [-1, this.headlightSpotLeft],
        [1, this.headlightSpotRight],
      ] as const) {
        spot.position
          .copy(this._carPos)
          .addScaledVector(this._carFwd, 2.25)
          .addScaledVector(this._carRight, idx * 0.62);
        spot.position.y += 0.56;
        spot.target.position
          .copy(this._carPos)
          .addScaledVector(this._carFwd, 24)
          .addScaledVector(this._carRight, idx * 1.4);
        spot.target.position.y -= 0.6;
      }
    }
  }

  dispose(): void {
    this.sunHaloGroup.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
      }
    });
    this.sunHaloMat.dispose();
    if (this.headlightPoolMesh) {
      this.headlightPoolMesh.geometry.dispose();
    }
    if (this.headlightPoolMat) {
      this.headlightPoolMat.map?.dispose();
      this.headlightPoolMat.dispose();
    }
    this.keyLight.shadow.map?.dispose();
    this.group.removeFromParent();
  }
}
