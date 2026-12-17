import * as THREE from 'three';
import { AssetManager } from '../../systems/assets/AssetManager';
import { AIOpponentManager } from '../ai/AIOpponentManager';
import { AIRacingLine } from '../ai/AIRacingLine';
import { TrafficManager } from '../ai/TrafficManager';
import {
  ActivityTypeId,
  AIDifficulty,
  DrivingInputState,
  GameModeId,
  GameSettings,
  GraphicsQualityProfile,
  OpponentRosterEntry,
  RacerStanding,
  VehicleCustomization,
  VehicleDamageState,
  VehicleId,
  VehicleRuntimeState,
  VehicleSpec,
  VehicleTuningSetup,
  VehicleUpgrades,
  WeatherPresetId,
  WorldId,
} from '../core/types';
import { ActivityGateMarker } from '../racing/DrivingActivities';
import { FreeRoamWorldSystem } from '../racing/FreeRoamWorldSystem';
import { PowerUpSystem } from '../racing/PowerUpSystem';
import { RacePhysicsWorld } from '../physics/RacePhysicsWorld';
import {
  computeAISurfaceGripHint,
  computeEffectiveSurfaceBehavior,
} from '../physics/SurfacePhysicsManager';
import { VehiclePhysicsController } from '../physics/VehiclePhysicsController';
import { buildStaggeredStartingGrid, GridSlotPose } from '../racing/RaceGrid';
import { RacerProgressInput } from '../racing/RacePositionManager';
import { AdvancedLighting } from '../rendering/AdvancedLighting';
import { EnvironmentReflections } from '../rendering/EnvironmentReflections';
import {
  getWeatherAtmosphereParams,
  getWeatherMeta,
  resolveQualityProfile,
} from '../rendering/GraphicsQualityManager';
import { getCircuitBlueprint } from '../tracks/TrackRegistry';
import { getVehicleById } from '../vehicles/vehicleCatalog';
import { buildVortexXShowcaseModel, VortexXRig } from '../vehicles/VortexXBuilder';
import { AdvancedVehicleVfx } from '../vfx/AdvancedVehicleVfx';
import { MultiVehicleVfx } from '../vfx/MultiVehicleVfx';
import { buildWorldCircuit } from '../worlds/WorldFactory';
import { WorldCircuitRig } from '../worlds/WorldRig';
import { PodiumStage } from './PodiumStage';

export class RaceScene {
  public readonly scene: THREE.Scene;
  public readonly circuit: WorldCircuitRig;
  public readonly vfx: AdvancedVehicleVfx;
  public readonly aiVfx: MultiVehicleVfx;
  public readonly sharedWorld = new RacePhysicsWorld();
  public readonly physics: VehiclePhysicsController;
  public readonly racingLine: AIRacingLine;
  public readonly gridSlots: GridSlotPose[];
  public readonly playerSlot: GridSlotPose;
  public vehicleRig: VortexXRig | null = null;
  public aiManager: AIOpponentManager | null = null;
  public trafficManager: TrafficManager | null = null;
  public freeRoamSystem: FreeRoamWorldSystem | null = null;
  public powerUpSystem: PowerUpSystem | null = null;
  public podiumStage: PodiumStage;

  private readonly worldId: WorldId;
  private readonly playerSpec: VehicleSpec;
  private assetManager: AssetManager;
  private lighting: AdvancedLighting;
  private reflections: EnvironmentReflections | null = null;
  private rendererRef: THREE.WebGLRenderer | null = null;
  private driverName = 'Apex Driver';
  private playerVehicleId: VehicleId;
  private playerVehicleName: string;
  private playerPaintColor = '#131A26';

  private activeWeather: WeatherPresetId = 'clear_sunset';
  private activeProfile: GraphicsQualityProfile | null = null;
  private wetness = 0;
  private elapsed = 0;
  private podiumInfo: { lookTarget: THREE.Vector3; forwardDir: THREE.Vector3 } | null = null;
  private racingLineAssistGroup: THREE.Group | null = null;
  private activityMarkersGroup: THREE.Group | null = null;
  private activityGateMeshes: THREE.Mesh[] = [];

