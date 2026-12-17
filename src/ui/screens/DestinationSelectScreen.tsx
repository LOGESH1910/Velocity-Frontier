import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowUpDown,
  Award,
  Car,
  CheckCircle2,
  CloudRain,
  Compass,
  Filter,
  Flag,
  Globe2,
  Layers,
  Lock,
  MapPin,
  Play,
  Star,
  Trophy,
} from 'lucide-react';
import {
  AIDifficulty,
  GameModeId,
  PlayerProfile,
  TrackDefinition,
  VehicleId,
  WeatherPresetId,
  WorldId,
} from '../../game/core/types';
import { SURFACE_PROFILES } from '../../game/physics/SurfacePhysicsManager';
import { getWeatherMeta, WEATHER_CATALOG } from '../../game/rendering/GraphicsQualityManager';
import { buildTrackMapGeometry } from '../../game/tracks/trackGeometry';
import {
  GAME_MODES,
  WORLD_CATALOG,
  WORLD_PRESENTATION,
  getWorldById,
} from '../../game/tracks/worldCatalog';
import { getVehicleById } from '../../game/vehicles/vehicleCatalog';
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

type SelectionStage = 'worlds' | 'tracks' | 'preview';
type StatusFilter = 'all' | 'unlocked' | 'locked' | 'completed' | 'not_completed';
type DifficultyFilter = 'all' | 'Beginner' | 'Intermediate' | 'Pro' | 'Apex';
type SortKey = 'number' | 'difficulty' | 'distance' | 'best';

const DIFFICULTY_RANK: Record<TrackDefinition['difficulty'], number> = {
  Beginner: 1,
  Intermediate: 2,
  Pro: 3,
  Apex: 4,
};

const DIFFICULTY_LABEL_MAP: Record<DifficultyFilter, string> = {
  all: 'All',
  Beginner: 'Easy',
  Intermediate: 'Medium',
  Pro: 'Hard',
  Apex: 'Expert',
};

