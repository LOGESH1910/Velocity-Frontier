import * as THREE from 'three';
import { AssetManager } from '../../systems/assets/AssetManager';
import { AIDifficulty, RacerStanding, VehicleRuntimeState, VehicleSpec } from '../core/types';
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

  constructor(
    scene: THREE.Scene,
    slots: GridSlotPose[],
    racingLine: AIRacingLine,
    sharedWorld: RacePhysicsWorld,
    carbonTex: THREE.Texture,
    treadTex: THREE.Texture,
    assetManager: AssetManager,
  ) {
    const roster = COMPETITIVE_OPPONENT_ROSTER;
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
    for (let i = 0; i < this.drivers.length; i++) {
      scene.remove(this.drivers[i].rig.root);
      this.drivers[i].dispose();
    }
    this.drivers.length = 0;
  }
}
