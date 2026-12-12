import * as THREE from 'three';
import { AssetManager } from '../../systems/assets/AssetManager';
import { buildProceduralTrackCore } from '../tracks/ProceduralTrackBuilder';
import { getCircuitBlueprint } from '../tracks/TrackRegistry';
import { WorldCircuitRig } from './WorldRig';

function seededHash(n: number): number {
  const x = Math.sin(n * 173.3 + 61.7) * 43758.5453123;
  return x - Math.floor(x);
}

export function buildForestWorld(assetManager: AssetManager, trackId: string): WorldCircuitRig {
  const blueprint = getCircuitBlueprint(trackId);
  const core = buildProceduralTrackCore(assetManager, {
    blueprint,
    shoulderColor: '#4E5D46',
    embankmentColor: '#3D3025',
    embankmentBottomY: -10,
    guardrailAccentColor: '#10B981',
    lampColor: '#34D399',
    signColor: '#F5B942',
    skyCenter: new THREE.Vector3(165, 0, -55),
  });

  const { root, detailGroup, trackGeo, trackMat, sampleTerrainClearance } = core;

  // 1. Mossy Woodland Valley Heightfield (strictly cleared below road & river bridges)
  const mossTex = assetManager.getOrCreateCanvasTexture(
    'vf_forest_moss_terrain_v1',
    512,
    512,
    (ctx) => {
      ctx.fillStyle = '#1E3524';
      ctx.fillRect(0, 0, 512, 512);
      for (let i = 0; i < 6200; i++) {
        const x = Math.floor(seededHash(i * 4.7) * 512);
        const y = Math.floor(seededHash(i * 8.3) * 512);
        ctx.fillStyle =
          i % 4 === 0
            ? 'rgba(54, 96, 52, 0.28)'
            : i % 3 === 0
              ? 'rgba(20, 36, 22, 0.32)'
              : 'rgba(72, 56, 38, 0.20)';
        ctx.fillRect(x, y, 3, 3);
      }
    },
    { colorSpace: THREE.SRGBColorSpace, repeatX: 44, repeatY: 44 },
  );

  const centerOffset = new THREE.Vector3(165, 0, -55);
  const terrainGeo = trackGeo(new THREE.PlaneGeometry(1560, 1560, 108, 108));
  terrainGeo.rotateX(-Math.PI / 2);
  const posAttr = terrainGeo.attributes.position as THREE.BufferAttribute;

  for (let i = 0; i < posAttr.count; i++) {
    const lx = posAttr.getX(i);
    const lz = posAttr.getZ(i);
    const wx = lx + centerOffset.x;
    const wz = lz + centerOffset.z;

    const { distToRoad, roadY } = sampleTerrainClearance(wx, wz);

    // River channel cut across x ~ 145..195 so timber bridges span cleanly above water
    const riverDist = Math.abs(wx - (165 + Math.sin(wz * 0.014) * 32));
    const riverDip = riverDist < 34 ? -5.8 * (1 - riverDist / 34) : 0;

    const hillA = Math.sin(wx * 0.016) * Math.cos(wz * 0.015) * 6.5;
    const radialDist = Math.hypot(lx, lz);
    const valleyWall = Math.max(0, (radialDist - 310) * 0.11);
    const rawY = 1.2 + riverDip + hillA + valleyWall;

    const safeBelowRoad = roadY - 1.0;
    const innerBound = blueprint.halfWidth + 5.0;
    const blendOuter = innerBound + 26.0;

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

  const mossMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: mossTex,
      roughness: 0.9,
      metalness: 0.03,
    }),
  );
  const terrainMesh = new THREE.Mesh(terrainGeo, mossMat);
  terrainMesh.position.copy(centerOffset);
  terrainMesh.receiveShadow = true;
  root.add(terrainMesh);

  // 2. Winding Forest River & Cascading Animated Waterfall + Mist
  const riverTex = assetManager.getOrCreateCanvasTexture(
    'vf_forest_river_flow_v1',
    256,
    256,
    (ctx) => {
      ctx.fillStyle = '#13575A';
      ctx.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 420; i++) {
        const x = seededHash(i * 3.9) * 256;
        const y = seededHash(i * 7.1) * 256;
        ctx.fillStyle = i % 3 === 0 ? 'rgba(180, 245, 235, 0.22)' : 'rgba(10, 44, 48, 0.25)';
        ctx.fillRect(x, y, 4, 24);
      }
    },
    { colorSpace: THREE.SRGBColorSpace, repeatX: 2, repeatY: 22 },
  );

  const riverMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: riverTex,
      color: '#1D7475',
      roughness: 0.14,
      metalness: 0.25,
      envMapIntensity: 1.5,
    }),
  );
  const riverPlane = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(76, 980)), riverMat);
  riverPlane.rotation.x = -Math.PI / 2;
  riverPlane.position.set(165, -2.15, -40);
  root.add(riverPlane);

  // Waterfall Granite Cliff + Cascading Water Sheet + Mist Pool
  const cliffSite = new THREE.Vector3(165, -2, -135);
  const cliffClr = sampleTerrainClearance(cliffSite.x, cliffSite.z);
  const wfPos =
    cliffClr.distToRoad > blueprint.halfWidth + 24 ? cliffSite : new THREE.Vector3(150, -2, -65);

  const graniteMat = trackMat(new THREE.MeshStandardMaterial({ color: '#3B4248', roughness: 0.92 }));
  const waterfallGroup = new THREE.Group();
  waterfallGroup.position.copy(wfPos);

  const wfRock = new THREE.Mesh(trackGeo(new THREE.DodecahedronGeometry(20, 1)), graniteMat);
  wfRock.position.set(0, 14, -8);
  wfRock.scale.set(1.3, 1.45, 0.9);
  wfRock.castShadow = true;
  waterfallGroup.add(wfRock);

  const cascadeTex = assetManager.getOrCreateCanvasTexture(
    'vf_forest_waterfall_sheet_v1',
    256,
    256,
    (ctx) => {
      const grad = ctx.createLinearGradient(0, 0, 256, 0);
      grad.addColorStop(0, 'rgba(180,242,255,0.1)');
      grad.addColorStop(0.25, 'rgba(215,248,255,0.85)');
      grad.addColorStop(0.5, 'rgba(255,255,255,0.95)');
      grad.addColorStop(0.75, 'rgba(215,248,255,0.85)');
      grad.addColorStop(1, 'rgba(180,242,255,0.1)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 320; i++) {
        const x = seededHash(i * 2.1) * 256;
        const y = seededHash(i * 6.3) * 256;
        ctx.fillStyle = 'rgba(255,255,255,0.35)';
        ctx.fillRect(x, y, 5, 28);
      }
    },
    { colorSpace: THREE.SRGBColorSpace, repeatX: 1, repeatY: 2 },
  );

  const cascadeMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: cascadeTex,
      emissive: '#9BE9F0',
      emissiveIntensity: 0.45,
      transparent: true,
      opacity: 0.88,
      roughness: 0.2,
      side: THREE.DoubleSide,
    }),
  );
  const cascadeSheet = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(14, 29)), cascadeMat);
  cascadeSheet.position.set(0, 14.5, 4.5);
  waterfallGroup.add(cascadeSheet);

  const mistMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: '#DDF6FA',
      transparent: true,
      opacity: 0.26,
      depthWrite: false,
    }),
  );
  const mistRing = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(16, 24)), mistMat);
  mistRing.rotation.x = -Math.PI / 2;
  mistRing.position.set(0, 0.4, 7.5);
  waterfallGroup.add(mistRing);
  root.add(waterfallGroup);

  // 3. Instanced Old-Growth Conifer & Broadleaf Canopy Forest + Mossy Boulders
  const coniferSites: { pos: THREE.Vector3; scale: number; rotY: number; shade: THREE.Color }[] = [];
  const broadleafSites: { pos: THREE.Vector3; scale: number; shade: THREE.Color }[] = [];
  const rockSites: { pos: THREE.Vector3; scale: number; rotY: number }[] = [];

  for (let i = 0; i < 290; i++) {
    const angle = seededHash(i * 11.7) * Math.PI * 2;
    const dist = 32 + seededHash(i * 19.3) * 430;
    const wx = centerOffset.x + Math.cos(angle) * dist;
    const wz = centerOffset.z + Math.sin(angle) * dist;
    if (Math.abs(wx - 165) < 34) continue; // Keep river bed clear

    const clr = sampleTerrainClearance(wx, wz);
    if (clr.distToRoad < blueprint.halfWidth + 8.8) continue;

    const baseY = Math.max(-0.5, clr.roadY - 1.1);
    if (i % 6 === 0) {
      rockSites.push({
        pos: new THREE.Vector3(wx, baseY, wz),
        scale: 1.2 + seededHash(i * 5.9) * 2.4,
        rotY: seededHash(i * 3.1) * Math.PI * 2,
      });
    } else if (i % 3 === 0) {
      const greenTone = new THREE.Color().setHSL(0.32 + seededHash(i * 2.3) * 0.06, 0.55, 0.24 + seededHash(i * 4.1) * 0.1);
      broadleafSites.push({
        pos: new THREE.Vector3(wx, baseY, wz),
        scale: 0.9 + seededHash(i * 6.7) * 0.9,
        shade: greenTone,
      });
    } else {
      const pineTone = new THREE.Color().setHSL(0.37 + seededHash(i * 1.9) * 0.05, 0.48, 0.18 + seededHash(i * 3.7) * 0.08);
      coniferSites.push({
        pos: new THREE.Vector3(wx, baseY, wz),
        scale: 0.95 + seededHash(i * 7.3) * 1.05,
        rotY: seededHash(i * 8.1) * Math.PI * 2,
        shade: pineTone,
      });
    }
  }

  const dummy = new THREE.Object3D();
  const trunkMat = trackMat(new THREE.MeshStandardMaterial({ color: '#38291E', roughness: 0.94 }));
  const canopyMat = trackMat(new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.84 }));

  if (coniferSites.length > 0) {
    const trunkGeo = trackGeo(new THREE.CylinderGeometry(0.24, 0.42, 5.4, 6));
    const lowerConeGeo = trackGeo(new THREE.ConeGeometry(2.6, 6.8, 7));
    const upperConeGeo = trackGeo(new THREE.ConeGeometry(1.75, 5.2, 7));

    const tInst = new THREE.InstancedMesh(trunkGeo, trunkMat, coniferSites.length);
    const c1Inst = new THREE.InstancedMesh(lowerConeGeo, canopyMat, coniferSites.length);
    const c2Inst = new THREE.InstancedMesh(upperConeGeo, canopyMat, coniferSites.length);
    c1Inst.castShadow = true;

    for (let i = 0; i < coniferSites.length; i++) {
      const t = coniferSites[i];
      dummy.position.set(t.pos.x, t.pos.y + 2.6 * t.scale, t.pos.z);
      dummy.rotation.set(0, t.rotY, 0);
      dummy.scale.setScalar(t.scale);
      dummy.updateMatrix();
      tInst.setMatrixAt(i, dummy.matrix);

      dummy.position.set(t.pos.x, t.pos.y + 6.4 * t.scale, t.pos.z);
      dummy.updateMatrix();
      c1Inst.setMatrixAt(i, dummy.matrix);
      c1Inst.setColorAt(i, t.shade);

      dummy.position.set(t.pos.x, t.pos.y + 9.8 * t.scale, t.pos.z);
      dummy.updateMatrix();
      c2Inst.setMatrixAt(i, dummy.matrix);
      c2Inst.setColorAt(i, t.shade);
    }
    tInst.instanceMatrix.needsUpdate = true;
    c1Inst.instanceMatrix.needsUpdate = true;
    c2Inst.instanceMatrix.needsUpdate = true;
    if (c1Inst.instanceColor) c1Inst.instanceColor.needsUpdate = true;
    if (c2Inst.instanceColor) c2Inst.instanceColor.needsUpdate = true;
    tInst.computeBoundingSphere();
    c1Inst.computeBoundingSphere();
    c2Inst.computeBoundingSphere();
    detailGroup.add(tInst, c1Inst, c2Inst);
  }

  if (broadleafSites.length > 0) {
    const trunkGeo = trackGeo(new THREE.CylinderGeometry(0.26, 0.44, 4.2, 6));
    const crownGeo = trackGeo(new THREE.DodecahedronGeometry(2.7, 1));
    const bTrunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, broadleafSites.length);
    const bCrownInst = new THREE.InstancedMesh(crownGeo, canopyMat, broadleafSites.length);
    bCrownInst.castShadow = true;

    for (let i = 0; i < broadleafSites.length; i++) {
      const b = broadleafSites[i];
      dummy.position.set(b.pos.x, b.pos.y + 2.1 * b.scale, b.pos.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.setScalar(b.scale);
      dummy.updateMatrix();
      bTrunkInst.setMatrixAt(i, dummy.matrix);

      dummy.position.set(b.pos.x, b.pos.y + 5.6 * b.scale, b.pos.z);
      dummy.scale.set(b.scale * 1.15, b.scale * 0.9, b.scale * 1.15);
      dummy.updateMatrix();
      bCrownInst.setMatrixAt(i, dummy.matrix);
      bCrownInst.setColorAt(i, b.shade);
    }
    bTrunkInst.instanceMatrix.needsUpdate = true;
    bCrownInst.instanceMatrix.needsUpdate = true;
    if (bCrownInst.instanceColor) bCrownInst.instanceColor.needsUpdate = true;
    bTrunkInst.computeBoundingSphere();
    bCrownInst.computeBoundingSphere();
    detailGroup.add(bTrunkInst, bCrownInst);
  }

  if (rockSites.length > 0) {
    const mossyRockMat = trackMat(
      new THREE.MeshStandardMaterial({ color: '#455447', roughness: 0.9 }),
    );
    const rockGeo = trackGeo(new THREE.DodecahedronGeometry(1.0, 0));
    const rockInst = new THREE.InstancedMesh(rockGeo, mossyRockMat, rockSites.length);
    for (let i = 0; i < rockSites.length; i++) {
      const r = rockSites[i];
      dummy.position.copy(r.pos);
      dummy.rotation.set(0.2, r.rotY, 0.1);
      dummy.scale.set(r.scale * 1.3, r.scale * 0.78, r.scale);
      dummy.updateMatrix();
      rockInst.setMatrixAt(i, dummy.matrix);
    }
    rockInst.instanceMatrix.needsUpdate = true;
    rockInst.computeBoundingSphere();
    detailGroup.add(rockInst);
  }

  core.onUpdate((elapsed) => {
    cascadeTex.offset.y = -(elapsed * 0.95) % 1;
    riverTex.offset.y = -(elapsed * 0.16) % 1;
    mistMat.opacity = 0.2 + Math.sin(elapsed * 2.1) * 0.06;
  });

  return core.rig;
}