function formatLapTime(ms?: number): string {
  if (!ms || !Number.isFinite(ms)) return '--:--.--';
  const totalSec = ms / 1000;
  const mins = Math.floor(totalSec / 60);
  const secs = Math.floor(totalSec % 60);
  const cs = Math.floor((ms % 1000) / 10);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(cs).padStart(2, '0')}`;
}

interface DestinationSelectScreenProps {
  profile: PlayerProfile;
  weatherPreset: WeatherPresetId;
  onSelectWeather: (weatherPreset: WeatherPresetId) => void;
  onSelectWorld: (worldId: WorldId) => void;
  onSelectVehicle?: (vehicleId: VehicleId) => void;
  onSelectMode: (modeId: GameModeId) => void;
  onSelectDifficulty: (difficulty: AIDifficulty) => void;
  onStartRace: (trackId: string) => void;
  onStartFreeRoam?: (worldId: WorldId) => void;
  onBack: () => void;
  onHoverSound: () => void;
}

export const DestinationSelectScreen: React.FC<DestinationSelectScreenProps> = ({
  profile,
  weatherPreset,
  onSelectWeather,
  onSelectWorld,
  onSelectVehicle,
  onSelectMode,
  onSelectDifficulty,
  onStartRace,
  onStartFreeRoam,
  onBack,
  onHoverSound,
}) => {
  const [stage, setStage] = useState<SelectionStage>('worlds');
  const activeWorld = getWorldById(profile.selectedWorld);
  const [selectedTrackId, setSelectedTrackId] = useState<string>(activeWorld.tracks[0].id);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [difficultyFilter, setDifficultyFilter] = useState<DifficultyFilter>('all');
  const [sortBy, setSortBy] = useState<SortKey>('number');
  const [lockedNotice, setLockedNotice] = useState<string | null>(null);

  const isPlayableWorld = Boolean(activeWorld.playable);
  const activeTrack =
    activeWorld.tracks.find((t) => t.id === selectedTrackId) ?? activeWorld.tracks[0];
  const worldMeta = WORLD_PRESENTATION[activeWorld.id];
  const activeVehicle = getVehicleById(profile.selectedVehicle);

  const activeWorldCompletedCount = activeWorld.tracks.filter((t) =>
    Boolean(profile.bestTrackPositions?.[t.id]),
  ).length;
  const activeWorldUnlockedCount = activeWorld.tracks.filter(
    (t) => isPlayableWorld && t.playable !== false,
  ).length;
  const activeWorldCompletionPct = Math.round(
    (activeWorldCompletedCount / Math.max(1, activeWorld.tracks.length)) * 100,
  );

  const handleBackNavigation = () => {
    if (stage === 'preview') {
      setStage('tracks');
      return;
    }
    if (stage === 'tracks') {
      setStage('worlds');
      return;
    }
    onBack();
  };

  const handleSelectWorldAndOpenGallery = (worldId: WorldId) => {
    onSelectWorld(worldId);
    const w = getWorldById(worldId);
    setSelectedTrackId(w.tracks[0].id);
    setStatusFilter('all');
    setDifficultyFilter('all');
    setLockedNotice(null);
    setStage('tracks');
  };

  const handleOpenTrackPreview = (track: TrackDefinition) => {
    setSelectedTrackId(track.id);
    setLockedNotice(null);
    setStage('preview');
  };

  const handleLaunchSelectedTrack = (trackId: string) => {
    const target = activeWorld.tracks.find((t) => t.id === trackId) ?? activeTrack;
    const trackPlayable = isPlayableWorld && target.playable !== false;
    if (trackPlayable) {
      setLockedNotice(null);
      onStartRace(target.id);
    } else {
      setLockedNotice(`${target.name} is currently locked.`);
    }
  };

  const filteredAndSortedTracks = useMemo(() => {
    const indexed = activeWorld.tracks.map((track, idx) => ({
      track,
      number: idx + 1,
      unlocked: isPlayableWorld && track.playable !== false,
      completed: Boolean(profile.bestTrackPositions?.[track.id]),
      bestTime: profile.bestTrackTimes?.[track.id] ?? Number.MAX_SAFE_INTEGER,
    }));

    const filtered = indexed.filter((item) => {
      if (statusFilter === 'unlocked' && !item.unlocked) return false;
      if (statusFilter === 'locked' && item.unlocked) return false;
      if (statusFilter === 'completed' && !item.completed) return false;
      if (statusFilter === 'not_completed' && item.completed) return false;
      if (difficultyFilter !== 'all' && item.track.difficulty !== difficultyFilter) return false;
      return true;
    });

    filtered.sort((a, b) => {
      if (sortBy === 'difficulty') {
        return DIFFICULTY_RANK[a.track.difficulty] - DIFFICULTY_RANK[b.track.difficulty];
      }
      if (sortBy === 'distance') {
        return a.track.lengthKm - b.track.lengthKm;
      }
      if (sortBy === 'best') {
        return a.bestTime - b.bestTime;
      }
      return a.number - b.number;
    });

    return filtered;
  }, [
    activeWorld.tracks,
    difficultyFilter,
    isPlayableWorld,
    profile.bestTrackPositions,
    profile.bestTrackTimes,
    sortBy,
    statusFilter,
  ]);

  const previewGeometry = useMemo(() => buildTrackMapGeometry(activeTrack.id), [activeTrack.id]);
  const supportedWeatherList = useMemo(() => {
    const allowed = activeTrack.supportedWeather ?? worldMeta.availableWeather;
    return WEATHER_CATALOG.filter((w) => allowed.includes(w.id));
  }, [activeTrack.supportedWeather, worldMeta.availableWeather]);

  return (
    <div
      data-testid="screen-play"
      className="fixed inset-0 z-30 flex items-stretch justify-center p-2.5 sm:p-5 pointer-events-none overflow-x-hidden"
    >
      <div className="pointer-events-auto w-full max-w-[1400px] max-h-full flex flex-col bg-[#080B10]/96 border border-white/12 rounded-sm overflow-hidden shadow-2xl">
        {/* Top Bar with Step-by-Step Back Navigation & Breadcrumb */}
        <header className="flex flex-wrap items-center justify-between gap-2.5 px-3.5 py-2.5 sm:px-6 sm:py-3.5 border-b border-white/10 bg-[#0B0F17]">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <button
              type="button"
              data-testid="selection-back-btn"
              onMouseEnter={onHoverSound}
              onClick={handleBackNavigation}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold uppercase tracking-wider bg-[#121721] border border-white/14 text-[#F4F6FA] hover:border-[#00E5FF] cursor-pointer rounded-sm whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>
                {stage === 'preview'
                  ? 'Tracks'
                  : stage === 'tracks'
                    ? 'Worlds'
                    : 'Menu'}
              </span>
            </button>

            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#00E5FF] truncate">
                <button
                  type="button"
                  onClick={() => setStage('worlds')}
                  className="hover:underline cursor-pointer"
                >
                  Worlds
                </button>
                {stage !== 'worlds' && (
                  <>
                    <span className="text-white/30">/</span>
                    <button
                      type="button"
                      onClick={() => setStage('tracks')}
                      className="hover:underline cursor-pointer truncate"
                    >
                      {activeWorld.name}
                    </button>
                  </>
                )}
                {stage === 'preview' && (
                  <>
                    <span className="text-white/30">/</span>
                    <span className="text-[#F5B942] truncate">{activeTrack.name}</span>
                  </>
                )}
              </div>
              <h2 className="font-display text-sm sm:text-xl font-bold uppercase tracking-wider text-[#F4F6FA] truncate">
                {stage === 'worlds'
                  ? 'World Selection'
                  : stage === 'tracks'
                    ? `${activeWorld.name} — Track Gallery`
                    : `${activeTrack.name} — Circuit Preview`}
              </h2>
            </div>
          </div>

          {/* Right Action Strip: Free Roam + Stage Switcher */}
          <div className="flex items-center gap-2 shrink-0">
            {onStartFreeRoam && isPlayableWorld && (
              <button
                type="button"
                data-testid="map-free-roam-btn"
                onMouseEnter={onHoverSound}
                onClick={() => onStartFreeRoam(activeWorld.id)}
                className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-2 text-[11px] sm:text-xs font-display font-bold uppercase tracking-wider bg-[#10B981] text-[#080B10] hover:bg-[#34D399] rounded-sm cursor-pointer whitespace-nowrap"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>Free Roam</span>
              </button>
            )}

            <div className="flex items-center gap-1 p-1 bg-[#121721] border border-white/10 rounded-sm">
              <button
                type="button"
                data-testid="view-all-worlds-btn"
                onMouseEnter={onHoverSound}
                onClick={() => setStage('worlds')}
                className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 text-[11px] sm:text-xs font-semibold uppercase tracking-wider rounded-xs cursor-pointer whitespace-nowrap transition-colors ${
                  stage === 'worlds'
                    ? 'bg-[#00E5FF] text-[#080B10]'
                    : 'text-[#C8D1DE] hover:text-[#F4F6FA]'
                }`}
              >
                <Globe2 className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Worlds</span>
              </button>

              <button
                type="button"
                data-testid="view-tracks-btn"
                onMouseEnter={onHoverSound}
                onClick={() => setStage('tracks')}
                className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 text-[11px] sm:text-xs font-semibold uppercase tracking-wider rounded-xs cursor-pointer whitespace-nowrap transition-colors ${
                  stage === 'tracks'
                    ? 'bg-[#00E5FF] text-[#080B10]'
                    : 'text-[#C8D1DE] hover:text-[#F4F6FA]'
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Tracks</span>
              </button>

              <button
                type="button"
                data-testid="view-circuit-map-btn"
                onMouseEnter={onHoverSound}
                onClick={() => setStage('preview')}
                className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 text-[11px] sm:text-xs font-semibold uppercase tracking-wider rounded-xs cursor-pointer whitespace-nowrap transition-colors ${
                  stage === 'preview'
                    ? 'bg-[#00E5FF] text-[#080B10]'
                    : 'text-[#C8D1DE] hover:text-[#F4F6FA]'
                }`}
              >
                <Compass className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Preview</span>
              </button>
            </div>
          </div>
        </header>

        {/* Scrollable Workspace */}
        <div className="flex-1 overflow-y-auto overflow-x-hidden vf-scroll p-3.5 sm:p-6 space-y-5">
          {stage === 'worlds' && (
            /* ============================================================
               STAGE 1: CINEMATIC WORLD SELECTION + DYNAMIC ENVIRONMENT HERO
               ============================================================ */
            <div className="space-y-5">
              {/* Dynamic Selected World Environment Preview Hero */}
              <section
                aria-label="Selected World Preview"
                className="relative overflow-hidden rounded-sm border border-[#00E5FF]/40 min-h-[220px] sm:min-h-[260px] flex flex-col justify-between p-5 sm:p-7"
              >
                <CinematicMediaBackdrop
                  imageUrl={worldMeta.imageUrl}
                  alt={`${activeWorld.name} — ${activeWorld.subtitle}`}
                  worldId={activeWorld.id}
                  palette={activeWorld.palette}
                  imgClassName="scale-[1.03] transition-transform duration-700"
                  scrimClassName="bg-gradient-to-r from-[#080B10]/96 via-[#080B10]/76 to-[#080B10]/30"
                />

                <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="px-2 py-0.5 bg-[#00E5FF] text-[#080B10] font-mono-nums font-bold rounded-xs">
                      WORLD {activeWorld.index}
                    </span>
                    <span className="px-2 py-0.5 bg-[#080B10]/85 border border-white/14 text-[#F4F6FA] rounded-xs">
                      {worldMeta.categoryLabel}
                    </span>
                    <span className="text-[#F5B942] font-medium">{worldMeta.weatherSummary}</span>
                  </div>
                  {profile.worldTrophies?.[activeWorld.id] && (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-[#0D1E1B]/90 border border-[#F5B942]/50 text-[#F5B942] font-semibold rounded-xs">
                      <Trophy className="w-3.5 h-3.5" />
                      <span>World Trophy Claimed</span>
                    </span>
                  )}
                </div>

                <div className="relative z-10 flex flex-col lg:flex-row lg:items-end justify-between gap-5 mt-4">
                  <div className="max-w-2xl space-y-2">
                    <h1 className="font-display text-3xl sm:text-4xl lg:text-5xl font-extrabold uppercase tracking-wide text-[#F4F6FA] leading-none">
                      {activeWorld.name}
                    </h1>
                    <p className="text-xs sm:text-sm text-[#C8D1DE]/90 leading-relaxed">
                      {activeWorld.atmosphere}. {worldMeta.surfaceSummary}.
                    </p>
                    <div className="flex flex-wrap items-center gap-4 pt-1 text-xs font-mono-nums">
                      <span className="text-[#00E5FF] font-bold">
                        {activeWorldUnlockedCount}/{activeWorld.tracks.length} Circuits Unlocked
                      </span>
                      <span className="text-[#10B981] font-bold">
                        {activeWorldCompletedCount}/{activeWorld.tracks.length} Completed ({activeWorldCompletionPct}%)
                      </span>
                      <span className="text-[#C8D1DE]">{worldMeta.difficultyLabel}</span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                    <button
                      type="button"
                      data-testid="hero-explore-tracks-btn"
                      onMouseEnter={onHoverSound}
                      onClick={() => setStage('tracks')}
                      className="inline-flex items-center gap-2 px-5 py-3 bg-[#00E5FF] text-[#080B10] hover:bg-[#49EEFF] font-display text-xs sm:text-sm font-extrabold uppercase tracking-wider rounded-sm cursor-pointer transition-colors"
                    >
                      <Flag className="w-4 h-4" />
                      <span>Browse {activeWorld.tracks.length} Circuits</span>
                    </button>
                  </div>
                </div>
              </section>

              {/* Five Cinematic Environment World Cards */}
              <section aria-label="Five Racing Worlds" className="space-y-3">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h3 className="font-display text-lg sm:text-xl font-bold uppercase tracking-wider text-[#F4F6FA]">
                    Select Racing Destination
                  </h3>
                  <span className="text-xs text-[#C8D1DE]/75">
                    {WORLD_CATALOG.length} Playable Open-World Regions · {WORLD_CATALOG.reduce((s, w) => s + w.tracks.length, 0)} Circuits
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 sm:gap-5">
                  {WORLD_CATALOG.map((world) => {
                    const meta = WORLD_PRESENTATION[world.id];
                    const playable = Boolean(world.playable);
                    const selected = profile.selectedWorld === world.id;
                    const hasTrophy = Boolean(profile.worldTrophies?.[world.id]);
                    const unlockedTracksCount = playable
                      ? world.tracks.filter((t) => t.playable !== false).length
                      : 0;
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
                        onMouseEnter={() => {
                          onHoverSound();
                          if (profile.selectedWorld !== world.id) {
                            onSelectWorld(world.id);
                          }
                        }}
                        onClick={() => handleSelectWorldAndOpenGallery(world.id)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            handleSelectWorldAndOpenGallery(world.id);
                          }
                        }}
                        tabIndex={0}
                        role="button"
                        className={`group relative aspect-[16/10] sm:aspect-video flex flex-col justify-between overflow-hidden rounded-sm border p-4 sm:p-5 cursor-pointer transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_14px_38px_rgba(0,229,255,0.16)] ${
                          selected
                            ? 'border-[#00E5FF] ring-1 ring-[#00E5FF]/55 shadow-[0_0_28px_rgba(0,229,255,0.2)]'
                            : playable
                              ? 'border-white/16 hover:border-[#00E5FF]'
                              : 'border-white/10 opacity-75 hover:border-white/30'
                        }`}
                      >
                        <CinematicMediaBackdrop
                          imageUrl={meta.imageUrl}
                          alt={`${world.name} — ${world.subtitle}`}
                          worldId={world.id}
                          palette={world.palette}
                          imgClassName={`transition-transform duration-700 ${
                            playable ? 'group-hover:scale-108' : 'grayscale-[40%] opacity-65'
                          }`}
                          scrimClassName="bg-gradient-to-t from-[#080B10] via-[#080B10]/68 to-[#080B10]/20 group-hover:via-[#080B10]/55 transition-colors"
                        />

                        {/* Top Badge Row */}
                        <div className="relative z-10 flex items-center justify-between gap-2 text-[11px]">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="font-mono-nums font-bold px-2 py-0.5 bg-[#080B10]/85 border border-white/15 text-[#00E5FF] rounded-xs">
                              {world.index}
                            </span>
                            <span className="px-2 py-0.5 bg-[#080B10]/75 text-[#F4F6FA] font-medium rounded-xs truncate">
                              {meta.categoryLabel}
                            </span>
                          </div>

                          {hasTrophy ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-[#0D1E1B]/90 border border-[#F5B942]/45 font-semibold text-[#F5B942] rounded-xs shrink-0">
                              <Trophy className="w-3 h-3" />
                              <span>Champion</span>
                            </span>
                          ) : playable ? (
                            <span
                              className={`px-2 py-0.5 rounded-xs font-semibold shrink-0 ${
                                selected
                                  ? 'bg-[#00E5FF] text-[#080B10]'
                                  : 'bg-[#080B10]/80 text-[#10B981]'
                              }`}
                            >
                              {selected ? 'Selected' : 'Unlocked'}
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-[#080B10]/85 text-[#F5B942] rounded-xs shrink-0">
                              <Lock className="w-3 h-3" />
                              <span>Locked</span>
                            </span>
                          )}
                        </div>

                        {/* Bottom Title, Description, Weather, Completion */}
                        <div className="relative z-10 space-y-2.5">
                          <div>
                            <h4 className="font-display text-xl sm:text-2xl font-extrabold uppercase tracking-wide text-[#F4F6FA] group-hover:text-[#00E5FF] transition-colors leading-tight">
                              {world.name}
                            </h4>
                            <p className="text-[11px] sm:text-xs text-[#C8D1DE]/88 line-clamp-2 mt-0.5">
                              {world.atmosphere}
                            </p>
                          </div>

                          <div className="grid grid-cols-3 gap-2 pt-2 border-t border-white/14 text-[10px] sm:text-[11px] font-mono-nums">
                            <div>
                              <span className="block text-[9px] uppercase text-[#C8D1DE]/65">Circuits</span>
                              <span className="font-bold text-[#F4F6FA]">
                                {unlockedTracksCount}/{world.tracks.length} Open
                              </span>
                            </div>
                            <div className="truncate">
                              <span className="block text-[9px] uppercase text-[#C8D1DE]/65">Weather</span>
                              <span className="font-semibold text-[#F5B942] truncate block">
                                {meta.weatherSummary.split(' · ')[0]}
                              </span>
                            </div>
                            <div className="text-right">
                              <span className="block text-[9px] uppercase text-[#C8D1DE]/65">Progress</span>
                              <span className="font-bold text-[#00E5FF]">{completionPct}%</span>
                            </div>
                          </div>

                          <div className="h-1 w-full bg-white/12 overflow-hidden rounded-xs">
                            <div
                              className="h-full bg-[#00E5FF] transition-all duration-300"
                              style={{ width: `${completionPct}%` }}
                            />
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </section>
            </div>
          )}

          {stage === 'tracks' && (
            /* ============================================================
               STAGE 2: DEDICATED TRACK GALLERY WITH FILTERS & SORTING
               ============================================================ */
            <div className="space-y-4">
              {/* World Gallery Banner Strip */}
              <section className="relative overflow-hidden rounded-sm border border-white/14 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <CinematicMediaBackdrop
                  imageUrl={worldMeta.imageUrl}
                  alt={activeWorld.name}
                  worldId={activeWorld.id}
                  palette={activeWorld.palette}
                  imgClassName="opacity-35 scale-105"
                  scrimClassName="bg-gradient-to-r from-[#080B10]/96 via-[#080B10]/85 to-[#080B10]/65"
                />
                <div className="relative z-10 space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-[#00E5FF]">
                    <span>World {activeWorld.index}</span>
                    <span className="text-white/30">·</span>
                    <span>{worldMeta.categoryLabel}</span>
                    <span className="text-white/30">·</span>
                    <span className="text-[#F5B942]">{worldMeta.weatherSummary}</span>
                  </div>
                  <h3 className="font-display text-2xl sm:text-3xl font-extrabold uppercase tracking-wide text-[#F4F6FA]">
                    {activeWorld.name} Circuits
                  </h3>
                  <p className="text-xs text-[#C8D1DE]/85 max-w-2xl">
                    {activeWorld.atmosphere}. Select any circuit card below to inspect its route telemetry and launch.
                  </p>
                </div>

                <div className="relative z-10 flex items-center gap-4 text-xs font-mono-nums shrink-0 bg-[#080B10]/80 border border-white/12 px-4 py-2.5 rounded-sm">
                  <div>
                    <span className="block text-[9px] uppercase text-[#C8D1DE]/65">Available</span>
                    <strong className="text-[#00E5FF]">
                      {activeWorldUnlockedCount}/{activeWorld.tracks.length}
                    </strong>
                  </div>
                  <div className="w-px h-7 bg-white/12" />
                  <div>
                    <span className="block text-[9px] uppercase text-[#C8D1DE]/65">Completed</span>
                    <strong className="text-[#10B981]">
                      {activeWorldCompletedCount}/{activeWorld.tracks.length} ({activeWorldCompletionPct}%)
                    </strong>
                  </div>
                </div>
              </section>

              {/* Filters & Sorting Bar */}
              <section
                aria-label="Track Filters and Sorting"
                className="p-3 sm:p-4 bg-[#0B0F17] border border-white/12 rounded-sm flex flex-col lg:flex-row lg:items-center justify-between gap-3"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-[#C8D1DE]/75 mr-1">
                    <Filter className="w-3.5 h-3.5 text-[#00E5FF]" />
                    <span>Status:</span>
                  </span>
                  {(
                    [
                      { id: 'all', label: 'All' },
                      { id: 'unlocked', label: 'Unlocked' },
                      { id: 'locked', label: 'Locked' },
                      { id: 'completed', label: 'Completed' },
                      { id: 'not_completed', label: 'Not Completed' },
                    ] as { id: StatusFilter; label: string }[]
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      data-testid={`filter-status-${f.id}`}
                      onClick={() => setStatusFilter(f.id)}
                      className={`px-2.5 py-1 text-[11px] font-semibold uppercase rounded-xs border cursor-pointer transition-colors ${
                        statusFilter === f.id
                          ? 'bg-[#00E5FF] text-[#080B10] border-[#00E5FF]'
                          : 'bg-[#121721] text-[#C8D1DE] border-white/10 hover:border-white/30'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}

                  <span className="text-white/20 mx-1 hidden sm:inline">|</span>
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-[#C8D1DE]/75 mr-1">
                    Pace:
                  </span>
                  {(['all', 'Beginner', 'Intermediate', 'Pro', 'Apex'] as DifficultyFilter[]).map((df) => (
                    <button
                      key={df}
                      type="button"
                      data-testid={`filter-diff-${df}`}
                      onClick={() => setDifficultyFilter(df)}
                      className={`px-2.5 py-1 text-[11px] font-semibold uppercase rounded-xs border cursor-pointer transition-colors ${
                        difficultyFilter === df
                          ? 'bg-[#F5B942] text-[#080B10] border-[#F5B942]'
                          : 'bg-[#121721] text-[#C8D1DE] border-white/10 hover:border-white/30'
                      }`}
                    >
                      {DIFFICULTY_LABEL_MAP[df]}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <ArrowUpDown className="w-3.5 h-3.5 text-[#00E5FF]" />
                  <label htmlFor="track-sort-select" className="text-[11px] uppercase text-[#C8D1DE]/75">
                    Sort:
                  </label>
                  <select
                    id="track-sort-select"
                    data-testid="track-sort-select"
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as SortKey)}
                    className="px-2.5 py-1.5 text-xs bg-[#121721] border border-white/15 text-[#F4F6FA] rounded-sm cursor-pointer"
                  >
                    <option value="number">Track Number</option>
                    <option value="difficulty">Difficulty</option>
                    <option value="distance">Distance</option>
                    <option value="best">Personal Best</option>
                  </select>
                </div>
              </section>

              {/* Track Cards Gallery */}
              {filteredAndSortedTracks.length === 0 ? (
                <div className="p-8 bg-[#0B0F17] border border-white/10 rounded-sm text-center space-y-2">
                  <p className="text-sm text-[#C8D1DE]">
                    No circuits match the current filter combination in {activeWorld.name}.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setStatusFilter('all');
                      setDifficultyFilter('all');
                    }}
                    className="px-4 py-2 text-xs font-bold uppercase bg-[#00E5FF] text-[#080B10] rounded-sm cursor-pointer"
                  >
                    Reset Filters
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 sm:gap-5">
                  {filteredAndSortedTracks.map(({ track, number, unlocked, completed }, idx) => {
                    const surfLabel = SURFACE_PROFILES[track.surfaceType ?? 'dry_asphalt'].label;
                    const bestPos = profile.bestTrackPositions?.[track.id];
                    const bestTime = profile.bestTrackTimes?.[track.id];
                    const isSelected = activeTrack.id === track.id;

                    return (
                      <article
                        key={track.id}
                        data-testid={`track-${track.id}`}
                        onMouseEnter={onHoverSound}
                        onClick={() => handleOpenTrackPreview(track)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            handleOpenTrackPreview(track);
                          }
                        }}
                        tabIndex={0}
                        role="button"
                        className={`group flex flex-col overflow-hidden rounded-sm border bg-[#0C111B] cursor-pointer transition-all duration-200 hover:-translate-y-1 hover:shadow-[0_12px_32px_rgba(0,229,255,0.14)] ${
                          isSelected
                            ? 'border-[#00E5FF] ring-1 ring-[#00E5FF]/45'
                            : 'border-white/14 hover:border-[#00E5FF]'
                        }`}
                      >
                        {/* Large 16:9 Track Environment Image */}
                        <div className="relative aspect-video w-full overflow-hidden bg-[#080B10]">
                          <CinematicMediaBackdrop
                            imageUrl={track.imageUrl ?? worldMeta.imageUrl}
                            alt={`${track.name} — ${activeWorld.name}`}
                            worldId={activeWorld.id}
                            palette={activeWorld.palette}
                            lazy={idx > 2}
                            imgClassName={`transition-transform duration-500 ${
                              unlocked ? 'group-hover:scale-106' : 'grayscale-[45%] opacity-60'
                            }`}
                            scrimClassName="bg-gradient-to-t from-[#0C111B] via-[#0C111B]/25 to-transparent"
                          />

                          <div className="relative z-10 h-full flex flex-col justify-between p-3.5">
                            <div className="flex items-center justify-between gap-2 text-[11px] font-mono-nums">
                              <span className="px-2 py-0.5 bg-[#080B10]/88 border border-white/15 text-[#00E5FF] font-bold rounded-xs">
                                TRACK 0{number}
                              </span>

                              <div className="flex items-center gap-1.5">
                                {bestPos && bestPos <= 3 && (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-[#F5B942] text-[#080B10] font-bold rounded-xs">
                                    <Star className="w-3 h-3 fill-current" />
                                    <span>P{bestPos}</span>
                                  </span>
                                )}
                                {completed ? (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-[#10B981] text-[#080B10] font-bold rounded-xs">
                                    <CheckCircle2 className="w-3 h-3" />
                                    <span>Cleared</span>
                                  </span>
                                ) : unlocked ? (
                                  <span className="px-2 py-0.5 bg-[#080B10]/85 border border-white/15 text-[#F4F6FA] rounded-xs">
                                    {track.difficulty}
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-[#080B10]/88 text-[#F5B942] rounded-xs">
                                    <Lock className="w-3 h-3" />
                                    <span>Locked</span>
                                  </span>
                                )}
                              </div>
                            </div>

                            <div className="text-[11px] font-semibold uppercase tracking-wider text-[#00E5FF]">
                              {track.category ?? `${activeWorld.name} Circuit`}
                            </div>
                          </div>
                        </div>

                        {/* Track Card Metadata & Launch Prompt */}
                        <div className="flex-1 p-4 flex flex-col justify-between gap-3">
                          <div>
                            <h4 className="font-display text-lg sm:text-xl font-extrabold uppercase tracking-wide text-[#F4F6FA] group-hover:text-[#00E5FF] transition-colors">
                              {track.name}
                            </h4>
                            {track.description && (
                              <p className="text-xs text-[#C8D1DE]/80 mt-1 line-clamp-2 leading-relaxed">
                                {track.description}
                              </p>
                            )}
                          </div>

                          <div className="grid grid-cols-2 gap-x-3 gap-y-2 pt-3 border-t border-white/10 text-[11px] font-mono-nums">
                            <div>
                              <span className="block text-[9px] uppercase text-[#C8D1DE]/60">Distance</span>
                              <span className="font-bold text-[#F4F6FA]">
                                {track.lengthKm.toFixed(1)} km · {track.defaultLaps ?? worldMeta.defaultLaps} Laps
                              </span>
                            </div>
                            <div>
                              <span className="block text-[9px] uppercase text-[#C8D1DE]/60">Surface</span>
                              <span className="font-semibold text-[#C8D1DE]">{surfLabel}</span>
                            </div>
                            <div>
                              <span className="block text-[9px] uppercase text-[#C8D1DE]/60">Best Lap</span>
                              <span className="font-bold text-[#00E5FF]">{formatLapTime(bestTime)}</span>
                            </div>
                            <div>
                              <span className="block text-[9px] uppercase text-[#C8D1DE]/60">Best Finish</span>
                              <span className="font-bold text-[#F5B942]">
                                {bestPos ? `P${bestPos}` : 'Unattempted'}
                              </span>
                            </div>
                          </div>

                          <div className="pt-2 flex items-center justify-between text-xs font-display font-bold uppercase tracking-wider">
                            <span className="text-[#C8D1DE]/75">{track.difficulty} Pace</span>
                            <span className="inline-flex items-center gap-1.5 text-[#00E5FF] group-hover:translate-x-0.5 transition-transform">
                              <span>View Track</span>
                              <Play className="w-3.5 h-3.5 fill-current" />
                            </span>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {stage === 'preview' && (
            /* ============================================================
               STAGE 3: LARGE TRACK PREVIEW, VEHICLE, RACE SETTINGS & LAUNCH
               ============================================================ */
            <div className="space-y-4">
              {lockedNotice && (
                <div className="px-4 py-2.5 bg-[#1B1410] border border-[#F5B942]/45 rounded-sm text-xs text-[#F5B942]">
                  {lockedNotice}
                </div>
              )}

              <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.62fr)_minmax(340px,1fr)] gap-4 sm:gap-5 items-stretch">
                {/* Left: Large Interactive Circuit Map + 3D Flyover Toggle */}
                <CircuitMapVisualizer
                  world={activeWorld}
                  track={activeTrack}
                  weatherPreset={weatherPreset}
                  laps={activeTrack.defaultLaps ?? worldMeta.defaultLaps}
                  isPlayable={isPlayableWorld && activeTrack.playable !== false}
                  bestPosition={profile.bestTrackPositions?.[activeTrack.id]}
                  bestTimeMs={profile.bestTrackTimes?.[activeTrack.id]}
                  onLaunchTrack={handleLaunchSelectedTrack}
                />

                {/* Right: Track Specs, Vehicle, Mode, Difficulty, Weather & Prominent START RACE */}
                <div className="flex flex-col justify-between gap-3.5 bg-[#0B0F17] border border-white/12 rounded-sm p-4 sm:p-5">
                  <div className="space-y-4">
                    {/* Quick Track Switcher inside Preview */}
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-[#00E5FF]">
                        <span className="inline-flex items-center gap-1.5">
                          <MapPin className="w-3.5 h-3.5" />
                          <span>{activeWorld.name} Circuits</span>
                        </span>
                        <button
                          type="button"
                          onClick={() => setStage('tracks')}
                          className="hover:underline cursor-pointer"
                        >
                          All Circuits
                        </button>
                      </div>
                      <div className="flex items-center gap-1.5 overflow-x-auto vf-scroll pb-1">
                        {activeWorld.tracks.map((t, i) => (
                          <button
                            key={t.id}
                            type="button"
                            onClick={() => setSelectedTrackId(t.id)}
                            className={`px-2.5 py-1.5 text-[11px] font-semibold rounded-sm border cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                              t.id === activeTrack.id
                                ? 'bg-[#00E5FF] text-[#080B10] border-[#00E5FF]'
                                : 'bg-[#121721] text-[#C8D1DE] border-white/10 hover:border-white/30'
                            }`}
                          >
                            0{i + 1}. {t.name}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Track Technical Telemetry Summary */}
                    <div className="grid grid-cols-3 gap-2 p-3 bg-[#080B10] border border-white/10 rounded-sm text-xs font-mono-nums">
                      <div>
                        <span className="block text-[9px] uppercase text-[#C8D1DE]/65">Corners</span>
                        <strong className="text-[#F4F6FA]">{previewGeometry.turnsCount} Turns</strong>
                      </div>
                      <div>
                        <span className="block text-[9px] uppercase text-[#C8D1DE]/65">Elevation</span>
                        <strong className="text-[#F5B942]">
                          {previewGeometry.minElevationM}–{previewGeometry.maxElevationM}m
                        </strong>
                      </div>
                      <div>
                        <span className="block text-[9px] uppercase text-[#C8D1DE]/65">Status</span>
                        <strong className={profile.bestTrackPositions?.[activeTrack.id] ? 'text-[#10B981]' : 'text-[#00E5FF]'}>
                          {profile.bestTrackPositions?.[activeTrack.id]
                            ? `P${profile.bestTrackPositions[activeTrack.id]} Best`
                            : 'Ready'}
                        </strong>
                      </div>
                    </div>

                    {/* Vehicle Quick-Select */}
                    <div className="space-y-1.5">
                      <label
                        htmlFor="preview-vehicle-select"
                        className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-[#C8D1DE]/75"
                      >
                        <Car className="w-3.5 h-3.5 text-[#00E5FF]" />
                        <span>Selected Vehicle</span>
                      </label>
                      {onSelectVehicle ? (
                        <select
                          id="preview-vehicle-select"
                          data-testid="preview-vehicle-select"
                          value={profile.selectedVehicle}
                          onChange={(e) => onSelectVehicle(e.target.value as VehicleId)}
                          className="w-full px-3 py-2 text-xs font-semibold bg-[#101621] border border-white/15 text-[#F4F6FA] rounded-sm cursor-pointer"
                        >
                          {profile.unlockedVehicles.map((vid) => {
                            const v = getVehicleById(vid);
                            return (
                              <option key={vid} value={vid}>
                                {v.name} · {v.vehicleClass} ({v.powerKw} kW · {v.drivetrain})
                              </option>
                            );
                          })}
                        </select>
                      ) : (
                        <div className="px-3 py-2 text-xs font-semibold bg-[#101621] border border-white/12 text-[#F4F6FA] rounded-sm">
                          {activeVehicle.name} · {activeVehicle.vehicleClass}
                        </div>
                      )}
                    </div>

                    {/* Race Mode Selector */}
                    <div className="space-y-1.5">
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-[#C8D1DE]/75 block">
                        Race Format / Mode
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {GAME_MODES.map((mode) => {
                          const selected = profile.selectedMode === mode.id;
                          return (
                            <button
                              key={mode.id}
                              type="button"
                              onMouseEnter={onHoverSound}
                              onClick={() => onSelectMode(mode.id)}
                              className={`px-2.5 py-1.5 text-[11px] font-semibold rounded-sm border cursor-pointer whitespace-nowrap transition-colors ${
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
                    <div className="space-y-1.5">
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-[#C8D1DE]/75 block">
                        AI Difficulty
                      </span>
                      <div className="grid grid-cols-5 gap-1">
                        {AI_DIFFICULTY_OPTIONS.map((diff) => {
                          const selected = (profile.selectedDifficulty ?? 'medium') === diff.id;
                          return (
                            <button
                              key={diff.id}
                              type="button"
                              data-testid={`difficulty-${diff.id}`}
                              onMouseEnter={onHoverSound}
                              onClick={() => onSelectDifficulty(diff.id)}
                              className={`py-1.5 px-1 text-[10px] sm:text-[11px] font-semibold rounded-sm border cursor-pointer text-center truncate transition-colors ${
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

                    {/* Weather & Day/Night Preview */}
                    <div className="space-y-1.5">
                      <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-[#C8D1DE]/75">
                        <CloudRain className="w-3.5 h-3.5 text-[#00E5FF]" />
                        <span>Weather &amp; Time of Day</span>
                      </span>
                      <div className="grid grid-cols-3 gap-1.5">
                        {supportedWeatherList.map((w) => {
                          const selected = weatherPreset === w.id;
                          const wMeta = getWeatherMeta(w.id, activeWorld.id);
                          return (
                            <button
                              key={w.id}
                              type="button"
                              data-testid={`weather-${w.id}`}
                              onMouseEnter={onHoverSound}
                              onClick={() => onSelectWeather(w.id)}
                              className={`py-1.5 px-2 text-[11px] font-semibold rounded-sm border cursor-pointer truncate transition-colors ${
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

                  {/* Prominent START RACE + Personal Best Footer */}
                  <div className="pt-3 border-t border-white/12 space-y-2.5">
                    <div className="flex items-center justify-between text-[11px] font-mono-nums text-[#C8D1DE]">
                      <span className="inline-flex items-center gap-1">
                        <Award className="w-3.5 h-3.5 text-[#F5B942]" />
                        <span>Best Lap: {formatLapTime(profile.bestTrackTimes?.[activeTrack.id])}</span>
                      </span>
                      <span>{activeTrack.defaultLaps ?? worldMeta.defaultLaps} Laps</span>
                    </div>

                    <button
                      type="button"
                      data-testid="start-race-btn"
                      onMouseEnter={onHoverSound}
                      onClick={() => handleLaunchSelectedTrack(activeTrack.id)}
                      className="w-full flex items-center justify-center gap-2.5 py-3.5 px-5 bg-[#00E5FF] hover:bg-[#49EEFF] text-[#080B10] font-display text-sm sm:text-base font-extrabold uppercase tracking-wider rounded-sm cursor-pointer shadow-[0_0_24px_rgba(0,229,255,0.28)] transition-colors"
                    >
                      <Play className="w-4 h-4 fill-current" />
                      <span>Start Race · {activeTrack.name}</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
