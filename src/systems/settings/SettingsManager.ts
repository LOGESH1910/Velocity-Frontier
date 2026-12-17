import { EventBus } from '../../game/core/EventBus';
import {
  AudioSettings,
  ControlBindings,
  DrivingAssistsConfig,
  DrivingPresetId,
  DrivingSettings,
  GameSettings,
  GraphicsSettings,
  QualityPreset,
  WeatherPresetId,
} from '../../game/core/types';
import { getPresetGraphicsSettings } from './qualityPresets';

type SettingsEvents = {
  changed: GameSettings;
};

const VALID_WEATHER_PRESETS: WeatherPresetId[] = [
  'clear_sunset',
  'golden_hour',
  'cloudy',
  'light_rain',
  'heavy_rain',
  'night',
];

export function getDrivingPresetConfig(preset: Exclude<DrivingPresetId, 'custom'>): {
  steeringSensitivity: number;
  throttleSensitivity: number;
  brakeSensitivity: number;
  assists: DrivingAssistsConfig;
} {
  switch (preset) {
    case 'arcade':
    case 'easy':
      return {
        steeringSensitivity: 0.9,
        throttleSensitivity: 0.85,
        brakeSensitivity: 1.0,
        assists: {
          abs: true,
          tractionControl: true,
          stabilityControl: true,
          steeringAssist: true,
          racingLineAssist: true,
        },
      };
    case 'simulation':
      return {
        steeringSensitivity: 1.0,
        throttleSensitivity: 1.15,
        brakeSensitivity: 1.05,
        assists: {
          abs: false,
          tractionControl: false,
          stabilityControl: false,
          steeringAssist: false,
          racingLineAssist: false,
        },
      };
    case 'sport':
    default:
      return {
        steeringSensitivity: 1.0,
        throttleSensitivity: 1.0,
        brakeSensitivity: 1.0,
        assists: {
          abs: true,
          tractionControl: true,
          stabilityControl: true,
          steeringAssist: false,
          racingLineAssist: false,
        },
      };
  }
}

export function createDefaultControlBindings(): ControlBindings {
  return {
    accelerate: ['KeyW', 'ArrowUp'],
    brake: ['KeyS', 'ArrowDown'],
    steerLeft: ['KeyA', 'ArrowLeft'],
    steerRight: ['KeyD', 'ArrowRight'],
    handbrake: ['Space'],
    gearUp: ['KeyE'],
    gearDown: ['KeyQ'],
    camera: ['KeyC'],
    pause: ['Escape'],
    gamepadDeadzone: 0.14,
  };
}

export function createDefaultDrivingSettings(): DrivingSettings {
  const sport = getDrivingPresetConfig('sport');
  return {
    drivingPreset: 'sport',
    transmission: 'automatic',
    speedUnit: 'kmh',
    steeringSensitivity: sport.steeringSensitivity,
    throttleSensitivity: sport.throttleSensitivity,
    brakeSensitivity: sport.brakeSensitivity,
    mobileLayout: 'pedals_arrows',
    cameraShakeEnabled: true,
    reducedVfx: false,
    assists: { ...sport.assists },
  };
}

export function createDefaultSettings(): GameSettings {
  return {
    graphics: getPresetGraphicsSettings('HIGH'),
    audio: {
      masterVolume: 0.8,
      sfxVolume: 0.85,
      engineVolume: 0.9,
      ambienceVolume: 0.7,
      muted: false,
    },
    driving: createDefaultDrivingSettings(),
    controls: createDefaultControlBindings(),
    showcaseAtmosphere: 'sunset',
    weatherPreset: 'clear_sunset',
    cameraAutoOrbit: true,
  };
}

