import React from 'react';
import { ArrowLeft, Globe, ShieldCheck, Users } from 'lucide-react';
import { PlayerProfile } from '../../game/core/types';
import { getVehicleById } from '../../game/vehicles/vehicleCatalog';

interface MultiplayerScreenProps {
  profile: PlayerProfile;
  onBack: () => void;
  onHoverSound: () => void;
}

export const MultiplayerScreen: React.FC<MultiplayerScreenProps> = ({
  profile,
  onBack,
  onHoverSound,
}) => {
  const vehicle = getVehicleById(profile.selectedVehicle);

  return (
    <div
      data-testid="screen-multiplayer"
      className="fixed inset-0 z-30 flex items-center justify-center p-4 sm:p-8 pointer-events-none"
    >
      <div className="pointer-events-auto w-full max-w-[680px] bg-[#0B0F17]/96 border border-white/14 rounded-sm overflow-hidden shadow-2xl">
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/10">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onMouseEnter={onHoverSound}
              onClick={onBack}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold uppercase tracking-wider bg-[#141B27] border border-white/12 text-[#F4F6FA] hover:border-[#00E5FF] cursor-pointer rounded-sm"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back</span>
            </button>
            <div>
              <h2 className="font-display text-lg sm:text-xl font-bold uppercase tracking-wider text-[#F4F6FA]">
                Multiplayer Architecture
              </h2>
              <p className="text-xs text-[#00E5FF]">Future-Ready Online Synchronization Interface</p>
            </div>
          </div>
          <Globe className="w-5 h-5 text-[#00E5FF]" />
        </div>

        <div className="p-5 sm:p-6 space-y-5">
          <div className="p-4 bg-[#101621] border border-[#00E5FF]/35 rounded-sm space-y-2">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#00E5FF]">
              <ShieldCheck className="w-4 h-4" />
              <span>Offline-First Guarantee · Authoritative Server Ready</span>
            </div>
            <p className="text-xs text-[#C8D1DE]/85 leading-relaxed">
              Velocity Frontier structures player identity, vehicle tuning/upgrade builds, fixed-timestep
              physics telemetry, and race standings for deterministic online synchronization. Live
              multiplayer matchmaking is intentionally disabled until connected to an authoritative
              game server—no simulated or fake online players are used here.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div className="p-3.5 bg-[#101621] border border-white/10 rounded-sm">
              <div className="text-[10px] uppercase text-[#C8D1DE]/65">Driver Profile ID</div>
              <div className="font-display font-bold text-sm text-[#F4F6FA] mt-1 truncate">
                {profile.driverName}
              </div>
              <div className="font-mono-nums text-[11px] text-[#00E5FF] mt-0.5">
                Lv {profile.level} · {(profile.reputation ?? 0).toLocaleString()} REP
              </div>
            </div>
            <div className="p-3.5 bg-[#101621] border border-white/10 rounded-sm">
              <div className="text-[10px] uppercase text-[#C8D1DE]/65">Active Build Sync</div>
              <div className="font-display font-bold text-sm text-[#F4F6FA] mt-1 truncate">
                {vehicle.name}
              </div>
              <div className="font-mono-nums text-[11px] text-[#F5B942] mt-0.5">
                {vehicle.vehicleClass} · {vehicle.powerKw} kW
              </div>
            </div>
            <div className="p-3.5 bg-[#101621] border border-white/10 rounded-sm">
              <div className="text-[10px] uppercase text-[#C8D1DE]/65">Lobby Transport</div>
              <div className="font-display font-bold text-sm text-[#C8D1DE] mt-1 flex items-center gap-1.5">
                <Users className="w-4 h-4 text-[#00E5FF]" />
                <span>Standby (Offline)</span>
              </div>
              <div className="text-[11px] text-[#C8D1DE]/70 mt-0.5">
                Ready for WebSocket/WebRTC relay
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
