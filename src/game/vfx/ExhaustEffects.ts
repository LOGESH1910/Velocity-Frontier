import * as THREE from 'three';
import { VehicleRuntimeState } from '../core/types';
import { VehicleVfxProfile } from './vfxLogic';

interface EmberSlot {
  active: boolean;
  life: number;
  maxLife: number;
  vx: number;
  vy: number;
  vz: number;
}

export class ExhaustEffects {
  public readonly group = new THREE.Group();

  private flameMat: THREE.ShaderMaterial;
  private flameGeo: THREE.ConeGeometry;
  private flameMeshes: THREE.Mesh[] = [];

  private shimmerMat: THREE.ShaderMaterial;
  private shimmerGeo: THREE.PlaneGeometry;
  private shimmerMeshes: THREE.Mesh[] = [];

  private readonly maxEmbers = 48;
  private emberSlots: EmberSlot[] = [];
  private emberPos: Float32Array;
  private emberGeo: THREE.BufferGeometry;
  private emberMat: THREE.PointsMaterial;
  private emberPoints: THREE.Points;
  private emberCursor = 0;

  private readonly _carPos = new THREE.Vector3();
  private readonly _carQuat = new THREE.Quaternion();
  private readonly _worldTip = new THREE.Vector3();
  private readonly _carFwd = new THREE.Vector3();
  private elapsed = 0;

  constructor(worldRoot: THREE.Group, softParticleTex: THREE.Texture | null) {
    this.group.name = 'ExhaustEffectsCarAnchor';

    this.flameGeo = new THREE.ConeGeometry(0.068, 0.56, 12, 1, true);
    this.flameGeo.rotateX(Math.PI / 2);
    this.flameGeo.translate(0, 0, 0.28);

    this.flameMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      uniforms: {
        uTime: { value: 0 },
        uIntensity: { value: 0 },
        uCoreColor: { value: new THREE.Color('#D8FAFF') },
        uOuterColor: { value: new THREE.Color('#00E5FF') },
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uIntensity;
        uniform vec3 uCoreColor;
        uniform vec3 uOuterColor;
        varying vec2 vUv;
        void main() {
          float axial = 1.0 - vUv.y;
          float flicker = 0.78 + 0.22 * sin(uTime * 48.0 + vUv.y * 16.0);
          float alpha = pow(axial, 1.45) * uIntensity * flicker;
          vec3 col = mix(uOuterColor, uCoreColor, smoothstep(0.35, 0.95, axial));
          gl_FragColor = vec4(col, alpha * 0.92);
        }
      `,
    });

    this.shimmerGeo = new THREE.PlaneGeometry(0.24, 0.44);
    this.shimmerMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      uniforms: {
        uTime: { value: 0 },
        uStrength: { value: 0.3 },
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uStrength;
        varying vec2 vUv;
        void main() {
          vec2 c = vUv - vec2(0.5);
          float radial = max(0.0, 1.0 - length(c * 2.1));
          float wave = sin(vUv.y * 24.0 - uTime * 16.0 + sin(vUv.x * 12.0)) * 0.5 + 0.5;
          float alpha = pow(radial, 2.2) * wave * uStrength * 0.14;
          gl_FragColor = vec4(0.92, 0.96, 1.0, alpha);
        }
      `,
    });

    for (const ex of [-0.21, 0.21]) {
      const f = new THREE.Mesh(this.flameGeo, this.flameMat);
      f.position.set(ex, 0.45, 2.27);
      this.group.add(f);
      this.flameMeshes.push(f);

      const sh = new THREE.Mesh(this.shimmerGeo, this.shimmerMat);
      sh.position.set(ex, 0.54, 2.45);
      this.group.add(sh);
      this.shimmerMeshes.push(sh);
    }
    worldRoot.add(this.group);