  constructor(assetManager: AssetManager, trackId: string, vehicleId: VehicleId) {
    this.assetManager = assetManager;
    this.playerVehicleId = vehicleId;
    const spec = getVehicleById(vehicleId);
    this.playerSpec = spec;
    this.playerVehicleName = spec.name;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#080B10');

    const bp = getCircuitBlueprint(trackId);
    this.worldId = bp.worldId;
    this.circuit = buildWorldCircuit(assetManager, trackId);
    this.scene.add(this.circuit.root);

    this.racingLine = new AIRacingLine(this.circuit.curve, bp.halfWidth, 280);
    this.gridSlots = buildStaggeredStartingGrid(this.circuit.curve, 8);
    this.playerSlot = this.gridSlots[this.gridSlots.length - 1];

    // Override default spawnPosition/yaw with Player's staggered P8 grid slot so camera snaps behind player
    this.circuit.spawnPosition.copy(this.playerSlot.position);
    this.circuit.spawnYawRad = this.playerSlot.yawRad;

    this.vfx = new AdvancedVehicleVfx();
    this.scene.add(this.vfx.root);

    this.aiVfx = new MultiVehicleVfx(7);
    this.scene.add(this.aiVfx.root);

    this.physics = new VehiclePhysicsController(spec);
    this.lighting = new AdvancedLighting(this.scene, { mode: 'race' });

    const startPos = this.circuit.curve.getPointAt(0);
    const startTan = this.circuit.curve.getTangentAt(0).normalize();
    this.podiumStage = new PodiumStage(startPos, startTan);
    this.scene.add(this.podiumStage.root);
  }

  async init(
    renderer: THREE.WebGLRenderer,
    vehicleId: VehicleId,
    customization: VehicleCustomization,
    settings: GameSettings,
    isSoftwareGl: boolean,
    driverName = 'Apex Driver',
    options?: {
      spawnOpponents?: boolean;
      activityId?: ActivityTypeId | null;
      gameMode?: GameModeId;
      upgrades?: VehicleUpgrades;
      tuningSetup?: VehicleTuningSetup;
      damage?: VehicleDamageState;
      enableTraffic?: boolean;
      enableFreeRoamDiscovery?: boolean;
      enablePowerUps?: boolean;
      discoveredLocations?: string[];
      collectedTokens?: string[];
      rosterOverride?: OpponentRosterEntry[];
    },
  ): Promise<void> {
    this.rendererRef = renderer;
    this.driverName = driverName;
    this.playerPaintColor = customization.paintColor;
    if (!this.reflections) {
      this.reflections = new EnvironmentReflections(renderer);
    }

    const spec = getVehicleById(vehicleId);
    const carbonTex = this.assetManager.getOrCreateCanvasTexture(
      'procedural_carbon_2x2',
      64,
      64,
      (ctx) => {
        ctx.fillStyle = '#0A0D12';
        ctx.fillRect(0, 0, 64, 64);
        for (let y = 0; y < 64; y += 8) {
          for (let x = 0; x < 64; x += 8) {
            ctx.fillStyle = ((x + y) / 8) % 2 === 0 ? '#181E28' : '#080A0E';
            ctx.fillRect(x, y, 6, 4);
          }
        }
      },
      { colorSpace: THREE.SRGBColorSpace, repeatX: 6, repeatY: 6 },
    );
    const treadTex = this.assetManager.getOrCreateCanvasTexture(
      'procedural_tire_tread',
      128,
      256,
      (ctx) => {
        ctx.fillStyle = '#15181F';
        ctx.fillRect(0, 0, 128, 256);
        ctx.strokeStyle = '#090A0D';
        ctx.lineWidth = 4;
        for (let y = 0; y < 256; y += 16) {
          ctx.beginPath();
          ctx.moveTo(22, y);
          ctx.lineTo(54, y + 10);
          ctx.moveTo(106, y);
          ctx.lineTo(74, y + 10);
          ctx.stroke();
        }
      },
      { colorSpace: THREE.SRGBColorSpace, repeatX: 1, repeatY: 3 },
    );

    // Initialize shared Rapier physics world once for all 8 vehicles
    await this.sharedWorld.init(this.circuit.roadTrimesh, this.circuit.barrierTrimesh);

    this.vehicleRig = buildVortexXShowcaseModel(
      spec,
      customization,
      carbonTex,
      treadTex,
      this.assetManager,
      '01',
    );
    this.vehicleRig.root.position.copy(this.playerSlot.position);
    this.vehicleRig.root.rotation.y = this.playerSlot.yawRad;
    this.scene.add(this.vehicleRig.root);

    this.physics.setDrivingSettings(settings.driving);
    this.physics.applyBuildConfig(options?.upgrades, options?.tuningSetup, options?.damage);
    if (options?.damage) {
      const avg = Math.round(
        (options.damage.body + options.damage.engine + options.damage.suspension + options.damage.tires) / 4,
      );
      this.vehicleRig.setDamageState?.(avg);
    }
    this.physics.initInSharedWorld(
      this.sharedWorld,
      this.playerSlot.position,
      this.playerSlot.yawRad,
    );

    // Build 3D Racing Line Assist ribbon along circuit (toggled cleanly by settings)
    this.buildRacingLineAssistOverlay();

    // Optional Free Roam traffic, world discovery landmarks, and Arcade power-ups
    if (options?.enableTraffic) {
      this.trafficManager = new TrafficManager(this.racingLine, 7, this.worldId);
      this.scene.add(this.trafficManager.root);
    }
    if (options?.enableFreeRoamDiscovery) {
      this.freeRoamSystem = new FreeRoamWorldSystem(
        this.worldId,
        this.racingLine,
        options.discoveredLocations,
        options.collectedTokens,
      );
      this.scene.add(this.freeRoamSystem.root);
    }
    if (options?.enablePowerUps) {
      this.powerUpSystem = new PowerUpSystem(this.racingLine, 8);
      this.scene.add(this.powerUpSystem.root);
    }

    // Spawn 7 competitive AI hypercars (or 4 Interceptors in Pursuit mode) unless solo activity
    if (options?.spawnOpponents !== false) {
      this.aiManager = new AIOpponentManager(
        this.scene,
        this.gridSlots,
        this.racingLine,
        this.sharedWorld,
        carbonTex,
        treadTex,
        this.assetManager,
        {
          rosterOverride: options?.rosterOverride,
          gameMode: options?.gameMode,
        },
      );
    }

    // Initial settle step so all 8 bodies sit flush on the tarmac before countdown begins
    this.sharedWorld.stepSimulation();

    this.applySettings(settings, isSoftwareGl);
  }

