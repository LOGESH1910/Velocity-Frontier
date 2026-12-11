import React from 'react';
import { ArrowLeft, Camera, Sparkles } from 'lucide-react';
import { SHOWCASE_PAINT_SWATCHES } from '../../customization/CustomizationTypes';
import { PlayerProfile, ShowcaseCameraPreset, VehicleCustomization } from '../../game/core/types';
import { getVehicleById } from '../../game/vehicles/vehicleCatalog';
import { GARAGE_CAMERA_PRESETS } from '../../garage/GarageManager';

interface GaragePreviewScreenProps {
  mode: 'garage' | 'customization';
  profile: PlayerProfile;
  cameraPreset: ShowcaseCameraPreset['id'];
  onSelectCameraPreset: (preset: ShowcaseCameraPreset['id']) => void;
  onUpdateCustomization: (patch: Partial<VehicleCustomization>) => void;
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

export const GaragePreviewScreen: React.FC<GaragePreviewScreenProps> = ({
  mode,
  profile,
  cameraPreset,
  onSelectCameraPreset,
  onUpdateCustomization,
  onBack,
  onHoverSound,
}) => {
  const activeSpec = getVehicleById(profile.selectedVehicle);
  const custom = profile.customizations[profile.selectedVehicle];

  return (
    <div
      data-testid={`screen-${mode}`}
      className="fixed inset-0 z-30 flex flex-col justify-between p-4 sm:p-8 pointer-events-none"
    >
      {/* Left Customization Drawer */}
      <div className="pointer-events-auto w-full max-w-[380px] max-h-[calc(100vh-110px)] flex flex-col bg-[#0B0F17]/94 border border-white/14 rounded-sm overflow-hidden shadow-2xl">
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
              <h2 className="font-display text-lg font-bold uppercase tracking-wider text-[#F4F6FA]">
                {mode === 'garage' ? 'Garage Bay' : 'Customization'}
              </h2>
              <p className="text-[11px] text-[#00E5FF] font-semibold uppercase tracking-wider">
                {activeSpec.name}
              </p>
            </div>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto vf-scroll p-4 space-y-5">
          {/* Paint Color */}
          <section>
            <h3 className="text-xs font-semibold uppercase tracking-[0.18em] text-[#C8D1DE]/80 mb-2.5">
              Body Paint
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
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
                      className="block w-full h-5 border border-white/15 mb-1.5 rounded-xs"
                      style={{ backgroundColor: swatch.hex }}
                    />
                    <span className="block text-[11px] font-medium text-[#F4F6FA] truncate">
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
              Clearcoat Finish
            </h3>
            <div className="grid grid-cols-3 gap-2">
              {(['metallic', 'satin', 'pearl'] as const).map((finish) => (
                <button
                  key={finish}
                  type="button"
                  data-testid={`finish-${finish}`}
                  onMouseEnter={onHoverSound}
                  onClick={() => onUpdateCustomization({ finish })}
                  className={`py-2 px-3 text-xs font-bold uppercase tracking-wider border rounded-sm cursor-pointer whitespace-nowrap ${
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

          {/* Forged Wheel Finish */}
          <section>
            <h3 className="text-xs font-semibold uppercase tracking-[0.18em] text-[#C8D1DE]/80 mb-2">
              Forged Alloy Wheels
            </h3>
            <div className="grid grid-cols-2 gap-2">
              {WHEEL_COLORS.map((w) => {
                const selected = custom.wheelColor.toLowerCase() === w.hex.toLowerCase();
                return (
                  <button
                    key={w.name}
                    type="button"
                    onMouseEnter={onHoverSound}
                    onClick={() => onUpdateCustomization({ wheelColor: w.hex })}
                    className={`flex items-center gap-2 px-2.5 py-2 text-xs border rounded-sm cursor-pointer ${
                      selected
                        ? 'bg-[#172232] border-[#00E5FF] text-[#F4F6FA]'
                        : 'bg-[#101621] border-white/10 text-[#C8D1DE] hover:border-white/25'
                    }`}
                  >
                    <span
                      className="w-3.5 h-3.5 shrink-0 border border-white/25"
                      style={{ backgroundColor: w.hex }}
                    />
                    <span className="truncate">{w.name}</span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Brake Calipers */}
          <section>
            <h3 className="text-xs font-semibold uppercase tracking-[0.18em] text-[#C8D1DE]/80 mb-2">
              Brake Calipers
            </h3>
            <div className="grid grid-cols-2 gap-2">
              {CALIPER_COLORS.map((c) => {
                const selected = custom.caliperColor.toLowerCase() === c.hex.toLowerCase();
                return (
                  <button
                    key={c.name}
                    type="button"
                    onMouseEnter={onHoverSound}
                    onClick={() => onUpdateCustomization({ caliperColor: c.hex })}
                    className={`flex items-center gap-2 px-2.5 py-2 text-xs border rounded-sm cursor-pointer ${
                      selected
                        ? 'bg-[#172232] border-[#00E5FF] text-[#F4F6FA]'
                        : 'bg-[#101621] border-white/10 text-[#C8D1DE] hover:border-white/25'
                    }`}
                  >
                    <span
                      className="w-3.5 h-3.5 shrink-0 border border-white/25"
                      style={{ backgroundColor: c.hex }}
                    />
                    <span className="truncate">{c.name}</span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Underglow Toggle */}
          <section className="flex items-center justify-between p-3 bg-[#101621] border border-white/10 rounded-sm">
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
          </section>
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
