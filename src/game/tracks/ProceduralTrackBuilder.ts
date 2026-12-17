import * as THREE from 'three';
import { AssetManager } from '../../systems/assets/AssetManager';
import { DetailLevel, RoadSurfaceType, WeatherPresetId } from '../core/types';
import { createRoadMaterial } from '../materials/RoadMaterial';
import { TrimeshInput } from '../physics/VehiclePhysicsController';
import {
  getWeatherAtmosphereParams,
  WeatherAtmosphereParams,
} from '../rendering/GraphicsQualityManager';
import { WorldCircuitRig } from '../worlds/WorldRig';
import { CircuitCheckpoint } from './AzureCoastCircuit';
import {
  CircuitBlueprint,
  getCircuitBlueprint,
  resolveBlueprintSurface,
} from './TrackRegistry';

export interface ProceduralTrackBuildOptions {
  blueprint: CircuitBlueprint;
  shoulderColor: string;
  embankmentColor: string;
  embankmentBottomY: number;
  guardrailAccentColor: string;
  lampColor: string;
  signColor: string;
  skyCenter?: THREE.Vector3;
}

export interface ProceduralTrackCore {
  rig: WorldCircuitRig;
  root: THREE.Group;
  detailGroup: THREE.Group;
  curve: THREE.CatmullRomCurve3;
  blueprint: CircuitBlueprint;
  centerSamples: THREE.Vector3[];
  tangentSamples: THREE.Vector3[];
  rightSamples: THREE.Vector3[];
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T;
  trackMat: <T extends THREE.Material>(m: T) => T;
  getWeatherParams: () => WeatherAtmosphereParams;
  onUpdate: (fn: (elapsed: number, weather: WeatherAtmosphereParams) => void) => void;
  sampleTerrainClearance: (x: number, z: number) => {
    distToRoad: number;
    roadY: number;
  };
}

function createSurfaceTexture(
  assetManager: AssetManager,
  surface: Exclude<RoadSurfaceType, 'dry_asphalt' | 'wet_asphalt'>,
  shoulderColor: string,
): THREE.CanvasTexture {
  return assetManager.getOrCreateCanvasTexture(
    `vf_surface_${surface}_${shoulderColor}`,
    512,
    512,
    (ctx) => {
      const palette: Record<typeof surface, { base: string; grainA: string; grainB: string; edge: string }> = {
        sand: {
          base: '#C4955E',
          grainA: 'rgba(246, 214, 165, 0.16)',
          grainB: 'rgba(110, 68, 32, 0.18)',
          edge: '#9E703E',
        },
        gravel: {
          base: '#6C665E',
          grainA: 'rgba(215, 206, 192, 0.18)',
          grainB: 'rgba(32, 29, 26, 0.24)',
          edge: '#4A443D',
        },
        dirt: {
          base: '#7A5C3E',
          grainA: 'rgba(180, 146, 108, 0.18)',
          grainB: 'rgba(42, 28, 16, 0.24)',
          edge: '#543E28',
        },
        grass: {
          base: '#385C32',
          grainA: 'rgba(104, 152, 82, 0.20)',
          grainB: 'rgba(22, 40, 18, 0.26)',
          edge: '#294524',
        },
        snow: {
          base: '#DCE9F6',
          grainA: 'rgba(255, 255, 255, 0.28)',
          grainB: 'rgba(148, 178, 210, 0.20)',
          edge: '#AEC5DC',
        },
        ice: {
          base: '#B5DAF2',
          grainA: 'rgba(236, 249, 255, 0.34)',
          grainB: 'rgba(92, 152, 196, 0.24)',
          edge: '#7DB5DA',
        },
        mud: {
          base: '#4C3B2B',
          grainA: 'rgba(130, 102, 74, 0.18)',
          grainB: 'rgba(24, 17, 11, 0.26)',
          edge: '#34271B',
        },
      };
      const p = palette[surface];
      ctx.fillStyle = p.base;
      ctx.fillRect(0, 0, 512, 512);

      // Tire rut tracks along racing lanes
      for (const cx of [145, 367]) {
        const grad = ctx.createLinearGradient(cx - 56, 0, cx + 56, 0);
        grad.addColorStop(0, 'rgba(0,0,0,0)');
        grad.addColorStop(0.5, surface === 'snow' || surface === 'ice' ? 'rgba(95,128,162,0.22)' : 'rgba(18,14,10,0.22)');
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = grad;
        ctx.fillRect(cx - 56, 0, 112, 512);
      }

      // Surface mineral / crystalline / pebble grain
      for (let i = 0; i < 8200; i++) {
        const h1 = Math.abs(Math.sin(i * 15.13 + 71.9) * 43758.5453) % 1;
        const h2 = Math.abs(Math.sin(i * 88.37 + 19.4) * 24634.6345) % 1;
        ctx.fillStyle = i % 2 === 0 ? p.grainA : p.grainB;
        ctx.fillRect(Math.floor(h1 * 512), Math.floor(h2 * 512), i % 5 === 0 ? 3 : 2, 2);
      }

      // Blended natural shoulder strip along outer edges
      ctx.fillStyle = p.edge;
      ctx.fillRect(0, 0, 26, 512);
      ctx.fillRect(486, 0, 26, 512);
      ctx.fillStyle = shoulderColor;
      ctx.globalAlpha = 0.22;
      ctx.fillRect(0, 0, 14, 512);
      ctx.fillRect(498, 0, 14, 512);
      ctx.globalAlpha = 1;
    },
    { colorSpace: THREE.SRGBColorSpace, repeatX: 1, repeatY: 165 },
  );
}

