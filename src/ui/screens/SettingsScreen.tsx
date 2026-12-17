import React, { useEffect, useState } from 'react';
import { ArrowLeft, Gamepad2, Gauge, Maximize2, RotateCcw, Sliders } from 'lucide-react';
import {
  ControlBindings,
  DetailLevel,
  DrivingAssistsConfig,
  DrivingPresetId,
  DrivingSettings,
  GameSettings,
  MobileControlLayout,
  ParticleDensity,
  QualityPreset,
  ReflectionMode,
  ShadowQuality,
  SpeedUnit,
  TransmissionMode,
  WeatherPresetId,
} from '../../game/core/types';
import { WEATHER_CATALOG } from '../../game/rendering/GraphicsQualityManager';

interface SettingsScreenProps {
  settings: GameSettings;
  onApplyPreset: (preset: QualityPreset) => void;
  onApplyDrivingPreset: (preset: Exclude<DrivingPresetId, 'custom'>) => void;
  onResetControls: () => void;
  onUpdateSettings: (patch: {
    graphics?: Partial<GameSettings['graphics']>;
    audio?: Partial<GameSettings['audio']>;
    driving?: Partial<Omit<DrivingSettings, 'assists'>> & { assists?: Partial<DrivingAssistsConfig> };
    controls?: Partial<ControlBindings>;
    showcaseAtmosphere?: 'sunset' | 'night';
    weatherPreset?: WeatherPresetId;
    cameraAutoOrbit?: boolean;
  }) => void;
  onResetDefaults: () => void;
  onBack: () => void;
  onHoverSound: () => void;
}

const PRESETS: QualityPreset[] = ['LOW', 'MEDIUM', 'HIGH', 'ULTRA'];
const DRIVING_PRESETS: { id: Exclude<DrivingPresetId, 'custom'>; label: string; desc: string }[] = [
  { id: 'arcade', label: 'Arcade', desc: 'Forgiving grip, full assists, easy drift & power-ups' },
  { id: 'sport', label: 'Sport', desc: 'Balanced traction, responsive throttle & ABS/TCS' },
  { id: 'simulation', label: 'Simulation', desc: 'No assists, realistic slip & threshold braking' },
];

type SettingsTab = 'driving' | 'controls' | 'graphics';

type BindActionKey = Exclude<keyof ControlBindings, 'gamepadDeadzone'>;

const BIND_ROWS: { key: BindActionKey; label: string }[] = [
  { key: 'accelerate', label: 'Accelerator' },
  { key: 'brake', label: 'Brake' },
  { key: 'steerLeft', label: 'Steer Left' },
  { key: 'steerRight', label: 'Steer Right' },
  { key: 'handbrake', label: 'Handbrake / Drift' },
  { key: 'gearUp', label: 'Gear Up (Manual)' },
  { key: 'gearDown', label: 'Gear Down / Reverse' },
  { key: 'camera', label: 'Cycle Camera' },
  { key: 'pause', label: 'Pause Menu' },
];

function formatKeyCode(code: string): string {
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Arrow')) return code.slice(5) + ' Arrow';
  if (code === 'Space') return 'Spacebar';
  return code;
}