  applySettings(settings: GameSettings, isSoftwareGl: boolean): void {
    const { graphics, weatherPreset } = settings;
    this.activeWeather = weatherPreset;
    const profile = resolveQualityProfile(graphics, isSoftwareGl, false);
    this.activeProfile = profile;

    const weatherParams = getWeatherAtmosphereParams(weatherPreset, this.worldId);
    this.wetness = weatherParams.asphaltWetness;

    this.circuit.setWeather(weatherPreset);
    this.circuit.setDetailLevel(graphics.environmentDetail);
    this.vfx.setDensity(graphics.particles);
    this.vfx.setWeather(weatherPreset, this.worldId);
    this.aiVfx.setDensity(graphics.particles);
    this.aiVfx.setWeather(weatherPreset, this.worldId);
    this.lighting.applyWeatherAndQuality(weatherPreset, profile, isSoftwareGl, this.worldId);
    this.reflections?.applyToScene(
      this.scene,
      weatherPreset,
      profile.reflectionIntensity,
      this.worldId,
    );
    this.vehicleRig?.setWeatherState(this.wetness, this.elapsed);

    this.physics.setDrivingSettings(settings.driving);
    if (this.racingLineAssistGroup) {
      this.racingLineAssistGroup.visible = settings.driving.assists.racingLineAssist;
    }

    const isNight = getWeatherMeta(weatherPreset, this.worldId).isNight;
    const isNightOrRain = isNight || weatherParams.rainIntensity > 0.25;
    this.aiManager?.setHeadlights(isNightOrRain, isNight ? 1.0 : 0.4);
  }