export function sanitizeSettings(raw: Partial<GameSettings> | null | undefined): GameSettings {
  const defaults = createDefaultSettings();
  if (!raw) return defaults;

  const preset: QualityPreset =
    raw.graphics?.preset && ['LOW', 'MEDIUM', 'HIGH', 'ULTRA'].includes(raw.graphics.preset)
      ? raw.graphics.preset
      : defaults.graphics.preset;

  const baseGfx = getPresetGraphicsSettings(preset);
  const graphics: GraphicsSettings = {
    preset,
    renderResolution: clampNumber(raw.graphics?.renderResolution, 0.65, 1.5, baseGfx.renderResolution),
    shadows: raw.graphics?.shadows ?? baseGfx.shadows,
    reflections: raw.graphics?.reflections ?? baseGfx.reflections,
    postProcessing:
      typeof raw.graphics?.postProcessing === 'boolean' ? raw.graphics.postProcessing : baseGfx.postProcessing,
    particles: raw.graphics?.particles ?? baseGfx.particles,
    environmentDetail: raw.graphics?.environmentDetail ?? baseGfx.environmentDetail,
    textureQuality: raw.graphics?.textureQuality ?? baseGfx.textureQuality,
  };

  const audio: AudioSettings = {
    masterVolume: clampNumber(raw.audio?.masterVolume, 0, 1, defaults.audio.masterVolume),
    sfxVolume: clampNumber(raw.audio?.sfxVolume, 0, 1, defaults.audio.sfxVolume),
    engineVolume: clampNumber(raw.audio?.engineVolume, 0, 1, defaults.audio.engineVolume),
    ambienceVolume: clampNumber(raw.audio?.ambienceVolume, 0, 1, defaults.audio.ambienceVolume),
    muted: typeof raw.audio?.muted === 'boolean' ? raw.audio.muted : defaults.audio.muted,
  };

  let weatherPreset: WeatherPresetId =
    raw.weatherPreset && VALID_WEATHER_PRESETS.includes(raw.weatherPreset)
      ? raw.weatherPreset
      : raw.showcaseAtmosphere === 'night'
        ? 'night'
        : defaults.weatherPreset;

  const showcaseAtmosphere: 'sunset' | 'night' =
    raw.showcaseAtmosphere === 'night' && !raw.weatherPreset
      ? 'night'
      : weatherPreset === 'night'
        ? 'night'
        : 'sunset';

  if (raw.showcaseAtmosphere === 'night' && weatherPreset !== 'night') {
    // Allow explicit caller override when weatherPreset wasn't night
    weatherPreset = raw.weatherPreset && VALID_WEATHER_PRESETS.includes(raw.weatherPreset)
      ? raw.weatherPreset
      : 'night';
  }

  const rawDriving = raw.driving;
  const defaultDriving = createDefaultDrivingSettings();
  const drivingPreset: DrivingPresetId =
    rawDriving?.drivingPreset === 'arcade' ||
    rawDriving?.drivingPreset === 'easy' ||
    rawDriving?.drivingPreset === 'sport' ||
    rawDriving?.drivingPreset === 'simulation' ||
    rawDriving?.drivingPreset === 'custom'
      ? rawDriving.drivingPreset
      : defaultDriving.drivingPreset;

  const driving: DrivingSettings = {
    drivingPreset,
    transmission: rawDriving?.transmission === 'manual' ? 'manual' : 'automatic',
    speedUnit: rawDriving?.speedUnit === 'mph' ? 'mph' : 'kmh',
    steeringSensitivity: clampNumber(rawDriving?.steeringSensitivity, 0.4, 1.6, defaultDriving.steeringSensitivity),
    throttleSensitivity: clampNumber(rawDriving?.throttleSensitivity, 0.4, 1.6, defaultDriving.throttleSensitivity),
    brakeSensitivity: clampNumber(rawDriving?.brakeSensitivity, 0.4, 1.6, defaultDriving.brakeSensitivity),
    mobileLayout: rawDriving?.mobileLayout === 'pedals_wheel' ? 'pedals_wheel' : 'pedals_arrows',
    cameraShakeEnabled:
      typeof rawDriving?.cameraShakeEnabled === 'boolean' ? rawDriving.cameraShakeEnabled : true,
    reducedVfx: typeof rawDriving?.reducedVfx === 'boolean' ? rawDriving.reducedVfx : false,
    assists: {
      abs: typeof rawDriving?.assists?.abs === 'boolean' ? rawDriving.assists.abs : defaultDriving.assists.abs,
      tractionControl:
        typeof rawDriving?.assists?.tractionControl === 'boolean'
          ? rawDriving.assists.tractionControl
          : defaultDriving.assists.tractionControl,
      stabilityControl:
        typeof rawDriving?.assists?.stabilityControl === 'boolean'
          ? rawDriving.assists.stabilityControl
          : defaultDriving.assists.stabilityControl,
      steeringAssist:
        typeof rawDriving?.assists?.steeringAssist === 'boolean'
          ? rawDriving.assists.steeringAssist
          : defaultDriving.assists.steeringAssist,
      racingLineAssist:
        typeof rawDriving?.assists?.racingLineAssist === 'boolean'
          ? rawDriving.assists.racingLineAssist
          : defaultDriving.assists.racingLineAssist,
    },
  };

  const defaultControls = createDefaultControlBindings();
  const rawControls = raw.controls;
  const sanitizeKeys = (keys: unknown, fallback: string[]): string[] => {
    if (!Array.isArray(keys)) return [...fallback];
    const clean = keys.filter((k): k is string => typeof k === 'string' && k.length > 0);
    return clean.length > 0 ? clean.slice(0, 3) : [...fallback];
  };
  const controls: ControlBindings = {
    accelerate: sanitizeKeys(rawControls?.accelerate, defaultControls.accelerate),
    brake: sanitizeKeys(rawControls?.brake, defaultControls.brake),
    steerLeft: sanitizeKeys(rawControls?.steerLeft, defaultControls.steerLeft),
    steerRight: sanitizeKeys(rawControls?.steerRight, defaultControls.steerRight),
    handbrake: sanitizeKeys(rawControls?.handbrake, defaultControls.handbrake),
    gearUp: sanitizeKeys(rawControls?.gearUp, defaultControls.gearUp),
    gearDown: sanitizeKeys(rawControls?.gearDown, defaultControls.gearDown),
    camera: sanitizeKeys(rawControls?.camera, defaultControls.camera),
    pause: sanitizeKeys(rawControls?.pause, defaultControls.pause),
    gamepadDeadzone: clampNumber(rawControls?.gamepadDeadzone, 0.04, 0.35, defaultControls.gamepadDeadzone),
  };

  return {
    graphics,
    audio,
    driving,
    controls,
    showcaseAtmosphere: weatherPreset === 'night' ? 'night' : showcaseAtmosphere,
    weatherPreset,
    cameraAutoOrbit: typeof raw.cameraAutoOrbit === 'boolean' ? raw.cameraAutoOrbit : defaults.cameraAutoOrbit,
  };
}

