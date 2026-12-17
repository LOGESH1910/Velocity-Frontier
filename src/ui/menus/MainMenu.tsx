import React from 'react';
import {
  ChevronRight,
  Cloud,
  CloudRain,
  Compass,
  Flag,
  Flame,
  Globe,
  Layers,
  Map,
  Moon,
  Play,
  Settings,
  Sun,
  User,
  Volume2,
  VolumeX,
  Wrench,
} from 'lucide-react';
import { MenuScreenId, PlayerProfile, GameSettings } from '../../game/core/types';
import { getWeatherMeta } from '../../game/rendering/GraphicsQualityManager';
import { VEHICLE_CATALOG, getVehicleById } from '../../game/vehicles/vehicleCatalog';
import { getWorldById } from '../../game/tracks/worldCatalog';
import { VelocityLogo } from './VelocityLogo';

interface MainMenuProps {
  profile: PlayerProfile;
  settings: GameSettings;
  onNavigate: (screen: MenuScreenId) => void;
  onContinueCareer?: () => void;
  onStartFreeRoam?: () => void;
  onHoverSound: () => void;
  onToggleAtmosphere: () => void;
  onToggleMute: () => void;
}

interface NavEntry {
  id: string;
  testId: string;
  label: string;
  sublabel: string;
  icon: React.ReactNode;
  primary?: boolean;
  onClick: () => void;
}