  private buildRacingLineAssistOverlay(): void {
    const group = new THREE.Group();
    group.visible = false;
    const count = this.racingLine.nodes.length;
    const step = 2;
    const geo = new THREE.PlaneGeometry(1.15, 2.6);
    geo.rotateX(-Math.PI / 2);

    for (let i = 0; i < count; i += step) {
      const node = this.racingLine.getNode(i);
      const nextNode = this.racingLine.getNode((i + 6) % count);
      const upcomingCurv = Math.max(Math.abs(node.curvature), Math.abs(nextNode.curvature));
      const color =
        upcomingCurv > 0.015 ? '#FF4B2B' : upcomingCurv > 0.008 ? '#F5B942' : '#00E5FF';
      const mat = new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.48,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(geo, mat);
      const pos = node.position.clone().addScaledVector(node.right, node.optimalLateralOffset);
      mesh.position.set(pos.x, pos.y + 0.08, pos.z);
      mesh.rotation.y = Math.atan2(-node.tangent.x, -node.tangent.z);
      group.add(mesh);
    }

    this.racingLineAssistGroup = group;
    this.scene.add(group);
  }

  setActivityGates(gates: ActivityGateMarker[]): void {
    if (this.activityMarkersGroup) {
      this.scene.remove(this.activityMarkersGroup);
      this.activityMarkersGroup = null;
      this.activityGateMeshes = [];
    }
    if (gates.length === 0) return;

    const group = new THREE.Group();
    for (const gate of gates) {
      const yaw = Math.atan2(-gate.tangent.x, -gate.tangent.z);
      if (gate.kind === 'slalom') {
        const ringGeo = new THREE.TorusGeometry(2.2, 0.16, 8, 24, Math.PI);
        const mat = new THREE.MeshBasicMaterial({ color: '#00E5FF' });
        const arch = new THREE.Mesh(ringGeo, mat);
        arch.position.set(gate.position.x, gate.position.y + 0.2, gate.position.z);
        arch.rotation.y = yaw;
        group.add(arch);
        this.activityGateMeshes.push(arch);
      } else if (gate.kind === 'braking_zone') {
        const boxGeo = new THREE.PlaneGeometry(gate.width * 0.85, 16);
        boxGeo.rotateX(-Math.PI / 2);
        const mat = new THREE.MeshBasicMaterial({
          color: '#FF6A2B',
          transparent: true,
          opacity: 0.45,
          side: THREE.DoubleSide,
          depthWrite: false,
        });
        const pad = new THREE.Mesh(boxGeo, mat);
        pad.position.set(gate.position.x, gate.position.y + 0.09, gate.position.z);
        pad.rotation.y = yaw;
        group.add(pad);
        this.activityGateMeshes.push(pad);
      } else {
        const boxGeo = new THREE.PlaneGeometry(gate.width * 0.85, 10);
        boxGeo.rotateX(-Math.PI / 2);
        const mat = new THREE.MeshBasicMaterial({
          color: '#F5B942',
          transparent: true,
          opacity: 0.36,
          side: THREE.DoubleSide,
          depthWrite: false,
        });
        const pad = new THREE.Mesh(boxGeo, mat);
        pad.position.set(gate.position.x, gate.position.y + 0.09, gate.position.z);
        pad.rotation.y = yaw;
        group.add(pad);
        this.activityGateMeshes.push(pad);
      }
    }
    this.activityMarkersGroup = group;
    this.scene.add(group);
  }

  syncActivityGates(gates: ActivityGateMarker[]): void {
    for (let i = 0; i < gates.length && i < this.activityGateMeshes.length; i++) {
      const mat = this.activityGateMeshes[i].material as THREE.MeshBasicMaterial;
      if (gates[i].passed) {
        mat.color.set('#10B981');
      }
    }
  }

