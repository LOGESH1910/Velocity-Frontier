import * as THREE from 'three';
import { AssetManager } from '../../systems/assets/AssetManager';
import { DetailLevel, WeatherPresetId } from '../core/types';
import { createOceanMaterial } from '../materials/OceanMaterial';
import { getWeatherAtmosphereParams, WeatherAtmosphereParams } from '../rendering/GraphicsQualityManager';

export type GarageWorkshopZone = 'showroom' | 'paint_studio' | 'performance_bay' | 'damage_bay';

export interface ShowcaseEnvironmentRig {
  root: THREE.Group;
  turntableGroup: THREE.Group;
  update: (dt: number, elapsed: number) => void;
  setAtmosphere: (mode: 'sunset' | 'night') => void;
  setWeather: (weatherId: WeatherPresetId) => void;
  setDetailLevel: (detail: DetailLevel) => void;
  setWorkshopZone?: (zone: GarageWorkshopZone) => void;
  dispose: () => void;
}

export function buildCoastalShowcaseEnv(assetManager: AssetManager): ShowcaseEnvironmentRig {
  const root = new THREE.Group();
  root.name = 'CoastalShowcaseEnvironment';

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

  // 1. Atmospheric Sky Dome Shader (6-Weather Scattering + Layered Clouds + Night Starfield)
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
          col = mix(col, uTopColor, smoothstep(0.24, 0.85, h));

          vec3 sunDir = normalize(vec3(-uSunDir.x, max(0.05, uSunDir.y), -uSunDir.z));
          float sunDot = max(0.0, dot(dir, sunDir));
          col += uGlowColor * pow(sunDot, 10.0) * 0.55 * uSunIntensity;
          col += vec3(1.0, 0.93, 0.80) * pow(sunDot, 110.0) * 0.5 * uSunIntensity;

          // Layered procedural cloud deck
          if (dir.y > 0.02) {
            vec2 cloudUv = dir.xz / (dir.y + 0.22) * 1.45 + vec2(uTime * 0.014, uTime * 0.008);
            float n = fbm(cloudUv);
            float cloudMask = smoothstep(1.0 - uCloudDensity * 0.72, 0.92, n) * smoothstep(0.02, 0.2, h);
            vec3 cloudLit = mix(uMidColor * 1.25, uHorizonColor * 1.15, uCloudWarmth * pow(sunDot, 2.0) * 0.85 + 0.15);
            col = mix(col, cloudLit, cloudMask * 0.72);
          }

          // Subtle night stars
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
  const skyDome = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(320, 32, 20)), skyMat);
  root.add(skyDome);

  // 2. Layered GLSL Animated Ocean Below Cliff Terrace
  const oceanRig = createOceanMaterial(assetManager, 24);
  trackMat(oceanRig.material);
  const oceanPlane = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(520, 520, 56, 56)),
    oceanRig.material,
  );
  oceanPlane.rotation.x = -Math.PI / 2;
  oceanPlane.position.set(0, -14.5, 40);
  root.add(oceanPlane);

  // 3. Grounded Limestone Cliff Terrace & Coastal Promontory
  const cliffMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#252B36',
      roughness: 0.9,
      metalness: 0.08,
    }),
  );
  const cliffBase = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(9.8, 20, 15, 28)), cliffMat);
  cliffBase.position.set(0, -7.6, 0);
  cliffBase.receiveShadow = true;
  root.add(cliffBase);

  const deckMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: '#0A0E16',
      roughness: 0.38,
      metalness: 0.36,
      clearcoat: 0.25,
      clearcoatRoughness: 0.32,
    }),
  );
  const deckSlab = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(8.8, 9.3, 0.36, 56)), deckMat);
  deckSlab.position.set(0, -0.22, 0);
  deckSlab.receiveShadow = true;
  root.add(deckSlab);

  // 4. Illuminated Obsidian & Graphite Showcase Turntable
  const turntableGroup = new THREE.Group();
  turntableGroup.name = 'ShowcaseTurntable';

  const plinthMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: '#141923',
      roughness: 0.22,
      metalness: 0.68,
      clearcoat: 0.6,
      clearcoatRoughness: 0.16,
    }),
  );
  const plinth = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(3.55, 3.65, 0.06, 64)), plinthMat);
  plinth.position.set(0, -0.03, 0);
  plinth.receiveShadow = true;
  turntableGroup.add(plinth);

  const ringAccentMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#00E5FF',
      emissive: '#00E5FF',
      emissiveIntensity: 1.5,
      roughness: 0.2,
    }),
  );
  const ringMesh = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(3.58, 0.014, 8, 72).rotateX(Math.PI / 2)),
    ringAccentMat,
  );
  ringMesh.position.set(0, 0.002, 0);
  turntableGroup.add(ringMesh);

  const shadowTex = assetManager.getOrCreateCanvasTexture(
    'contact_shadow_radial',
    128,
    128,
    (ctx) => {
      const grad = ctx.createRadialGradient(64, 64, 12, 64, 64, 62);
      grad.addColorStop(0, 'rgba(0, 0, 0, 0.78)');
      grad.addColorStop(0.6, 'rgba(0, 0, 0, 0.34)');
      grad.addColorStop(1, 'rgba(0, 0, 0, 0.0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 128, 128);
    },
    { colorSpace: THREE.SRGBColorSpace },
  );
  const shadowDisc = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(3.4, 5.4).rotateX(-Math.PI / 2)),
    trackMat(
      new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        depthWrite: false,
        opacity: 0.88,
      }),
    ),
  );
  shadowDisc.position.set(0, 0.008, 0);
  turntableGroup.add(shadowDisc);
  root.add(turntableGroup);

  // 5. Architectural Pavilion Fins & Terrace Edge Bollards
  const archGroup = new THREE.Group();
  archGroup.name = 'PavilionArchitecture';
  const finMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#19202C',
      roughness: 0.38,
      metalness: 0.58,
    }),
  );
  const stripMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#F5B942',
      emissive: '#F5B942',
      emissiveIntensity: 1.5,
      roughness: 0.2,
    }),
  );

  for (let i = 0; i < 4; i++) {
    const angle = -0.35 + i * 0.42;
    const radius = 8.4;
    const px = Math.sin(angle) * radius;
    const pz = Math.cos(angle) * radius;

    const finShape = new THREE.Shape();
    finShape.moveTo(0, 0);
    finShape.lineTo(0.42, 0);
    finShape.lineTo(0.26, 3.6 - i * 0.25);
    finShape.lineTo(-0.08, 3.3 - i * 0.25);
    finShape.closePath();

    const finGeo = trackGeo(
      new THREE.ExtrudeGeometry(finShape, {
        depth: 0.16,
        bevelEnabled: true,
        bevelThickness: 0.02,
        bevelSize: 0.02,
        bevelSegments: 1,
      }),
    );
    const fin = new THREE.Mesh(finGeo, finMat);
    fin.position.set(px, -0.05, pz);
    fin.rotation.y = angle + Math.PI * 0.5;
    fin.castShadow = true;
    archGroup.add(fin);

    const strip = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.03, 2.5 - i * 0.2, 0.03)),
      stripMat,
    );
    strip.position.set(px * 0.98, 1.35, pz * 0.98);
    archGroup.add(strip);
  }
  root.add(archGroup);

  // 6. Varied Coastal Headlands & Animated Palms
  const detailGroup = new THREE.Group();
  detailGroup.name = 'CoastalVistas';

  const islandConfigs: [number, number, number, number, number][] = [
    [-42, -11, 68, 22, 0.3],
    [54, -10, 82, 26, 1.4],
    [18, -12, 115, 34, 2.2],
  ];
  for (const [ix, iy, iz, rad, rot] of islandConfigs) {
    const headland = new THREE.Group();
    headland.position.set(ix, iy, iz);
    headland.rotation.y = rot;
    const mainRock = new THREE.Mesh(trackGeo(new THREE.DodecahedronGeometry(rad * 0.82, 1)), cliffMat);
    mainRock.scale.set(1.25, 0.85, 0.95);
    headland.add(mainRock);
    const shelf = new THREE.Mesh(trackGeo(new THREE.DodecahedronGeometry(rad * 0.56, 1)), cliffMat);
    shelf.position.set(rad * 0.45, -3.5, -rad * 0.22);
    shelf.scale.set(1.1, 0.65, 1.3);
    headland.add(shelf);
    detailGroup.add(headland);
  }

  const palmTrunkMat = trackMat(new THREE.MeshStandardMaterial({ color: '#261D17', roughness: 0.9 }));
  const palmLeafMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#0F3F3C', roughness: 0.68, side: THREE.DoubleSide }),
  );
  const palmClusters: THREE.Group[] = [];
  const palmCoords: [number, number, number][] = [
    [11.2, -2.4, 7.6],
    [13.4, -3.2, 4.2],
    [-12.6, -2.8, 12.8],
  ];

  const frondShape = new THREE.Shape();
  frondShape.moveTo(0, 0);
  frondShape.quadraticCurveTo(0.28, 1.0, 0.14, 1.95);
  frondShape.quadraticCurveTo(0, 2.32, -0.02, 2.42);
  frondShape.quadraticCurveTo(-0.14, 1.95, -0.28, 1.0);
  frondShape.closePath();
  const baseFrondGeo = new THREE.ShapeGeometry(frondShape, 10);
  const posAttr = baseFrondGeo.attributes.position;
  for (let vi = 0; vi < posAttr.count; vi++) {
    const py = posAttr.getY(vi);
    const t = py / 2.42;
    posAttr.setZ(vi, -t * t * 0.72);
  }
  baseFrondGeo.computeVertexNormals();
  trackGeo(baseFrondGeo);

  for (const [tx, ty, tz] of palmCoords) {
    const palm = new THREE.Group();
    palm.position.set(tx, ty, tz);
    const trunk = new THREE.Mesh(
      trackGeo(
        new THREE.TubeGeometry(
          new THREE.CatmullRomCurve3([
            new THREE.Vector3(0, 0, 0),
            new THREE.Vector3(0.28, 2.2, 0.12),
            new THREE.Vector3(0.62, 4.4, 0.22),
          ]),
          10,
          0.12,
          8,
          false,
        ),
      ),
      palmTrunkMat,
    );
    palm.add(trunk);

    const crown = new THREE.Group();
    crown.position.set(0.62, 4.4, 0.22);
    for (let f = 0; f < 9; f++) {
      const a = (f / 9) * Math.PI * 2;
      const frond = new THREE.Mesh(baseFrondGeo, palmLeafMat);
      frond.rotation.order = 'YXZ';
      frond.rotation.y = a;
      frond.rotation.x = 1.08 + (f % 2) * 0.18;
      crown.add(frond);
    }
    palm.add(crown);
    palmClusters.push(palm);
    detailGroup.add(palm);
  }
  root.add(detailGroup);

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

    // Wetness sheen on showcase plinth & deck in rain
    deckMat.roughness = THREE.MathUtils.lerp(0.38, 0.14, p.asphaltWetness);
    deckMat.clearcoat = THREE.MathUtils.lerp(0.25, 0.95, p.asphaltWetness);
    plinthMat.roughness = THREE.MathUtils.lerp(0.22, 0.08, p.asphaltWetness);

    const isNightOrStorm = weatherId === 'night' || weatherId === 'heavy_rain';
    ringAccentMat.color.set('#00E5FF');
    ringAccentMat.emissive.set('#00E5FF');
    ringAccentMat.emissiveIntensity = isNightOrStorm ? 2.1 : 1.4;
    stripMat.color.set(isNightOrStorm ? '#00E5FF' : '#F5B942');
    stripMat.emissive.set(isNightOrStorm ? '#00E5FF' : '#F5B942');
    stripMat.emissiveIntensity = p.gantryGlowMultiplier * 1.45;
  };

  const setAtmosphere = (mode: 'sunset' | 'night') => {
    setWeather(mode === 'night' ? 'night' : 'clear_sunset');
  };

  const setDetailLevel = (detail: DetailLevel) => {
    detailGroup.visible = detail !== 'low';
    archGroup.visible = detail !== 'low';
  };

  // Overhead workshop light gantry (toggled smoothly by active garage bay)
  const gantryGroup = new THREE.Group();
  const gantryBarMat = trackMat(
    new THREE.MeshBasicMaterial({ color: '#FFFFFF', transparent: true, opacity: 0.85 }),
  );
  for (const gx of [-2.2, 2.2]) {
    const beam = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.18, 0.04, 5.2)), gantryBarMat);
    beam.position.set(gx, 3.25, 0);
    gantryGroup.add(beam);
  }
  gantryGroup.visible = false;
  root.add(gantryGroup);

  const setWorkshopZone = (zone: GarageWorkshopZone) => {
    gantryGroup.visible = zone !== 'showroom';
    if (zone === 'paint_studio') {
      ringAccentMat.color.set('#00E5FF');
      ringAccentMat.emissive.set('#00E5FF');
      ringAccentMat.emissiveIntensity = 2.0;
      gantryBarMat.color.set('#E6FBFF');
    } else if (zone === 'performance_bay') {
      ringAccentMat.color.set('#F5B942');
      ringAccentMat.emissive.set('#F5B942');
      ringAccentMat.emissiveIntensity = 1.9;
      gantryBarMat.color.set('#FFE6B3');
    } else if (zone === 'damage_bay') {
      ringAccentMat.color.set('#FF4B2B');
      ringAccentMat.emissive.set('#FF4B2B');
      ringAccentMat.emissiveIntensity = 2.1;
      gantryBarMat.color.set('#FF9C8A');
    } else {
      ringAccentMat.color.set('#00E5FF');
      ringAccentMat.emissive.set('#00E5FF');
      ringAccentMat.emissiveIntensity = 1.5;
    }
  };

  const update = (dt: number, elapsed: number) => {
    skyUniforms.uTime.value = elapsed;
    oceanRig.setState({
      deepColor: activeWeather.oceanDeepColor,
      shallowColor: activeWeather.oceanShallowColor,
      waveScale: activeWeather.oceanWaveScale,
      chop: activeWeather.oceanChop,
      sunColor: activeWeather.sunGlow,
      time: elapsed,
    });

    const swayAmp = 0.028 + activeWeather.windStrength * 0.04;
    const swayRate = 1.05 + activeWeather.windStrength * 0.95;
    for (let i = 0; i < palmClusters.length; i++) {
      palmClusters[i].rotation.z = Math.sin(elapsed * swayRate + i * 1.4) * swayAmp;
      palmClusters[i].rotation.x = Math.cos(elapsed * (swayRate * 0.8) + i) * (swayAmp * 0.55);
    }

    turntableGroup.rotation.y += dt * 0.12;
  };

  return {
    root,
    turntableGroup,
    update,
    setAtmosphere,
    setWeather,
    setDetailLevel,
    setWorkshopZone,
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}