function clampNumber(val: unknown, min: number, max: number, fallback: number): number {
  if (typeof val !== 'number' || Number.isNaN(val)) return fallback;
  return Math.min(max, Math.max(min, val));
}

export class SettingsManager {
  private settings: GameSettings;
  public readonly events = new EventBus<SettingsEvents>();

  constructor(initial?: Partial<GameSettings> | null) {
    this.settings = sanitizeSettings(initial);
  }

  getSettings(): GameSettings {
    return {
      ...this.settings,
      graphics: { ...this.settings.graphics },
      audio: { ...this.settings.audio },
      driving: {
        ...this.settings.driving,
        assists: { ...this.settings.driving.assists },
      },
      controls: {
        accelerate: [...this.settings.controls.accelerate],
        brake: [...this.settings.controls.brake],
        steerLeft: [...this.settings.controls.steerLeft],
        steerRight: [...this.settings.controls.steerRight],
        handbrake: [...this.settings.controls.handbrake],
        gearUp: [...this.settings.controls.gearUp],
        gearDown: [...this.settings.controls.gearDown],
        camera: [...this.settings.controls.camera],
        pause: [...this.settings.controls.pause],
        gamepadDeadzone: this.settings.controls.gamepadDeadzone,
      },
    };
  }

  applyDrivingPreset(preset: Exclude<DrivingPresetId, 'custom'>): GameSettings {
    const cfg = getDrivingPresetConfig(preset);
    this.settings = sanitizeSettings({
      ...this.settings,
      driving: {
        ...this.settings.driving,
        drivingPreset: preset,
        steeringSensitivity: cfg.steeringSensitivity,
        throttleSensitivity: cfg.throttleSensitivity,
        brakeSensitivity: cfg.brakeSensitivity,
        assists: { ...cfg.assists },
      },
    });
    this.events.emit('changed', this.getSettings());
    return this.getSettings();
  }

