import * as THREE from 'three';
import { AssetManager } from '../../systems/assets/AssetManager';
import { buildProceduralTrackCore } from '../tracks/ProceduralTrackBuilder';
import { getCircuitBlueprint } from '../tracks/TrackRegistry';
import { WorldCircuitRig } from './WorldRig';

function seededHash(n: number): number {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

export function buildDesertWorld(assetManager: AssetManager, trackId: string): WorldCircuitRig {
  const blueprint = getCircuitBlueprint(trackId);
  const core = buildProceduralTrackCore(assetManager, {
    blueprint,
    shoulderColor: '#C4955E',
    embankmentColor: '#8B4A2D',
    embankmentBottomY: -12,
    guardrailAccentColor: '#FF6A2B',
    lampColor: '#FFB347',
    signColor: '#FF6A2B',
    skyCenter: new THREE.Vector3(175, 0, -65),
  });

  const { root, detailGroup, trackGeo, trackMat, sampleTerrainClearance } = core;

  // 1. Procedural Wind-Rippled Sand Dune Heightfield (strictly cleared under road)
  const duneTex = assetManager.getOrCreateCanvasTexture(
    'vf_desert_dune_albedo_v1',
    512,
    512,
    (ctx) => {
      ctx.fillStyle = '#C98A54';
      ctx.fillRect(0, 0, 512, 512);
      for (let y = 0; y < 512; y += 6) {
        const wave = Math.sin(y * 0.14) * 14;
        ctx.fillStyle = y % 12 === 0 ? 'rgba(244, 198, 138, 0.16)' : 'rgba(130, 68, 34, 0.14)';
        ctx.fillRect(0, y + wave * 0.2, 512, 3);
      }
      for (let i = 0; i < 6000; i++) {
        const x = Math.floor(seededHash(i * 3.1) * 512);
        const y = Math.floor(seededHash(i * 7.7) * 512);
        ctx.fillStyle = i % 2 === 0 ? 'rgba(255,220,175,0.12)' : 'rgba(92,46,24,0.14)';
        ctx.fillRect(x, y, 2, 2);
      }
    },
    { colorSpace: THREE.SRGBColorSpace, repeatX: 44, repeatY: 44 },
  );

  const terrainGeo = trackGeo(new THREE.PlaneGeometry(1560, 1560, 108, 108));
  terrainGeo.rotateX(-Math.PI / 2);
  const centerOffset = new THREE.Vector3(175, 0, -65);
  const posAttr = terrainGeo.attributes.position as THREE.BufferAttribute;

  for (let i = 0; i < posAttr.count; i++) {
    const lx = posAttr.getX(i);
    const lz = posAttr.getZ(i);
    const wx = lx + centerOffset.x;
    const wz = lz + centerOffset.z;

    const { distToRoad, roadY } = sampleTerrainClearance(wx, wz);

    // Sweeping desert dune ridges + distant canyon plateau rise
    const ridgeA = Math.sin(wx * 0.015 + Math.cos(wz * 0.012) * 1.4) * 5.2;
    const ridgeB = Math.cos(wz * 0.021 - wx * 0.008) * 3.6;
    const radialDist = Math.hypot(lx, lz);
    const outerRise = Math.max(0, (radialDist - 360) * 0.065);
    const rawDuneY = -2.4 + ridgeA + ridgeB + outerRise;

    const safeBelowRoad = roadY - 0.95;
    const innerBound = blueprint.halfWidth + 4.8;
    const blendOuter = innerBound + 26.0;

    let finalY = rawDuneY;
    if (distToRoad <= innerBound) {
      finalY = Math.min(rawDuneY, safeBelowRoad);
    } else if (distToRoad < blendOuter) {
      const alpha = (distToRoad - innerBound) / (blendOuter - innerBound);
      const smooth = alpha * alpha * (3 - 2 * alpha);
      finalY = THREE.MathUtils.lerp(Math.min(rawDuneY, safeBelowRoad), rawDuneY, smooth);
    }
    posAttr.setY(i, finalY);
  }
  terrainGeo.computeVertexNormals();

  const duneMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: duneTex,
      roughness: 0.93,
      metalness: 0.02,
    }),
  );
  const terrainMesh = new THREE.Mesh(terrainGeo, duneMat);
  terrainMesh.position.copy(centerOffset);
  terrainMesh.receiveShadow = true;
  root.add(terrainMesh);

  // 2. Red Sandstone Cliffs, Canyon Mesas & Distant Silhouettes
  const mesaTex = assetManager.getOrCreateCanvasTexture(
    'vf_desert_sandstone_v1',
    256,
    256,
    (ctx) => {
      ctx.fillStyle = '#9D482A';
      ctx.fillRect(0, 0, 256, 256);
      const bands = ['#863A22', '#B55B37', '#6E2E1A', '#C87648'];
      for (let y = 0; y < 256; y += 16) {
        ctx.fillStyle = bands[(y / 16) % bands.length];
        ctx.globalAlpha = 0.38;
        ctx.fillRect(0, y, 256, 12);
      }
      ctx.globalAlpha = 1;
    },
    { colorSpace: THREE.SRGBColorSpace, repeatX: 2, repeatY: 3 },
  );
  const sandstoneMat = trackMat(
    new THREE.MeshStandardMaterial({ map: mesaTex, roughness: 0.9, metalness: 0.04 }),
  );
  const darkRockMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#5A2B1C', roughness: 0.94, metalness: 0.02 }),
  );

  const mesaSites: [number, number, number, number][] = [
    [-135, -180, 42, 34],
    [135, -490, 58, 46],
    [465, -240, 54, 40],
    [455, 85, 48, 36],
    [185, 365, 62, 42],
    [-160, 145, 44, 30],
    [165, -145, 28, 22],
    [225, -215, 24, 18],
  ];
  for (let m = 0; m < mesaSites.length; m++) {
    const [mx, mz, rad, h] = mesaSites[m];
    const clr = sampleTerrainClearance(mx, mz);
    if (clr.distToRoad < blueprint.halfWidth + rad * 0.95) continue;

    const mesa = new THREE.Group();
    mesa.position.set(mx, -3, mz);
    mesa.rotation.y = m * 0.9;

    const lower = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(rad * 0.72, rad, h * 0.55, 7)),
      sandstoneMat,
    );
    lower.position.y = h * 0.27;
    lower.castShadow = true;
    lower.receiveShadow = true;
    mesa.add(lower);

    const upper = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(rad * 0.48, rad * 0.68, h * 0.45, 7)),
      darkRockMat,
    );
    upper.position.set(rad * 0.08, h * 0.72, -rad * 0.05);
    upper.castShadow = true;
    mesa.add(upper);

    const spire = new THREE.Mesh(
      trackGeo(new THREE.DodecahedronGeometry(rad * 0.28, 0)),
      sandstoneMat,
    );
    spire.position.set(-rad * 0.48, h * 0.35, rad * 0.22);
    spire.scale.set(1.1, 1.5, 0.9);
    mesa.add(spire);

    detailGroup.add(mesa);
  }

  // 3. Instanced Boulders, Cacti & Desert Scrub
  const boulderPositions: { pos: THREE.Vector3; scale: number; rotY: number }[] = [];
  const cactusPositions: { pos: THREE.Vector3; scale: number; rotY: number }[] = [];

  for (let i = 0; i < 160; i++) {
    const angle = seededHash(i * 11.3) * Math.PI * 2;
    const dist = 45 + seededHash(i * 17.9) * 430;
    const wx = centerOffset.x + Math.cos(angle) * dist;
    const wz = centerOffset.z + Math.sin(angle) * dist;
    const clr = sampleTerrainClearance(wx, wz);
    if (clr.distToRoad < blueprint.halfWidth + 11.5) continue;

    if (i % 2 === 0) {
      boulderPositions.push({
        pos: new THREE.Vector3(wx, Math.max(-1.8, clr.roadY - 2.2), wz),
        scale: 1.2 + seededHash(i * 5.3) * 3.1,
        rotY: seededHash(i * 9.1) * Math.PI * 2,
      });
    } else {
      cactusPositions.push({
        pos: new THREE.Vector3(wx, Math.max(-1.6, clr.roadY - 2.0), wz),
        scale: 0.85 + seededHash(i * 3.7) * 0.7,
        rotY: seededHash(i * 13.7) * Math.PI * 2,
      });
    }
  }

  const dummy = new THREE.Object3D();
  if (boulderPositions.length > 0) {
    const boulderGeo = trackGeo(new THREE.DodecahedronGeometry(1.0, 0));
    const boulderInst = new THREE.InstancedMesh(boulderGeo, sandstoneMat, boulderPositions.length);
    boulderInst.castShadow = true;
    boulderInst.receiveShadow = true;
    for (let i = 0; i < boulderPositions.length; i++) {
      const b = boulderPositions[i];
      dummy.position.copy(b.pos);
      dummy.rotation.set(0.15, b.rotY, 0.1);
      dummy.scale.set(b.scale * 1.2, b.scale * 0.72, b.scale);
      dummy.updateMatrix();
      boulderInst.setMatrixAt(i, dummy.matrix);
    }
    boulderInst.instanceMatrix.needsUpdate = true;
    boulderInst.computeBoundingSphere();
    detailGroup.add(boulderInst);
  }

  const cactusMat = trackMat(new THREE.MeshStandardMaterial({ color: '#395C3A', roughness: 0.86 }));
  if (cactusPositions.length > 0) {
    const trunkGeo = trackGeo(new THREE.CylinderGeometry(0.28, 0.34, 4.4, 7));
    const armGeo = trackGeo(new THREE.CylinderGeometry(0.18, 0.22, 1.5, 6));
    const trunkInst = new THREE.InstancedMesh(trunkGeo, cactusMat, cactusPositions.length);
    const armInst = new THREE.InstancedMesh(armGeo, cactusMat, cactusPositions.length);
    trunkInst.castShadow = true;

    for (let i = 0; i < cactusPositions.length; i++) {
      const c = cactusPositions[i];
      dummy.position.set(c.pos.x, c.pos.y + 2.1 * c.scale, c.pos.z);
      dummy.rotation.set(0, c.rotY, 0);
      dummy.scale.setScalar(c.scale);
      dummy.updateMatrix();
      trunkInst.setMatrixAt(i, dummy.matrix);

      dummy.position.set(
        c.pos.x + Math.cos(c.rotY) * 0.55 * c.scale,
        c.pos.y + 2.6 * c.scale,
        c.pos.z + Math.sin(c.rotY) * 0.55 * c.scale,
      );
      dummy.rotation.set(0, c.rotY, -0.55);
      dummy.updateMatrix();
      armInst.setMatrixAt(i, dummy.matrix);
    }
    trunkInst.instanceMatrix.needsUpdate = true;
    armInst.instanceMatrix.needsUpdate = true;
    trunkInst.computeBoundingSphere();
    armInst.computeBoundingSphere();
    detailGroup.add(trunkInst);
    detailGroup.add(armInst);
  }

  // 4. Abandoned Industrial Wind Turbines & Desert Derrick Silos (animated rotors!)
  const steelMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#584E49', roughness: 0.65, metalness: 0.45 }),
  );
  const turbineRotors: THREE.Group[] = [];
  const turbineCoords: [number, number][] = [
    [-70, -250],
    [290, -340],
    [340, 185],
    [-85, 85],
  ];
  const towerGeo = trackGeo(new THREE.CylinderGeometry(0.42, 0.85, 22, 8));
  const bladeGeo = trackGeo(new THREE.BoxGeometry(0.45, 7.5, 0.14));

  for (const [tx, tz] of turbineCoords) {
    const clr = sampleTerrainClearance(tx, tz);
    if (clr.distToRoad < blueprint.halfWidth + 16) continue;
    const baseY = Math.max(-1.0, clr.roadY - 1.5);
    const turbine = new THREE.Group();
    turbine.position.set(tx, baseY, tz);

    const tower = new THREE.Mesh(towerGeo, steelMat);
    tower.position.y = 11;
    tower.castShadow = true;
    turbine.add(tower);

    const rotor = new THREE.Group();
    rotor.position.set(0, 22, 0.75);
    for (let b = 0; b < 3; b++) {
      const arm = new THREE.Group();
      arm.rotation.z = (b / 3) * Math.PI * 2;
      const blade = new THREE.Mesh(bladeGeo, steelMat);
      blade.position.y = 3.8;
      arm.add(blade);
      rotor.add(arm);
    }
    turbineRotors.push(rotor);
    turbine.add(rotor);
    detailGroup.add(turbine);
  }

  // 5. Wind-Driven Silt / Heat Shimmer Ribbons
  const hazeMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: '#E8B781',
      transparent: true,
      opacity: 0.08,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  const hazePlane = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(760, 760)), hazeMat);
  hazePlane.rotation.x = -Math.PI / 2;
  hazePlane.position.set(centerOffset.x, 0.35, centerOffset.z);
  root.add(hazePlane);

  core.onUpdate((elapsed, weather) => {
    const rotSpeed = 0.65 + weather.windStrength * 1.9;
    for (let i = 0; i < turbineRotors.length; i++) {
      turbineRotors[i].rotation.z = elapsed * rotSpeed + i * 1.1;
    }
    hazeMat.opacity =
      weather.id === 'heavy_rain' ? 0.24 : weather.id === 'light_rain' ? 0.14 : 0.055;
    hazePlane.position.y = 0.35 + Math.sin(elapsed * 0.7) * 0.18;
  });

  return core.rig;
}
