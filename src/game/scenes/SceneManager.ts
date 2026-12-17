import * as THREE from 'three';
import { GameSettings, GraphicsQualityProfile, WeatherPresetId } from '../core/types';
import { resolveQualityProfile } from '../rendering/GraphicsQualityManager';
import { PostProcessingManager } from '../rendering/PostProcessingManager';

function detectSoftwareWebGL(): boolean {
  if (typeof document === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    let isSoft = false;
    if (dbg) {
      const rendererName = String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '');
      isSoft = /SwiftShader|llvmpipe|Software|ANGLE \(Google, Vulkan/i.test(rendererName);
    }
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return isSoft;
  } catch {
    return false;
  }
}

export class SceneManager {
  public readonly renderer: THREE.WebGLRenderer;
  public readonly isSoftwareGl: boolean;
  private container: HTMLElement;
  private postProcessing: PostProcessingManager;
  private activeScene: THREE.Scene | null = null;
  private activeCamera: THREE.PerspectiveCamera | null = null;

  private qualityProfile: GraphicsQualityProfile;
  private activeWeather: WeatherPresetId = 'clear_sunset';
  private rafId = 0;
  private timeoutId = 0;
  private disposed = false;
  private contextLost = false;
  private lastTimestamp = 0;
  private resizeObserver: ResizeObserver | null = null;
  private onFrameCallback: ((dt: number) => void) | null = null;
  private onCameraAspectCallback: ((aspect: number) => void) | null = null;

  constructor(container: HTMLElement, initialSettings: GameSettings) {
    this.container = container;
    this.isSoftwareGl = detectSoftwareWebGL();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
      alpha: false,
      preserveDrawingBuffer: this.isSoftwareGl,
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const canvas = this.renderer.domElement;
    canvas.style.display = 'block';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    this.container.appendChild(canvas);

    canvas.addEventListener('webglcontextlost', this.handleContextLost);
    canvas.addEventListener('webglcontextrestored', this.handleContextRestored);

    this.postProcessing = new PostProcessingManager(this.renderer, this.isSoftwareGl);
    this.qualityProfile = resolveQualityProfile(
      initialSettings.graphics,
      this.isSoftwareGl,
      container.clientWidth < 768,
    );
    this.applySettings(initialSettings);
    this.resize();

    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(this.container);
  }

  private handleContextLost = (e: Event) => {
    e.preventDefault();
    this.contextLost = true;
  };

  private handleContextRestored = () => {
    this.contextLost = false;
    this.resize();
  };

  getQualityProfile(): GraphicsQualityProfile {
    return this.qualityProfile;
  }

  setSpeedFactor(speedKmh: number): void {
    this.postProcessing.setSpeedFactor(speedKmh, this.qualityProfile.motionBlurEnabled);
  }

  setActiveView(
    scene: THREE.Scene,
    camera: THREE.PerspectiveCamera,
    onFrame: (dt: number) => void,
    onCameraAspect: (aspect: number) => void,
  ): void {
    this.activeScene = scene;
    this.activeCamera = camera;
    this.onFrameCallback = onFrame;
    this.onCameraAspectCallback = onCameraAspect;

    this.rebuildComposer();
    this.resize();
    this.lastTimestamp = performance.now();
    if (!this.contextLost && this.activeScene && this.activeCamera) {
      this.postProcessing.render(this.activeScene, this.activeCamera);
    }
  }

  private rebuildComposer(): void {
    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);
    this.postProcessing.rebuild(
      this.activeScene,
      this.activeCamera,
      width,
      height,
      this.qualityProfile,
      this.activeWeather,
    );
  }

  applySettings(settings: GameSettings): void {
    const isMobile = this.container.clientWidth > 0 && this.container.clientWidth < 768;
    this.qualityProfile = resolveQualityProfile(settings.graphics, this.isSoftwareGl, isMobile);
    this.activeWeather = settings.weatherPreset;

    if (!this.isSoftwareGl) {
      const targetPr =
        Math.min(window.devicePixelRatio || 1, this.qualityProfile.pixelRatioCap) *
        this.qualityProfile.renderResolution;
      this.renderer.setPixelRatio(Math.max(0.5, targetPr));
      this.renderer.shadowMap.enabled = this.qualityProfile.shadowsEnabled;
    } else {
      this.renderer.setPixelRatio(0.8);
      this.renderer.shadowMap.enabled = false;
    }

    if (this.activeScene && this.activeCamera) {
      this.rebuildComposer();
    } else {
      this.postProcessing.setWeather(this.activeWeather, this.qualityProfile);
    }
    this.resize();
  }

  resize(): void {
    if (this.disposed) return;
    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);

    this.renderer.setSize(width, height, false);
    this.postProcessing.setSize(width, height);
    this.onCameraAspectCallback?.(width / height);
  }

  start(): void {
    if (this.disposed) return;
    this.lastTimestamp = performance.now();
    this.scheduleNextTick();
  }

  private scheduleNextTick(): void {
    if (this.disposed) return;
    this.rafId = window.requestAnimationFrame(this.tick);
  }

  private afterDraw(next: FrameRequestCallback): void {
    if (!this.isSoftwareGl) {
      this.rafId = window.requestAnimationFrame(next);
      return;
    }

    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (typeof gl.fenceSync === 'function') {
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      if (sync) {
        gl.flush();
        const poll = () => {
          if (this.disposed) {
            gl.deleteSync(sync);
            return;
          }
          const status = gl.clientWaitSync(sync, 0, 0);
          if (
            status === gl.ALREADY_SIGNALED ||
            status === gl.CONDITION_SATISFIED ||
            status === gl.WAIT_FAILED
          ) {
            gl.deleteSync(sync);
            this.timeoutId = window.setTimeout(() => {
              if (!this.disposed) this.rafId = window.requestAnimationFrame(next);
            }, 16);
          } else {
            this.rafId = window.requestAnimationFrame(poll);
          }
        };
        this.rafId = window.requestAnimationFrame(poll);
        return;
      }
    }

    this.timeoutId = window.setTimeout(() => {
      if (!this.disposed) this.rafId = window.requestAnimationFrame(next);
    }, 16);
  }

  private tick = (now: number) => {
    if (this.disposed) return;

    const rawDt = (now - this.lastTimestamp) / 1000;
    this.lastTimestamp = now;
    const maxDt = this.isSoftwareGl ? 0.14 : 0.06;
    const dt = Math.min(maxDt, Math.max(0.001, rawDt));

    if (!this.contextLost && this.activeScene && this.activeCamera) {
      this.onFrameCallback?.(dt);
      this.postProcessing.render(this.activeScene, this.activeCamera);
    }

    this.afterDraw(this.tick);
  };

  getMaxAnisotropy(): number {
    return this.isSoftwareGl ? 1 : Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
  }

  dispose(): void {
    this.disposed = true;
    window.cancelAnimationFrame(this.rafId);
    window.clearTimeout(this.timeoutId);
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;

    const canvas = this.renderer.domElement;
    canvas.removeEventListener('webglcontextlost', this.handleContextLost);
    canvas.removeEventListener('webglcontextrestored', this.handleContextRestored);

    this.postProcessing.dispose();
    this.renderer.dispose();
    canvas.remove();
  }
}