  stepAllVehicles(
    dt: number,
    playerInput: DrivingInputState,
    canDrive: boolean,
    difficulty: AIDifficulty,
  ): VehicleRuntimeState {
    const effectivePlayerInput: DrivingInputState = canDrive
      ? playerInput
      : { throttle: 0, brake: 0, steer: 0, handbrake: true };

    const preState = this.physics.getRuntimeState();
    const playerProj = this.racingLine.projectPosition({
      x: preState.position[0],
      y: preState.position[1],
      z: preState.position[2],
    });

    const playerSurface =
      this.circuit.resolveSurfaceAt?.(playerProj.t, playerProj.lateralOffset) ?? 'dry_asphalt';
    this.physics.setSurfaceBehavior(
      computeEffectiveSurfaceBehavior(playerSurface, this.playerSpec, this.activeWeather),
    );

    this.aiManager?.updateDecisions(
      dt,
      canDrive,
      difficulty,
      this.racingLine,
      preState,
      playerProj,
      (t, lateralOffset, spec) => {
        const surf = this.circuit.resolveSurfaceAt?.(t, lateralOffset) ?? 'dry_asphalt';
        return {
          behavior: computeEffectiveSurfaceBehavior(surf, spec, this.activeWeather),
          aiHint: computeAISurfaceGripHint(surf, this.activeWeather),
        };
      },
    );

    this.physics.queueDiscreteInput(effectivePlayerInput, canDrive);

    let maxPlayerImpulse = 0;
    const alpha = this.sharedWorld.consumeFixedSteps(dt, (fixedDt) => {
      this.physics.prepareFixedSubstep(fixedDt, effectivePlayerInput);
      this.aiManager?.prepareFixedSubstep(fixedDt);
      this.sharedWorld.stepSimulation();
      const imp = this.physics.finalizeFixedSubstep(fixedDt, effectivePlayerInput);
      if (imp > maxPlayerImpulse) maxPlayerImpulse = imp;
      this.aiManager?.finalizeFixedSubstep(fixedDt);
    });

    this.physics.applyVisualInterpolation(dt, alpha, effectivePlayerInput, this.vehicleRig);
    this.aiManager?.updateVisuals(dt, alpha, this.wetness, this.elapsed);

    const playerState = this.physics.getRuntimeState();
    playerState.collisionImpulse = maxPlayerImpulse;

    if (this.vehicleRig) {
      this.vfx.update(dt, this.vehicleRig.root, playerState);
      if (this.aiManager) {
        this.aiVfx.update(dt, this.vehicleRig.root.position, this.aiManager.drivers);
      }
    }

    return playerState;
  }

  collectRacerProgressInputs(playerState: VehicleRuntimeState): RacerProgressInput[] {
    const px = playerState.position[0];
    const py = playerState.position[1];
    const pz = playerState.position[2];
    const pProj = this.racingLine.projectPosition({ x: px, y: py, z: pz });
    const pMinimap = this.racingLine.normalizePointToMinimap(px, pz);

    const list: RacerProgressInput[] = [
      {
        racerId: 'player',
        name: this.driverName,
        number: '01',
        isPlayer: true,
        vehicleId: this.playerVehicleId,
        vehicleName: this.playerVehicleName,
        paintColor: this.playerPaintColor,
        position3D: { x: px, y: py, z: pz },
        splineT: pProj.t,
        minimapXY: pMinimap,
        speedKmh: playerState.speedKmh,
      },
    ];
    this.aiManager?.collectProgressInputs(list);
    return list;
  }

  getAllGridRosterMetadata(): Omit<
    RacerProgressInput,
    'position3D' | 'splineT' | 'minimapXY' | 'speedKmh'
  >[] {
    const out: Omit<RacerProgressInput, 'position3D' | 'splineT' | 'minimapXY' | 'speedKmh'>[] = [];
    if (this.aiManager) {
      for (let i = 0; i < this.aiManager.drivers.length; i++) {
        const drv = this.aiManager.drivers[i];
        out.push({
          racerId: drv.entry.id,
          name: drv.entry.name,
          number: drv.entry.number,
          isPlayer: false,
          vehicleId: drv.spec.id,
          vehicleName: drv.spec.name,
          paintColor: drv.entry.paintColor,
          aiState: drv.getBehaviorState(),
          gridOrder: i,
        });
      }
    }
    out.push({
      racerId: 'player',
      name: this.driverName,
      number: '01',
      isPlayer: true,
      vehicleId: this.playerVehicleId,
      vehicleName: this.playerVehicleName,
      paintColor: this.playerPaintColor,
      gridOrder: out.length,
    });
    return out;
  }

