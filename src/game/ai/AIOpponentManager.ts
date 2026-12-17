import * as THREE from 'three';
import { AssetManager } from '../../systems/assets/AssetManager';
import { AIDifficulty, GameModeId, OpponentRosterEntry, RacerStanding, VehicleRuntimeState, VehicleSpec } from '../core/types';
import { RacePhysicsWorld } from '../physics/RacePhysicsWorld';
import { EffectiveSurfaceBehavior } from '../physics/SurfacePhysicsManager';
import { GridSlotPose } from '../racing/RaceGrid';
import { RacerProgressInput } from '../racing/RacePositionManager';
import { AIDriver } from './AIDriver';
import { NearbyRacerObservation } from './AIDecisionSystem';
import { COMPETITIVE_OPPONENT_ROSTER } from './AIManager';
import { AIRacingLine } from './AIRacingLine';

export class AIOpponentManager {
  public readonly drivers: AIDriver[] = [];
  private nearbyPool: NearbyRacerObservation[] = [];
  private lightbarMaterials: { red: THREE.MeshBasicMaterial; blue: THREE.MeshBasicMaterial }[] = [];
  private lightbarGeometries: THREE.BufferGeometry[] = [];

  constructor(
    scene: THREE.Scene,
    slots: GridSlotPose[],
    racingLine: AIRacingLine,
    sharedWorld: RacePhysicsWorld,
    carbonTex: THREE.Texture,
    treadTex: THREE.Texture,
    assetManager: AssetManager,
    options?: {
      rosterOverride?: OpponentRosterEntry[];
      gameMode?: GameModeId;
    },
  ) {
    const isPursuit = options?.gameMode === 'pursuit';
    const baseRoster = options?.rosterOverride ?? COMPETITIVE_OPPONENT_ROSTER;
    const roster = isPursuit
      ? baseRoster.slice(0, 4).map((entry, idx) => ({
          ...entry,
          name: `Interceptor 0${idx + 1}`,
          paintColor: '#0E131D',
          accentColor: '#FF4B2B',
          caliperColor: '#00E5FF',
          aggression: 0.92,
        }))
      : baseRoster;

    for (let i = 0; i < roster.length && i < slots.length - 1; i++) {
      const driver = new AIDriver(
        roster[i],
        slots[i],
        racingLine,
        sharedWorld,
        carbonTex,
        treadTex,
        assetManager,
        i + 1,
      );
      if (isPursuit) {
        const barGeo = new THREE.BoxGeometry(0.42, 0.10, 0.18);
        const redMat = new THREE.MeshBasicMaterial({ color: '#FF2A3B' });
        const blueMat = new THREE.MeshBasicMaterial({ color: '#00E5FF' });
        const leftBeacon = new THREE.Mesh(barGeo, redMat);
        leftBeacon.position.set(-0.22, 1.16, 0.15);
        const rightBeacon = new THREE.Mesh(barGeo, blueMat);
        rightBeacon.position.set(0.22, 1.16, 0.15);
        driver.rig.root.add(leftBeacon, rightBeacon);
        this.lightbarGeometries.push(barGeo);
        this.lightbarMaterials.push({ red: redMat, blue: blueMat });
      }
      scene.add(driver.rig.root);
      this.drivers.push(driver);
    }

    // Pre-allocate spatial observation slots (7 AI + 1 Player) to eliminate GC churn
    for (let i = 0; i < this.drivers.length + 1; i++) {
      this.nearbyPool.push({
        racerId: '',
        position: new THREE.Vector3(),
        speedMps: 0,
        t: 0,
        lateralOffset: 0,
      });
    }
  }

  resetAll(racingLine: AIRacingLine): void {
    for (let i = 0; i < this.drivers.length; i++) {
      this.drivers[i].resetToGrid(racingLine);
    }
  }

  syncFinishedFlags(standings: RacerStanding[]): void {
    for (let i = 0; i < this.drivers.length; i++) {
      const drv = this.drivers[i];
      const st = standings.find((s) => s.racerId === drv.entry.id);
      if (st) {
        drv.setFinished(st.finished);
      }
    }
  }

