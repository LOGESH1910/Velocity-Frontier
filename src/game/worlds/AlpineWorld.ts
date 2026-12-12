import * as THREE from 'three';
import { AssetManager } from '../../systems/assets/AssetManager';
import { buildProceduralTrackCore } from '../tracks/ProceduralTrackBuilder';
import { getCircuitBlueprint } from '../tracks/TrackRegistry';
import { WorldCircuitRig } from './WorldRig';

function seededHash(n: number): number {
  const x = Math.sin(n * 191.3 + 47.9) * 43758.5453123;
  return x - Math.floor(x);
}

export function buildAlpineWorld(assetManager: AssetManager, trackId: string): WorldCircuitRig {
  const blueprint = getCircuitBlueprint(trackId);
  const core = buildProceduralTrackCore(assetManager, {
    blueprint,
    shoulderColor: '#DCE9F6',
    embankmentColor: '#48566B',
    embankmentBottomY: -10,
    guardrailAccentColor: '#00E5FF',
    lampColor: '#7EE8FF',
    signColor: '#F5B942',
    skyCenter: new THREE.Vector3(165, 0, -55),
  });

  const { root, detailGroup, trackGeo, trackMat, sampleTerrainClearance } = core;

  // 1. Snow-Dusted Alpine Valley Heightfield (strictly cleared below road & viaducts)
  const snowTerrainTex = assetManager.getOrCreateCanvasTexture(
    'vf_alpine_snow_terrain_v1',
    512,
    512,
    (ctx) => {
      ctx.fillStyle = '#D7E5F2';
      ctx.fillRect(0, 0, 512, 512);
      for (let i = 0; i < 4800; i++) {
        const x = Math.floor(seededHash(i * 4.3) * 512);
        const y = Math.floor(seededHash(i * 9.7) * 512);
        ctx.fillStyle =
          i % 4 === 0
            ? 'rgba(72, 92, 118, 0.22)'
            : i % 2 === 0
              ? 'rgba(255, 255, 255, 0.34)'
              : 'rgba(160, 192, 224, 0.24)';
        ctx.fillRect(x, y, 4, 3);
      }
    },
    { colorSpace: THREE.SRGBColorSpace, repeatX: 40, repeatY: 40 },
  );

  const centerOffset = new THREE.Vector3(165, 0, -55);
  const terrainGeo = trackGeo(new THREE.PlaneGeometry(1600, 1600, 110, 110));
  terrainGeo.rotateX(-Math.PI / 2);
  const posAttr = terrainGeo.attributes.position as THREE.BufferAttribute;

  for (let i = 0; i < posAttr.count; i++) {
    const lx = posAttr.getX(i);
    const lz = posAttr.getZ(i);
    const wx = lx + centerOffset.x;
    const wz = lz + centerOffset.z;

    const { distToRoad, roadY } = sampleTerrainClearance(wx, wz);

    // Central glacial basin depression + undulating alpine ridges
    const basinDist = Math.hypot(wx - 135, wz + 90);
    const basinDip = basinDist < 120 ? -5.5 * (1 - basinDist / 120) : 0;
    const ridgeA = Math.sin(wx * 0.017) * Math.cos(wz * 0.015) * 9.5;
    const radialDist = Math.hypot(lx, lz);
    const outerPeakLift = Math.max(0, (radialDist - 320) * 0.14);
    const rawY = 2.8 + basinDip + ridgeA + outerPeakLift;

    const safeBelowRoad = roadY - 1.05;
    const innerBound = blueprint.halfWidth + 5.2;
    const blendOuter = innerBound + 28.0;

    let finalY = rawY;
    if (distToRoad <= innerBound) {
      finalY = Math.min(rawY, safeBelowRoad);
    } else if (distToRoad < blendOuter) {
      const alpha = (distToRoad - innerBound) / (blendOuter - innerBound);
      const smooth = alpha * alpha * (3 - 2 * alpha);
      finalY = THREE.MathUtils.lerp(Math.min(rawY, safeBelowRoad), rawY, smooth);
    }
    posAttr.setY(i, finalY);
  }
  terrainGeo.computeVertexNormals();

  const snowGroundMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: snowTerrainTex,
      roughness: 0.78,
      metalness: 0.04,
      envMapIntensity: 0.9,
    }),
  );
  const terrainMesh = new THREE.Mesh(terrainGeo, snowGroundMat);
  terrainMesh.position.copy(centerOffset);
  terrainMesh.receiveShadow = true;
  root.add(terrainMesh);

  // 2. Reflective Glacial Valley Lake in Sunken Central Basin
  const lakeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#4DA6C8',
      roughness: 0.12,
      metalness: 0.35,
      envMapIntensity: 1.65,
    }),
  );
  const lakeMesh = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(105, 42)), lakeMat);
  lakeMesh.rotation.x = -Math.PI / 2;
  lakeMesh.position.set(135, -0.45, -90);
  lakeMesh.receiveShadow = true;
  root.add(lakeMesh);

  // 3. Towering Jagged Snow-Capped Mountain Peaks
  const rockMat = trackMat(new THREE.MeshStandardMaterial({ color: '#394659', roughness: 0.92 }));
  const snowCapMat = trackMat(new THREE.MeshStandardMaterial({ color: '#EEF6FF', roughness: 0.65 }));

  const peakCoords: [number, number, number, number][] = [
    [-195, -240, 88, 125],
    [135, -540, 110, 155],
    [480, -320, 98, 140],
    [520, 50, 96, 132],
    [290, 420, 102, 138],
    [-140, 340, 86, 118],
    [-250, 45, 82, 110],
    [440, -140, 74, 105],
  ];

  for (let i = 0; i < peakCoords.length; i++) {
    const [px, pz, rad, h] = peakCoords[i];
    const peak = new THREE.Group();
    peak.position.set(px, -4, pz);
    peak.rotation.y = i * 0.72;

    const baseCone = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(rad, h, 7)), rockMat);
    baseCone.position.y = h * 0.5;
    baseCone.castShadow = true;
    baseCone.receiveShadow = true;
    peak.add(baseCone);

    const capCone = new THREE.Mesh(
      trackGeo(new THREE.ConeGeometry(rad * 0.52, h * 0.52, 7)),
      snowCapMat,
    );
    capCone.position.y = h * 0.75;
    peak.add(capCone);

    detailGroup.add(peak);
  }

  // 4. Instanced Snow-Dusted Alpine Pine Forests + Snowbank Berms
  const pineSites: { pos: THREE.Vector3; scale: number; rotY: number }[] = [];
  const bermSites: { pos: THREE.Vector3; scale: number; rotY: number }[] = [];

  for (let i = 0; i < 240; i++) {
    const angle = seededHash(i * 13.1) * Math.PI * 2;
    const dist = 35 + seededHash(i * 19.7) * 410;
    const wx = centerOffset.x + Math.cos(angle) * dist;
    const wz = centerOffset.z + Math.sin(angle) * dist;
    // Skip central glacial lake
    if (Math.hypot(wx - 135, wz + 90) < 110) continue;

    const clr = sampleTerrainClearance(wx, wz);
    if (clr.distToRoad < blueprint.halfWidth + 9.5) continue;

    if (i % 5 === 0) {
      bermSites.push({
        pos: new THREE.Vector3(wx, Math.max(0.2, clr.roadY - 0.8), wz),
        scale: 1.4 + seededHash(i * 7.1) * 1.8,
        rotY: seededHash(i * 2.9) * Math.PI * 2,
      });
    } else {
      pineSites.push({
        pos: new THREE.Vector3(wx, Math.max(0.4, clr.roadY - 1.2), wz),
        scale: 0.85 + seededHash(i * 5.3) * 0.85,
        rotY: seededHash(i * 3.9) * Math.PI * 2,
      });
    }
  }

  const dummy = new THREE.Object3D();
  if (pineSites.length > 0) {
    const trunkMat = trackMat(new THREE.MeshStandardMaterial({ color: '#3B2A1E', roughness: 0.92 }));
    const foliageMat = trackMat(
      new THREE.MeshStandardMaterial({ color: '#1B4236', roughness: 0.82 }),
    );
    const pineSnowMat = trackMat(
      new THREE.MeshStandardMaterial({ color: '#E2EFFC', roughness: 0.7 }),
    );

    const trunkGeo = trackGeo(new THREE.CylinderGeometry(0.22, 0.36, 3.2, 6));
    const lowerFoliageGeo = trackGeo(new THREE.ConeGeometry(2.1, 5.4, 7));
    const upperSnowGeo = trackGeo(new THREE.ConeGeometry(1.35, 3.4, 7));

    const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, pineSites.length);
    const folInst = new THREE.InstancedMesh(lowerFoliageGeo, foliageMat, pineSites.length);
    const snowInst = new THREE.InstancedMesh(upperSnowGeo, pineSnowMat, pineSites.length);
    folInst.castShadow = true;

    for (let i = 0; i < pineSites.length; i++) {
      const p = pineSites[i];
      dummy.position.set(p.pos.x, p.pos.y + 1.5 * p.scale, p.pos.z);
      dummy.rotation.set(0, p.rotY, 0);
      dummy.scale.setScalar(p.scale);
      dummy.updateMatrix();
      trunkInst.setMatrixAt(i, dummy.matrix);

      dummy.position.set(p.pos.x, p.pos.y + 4.4 * p.scale, p.pos.z);
      dummy.updateMatrix();
      folInst.setMatrixAt(i, dummy.matrix);

      dummy.position.set(p.pos.x, p.pos.y + 6.9 * p.scale, p.pos.z);
      dummy.updateMatrix();
      snowInst.setMatrixAt(i, dummy.matrix);
    }
    trunkInst.instanceMatrix.needsUpdate = true;
    folInst.instanceMatrix.needsUpdate = true;
    snowInst.instanceMatrix.needsUpdate = true;
    trunkInst.computeBoundingSphere();
    folInst.computeBoundingSphere();
    snowInst.computeBoundingSphere();
    detailGroup.add(trunkInst, folInst, snowInst);
  }

  if (bermSites.length > 0) {
    const bermGeo = trackGeo(new THREE.DodecahedronGeometry(1.2, 1));
    const bermInst = new THREE.InstancedMesh(bermGeo, snowCapMat, bermSites.length);
    for (let i = 0; i < bermSites.length; i++) {
      const b = bermSites[i];
      dummy.position.copy(b.pos);
      dummy.rotation.set(0, b.rotY, 0);
      dummy.scale.set(b.scale * 1.9, b.scale * 0.45, b.scale * 1.1);
      dummy.updateMatrix();
      bermInst.setMatrixAt(i, dummy.matrix);
    }
    bermInst.instanceMatrix.needsUpdate = true;
    bermInst.computeBoundingSphere();
    detailGroup.add(bermInst);
  }

  // 5. Scenic Alpine Village Timber Chalets with Warm Lit Windows
  const chaletWoodMat = trackMat(new THREE.MeshStandardMaterial({ color: '#4E3626', roughness: 0.86 }));
  const chaletWindowMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#FFD786',
      emissive: '#FFB347',
      emissiveIntensity: 1.5,
      roughness: 0.25,
    }),
  );
  const chaletCoords: [number, number][] = [
    [-38, -95],
    [108, 178],
    [225, 110],
    [35, -185],
  ];
  const bodyGeo = trackGeo(new THREE.BoxGeometry(7.2, 4.4, 5.4));
  const roofGeo = trackGeo(new THREE.ConeGeometry(5.6, 3.2, 4));
  const winGeo = trackGeo(new THREE.BoxGeometry(5.8, 1.1, 5.55));

  for (let i = 0; i < chaletCoords.length; i++) {
    const [cx, cz] = chaletCoords[i];
    const clr = sampleTerrainClearance(cx, cz);
    if (clr.distToRoad < blueprint.halfWidth + 14) continue;

    const chalet = new THREE.Group();
    chalet.position.set(cx, Math.max(1.2, clr.roadY - 1.2), cz);
    chalet.rotation.y = i * 0.85;

    const body = new THREE.Mesh(bodyGeo, chaletWoodMat);
    body.position.y = 2.2;
    body.castShadow = true;
    chalet.add(body);

    const roof = new THREE.Mesh(roofGeo, snowCapMat);
    roof.position.y = 5.8;
    roof.rotation.y = Math.PI / 4;
    chalet.add(roof);

    const win = new THREE.Mesh(winGeo, chaletWindowMat);
    win.position.y = 2.4;
    chalet.add(win);

    detailGroup.add(chalet);
  }

  core.onUpdate((_elapsed, weather) => {
    const nightBoost = weather.id === 'night' || weather.id === 'heavy_rain' ? 2.4 : 1.1;
    chaletWindowMat.emissiveIntensity = nightBoost;
    lakeMat.envMapIntensity = weather.id === 'night' ? 1.1 : 1.75;
  });

  return core.rig;
}
