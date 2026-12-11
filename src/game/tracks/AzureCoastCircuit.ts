import * as THREE from 'three';
import { AssetManager } from '../../systems/assets/AssetManager';
import { DetailLevel, WeatherPresetId } from '../core/types';
import { createOceanMaterial } from '../materials/OceanMaterial';
import { createRoadMaterial } from '../materials/RoadMaterial';
import { TrimeshInput } from '../physics/VehiclePhysicsController';
import { getWeatherAtmosphereParams, WeatherAtmosphereParams } from '../rendering/GraphicsQualityManager';

export interface CircuitCheckpoint {
  index: number;
  position: THREE.Vector3;
  tangent: THREE.Vector3;
  radius: number;
  archGroup: THREE.Group;
  indicatorMat: THREE.MeshStandardMaterial;
}

export interface AzureCoastCircuitRig {
  root: THREE.Group;
  curve: THREE.CatmullRomCurve3;
  roadTrimesh: TrimeshInput;
  barrierTrimesh: TrimeshInput;
  spawnPosition: THREE.Vector3;
  spawnYawRad: number;
  checkpoints: CircuitCheckpoint[];
  update: (
    elapsed: number,
    activeCheckpointIndex: number,
    playerPos?: THREE.Vector3,
    playerSpeedKmh?: number,
    countdownState?: { phase: string; countdownValue: number },
  ) => void;
  setAtmosphere: (mode: 'sunset' | 'night') => void;
  setWeather: (weatherId: WeatherPresetId) => void;
  setDetailLevel: (detail: DetailLevel) => void;
  dispose: () => void;
}

