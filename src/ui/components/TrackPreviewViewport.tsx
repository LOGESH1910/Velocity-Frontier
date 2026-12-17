import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { WeatherPresetId, WorldId } from '../../game/core/types';
import { getWeatherAtmosphereParams } from '../../game/rendering/GraphicsQualityManager';
import { createCurveForTrack, getCircuitBlueprint } from '../../game/tracks/TrackRegistry';

interface TrackPreviewViewportProps {
  trackId: string;
  worldId: WorldId;
  weatherPreset: WeatherPresetId;
}

const WORLD_GROUND_COLOR: Record<WorldId, string> = {
  azure_coast: '#1A3A47',
  dustline_desert: '#6E4226',
  apex_alpine: '#B8CDE0',
  neon_metropolis: '#0F1522',
  wildshadow_forest: '#163022',
};

const WORLD_ROAD_COLOR: Record<WorldId, string> = {
  azure_coast: '#232933',
  dustline_desert: '#3A322C',
  apex_alpine: '#434E5E',
  neon_metropolis: '#151B26',
  wildshadow_forest: '#292724',
};

export const TrackPreviewViewport: React.FC<TrackPreviewViewportProps> = ({
  trackId,
  worldId,
  weatherPreset,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [webglReady, setWebglReady] = useState(true);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer | null = null;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'low-power', alpha: true });
    } catch {
      setWebglReady(false);
      return;
    }

    const width = Math.max(320, container.clientWidth || 640);
    const height = Math.max(180, container.clientHeight || 360);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setSize(width, height);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';

    const scene = new THREE.Scene();
    const wp = getWeatherAtmosphereParams(weatherPreset, worldId);
    scene.background = new THREE.Color(wp.skyMid);
    scene.fog = new THREE.FogExp2(wp.fogColor, Math.max(0.0012, wp.fogDensityRace * 0.85));

    const camera = new THREE.PerspectiveCamera(58, width / height, 0.5, 1200);
    const hemi = new THREE.HemisphereLight(wp.skyTop, WORLD_GROUND_COLOR[worldId], 1.1);
    scene.add(hemi);

    const sun = new THREE.DirectionalLight(wp.keyColor, wp.keyIntensity * 0.9);
    sun.position.set(wp.sunDirection[0] * 120, Math.max(35, wp.sunDirection[1] * 120), wp.sunDirection[2] * 120);
    scene.add(sun);

    const geometries: THREE.BufferGeometry[] = [];
    const materials: THREE.Material[] = [];

    // Ground plane
    const groundGeo = new THREE.PlaneGeometry(1800, 1800);
    groundGeo.rotateX(-Math.PI / 2);
    const groundMat = new THREE.MeshStandardMaterial({
      color: WORLD_GROUND_COLOR[worldId],
      roughness: 0.92,
      metalness: 0.05,
    });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.position.y = -0.4;
    scene.add(ground);
    geometries.push(groundGeo);
    materials.push(groundMat);

    // Build actual playable spline ribbon
    const curve = createCurveForTrack(trackId);
    const bp = getCircuitBlueprint(trackId);
    const segs = 160;
    const hw = bp.halfWidth;
    const positions: number[] = [];
    const indices: number[] = [];
    const stripePositions: number[] = [];
    const stripeIndices: number[] = [];
    const up = new THREE.Vector3(0, 1, 0);

    for (let i = 0; i <= segs; i++) {
      const t = (i % segs) / segs;
      const p = curve.getPointAt(t);
      const tan = curve.getTangentAt(t).normalize();
      const right = new THREE.Vector3().crossVectors(tan, up).normalize();

      const lx = p.x - right.x * hw;
      const lz = p.z - right.z * hw;
      const rx = p.x + right.x * hw;
      const rz = p.z + right.z * hw;
      positions.push(lx, p.y + 0.04, lz, rx, p.y + 0.04, rz);

      const cxL = p.x - right.x * 0.35;
      const czL = p.z - right.z * 0.35;
      const cxR = p.x + right.x * 0.35;
      const czR = p.z + right.z * 0.35;
      stripePositions.push(cxL, p.y + 0.07, czL, cxR, p.y + 0.07, czR);

      if (i < segs) {
        const b = i * 2;
        indices.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
        stripeIndices.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
      }
    }

    const roadGeo = new THREE.BufferGeometry();
    roadGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    roadGeo.setIndex(indices);
    roadGeo.computeVertexNormals();
    const roadMat = new THREE.MeshStandardMaterial({
      color: WORLD_ROAD_COLOR[worldId],
      roughness: 1 - wp.asphaltWetness * 0.65,
      metalness: wp.asphaltWetness * 0.35,
      side: THREE.DoubleSide,
    });
    scene.add(new THREE.Mesh(roadGeo, roadMat));
    geometries.push(roadGeo);
    materials.push(roadMat);

    const stripeGeo = new THREE.BufferGeometry();
    stripeGeo.setAttribute('position', new THREE.Float32BufferAttribute(stripePositions, 3));
    stripeGeo.setIndex(stripeIndices);
    const stripeMat = new THREE.MeshBasicMaterial({
      color: worldId === 'neon_metropolis' ? '#00E5FF' : '#F5B942',
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
    });
    scene.add(new THREE.Mesh(stripeGeo, stripeMat));
    geometries.push(stripeGeo);
    materials.push(stripeMat);

    // Start/Finish Gantry arch
    const sfPos = curve.getPointAt(0);
    const sfTan = curve.getTangentAt(0).normalize();
    const gantryGeo = new THREE.BoxGeometry(hw * 2.1, 0.55, 0.7);
    const gantryMat = new THREE.MeshBasicMaterial({ color: '#00E5FF' });
    const gantry = new THREE.Mesh(gantryGeo, gantryMat);
    gantry.position.set(sfPos.x, sfPos.y + 4.4, sfPos.z);
    gantry.rotation.y = Math.atan2(-sfTan.x, -sfTan.z);
    scene.add(gantry);
    geometries.push(gantryGeo);
    materials.push(gantryMat);

    const onResize = () => {
      if (!container || !renderer) return;
      const w = Math.max(320, container.clientWidth);
      const h = Math.max(180, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(onResize) : null;
    ro?.observe(container);

    let rafId = 0;
    let tCursor = 0;
    let lastTs = performance.now();

    const animate = (now: number) => {
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;
      tCursor = (tCursor + dt * 0.035) % 1;
      const lookT = (tCursor + 0.045) % 1;

      const camPt = curve.getPointAt(tCursor);
      const lookPt = curve.getPointAt(lookT);
      const tan = curve.getTangentAt(tCursor).normalize();
      const right = new THREE.Vector3().crossVectors(tan, up).normalize();

      camera.position.set(
        camPt.x + right.x * 4.2,
        camPt.y + 8.5,
        camPt.z + right.z * 4.2,
      );
      camera.lookAt(lookPt.x, lookPt.y + 1.5, lookPt.z);
      renderer?.render(scene, camera);
      rafId = window.requestAnimationFrame(animate);
    };

    rafId = window.requestAnimationFrame(animate);

    return () => {
      window.cancelAnimationFrame(rafId);
      ro?.disconnect();
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      renderer?.dispose();
      if (container && renderer?.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [trackId, worldId, weatherPreset]);

  if (!webglReady) return null;

  return (
    <div
      ref={containerRef}
      data-testid="track-preview-3d"
      className="absolute inset-0 w-full h-full pointer-events-none"
    />
  );
};
