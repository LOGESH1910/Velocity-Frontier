import * as THREE from 'three';
import { AssetManager } from '../../systems/assets/AssetManager';
import { buildProceduralTrackCore } from '../tracks/ProceduralTrackBuilder';
import { getCircuitBlueprint } from '../tracks/TrackRegistry';
import { WorldCircuitRig } from './WorldRig';

function seededHash(n: number): number {
  const x = Math.sin(n * 211.7 + 91.3) * 43758.5453123;
  return x - Math.floor(x);
}

export function buildMetropolisWorld(assetManager: AssetManager, trackId: string): WorldCircuitRig {
  const blueprint = getCircuitBlueprint(trackId);
  const core = buildProceduralTrackCore(assetManager, {
    blueprint,
    shoulderColor: '#253142',
    embankmentColor: '#1E2532',
    embankmentBottomY: -5,
    guardrailAccentColor: '#00E5FF',
    lampColor: '#00E5FF',
    signColor: '#A855F7',
    skyCenter: new THREE.Vector3(175, 0, -55),
  });

  const {
    root,
    detailGroup,
    centerSamples,
    tangentSamples,
    rightSamples,
    trackGeo,
    trackMat,
    sampleTerrainClearance,
  } = core;

  // 1. Urban Slate Plaza Deck & Harbor Waterfront Plane (strictly below track)
  const deckTex = assetManager.getOrCreateCanvasTexture(
    'vf_metro_city_deck_v1',
    512,
    512,
    (ctx) => {
      ctx.fillStyle = '#0D131E';
      ctx.fillRect(0, 0, 512, 512);
      ctx.strokeStyle = 'rgba(0, 229, 255, 0.08)';
      ctx.lineWidth = 2;
      for (let g = 0; g <= 512; g += 64) {
        ctx.beginPath();
        ctx.moveTo(g, 0);
        ctx.lineTo(g, 512);
        ctx.moveTo(0, g);
        ctx.lineTo(512, g);
        ctx.stroke();
      }
      // Subtle avenue street markings on city floor below elevated bridges
      ctx.fillStyle = 'rgba(168, 85, 247, 0.06)';
      ctx.fillRect(240, 0, 32, 512);
      ctx.fillRect(0, 240, 512, 32);
    },
    { colorSpace: THREE.SRGBColorSpace, repeatX: 38, repeatY: 38 },
  );

  const deckMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: deckTex,
      roughness: 0.38,
      metalness: 0.35,
      envMapIntensity: 1.25,
    }),
  );
  const deckMesh = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(1100, 1500)), deckMat);
  deckMesh.rotation.x = -Math.PI / 2;
  deckMesh.position.set(-10, -1.6, -55);
  deckMesh.receiveShadow = true;
  root.add(deckMesh);

  // Specular Harbor Basin on outer eastern flank (non-overlapping with deckMesh)
  const harborMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#0A2236',
      roughness: 0.14,
      metalness: 0.55,
      envMapIntensity: 1.65,
    }),
  );
  const harborMesh = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(520, 1500)), harborMat);
  harborMesh.rotation.x = -Math.PI / 2;
  harborMesh.position.set(800, -1.25, -55);
  root.add(harborMesh);

  // 2. Procedural Illuminated Glass Skyscraper Facade Texture
  const facadeTex = assetManager.getOrCreateCanvasTexture(
    'vf_metro_skyscraper_facade_v1',
    256,
    512,
    (ctx) => {
      ctx.fillStyle = '#0D1422';
      ctx.fillRect(0, 0, 256, 512);
      for (let row = 8; row < 504; row += 14) {
        for (let col = 8; col < 248; col += 16) {
          const r = seededHash(row * 31 + col * 17);
          if (r > 0.32) {
            ctx.fillStyle =
              r > 0.88
                ? '#00E5FF'
                : r > 0.78
                  ? '#FFB84D'
                  : r > 0.72
                    ? '#C084FC'
                    : 'rgba(155, 205, 245, 0.42)';
            ctx.fillRect(col, row, 10, 7);
          }
        }
      }
    },
    { colorSpace: THREE.SRGBColorSpace, repeatX: 1, repeatY: 2 },
  );

  const towerMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: facadeTex,
      emissiveMap: facadeTex,
      emissive: new THREE.Color('#7BDFFF'),
      emissiveIntensity: 0.75,
      roughness: 0.22,
      metalness: 0.62,
      envMapIntensity: 1.4,
    }),
  );

  const cyanTrimMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#00E5FF',
      emissive: '#00E5FF',
      emissiveIntensity: 1.9,
      roughness: 0.2,
    }),
  );

  const magentaTrimMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#C084FC',
      emissive: '#A855F7',
      emissiveIntensity: 1.75,
      roughness: 0.2,
    }),
  );

  // 3. Instanced Glass Skyscraper Grid (strictly outside road + harbor clearance)
  const buildingPlots: {
    x: number;
    z: number;
    w: number;
    d: number;
    h: number;
    accentCyan: boolean;
  }[] = [];

  for (let gx = -240; gx <= 460; gx += 58) {
    for (let gz = -460; gz <= 340; gz += 58) {
      const idx = (gx + 300) * 13 + (gz + 500);
      const jx = gx + (seededHash(idx * 1.7) - 0.5) * 16;
      const jz = gz + (seededHash(idx * 2.3) - 0.5) * 16;
      const w = 18 + seededHash(idx * 3.1) * 16;
      const d = 18 + seededHash(idx * 4.7) * 16;
      const maxFootprint = Math.max(w, d) * 0.75;

      const clr = sampleTerrainClearance(jx, jz);
      if (clr.distToRoad < blueprint.halfWidth + maxFootprint + 8.5) continue;

      const centerProximity = Math.hypot(jx - 175, jz + 55);
      const baseHeight = centerProximity < 220 ? 52 : 34;
      const h = baseHeight + seededHash(idx * 5.9) * 84;
      buildingPlots.push({
        x: jx,
        z: jz,
        w,
        d,
        h,
        accentCyan: Math.abs(gx + gz) % 116 === 0,
      });
    }
  }

  const dummy = new THREE.Object3D();
  if (buildingPlots.length > 0) {
    const towerGeo = trackGeo(new THREE.BoxGeometry(1, 1, 1));
    const towerInst = new THREE.InstancedMesh(towerGeo, towerMat, buildingPlots.length);
    towerInst.castShadow = false;
    towerInst.receiveShadow = false;

    const cyanPlots = buildingPlots.filter((p) => p.accentCyan);
    const magentaPlots = buildingPlots.filter((p) => !p.accentCyan);

    const crownGeo = trackGeo(new THREE.BoxGeometry(1, 0.9, 1));
    const cyanCrownInst =
      cyanPlots.length > 0
        ? new THREE.InstancedMesh(crownGeo, cyanTrimMat, cyanPlots.length)
        : null;
    const magentaCrownInst =
      magentaPlots.length > 0
        ? new THREE.InstancedMesh(crownGeo, magentaTrimMat, magentaPlots.length)
        : null;

    for (let i = 0; i < buildingPlots.length; i++) {
      const b = buildingPlots[i];
      dummy.position.set(b.x, -1.6 + b.h * 0.5, b.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(b.w, b.h, b.d);
      dummy.updateMatrix();
      towerInst.setMatrixAt(i, dummy.matrix);
    }
    towerInst.instanceMatrix.needsUpdate = true;
    towerInst.computeBoundingSphere();
    detailGroup.add(towerInst);

    if (cyanCrownInst) {
      for (let i = 0; i < cyanPlots.length; i++) {
        const b = cyanPlots[i];
        dummy.position.set(b.x, -1.6 + b.h + 0.45, b.z);
        dummy.scale.set(b.w * 0.94, 1, b.d * 0.94);
        dummy.updateMatrix();
        cyanCrownInst.setMatrixAt(i, dummy.matrix);
      }
      cyanCrownInst.instanceMatrix.needsUpdate = true;
      cyanCrownInst.computeBoundingSphere();
      detailGroup.add(cyanCrownInst);
    }

    if (magentaCrownInst) {
      for (let i = 0; i < magentaPlots.length; i++) {
        const b = magentaPlots[i];
        dummy.position.set(b.x, -1.6 + b.h + 0.45, b.z);
        dummy.scale.set(b.w * 0.94, 1, b.d * 0.94);
        dummy.updateMatrix();
        magentaCrownInst.setMatrixAt(i, dummy.matrix);
      }
      magentaCrownInst.instanceMatrix.needsUpdate = true;
      magentaCrownInst.computeBoundingSphere();
      detailGroup.add(magentaCrownInst);
    }
  }

  // 4. Instanced Holographic Overhead Neon Arches along Non-Tunnel Expressway Sections
  const archFrameMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#141B29', metalness: 0.72, roughness: 0.3 }),
  );
  const archGlowMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#00E5FF',
      emissive: '#00E5FF',
      emissiveIntensity: 2.1,
      roughness: 0.15,
    }),
  );

  const archIndices: number[] = [];
  for (let i = 18; i < centerSamples.length - 12; i += 36) {
    const tNorm = i / centerSamples.length;
    const inTunnel = blueprint.tunnels.some((tn) => tNorm >= tn.tStart && tNorm <= tn.tEnd);
    if (!inTunnel) archIndices.push(i);
  }

  if (archIndices.length > 0) {
    const archPillarGeo = trackGeo(new THREE.BoxGeometry(0.45, 7.6, 0.65));
    const archBeamGeo = trackGeo(new THREE.BoxGeometry(blueprint.halfWidth * 2 + 2.4, 0.55, 0.75));
    const archNeonGeo = trackGeo(new THREE.BoxGeometry(blueprint.halfWidth * 1.9, 0.22, 0.85));
    const sideAccentGeo = trackGeo(new THREE.BoxGeometry(0.18, 0.25, 4.0));

    const pillarInst = new THREE.InstancedMesh(archPillarGeo, archFrameMat, archIndices.length * 2);
    const beamInst = new THREE.InstancedMesh(archBeamGeo, archFrameMat, archIndices.length);
    const neonInst = new THREE.InstancedMesh(archNeonGeo, archGlowMat, archIndices.length);
    const cyanSideCount = Math.ceil(archIndices.length / 2);
    const magentaSideCount = archIndices.length - cyanSideCount;
    const cyanSideInst = new THREE.InstancedMesh(sideAccentGeo, cyanTrimMat, cyanSideCount);
    const magentaSideInst =
      magentaSideCount > 0
        ? new THREE.InstancedMesh(sideAccentGeo, magentaTrimMat, magentaSideCount)
        : null;

    let pIdx = 0;
    let cIdx = 0;
    let mIdx = 0;

    for (let k = 0; k < archIndices.length; k++) {
      const i = archIndices[k];
      const pt = centerSamples[i];
      const tan = tangentSamples[i];
      const right = rightSamples[i];
      const yaw = Math.atan2(tan.x, tan.z);

      for (const side of [-1, 1]) {
        const offset = side * (blueprint.halfWidth + 0.85);
        dummy.position.set(pt.x + right.x * offset, pt.y + 3.8, pt.z + right.z * offset);
        dummy.rotation.set(0, yaw, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        pillarInst.setMatrixAt(pIdx++, dummy.matrix);
      }

      dummy.position.set(pt.x, pt.y + 7.6, pt.z);
      dummy.rotation.set(0, yaw, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      beamInst.setMatrixAt(k, dummy.matrix);

      dummy.position.set(pt.x, pt.y + 7.25, pt.z);
      dummy.updateMatrix();
      neonInst.setMatrixAt(k, dummy.matrix);

      dummy.position.set(
        pt.x + right.x * (blueprint.halfWidth + 0.15),
        pt.y + 1.05,
        pt.z + right.z * (blueprint.halfWidth + 0.15),
      );
      dummy.updateMatrix();
      if (k % 2 === 0) {
        cyanSideInst.setMatrixAt(cIdx++, dummy.matrix);
      } else if (magentaSideInst) {
        magentaSideInst.setMatrixAt(mIdx++, dummy.matrix);
      }

      if (pt.y > 5.0) {
        const pylonH = pt.y + 1.5;
        const pylon = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(1.4, pylonH, 1.4)),
          archFrameMat,
        );
        pylon.position.set(pt.x, pt.y - pylonH * 0.5 - 0.3, pt.z);
        pylon.rotation.y = yaw;
        detailGroup.add(pylon);
      }
    }

    pillarInst.instanceMatrix.needsUpdate = true;
    pillarInst.computeBoundingSphere();
    beamInst.instanceMatrix.needsUpdate = true;
    beamInst.computeBoundingSphere();
    neonInst.instanceMatrix.needsUpdate = true;
    neonInst.computeBoundingSphere();
    cyanSideInst.instanceMatrix.needsUpdate = true;
    cyanSideInst.computeBoundingSphere();
    detailGroup.add(pillarInst, beamInst, neonInst, cyanSideInst);

    if (magentaSideInst) {
      magentaSideInst.instanceMatrix.needsUpdate = true;
      magentaSideInst.computeBoundingSphere();
      detailGroup.add(magentaSideInst);
    }
  }

  core.onUpdate((elapsed, weather) => {
    const isDarkOrRain =
      weather.id === 'night' || weather.id === 'heavy_rain' || weather.id === 'light_rain';
    const glowScale = isDarkOrRain ? 1.45 : 0.85;
    towerMat.emissiveIntensity = (isDarkOrRain ? 1.15 : 0.48) + Math.sin(elapsed * 0.8) * 0.04;
    cyanTrimMat.emissiveIntensity = 1.65 * glowScale;
    magentaTrimMat.emissiveIntensity = 1.5 * glowScale;
    archGlowMat.emissiveIntensity = (1.7 + Math.sin(elapsed * 3.0) * 0.25) * glowScale;
  });

  return core.rig;
}