export function buildAzureCoastCircuit(
  assetManager: AssetManager,
  trackId: string,
): AzureCoastCircuitRig {
  const root = new THREE.Group();
  root.name = 'AzureCoastCircuit';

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

  let activeWeather: WeatherAtmosphereParams = getWeatherAtmosphereParams('clear_sunset');

  const stretch =
    trackId === 'sunset_cliff_challenge' ? 1.12 : trackId === 'palmstorm_circuit' ? 1.05 : 1.0;
  const controlPoints = [
    new THREE.Vector3(0, 1.0, 0),
    new THREE.Vector3(0, 1.0, -140 * stretch),
    new THREE.Vector3(48 * stretch, 3.2, -245 * stretch),
    new THREE.Vector3(145 * stretch, 7.8, -280 * stretch),
    new THREE.Vector3(245 * stretch, 12.6, -220 * stretch),
    new THREE.Vector3(270 * stretch, 14.5, -105 * stretch),
    new THREE.Vector3(195 * stretch, 11.0, -25 * stretch),
    new THREE.Vector3(228 * stretch, 7.5, 78 * stretch),
    new THREE.Vector3(172 * stretch, 3.8, 178 * stretch),
    new THREE.Vector3(65 * stretch, 2.2, 225 * stretch),
    new THREE.Vector3(-32 * stretch, 1.5, 165 * stretch),
    new THREE.Vector3(-4 * stretch, 1.0, 78 * stretch),
    new THREE.Vector3(0, 1.0, 32 * stretch),
  ];

  const curve = new THREE.CatmullRomCurve3(controlPoints, true, 'catmullrom', 0.45);
  const sampleCount = 340;
  const halfWidth = 8.0;

  // 1. Atmospheric Sky Dome Shader (6-Weather Scattering + FBM Clouds + Stars)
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
            col += vec3(0.8, 0.9, 1.0) * star * uStarVisibility * 0.9;
          }

          gl_FragColor = vec4(col, 1.0);
        }
      `,
    }),
  );
  const skyDome = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(950, 32, 20)), skyMat);
  skyDome.position.set(110, 0, -40);
  root.add(skyDome);

  // 2. Layered GLSL Ocean Surface
  const oceanRig = createOceanMaterial(assetManager, 48);
  trackMat(oceanRig.material);
  const oceanPlane = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(1800, 1800, 72, 72)),
    oceanRig.material,
  );
  oceanPlane.rotation.x = -Math.PI / 2;
  oceanPlane.position.set(110, -7.5, -40);
  root.add(oceanPlane);

  // 3. Road Shader + Cliff Skirt + Guardrail Barriers
  const roadRig = createRoadMaterial(assetManager);
  trackMat(roadRig.material);

  const cliffRockTex = assetManager.getOrCreateCanvasTexture(
    'azure_limestone_tex',
    256,
    256,
    (ctx) => {
      ctx.fillStyle = '#2B3442';
      ctx.fillRect(0, 0, 256, 256);
      for (let y = 0; y < 256; y += 16) {
        ctx.fillStyle = y % 32 === 0 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.08)';
        ctx.fillRect(0, y, 256, 8);
      }
      for (let i = 0; i < 1200; i++) {
        const h1 = Math.abs(Math.sin(i * 19.13 + 31.7) * 43758.5453) % 1;
        const h2 = Math.abs(Math.sin(i * 57.41 + 11.3) * 24634.6345) % 1;
        ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.045)' : 'rgba(8,12,18,0.12)';
        ctx.fillRect(Math.floor(h1 * 256), Math.floor(h2 * 256), 3, 2);
      }
    },
    { colorSpace: THREE.SRGBColorSpace, repeatX: 6, repeatY: 60 },
  );

  const guardrailTex = assetManager.getOrCreateCanvasTexture(
    'azure_guardrail_tex',
    256,
    128,
    (ctx) => {
      ctx.fillStyle = '#6C788B';
      ctx.fillRect(0, 0, 256, 52);
      ctx.fillStyle = '#9BA7B8';
      ctx.fillRect(0, 12, 256, 14);
      ctx.fillStyle = '#4B5566';
      ctx.fillRect(0, 38, 256, 14);
      ctx.fillStyle = '#252C38';
      ctx.fillRect(0, 52, 256, 76);
      ctx.fillStyle = '#00E5FF';
      ctx.fillRect(24, 16, 26, 6);
      ctx.fillStyle = '#F5B942';
      ctx.fillRect(152, 16, 26, 6);
    },
    { colorSpace: THREE.SRGBColorSpace, repeatX: 120, repeatY: 1 },
  );

  const concreteMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: cliffRockTex,
      color: '#525E70',
      roughness: 0.9,
      metalness: 0.06,
    }),
  );

  const upVec = new THREE.Vector3(0, 1, 0);
  const roadVerts: number[] = [];
  const roadUvs: number[] = [];
  const roadIndices: number[] = [];

  const cliffVerts: number[] = [];
  const cliffIndices: number[] = [];

  const barrierVerts: number[] = [];
  const barrierIndices: number[] = [];
  const barrierNormals: number[] = [];

  const centerSamples: THREE.Vector3[] = [];
  const tangentSamples: THREE.Vector3[] = [];
  const rightSamples: THREE.Vector3[] = [];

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

    cliffVerts.push(leftEdge.x, leftEdge.y - 0.12, leftEdge.z);
    cliffVerts.push(leftEdge.x - right.x * 4.5, -9.0, leftEdge.z - right.z * 4.5);
    cliffVerts.push(rightEdge.x, rightEdge.y - 0.12, rightEdge.z);
    cliffVerts.push(rightEdge.x + right.x * 4.5, -9.0, rightEdge.z + right.z * 4.5);

    const wallH = 1.35;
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

      const cBase = i * 4;
      cliffIndices.push(cBase, cBase + 4, cBase + 1);
      cliffIndices.push(cBase + 1, cBase + 4, cBase + 5);
      cliffIndices.push(cBase + 2, cBase + 3, cBase + 6);
      cliffIndices.push(cBase + 3, cBase + 7, cBase + 6);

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

  const roadMesh = new THREE.Mesh(roadGeometry, roadRig.material);
  roadMesh.receiveShadow = true;
  root.add(roadMesh);

  const cliffUvs: number[] = [];
  const barrierUvs: number[] = [];
  for (let i = 0; i <= sampleCount; i++) {
    const u = i / sampleCount;
    cliffUvs.push(0, u, 1, u, 0, u, 1, u);
    barrierUvs.push(u, 1, u, 0, u, 1, u, 0);
  }

  const cliffGeo = trackGeo(new THREE.BufferGeometry());
  cliffGeo.setAttribute('position', new THREE.Float32BufferAttribute(cliffVerts, 3));
  cliffGeo.setAttribute('uv', new THREE.Float32BufferAttribute(cliffUvs, 2));
  cliffGeo.setIndex(cliffIndices);
  cliffGeo.computeVertexNormals();
  const cliffMesh = new THREE.Mesh(cliffGeo, concreteMat);
  cliffMesh.receiveShadow = true;
  root.add(cliffMesh);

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

  // 4. Starting Grid with 4-Pod Start Sequence Lights + Checkpoints
  const checkpoints: CircuitCheckpoint[] = [];
  const totalCheckpoints = 8;

  const gantryMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#141923', roughness: 0.35, metalness: 0.65 }),
  );
  const finishCheckerMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#F4F6FA',
      emissive: '#00E5FF',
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
        color: isFinish ? '#F5B942' : '#00E5FF',
        emissive: isFinish ? '#F5B942' : '#00E5FF',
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

      // 4-Pod Start Sequence Gantry Lights (countdown 3-2-1-GO)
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
        podMesh.position.set(-2.7 + pod * 1.8, 5.72, 0.44);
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

  // 5. Varied Multi-Tiered Coastal Cliffs, Rocks, Roadside Lights & Swaying Palms
  const detailGroup = new THREE.Group();
  detailGroup.name = 'CircuitScenery';

  const islandMat = trackMat(
    new THREE.MeshStandardMaterial({ map: cliffRockTex, color: '#394557', roughness: 0.92 }),
  );
  const islandCapMat = trackMat(new THREE.MeshStandardMaterial({ color: '#14443F', roughness: 0.85 }));
  const islandCoords: [number, number, number, number, number][] = [
    [-85, -8, -135, 36, 22],
    [130, -8, -370, 52, 28],
    [355, -8, -140, 56, 32],
    [115, -8, 125, 28, 18],
    [-125, -8, 100, 42, 24],
  ];
  for (let idx = 0; idx < islandCoords.length; idx++) {
    const [ix, iy, iz, rad, h] = islandCoords[idx];
    const seaStack = new THREE.Group();
    seaStack.position.set(ix, iy, iz);
    seaStack.rotation.y = idx * 1.15;

    const rockBase = new THREE.Mesh(
      trackGeo(new THREE.DodecahedronGeometry(rad * 0.72, 1)),
      islandMat,
    );
    rockBase.position.y = h * 0.42;
    rockBase.scale.set(1.25, h / rad, 0.95);
    seaStack.add(rockBase);

    const upperMesa = new THREE.Mesh(
      trackGeo(new THREE.DodecahedronGeometry(rad * 0.46, 1)),
      islandCapMat,
    );
    upperMesa.position.set(rad * 0.14, h * 0.82, -rad * 0.1);
    upperMesa.scale.set(1.1, 0.55, 1.0);
    seaStack.add(upperMesa);

    const spur = new THREE.Mesh(trackGeo(new THREE.DodecahedronGeometry(rad * 0.34, 1)), islandMat);
    spur.position.set(-rad * 0.52, h * 0.22, rad * 0.25);
    seaStack.add(spur);

    detailGroup.add(seaStack);
  }

  const signMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#F5B942',
      emissive: '#F5B942',
      emissiveIntensity: 1.4,
      roughness: 0.25,
    }),
  );
  const poleMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#1E2532', metalness: 0.65, roughness: 0.38 }),
  );
  const lampMats: THREE.MeshStandardMaterial[] = [];
  const lampPositions: THREE.Vector3[] = [];

  for (let i = 4; i < sampleCount; i += 14) {
    const pt = centerSamples[i];
    const tan = tangentSamples[i];
    const right = rightSamples[i];
    const yaw = Math.atan2(tan.x, tan.z);

    const side = (i / 14) % 2 === 0 ? -1 : 1;
    const polePos = pt.clone().addScaledVector(right, side * (halfWidth + 1.2));

    const pole = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.18, 5.2, 0.18)), poleMat);
    pole.position.set(polePos.x, polePos.y + 2.5, polePos.z);
    pole.rotation.y = yaw;
    detailGroup.add(pole);

    const lMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: '#00E5FF',
        emissive: '#00E5FF',
        emissiveIntensity: 1.8,
      }),
    );
    lampMats.push(lMat);
    lampPositions.push(polePos);

    const lamp = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.1, 0.14, 0.24)), lMat);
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
      const signPos = pt.clone().addScaledVector(right, outerSide * (halfWidth + 1.1));
      const board = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.6, 0.85, 0.12)), signMat);
      board.position.set(signPos.x, signPos.y + 1.7, signPos.z);
      board.rotation.y = yaw;
      detailGroup.add(board);
    }
  }

  // Coastal Palm Trees & Roadside Shrubs
  const trunkMat = trackMat(new THREE.MeshStandardMaterial({ color: '#2B2018', roughness: 0.9 }));
  const leafMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#0F4A45', roughness: 0.72, side: THREE.DoubleSide }),
  );
  const palmFrondGeo = trackGeo(new THREE.ConeGeometry(1.3, 2.2, 5));
  palmFrondGeo.rotateX(Math.PI / 2);
  const palmGroups: THREE.Group[] = [];

  for (let i = 10; i < sampleCount; i += 22) {
    const pt = centerSamples[i];
    const right = rightSamples[i];
    const side = i % 44 === 10 ? 1 : -1;
    const treePos = pt.clone().addScaledVector(right, side * (halfWidth + 3.8));

    const palm = new THREE.Group();
    palm.position.set(treePos.x, treePos.y - 0.5, treePos.z);

    const trunk = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.14, 0.24, 6.2, 7)),
      trunkMat,
    );
    trunk.position.y = 3.1;
    palm.add(trunk);

    for (let f = 0; f < 5; f++) {
      const a = (f / 5) * Math.PI * 2;
      const frond = new THREE.Mesh(palmFrondGeo, leafMat);
      frond.position.set(Math.cos(a) * 1.1, 5.9, Math.sin(a) * 1.1);
      frond.rotation.y = -a + Math.PI / 2;
      frond.rotation.x = 0.45;
      palm.add(frond);
    }
    palmGroups.push(palm);
    detailGroup.add(palm);
  }
  root.add(detailGroup);

  const startPt = curve.getPointAt(0.985);
  const startTan = curve.getTangentAt(0.985).normalize();
  const spawnPosition = startPt.clone();
  const spawnYawRad = Math.atan2(-startTan.x, -startTan.z);

  const setWeather = (weatherId: WeatherPresetId) => {
    const p = getWeatherAtmosphereParams(weatherId);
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
    oceanRig.setState({
      deepColor: activeWeather.oceanDeepColor,
      shallowColor: activeWeather.oceanShallowColor,
      waveScale: activeWeather.oceanWaveScale,
      chop: activeWeather.oceanChop,
      sunColor: activeWeather.sunGlow,
      time: elapsed,
    });
    roadRig.setWetness(activeWeather.asphaltWetness, activeWeather.puddleCoverage, elapsed);

    // Wind sway on coastal circuit palms
    const swayAmp = 0.02 + activeWeather.windStrength * 0.045;
    const swaySpeed = 1.1 + activeWeather.windStrength * 1.1;
    for (let i = 0; i < palmGroups.length; i++) {
      palmGroups[i].rotation.z = Math.sin(elapsed * swaySpeed + i * 0.9) * swayAmp;
    }

    // Speed-responsive roadside lamp pulse as player passes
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

    // Gantry 3-2-1-GO start light cascade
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
      cp.indicatorMat.emissive.set(isNext ? '#00E5FF' : i === 0 ? '#F5B942' : '#243247');
      cp.indicatorMat.color.set(isNext ? '#00E5FF' : i === 0 ? '#F5B942' : '#243247');
      cp.indicatorMat.emissiveIntensity = isNext
        ? (2.6 + Math.sin(elapsed * 5) * 0.5) * activeWeather.gantryGlowMultiplier
        : i === 0
          ? 1.6 * activeWeather.gantryGlowMultiplier
          : 0.45;
    }
  };

  return {
    root,
    curve,
    roadTrimesh,
    barrierTrimesh,
    spawnPosition,
    spawnYawRad,
    checkpoints,
    update,
    setAtmosphere,
    setWeather,
    setDetailLevel,
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}