    // World-space afterfire embers
    this.emberPos = new Float32Array(this.maxEmbers * 3);
    for (let i = 0; i < this.maxEmbers; i++) {
      this.emberSlots.push({ active: false, life: 0, maxLife: 0.3, vx: 0, vy: 0, vz: 0 });
      this.emberPos[i * 3 + 1] = -999;
    }
    this.emberGeo = new THREE.BufferGeometry();
    this.emberGeo.setAttribute('position', new THREE.BufferAttribute(this.emberPos, 3));
    this.emberMat = new THREE.PointsMaterial({
      color: '#FF9E3D',
      map: softParticleTex,
      size: 0.26,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.emberPoints = new THREE.Points(this.emberGeo, this.emberMat);
    this.emberPoints.frustumCulled = false;
    worldRoot.add(this.emberPoints);
  }

  private emitEmber(x: number, y: number, z: number, backVx: number, backVz: number): void {
    const idx = this.emberCursor;
    this.emberCursor = (this.emberCursor + 1) % this.maxEmbers;
    const slot = this.emberSlots[idx];
    slot.active = true;
    slot.life = 0;
    slot.maxLife = 0.22 + Math.random() * 0.24;
    slot.vx = backVx + (Math.random() - 0.5) * 2.2;
    slot.vy = 0.5 + Math.random() * 1.4;
    slot.vz = backVz + (Math.random() - 0.5) * 2.2;
    this.emberPos[idx * 3] = x;
    this.emberPos[idx * 3 + 1] = y;
    this.emberPos[idx * 3 + 2] = z;
  }

  update(
    dt: number,
    carObj: THREE.Object3D,
    state: VehicleRuntimeState,
    profile: VehicleVfxProfile,
    densityScale: number,
  ): void {
    this.elapsed += dt;
    carObj.getWorldPosition(this._carPos);
    carObj.getWorldQuaternion(this._carQuat);

    this.group.position.copy(this._carPos);
    this.group.quaternion.copy(this._carQuat);

    this.flameMat.uniforms.uTime.value = this.elapsed;
    this.flameMat.uniforms.uIntensity.value = profile.exhaustFlameIntensity;
    if (profile.exhaustIsAfterburner) {
      this.flameMat.uniforms.uCoreColor.value.set('#E6FCFF');
      this.flameMat.uniforms.uOuterColor.value.set('#00E5FF');
    } else {
      this.flameMat.uniforms.uCoreColor.value.set('#FFE6B8');
      this.flameMat.uniforms.uOuterColor.value.set('#FF6A2B');
    }

    const showFlame = profile.exhaustFlameIntensity > 0.04;
    for (const m of this.flameMeshes) {
      m.visible = showFlame;
      if (showFlame) {
        const stretch = 0.65 + profile.exhaustFlameIntensity * 0.75 + Math.random() * 0.35;
        m.scale.set(0.85 + profile.exhaustFlameIntensity * 0.3, 0.85 + profile.exhaustFlameIntensity * 0.3, stretch);
      }
    }

    this.shimmerMat.uniforms.uTime.value = this.elapsed;
    this.shimmerMat.uniforms.uStrength.value = profile.heatShimmerIntensity;

    if (profile.exhaustFlameIntensity > 0.6 && Math.random() < 0.45 * densityScale) {
      this._carFwd.set(0, 0, -1).applyQuaternion(this._carQuat).normalize();
      const ex = Math.random() < 0.5 ? -0.21 : 0.21;
      this._worldTip.set(ex, 0.45, 2.34).applyQuaternion(this._carQuat).add(this._carPos);
      const eject = Math.max(4, state.speedMps * 0.35);
      this.emitEmber(
        this._worldTip.x,
        this._worldTip.y,
        this._worldTip.z,
        -this._carFwd.x * eject,
        -this._carFwd.z * eject,
      );
    }

    for (let i = 0; i < this.maxEmbers; i++) {
      const s = this.emberSlots[i];
      if (!s.active) continue;
      s.life += dt;
      if (s.life >= s.maxLife) {
        s.active = false;
        this.emberPos[i * 3 + 1] = -999;
      } else {
        s.vy -= 4.5 * dt;
        this.emberPos[i * 3] += s.vx * dt;
        this.emberPos[i * 3 + 1] += s.vy * dt;
        this.emberPos[i * 3 + 2] += s.vz * dt;
      }
    }
    this.emberGeo.getAttribute('position').needsUpdate = true;
  }

  dispose(): void {
    this.flameGeo.dispose();
    this.flameMat.dispose();
    this.shimmerGeo.dispose();
    this.shimmerMat.dispose();
    this.emberGeo.dispose();
    this.emberMat.dispose();
  }
}