export function buildProceduralTrackCore(
  assetManager: AssetManager,
  options: ProceduralTrackBuildOptions,
): ProceduralTrackCore {
  const { blueprint } = options;
  const root = new THREE.Group();
  root.name = `WorldCircuit_${blueprint.worldId}_${blueprint.trackId}`;

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  let activeWeather: WeatherAtmosphereParams = getWeatherAtmosphereParams(
    'clear_sunset',
    blueprint.worldId,
  );
  const customUpdaters: ((elapsed: number, weather: WeatherAtmosphereParams) => void)[] = [];

  const curve = new THREE.CatmullRomCurve3(
    blueprint.controlPoints,
    true,
    'catmullrom',
    blueprint.tension,
  );
  const sampleCount = blueprint.sampleCount;
  const halfWidth = blueprint.halfWidth;

  // 1. Atmospheric Sky Dome Shader (World-Adapted 6-Weather Scattering + Clouds + Stars)
  const skyUniforms = {
    uTopColor: { value: new THREE.Color(activeWeather.skyTop) },
    uMidColor: { value: new THREE.Color(activeWeather.skyMid) },
    uHorizonColor: { value: new THREE.Color(activeWeather.skyHorizon) },
    uGlowColor: { value: new THREE.Color(activeWeather.sunGlow) },
    uSunDir: { value: new THREE.Vector3(...activeWeather.sunDirection).normalize() },
    uSunIntensity: { value: activeWeather.sunDiscIntensity },
    uCloudDensity: { value: activeWeather.cloudDensity },
    uCloudWarmth: { value: activeWeather.cloudWarmth },
    uStarVisibility: { value: 0.0 },
    uTime: { value: 0 },
  };
  const skyMat = trackMat(
    new THREE.ShaderMaterial({
      uniforms: skyUniforms,
      side: THREE.BackSide,
      depthWrite: false,
      vertexShader: `
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 uTopColor;
        uniform vec3 uMidColor;
        uniform vec3 uHorizonColor;
        uniform vec3 uGlowColor;
        uniform vec3 uSunDir;
        uniform float uSunIntensity;
        uniform float uCloudDensity;
        uniform float uCloudWarmth;
        uniform float uStarVisibility;
        uniform float uTime;
        varying vec3 vWorldPos;

        float hash2(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
        }
        float noise2(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(hash2(i), hash2(i + vec2(1.0, 0.0)), f.x),
            mix(hash2(i + vec2(0.0, 1.0)), hash2(i + vec2(1.0, 1.0)), f.x),
            f.y
          );
        }
        float fbm(vec2 p) {
          float v = 0.0;
          float a = 0.5;
          for (int i = 0; i < 4; i++) {
            v += a * noise2(p);
            p *= 2.03;
            a *= 0.5;
          }
          return v;
        }

        void main() {
          vec3 dir = normalize(vWorldPos);
          float h = clamp(dir.y, -0.2, 1.0);
          vec3 col = mix(uHorizonColor, uMidColor, smoothstep(0.0, 0.28, h));
          col = mix(col, uTopColor, smoothstep(0.22, 0.85, h));

          vec3 sunDir = normalize(uSunDir);
          float sunDot = max(0.0, dot(dir, sunDir));
          col += uGlowColor * pow(sunDot, 10.0) * 0.52 * uSunIntensity;
          col += vec3(1.0, 0.93, 0.80) * pow(sunDot, 110.0) * 0.45 * uSunIntensity;

          if (dir.y > 0.02) {
            vec2 cloudUv = dir.xz / (dir.y + 0.22) * 1.4 + vec2(uTime * 0.012, uTime * 0.007);
            float n = fbm(cloudUv);
            float cloudMask = smoothstep(1.0 - uCloudDensity * 0.72, 0.92, n) * smoothstep(0.02, 0.2, h);
            vec3 cloudLit = mix(uMidColor * 1.25, uHorizonColor * 1.15, uCloudWarmth * pow(sunDot, 2.0) * 0.85 + 0.15);
            col = mix(col, cloudLit, cloudMask * 0.7);
          }

          if (uStarVisibility > 0.01 && dir.y > 0.12) {
            float starCell = hash2(floor(dir.xz * 240.0 + dir.y * 130.0));
            float star = smoothstep(0.994, 0.999, starCell) * smoothstep(0.12, 0.5, dir.y);
            col += vec3(0.82, 0.91, 1.0) * star * uStarVisibility * 0.92;
          }

          gl_FragColor = vec4(col, 1.0);
        }
      `,
    }),
  );
  const skyCenter = options.skyCenter ?? new THREE.Vector3(165, 0, -60);
  const skyDome = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(1150, 32, 20)), skyMat);
  skyDome.position.copy(skyCenter);
  root.add(skyDome);

  // 2. Road Surface Materials (Asphalt + Per-Surface Zones)
  const roadRig = createRoadMaterial(assetManager);
  trackMat(roadRig.material);

  const surfaceOrder: RoadSurfaceType[] = [
    'dry_asphalt',
    'sand',
    'gravel',
    'snow',
    'ice',
    'mud',
  ];
  const surfaceMats: THREE.Material[] = surfaceOrder.map((surf) => {
    if (surf === 'dry_asphalt' || surf === 'wet_asphalt') {
      return roadRig.material;
    }
    const tex = createSurfaceTexture(assetManager, surf, options.shoulderColor);
    const rough = surf === 'ice' ? 0.16 : surf === 'mud' ? 0.38 : surf === 'snow' ? 0.72 : 0.88;
    const metal = surf === 'ice' ? 0.18 : 0.04;
    return trackMat(
      new THREE.MeshStandardMaterial({
        map: tex,
        roughness: rough,
        metalness: metal,
        envMapIntensity: surf === 'ice' ? 1.45 : 0.85,
      }),
    );
  });

  const embankmentTex = assetManager.getOrCreateCanvasTexture(
    `vf_embankment_${options.embankmentColor}`,
    256,
    256,
    (ctx) => {
      ctx.fillStyle = options.embankmentColor;
      ctx.fillRect(0, 0, 256, 256);
      for (let y = 0; y < 256; y += 16) {
        ctx.fillStyle = y % 32 === 0 ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.09)';
        ctx.fillRect(0, y, 256, 8);
      }
      for (let i = 0; i < 1200; i++) {
        const h1 = Math.abs(Math.sin(i * 19.13 + 31.7) * 43758.5453) % 1;
        const h2 = Math.abs(Math.sin(i * 57.41 + 11.3) * 24634.6345) % 1;
        ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.05)' : 'rgba(8,10,14,0.12)';
        ctx.fillRect(Math.floor(h1 * 256), Math.floor(h2 * 256), 3, 2);
      }
    },
    { colorSpace: THREE.SRGBColorSpace, repeatX: 6, repeatY: 60 },
  );

  const guardrailTex = assetManager.getOrCreateCanvasTexture(
    `vf_guardrail_${options.guardrailAccentColor}`,
    256,
    128,
    (ctx) => {
      ctx.fillStyle = '#626F82';
      ctx.fillRect(0, 0, 256, 52);
      ctx.fillStyle = '#9AA7B8';
      ctx.fillRect(0, 12, 256, 14);
      ctx.fillStyle = '#424C5E';
      ctx.fillRect(0, 38, 256, 14);
      ctx.fillStyle = '#202733';
      ctx.fillRect(0, 52, 256, 76);
      ctx.fillStyle = options.guardrailAccentColor;
      ctx.fillRect(24, 16, 28, 6);
      ctx.fillStyle = '#F5B942';
      ctx.fillRect(152, 16, 28, 6);
    },
    { colorSpace: THREE.SRGBColorSpace, repeatX: 120, repeatY: 1 },
  );

  const embankmentMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: embankmentTex,
      roughness: 0.92,
      metalness: 0.04,
    }),
  );

  // 3. Build Closed-Loop Road Ribbon + Skirt + Guardrail Trimeshes
  const upVec = new THREE.Vector3(0, 1, 0);
  const roadVerts: number[] = [];
  const roadUvs: number[] = [];
  const roadIndices: number[] = [];

  const skirtVerts: number[] = [];
  const skirtIndices: number[] = [];

  const barrierVerts: number[] = [];
  const barrierIndices: number[] = [];
  const barrierNormals: number[] = [];

  const centerSamples: THREE.Vector3[] = [];
  const tangentSamples: THREE.Vector3[] = [];
  const rightSamples: THREE.Vector3[] = [];
  const segmentMatIndices: number[] = [];

  const isInBridge = (tNorm: number) =>
    blueprint.bridges.some((b) => tNorm >= b.tStart && tNorm <= b.tEnd);

  for (let i = 0; i <= sampleCount; i++) {
    const t = (i % sampleCount) / sampleCount;
    const pt = curve.getPointAt(t);
    const tangent = curve.getTangentAt(t).normalize();
    const right = new THREE.Vector3().crossVectors(tangent, upVec).normalize();

    centerSamples.push(pt);
    tangentSamples.push(tangent);
    rightSamples.push(right);

    const leftEdge = pt.clone().addScaledVector(right, -halfWidth);
    const rightEdge = pt.clone().addScaledVector(right, halfWidth);

    roadVerts.push(leftEdge.x, leftEdge.y, leftEdge.z);
    roadVerts.push(rightEdge.x, rightEdge.y, rightEdge.z);
    roadUvs.push(0, i / sampleCount);
    roadUvs.push(1, i / sampleCount);

    const skirtBottom = isInBridge(t)
      ? Math.max(options.embankmentBottomY, pt.y - 1.4)
      : options.embankmentBottomY;
    const skirtSpread = isInBridge(t) ? 0.65 : 4.2;

    skirtVerts.push(leftEdge.x, leftEdge.y - 0.1, leftEdge.z);
    skirtVerts.push(leftEdge.x - right.x * skirtSpread, skirtBottom, leftEdge.z - right.z * skirtSpread);
    skirtVerts.push(rightEdge.x, rightEdge.y - 0.1, rightEdge.z);
    skirtVerts.push(rightEdge.x + right.x * skirtSpread, skirtBottom, rightEdge.z + right.z * skirtSpread);

    const wallH = 1.38;
    barrierVerts.push(
      leftEdge.x,
      leftEdge.y - 0.12,
      leftEdge.z,
      leftEdge.x,
      leftEdge.y + wallH,
      leftEdge.z,
      rightEdge.x,
      rightEdge.y - 0.12,
      rightEdge.z,
      rightEdge.x,
      rightEdge.y + wallH,
      rightEdge.z,
    );
    barrierNormals.push(
      right.x,
      0,
      right.z,
      right.x,
      0,
      right.z,
      -right.x,
      0,
      -right.z,
      -right.x,
      0,
      -right.z,
    );

    if (i < sampleCount) {
      const rBase = i * 2;
      roadIndices.push(rBase, rBase + 1, rBase + 2);
      roadIndices.push(rBase + 1, rBase + 3, rBase + 2);

      const segSurface = resolveBlueprintSurface(blueprint, (i + 0.5) / sampleCount, 0);
      const mappedSurf = segSurface === 'wet_asphalt' ? 'dry_asphalt' : segSurface;
      const matIdx = Math.max(0, surfaceOrder.indexOf(mappedSurf));
      segmentMatIndices.push(matIdx);

      const cBase = i * 4;
      skirtIndices.push(cBase, cBase + 4, cBase + 1);
      skirtIndices.push(cBase + 1, cBase + 4, cBase + 5);
      skirtIndices.push(cBase + 2, cBase + 3, cBase + 6);
      skirtIndices.push(cBase + 3, cBase + 7, cBase + 6);

      const bBase = i * 4;
      barrierIndices.push(bBase, bBase + 1, bBase + 4);
      barrierIndices.push(bBase + 1, bBase + 5, bBase + 4);
      barrierIndices.push(bBase + 2, bBase + 6, bBase + 3);
      barrierIndices.push(bBase + 3, bBase + 6, bBase + 7);
    }
  }

  const roadGeometry = trackGeo(new THREE.BufferGeometry());
  roadGeometry.setAttribute('position', new THREE.Float32BufferAttribute(roadVerts, 3));
  roadGeometry.setAttribute('uv', new THREE.Float32BufferAttribute(roadUvs, 2));
  roadGeometry.setIndex(roadIndices);
  roadGeometry.computeVertexNormals();

  // Assign contiguous material groups so asphalt and dirt/sand/snow/ice/mud segments share 1 continuous trimesh
  let grpStart = 0;
  let currentMatIdx = segmentMatIndices[0] ?? 0;
  for (let s = 1; s <= segmentMatIndices.length; s++) {
    const nextMatIdx = s < segmentMatIndices.length ? segmentMatIndices[s] : -1;
    if (nextMatIdx !== currentMatIdx) {
      roadGeometry.addGroup(grpStart * 6, (s - grpStart) * 6, currentMatIdx);
      grpStart = s;
      currentMatIdx = nextMatIdx;
    }
  }

  const roadMesh = new THREE.Mesh(roadGeometry, surfaceMats);
  roadMesh.receiveShadow = true;
  root.add(roadMesh);

  const skirtUvs: number[] = [];
  const barrierUvs: number[] = [];
  for (let i = 0; i <= sampleCount; i++) {
    const u = i / sampleCount;
    skirtUvs.push(0, u, 1, u, 0, u, 1, u);
    barrierUvs.push(u, 1, u, 0, u, 1, u, 0);
  }

  const skirtGeo = trackGeo(new THREE.BufferGeometry());
  skirtGeo.setAttribute('position', new THREE.Float32BufferAttribute(skirtVerts, 3));
  skirtGeo.setAttribute('uv', new THREE.Float32BufferAttribute(skirtUvs, 2));
  skirtGeo.setIndex(skirtIndices);
  skirtGeo.computeVertexNormals();
  const skirtMesh = new THREE.Mesh(skirtGeo, embankmentMat);
  skirtMesh.receiveShadow = true;
  root.add(skirtMesh);

  const guardrailMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: guardrailTex,
      roughness: 0.42,
      metalness: 0.48,
      side: THREE.DoubleSide,
    }),
  );
  const barrierGeometry = trackGeo(new THREE.BufferGeometry());
  barrierGeometry.setAttribute('position', new THREE.Float32BufferAttribute(barrierVerts, 3));
  barrierGeometry.setAttribute('normal', new THREE.Float32BufferAttribute(barrierNormals, 3));
  barrierGeometry.setAttribute('uv', new THREE.Float32BufferAttribute(barrierUvs, 2));
  barrierGeometry.setIndex(barrierIndices);
  const guardrailMesh = new THREE.Mesh(barrierGeometry, guardrailMat);
  guardrailMesh.castShadow = true;
  guardrailMesh.receiveShadow = true;
  root.add(guardrailMesh);

  const roadTrimesh: TrimeshInput = {
    vertices: new Float32Array(roadVerts),
    indices: new Uint32Array(roadIndices),
  };
  const barrierTrimesh: TrimeshInput = {
    vertices: new Float32Array(barrierVerts),
    indices: new Uint32Array(barrierIndices),
  };

  // 4. Tunnels (Arched Structural Overhead Enclosures + Lighting Strips)
  const detailGroup = new THREE.Group();
  detailGroup.name = `WorldScenery_${blueprint.worldId}`;

  const tunnelLampMats: THREE.MeshStandardMaterial[] = [];
  const scDummy = new THREE.Object3D();

  for (const tunnel of blueprint.tunnels) {
    const style = tunnel.style ?? 'rock';
    const wallMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: style === 'neon' ? '#121826' : style === 'rock' ? '#433834' : '#2D3440',
        roughness: style === 'neon' ? 0.35 : 0.92,
        metalness: style === 'neon' ? 0.45 : 0.05,
        side: THREE.DoubleSide,
      }),
    );
    const stripMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: style === 'neon' ? '#00E5FF' : '#FFD499',
        emissive: style === 'neon' ? '#00E5FF' : '#FFB86B',
        emissiveIntensity: style === 'neon' ? 2.4 : 1.7,
        roughness: 0.2,
      }),
    );
    tunnelLampMats.push(stripMat);

    const startIdx = Math.max(0, Math.floor(tunnel.tStart * sampleCount));
    const endIdx = Math.min(sampleCount - 1, Math.ceil(tunnel.tEnd * sampleCount));
    const archH = 7.4;

    const indices: number[] = [];
    for (let i = startIdx; i <= endIdx; i += 2) indices.push(i);
    if (indices.length === 0) continue;

    const archWallGeo = trackGeo(new THREE.BoxGeometry(1.1, archH, 4.6));
    const roofGeo = trackGeo(new THREE.BoxGeometry(halfWidth * 2 + 2.4, 1.15, 4.6));
    const lightStripGeo = trackGeo(new THREE.BoxGeometry(halfWidth * 1.1, 0.16, 2.4));

    const wallInst = new THREE.InstancedMesh(archWallGeo, wallMat, indices.length * 2);
    wallInst.receiveShadow = true;
    const roofInst = new THREE.InstancedMesh(roofGeo, wallMat, indices.length);
    roofInst.castShadow = true;
    const stripIndices = indices.filter((i) => (i - startIdx) % 4 === 0);
    const stripInst =
      stripIndices.length > 0
        ? new THREE.InstancedMesh(lightStripGeo, stripMat, stripIndices.length)
        : null;

    let wIdx = 0;
    let sIdx = 0;
    for (let k = 0; k < indices.length; k++) {
      const i = indices[k];
      const pt = centerSamples[i];
      const tan = tangentSamples[i];
      const right = rightSamples[i];
      const yaw = Math.atan2(tan.x, tan.z);

      for (const side of [-1, 1]) {
        scDummy.position
          .copy(pt)
          .addScaledVector(right, side * (halfWidth + 0.6))
          .add(new THREE.Vector3(0, archH * 0.48, 0));
        scDummy.rotation.set(0, yaw, 0);
        scDummy.scale.set(1, 1, 1);
        scDummy.updateMatrix();
        wallInst.setMatrixAt(wIdx++, scDummy.matrix);
      }

      scDummy.position.copy(pt).add(new THREE.Vector3(0, archH, 0));
      scDummy.rotation.set(0, yaw, 0);
      scDummy.scale.set(1, 1, 1);
      scDummy.updateMatrix();
      roofInst.setMatrixAt(k, scDummy.matrix);

      if ((i - startIdx) % 4 === 0 && stripInst) {
        scDummy.position.copy(pt).add(new THREE.Vector3(0, archH - 0.65, 0));
        scDummy.updateMatrix();
        stripInst.setMatrixAt(sIdx++, scDummy.matrix);
      }
    }

    wallInst.instanceMatrix.needsUpdate = true;
    wallInst.computeBoundingSphere();
    roofInst.instanceMatrix.needsUpdate = true;
    roofInst.computeBoundingSphere();
    detailGroup.add(wallInst, roofInst);
    if (stripInst) {
      stripInst.instanceMatrix.needsUpdate = true;
      stripInst.computeBoundingSphere();
      detailGroup.add(stripInst);
    }
  }

  // 5. Bridges (Stone Viaducts, Steel Truss Spans, Timber Forest Crossings + Support Piers)
  for (const bridge of blueprint.bridges) {
    const startIdx = Math.max(0, Math.floor(bridge.tStart * sampleCount));
    const endIdx = Math.min(sampleCount - 1, Math.ceil(bridge.tEnd * sampleCount));
    const bridgeColor =
      bridge.style === 'timber'
        ? '#5C3B24'
        : bridge.style === 'stone'
          ? '#6E7886'
          : '#2B3646';
    const bridgeAccent =
      bridge.style === 'timber'
        ? '#3E2716'
        : bridge.style === 'stone'
          ? '#8B95A3'
          : '#00E5FF';

    const bridgeMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: bridgeColor,
        roughness: bridge.style === 'steel' ? 0.42 : 0.86,
        metalness: bridge.style === 'steel' ? 0.58 : 0.08,
      }),
    );
    const beamMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: bridgeAccent,
        emissive: bridge.style === 'steel' ? '#00B8D4' : '#000000',
        emissiveIntensity: bridge.style === 'steel' ? 0.45 : 0,
        roughness: 0.48,
      }),
    );

    const indices: number[] = [];
    for (let i = startIdx; i <= endIdx; i += 2) indices.push(i);
    if (indices.length === 0) continue;

    const railGeo = trackGeo(new THREE.BoxGeometry(0.45, 1.55, 5.2));
    const pierGeo = trackGeo(new THREE.BoxGeometry(1.5, 1, 1.5));
    const crossBeamGeo = trackGeo(new THREE.BoxGeometry(halfWidth * 2 + 1.8, 0.75, 1.4));

    const railInst = new THREE.InstancedMesh(railGeo, bridgeMat, indices.length * 2);
    railInst.castShadow = true;
    const pierIndices = indices.filter((i) => (i - startIdx) % 6 === 0);
    const beamInst =
      pierIndices.length > 0
        ? new THREE.InstancedMesh(crossBeamGeo, beamMat, pierIndices.length)
        : null;
    const pierInst =
      pierIndices.length > 0
        ? new THREE.InstancedMesh(pierGeo, bridgeMat, pierIndices.length * 2)
        : null;
    if (pierInst) {
      pierInst.castShadow = true;
      pierInst.receiveShadow = true;
    }

    let rIdx = 0;
    let bIdx = 0;
    let pIdx = 0;
    for (let k = 0; k < indices.length; k++) {
      const i = indices[k];
      const pt = centerSamples[i];
      const tan = tangentSamples[i];
      const right = rightSamples[i];
      const yaw = Math.atan2(tan.x, tan.z);

      for (const side of [-1, 1]) {
        scDummy.position
          .copy(pt)
          .addScaledVector(right, side * (halfWidth + 0.35))
          .add(new THREE.Vector3(0, 0.72, 0));
        scDummy.rotation.set(0, yaw, 0);
        scDummy.scale.set(1, 1, 1);
        scDummy.updateMatrix();
        railInst.setMatrixAt(rIdx++, scDummy.matrix);
      }

      if ((i - startIdx) % 6 === 0 && beamInst && pierInst) {
        const pierBottom = Math.min(-4, options.embankmentBottomY);
        const pierH = Math.max(3, pt.y - 0.5 - pierBottom);
        scDummy.position.copy(pt).add(new THREE.Vector3(0, -0.55, 0));
        scDummy.rotation.set(0, yaw, 0);
        scDummy.scale.set(1, 1, 1);
        scDummy.updateMatrix();
        beamInst.setMatrixAt(bIdx++, scDummy.matrix);

        for (const side of [-1, 1]) {
          scDummy.position.copy(pt).addScaledVector(right, side * (halfWidth - 1.1));
          scDummy.position.y = pierBottom + pierH * 0.5;
          scDummy.rotation.set(0, yaw, 0);
          scDummy.scale.set(1, pierH, 1);
          scDummy.updateMatrix();
          pierInst.setMatrixAt(pIdx++, scDummy.matrix);
        }
      }
    }

    railInst.instanceMatrix.needsUpdate = true;
    railInst.computeBoundingSphere();
    detailGroup.add(railInst);
    if (beamInst && pierInst) {
      beamInst.instanceMatrix.needsUpdate = true;
      beamInst.computeBoundingSphere();
      pierInst.instanceMatrix.needsUpdate = true;
      pierInst.computeBoundingSphere();
      detailGroup.add(beamInst, pierInst);
    }
  }

  // 6. Starting Grid Gantry + 4-Pod Countdown Cascade Lights + 8 Checkpoints
  const checkpoints: CircuitCheckpoint[] = [];
  const totalCheckpoints = 8;

  const gantryMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#141923', roughness: 0.35, metalness: 0.65 }),
  );
  const finishCheckerMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#F4F6FA',
      emissive: options.lampColor,
      emissiveIntensity: 0.8,
      roughness: 0.28,
    }),
  );
  const startLightPodMats: THREE.MeshStandardMaterial[] = [];

  for (let cpIdx = 0; cpIdx < totalCheckpoints; cpIdx++) {
    const t = cpIdx / totalCheckpoints;
    const pos = curve.getPointAt(t);
    const tangent = curve.getTangentAt(t).normalize();
    const yaw = Math.atan2(tangent.x, tangent.z);

    const archGroup = new THREE.Group();
    archGroup.position.copy(pos);
    archGroup.rotation.y = yaw;

    const isFinish = cpIdx === 0;
    const indicatorMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: isFinish ? '#F5B942' : options.lampColor,
        emissive: isFinish ? '#F5B942' : options.lampColor,
        emissiveIntensity: isFinish ? 2.1 : 1.5,
        roughness: 0.2,
      }),
    );

    for (const sx of [-halfWidth - 0.4, halfWidth + 0.4]) {
      const pillar = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.55, isFinish ? 6.2 : 5.0, 0.55)),
        gantryMat,
      );
      pillar.position.set(sx, isFinish ? 3.1 : 2.5, 0);
      pillar.castShadow = true;
      archGroup.add(pillar);

      const beacon = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.16, isFinish ? 5.6 : 4.2, 0.62)),
        indicatorMat,
      );
      beacon.position.set(sx, isFinish ? 3.0 : 2.3, 0);
      archGroup.add(beacon);
    }

    const crossbar = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(halfWidth * 2 + 1.4, isFinish ? 1.15 : 0.45, 0.8)),
      isFinish ? gantryMat : indicatorMat,
    );
    crossbar.position.set(0, isFinish ? 6.1 : 4.9, 0);
    archGroup.add(crossbar);

    if (isFinish) {
      const bannerStrip = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(halfWidth * 2 - 1.2, 0.28, 0.86)),
        finishCheckerMat,
      );
      bannerStrip.position.set(0, 6.25, 0);
      archGroup.add(bannerStrip);

      for (let pod = 0; pod < 4; pod++) {
        const podMat = trackMat(
          new THREE.MeshStandardMaterial({
            color: '#222A36',
            emissive: '#FF3B30',
            emissiveIntensity: 0.0,
            roughness: 0.18,
          }),
        );
        startLightPodMats.push(podMat);
        const podMesh = new THREE.Mesh(
          trackGeo(new THREE.CylinderGeometry(0.32, 0.32, 0.16, 16).rotateX(Math.PI / 2)),
          podMat,
        );
        podMesh.position.set(-2.7 + pod * 1.8, 5.72, -0.48);
        archGroup.add(podMesh);
      }

      const startLine = new THREE.Mesh(
        trackGeo(new THREE.PlaneGeometry(halfWidth * 1.9, 1.4).rotateX(-Math.PI / 2)),
        finishCheckerMat,
      );
      startLine.position.set(0, 0.025, 0);
      archGroup.add(startLine);
    }

    root.add(archGroup);
    checkpoints.push({
      index: cpIdx,
      position: pos,
      tangent,
      radius: halfWidth + 2.5,
      archGroup,
      indicatorMat,
    });
  }

  // 7. Roadside Dynamic Lamps & Corner Chevron Signs
  const signMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: options.signColor,
      emissive: options.signColor,
      emissiveIntensity: 1.35,
      roughness: 0.28,
    }),
  );
  const poleMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#1E2532', metalness: 0.65, roughness: 0.38 }),
  );
  const lampMats: THREE.MeshStandardMaterial[] = [];
  const lampPositions: THREE.Vector3[] = [];
  const poleGeo = trackGeo(new THREE.BoxGeometry(0.18, 5.2, 0.18));
  const lampGeo = trackGeo(new THREE.BoxGeometry(1.1, 0.14, 0.24));
  const boardGeo = trackGeo(new THREE.BoxGeometry(1.65, 0.85, 0.12));

  for (let i = 4; i < sampleCount; i += 14) {
    const pt = centerSamples[i];
    const tan = tangentSamples[i];
    const right = rightSamples[i];
    const yaw = Math.atan2(tan.x, tan.z);

    const side = (i / 14) % 2 === 0 ? -1 : 1;
    const polePos = pt.clone().addScaledVector(right, side * (halfWidth + 1.25));

    const pole = new THREE.Mesh(poleGeo, poleMat);
    pole.position.set(polePos.x, polePos.y + 2.5, polePos.z);
    pole.rotation.y = yaw;
    detailGroup.add(pole);

    const lMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: options.lampColor,
        emissive: options.lampColor,
        emissiveIntensity: 1.7,
      }),
    );
    lampMats.push(lMat);
    lampPositions.push(polePos);

    const lamp = new THREE.Mesh(lampGeo, lMat);
    lamp.position.set(
      polePos.x - right.x * side * 0.48,
      polePos.y + 5.0,
      polePos.z - right.z * side * 0.48,
    );
    lamp.rotation.y = yaw;
    detailGroup.add(lamp);

    const nextTan = tangentSamples[(i + 6) % sampleCount];
    if (tan.distanceTo(nextTan) > 0.16) {
      const turnDir = Math.sign(new THREE.Vector3().crossVectors(tan, nextTan).y);
      const outerSide = turnDir > 0 ? -1 : 1;
      const signPos = pt.clone().addScaledVector(right, outerSide * (halfWidth + 1.15));
      const board = new THREE.Mesh(boardGeo, signMat);
      board.position.set(signPos.x, signPos.y + 1.7, signPos.z);
      board.rotation.y = yaw;
      detailGroup.add(board);
    }
  }

  root.add(detailGroup);

  const startPt = curve.getPointAt(0.985);
  const startTan = curve.getTangentAt(0.985).normalize();
  const spawnPosition = startPt.clone();
  const spawnYawRad = Math.atan2(-startTan.x, -startTan.z);

  const sampleTerrainClearance = (x: number, z: number) => {
    let minSq = Infinity;
    let roadY = 0;
    for (let i = 0; i < centerSamples.length; i += 2) {
      const c = centerSamples[i];
      const dx = x - c.x;
      const dz = z - c.z;
      const dSq = dx * dx + dz * dz;
      if (dSq < minSq) {
        minSq = dSq;
        roadY = c.y;
      }
    }
    return { distToRoad: Math.sqrt(minSq), roadY };
  };

  const setWeather = (weatherId: WeatherPresetId) => {
    const p = getWeatherAtmosphereParams(weatherId, blueprint.worldId);
    activeWeather = p;

    skyUniforms.uTopColor.value.set(p.skyTop);
    skyUniforms.uMidColor.value.set(p.skyMid);
    skyUniforms.uHorizonColor.value.set(p.skyHorizon);
    skyUniforms.uGlowColor.value.set(p.sunGlow);
    skyUniforms.uSunDir.value.set(...p.sunDirection).normalize();
    skyUniforms.uSunIntensity.value = p.sunDiscIntensity;
    skyUniforms.uCloudDensity.value = p.cloudDensity;
    skyUniforms.uCloudWarmth.value = p.cloudWarmth;
    skyUniforms.uStarVisibility.value = weatherId === 'night' ? 1.0 : 0.0;

    roadRig.setWetness(p.asphaltWetness, p.puddleCoverage, 0);
    guardrailMat.roughness = THREE.MathUtils.lerp(0.42, 0.18, p.asphaltWetness);
  };

  const setAtmosphere = (mode: 'sunset' | 'night') => {
    setWeather(mode === 'night' ? 'night' : 'clear_sunset');
  };

  const setDetailLevel = (detail: DetailLevel) => {
    detailGroup.visible = detail !== 'low';
  };

  const update = (
    elapsed: number,
    activeCheckpointIndex: number,
    playerPos?: THREE.Vector3,
    playerSpeedKmh = 0,
    countdownState?: { phase: string; countdownValue: number },
  ) => {
    skyUniforms.uTime.value = elapsed;
    roadRig.setWetness(activeWeather.asphaltWetness, activeWeather.puddleCoverage, elapsed);

    const speedFactor = THREE.MathUtils.clamp(playerSpeedKmh / 240, 0, 1);
    const baseGlow = activeWeather.gantryGlowMultiplier * 1.45;
    for (let i = 0; i < lampMats.length; i++) {
      let boost = 0;
      if (playerPos) {
        const dSq = playerPos.distanceToSquared(lampPositions[i]);
        if (dSq < 625) {
          boost = (1 - dSq / 625) * (0.9 + speedFactor * 1.8);
        }
      }
      lampMats[i].emissiveIntensity = baseGlow + boost;
    }

    for (let i = 0; i < tunnelLampMats.length; i++) {
      tunnelLampMats[i].emissiveIntensity =
        1.5 + activeWeather.gantryGlowMultiplier * 0.65;
    }

    if (startLightPodMats.length === 4) {
      if (countdownState?.phase === 'countdown') {
        const litCount = Math.max(0, 4 - countdownState.countdownValue);
        for (let i = 0; i < 4; i++) {
          const isLit = i <= litCount;
          startLightPodMats[i].emissive.set('#FF3B30');
          startLightPodMats[i].emissiveIntensity = isLit ? 3.2 : 0.15;
        }
      } else {
        for (let i = 0; i < 4; i++) {
          startLightPodMats[i].emissive.set('#10B981');
          startLightPodMats[i].emissiveIntensity = 2.4;
        }
      }
    }

    for (let i = 0; i < checkpoints.length; i++) {
      const cp = checkpoints[i];
      const isNext = i === activeCheckpointIndex;
      cp.indicatorMat.emissive.set(
        isNext ? options.lampColor : i === 0 ? '#F5B942' : '#243247',
      );
      cp.indicatorMat.color.set(
        isNext ? options.lampColor : i === 0 ? '#F5B942' : '#243247',
      );
      cp.indicatorMat.emissiveIntensity = isNext
        ? (2.6 + Math.sin(elapsed * 5) * 0.5) * activeWeather.gantryGlowMultiplier
        : i === 0
          ? 1.6 * activeWeather.gantryGlowMultiplier
          : 0.45;
    }

    for (let i = 0; i < customUpdaters.length; i++) {
      customUpdaters[i](elapsed, activeWeather);
    }
  };

  const rig: WorldCircuitRig = {
    worldId: blueprint.worldId,
    trackId: blueprint.trackId,
    root,
    curve,
    roadTrimesh,
    barrierTrimesh,
    spawnPosition,
    spawnYawRad,
    checkpoints,
    resolveSurfaceAt: (t: number, lateralOffset: number) =>
      resolveBlueprintSurface(blueprint, t, lateralOffset),
    update,
    setAtmosphere,
    setWeather,
    setDetailLevel,
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
    },
  };

  return {
    rig,
    root,
    detailGroup,
    curve,
    blueprint: getCircuitBlueprint(blueprint.trackId),
    centerSamples,
    tangentSamples,
    rightSamples,
    trackGeo,
    trackMat,
    getWeatherParams: () => activeWeather,
    onUpdate: (fn) => customUpdaters.push(fn),
    sampleTerrainClearance,
  };
}
