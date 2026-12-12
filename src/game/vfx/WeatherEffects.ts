import * as THREE from 'three';

export class WeatherEffects {
  private readonly maxDrops = 560;
  private activeDrops = 0;
  private dropOffsets: Float32Array;
  private linePositions: Float32Array;
  private rainGeo: THREE.BufferGeometry;
  private rainMat: THREE.LineBasicMaterial;
  private rainLines: THREE.LineSegments;

  private readonly maxSplashes = 96;
  private splashPos: Float32Array;
  private splashLife: Float32Array;
  private splashGeo: THREE.BufferGeometry;
  private splashMat: THREE.PointsMaterial;
  private splashPoints: THREE.Points;

  private snowPos: Float32Array;
  private snowGeo: THREE.BufferGeometry;
  private snowMat: THREE.PointsMaterial;
  private snowPoints: THREE.Points;

  private rainIntensity = 0;
  private windStrength = 0.3;
  private densityScale = 1.0;
  private precipitationKind: 'rain' | 'snow' | 'sand' = 'rain';
  private elapsed = 0;

  constructor(worldRoot: THREE.Group, softParticleTex: THREE.Texture | null) {
    this.dropOffsets = new Float32Array(this.maxDrops * 3);
    this.linePositions = new Float32Array(this.maxDrops * 6);
    this.snowPos = new Float32Array(this.maxDrops * 3);
    for (let i = 0; i < this.maxDrops; i++) {
      this.dropOffsets[i * 3] = (Math.random() - 0.5) * 44;
      this.dropOffsets[i * 3 + 1] = Math.random() * 22;
      this.dropOffsets[i * 3 + 2] = (Math.random() - 0.5) * 44;
    }

    this.rainGeo = new THREE.BufferGeometry();
    this.rainGeo.setAttribute('position', new THREE.BufferAttribute(this.linePositions, 3));
    this.rainGeo.setDrawRange(0, 0);

    this.rainMat = new THREE.LineBasicMaterial({
      color: '#C7DCF0',
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    });
    this.rainLines = new THREE.LineSegments(this.rainGeo, this.rainMat);
    this.rainLines.frustumCulled = false;
    this.rainLines.visible = false;
    worldRoot.add(this.rainLines);

    // Puddle splash rings / droplets near ground
    this.splashPos = new Float32Array(this.maxSplashes * 3);
    this.splashLife = new Float32Array(this.maxSplashes);
    for (let i = 0; i < this.maxSplashes; i++) {
      this.splashLife[i] = Math.random();
      this.splashPos[i * 3 + 1] = -999;
    }
    this.splashGeo = new THREE.BufferGeometry();
    this.splashGeo.setAttribute('position', new THREE.BufferAttribute(this.splashPos, 3));
    this.splashMat = new THREE.PointsMaterial({
      color: '#D8EEFF',
      map: softParticleTex,
      size: 0.24,
      transparent: true,
      opacity: 0.35,
      depthWrite: false,
    });
    this.splashPoints = new THREE.Points(this.splashGeo, this.splashMat);
    this.splashPoints.frustumCulled = false;
    this.splashPoints.visible = false;
    worldRoot.add(this.splashPoints);

    // Soft snowflakes / desert windborne dust grains
    this.snowGeo = new THREE.BufferGeometry();
    this.snowGeo.setAttribute('position', new THREE.BufferAttribute(this.snowPos, 3));
    this.snowGeo.setDrawRange(0, 0);
    this.snowMat = new THREE.PointsMaterial({
      color: '#EFF7FF',
      map: softParticleTex,
      size: 0.34,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    });
    this.snowPoints = new THREE.Points(this.snowGeo, this.snowMat);
    this.snowPoints.frustumCulled = false;
    this.snowPoints.visible = false;
    worldRoot.add(this.snowPoints);
  }

  setWeather(
    rainIntensity: number,
    windStrength: number,
    densityScale: number,
    precipitationKind: 'rain' | 'snow' | 'sand' = 'rain',
  ): void {
    this.rainIntensity = THREE.MathUtils.clamp(rainIntensity, 0, 1);
    this.windStrength = THREE.MathUtils.clamp(windStrength, 0, 1);
    this.densityScale = THREE.MathUtils.clamp(densityScale, 0.25, 1);
    this.precipitationKind = precipitationKind;

    this.activeDrops = Math.floor(this.maxDrops * this.rainIntensity * this.densityScale);
    const active = this.activeDrops > 0;

    if (precipitationKind === 'snow') {
      this.rainLines.visible = false;
      this.splashPoints.visible = false;
      this.snowPoints.visible = active;
      this.snowMat.color.set('#F2F8FF');
      this.snowMat.size = 0.36;
      this.snowMat.opacity = 0.68;
      this.snowGeo.setDrawRange(0, this.activeDrops);
    } else if (precipitationKind === 'sand') {
      this.rainLines.visible = active;
      this.splashPoints.visible = false;
      this.snowPoints.visible = active;
      this.rainMat.color.set('#E6A86C');
      this.rainMat.opacity = 0.22 + this.rainIntensity * 0.2;
      this.snowMat.color.set('#E2B075');
      this.snowMat.size = 0.56;
      this.snowMat.opacity = 0.28 + this.rainIntensity * 0.22;
      this.rainGeo.setDrawRange(0, this.activeDrops * 2);
      this.snowGeo.setDrawRange(0, Math.floor(this.activeDrops * 0.65));
    } else {
      this.snowPoints.visible = false;
      this.rainLines.visible = active;
      this.splashPoints.visible = active;
      this.rainMat.color.set('#C7DCF0');
      this.rainGeo.setDrawRange(0, this.activeDrops * 2);
      this.rainMat.opacity = 0.22 + this.rainIntensity * 0.28;
      this.splashGeo.setDrawRange(0, Math.floor(this.maxSplashes * this.rainIntensity * this.densityScale));
    }
  }