  updateDecisions(
    dt: number,
    canDrive: boolean,
    difficulty: AIDifficulty,
    racingLine: AIRacingLine,
    playerState: VehicleRuntimeState,
    playerProjection: { t: number; lateralOffset: number },
    surfaceResolver?: (
      t: number,
      lateralOffset: number,
      spec: VehicleSpec,
    ) => { behavior: EffectiveSurfaceBehavior; aiHint: { gripMultiplier: number; brakeMultiplier: number } },
  ): void {
    // Update each AI's track projection first
    for (let i = 0; i < this.drivers.length; i++) {
      this.drivers[i].updateSpatial(racingLine);
      const drv = this.drivers[i];
      const rt = drv.getRuntimeState();
      const proj = drv.getProjection();
      const obs = this.nearbyPool[i];
      obs.racerId = drv.entry.id;
      obs.position.set(rt.position[0], rt.position[1], rt.position[2]);
      obs.speedMps = rt.speedMps;
      obs.t = proj.t;
      obs.lateralOffset = proj.lateralOffset;
    }

    // Slot for player observation
    const pObs = this.nearbyPool[this.drivers.length];
    pObs.racerId = 'player';
    pObs.position.set(playerState.position[0], playerState.position[1], playerState.position[2]);
    pObs.speedMps = playerState.speedMps;
    pObs.t = playerProjection.t;
    pObs.lateralOffset = playerProjection.lateralOffset;

    for (let i = 0; i < this.drivers.length; i++) {
      const drv = this.drivers[i];
      const proj = drv.getProjection();
      let aiHint: { gripMultiplier: number; brakeMultiplier: number } | undefined;
      if (surfaceResolver) {
        const resolved = surfaceResolver(proj.t, proj.lateralOffset, drv.spec);
        drv.physics.setSurfaceBehavior(resolved.behavior);
        aiHint = resolved.aiHint;
      }
      drv.evaluateDecision(
        dt,
        canDrive,
        difficulty,
        racingLine,
        this.nearbyPool,
        aiHint,
      );
    }
  }

  prepareFixedSubstep(fixedDt: number): void {
    for (let i = 0; i < this.drivers.length; i++) {
      const drv = this.drivers[i];
      drv.physics.prepareFixedSubstep(fixedDt, drv.getLastInput());
    }
  }

  finalizeFixedSubstep(fixedDt: number): void {
    for (let i = 0; i < this.drivers.length; i++) {
      const drv = this.drivers[i];
      drv.physics.finalizeFixedSubstep(fixedDt, drv.getLastInput());
    }
  }

  updateVisuals(dt: number, alpha: number, wetness: number, elapsed: number): void {
    for (let i = 0; i < this.drivers.length; i++) {
      const drv = this.drivers[i];
      const inp = drv.getLastInput();
      const rt = drv.getRuntimeState();
      drv.physics.applyVisualInterpolation(dt, alpha, inp, drv.rig);
      drv.rig.setWeatherState(wetness, elapsed);
      drv.rig.updateDynamics(dt, {
        speedKmh: rt.speedKmh,
        brake: rt.brake,
        throttle: rt.throttle,
        rpm: rt.rpm,
      });
    }
    if (this.lightbarMaterials.length > 0) {
      const flash = Math.sin(elapsed * 16) > 0;
      for (const pair of this.lightbarMaterials) {
        pair.red.color.set(flash ? '#FF2A3B' : '#33080E');
        pair.blue.color.set(flash ? '#082633' : '#00E5FF');
      }
    }
  }

  setHeadlights(enabled: boolean, nightBoost: number): void {
    const intensity = enabled ? 2.6 + nightBoost * 1.4 : 2.1;
    for (let i = 0; i < this.drivers.length; i++) {
      this.drivers[i].rig.headlightMat.emissiveIntensity = intensity;
    }
  }

  collectProgressInputs(out: RacerProgressInput[]): void {
    for (let i = 0; i < this.drivers.length; i++) {
      const drv = this.drivers[i];
      const rt = drv.getRuntimeState();
      const proj = drv.getProjection();
      out.push({
        racerId: drv.entry.id,
        name: drv.entry.name,
        number: drv.entry.number,
        isPlayer: false,
        vehicleId: drv.spec.id,
        vehicleName: drv.spec.name,
        paintColor: drv.entry.paintColor,
        position3D: { x: rt.position[0], y: rt.position[1], z: rt.position[2] },
        splineT: proj.t,
        minimapXY: drv.getMinimapXY(),
        speedKmh: rt.speedKmh,
        aiState: drv.getBehaviorState(),
      });
    }
  }

  dispose(scene: THREE.Scene): void {
    this.lightbarGeometries.forEach((g) => g.dispose());
    this.lightbarMaterials.forEach((p) => {
      p.red.dispose();
      p.blue.dispose();
    });
    this.lightbarGeometries = [];
    this.lightbarMaterials = [];
    for (let i = 0; i < this.drivers.length; i++) {
      scene.remove(this.drivers[i].rig.root);
      this.drivers[i].dispose();
    }
    this.drivers.length = 0;
  }
}
