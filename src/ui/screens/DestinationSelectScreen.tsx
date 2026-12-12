import React, { useState } from 'react';
import {
  ArrowLeft,
  CloudRain,
  Compass,
  Flag,
  Globe2,
  Lock,
  MapPin,
  Play,
  Trophy,
} from 'lucide-react';
import {
  AIDifficulty,
  GameModeId,
  PlayerProfile,
  WeatherPresetId,
  WorldId,
} from '../../game/core/types';
import { SURFACE_PROFILES } from '../../game/physics/SurfacePhysicsManager';
import { getWeatherMeta, WEATHER_CATALOG } from '../../game/rendering/GraphicsQualityManager';
import {
  GAME_MODES,
  WORLD_CATALOG,
  WORLD_PRESENTATION,
  getWorldById,
} from '../../game/tracks/worldCatalog';
import { CircuitMapVisualizer } from '../components/CircuitMapVisualizer';
import { CinematicMediaBackdrop } from '../components/CinematicMediaBackdrop';

const AI_DIFFICULTY_OPTIONS: {
  id: AIDifficulty;
  label: string;
  multiplier: string;
}[] = [
  { id: 'easy', label: 'Easy', multiplier: '1.0x CR' },
  { id: 'easy_medium', label: 'Easy–Med', multiplier: '1.12x CR' },
  { id: 'medium', label: 'Medium', multiplier: '1.25x CR' },
  { id: 'medium_hard', label: 'Med–Hard', multiplier: '1.40x CR' },
  { id: 'hard', label: 'Hard', multiplier: '1.55x CR' },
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
  const [viewMode, setViewMode] = useState<'map' | 'worlds'>('map');
  const activeWorld = getWorldById(profile.selectedWorld);
  const [selectedTrackId, setSelectedTrackId] = useState<string>(activeWorld.tracks[0].id);
  const [lockedNotice, setLockedNotice] = useState<string | null>(null);

  const isPlayableWorld = Boolean(activeWorld.playable);
  const activeTrack =
    activeWorld.tracks.find((t) => t.id === selectedTrackId) ?? activeWorld.tracks[0];
  const worldMeta = WORLD_PRESENTATION[activeWorld.id];

  const handleSelectWorldAndOpenMap = (worldId: WorldId) => {
    onSelectWorld(worldId);
    const w = getWorldById(worldId);
    setSelectedTrackId(w.tracks[0].id);
    setLockedNotice(null);
    setViewMode('map');
  };

  const handleTrackDirectClick = (trackId: string) => {
    setSelectedTrackId(trackId);
    if (isPlayableWorld) {
      setLockedNotice(null);
      onStartRace(trackId);
    } else {
      setLockedNotice(`${activeWorld.name} is currently locked.`);
    }
  };

  return (
    <div
      data-testid="screen-play"
      className="fixed inset-0 z-30 flex items-stretch justify-center p-3 sm:p-6 pointer-events-none"
    >
      <div className="pointer-events-auto w-full max-w-[1380px] max-h-full flex flex-col bg-[#080B10]/96 border border-white/12 rounded-sm overflow-hidden shadow-2xl">
        {/* Top Bar */}
        <header className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6 sm:py-3.5 border-b border-white/10 bg-[#0B0F17]">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onMouseEnter={onHoverSound}
              onClick={onBack}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold uppercase tracking-wider bg-[#121721] border border-white/14 text-[#F4F6FA] hover:border-[#00E5FF] cursor-pointer rounded-sm whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back</span>
            </button>
            <div className="min-w-0">
              <h2 className="font-display text-base sm:text-xl font-bold uppercase tracking-wider text-[#F4F6FA] truncate">
                {viewMode === 'map' ? `${activeWorld.name} — Circuit Map` : 'World Selection'}
              </h2>
            </div>
          </div>

          {/* Segmented View Toggle: Circuit Map vs All 6 Worlds */}
          <div className="flex items-center gap-1 p-1 bg-[#121721] border border-white/10 rounded-sm shrink-0">
            <button
              type="button"
              data-testid="view-circuit-map-btn"
              onMouseEnter={onHoverSound}
              onClick={() => setViewMode('map')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold uppercase tracking-wider rounded-xs cursor-pointer whitespace-nowrap transition-colors ${
                viewMode === 'map'
                  ? 'bg-[#00E5FF] text-[#080B10]'
                  : 'text-[#C8D1DE] hover:text-[#F4F6FA]'
              }`}
            >
              <Compass className="w-3.5 h-3.5" />
              <span>Circuit Map</span>
            </button>
            <button
              type="button"
              data-testid="view-all-worlds-btn"
              onMouseEnter={onHoverSound}
              onClick={() => setViewMode('worlds')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold uppercase tracking-wider rounded-xs cursor-pointer whitespace-nowrap transition-colors ${
                viewMode === 'worlds'
                  ? 'bg-[#00E5FF] text-[#080B10]'
                  : 'text-[#C8D1DE] hover:text-[#F4F6FA]'
              }`}
            >
              <Globe2 className="w-3.5 h-3.5" />
              <span>All {WORLD_CATALOG.length} Worlds</span>
            </button>
          </div>
        </header>

        {/* Main Scrollable Content */}
        <div className="flex-1 overflow-y-auto vf-scroll p-4 sm:p-6 space-y-5">
          {viewMode === 'worlds' ? (
            /* WORLD SELECTION GRID */
            <section aria-label="World Selection" className="space-y-4">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <div className="text-xs font-medium text-[#00E5FF]">
                    Global Championship Destinations
                  </div>
                  <h3 className="font-display text-2xl sm:text-3xl font-extrabold uppercase tracking-wide text-[#F4F6FA] mt-0.5">
                    Select Racing World
                  </h3>
                </div>
                <p className="text-xs sm:text-sm text-[#C8D1DE]/80">
                  Select any of the {WORLD_CATALOG.length} racing worlds to inspect its circuit atlas and launch the grid.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
                {WORLD_CATALOG.map((world) => {
                  const meta = WORLD_PRESENTATION[world.id];
                  const playable = Boolean(world.playable);
                  const selected = profile.selectedWorld === world.id;
                  const hasTrophy = Boolean(profile.worldTrophies?.[world.id]);
                  const completedTracksCount = playable
                    ? world.tracks.filter((t) => Boolean(profile.bestTrackPositions?.[t.id])).length
                    : 0;
                  const completionPct = Math.round(
                    (completedTracksCount / Math.max(1, world.tracks.length)) * 100,
                  );

                  return (
                    <article
                      key={world.id}
                      data-testid={`world-${world.id}`}
                      onClick={() => handleSelectWorldAndOpenMap(world.id)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          handleSelectWorldAndOpenMap(world.id);
                        }
                      }}
                      tabIndex={0}
                      role="button"
                      className={`group relative min-h-[265px] sm:min-h-[290px] flex flex-col justify-between overflow-hidden rounded-sm border p-5 cursor-pointer transition-all duration-200 hover:-translate-y-0.5 ${
                        selected
                          ? 'border-[#00E5FF]'
                          : playable
                            ? 'border-white/16 hover:border-[#00E5FF]'
                            : 'border-white/10 hover:border-white/30'
                      }`}
                    >
                      <CinematicMediaBackdrop
                        imageUrl={meta.imageUrl}
                        alt={`${world.name} — ${world.subtitle}`}
                        worldId={world.id}
                        palette={world.palette}
                        imgClassName={`transition-transform duration-500 ${
                          playable ? 'group-hover:scale-105' : 'opacity-70 grayscale-[35%]'
                        }`}
                        scrimClassName="bg-gradient-to-t from-[#080B10] via-[#080B10]/70 to-[#080B10]/20"
                      />

                      <div className="relative z-10 flex items-center justify-between gap-2 text-xs">
                        <span className="font-mono-nums font-bold text-[#00E5FF]">
                          World {world.index} · {world.tracks.length} Tracks
                        </span>
                        {hasTrophy ? (
                          <span className="inline-flex items-center gap-1 font-semibold text-[#F5B942]">
                            <Trophy className="w-3.5 h-3.5" />
                            <span>Champion</span>
                          </span>
                        ) : playable ? (
                          <span className="font-semibold text-[#10B981]">Playable Now</span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[#F5B942]">
                            <Lock className="w-3.5 h-3.5" />
                            <span>Locked</span>
                          </span>
                        )}
                      </div>

                      <div className="relative z-10 space-y-3">
                        <div>
                          <h4 className="font-display text-2xl font-extrabold uppercase tracking-wide text-[#F4F6FA] group-hover:text-[#00E5FF] transition-colors">
                            {world.name}
                          </h4>
                          <p className="text-xs text-[#C8D1DE]/85 mt-0.5">{world.subtitle}</p>
                        </div>

                        <div className="grid grid-cols-2 gap-3 pt-3 border-t border-white/12 text-xs">
                          <div>
                            <span className="block text-[10px] uppercase tracking-wider text-[#C8D1DE]/65">
                              Difficulty
                            </span>
                            <span className="font-semibold text-[#F4F6FA]">{meta.difficultyLabel}</span>
                          </div>
                          <div>
                            <span className="block text-[10px] uppercase tracking-wider text-[#C8D1DE]/65">
                              Completion
                            </span>
                            <span className="font-mono-nums font-bold text-[#00E5FF]">
                              {completionPct}% ({completedTracksCount}/{world.tracks.length})
                            </span>
                          </div>
                        </div>

                        <div className="text-[11px] text-[#C8D1DE]/75 space-y-1">
                          <div className="truncate">{meta.surfaceSummary}</div>
                          <div className={playable ? 'text-[#10B981]' : 'text-[#F5B942]'}>
                            {meta.unlockRequirement}
                          </div>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          ) : (
            /* LARGE IMMERSIVE TRACK MAP + PRE-RACE SETUP + DIRECT RACE ENTRY */
            <>
              {/* Compact Pre-Race Settings Strip (Mode, AI Difficulty, Weather) */}
              <section
                aria-label="Pre-Race Setup"
                className="p-3.5 sm:p-4 bg-[#0B0F17] border border-white/12 rounded-sm space-y-3"
              >
                <div className="grid grid-cols-1 xl:grid-cols-[auto_auto_1fr] items-start xl:items-center gap-3.5">
                  {/* Game Mode Selector */}
                  <div className="flex flex-col gap-1.5">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-[#C8D1DE]/70">
                      Mode
                    </span>
                    <div className="flex items-center gap-1 overflow-x-auto vf-scroll pb-0.5">
                      {GAME_MODES.map((mode) => {
                        const selected = profile.selectedMode === mode.id;
                        return (
                          <button
                            key={mode.id}
                            type="button"
                            onMouseEnter={onHoverSound}
                            onClick={() => onSelectMode(mode.id)}
                            className={`px-2.5 py-1.5 text-xs font-semibold rounded-sm border cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                              selected
                                ? 'bg-[#132333] border-[#00E5FF] text-[#F4F6FA]'
                                : 'bg-[#101621] border-white/10 text-[#C8D1DE] hover:border-white/25'
                            }`}
                          >
                            {mode.name}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* AI Difficulty Selector */}
                  <div className="flex flex-col gap-1.5">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-[#C8D1DE]/70">
                      AI Pace
                    </span>
                    <div className="flex items-center gap-1 overflow-x-auto vf-scroll pb-0.5">
                      {AI_DIFFICULTY_OPTIONS.map((diff) => {
                        const selected = (profile.selectedDifficulty ?? 'medium') === diff.id;
                        return (
                          <button
                            key={diff.id}
                            type="button"
                            data-testid={`difficulty-${diff.id}`}
                            onMouseEnter={onHoverSound}
                            onClick={() => onSelectDifficulty(diff.id)}
                            className={`px-2.5 py-1.5 text-xs font-semibold rounded-sm border cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                              selected
                                ? 'bg-[#18212E] border-[#F5B942] text-[#F5B942]'
                                : 'bg-[#101621] border-white/10 text-[#C8D1DE] hover:border-white/25'
                            }`}
                          >
                            {diff.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Weather Conditions Selector */}
                  <div className="flex flex-col gap-1.5 min-w-0">
                    <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-[#C8D1DE]/70">
                      <CloudRain className="w-3 h-3 text-[#00E5FF]" />
                      <span>Weather Preview</span>
                    </span>
                    <div className="flex items-center gap-1 overflow-x-auto vf-scroll pb-0.5">
                      {WEATHER_CATALOG.map((w) => {
                        const selected = weatherPreset === w.id;
                        const wMeta = getWeatherMeta(w.id, activeWorld.id);
                        return (
                          <button
                            key={w.id}
                            type="button"
                            data-testid={`weather-${w.id}`}
                            onMouseEnter={onHoverSound}
                            onClick={() => onSelectWeather(w.id)}
                            className={`px-2.5 py-1.5 text-xs font-semibold rounded-sm border cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                              selected
                                ? 'bg-[#132333] border-[#00E5FF] text-[#F4F6FA]'
                                : 'bg-[#101621] border-white/10 text-[#C8D1DE] hover:border-white/25'
                            }`}
                          >
                            {wMeta.shortLabel}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </section>

              {/* Main 62% Large Interactive Circuit Map + 38% Track Selector Cards */}
              <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.65fr)_minmax(340px,1fr)] gap-4 sm:gap-5 items-stretch">
                {/* Large Interactive Circuit Map (~62% width on desktop, full width on mobile) */}
                <CircuitMapVisualizer
                  world={activeWorld}
                  track={activeTrack}
                  weatherPreset={weatherPreset}
                  laps={worldMeta.defaultLaps}
                  isPlayable={isPlayableWorld}
                  bestPosition={profile.bestTrackPositions?.[activeTrack.id]}
                  bestTimeMs={profile.bestTrackTimes?.[activeTrack.id]}
                  onLaunchTrack={isPlayableWorld ? handleTrackDirectClick : undefined}
                />

                {/* Right Panel: Direct-Launch Circuit Selection Cards */}
                <div className="flex flex-col justify-between gap-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#00E5FF]">
                      <MapPin className="w-3.5 h-3.5" />
                      <span>
                        {isPlayableWorld
                          ? 'Click Circuit to Enter Race'
                          : `${activeWorld.name} Preview`}
                      </span>
                    </div>
                    {!isPlayableWorld && (
                      <button
                        type="button"
                        onClick={() => handleSelectWorldAndOpenMap('azure_coast')}
                        className="text-xs font-semibold text-[#00E5FF] hover:underline cursor-pointer whitespace-nowrap"
                      >
                        Switch to Azure Coast
                      </button>
                    )}
                  </div>

                  {lockedNotice && (
                    <div className="px-3.5 py-2.5 bg-[#1B1410] border border-[#F5B942]/45 rounded-sm text-xs text-[#F5B942]">
                      {lockedNotice}
                    </div>
                  )}

                  <div className="flex-1 flex flex-col gap-2.5">
                    {activeWorld.tracks.map((track, idx) => {
                      const chosen = activeTrack.id === track.id;
                      const bestPos = profile.bestTrackPositions?.[track.id];
                      const surfLabel = SURFACE_PROFILES[track.surfaceType ?? 'dry_asphalt'].label;

                      return (
                        <div
                          key={track.id}
                          data-testid={`track-${track.id}`}
                          onMouseEnter={() => {
                            onHoverSound();
                            setSelectedTrackId(track.id);
                          }}
                          onFocus={() => setSelectedTrackId(track.id)}
                          onClick={() => handleTrackDirectClick(track.id)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              handleTrackDirectClick(track.id);
                            }
                          }}
                          tabIndex={0}
                          role="button"
                          className={`group relative flex-1 flex flex-col justify-between p-4 rounded-sm border transition-all duration-150 ${
                            isPlayableWorld
                              ? chosen
                                ? 'bg-[#122232] border-[#00E5FF] cursor-pointer'
                                : 'bg-[#0E141E] border-white/12 hover:border-[#00E5FF] cursor-pointer'
                              : chosen
                                ? 'bg-[#121620] border-white/25 cursor-not-allowed'
                                : 'bg-[#0B0F17] border-white/8 opacity-75 cursor-not-allowed'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                              <div className="text-[11px] font-mono-nums text-[#C8D1DE]/70">
                                Circuit 0{idx + 1} · {track.difficulty} · {surfLabel}
                              </div>
                              <h4 className="font-display text-lg font-bold uppercase tracking-wide text-[#F4F6FA] group-hover:text-[#00E5FF] transition-colors truncate mt-0.5">
                                {track.name}
                              </h4>
                            </div>

                            <span className="font-mono-nums text-sm font-bold text-[#00E5FF] shrink-0">
                              {track.lengthKm.toFixed(1)} km
                            </span>
                          </div>

                          <div className="mt-3 pt-2.5 border-t border-white/10 flex items-center justify-between gap-2 text-xs">
                            <span className="font-mono-nums text-[#C8D1DE]/80">
                              {track.defaultLaps ?? worldMeta.defaultLaps} Laps ·{' '}
                              {bestPos ? `Best P${bestPos}` : '8-Car Grid'}
                            </span>

                            {isPlayableWorld ? (
                              <span className="inline-flex items-center gap-1.5 font-display font-bold uppercase tracking-wider text-[#10B981] group-hover:text-[#00E5FF] whitespace-nowrap">
                                <Play className="w-3.5 h-3.5 fill-current" />
                                <span>Race Now</span>
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-[#F5B942] whitespace-nowrap">
                                <Lock className="w-3.5 h-3.5" />
                                <span>Locked</span>
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Quick World Switch Footer */}
                  <button
                    type="button"
                    onMouseEnter={onHoverSound}
                    onClick={() => setViewMode('worlds')}
                    className="w-full flex items-center justify-between px-4 py-3 bg-[#101621] border border-white/12 hover:border-[#00E5FF] text-xs font-semibold uppercase tracking-wider text-[#F4F6FA] rounded-sm cursor-pointer transition-colors"
                  >
                    <span className="inline-flex items-center gap-2">
                      <Flag className="w-3.5 h-3.5 text-[#00E5FF]" />
                      <span>Browse All {WORLD_CATALOG.length} Racing Worlds</span>
                    </span>
                    <span className="font-mono-nums text-[#C8D1DE]/75">
                      {WORLD_CATALOG.findIndex((w) => w.id === activeWorld.id) + 1} / {WORLD_CATALOG.length}
                    </span>
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