  update(dt: number, anchorPos: THREE.Vector3): void {
    if (this.activeDrops <= 0) return;
    this.elapsed += dt;

    if (this.precipitationKind === 'snow') {
      const fallSpeed = 4.6 + this.rainIntensity * 3.2;
      const windX = -1.8 - this.windStrength * 4.5;
      for (let i = 0; i < this.activeDrops; i++) {
        const i3 = i * 3;
        this.dropOffsets[i3] += (windX + Math.sin(this.elapsed * 1.8 + i * 0.37) * 1.4) * dt;
        this.dropOffsets[i3 + 1] -= fallSpeed * dt;
        this.dropOffsets[i3 + 2] += Math.cos(this.elapsed * 1.4 + i * 0.51) * 1.1 * dt;

        if (this.dropOffsets[i3 + 1] < -1.0 || Math.abs(this.dropOffsets[i3]) > 24) {
          this.dropOffsets[i3] = (Math.random() - 0.5) * 44;
          this.dropOffsets[i3 + 1] = 17 + Math.random() * 5;
          this.dropOffsets[i3 + 2] = (Math.random() - 0.5) * 44;
        }
        this.snowPos[i3] = anchorPos.x + this.dropOffsets[i3];
        this.snowPos[i3 + 1] = anchorPos.y + this.dropOffsets[i3 + 1];
        this.snowPos[i3 + 2] = anchorPos.z + this.dropOffsets[i3 + 2];
      }
      this.snowGeo.getAttribute('position').needsUpdate = true;
      return;
    }

    if (this.precipitationKind === 'sand') {
      const windX = -18.0 - this.windStrength * 14.0;
      const fallSpeed = 2.8 + this.rainIntensity * 3.2;
      const sandDots = Math.floor(this.activeDrops * 0.65);
      for (let i = 0; i < this.activeDrops; i++) {
        const i3 = i * 3;
        this.dropOffsets[i3] += windX * dt;
        this.dropOffsets[i3 + 1] -= fallSpeed * dt;
        if (this.dropOffsets[i3] < -23 || this.dropOffsets[i3 + 1] < -1.0) {
          this.dropOffsets[i3] = 20 + Math.random() * 6;
          this.dropOffsets[i3 + 1] = Math.random() * 14;
          this.dropOffsets[i3 + 2] = (Math.random() - 0.5) * 44;
        }
        const wx = anchorPos.x + this.dropOffsets[i3];
        const wy = anchorPos.y + this.dropOffsets[i3 + 1];
        const wz = anchorPos.z + this.dropOffsets[i3 + 2];
        const l6 = i * 6;
        this.linePositions[l6] = wx;
        this.linePositions[l6 + 1] = wy;
        this.linePositions[l6 + 2] = wz;
        this.linePositions[l6 + 3] = wx - windX * 0.065;
        this.linePositions[l6 + 4] = wy + 0.14;
        this.linePositions[l6 + 5] = wz;

        if (i < sandDots) {
          this.snowPos[i3] = wx;
          this.snowPos[i3 + 1] = wy;
          this.snowPos[i3 + 2] = wz;
        }
      }
      this.rainGeo.getAttribute('position').needsUpdate = true;
      this.snowGeo.getAttribute('position').needsUpdate = true;
      return;
    }

    const fallSpeed = 24 + this.rainIntensity * 12;
    const windX = -3.5 - this.windStrength * 6.5;
    const streakLen = 0.85 + this.rainIntensity * 0.55;

    for (let i = 0; i < this.activeDrops; i++) {
      const i3 = i * 3;
      this.dropOffsets[i3] += windX * dt;
      this.dropOffsets[i3 + 1] -= fallSpeed * dt;

      if (this.dropOffsets[i3 + 1] < -1.5) {
        this.dropOffsets[i3] = (Math.random() - 0.5) * 44;
        this.dropOffsets[i3 + 1] = 19 + Math.random() * 4;
        this.dropOffsets[i3 + 2] = (Math.random() - 0.5) * 44;
      }

      const wx = anchorPos.x + this.dropOffsets[i3];
      const wy = anchorPos.y + this.dropOffsets[i3 + 1];
      const wz = anchorPos.z + this.dropOffsets[i3 + 2];

      const l6 = i * 6;
      this.linePositions[l6] = wx;
      this.linePositions[l6 + 1] = wy;
      this.linePositions[l6 + 2] = wz;
      this.linePositions[l6 + 3] = wx - windX * 0.035;
      this.linePositions[l6 + 4] = wy + streakLen;
      this.linePositions[l6 + 5] = wz;
    }
    this.rainGeo.getAttribute('position').needsUpdate = true;

    const activeSplashes = Math.floor(this.maxSplashes * this.rainIntensity * this.densityScale);
    for (let i = 0; i < activeSplashes; i++) {
      this.splashLife[i] -= dt * 3.4;
      if (this.splashLife[i] <= 0) {
        this.splashLife[i] = 0.4 + Math.random() * 0.6;
        this.splashPos[i * 3] = anchorPos.x + (Math.random() - 0.5) * 28;
        this.splashPos[i * 3 + 1] = anchorPos.y + 0.06;
        this.splashPos[i * 3 + 2] = anchorPos.z + (Math.random() - 0.5) * 28;
      }
    }
    this.splashGeo.getAttribute('position').needsUpdate = true;
  }

  dispose(): void {
    this.rainGeo.dispose();
    this.rainMat.dispose();
    this.splashGeo.dispose();
    this.splashMat.dispose();
    this.snowGeo.dispose();
    this.snowMat.dispose();
  }
}
