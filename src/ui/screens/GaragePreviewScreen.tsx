import React, { useState } from 'react';
import {
  ArrowLeft,
  Camera,
  Paintbrush,
  Play,
  ShieldAlert,
  Sliders,
  Sparkles,
  Wrench,
  Zap,
} from 'lucide-react';
import { SHOWCASE_PAINT_SWATCHES } from '../../customization/CustomizationTypes';
import {
  BodyKitStyle,
  PaintFinish,
  PlayerProfile,
  ShowcaseCameraPreset,
  SpoilerStyle,
  StripeStyle,
  VehicleCustomization,
  VehicleTuningSetup,
} from '../../game/core/types';
import { getVehicleById } from '../../game/vehicles/vehicleCatalog';
import {
  computeEffectiveVehicleStats,
  computeRepairCost,
  createDefaultDamageState,
  createDefaultTuningSetup,
  createDefaultUpgrades,
  getOverallCondition,
  getUpgradeCost,
  UPGRADE_PARTS,
  UpgradePartKey,
} from '../../game/vehicles/VehicleUpgrades';
import { GarageWorkshopZone } from '../../game/environments/CoastalShowcaseEnv';
import { GARAGE_CAMERA_PRESETS } from '../../garage/GarageManager';

interface GaragePreviewScreenProps {
  mode: 'garage' | 'customization';
  profile: PlayerProfile;
  cameraPreset: ShowcaseCameraPreset['id'];
  onSelectCameraPreset: (preset: ShowcaseCameraPreset['id']) => void;
  onSelectWorkshopZone?: (zone: GarageWorkshopZone) => void;
  onUpdateCustomization: (patch: Partial<VehicleCustomization>) => void;
  onPurchaseUpgrade?: (part: UpgradePartKey) => void;
  onUpdateTuning?: (patch: Partial<VehicleTuningSetup>) => void;
  onRepairVehicle?: () => void;
  onTestDrive?: () => void;
  onBack: () => void;
  onHoverSound: () => void;
}

const WHEEL_COLORS = [
  { name: 'Forged Silver', hex: '#C8D1DE' },
  { name: 'Satin Obsidian', hex: '#141923' },
  { name: 'Brushed Gold', hex: '#D4A548' },
  { name: 'Electric Cyan', hex: '#00E5FF' },
];

const CALIPER_COLORS = [
  { name: 'Racing Orange', hex: '#FF6A2B' },
  { name: 'Electric Cyan', hex: '#00E5FF' },
  { name: 'Sunset Gold', hex: '#F5B942' },
  { name: 'Emerald', hex: '#10B981' },
];

type GarageTab = 'paint' | 'upgrades' | 'tuning' | 'damage';

