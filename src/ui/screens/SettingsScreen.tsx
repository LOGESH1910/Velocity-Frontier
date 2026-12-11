import React from 'react';
import { ArrowLeft, Maximize2, RotateCcw } from 'lucide-react';
import {
  DetailLevel,
  GameSettings,
  ParticleDensity,
  QualityPreset,
  ReflectionMode,
  ShadowQuality,
  WeatherPresetId,
} from '../../game/core/types';
import { WEATHER_CATALOG } from '../../game/rendering/GraphicsQualityManager';

interface SettingsScreenProps {
  settings: GameSettings;
  onApplyPreset: (preset: QualityPreset) => void;
  onUpdateSettings: (patch: {
    graphics?: Partial<GameSettings['graphics']>;
    audio?: Partial<GameSettings['audio']>;
    showcaseAtmosphere?: 'sunset' | 'night';
    weatherPreset?: WeatherPresetId;
    cameraAutoOrbit?: boolean;
  }) => void;
  onResetDefaults: () => void;
  onBack: () => void;
  onHoverSound: () => void;
}

const PRESETS: QualityPreset[] = ['LOW', 'MEDIUM', 'HIGH', 'ULTRA'];

export const SettingsScreen: React.FC<SettingsScreenProps> = ({
  settings,
  onApplyPreset,
  onUpdateSettings,
  onResetDefaults,
  onBack,
  onHoverSound,
}) => {
  const { graphics, audio } = settings;

  const requestFullscreen = () => {
    try {
      if (!document.fullscreenElement) {
        void document.documentElement.requestFullscreen?.();
      } else {
        void document.exitFullscreen?.();
      }
    } catch {
      // Ignore fullscreen denial inside embedded preview frames
    }
  };

  return (
    <div
      data-testid="screen-settings"
      className="fixed inset-0 z-30 flex items-stretch justify-start p-4 sm:p-8 pointer-events-none"
    >
      <div className="pointer-events-auto w-full max-w-[660px] max-h-full flex flex-col bg-[#0B0F17]/94 border border-white/14 rounded-sm overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-white/10">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onMouseEnter={onHoverSound}
              onClick={onBack}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold uppercase tracking-wider bg-[#141B27] border border-white/12 text-[#F4F6FA] hover:border-[#00E5FF] cursor-pointer rounded-sm whitespace-nowrap"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back</span>
            </button>
            <div>
              <h2 className="font-display text-lg sm:text-xl font-bold uppercase tracking-wider text-[#F4F6FA]">
                Graphics &amp; System Settings
              </h2>
              <p className="text-xs text-[#C8D1DE]/75">
                Live WebGL quality scaling, audio mixer, and showcase environment
              </p>
            </div>
          </div>

          <button
            type="button"
            onMouseEnter={onHoverSound}
            onClick={onResetDefaults}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold uppercase tracking-wider bg-[#141B27] border border-white/12 text-[#C8D1DE] hover:text-[#F4F6FA] hover:border-white/30 cursor-pointer rounded-sm whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Defaults</span>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto vf-scroll p-5 space-y-6">
          {/* Quality Preset */}
          <section>
            <div className="flex items-center justify-between mb-2.5">
              <h3 className="text-xs font-semibold uppercase tracking-[0.2em] text-[#C8D1DE]/80">
                Graphics Preset
              </h3>
              <span className="font-mono-nums text-xs text-[#00E5FF]">
                Active: {graphics.preset}
              </span>
            </div>
            <div className="grid grid-cols-4 gap-2">
              {PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  data-testid={`preset-${preset}`}
                  onMouseEnter={onHoverSound}
                  onClick={() => onApplyPreset(preset)}
                  className={`py-2.5 px-3 font-display text-xs sm:text-sm font-bold uppercase tracking-wider border rounded-sm cursor-pointer whitespace-nowrap transition-colors ${
                    graphics.preset === preset
                      ? 'bg-[#00E5FF] text-[#080B10] border-[#00E5FF]'
                      : 'bg-[#101621] text-[#C8D1DE] border-white/12 hover:border-white/30'
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>
          </section>

          {/* Granular Graphics Controls */}
          <section className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="p-3 bg-[#101621] border border-white/10 rounded-sm">
              <label className="block text-xs font-semibold text-[#F4F6FA] mb-2">
                Render Resolution
              </label>
              <select
                value={graphics.renderResolution}
                onChange={(e) =>
                  onUpdateSettings({ graphics: { renderResolution: Number(e.target.value) } })
                }
                className="w-full px-2.5 py-2 text-xs bg-[#080B10] border border-white/15 text-[#F4F6FA] rounded-sm"
              >
                <option value={0.65}>0.65x (Performance)</option>
                <option value={0.85}>0.85x (Balanced)</option>
                <option value={1}>1.0x (Native)</option>
                <option value={1.25}>1.25x (Supersampled)</option>
              </select>
            </div>

            <div className="p-3 bg-[#101621] border border-white/10 rounded-sm">
              <label className="block text-xs font-semibold text-[#F4F6FA] mb-2">
                Shadow Quality
              </label>
              <select
                value={graphics.shadows}
                onChange={(e) =>
                  onUpdateSettings({ graphics: { shadows: e.target.value as ShadowQuality } })
                }
                className="w-full px-2.5 py-2 text-xs bg-[#080B10] border border-white/15 text-[#F4F6FA] rounded-sm"
              >
                <option value="off">Off</option>
                <option value="low">Low (512)</option>
                <option value="medium">Medium (1024)</option>
                <option value="high">High (2048)</option>
              </select>
            </div>

            <div className="p-3 bg-[#101621] border border-white/10 rounded-sm">
              <label className="block text-xs font-semibold text-[#F4F6FA] mb-2">
                Reflections (IBL)
              </label>
              <select
                value={graphics.reflections}
                onChange={(e) =>
                  onUpdateSettings({ graphics: { reflections: e.target.value as ReflectionMode } })
                }
                className="w-full px-2.5 py-2 text-xs bg-[#080B10] border border-white/15 text-[#F4F6FA] rounded-sm"
              >
                <option value="off">Minimal</option>
                <option value="environment">Environment Map</option>
                <option value="studio_enhanced">Studio Enhanced</option>
              </select>
            </div>

            <div className="p-3 bg-[#101621] border border-white/10 rounded-sm">
              <label className="block text-xs font-semibold text-[#F4F6FA] mb-2">
                Particle Density
              </label>
              <select
                value={graphics.particles}
                onChange={(e) =>
                  onUpdateSettings({ graphics: { particles: e.target.value as ParticleDensity } })
                }
                className="w-full px-2.5 py-2 text-xs bg-[#080B10] border border-white/15 text-[#F4F6FA] rounded-sm"
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
              </select>
            </div>

            <div className="p-3 bg-[#101621] border border-white/10 rounded-sm">
              <label className="block text-xs font-semibold text-[#F4F6FA] mb-2">
                Environment Detail
              </label>
              <select
                value={graphics.environmentDetail}
                onChange={(e) =>
                  onUpdateSettings({
                    graphics: { environmentDetail: e.target.value as DetailLevel },
                  })
                }
                className="w-full px-2.5 py-2 text-xs bg-[#080B10] border border-white/15 text-[#F4F6FA] rounded-sm"
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
              </select>
            </div>

            <div className="p-3 bg-[#101621] border border-white/10 rounded-sm flex items-center justify-between">
              <div>
                <div className="text-xs font-semibold text-[#F4F6FA]">Post-Processing Bloom</div>
                <div className="text-[11px] text-[#C8D1DE]/70">HDR headlight &amp; neon glow</div>
              </div>
              <button
                type="button"
                onMouseEnter={onHoverSound}
                onClick={() =>
                  onUpdateSettings({ graphics: { postProcessing: !graphics.postProcessing } })
                }
                className={`px-3 py-1.5 text-xs font-bold uppercase rounded-sm cursor-pointer ${
                  graphics.postProcessing
                    ? 'bg-[#00E5FF] text-[#080B10]'
                    : 'bg-[#172232] text-[#C8D1DE] border border-white/15'
                }`}
              >
                {graphics.postProcessing ? 'On' : 'Off'}
              </button>
            </div>
          </section>

          {/* Showcase & Camera */}
          <section className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="p-3 bg-[#101621] border border-white/10 rounded-sm">
              <label className="block text-[11px] text-[#C8D1DE]/70 uppercase mb-1.5">
                Weather &amp; Lighting
              </label>
              <select
                data-testid="settings-weather-select"
                value={settings.weatherPreset}
                onChange={(e) =>
                  onUpdateSettings({ weatherPreset: e.target.value as WeatherPresetId })
                }
                className="w-full px-2.5 py-1.5 text-xs font-semibold bg-[#080B10] border border-white/15 text-[#00E5FF] rounded-sm"
              >
                {WEATHER_CATALOG.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.label}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onMouseEnter={onHoverSound}
              onClick={() =>
                onUpdateSettings({ cameraAutoOrbit: !settings.cameraAutoOrbit })
              }
              className="p-3 bg-[#101621] border border-white/10 hover:border-[#00E5FF]/60 rounded-sm text-left cursor-pointer"
            >
              <div className="text-[11px] text-[#C8D1DE]/70 uppercase">Camera Auto-Drift</div>
              <div className="text-xs font-bold uppercase text-[#00E5FF] mt-0.5">
                {settings.cameraAutoOrbit ? 'Enabled' : 'Manual'}
              </div>
            </button>

            <button
              type="button"
              onMouseEnter={onHoverSound}
              onClick={requestFullscreen}
              className="p-3 bg-[#101621] border border-white/10 hover:border-[#00E5FF]/60 rounded-sm text-left cursor-pointer flex items-center justify-between"
            >
              <div>
                <div className="text-[11px] text-[#C8D1DE]/70 uppercase">Display</div>
                <div className="text-xs font-bold uppercase text-[#F4F6FA] mt-0.5">Fullscreen</div>
              </div>
              <Maximize2 className="w-4 h-4 text-[#00E5FF]" />
            </button>
          </section>

          {/* Audio Mixer */}
          <section className="p-4 bg-[#101621] border border-white/10 rounded-sm space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold uppercase tracking-[0.2em] text-[#C8D1DE]/80">
                Audio Mixer
              </h3>
              <button
                type="button"
                onMouseEnter={onHoverSound}
                onClick={() => onUpdateSettings({ audio: { muted: !audio.muted } })}
                className={`px-3 py-1 text-xs font-bold uppercase rounded-sm cursor-pointer ${
                  audio.muted
                    ? 'bg-[#FF6A2B] text-[#080B10]'
                    : 'bg-[#172232] text-[#00E5FF] border border-[#00E5FF]/40'
                }`}
              >
                {audio.muted ? 'Muted' : 'Audio Active'}
              </button>
            </div>

            {(
              [
                { key: 'masterVolume', label: 'Master Volume', val: audio.masterVolume },
                { key: 'sfxVolume', label: 'UI & SFX Volume', val: audio.sfxVolume },
                { key: 'ambienceVolume', label: 'Coastal Ambience', val: audio.ambienceVolume },
              ] as const
            ).map((slider) => (
              <div key={slider.key} className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="text-[#C8D1DE]">{slider.label}</span>
                  <span className="font-mono-nums text-[#F4F6FA]">
                    {Math.round(slider.val * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={slider.val}
                  onChange={(e) =>
                    onUpdateSettings({ audio: { [slider.key]: Number(e.target.value) } })
                  }
                  className="w-full accent-[#00E5FF] cursor-pointer"
                />
              </div>
            ))}
          </section>
        </div>
      </div>
    </div>
  );
};
