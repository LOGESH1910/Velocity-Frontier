import React, { useState } from 'react';
import { ArrowLeft, Check, CloudRain, Flag, Gauge, Lock, MapPin, Play } from 'lucide-react';
import { AIDifficulty, GameModeId, PlayerProfile, WeatherPresetId, WorldId } from '../../game/core/types';
import { WEATHER_CATALOG } from '../../game/rendering/GraphicsQualityManager';
import { GAME_MODES, WORLD_CATALOG, getWorldById } from '../../game/tracks/worldCatalog';

const AI_DIFFICULTY_OPTIONS: {
  id: AIDifficulty;
  label: string;
  multiplier: string;
  detail: string;
}[] = [
  {
    id: 'easy',
    label: 'Easy',
    multiplier: '1.0x CR',
    detail: 'Relaxed pace, wider braking windows, forgiving defense',
  },
  {
    id: 'medium',
    label: 'Medium',
    multiplier: '1.25x CR',
    detail: 'Balanced street pack, active overtakes & racecraft',
  },
  {
    id: 'hard',
    label: 'Hard',
    multiplier: '1.55x CR',
    detail: 'Aggressive apex pace, late braking, tight defense',
  },
];

interface DestinationSelectScreenProps {
  profile: PlayerProfile;
  weatherPreset: WeatherPresetId;
  onSelectWeather: (weatherPreset: WeatherPresetId) => void;
  onSelectWorld: (worldId: WorldId) => void;
  onSelectMode: (modeId: GameModeId) => void;
  onSelectDifficulty: (difficulty: AIDifficulty) => void;
  onStartRace: (trackId: string) => void;
  onBack: () => void;
  onHoverSound: () => void;
}