export const GaragePreviewScreen: React.FC<GaragePreviewScreenProps> = ({
  mode,
  profile,
  cameraPreset,
  onSelectCameraPreset,
  onSelectWorkshopZone,
  onUpdateCustomization,
  onPurchaseUpgrade,
  onUpdateTuning,
  onRepairVehicle,
  onTestDrive,
  onBack,
  onHoverSound,
}) => {
  const [activeTab, setActiveTab] = useState<GarageTab>('paint');
  const activeSpec = getVehicleById(profile.selectedVehicle);
  const custom = profile.customizations[profile.selectedVehicle];
  const upgrades = profile.vehicleUpgrades?.[profile.selectedVehicle] ?? createDefaultUpgrades();
  const tuning = profile.vehicleTuning?.[profile.selectedVehicle] ?? createDefaultTuningSetup();
  const damage = profile.vehicleDamage?.[profile.selectedVehicle] ?? createDefaultDamageState();

  const effectiveStats = computeEffectiveVehicleStats(activeSpec, upgrades, damage);
  const overallCondition = getOverallCondition(damage);
  const repairCost = computeRepairCost(damage);

  return (
    <div
      data-testid={`screen-${mode}`}
      className="fixed inset-0 z-30 flex flex-col justify-between p-3 sm:p-8 pointer-events-none"
    >
      {/* Left Workshop Drawer */}
      <div className="pointer-events-auto w-full max-w-[420px] max-h-[calc(100vh-120px)] flex flex-col bg-[#0B0F17]/95 border border-white/14 rounded-sm overflow-hidden shadow-2xl">
        <div className="flex items-center justify-between gap-3 px-4 py-3.5 border-b border-white/10">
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
              <h2 className="font-display text-base sm:text-lg font-bold uppercase tracking-wider text-[#F4F6FA] truncate">
                {mode === 'garage' ? 'Workshop & Garage' : 'Paint & Styling'}
              </h2>
              <p className="text-[11px] text-[#00E5FF] font-semibold uppercase tracking-wider truncate">
                {activeSpec.name} · {profile.credits.toLocaleString()} CR
              </p>
            </div>
          </div>

          {onTestDrive && (
            <button
              type="button"
              data-testid="garage-test-drive-btn"
              onMouseEnter={onHoverSound}
              onClick={onTestDrive}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-display font-bold uppercase bg-[#00E5FF] text-[#080B10] hover:bg-[#49EEFF] rounded-sm cursor-pointer shrink-0"
            >
              <Play className="w-3 h-3 fill-current" />
              <span>Test</span>
            </button>
          )}
        </div>

        {/* Workshop Tabs */}
        <div className="grid grid-cols-4 gap-1 p-1.5 bg-[#080B10] border-b border-white/10">
          {(
            [
              { id: 'paint', label: 'Visual', icon: <Paintbrush className="w-3 h-3" /> },
              { id: 'upgrades', label: 'Parts', icon: <Zap className="w-3 h-3" /> },
              { id: 'tuning', label: 'Tune', icon: <Sliders className="w-3 h-3" /> },
              { id: 'damage', label: 'Repair', icon: <Wrench className="w-3 h-3" /> },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              data-testid={`garage-tab-${t.id}`}
              onClick={() => {
                setActiveTab(t.id);
                onSelectWorkshopZone?.(
                  t.id === 'paint'
                    ? 'paint_studio'
                    : t.id === 'damage'
                      ? 'damage_bay'
                      : 'performance_bay',
                );
              }}
              className={`inline-flex items-center justify-center gap-1 py-1.5 text-[10px] font-display font-bold uppercase rounded-xs cursor-pointer ${
                activeTab === t.id
                  ? 'bg-[#00E5FF] text-[#080B10]'
                  : 'bg-[#121721] text-[#C8D1DE] hover:text-[#F4F6FA]'
              }`}
            >
              {t.icon}
              <span>{t.label}</span>
            </button>
          ))}
        </div>

        {/* Compact Live Effective Stat Strip */}
        <div className="grid grid-cols-4 gap-1 px-4 py-2 bg-[#0D131D] border-b border-white/8 text-[10px] font-mono-nums text-center">
          <div>
            <span className="text-[#C8D1DE]/65 block">SPD</span>
            <strong className="text-[#00E5FF]">{effectiveStats.topSpeed}</strong>
          </div>
          <div>
            <span className="text-[#C8D1DE]/65 block">ACC</span>
            <strong className="text-[#00E5FF]">{effectiveStats.acceleration}</strong>
          </div>
          <div>
            <span className="text-[#C8D1DE]/65 block">HND</span>
            <strong className="text-[#00E5FF]">{effectiveStats.handling}</strong>
          </div>
          <div>
            <span className="text-[#C8D1DE]/65 block">BRK</span>
            <strong className="text-[#F5B942]">{effectiveStats.braking ?? 82}</strong>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto vf-scroll p-4 space-y-5">
          {activeTab === 'paint' && (
            <>
              {/* Paint Color */}
              <section>
                <h3 className="text-xs font-semibold uppercase tracking-[0.18em] text-[#C8D1DE]/80 mb-2">
                  Primary Body Paint
                </h3>
                <div className="grid grid-cols-3 gap-2">
                  {SHOWCASE_PAINT_SWATCHES.map((swatch) => {
                    const selected = custom.paintColor.toLowerCase() === swatch.hex.toLowerCase();
                    return (
                      <button
                        key={swatch.id}
                        type="button"
                        data-testid={`paint-${swatch.id}`}
                        onMouseEnter={onHoverSound}
                        onClick={() => onUpdateCustomization({ paintColor: swatch.hex })}
                        className={`p-2 text-left border rounded-sm cursor-pointer transition-all ${
                          selected
                            ? 'bg-[#172232] border-[#00E5FF]'
                            : 'bg-[#101621] border-white/10 hover:border-white/25'
                        }`}
                      >
                        <span
                          className="block w-full h-4 border border-white/15 mb-1 rounded-xs"
                          style={{ backgroundColor: swatch.hex }}
                        />
                        <span className="block text-[10px] font-medium text-[#F4F6FA] truncate">
                          {swatch.name}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* Paint Finish */}
              <section>
                <h3 className="text-xs font-semibold uppercase tracking-[0.18em] text-[#C8D1DE]/80 mb-2">
                  Paint Finish
                </h3>
                <div className="grid grid-cols-4 gap-1.5">
                  {(['metallic', 'satin', 'pearl', 'matte'] as PaintFinish[]).map((finish) => (
                    <button
                      key={finish}
                      type="button"
                      data-testid={`finish-${finish}`}
                      onMouseEnter={onHoverSound}
                      onClick={() => onUpdateCustomization({ finish })}
                      className={`py-2 px-2 text-[11px] font-bold uppercase tracking-wider border rounded-sm cursor-pointer whitespace-nowrap ${
                        custom.finish === finish
                          ? 'bg-[#00E5FF] text-[#080B10] border-[#00E5FF]'
                          : 'bg-[#101621] text-[#C8D1DE] border-white/10 hover:border-white/25'
                      }`}
                    >
                      {finish}
                    </button>
                  ))}
                </div>
              </section>

              {/* Stripes & Two-Tone Secondary Color */}
              <section className="space-y-2.5">
                <h3 className="text-xs font-semibold uppercase tracking-[0.18em] text-[#C8D1DE]/80">
                  Racing Stripes &amp; Accent
                </h3>
                <div className="grid grid-cols-4 gap-1.5">
                  {(
                    [
                      { id: 'none', label: 'Clean' },
                      { id: 'racing', label: 'Center' },
                      { id: 'dual', label: 'Dual' },
                      { id: 'side', label: 'Flank' },
                    ] as { id: StripeStyle; label: string }[]
                  ).map((st) => (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => onUpdateCustomization({ stripeStyle: st.id })}
                      className={`py-1.5 text-[11px] font-bold uppercase border rounded-sm cursor-pointer ${
                        (custom.stripeStyle ?? 'none') === st.id
                          ? 'bg-[#00E5FF] text-[#080B10] border-[#00E5FF]'
                          : 'bg-[#101621] text-[#C8D1DE] border-white/10'
                      }`}
                    >
                      {st.label}
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[11px] text-[#C8D1DE]/75">Accent:</span>
                  {['#00E5FF', '#F5B942', '#FF6A2B', '#F4F6FA', '#10B981', '#9D4EDD'].map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => onUpdateCustomization({ secondaryColor: hex })}
                      className={`w-6 h-6 rounded-xs border cursor-pointer ${
                        (custom.secondaryColor ?? activeSpec.accentColor).toLowerCase() === hex.toLowerCase()
                          ? 'border-white scale-110'
                          : 'border-white/20'
                      }`}
                      style={{ backgroundColor: hex }}
                      aria-label={`Accent color ${hex}`}
                    />
                  ))}
                </div>
              </section>

              {/* Body Kit & Spoiler */}
              <section className="grid grid-cols-2 gap-3">
                <div>
                  <h3 className="text-[11px] font-semibold uppercase text-[#C8D1DE]/80 mb-1.5">
                    Body Kit
                  </h3>
                  <select
                    value={custom.bodyKit ?? 'stock'}
                    onChange={(e) => onUpdateCustomization({ bodyKit: e.target.value as BodyKitStyle })}
                    className="w-full px-2.5 py-2 text-xs bg-[#080B10] border border-white/15 text-[#F4F6FA] rounded-sm"
                  >
                    <option value="stock">Factory Aero</option>
                    <option value="street">Street Splitter</option>
                    <option value="track">Track Aero</option>
                    <option value="widebody">Widebody Kit</option>
                  </select>
                </div>
                <div>
                  <h3 className="text-[11px] font-semibold uppercase text-[#C8D1DE]/80 mb-1.5">
                    Rear Wing
                  </h3>
                  <select
                    value={custom.spoilerStyle ?? 'stock'}
                    onChange={(e) => onUpdateCustomization({ spoilerStyle: e.target.value as SpoilerStyle })}
                    className="w-full px-2.5 py-2 text-xs bg-[#080B10] border border-white/15 text-[#F4F6FA] rounded-sm"
                  >
                    <option value="stock">Active Stock Wing</option>
                    <option value="gt_wing">GT Carbon Wing</option>
                    <option value="ducktail">Ducktail Lip</option>
                    <option value="none">Wingless</option>
                  </select>
                </div>
              </section>

              {/* Wheels & Calipers */}
              <section className="grid grid-cols-2 gap-3">
                <div>
                  <h3 className="text-[11px] font-semibold uppercase text-[#C8D1DE]/80 mb-1.5">
                    Alloy Wheels
                  </h3>
                  <div className="space-y-1">
                    {WHEEL_COLORS.map((w) => (
                      <button
                        key={w.name}
                        type="button"
                        onClick={() => onUpdateCustomization({ wheelColor: w.hex })}
                        className={`w-full flex items-center gap-2 px-2 py-1.5 text-[11px] border rounded-sm cursor-pointer ${
                          custom.wheelColor.toLowerCase() === w.hex.toLowerCase()
                            ? 'bg-[#172232] border-[#00E5FF] text-[#F4F6FA]'
                            : 'bg-[#101621] border-white/10 text-[#C8D1DE]'
                        }`}
                      >
                        <span className="w-3 h-3 border border-white/25" style={{ backgroundColor: w.hex }} />
                        <span className="truncate">{w.name}</span>
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <h3 className="text-[11px] font-semibold uppercase text-[#C8D1DE]/80 mb-1.5">
                    Brake Calipers
                  </h3>
                  <div className="space-y-1">
                    {CALIPER_COLORS.map((c) => (
                      <button
                        key={c.name}
                        type="button"
                        onClick={() => onUpdateCustomization({ caliperColor: c.hex })}
                        className={`w-full flex items-center gap-2 px-2 py-1.5 text-[11px] border rounded-sm cursor-pointer ${
                          custom.caliperColor.toLowerCase() === c.hex.toLowerCase()
                            ? 'bg-[#172232] border-[#00E5FF] text-[#F4F6FA]'
                            : 'bg-[#101621] border-white/10 text-[#C8D1DE]'
                        }`}
                      >
                        <span className="w-3 h-3 border border-white/25" style={{ backgroundColor: c.hex }} />
                        <span className="truncate">{c.name}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </section>

              {/* Window Tint & Underglow */}
              <section className="space-y-2.5">
                <div className="p-3 bg-[#101621] border border-white/10 rounded-sm">
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-[#F4F6FA]">Window Tint</span>
                    <span className="font-mono-nums text-[#00E5FF]">
                      {Math.round((custom.windowTint ?? 0.5) * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.1}
                    value={custom.windowTint ?? 0.5}
                    onChange={(e) => onUpdateCustomization({ windowTint: Number(e.target.value) })}
                    className="w-full accent-[#00E5FF] cursor-pointer"
                  />
                </div>

                <div className="flex items-center justify-between p-3 bg-[#101621] border border-white/10 rounded-sm">
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-[#00E5FF]" />
                    <div>
                      <div className="text-xs font-semibold text-[#F4F6FA]">Chassis Underglow</div>
                      <div className="text-[11px] text-[#C8D1DE]/70">Neon reflection strip</div>
                    </div>
                  </div>
                  <button
                    type="button"
                    data-testid="toggle-underglow"
                    onMouseEnter={onHoverSound}
                    onClick={() => onUpdateCustomization({ underglowEnabled: !custom.underglowEnabled })}
                    className={`px-3 py-1.5 text-xs font-bold uppercase tracking-wider rounded-sm cursor-pointer whitespace-nowrap ${
                      custom.underglowEnabled
                        ? 'bg-[#00E5FF] text-[#080B10]'
                        : 'bg-[#172232] text-[#C8D1DE] border border-white/15'
                    }`}
                  >
                    {custom.underglowEnabled ? 'On' : 'Off'}
                  </button>
                </div>
              </section>
            </>
          )}

          {activeTab === 'upgrades' && (
            <section className="space-y-2.5">
              <div className="text-xs text-[#C8D1DE]/80">
                Install performance components to boost real physics torque, grip, braking, and top speed.
              </div>
              {UPGRADE_PARTS.map((part) => {
                const lvl = upgrades[part.key];
                const maxed = lvl >= 3;
                const cost = getUpgradeCost(part.key, lvl);
                const canAfford = profile.credits >= cost;
                return (
                  <div
                    key={part.key}
                    data-testid={`upgrade-${part.key}`}
                    className="p-3 bg-[#101621] border border-white/10 rounded-sm flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-[#F4F6FA]">{part.label}</span>
                        <span className="font-mono-nums text-[10px] px-1.5 py-0.5 bg-[#080B10] text-[#00E5FF] rounded-xs">
                          STG {lvl}/3
                        </span>
                      </div>
                      <div className="text-[11px] text-[#C8D1DE]/70 mt-0.5">{part.description}</div>
                    </div>

                    <button
                      type="button"
                      disabled={maxed || !canAfford}
                      onClick={() => onPurchaseUpgrade?.(part.key)}
                      className={`px-3 py-1.5 text-[11px] font-mono-nums font-bold uppercase rounded-sm shrink-0 ${
                        maxed
                          ? 'bg-[#10B981]/20 text-[#10B981] border border-[#10B981]/40 cursor-default'
                          : canAfford
                            ? 'bg-[#F5B942] text-[#080B10] hover:bg-[#FFC95E] cursor-pointer'
                            : 'bg-[#141B27] text-[#C8D1DE]/40 border border-white/10 cursor-not-allowed'
                      }`}
                    >
                      {maxed ? 'MAX' : `${cost.toLocaleString()} CR`}
                    </button>
                  </div>
                );
              })}
            </section>
          )}

          {activeTab === 'tuning' && (
            <section className="space-y-3.5">
              <div className="text-xs text-[#C8D1DE]/80">
                Fine-tune chassis geometry and drivetrain ratios. Applied directly to vehicle physics.
              </div>
              {(
                [
                  { key: 'gearRatioScale', label: 'Final Drive (Accel ↔ Top Speed)', min: 0.85, max: 1.15, step: 0.02, val: tuning.gearRatioScale, fmt: (v: number) => `${v.toFixed(2)}x` },
                  { key: 'steerResponse', label: 'Steering Rack Angle', min: 0.8, max: 1.2, step: 0.02, val: tuning.steerResponse, fmt: (v: number) => `${Math.round(v * 100)}%` },
                  { key: 'suspensionStiffness', label: 'Suspension Stiffness', min: 0.8, max: 1.25, step: 0.05, val: tuning.suspensionStiffness, fmt: (v: number) => `${Math.round(v * 100)}%` },
                  { key: 'rideHeightOffset', label: 'Ride Height Offset', min: -0.06, max: 0.08, step: 0.01, val: tuning.rideHeightOffset, fmt: (v: number) => `${v >= 0 ? '+' : ''}${Math.round(v * 100)} cm` },
                  { key: 'brakeBias', label: 'Brake Bias (Front %)', min: 0.4, max: 0.7, step: 0.02, val: tuning.brakeBias, fmt: (v: number) => `${Math.round(v * 100)}% F` },
                  { key: 'downforceLevel', label: 'Aero Downforce Level', min: 0.7, max: 1.35, step: 0.05, val: tuning.downforceLevel, fmt: (v: number) => `${Math.round(v * 100)}%` },
                ] as const
              ).map((sl) => (
                <div key={sl.key} className="p-3 bg-[#101621] border border-white/10 rounded-sm space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="text-[#F4F6FA]">{sl.label}</span>
                    <span className="font-mono-nums text-[#00E5FF]">{sl.fmt(sl.val)}</span>
                  </div>
                  <input
                    type="range"
                    min={sl.min}
                    max={sl.max}
                    step={sl.step}
                    value={sl.val}
                    onChange={(e) => onUpdateTuning?.({ [sl.key]: Number(e.target.value) })}
                    className="w-full accent-[#00E5FF] cursor-pointer"
                  />
                </div>
              ))}
            </section>
          )}

          {activeTab === 'damage' && (
            <section className="space-y-4">
              <div className="p-4 bg-[#101621] border border-white/10 rounded-sm space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <ShieldAlert className={`w-4 h-4 ${overallCondition < 75 ? 'text-[#FF6A2B]' : 'text-[#10B981]'}`} />
                    <span className="font-display text-sm font-bold uppercase text-[#F4F6FA]">
                      Overall Integrity
                    </span>
                  </div>
                  <span className="font-mono-nums text-lg font-bold text-[#00E5FF]">
                    {overallCondition}%
                  </span>
                </div>

                {(
                  [
                    { label: 'Bodywork & Aero', val: damage.body },
                    { label: 'Powertrain & ECU', val: damage.engine },
                    { label: 'Suspension Geometry', val: damage.suspension },
                    { label: 'Tire Tread & Carcass', val: damage.tires },
                  ] as const
                ).map((d) => (
                  <div key={d.label}>
                    <div className="flex justify-between text-[11px] mb-1">
                      <span className="text-[#C8D1DE]">{d.label}</span>
                      <span className="font-mono-nums text-[#F4F6FA]">{d.val}%</span>
                    </div>
                    <div className="h-1.5 bg-[#080B10] overflow-hidden">
                      <div
                        className={`h-full ${d.val < 60 ? 'bg-[#FF6A2B]' : d.val < 85 ? 'bg-[#F5B942]' : 'bg-[#10B981]'}`}
                        style={{ width: `${d.val}%` }}
                      />
                    </div>
                  </div>
                ))}

                <button
                  type="button"
                  data-testid="garage-repair-btn"
                  disabled={repairCost === 0 || profile.credits < repairCost}
                  onClick={() => onRepairVehicle?.()}
                  className={`w-full py-2.5 text-xs font-display font-bold uppercase tracking-wider rounded-sm ${
                    repairCost === 0
                      ? 'bg-[#10B981]/20 text-[#10B981] border border-[#10B981]/40 cursor-default'
                      : profile.credits >= repairCost
                        ? 'bg-[#00E5FF] text-[#080B10] hover:bg-[#49EEFF] cursor-pointer'
                        : 'bg-[#141B27] text-[#C8D1DE]/40 border border-white/10 cursor-not-allowed'
                  }`}
                >
                  {repairCost === 0
                    ? 'Vehicle in Mint Condition'
                    : `Full Workshop Repair (${repairCost.toLocaleString()} CR)`}
                </button>
              </div>
            </section>
          )}
        </div>
      </div>

      {/* Bottom Camera Angle Bar */}
      <div className="pointer-events-auto flex flex-wrap items-center gap-1.5 p-2 bg-[#0B0F17]/92 border border-white/12 rounded-sm self-start sm:self-end">
        <span className="inline-flex items-center gap-1.5 px-2.5 text-[11px] font-semibold uppercase tracking-wider text-[#C8D1DE]/75">
          <Camera className="w-3.5 h-3.5 text-[#00E5FF]" />
          <span>Angle</span>
        </span>
        {GARAGE_CAMERA_PRESETS.map((preset) => (
          <button
            key={preset.id}
            type="button"
            data-testid={`cam-${preset.id}`}
            onMouseEnter={onHoverSound}
            onClick={() => onSelectCameraPreset(preset.id)}
            className={`px-3 py-1.5 text-xs font-semibold uppercase tracking-wider rounded-sm cursor-pointer whitespace-nowrap transition-colors ${
              cameraPreset === preset.id
                ? 'bg-[#00E5FF] text-[#080B10]'
                : 'bg-[#141B27] text-[#C8D1DE] hover:text-[#F4F6FA]'
            }`}
          >
            {preset.label}
          </button>
        ))}
      </div>
    </div>
  );
};
