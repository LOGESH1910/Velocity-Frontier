import React, { useMemo, useState } from 'react';
import { ArrowLeft, Check, Lock, Play } from 'lucide-react';
import { PlayerProfile, VehicleClass, VehicleId } from '../../game/core/types';
import { VEHICLE_CATALOG, getVehicleById } from '../../game/vehicles/vehicleCatalog';
import { computeEffectiveVehicleStats, getOverallCondition } from '../../game/vehicles/VehicleUpgrades';

interface CollectionScreenProps {
  profile: PlayerProfile;
  onSelectVehicle: (id: VehicleId) => void;
  onUnlockVehicle: (id: VehicleId) => void;
  onTestDrive?: (id: VehicleId) => void;
  onBack: () => void;
  onHoverSound: () => void;
}

const CLASS_FILTERS: { id: string; label: string; match: (c: VehicleClass) => boolean }[] = [
  { id: 'all', label: 'All (16)', match: () => true },
  { id: 'hyper', label: 'Hyper / Track', match: (c) => c === 'Hypercar' || c === 'Track Supercar' || c === 'Track Special' || c === 'Electric Racer' },
  { id: 'street', label: 'Street / GT', match: (c) => c === 'Street Sports' || c === 'Grand Tourer' || c === 'Compact Performance' },
  { id: 'muscle', label: 'Muscle / Drift', match: (c) => c === 'Muscle' || c === 'Drift Spec' },
  { id: 'offroad', label: 'Rally / Off-Road', match: (c) => c === 'Rally' || c === 'Off-Road Buggy' || c === 'Performance SUV' },
];

export const CollectionScreen: React.FC<CollectionScreenProps> = ({
  profile,
  onSelectVehicle,
  onUnlockVehicle,
  onTestDrive,
  onBack,
  onHoverSound,
}) => {
  const [filterId, setFilterId] = useState('all');
  const activeSpec = getVehicleById(profile.selectedVehicle);
  const activeUpgrades = profile.vehicleUpgrades?.[activeSpec.id];
  const activeDamage = profile.vehicleDamage?.[activeSpec.id];
  const effectiveStats = computeEffectiveVehicleStats(activeSpec, activeUpgrades, activeDamage);
  const conditionPct = getOverallCondition(activeDamage);

  const filteredCars = useMemo(() => {
    const f = CLASS_FILTERS.find((x) => x.id === filterId) ?? CLASS_FILTERS[0];
    return VEHICLE_CATALOG.filter((v) => f.match(v.vehicleClass));
  }, [filterId]);

  const statEntries: { label: string; value: number }[] = [
    { label: 'Top Speed', value: effectiveStats.topSpeed },
    { label: 'Acceleration', value: effectiveStats.acceleration },
    { label: 'Handling & Grip', value: effectiveStats.handling },
    { label: 'Braking', value: effectiveStats.braking ?? 82 },
    { label: 'Nitro / Boost', value: effectiveStats.nitro },
    { label: 'Off-Road', value: effectiveStats.offroad },
  ];

  return (
    <div
      data-testid="screen-collection"
      className="fixed inset-0 z-30 flex items-stretch justify-start p-3 sm:p-8 pointer-events-none"
    >
      <div className="pointer-events-auto w-full max-w-[490px] max-h-full flex flex-col bg-[#0B0F17]/95 border border-white/14 rounded-sm overflow-hidden shadow-2xl">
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
                Vehicle Collection
              </h2>
              <div className="text-[11px] text-[#00E5FF] font-mono-nums">
                {profile.unlockedVehicles.length} / {VEHICLE_CATALOG.length} Owned
              </div>
            </div>
          </div>
          <span className="font-mono-nums text-xs font-bold text-[#F5B942]">
            {profile.credits.toLocaleString()} CR
          </span>
        </div>

        {/* Category Filters */}
        <div className="flex items-center gap-1.5 px-4 py-2.5 border-b border-white/10 bg-[#080B10] overflow-x-auto vf-scroll">
          {CLASS_FILTERS.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setFilterId(cat.id)}
              className={`px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider rounded-xs border cursor-pointer whitespace-nowrap shrink-0 ${
                filterId === cat.id
                  ? 'bg-[#00E5FF] text-[#080B10] border-[#00E5FF]'
                  : 'bg-[#121721] text-[#C8D1DE] border-white/10 hover:border-white/25'
              }`}
            >
              {cat.label}
            </button>
          ))}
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

            <div className="mt-3 flex flex-wrap items-center gap-3 text-[11px] font-mono-nums text-[#C8D1DE]">
              <span>{activeSpec.drivetrain}</span>
              <span>·</span>
              <span>{activeSpec.powerKw} kW</span>
              <span>·</span>
              <span>{activeSpec.torqueNm ?? Math.round(activeSpec.powerKw * 1.15)} Nm</span>
              <span>·</span>
              <span>{activeSpec.weightKg} kg</span>
              <span>·</span>
              <span className={conditionPct < 70 ? 'text-[#FF6A2B]' : 'text-[#10B981]'}>
                {conditionPct}% Cond.
              </span>
            </div>

            <div className="mt-3.5 grid grid-cols-2 gap-x-4 gap-y-2">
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

            {onTestDrive && (
              <button
                type="button"
                data-testid="collection-test-drive-btn"
                onClick={() => onTestDrive(activeSpec.id)}
                className="mt-4 w-full flex items-center justify-center gap-2 py-2 bg-[#132333] border border-[#00E5FF]/55 hover:bg-[#00E5FF] hover:text-[#080B10] text-[#00E5FF] text-xs font-display font-bold uppercase tracking-wider rounded-sm cursor-pointer transition-colors"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>Test Drive {activeSpec.name}</span>
              </button>
            )}
          </div>

          {/* 16 Original Cars Roster */}
          <div className="space-y-2">
            {filteredCars.map((car) => {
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
                      {car.vehicleClass} · {car.powerKw} kW · {car.drivetrain}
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