  updateDriving(
    patch: Partial<Omit<DrivingSettings, 'assists'>> & { assists?: Partial<DrivingAssistsConfig> },
  ): GameSettings {
    const nextAssists = patch.assists
      ? { ...this.settings.driving.assists, ...patch.assists }
      : { ...this.settings.driving.assists };
    const touchedHandlingOrAssists =
      patch.assists !== undefined ||
      patch.steeringSensitivity !== undefined ||
      patch.throttleSensitivity !== undefined ||
      patch.brakeSensitivity !== undefined;
    const nextPreset: DrivingPresetId =
      patch.drivingPreset ??
      (touchedHandlingOrAssists ? 'custom' : this.settings.driving.drivingPreset);

    this.settings = sanitizeSettings({
      ...this.settings,
      driving: {
        ...this.settings.driving,
        ...patch,
        drivingPreset: nextPreset,
        assists: nextAssists,
      },
    });
    this.events.emit('changed', this.getSettings());
    return this.getSettings();
  }

  updateControls(patch: Partial<ControlBindings>): GameSettings {
    this.settings = sanitizeSettings({
      ...this.settings,
      controls: {
        ...this.settings.controls,
        ...patch,
      },
    });
    this.events.emit('changed', this.getSettings());
    return this.getSettings();
  }

  resetControls(): GameSettings {
    this.settings = sanitizeSettings({
      ...this.settings,
      controls: createDefaultControlBindings(),
    });
    this.events.emit('changed', this.getSettings());
    return this.getSettings();
  }

  applyQualityPreset(preset: QualityPreset): GameSettings {
    this.settings = {
      ...this.settings,
      graphics: getPresetGraphicsSettings(preset),
    };
    this.events.emit('changed', this.getSettings());
    return this.getSettings();
  }

  updateGraphics(patch: Partial<GraphicsSettings>): GameSettings {
    this.settings = sanitizeSettings({
      ...this.settings,
      graphics: { ...this.settings.graphics, ...patch },
    });
    this.events.emit('changed', this.getSettings());
    return this.getSettings();
  }

  updateAudio(patch: Partial<AudioSettings>): GameSettings {
    this.settings = sanitizeSettings({
      ...this.settings,
      audio: { ...this.settings.audio, ...patch },
    });
    this.events.emit('changed', this.getSettings());
    return this.getSettings();
  }

  updateGeneral(
    patch: Partial<Pick<GameSettings, 'showcaseAtmosphere' | 'weatherPreset' | 'cameraAutoOrbit'>>,
  ): GameSettings {
    let nextWeather = patch.weatherPreset ?? this.settings.weatherPreset;
    let nextShowcase = patch.showcaseAtmosphere ?? this.settings.showcaseAtmosphere;

    if (patch.weatherPreset !== undefined) {
      nextShowcase = patch.weatherPreset === 'night' ? 'night' : 'sunset';
    } else if (patch.showcaseAtmosphere !== undefined) {
      nextWeather =
        patch.showcaseAtmosphere === 'night'
          ? 'night'
          : this.settings.weatherPreset === 'night'
            ? 'clear_sunset'
            : this.settings.weatherPreset;
    }

    this.settings = sanitizeSettings({
      ...this.settings,
      ...patch,
      weatherPreset: nextWeather,
      showcaseAtmosphere: nextShowcase,
    });
    this.events.emit('changed', this.getSettings());
    return this.getSettings();
  }

  resetDefaults(): GameSettings {
    this.settings = createDefaultSettings();
    this.events.emit('changed', this.getSettings());
    return this.getSettings();
  }
}