export const SettingsScreen: React.FC<SettingsScreenProps> = ({
  settings,
  onApplyPreset,
  onApplyDrivingPreset,
  onResetControls,
  onUpdateSettings,
  onResetDefaults,
  onBack,
  onHoverSound,
}) => {
  const [activeTab, setActiveTab] = useState<SettingsTab>('driving');
  const [rebindingAction, setRebindingAction] = useState<BindActionKey | null>(null);
  const { graphics, audio, driving, controls } = settings;

  useEffect(() => {
    if (!rebindingAction) return;
    const onKeyDown = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.code === 'Escape' && rebindingAction !== 'pause') {
        setRebindingAction(null);
        return;
      }
      const existing = controls[rebindingAction];
      const nextKeys = existing.length > 1 ? [e.code, existing[1]] : [e.code];
      onUpdateSettings({
        controls: { [rebindingAction]: Array.from(new Set(nextKeys)) },
      });
      setRebindingAction(null);
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [rebindingAction, controls, onUpdateSettings]);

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
      className="fixed inset-0 z-30 flex items-stretch justify-start p-3 sm:p-8 pointer-events-none"
    >
      <div className="pointer-events-auto w-full max-w-[700px] max-h-full flex flex-col bg-[#0B0F17]/95 border border-white/14 rounded-sm overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-4 sm:px-5 py-3.5 border-b border-white/10">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onMouseEnter={onHoverSound}
              onClick={onBack}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold uppercase tracking-wider bg-[#141B27] border border-white/12 text-[#F4F6FA] hover:border-[#00E5FF] cursor-pointer rounded-sm whitespace-nowrap"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back</span>
            </button>
            <div className="min-w-0">
              <h2 className="font-display text-base sm:text-xl font-bold uppercase tracking-wider text-[#F4F6FA] truncate">
                Driving &amp; System Settings
              </h2>
              <p className="text-[11px] sm:text-xs text-[#C8D1DE]/75 truncate">
                Handling calibration, assists, input mappings, and WebGL quality
              </p>
            </div>
          </div>

          <button
            type="button"
            onMouseEnter={onHoverSound}
            onClick={onResetDefaults}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold uppercase tracking-wider bg-[#141B27] border border-white/12 text-[#C8D1DE] hover:text-[#F4F6FA] hover:border-white/30 cursor-pointer rounded-sm whitespace-nowrap shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Defaults</span>
          </button>
        </div>

        {/* Category Tabs */}
        <div className="grid grid-cols-3 gap-1 p-2 bg-[#080B10] border-b border-white/10">
          {(
            [
              { id: 'driving', label: 'Driving & Assists', icon: <Gauge className="w-3.5 h-3.5" /> },
              { id: 'controls', label: 'Controls & Layout', icon: <Gamepad2 className="w-3.5 h-3.5" /> },
              { id: 'graphics', label: 'Graphics & Audio', icon: <Sliders className="w-3.5 h-3.5" /> },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              data-testid={`settings-tab-${tab.id}`}
              onMouseEnter={onHoverSound}
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center justify-center gap-1.5 py-2 px-2 text-[11px] sm:text-xs font-display font-bold uppercase tracking-wider rounded-xs cursor-pointer transition-colors ${
                activeTab === tab.id
                  ? 'bg-[#00E5FF] text-[#080B10]'
                  : 'bg-[#121721] text-[#C8D1DE] hover:text-[#F4F6FA]'
              }`}
            >
              {tab.icon}
              <span className="truncate">{tab.label}</span>
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto vf-scroll p-4 sm:p-5 space-y-5">
          {activeTab === 'driving' && (
            <>
              {/* Driving Preset */}
              <section>
                <div className="flex items-center justify-between mb-2">
                  <h3 className="text-xs font-semibold uppercase tracking-[0.2em] text-[#C8D1DE]/80">
                    Driving Handling Preset
                  </h3>
                  <span className="font-mono-nums text-xs uppercase text-[#00E5FF]">
                    {driving.drivingPreset}
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {DRIVING_PRESETS.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      data-testid={`driving-preset-${p.id}`}
                      onMouseEnter={onHoverSound}
                      onClick={() => onApplyDrivingPreset(p.id)}
                      className={`p-3 text-left border rounded-sm cursor-pointer transition-colors ${
                        driving.drivingPreset === p.id
                          ? 'bg-[#132333] border-[#00E5FF] text-[#F4F6FA]'
                          : 'bg-[#101621] border-white/12 text-[#C8D1DE] hover:border-white/30'
                      }`}
                    >
                      <div className="font-display text-sm font-bold uppercase text-[#00E5FF]">
                        {p.label}
                      </div>
                      <div className="text-[11px] text-[#C8D1DE]/75 mt-0.5">{p.desc}</div>
                    </button>
                  ))}
                </div>
              </section>

              {/* Accessibility: Camera Shake & Reduced VFX */}
              <section className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() =>
                    onUpdateSettings({
                      driving: { cameraShakeEnabled: !(driving.cameraShakeEnabled ?? true) },
                    })
                  }
                  className="p-3 bg-[#101621] border border-white/10 rounded-sm flex items-center justify-between text-xs cursor-pointer"
                >
                  <span className="font-semibold text-[#F4F6FA]">Camera Impact Shake</span>
                  <span className="font-bold text-[#00E5FF]">
                    {(driving.cameraShakeEnabled ?? true) ? 'ON' : 'OFF'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateSettings({
                      driving: { reducedVfx: !(driving.reducedVfx ?? false) },
                    })
                  }
                  className="p-3 bg-[#101621] border border-white/10 rounded-sm flex items-center justify-between text-xs cursor-pointer"
                >
                  <span className="font-semibold text-[#F4F6FA]">Reduced Visual Effects</span>
                  <span className="font-bold text-[#00E5FF]">
                    {(driving.reducedVfx ?? false) ? 'ON' : 'OFF'}
                  </span>
                </button>
              </section>

              {/* Transmission & Speed Unit */}
              <section className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-3 bg-[#101621] border border-white/10 rounded-sm">
                  <div className="text-xs font-semibold text-[#F4F6FA] mb-2">Transmission Mode</div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {(['automatic', 'manual'] as TransmissionMode[]).map((mode) => (
                      <button
                        key={mode}
                        type="button"
                        data-testid={`transmission-${mode}`}
                        onClick={() => onUpdateSettings({ driving: { transmission: mode } })}
                        className={`py-2 text-xs font-display font-bold uppercase rounded-xs border cursor-pointer ${
                          driving.transmission === mode
                            ? 'bg-[#00E5FF] text-[#080B10] border-[#00E5FF]'
                            : 'bg-[#080B10] text-[#C8D1DE] border-white/12'
                        }`}
                      >
                        {mode}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="p-3 bg-[#101621] border border-white/10 rounded-sm">
                  <div className="text-xs font-semibold text-[#F4F6FA] mb-2">Speedometer Unit</div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {(['kmh', 'mph'] as SpeedUnit[]).map((unit) => (
                      <button
                        key={unit}
                        type="button"
                        data-testid={`speed-unit-${unit}`}
                        onClick={() => onUpdateSettings({ driving: { speedUnit: unit } })}
                        className={`py-2 text-xs font-display font-bold uppercase rounded-xs border cursor-pointer ${
                          driving.speedUnit === unit
                            ? 'bg-[#00E5FF] text-[#080B10] border-[#00E5FF]'
                            : 'bg-[#080B10] text-[#C8D1DE] border-white/12'
                        }`}
                      >
                        {unit === 'kmh' ? 'KM/H' : 'MPH'}
                      </button>
                    ))}
                  </div>
                </div>
              </section>

              {/* Sensitivity Calibration */}
              <section className="p-4 bg-[#101621] border border-white/10 rounded-sm space-y-3">
                <h3 className="text-xs font-semibold uppercase tracking-[0.2em] text-[#C8D1DE]/80">
                  Pedal &amp; Steering Response
                </h3>
                {(
                  [
                    { key: 'throttleSensitivity', label: 'Throttle Sensitivity', val: driving.throttleSensitivity },
                    { key: 'brakeSensitivity', label: 'Brake Sensitivity', val: driving.brakeSensitivity },
                    { key: 'steeringSensitivity', label: 'Steering Sensitivity', val: driving.steeringSensitivity },
                  ] as const
                ).map((s) => (
                  <div key={s.key} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="text-[#C8D1DE]">{s.label}</span>
                      <span className="font-mono-nums text-[#00E5FF]">{Math.round(s.val * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min={0.4}
                      max={1.6}
                      step={0.05}
                      value={s.val}
                      onChange={(e) =>
                        onUpdateSettings({ driving: { [s.key]: Number(e.target.value) } })
                      }
                      className="w-full accent-[#00E5FF] cursor-pointer"
                    />
                  </div>
                ))}
              </section>

              {/* Individual Driving Assists */}
              <section className="space-y-2.5">
                <h3 className="text-xs font-semibold uppercase tracking-[0.2em] text-[#C8D1DE]/80">
                  Electronic Driving Assists
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {(
                    [
                      {
                        key: 'abs',
                        label: 'ABS (Anti-Lock Braking)',
                        desc: 'Prevents wheel lockup & preserves steering under hard braking',
                      },
                      {
                        key: 'tractionControl',
                        label: 'Traction Control (TCS)',
                        desc: 'Limits excessive wheelspin on corner exits & wet surfaces',
                      },
                      {
                        key: 'stabilityControl',
                        label: 'Stability Control (ESC)',
                        desc: 'Dampens spinouts during extreme oversteer slides',
                      },
                      {
                        key: 'steeringAssist',
                        label: 'Steering Assist',
                        desc: 'Subtle countersteer smoothing during high-speed slides',
                      },
                      {
                        key: 'racingLineAssist',
                        label: 'Racing Line Assist',
                        desc: 'Displays apex line & corner braking zone markers on track',
                      },
                    ] as const
                  ).map((item) => {
                    const active = driving.assists[item.key];
                    return (
                      <button
                        key={item.key}
                        type="button"
                        data-testid={`assist-toggle-${item.key}`}
                        onClick={() =>
                          onUpdateSettings({ driving: { assists: { [item.key]: !active } } })
                        }
                        className={`p-3 text-left border rounded-sm cursor-pointer flex items-center justify-between gap-3 ${
                          active
                            ? 'bg-[#10202C] border-[#00E5FF]/60'
                            : 'bg-[#101621] border-white/10'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-[#F4F6FA]">{item.label}</div>
                          <div className="text-[11px] text-[#C8D1DE]/70 mt-0.5">{item.desc}</div>
                        </div>
                        <span
                          className={`px-2.5 py-1 text-[10px] font-bold uppercase rounded-xs shrink-0 ${
                            active
                              ? 'bg-[#00E5FF] text-[#080B10]'
                              : 'bg-[#172232] text-[#C8D1DE]/70'
                          }`}
                        >
                          {active ? 'ON' : 'OFF'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </section>
            </>
          )}

          {activeTab === 'controls' && (
            <>
              {/* Mobile Layout Selector */}
              <section className="p-4 bg-[#101621] border border-white/10 rounded-sm space-y-2.5">
                <h3 className="text-xs font-semibold uppercase tracking-[0.2em] text-[#C8D1DE]/80">
                  Touch / Mobile Control Layout
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {(
                    [
                      {
                        id: 'pedals_arrows',
                        label: 'Pedals + Steer Arrows',
                        desc: 'Progressive Gas/Brake pedals with Left/Right pads',
                      },
                      {
                        id: 'pedals_wheel',
                        label: 'Pedals + Steering Wheel',
                        desc: 'Progressive pedals with rotatable analog touch wheel',
                      },
                    ] as { id: MobileControlLayout; label: string; desc: string }[]
                  ).map((lay) => (
                    <button
                      key={lay.id}
                      type="button"
                      data-testid={`mobile-layout-${lay.id}`}
                      onClick={() => onUpdateSettings({ driving: { mobileLayout: lay.id } })}
                      className={`p-3 text-left border rounded-sm cursor-pointer ${
                        driving.mobileLayout === lay.id
                          ? 'bg-[#132333] border-[#00E5FF] text-[#F4F6FA]'
                          : 'bg-[#080B10] border-white/12 text-[#C8D1DE]'
                      }`}
                    >
                      <div className="text-xs font-display font-bold uppercase text-[#00E5FF]">
                        {lay.label}
                      </div>
                      <div className="text-[11px] text-[#C8D1DE]/75 mt-0.5">{lay.desc}</div>
                    </button>
                  ))}
                </div>
              </section>

              {/* Accessibility: Camera Shake & Reduced VFX */}
              <section className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() =>
                    onUpdateSettings({
                      driving: { cameraShakeEnabled: !(driving.cameraShakeEnabled ?? true) },
                    })
                  }
                  className="p-3 bg-[#101621] border border-white/10 rounded-sm flex items-center justify-between text-xs cursor-pointer"
                >
                  <span className="font-semibold text-[#F4F6FA]">Camera Impact Shake</span>
                  <span className="font-bold text-[#00E5FF]">
                    {(driving.cameraShakeEnabled ?? true) ? 'ON' : 'OFF'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateSettings({
                      driving: { reducedVfx: !(driving.reducedVfx ?? false) },
                    })
                  }
                  className="p-3 bg-[#101621] border border-white/10 rounded-sm flex items-center justify-between text-xs cursor-pointer"
                >
                  <span className="font-semibold text-[#F4F6FA]">Reduced Visual Effects</span>
                  <span className="font-bold text-[#00E5FF]">
                    {(driving.reducedVfx ?? false) ? 'ON' : 'OFF'}
                  </span>
                </button>
              </section>

              {/* Keyboard Mappings */}
              <section className="p-4 bg-[#101621] border border-white/10 rounded-sm space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xs font-semibold uppercase tracking-[0.2em] text-[#C8D1DE]/80">
                    Keyboard Mappings (Click to Rebind)
                  </h3>
                  <button
                    type="button"
                    onClick={onResetControls}
                    className="text-[11px] font-semibold uppercase text-[#00E5FF] hover:underline cursor-pointer"
                  >
                    Reset Keys
                  </button>
                </div>

                <div className="divide-y divide-white/8">
                  {BIND_ROWS.map((row) => {
                    const isListening = rebindingAction === row.key;
                    const codes = controls[row.key];
                    return (
                      <div
                        key={row.key}
                        className="flex items-center justify-between gap-3 py-2 text-xs"
                      >
                        <span className="text-[#F4F6FA]">{row.label}</span>
                        <button
                          type="button"
                          onClick={() => setRebindingAction(isListening ? null : row.key)}
                          className={`px-3 py-1.5 font-mono-nums text-[11px] rounded-xs border cursor-pointer ${
                            isListening
                              ? 'bg-[#F5B942] text-[#080B10] border-[#F5B942] animate-pulse font-bold'
                              : 'bg-[#080B10] text-[#00E5FF] border-white/15 hover:border-[#00E5FF]'
                          }`}
                        >
                          {isListening
                            ? 'Press any key...'
                            : codes.map(formatKeyCode).join(' / ')}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </section>

              {/* Gamepad Deadzone */}
              <section className="p-4 bg-[#101621] border border-white/10 rounded-sm space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-[#F4F6FA]">Controller Stick Deadzone</span>
                  <span className="font-mono-nums text-[#00E5FF]">
                    {Math.round(controls.gamepadDeadzone * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0.04}
                  max={0.35}
                  step={0.02}
                  value={controls.gamepadDeadzone}
                  onChange={(e) =>
                    onUpdateSettings({ controls: { gamepadDeadzone: Number(e.target.value) } })
                  }
                  className="w-full accent-[#00E5FF] cursor-pointer"
                />
                <p className="text-[11px] text-[#C8D1DE]/70">
                  Analog triggers (RT/LT) control progressive throttle &amp; brake; Left stick steers; A/B Handbrake; LB/RB Shift Gears.
                </p>
              </section>
            </>
          )}

          {activeTab === 'graphics' && (
            <>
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

              {/* Accessibility: Camera Shake & Reduced VFX */}
              <section className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() =>
                    onUpdateSettings({
                      driving: { cameraShakeEnabled: !(driving.cameraShakeEnabled ?? true) },
                    })
                  }
                  className="p-3 bg-[#101621] border border-white/10 rounded-sm flex items-center justify-between text-xs cursor-pointer"
                >
                  <span className="font-semibold text-[#F4F6FA]">Camera Impact Shake</span>
                  <span className="font-bold text-[#00E5FF]">
                    {(driving.cameraShakeEnabled ?? true) ? 'ON' : 'OFF'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateSettings({
                      driving: { reducedVfx: !(driving.reducedVfx ?? false) },
                    })
                  }
                  className="p-3 bg-[#101621] border border-white/10 rounded-sm flex items-center justify-between text-xs cursor-pointer"
                >
                  <span className="font-semibold text-[#F4F6FA]">Reduced Visual Effects</span>
                  <span className="font-bold text-[#00E5FF]">
                    {(driving.reducedVfx ?? false) ? 'ON' : 'OFF'}
                  </span>
                </button>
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
            </>
          )}
        </div>
      </div>
    </div>
  );
};
