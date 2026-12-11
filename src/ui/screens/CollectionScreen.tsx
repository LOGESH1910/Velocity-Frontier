import React from 'react';
import { ArrowLeft, Check, Lock } from 'lucide-react';
import { PlayerProfile, VehicleId } from '../../game/core/types';
import { VEHICLE_CATALOG, getVehicleById } from '../../game/vehicles/vehicleCatalog';

interface CollectionScreenProps {
  profile: PlayerProfile;
  onSelectVehicle: (id: VehicleId) => void;
  onUnlockVehicle: (id: VehicleId) => void;
  onBack: () => void;
  onHoverSound: () => void;
}

export const CollectionScreen: React.FC<CollectionScreenProps> = ({
  profile,
  onSelectVehicle,
  onUnlockVehicle,
  onBack,
  onHoverSound,
}) => {
  const activeSpec = getVehicleById(profile.selectedVehicle);
  const statEntries: { label: string; value: number }[] = [
    { label: 'Top Speed', value: activeSpec.stats.topSpeed },
    { label: 'Acceleration', value: activeSpec.stats.acceleration },
    { label: 'Handling', value: activeSpec.stats.handling },
    { label: 'Nitro Boost', value: activeSpec.stats.nitro },
    { label: 'Offroad', value: activeSpec.stats.offroad },
  ];

  return (
    <div
      data-testid="screen-collection"
      className="fixed inset-0 z-30 flex items-stretch justify-start p-4 sm:p-8 pointer-events-none"
    >
      <div className="pointer-events-auto w-full max-w-[460px] max-h-full flex flex-col bg-[#0B0F17]/94 border border-white/14 rounded-sm overflow-hidden shadow-2xl">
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
            <h2 className="font-display text-lg font-bold uppercase tracking-wider text-[#F4F6FA]">
              Vehicle Collection
            </h2>
          </div>
          <span className="font-mono-nums text-xs font-bold text-[#F5B942]">
            {profile.credits.toLocaleString()} CR
          </span>
        </div>

        <div className="flex-1 overflow-y-auto vf-scroll p-4 space-y-4">
          {/* Active Spec Telemetry Card */}
          <div className="p-4 bg-[#101621] border border-white/10 rounded-sm">
            <div className="flex items-baseline justify-between gap-2">
              <h3 className="font-display text-xl font-bold uppercase text-[#F4F6FA]">
                {activeSpec.name}
              </h3>
              <span className="text-xs font-semibold uppercase text-[#00E5FF]">
                {activeSpec.vehicleClass}
              </span>
            </div>
            <p className="text-xs text-[#C8D1DE]/80 mt-1 leading-relaxed">{activeSpec.tagline}</p>

            <div className="mt-3 flex items-center gap-4 text-[11px] font-mono-nums text-[#C8D1DE]">
              <span>{activeSpec.drivetrain}</span>
              <span>·</span>
              <span>{activeSpec.powerKw} kW</span>
              <span>·</span>
              <span>{activeSpec.weightKg} kg</span>
            </div>

            <div className="mt-3.5 space-y-2">
              {statEntries.map((s) => (
                <div key={s.label}>
                  <div className="flex justify-between text-[11px] mb-1">
                    <span className="text-[#C8D1DE]/80">{s.label}</span>
                    <span className="font-mono-nums text-[#F4F6FA]">{s.value}</span>
                  </div>
                  <div className="h-1.5 bg-[#080B10] overflow-hidden">
                    <div
                      className="h-full bg-[#00E5FF] transition-all duration-300"
                      style={{ width: `${s.value}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* 8 Original Cars Roster */}
          <div className="space-y-2">
            {VEHICLE_CATALOG.map((car) => {
              const unlocked = profile.unlockedVehicles.includes(car.id);
              const selected = profile.selectedVehicle === car.id;
              const canAfford = profile.credits >= car.unlockCost;

              return (
                <div
                  key={car.id}
                  data-testid={`vehicle-card-${car.id}`}
                  className={`p-3 border rounded-sm flex items-center justify-between gap-3 transition-colors ${
                    selected
                      ? 'bg-[#132333] border-[#00E5FF]'
                      : 'bg-[#101621] border-white/10 hover:border-white/25'
                  }`}
                >
                  <button
                    type="button"
                    onMouseEnter={onHoverSound}
                    onClick={() => (unlocked ? onSelectVehicle(car.id) : undefined)}
                    className="flex-1 text-left cursor-pointer min-w-0"
                  >
                    <div className="flex items-center gap-2">
                      <span className="font-mono-nums text-[11px] text-[#00E5FF]">{car.code}</span>
                      <span className="font-display text-sm font-bold uppercase text-[#F4F6FA] truncate">
                        {car.name}
                      </span>
                    </div>
                    <div className="text-[11px] text-[#C8D1DE]/75 truncate">
                      {car.vehicleClass} · {car.powerKw} kW
                    </div>
                  </button>

                  {unlocked ? (
                    <button
                      type="button"
                      onMouseEnter={onHoverSound}
                      onClick={() => onSelectVehicle(car.id)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold uppercase tracking-wider rounded-sm cursor-pointer whitespace-nowrap ${
                        selected
                          ? 'bg-[#00E5FF] text-[#080B10]'
                          : 'bg-[#172232] text-[#F4F6FA] border border-white/15 hover:border-[#00E5FF]'
                      }`}
                    >
                      {selected && <Check className="w-3.5 h-3.5" />}
                      <span>{selected ? 'Active' : 'Drive'}</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onMouseEnter={onHoverSound}
                      onClick={() => onUnlockVehicle(car.id)}
                      disabled={!canAfford}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold uppercase tracking-wider rounded-sm cursor-pointer whitespace-nowrap ${
                        canAfford
                          ? 'bg-[#F5B942] text-[#080B10] hover:bg-[#FFC95E]'
                          : 'bg-[#121721] text-[#C8D1DE]/50 border border-white/10 cursor-not-allowed'
                      }`}
                    >
                      <Lock className="w-3 h-3" />
                      <span className="font-mono-nums">{car.unlockCost.toLocaleString()} CR</span>
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