  resetToStartingGrid(): void {
    this.exitPodium();
    this.physics.resetPose(this.playerSlot.position, this.playerSlot.yawRad);
    if (this.vehicleRig) {
      this.vehicleRig.root.position.copy(this.playerSlot.position);
      this.vehicleRig.root.rotation.y = this.playerSlot.yawRad;
    }
    this.aiManager?.resetAll(this.racingLine);
    this.sharedWorld.stepSimulation();
    this.vfx.reset();
    this.aiVfx.reset();
  }

  enterPodium(top3: RacerStanding[]): { lookTarget: THREE.Vector3; forwardDir: THREE.Vector3 } {
    const allRigs: { id: string; rig: VortexXRig | null }[] = [
      { id: 'player', rig: this.vehicleRig },
      ...(this.aiManager?.drivers.map((d) => ({ id: d.entry.id, rig: d.rig })) ?? []),
    ];
    const info = this.podiumStage.activate(
      top3,
      (id) => allRigs.find((r) => r.id === id)?.rig ?? null,
      allRigs,
    );
    this.podiumInfo = info;
    return info;
  }

  exitPodium(): void {
    const allRigs: { id: string; rig: VortexXRig | null }[] = [
      { id: 'player', rig: this.vehicleRig },
      ...(this.aiManager?.drivers.map((d) => ({ id: d.entry.id, rig: d.rig })) ?? []),
    ];
    this.podiumStage.deactivate(allRigs);
    this.podiumInfo = null;
  }

  getPodiumInfo(): { lookTarget: THREE.Vector3; forwardDir: THREE.Vector3 } | null {
    return this.podiumInfo;
  }

  updateScenery(
    dt: number,
    activeCheckpointIndex: number,
    vState?: VehicleRuntimeState,
    countdownState?: { phase: string; countdownValue: number },
  ): void {
    this.elapsed += dt;
    this.circuit.update(
      this.elapsed,
      activeCheckpointIndex,
      this.vehicleRig?.root.position,
      vState?.speedKmh ?? 0,
      countdownState,
    );
    this.podiumStage.update(dt, this.elapsed);

    if (this.vehicleRig) {
      this.vehicleRig.setWeatherState(this.wetness, this.elapsed);
      if (vState) {
        this.vehicleRig.updateDynamics(dt, {
          speedKmh: vState.speedKmh,
          brake: vState.brake,
          throttle: vState.throttle,
          rpm: vState.rpm,
        });
      }
      this.lighting.updateForVehicle(this.vehicleRig.root);
      if (this.rendererRef && this.reflections && this.activeProfile) {
        this.reflections.updateDynamicProbe(
          this.rendererRef,
          this.scene,
          this.vehicleRig.root,
          this.activeProfile.dynamicProbeEnabled,
          this.activeProfile.dynamicProbeSize,
        );
      }
    }
  }

  dispose(): void {
    if (this.racingLineAssistGroup) {
      this.racingLineAssistGroup.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
          (obj.material as THREE.Material).dispose();
        }
      });
      this.scene.remove(this.racingLineAssistGroup);
      this.racingLineAssistGroup = null;
    }
    if (this.activityMarkersGroup) {
      this.activityMarkersGroup.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
          (obj.material as THREE.Material).dispose();
        }
      });
      this.scene.remove(this.activityMarkersGroup);
      this.activityMarkersGroup = null;
      this.activityGateMeshes = [];
    }
    this.trafficManager?.dispose();
    if (this.trafficManager) this.scene.remove(this.trafficManager.root);
    this.trafficManager = null;
    this.freeRoamSystem?.dispose();
    if (this.freeRoamSystem) this.scene.remove(this.freeRoamSystem.root);
    this.freeRoamSystem = null;
    this.powerUpSystem?.dispose();
    if (this.powerUpSystem) this.scene.remove(this.powerUpSystem.root);
    this.powerUpSystem = null;
    this.aiManager?.dispose(this.scene);
    this.aiManager = null;
    this.physics.dispose();
    this.sharedWorld.dispose();
    if (this.vehicleRig) {
      this.scene.remove(this.vehicleRig.root);
      this.vehicleRig.dispose();
      this.vehicleRig = null;
    }
    this.podiumStage.dispose();
    this.circuit.dispose();
    this.vfx.dispose();
    this.aiVfx.dispose();
    this.lighting.dispose();
    this.reflections?.dispose();
    this.reflections = null;
  }
}

