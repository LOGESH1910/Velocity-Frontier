import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { SSAOPass } from 'three/addons/postprocessing/SSAOPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { GraphicsQualityProfile, WeatherPresetId } from '../core/types';
import { getWeatherAtmosphereParams } from './GraphicsQualityManager';

const CinematicGradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    uSpeedFactor: { value: 0.0 },
    uVignette: { value: 0.24 },
    uContrast: { value: 1.04 },
    uSaturation: { value: 1.06 },
    uWarmth: { value: 0.0 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uSpeedFactor;
    uniform float uVignette;
    uniform float uContrast;
    uniform float uSaturation;
    uniform float uWarmth;
    varying vec2 vUv;

    void main() {
      vec2 centered = vUv - vec2(0.5);
      float dist = length(centered);

      // Speed-responsive subtle radial blur restricted to outer frame so car & apex stay sharp
      vec3 col = texture2D(tDiffuse, vUv).rgb;
      if (uSpeedFactor > 0.04) {
        float edgeMask = smoothstep(0.24, 0.68, dist) * uSpeedFactor;
        vec2 dir = centered * (0.011 * edgeMask);
        vec3 acc = col;
        acc += texture2D(tDiffuse, vUv - dir * 0.35).rgb;
        acc += texture2D(tDiffuse, vUv - dir * 0.70).rgb;
        acc += texture2D(tDiffuse, vUv - dir * 1.05).rgb;
        col = mix(col, acc * 0.25, 0.72 * edgeMask);

        // Subtle high-speed chromatic edge micro-shift (>210 km/h)
        float chroma = max(0.0, uSpeedFactor - 0.55) * 0.0022 * edgeMask;
        if (chroma > 0.0001) {
          col.r = mix(col.r, texture2D(tDiffuse, vUv + centered * chroma).r, 0.5);
          col.b = mix(col.b, texture2D(tDiffuse, vUv - centered * chroma).b, 0.5);
        }
      }

      // Film-inspired contrast + saturation + weather temperature bias
      col = (col - 0.5) * uContrast + 0.5;
      float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
      col = mix(vec3(luma), col, uSaturation);
      col.r += uWarmth * 0.025;
      col.b -= uWarmth * 0.02;

      // Natural optical vignette
      float vig = 1.0 - smoothstep(0.42, 0.96, dist) * uVignette;
      col *= vig;

      gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
    }
  `,
};

export class PostProcessingManager {
  private renderer: THREE.WebGLRenderer;
  private isSoftwareGl: boolean;
  private composer: EffectComposer | null = null;
  private renderPass: RenderPass | null = null;
  private ssaoPass: SSAOPass | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private gradePass: ShaderPass | null = null;

  private currentSpeedFactor = 0;
  private currentWeather: WeatherPresetId = 'clear_sunset';

  constructor(renderer: THREE.WebGLRenderer, isSoftwareGl: boolean) {
    this.renderer = renderer;
    this.isSoftwareGl = isSoftwareGl;
  }

  rebuild(
    scene: THREE.Scene | null,
    camera: THREE.PerspectiveCamera | null,
    width: number,
    height: number,
    profile: GraphicsQualityProfile,
    weatherId: WeatherPresetId,
  ): void {
    this.dispose();
    this.currentWeather = weatherId;

    const weatherParams = getWeatherAtmosphereParams(weatherId);
    this.renderer.toneMappingExposure = weatherParams.exposure;

    if (this.isSoftwareGl || !profile.postProcessingEnabled || !scene || !camera) {
      return;
    }

    const w = Math.max(1, width);
    const h = Math.max(1, height);

    const composer = new EffectComposer(this.renderer);
    const renderPass = new RenderPass(scene, camera);
    composer.addPass(renderPass);

    if (profile.ssaoEnabled) {
      try {
        const ssao = new SSAOPass(scene, camera, w, h);
        ssao.kernelRadius = 5.5;
        ssao.minDistance = 0.002;
        ssao.maxDistance = 0.085;
        composer.addPass(ssao);
        this.ssaoPass = ssao;
      } catch {
        this.ssaoPass = null;
      }
    }

    const bloomPass = new UnrealBloomPass(
      new THREE.Vector2(w, h),
      profile.bloomStrength * weatherParams.bloomMultiplier,
      profile.bloomRadius,
      profile.bloomThreshold,
    );
    composer.addPass(bloomPass);

    const gradePass = new ShaderPass(CinematicGradeShader);
    this.applyWeatherUniforms(gradePass, weatherId);
    composer.addPass(gradePass);

    const outputPass = new OutputPass();
    composer.addPass(outputPass);

    this.composer = composer;
    this.renderPass = renderPass;
    this.bloomPass = bloomPass;
    this.gradePass = gradePass;
  }

  private applyWeatherUniforms(pass: ShaderPass, weatherId: WeatherPresetId): void {
    const uniforms = pass.uniforms;
    switch (weatherId) {
      case 'golden_hour':
        uniforms.uContrast.value = 1.06;
        uniforms.uSaturation.value = 1.1;
        uniforms.uWarmth.value = 0.7;
        uniforms.uVignette.value = 0.26;
        break;
      case 'heavy_rain':
        uniforms.uContrast.value = 1.07;
        uniforms.uSaturation.value = 0.94;
        uniforms.uWarmth.value = -0.55;
        uniforms.uVignette.value = 0.34;
        break;
      case 'light_rain':
        uniforms.uContrast.value = 1.05;
        uniforms.uSaturation.value = 0.98;
        uniforms.uWarmth.value = -0.35;
        uniforms.uVignette.value = 0.28;
        break;
      case 'night':
        uniforms.uContrast.value = 1.08;
        uniforms.uSaturation.value = 1.08;
        uniforms.uWarmth.value = -0.25;
        uniforms.uVignette.value = 0.32;
        break;
      case 'cloudy':
        uniforms.uContrast.value = 1.02;
        uniforms.uSaturation.value = 0.95;
        uniforms.uWarmth.value = -0.1;
        uniforms.uVignette.value = 0.22;
        break;
      case 'clear_sunset':
      default:
        uniforms.uContrast.value = 1.04;
        uniforms.uSaturation.value = 1.06;
        uniforms.uWarmth.value = 0.35;
        uniforms.uVignette.value = 0.24;
        break;
    }
  }

  setWeather(weatherId: WeatherPresetId, profile: GraphicsQualityProfile): void {
    this.currentWeather = weatherId;
    const params = getWeatherAtmosphereParams(weatherId);
    this.renderer.toneMappingExposure = params.exposure;

    if (this.bloomPass) {
      this.bloomPass.strength = profile.bloomStrength * params.bloomMultiplier;
      this.bloomPass.threshold = profile.bloomThreshold;
    }
    if (this.gradePass) {
      this.applyWeatherUniforms(this.gradePass, weatherId);
    }
  }

  setSpeedFactor(speedKmh: number, motionBlurEnabled: boolean): void {
    const target = motionBlurEnabled ? THREE.MathUtils.clamp((speedKmh - 95) / 235, 0, 1) : 0;
    this.currentSpeedFactor = THREE.MathUtils.lerp(this.currentSpeedFactor, target, 0.16);
    if (this.gradePass) {
      this.gradePass.uniforms.uSpeedFactor.value = this.currentSpeedFactor;
    }
  }

  setSize(width: number, height: number): void {
    const w = Math.max(1, width);
    const h = Math.max(1, height);
    this.composer?.setSize(w, h);
    this.bloomPass?.setSize(w, h);
    this.ssaoPass?.setSize(w, h);
  }

  render(scene: THREE.Scene, camera: THREE.PerspectiveCamera): void {
    if (this.composer && !this.isSoftwareGl) {
      this.composer.render();
    } else {
      this.renderer.render(scene, camera);
    }
  }

  getActiveWeather(): WeatherPresetId {
    return this.currentWeather;
  }

  dispose(): void {
    this.ssaoPass?.dispose();
    this.composer?.dispose();
    this.ssaoPass = null;
    this.bloomPass = null;
    this.gradePass = null;
    this.renderPass = null;
    this.composer = null;
  }
}
