import { EventBus } from '../../game/core/EventBus';
import {
  AudioSettings,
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

  return {
    graphics,
    audio,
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
    };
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