export const DestinationSelectScreen: React.FC<DestinationSelectScreenProps> = ({
  profile,
  weatherPreset,
  onSelectWeather,
  onSelectWorld,
  onSelectMode,
  onSelectDifficulty,
  onStartRace,
  onBack,
  onHoverSound,
}) => {
  const [selectedTrackId, setSelectedTrackId] = useState<string>(
    getWorldById(profile.selectedWorld).tracks[0].id,
  );
  const activeWorld = getWorldById(profile.selectedWorld);
  const isPlayableWorld = activeWorld.id === 'azure_coast';

  const handlePickWorld = (worldId: WorldId) => {
    onSelectWorld(worldId);
    setSelectedTrackId(getWorldById(worldId).tracks[0].id);
  };

  return (
    <div
      data-testid="screen-play"
      className="fixed inset-0 z-30 flex items-stretch justify-start p-4 sm:p-8 pointer-events-none"
    >
      <div className="pointer-events-auto w-full max-w-[820px] max-h-full flex flex-col bg-[#0B0F17]/94 border border-white/14 rounded-sm overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 px-5 py-4 border-b border-white/10">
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
                Race &amp; Destination Select
              </h2>
              <p className="text-xs text-[#C8D1DE]/75">
                Select Azure Coast to launch live 3D circuit racing
              </p>
            </div>
          </div>

          {isPlayableWorld ? (
            <button
              type="button"
              data-testid="start-race-btn"
              onMouseEnter={onHoverSound}
              onClick={() => onStartRace(selectedTrackId)}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-display font-bold uppercase tracking-wider bg-[#00E5FF] text-[#080B10] hover:bg-[#49EEFF] cursor-pointer rounded-sm whitespace-nowrap shadow-[0_0_22px_rgba(0,229,255,0.3)]"
            >
              <Play className="w-4 h-4" />
              <span>Start Race</span>
            </button>
          ) : (
            <span className="hidden sm:inline font-mono-nums text-xs text-[#F5B942] uppercase tracking-wider">
              Azure Coast Active Now
            </span>
          )}
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto vf-scroll p-5 space-y-6">
          {/* 1. Game Modes & AI Field Difficulty */}
          <section className="space-y-4">
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-[0.2em] text-[#C8D1DE]/75 mb-3">
                Game Mode (8-Car Grid)
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {GAME_MODES.map((mode) => {
                  const selected = profile.selectedMode === mode.id;
                  return (
                    <button
                      key={mode.id}
                      type="button"
                      onMouseEnter={onHoverSound}
                      onClick={() => onSelectMode(mode.id)}
                      className={`p-3 text-left border transition-colors cursor-pointer rounded-sm ${
                        selected
                          ? 'bg-[#132333] border-[#00E5FF] text-[#F4F6FA]'
                          : 'bg-[#101621] border-white/10 text-[#C8D1DE] hover:border-white/25'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span className="font-display text-sm font-bold uppercase tracking-wide text-[#F4F6FA]">
                          {mode.name}
                        </span>
                        {selected && <Check className="w-3.5 h-3.5 text-[#00E5FF] shrink-0" />}
                      </div>
                      <p className="text-[11px] leading-relaxed text-[#C8D1DE]/75">{mode.description}</p>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <div className="flex items-center gap-2 mb-2.5">
                <Gauge className="w-3.5 h-3.5 text-[#F5B942]" />
                <h3 className="text-xs font-semibold uppercase tracking-[0.2em] text-[#C8D1DE]/75">
                  AI Rival Difficulty (7 Opponents)
                </h3>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {AI_DIFFICULTY_OPTIONS.map((diff) => {
                  const selected = (profile.selectedDifficulty ?? 'medium') === diff.id;
                  return (
                    <button
                      key={diff.id}
                      type="button"
                      data-testid={`difficulty-${diff.id}`}
                      onMouseEnter={onHoverSound}
                      onClick={() => onSelectDifficulty(diff.id)}
                      className={`p-3 text-left border transition-colors cursor-pointer rounded-sm ${
                        selected
                          ? 'bg-[#132333] border-[#F5B942] text-[#F4F6FA]'
                          : 'bg-[#101621] border-white/10 text-[#C8D1DE] hover:border-white/25'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span className="font-display text-sm font-bold uppercase tracking-wide text-[#F4F6FA]">
                          {diff.label}
                        </span>
                        <span className="font-mono-nums text-[11px] font-bold text-[#F5B942] whitespace-nowrap">
                          {diff.multiplier}
                        </span>
                      </div>
                      <p className="text-[11px] leading-relaxed text-[#C8D1DE]/75">{diff.detail}</p>
                    </button>
                  );
                })}
              </div>
            </div>
          </section>

          {/* Weather & Time of Day */}
          <section>
            <div className="flex items-center gap-2 mb-3">
              <CloudRain className="w-3.5 h-3.5 text-[#00E5FF]" />
              <h3 className="text-xs font-semibold uppercase tracking-[0.2em] text-[#C8D1DE]/75">
                Weather &amp; Time of Day
              </h3>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
              {WEATHER_CATALOG.map((w) => {
                const selected = weatherPreset === w.id;
                return (
                  <button
                    key={w.id}
                    type="button"
                    data-testid={`weather-${w.id}`}
                    onMouseEnter={onHoverSound}
                    onClick={() => onSelectWeather(w.id)}
                    className={`px-3 py-2 text-left border rounded-sm cursor-pointer transition-colors ${
                      selected
                        ? 'bg-[#132333] border-[#00E5FF] text-[#F4F6FA]'
                        : 'bg-[#101621] border-white/10 text-[#C8D1DE] hover:border-white/25'
                    }`}
                  >
                    <div className="text-xs font-display font-bold uppercase tracking-wide whitespace-nowrap">
                      {w.shortLabel}
                    </div>
                    <div className="text-[10px] text-[#C8D1DE]/70 truncate">
                      {w.isRaining ? 'Wet Tarmac' : w.isNight ? 'Headlights' : 'Dry Grip'}
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* 2. Worlds Grid */}
          <section>
            <h3 className="text-xs font-semibold uppercase tracking-[0.2em] text-[#C8D1DE]/75 mb-3">
              Worlds (6 Environments · 24 Tracks)
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {WORLD_CATALOG.map((world) => {
                const selected = profile.selectedWorld === world.id;
                const playable = world.id === 'azure_coast';
                return (
                  <button
                    key={world.id}
                    type="button"
                    data-testid={`world-${world.id}`}
                    onMouseEnter={onHoverSound}
                    onClick={() => handlePickWorld(world.id)}
                    className={`p-3.5 text-left border transition-all cursor-pointer rounded-sm ${
                      selected
                        ? 'bg-[#132333] border-[#00E5FF]'
                        : 'bg-[#101621] border-white/10 hover:border-white/25'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <span className="font-mono-nums text-[11px] text-[#00E5FF]">
                        WORLD {world.index}
                      </span>
                      <div className="flex items-center gap-1">
                        {world.palette.map((hex) => (
                          <span
                            key={hex}
                            className="w-2.5 h-2.5 inline-block border border-white/20"
                            style={{ backgroundColor: hex }}
                          />
                        ))}
                      </div>
                    </div>
                    <div className="font-display text-base font-bold uppercase tracking-wide text-[#F4F6FA]">
                      {world.name}
                    </div>
                    <div className="text-xs text-[#C8D1DE]/80 mb-2">{world.subtitle}</div>
                    <div
                      className={`text-[11px] font-mono-nums ${
                        playable ? 'text-[#10B981] font-semibold' : 'text-[#F5B942]'
                      }`}
                    >
                      {playable ? 'PLAYABLE CIRCUIT READY' : `Upcoming World Expansion`}
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* 3. Selected World Tracks */}
          <section className="p-4 bg-[#101621] border border-white/10 rounded-sm">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
              <div>
                <div className="flex items-center gap-2 text-[#00E5FF] text-xs font-semibold uppercase tracking-wider">
                  <MapPin className="w-3.5 h-3.5" />
                  <span>{activeWorld.name} Circuits</span>
                </div>
                <p className="text-xs text-[#C8D1DE]/75 mt-1">{activeWorld.atmosphere}</p>
              </div>

              {isPlayableWorld ? (
                <button
                  type="button"
                  onMouseEnter={onHoverSound}
                  onClick={() => onStartRace(selectedTrackId)}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-display font-bold uppercase tracking-wider bg-[#00E5FF] text-[#080B10] hover:bg-[#49EEFF] cursor-pointer rounded-sm self-start sm:self-auto whitespace-nowrap"
                >
                  <Flag className="w-3.5 h-3.5" />
                  <span>Launch Selected Circuit</span>
                </button>
              ) : (
                <span className="font-mono-nums text-xs text-[#C8D1DE]/75 whitespace-nowrap">
                  Select Azure Coast to Race Now
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {activeWorld.tracks.map((track) => {
                const chosen = selectedTrackId === track.id;
                const bestPos = profile.bestTrackPositions?.[track.id];
                return (
                  <button
                    key={track.id}
                    type="button"
                    data-testid={`track-${track.id}`}
                    onMouseEnter={onHoverSound}
                    onClick={() => setSelectedTrackId(track.id)}
                    className={`p-3 text-left border rounded-sm cursor-pointer transition-colors ${
                      chosen
                        ? 'bg-[#172232] border-[#00E5FF]/80'
                        : 'bg-[#0B0F17] border-white/8 hover:border-white/25'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display text-sm font-bold text-[#F4F6FA]">
                        {track.name}
                      </span>
                      <span className="font-mono-nums text-xs text-[#00E5FF]">
                        {track.lengthKm.toFixed(1)} km
                      </span>
                    </div>
                    <div className="mt-1 flex items-center justify-between text-[11px] text-[#C8D1DE]/75">
                      <span>
                        {track.difficulty}
                        {bestPos ? ` · Best P${bestPos}` : ''}
                      </span>
                      {isPlayableWorld ? (
                        <span className="inline-flex items-center gap-1 text-[#10B981] font-semibold">
                          <Play className="w-3 h-3" />
                          <span>Ready to Race</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[#F5B942]">
                          <Lock className="w-3 h-3" />
                          <span>Coming Soon</span>
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