export const MainMenu: React.FC<MainMenuProps> = ({
  profile,
  settings,
  onNavigate,
  onContinueCareer,
  onStartFreeRoam,
  onHoverSound,
  onToggleAtmosphere,
  onToggleMute,
}) => {
  const activeVehicle = getVehicleById(profile.selectedVehicle);
  const activeWorld = getWorldById(profile.selectedWorld);

  const navItems: NavEntry[] = [
    {
      id: 'continue_career',
      testId: 'nav-continue-career',
      label: 'Continue Career',
      sublabel: 'Resume World Tour Championship',
      icon: <Play className="w-4 h-4 fill-current" />,
      primary: true,
      onClick: () => (onContinueCareer ? onContinueCareer() : onNavigate('career')),
    },
    {
      id: 'free_roam',
      testId: 'nav-free-roam',
      label: 'Free Roam',
      sublabel: `${activeWorld.name} · Traffic & Discoveries`,
      icon: <Compass className="w-4 h-4" />,
      onClick: () => (onStartFreeRoam ? onStartFreeRoam() : onNavigate('play')),
    },
    {
      id: 'play',
      testId: 'nav-play',
      label: 'World Map & Events',
      sublabel: '5 Worlds · 16 Circuits · 9 Modes',
      icon: <Map className="w-4 h-4" />,
      onClick: () => onNavigate('play'),
    },
    {
      id: 'activities',
      testId: 'nav-activities',
      label: 'Driving Activities',
      sublabel: '15 Skill, Stunt & Pursuit Trials',
      icon: <Flame className="w-4 h-4" />,
      onClick: () => onNavigate('activities'),
    },
    {
      id: 'career',
      testId: 'nav-career',
      label: 'Career Mode',
      sublabel: '5 Stages · Rivals & Trophies',
      icon: <Flag className="w-4 h-4" />,
      onClick: () => onNavigate('career'),
    },
    {
      id: 'collection',
      testId: 'nav-collection',
      label: 'Vehicle Collection',
      sublabel: `${profile.unlockedVehicles.length} / ${VEHICLE_CATALOG.length} Vehicles`,
      icon: <Layers className="w-4 h-4" />,
      onClick: () => onNavigate('collection'),
    },
    {
      id: 'garage',
      testId: 'nav-garage',
      label: 'Garage & Workshop',
      sublabel: `${activeVehicle.name} · Parts, Tune & Paint`,
      icon: <Wrench className="w-4 h-4" />,
      onClick: () => onNavigate('garage'),
    },
    {
      id: 'multiplayer',
      testId: 'nav-multiplayer',
      label: 'Multiplayer',
      sublabel: 'Online Sync Architecture',
      icon: <Globe className="w-4 h-4" />,
      onClick: () => onNavigate('multiplayer'),
    },
    {
      id: 'settings',
      testId: 'nav-settings',
      label: 'Settings',
      sublabel: `${settings.driving.drivingPreset.toUpperCase()} · ${settings.graphics.preset}`,
      icon: <Settings className="w-4 h-4" />,
      onClick: () => onNavigate('settings'),
    },
    {
      id: 'profile',
      testId: 'nav-profile',
      label: 'Player Profile',
      sublabel: `${profile.driverName} · Lv ${profile.level} · ${(profile.reputation ?? 0).toLocaleString()} REP`,
      icon: <User className="w-4 h-4" />,
      onClick: () => onNavigate('profile'),
    },
  ];

  return (
    <div
      data-testid="main-menu"
      className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between p-4 sm:p-8 lg:p-10"
    >
      <div
        className="pointer-events-none fixed inset-y-0 left-0 w-full sm:w-[500px] -z-10"
        style={{
          background:
            'linear-gradient(90deg, rgba(8,11,16,0.90) 0%, rgba(8,11,16,0.62) 64%, rgba(8,11,16,0) 100%)',
        }}
      />

      {/* Top row: Brand Lockup + Right-edge quick utility controls */}
      <div className="flex items-start justify-between gap-2 sm:gap-4">
        <div className="pointer-events-auto min-w-0">
          <VelocityLogo />
        </div>

        <div className="pointer-events-auto flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            data-testid="weather-cycle-btn"
            onMouseEnter={onHoverSound}
            onClick={onToggleAtmosphere}
            aria-label="Toggle showcase atmosphere"
            className="inline-flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3 py-1.5 sm:py-2 text-[11px] sm:text-xs font-semibold uppercase tracking-wider bg-[#0B0F17]/90 border border-white/14 text-[#F4F6FA] hover:border-[#00E5FF]/60 transition-colors cursor-pointer rounded-sm whitespace-nowrap"
          >
            {settings.weatherPreset === 'night' ? (
              <Moon className="w-3.5 h-3.5 text-[#00E5FF]" />
            ) : settings.weatherPreset === 'light_rain' || settings.weatherPreset === 'heavy_rain' ? (
              <CloudRain className="w-3.5 h-3.5 text-[#38BDF8]" />
            ) : settings.weatherPreset === 'cloudy' ? (
              <Cloud className="w-3.5 h-3.5 text-[#C8D1DE]" />
            ) : (
              <Sun className="w-3.5 h-3.5 text-[#F5B942]" />
            )}
            <span>{getWeatherMeta(settings.weatherPreset).shortLabel}</span>
          </button>

          <button
            type="button"
            onMouseEnter={onHoverSound}
            onClick={onToggleMute}
            aria-label={settings.audio.muted ? 'Unmute audio' : 'Mute audio'}
            className="inline-flex items-center justify-center w-8 h-8 sm:w-9 sm:h-9 bg-[#0B0F17]/90 border border-white/14 text-[#F4F6FA] hover:border-[#00E5FF]/60 transition-colors cursor-pointer rounded-sm"
          >
            {settings.audio.muted ? (
              <VolumeX className="w-4 h-4 text-[#C8D1DE]" />
            ) : (
              <Volume2 className="w-4 h-4 text-[#00E5FF]" />
            )}
          </button>
        </div>
      </div>

      {/* Middle Left Third: Racing Navigation Rail */}
      <div className="pointer-events-auto my-auto w-full max-w-[330px] sm:max-w-[355px] max-h-[68vh] overflow-y-auto vf-scroll flex flex-col gap-1.5 pr-1">
        {navItems.map((item) => {
          const isPrimary = Boolean(item.primary);
          return (
            <button
              key={item.id}
              type="button"
              data-testid={item.testId}
              onMouseEnter={onHoverSound}
              onClick={item.onClick}
              className={`group w-full flex items-center justify-between gap-3 px-3.5 py-2 text-left transition-all duration-150 cursor-pointer rounded-sm border ${
                isPrimary
                  ? 'bg-[#00E5FF] text-[#080B10] border-[#00E5FF] hover:bg-[#49EEFF] shadow-[0_0_24px_rgba(0,229,255,0.28)] mb-0.5'
                  : 'bg-[#0B0F17]/88 text-[#F4F6FA] border-white/10 hover:bg-[#141B27] hover:border-[#00E5FF]/45 hover:translate-x-1'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <span
                  className={
                    isPrimary
                      ? 'text-[#080B10]'
                      : 'text-[#00E5FF] group-hover:text-[#49EEFF] transition-colors'
                  }
                >
                  {item.icon}
                </span>
                <div className="min-w-0">
                  <div
                    className={`font-display text-xs sm:text-sm font-bold uppercase tracking-[0.08em] whitespace-nowrap ${
                      isPrimary ? 'text-[#080B10]' : 'text-[#F4F6FA]'
                    }`}
                  >
                    {item.label}
                  </div>
                  <div
                    className={`text-[10px] sm:text-[11px] truncate ${
                      isPrimary ? 'text-[#080B10]/80 font-medium' : 'text-[#C8D1DE]/75'
                    }`}
                  >
                    {item.sublabel}
                  </div>
                </div>
              </div>
              <ChevronRight
                className={`w-4 h-4 shrink-0 transition-transform group-hover:translate-x-0.5 ${
                  isPrimary ? 'text-[#080B10]' : 'text-[#C8D1DE]/60 group-hover:text-[#00E5FF]'
                }`}
              />
            </button>
          );
        })}
      </div>

      {/* Bottom Bar */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 text-xs text-[#C8D1DE]/85">
        <div className="pointer-events-auto inline-flex items-center gap-3 px-3.5 py-2 bg-[#0B0F17]/85 border border-white/10 rounded-sm self-start">
          <span className="font-display font-bold tracking-wider uppercase text-[#F4F6FA] whitespace-nowrap">
            {activeVehicle.name}
          </span>
          <span className="text-white/25">·</span>
          <span className="text-[#00E5FF] whitespace-nowrap">{activeVehicle.vehicleClass}</span>
          <span className="hidden sm:inline text-white/25">·</span>
          <span className="hidden sm:inline font-mono-nums text-[#F5B942] whitespace-nowrap">
            {profile.credits.toLocaleString()} CR
          </span>
        </div>

        <p className="text-[11px] font-medium tracking-wider uppercase text-[#F4F6FA]/85 drop-shadow-[0_1px_4px_rgba(0,0,0,0.95)]">
          Drag to Orbit · Scroll to Zoom · Esc Menu
        </p>
      </div>
    </div>
  );
};
