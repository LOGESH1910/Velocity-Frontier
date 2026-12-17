import React, { useState } from 'react';
import { ArrowLeft, Award, Check, CheckCircle2, Flag, Lock, Play, Trophy } from 'lucide-react';
import {
  CAREER_CHAPTERS,
  CAREER_EVENTS,
  CAREER_HERO_IMAGE,
  CAREER_RIVALS,
  CareerChapter,
  CareerEventDefinition,
} from '../../career/CareerData';
import { CareerEventManager } from '../../game/racing/CareerEventManager';
import { PlayerProfile } from '../../game/core/types';
import { VEHICLE_CATALOG, getVehicleById } from '../../game/vehicles/vehicleCatalog';
import { ACHIEVEMENTS_CATALOG } from '../../progression/ProgressionManager';
import { WORLD_PRESENTATION, getWorldById } from '../../game/tracks/worldCatalog';
import { CinematicMediaBackdrop } from '../components/CinematicMediaBackdrop';

interface CareerProfileScreenProps {
  mode: 'career' | 'profile';
  profile: PlayerProfile;
  onUpdateDriverName: (name: string) => void;
  onStartCareerEvent: (eventId: string) => void;
  onBack: () => void;
  onHoverSound: () => void;
}

const careerHelper = new CareerEventManager();

export const CareerProfileScreen: React.FC<CareerProfileScreenProps> = ({
  mode,
  profile,
  onUpdateDriverName,
  onStartCareerEvent,
  onBack,
  onHoverSound,
}) => {
  const [nameInput, setNameInput] = useState(profile.driverName);
  const [savedFlag, setSavedFlag] = useState(false);

  const completedIds = profile.completedCareerEvents ?? [];
  const currentActiveEvent: CareerEventDefinition =
    CAREER_EVENTS.find(
      (evt) =>
        careerHelper.isEventUnlocked(evt.id, profile) &&
        !careerHelper.isEventCompleted(evt.id, profile),
    ) ?? CAREER_EVENTS[CAREER_EVENTS.length - 1];

  const [selectedChapterId, setSelectedChapterId] = useState<string>(
    currentActiveEvent.chapterId || CAREER_CHAPTERS[0].id,
  );

  const activeVehicle = getVehicleById(profile.selectedVehicle);
  const activeWorld = getWorldById(profile.selectedWorld);

  const clearedCount = CAREER_EVENTS.filter((e) => completedIds.includes(e.id)).length;
  const championshipPct = Math.round((clearedCount / Math.max(1, CAREER_EVENTS.length)) * 100);
  const trophiesEarnedCount = CAREER_CHAPTERS.filter(
    (ch) => Boolean(profile.worldTrophies?.[ch.worldId]),
  ).length;

  const selectedChapter: CareerChapter =
    CAREER_CHAPTERS.find((c) => c.id === selectedChapterId) ?? CAREER_CHAPTERS[0];
  const chapterRival = CAREER_RIVALS.find((r) => r.chapterId === selectedChapter.id) ?? CAREER_RIVALS[0];
  const rivalVehicle = getVehicleById(chapterRival.vehicleId);
  const chapterEvents = CAREER_EVENTS.filter((e) => e.chapterId === selectedChapter.id);
  const chapterWorld = getWorldById(selectedChapter.worldId);
  const chapterHeroImg =
    selectedChapter.worldId === 'azure_coast'
      ? CAREER_HERO_IMAGE
      : WORLD_PRESENTATION[selectedChapter.worldId]?.imageUrl ?? CAREER_HERO_IMAGE;
  const chapterActiveEvent =
    chapterEvents.find(
      (evt) =>
        careerHelper.isEventUnlocked(evt.id, profile) &&
        !careerHelper.isEventCompleted(evt.id, profile),
    ) ?? chapterEvents[0];

  // XP level progression (1,000 XP per level)
  const xpIntoLevel = profile.xp % 1000;
  const xpNeededForNext = 1000 - xpIntoLevel;
  const xpProgressPct = Math.min(100, Math.round((xpIntoLevel / 1000) * 100));

  const isChapterUnlocked = (chapter: CareerChapter) =>
    chapter.unlockedByDefault ||
    (chapter.prerequisiteEventId ? completedIds.includes(chapter.prerequisiteEventId) : true);

  const handleSaveName = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateDriverName(nameInput);
    setSavedFlag(true);
    window.setTimeout(() => setSavedFlag(false), 1800);
  };

  return (
    <div
      data-testid={`screen-${mode}`}
      className="fixed inset-0 z-30 flex items-stretch justify-center p-3 sm:p-6 pointer-events-none"
    >
      <div className="pointer-events-auto w-full max-w-[1340px] max-h-full flex flex-col bg-[#080B10]/96 border border-white/12 rounded-sm overflow-hidden shadow-2xl">
        {/* Top Bar */}
        <header className="flex items-center justify-between gap-3 px-4 py-3 sm:px-6 sm:py-3.5 border-b border-white/10 bg-[#0B0F17]">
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
            <h2 className="font-display text-base sm:text-xl font-bold uppercase tracking-wider text-[#F4F6FA] truncate">
              {mode === 'career' ? 'World Tour Championship' : 'Driver Profile'}
            </h2>
          </div>

          <div className="flex items-center gap-4 text-xs font-mono-nums shrink-0">
            <span className="hidden sm:inline text-[#C8D1DE]">
              {trophiesEarnedCount}/{CAREER_CHAPTERS.length} Trophies · Lv {profile.level}
            </span>
            <span className="font-bold text-[#F5B942] whitespace-nowrap">
              {profile.credits.toLocaleString()} CR
            </span>
          </div>
        </header>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto vf-scroll p-4 sm:p-6 space-y-6">
          {mode === 'career' ? (
            <>
              {/* 1. Large Cinematic Chapter Hero Dashboard */}
              <section className="relative overflow-hidden rounded-sm border border-white/14 min-h-[240px] sm:min-h-[275px] flex flex-col justify-between p-5 sm:p-7">
                <CinematicMediaBackdrop
                  imageUrl={chapterHeroImg}
                  alt={selectedChapter.title}
                  worldId={selectedChapter.worldId}
                  scrimClassName="bg-gradient-to-r from-[#080B10]/96 via-[#080B10]/78 to-[#080B10]/35"
                />

                <div className="relative z-10 flex flex-col lg:flex-row lg:items-end justify-between gap-6">
                  <div className="max-w-2xl space-y-2.5">
                    <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-[#00E5FF]">
                      <span>Series {selectedChapter.chapterNumber} Championship</span>
                      <span className="text-white/30">·</span>
                      <span className="text-[#C8D1DE]">{chapterWorld.name}</span>
                      <span className="text-white/30">·</span>
                      <span className="text-[#F5B942]">
                        {profile.worldTrophies?.[selectedChapter.worldId]
                          ? `${selectedChapter.trophyName} Claimed`
                          : `Trophy: ${selectedChapter.trophyName}`}
                      </span>
                    </div>
                    <h1 className="font-display text-3xl sm:text-4xl lg:text-5xl font-extrabold uppercase tracking-wide text-[#F4F6FA] leading-[1.05] text-balance">
                      {selectedChapter.title}
                    </h1>
                    <p className="text-sm sm:text-[15px] text-[#C8D1DE]/90 max-w-xl leading-relaxed">
                      {selectedChapter.summary}
                    </p>
                  </div>

                  <div className="shrink-0">
                    {chapterActiveEvent && careerHelper.isEventUnlocked(chapterActiveEvent.id, profile) ? (
                      <button
                        type="button"
                        onMouseEnter={onHoverSound}
                        onClick={() => onStartCareerEvent(chapterActiveEvent.id)}
                        className="inline-flex items-center justify-center gap-2.5 px-6 py-3.5 bg-[#00E5FF] text-[#080B10] font-display text-sm font-extrabold uppercase tracking-wider rounded-sm cursor-pointer hover:bg-[#49EEFF] transition-colors whitespace-nowrap"
                      >
                        <Play className="w-4 h-4 fill-current" />
                        <span>Enter {chapterActiveEvent.title}</span>
                      </button>
                    ) : (
                      <div className="inline-flex items-center gap-2 px-5 py-3 bg-[#101621]/90 border border-white/15 text-xs font-semibold uppercase tracking-wider text-[#F5B942] rounded-sm">
                        <Lock className="w-4 h-4" />
                        <span>Clear Previous Series to Unlock</span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Global Career Metrics */}
                <div className="relative z-10 mt-6 pt-5 border-t border-white/12 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
                  <div>
                    <div className="text-[11px] uppercase tracking-wider text-[#C8D1DE]/70">
                      Driver Level
                    </div>
                    <div className="font-display text-xl sm:text-2xl font-bold text-[#F4F6FA] font-mono-nums mt-0.5">
                      Level {profile.level}
                    </div>
                    <div className="mt-1.5 h-1.5 w-full bg-[#121721] overflow-hidden rounded-xs">
                      <div
                        className="h-full bg-[#00E5FF] transition-all duration-300"
                        style={{ width: `${xpProgressPct}%` }}
                      />
                    </div>
                  </div>

                  <div>
                    <div className="text-[11px] uppercase tracking-wider text-[#C8D1DE]/70">
                      Championship Points
                    </div>
                    <div className="font-mono-nums text-xl sm:text-2xl font-bold text-[#00E5FF] mt-0.5">
                      {(profile.championshipPoints ?? 0).toLocaleString()} PTS
                    </div>
                    <div className="text-[11px] font-mono-nums text-[#C8D1DE]/75 mt-0.5">
                      {xpNeededForNext} XP to Level {profile.level + 1}
                    </div>
                  </div>

                  <div>
                    <div className="text-[11px] uppercase tracking-wider text-[#C8D1DE]/70">
                      Credits Bank
                    </div>
                    <div className="font-mono-nums text-xl sm:text-2xl font-bold text-[#F5B942] mt-0.5">
                      {profile.credits.toLocaleString()} CR
                    </div>
                    <div className="text-[11px] text-[#C8D1DE]/75 mt-0.5">
                      {activeVehicle.name} Selected
                    </div>
                  </div>

                  <div>
                    <div className="text-[11px] uppercase tracking-wider text-[#C8D1DE]/70">
                      World Tour Events
                    </div>
                    <div className="font-mono-nums text-xl sm:text-2xl font-bold text-[#F4F6FA] mt-0.5">
                      {clearedCount} / {CAREER_EVENTS.length} Cleared
                    </div>
                    <div className="text-[11px] font-mono-nums text-[#C8D1DE]/75 mt-0.5">
                      {profile.totalWins ?? 0} Wins · {profile.totalPodiums ?? 0} Podiums
                    </div>
                  </div>

                  <div className="col-span-2 sm:col-span-1">
                    <div className="flex items-center justify-between text-[11px] uppercase tracking-wider text-[#C8D1DE]/70">
                      <span>World Trophies</span>
                      <span className="font-mono-nums font-bold text-[#10B981]">
                        {championshipPct}%
                      </span>
                    </div>
                    <div className="font-display text-lg sm:text-xl font-bold text-[#F4F6FA] mt-0.5 truncate">
                      {trophiesEarnedCount} / {CAREER_CHAPTERS.length} Cups
                    </div>
                    <div className="mt-1.5 h-1.5 w-full bg-[#121721] overflow-hidden rounded-xs">
                      <div
                        className="h-full bg-[#10B981] transition-all duration-300"
                        style={{ width: `${championshipPct}%` }}
                      />
                    </div>
                  </div>
                </div>
              </section>

              {/* 2. Regional Championship Selector (5 Worlds) */}
              <section aria-label="Regional Championships" className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display text-lg font-bold uppercase tracking-wider text-[#F4F6FA]">
                    5 Regional Championships
                  </h3>
                  <span className="text-xs text-[#C8D1DE]/70">
                    Select a Regional Series to view its stages
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
                  {CAREER_CHAPTERS.map((chapter) => {
                    const chEvents = CAREER_EVENTS.filter((e) => e.chapterId === chapter.id);
                    const chCleared = chEvents.filter((e) => completedIds.includes(e.id)).length;
                    const chUnlocked = isChapterUnlocked(chapter);
                    const hasTrophy = Boolean(profile.worldTrophies?.[chapter.worldId]);
                    const isSelected = selectedChapter.id === chapter.id;

                    return (
                      <button
                        key={chapter.id}
                        type="button"
                        data-testid={`career-chapter-${chapter.id}`}
                        onMouseEnter={onHoverSound}
                        onClick={() => setSelectedChapterId(chapter.id)}
                        className={`text-left p-3.5 border rounded-sm cursor-pointer transition-all ${
                          isSelected
                            ? 'bg-[#122232] border-[#00E5FF]'
                            : hasTrophy
                              ? 'bg-[#0D1E1B] border-[#10B981]/50 hover:border-[#10B981]'
                              : chUnlocked
                                ? 'bg-[#101621] border-white/14 hover:border-white/30'
                                : 'bg-[#0B0F17] border-white/8 opacity-75 hover:opacity-95'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 text-[11px] font-mono-nums">
                          <span className="text-[#00E5FF] font-bold">Series {chapter.chapterNumber}</span>
                          {hasTrophy ? (
                            <Trophy className="w-3.5 h-3.5 text-[#F5B942]" />
                          ) : chUnlocked ? (
                            <span className="text-[#10B981]">
                              {chCleared}/{chEvents.length}
                            </span>
                          ) : (
                            <Lock className="w-3.5 h-3.5 text-[#C8D1DE]/60" />
                          )}
                        </div>
                        <div className="font-display text-sm font-bold uppercase text-[#F4F6FA] mt-1 truncate">
                          {chapter.title}
                        </div>
                        <div className="text-[11px] text-[#C8D1DE]/75 mt-0.5 truncate">
                          {hasTrophy ? `${chapter.trophyName}` : `+${chapter.rewardCredits.toLocaleString()} CR Finale`}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* Stage Rival Spotlight */}
              <section className="p-4 bg-[#0D131D] border border-white/12 rounded-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="text-[10px] font-semibold uppercase tracking-[0.2em]" style={{ color: chapterRival.accentColor }}>
                    {chapterRival.title}
                  </div>
                  <div className="font-display text-lg font-bold uppercase text-[#F4F6FA]">
                    {chapterRival.name} · <span className="text-[#00E5FF]">{rivalVehicle.name}</span>
                  </div>
                  <p className="text-xs text-[#C8D1DE]/80">
                    "{chapterRival.quote}" — <span className="text-[#C8D1DE]">{chapterRival.style}</span>
                  </p>
                </div>
                <div className="text-[11px] font-mono-nums text-[#F5B942] shrink-0">
                  REP: {(profile.reputation ?? 0).toLocaleString()}
                </div>
              </section>

              {/* 3. Large Visual Career Event Cards for Active Championship */}
              <section
                aria-label="Championship Events"
                className={`grid grid-cols-1 gap-4 sm:gap-5 ${
                  chapterEvents.length === 3 ? 'lg:grid-cols-3' : 'lg:grid-cols-2'
                }`}
              >
                {chapterEvents.map((evt) => {
                  const unlocked = careerHelper.isEventUnlocked(evt.id, profile);
                  const completed = careerHelper.isEventCompleted(evt.id, profile);
                  const bestPos = profile.bestTrackPositions?.[evt.trackId];
                  const unlockVehicleName = evt.unlocksVehicleId
                    ? getVehicleById(evt.unlocksVehicleId).name
                    : null;
                  const cardProgress = completed ? 100 : unlocked ? (bestPos ? 55 : 20) : 0;

                  return (
                    <article
                      key={evt.id}
                      data-testid={`career-event-${evt.id}`}
                      onClick={() => {
                        if (unlocked) onStartCareerEvent(evt.id);
                      }}
                      onKeyDown={(e) => {
                        if (unlocked && (e.key === 'Enter' || e.key === ' ')) {
                          e.preventDefault();
                          onStartCareerEvent(evt.id);
                        }
                      }}
                      tabIndex={unlocked ? 0 : -1}
                      role={unlocked ? 'button' : undefined}
                      className={`group relative min-h-[290px] sm:min-h-[320px] flex flex-col justify-between overflow-hidden rounded-sm border transition-all duration-200 ${
                        unlocked
                          ? completed
                            ? 'border-[#10B981]/55 hover:border-[#10B981] cursor-pointer hover:-translate-y-0.5'
                            : 'border-white/16 hover:border-[#00E5FF] cursor-pointer hover:-translate-y-0.5'
                          : 'border-white/10 opacity-75 cursor-not-allowed'
                      }`}
                    >
                      <CinematicMediaBackdrop
                        imageUrl={evt.imageUrl}
                        alt={`${evt.title} on ${evt.trackName}`}
                        worldId={evt.worldId}
                        imgClassName={`transition-transform duration-500 ${
                          unlocked ? 'group-hover:scale-105' : 'grayscale-[55%] opacity-55'
                        }`}
                        scrimClassName="bg-gradient-to-t from-[#080B10] via-[#080B10]/72 to-[#080B10]/20"
                      />

                      <div className="relative z-10 flex items-center justify-between gap-3 p-5">
                        <div className="flex items-center gap-2 text-xs font-medium text-[#C8D1DE]">
                          <span className="font-mono-nums font-bold text-[#00E5FF]">
                            Stage {evt.order}
                          </span>
                          <span className="text-white/30">·</span>
                          <span>{evt.category}</span>
                        </div>

                        <div className="flex items-center gap-1.5 text-xs font-semibold">
                          {completed ? (
                            <span className="inline-flex items-center gap-1 text-[#10B981]">
                              <CheckCircle2 className="w-4 h-4" />
                              <span>Cleared</span>
                            </span>
                          ) : unlocked ? (
                            <span className="text-[#00E5FF]">Unlocked</span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-[#C8D1DE]/80">
                              <Lock className="w-3.5 h-3.5" />
                              <span>Locked</span>
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="relative z-10 p-5 pt-0 space-y-4">
                        <div>
                          <h3 className="font-display text-2xl sm:text-3xl font-extrabold uppercase tracking-wide text-[#F4F6FA] group-hover:text-[#00E5FF] transition-colors">
                            {evt.title}
                          </h3>
                          <p className="text-xs sm:text-sm text-[#C8D1DE]/85 mt-1">
                            {evt.trackName} · {evt.subtitle}
                          </p>
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3 border-t border-white/12 text-xs">
                          <div>
                            <span className="block text-[10px] uppercase tracking-wider text-[#C8D1DE]/65">
                              AI Pace
                            </span>
                            <span className="font-semibold text-[#F5B942]">{evt.difficultyLabel}</span>
                          </div>
                          <div>
                            <span className="block text-[10px] uppercase tracking-wider text-[#C8D1DE]/65">
                              Format
                            </span>
                            <span className="font-mono-nums font-semibold text-[#F4F6FA]">
                              {evt.laps} Laps · P{evt.targetPosition}+
                            </span>
                          </div>
                          <div>
                            <span className="block text-[10px] uppercase tracking-wider text-[#C8D1DE]/65">
                              Class
                            </span>
                            <span className="font-semibold text-[#F4F6FA] truncate block">
                              {evt.recommendedClass}
                            </span>
                          </div>
                          <div>
                            <span className="block text-[10px] uppercase tracking-wider text-[#C8D1DE]/65">
                              Best
                            </span>
                            <span className="font-mono-nums font-bold text-[#00E5FF]">
                              {bestPos ? `P${bestPos}` : '--'}
                            </span>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                          <div className="flex flex-wrap items-center gap-3 text-xs font-mono-nums">
                            <span className="font-bold text-[#F5B942]">
                              +{evt.rewardCredits.toLocaleString()} CR
                            </span>
                            <span className="text-white/25">·</span>
                            <span className="font-bold text-[#00E5FF]">+{evt.rewardXp} XP</span>
                            {unlockVehicleName && (
                              <>
                                <span className="text-white/25">·</span>
                                <span className="text-[#10B981] font-semibold">
                                  Unlocks {unlockVehicleName}
                                </span>
                              </>
                            )}
                          </div>

                          {unlocked ? (
                            <button
                              type="button"
                              data-testid={`career-launch-${evt.id}`}
                              onClick={(e) => {
                                e.stopPropagation();
                                onStartCareerEvent(evt.id);
                              }}
                              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-display font-bold uppercase tracking-wider bg-[#00E5FF] text-[#080B10] hover:bg-[#49EEFF] cursor-pointer rounded-sm whitespace-nowrap shrink-0"
                            >
                              <Play className="w-3.5 h-3.5 fill-current" />
                              <span>{completed ? 'Replay Event' : 'Enter Event'}</span>
                            </button>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 text-xs font-mono-nums text-[#C8D1DE]/70">
                              <Lock className="w-3.5 h-3.5" />
                              <span>Clear Stage {evt.order - 1}</span>
                            </span>
                          )}
                        </div>

                        <div className="h-1 w-full bg-white/10 overflow-hidden rounded-xs">
                          <div
                            className={`h-full transition-all duration-300 ${
                              completed ? 'bg-[#10B981]' : unlocked ? 'bg-[#00E5FF]' : 'bg-white/20'
                            }`}
                            style={{ width: `${cardProgress}%` }}
                          />
                        </div>
                      </div>
                    </article>
                  );
                })}
              </section>
            </>
          ) : (
            /* Driver Profile & World Trophy Cabinet Mode */
            <section className="max-w-4xl mx-auto p-5 sm:p-6 bg-[#101621] border border-white/12 rounded-sm space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="text-xs font-medium uppercase tracking-wider text-[#00E5FF]">
                    Driver License
                  </div>
                  <div className="font-display text-2xl sm:text-3xl font-bold text-[#F4F6FA] mt-0.5">
                    {profile.driverName}
                  </div>
                </div>

                <div className="flex items-center gap-6 font-mono-nums text-xs">
                  <div>
                    <div className="text-[#C8D1DE]/65">Level</div>
                    <div className="text-lg font-bold text-[#F4F6FA]">{profile.level}</div>
                  </div>
                  <div>
                    <div className="text-[#C8D1DE]/65">Fleet</div>
                    <div className="text-lg font-bold text-[#00E5FF]">
                      {profile.unlockedVehicles.length} / {VEHICLE_CATALOG.length}
                    </div>
                  </div>
                  <div>
                    <div className="text-[#C8D1DE]/65">Reputation</div>
                    <div className="text-lg font-bold text-[#10B981]">
                      {(profile.reputation ?? 0).toLocaleString()}
                    </div>
                  </div>
                  <div>
                    <div className="text-[#C8D1DE]/65">Points</div>
                    <div className="text-lg font-bold text-[#F5B942]">
                      {profile.championshipPoints ?? 0}
                    </div>
                  </div>
                  <div>
                    <div className="text-[#C8D1DE]/65">XP</div>
                    <div className="text-lg font-bold text-[#F4F6FA]">{profile.xp}</div>
                  </div>
                </div>
              </div>

              {/* Sponsor Contracts & Active Challenges */}
              <div className="pt-2 border-t border-white/10 grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-3.5 bg-[#080B10] border border-white/10 rounded-sm space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-display font-bold uppercase tracking-wider text-[#F4F6FA]">
                      Sponsor Affiliation
                    </span>
                    <span className="font-mono-nums text-[#F5B942]">
                      {(profile.reputation ?? 0) >= 1200
                        ? 'APEX WORKS PRO'
                        : (profile.reputation ?? 0) >= 400
                          ? 'HORIZON RACING'
                          : 'CLUBSPORT ROOKIE'}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#C8D1DE]/75">
                    Earn Reputation in Street Races, Career Stages, and Free-Roam discoveries to advance sponsor tiers.
                  </p>
                  <div className="h-1.5 bg-[#121721] overflow-hidden rounded-xs">
                    <div
                      className="h-full bg-[#F5B942]"
                      style={{ width: `${Math.min(100, Math.round(((profile.reputation ?? 0) / 1200) * 100))}%` }}
                    />
                  </div>
                </div>

                <div className="p-3.5 bg-[#080B10] border border-white/10 rounded-sm space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-display font-bold uppercase tracking-wider text-[#F4F6FA]">
                      Daily &amp; Tour Challenges
                    </span>
                    <span className="font-mono-nums text-[#10B981]">LIVE</span>
                  </div>
                  <div className="space-y-1 text-[11px] font-mono-nums text-[#C8D1DE]">
                    <div className="flex justify-between">
                      <span>Win 3 Competitive Races</span>
                      <span className="text-[#00E5FF]">{Math.min(3, profile.totalWins ?? 0)}/3</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Clear 4 Driving Activities</span>
                      <span className="text-[#00E5FF]">
                        {Math.min(4, Object.values(profile.activityRecords ?? {}).filter((r) => r?.completed).length)}/4
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span>Scout 5 World Landmarks</span>
                      <span className="text-[#00E5FF]">
                        {Math.min(5, profile.discoveredLocations?.length ?? 0)}/5
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              <form
                onSubmit={handleSaveName}
                className="flex flex-col sm:flex-row gap-2.5 pt-3 border-t border-white/10"
              >
                <label className="sr-only" htmlFor="driver-callsign-input">
                  Driver Callsign
                </label>
                <input
                  id="driver-callsign-input"
                  type="text"
                  maxLength={24}
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  placeholder="Enter driver callsign"
                  className="flex-1 px-3 py-2.5 text-sm bg-[#080B10] border border-white/15 text-[#F4F6FA] focus:outline-none focus:border-[#00E5FF] rounded-sm"
                />
                <button
                  type="submit"
                  onMouseEnter={onHoverSound}
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-xs font-bold uppercase tracking-wider bg-[#00E5FF] text-[#080B10] hover:bg-[#49EEFF] cursor-pointer rounded-sm whitespace-nowrap"
                >
                  {savedFlag ? <Check className="w-3.5 h-3.5" /> : <Award className="w-3.5 h-3.5" />}
                  <span>{savedFlag ? 'Saved' : 'Update Callsign'}</span>
                </button>
              </form>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1 text-xs">
                <div className="p-3 bg-[#080B10] border border-white/10 rounded-sm">
                  <span className="text-[#C8D1DE]/65 block">Active Machine</span>
                  <span className="font-display font-bold text-[#F4F6FA] truncate block mt-0.5">
                    {activeVehicle.name}
                  </span>
                </div>
                <div className="p-3 bg-[#080B10] border border-white/10 rounded-sm">
                  <span className="text-[#C8D1DE]/65 block">Selected World</span>
                  <span className="font-display font-bold text-[#F4F6FA] truncate block mt-0.5">
                    {activeWorld.name}
                  </span>
                </div>
                <div className="p-3 bg-[#080B10] border border-white/10 rounded-sm">
                  <span className="text-[#C8D1DE]/65 block">Wins / Podiums</span>
                  <span className="font-mono-nums font-bold text-[#F5B942] mt-0.5 block">
                    {profile.totalWins ?? 0} / {profile.totalPodiums ?? 0}
                  </span>
                </div>
                <div className="p-3 bg-[#080B10] border border-white/10 rounded-sm">
                  <span className="text-[#C8D1DE]/65 block">Career Cleared</span>
                  <span className="font-mono-nums font-bold text-[#10B981] mt-0.5 block">
                    {clearedCount} / {CAREER_EVENTS.length}
                  </span>
                </div>
              </div>

              {/* World Trophy Cabinet */}
              <div className="pt-2 border-t border-white/10 space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-display font-bold uppercase tracking-wider text-[#F4F6FA]">
                    World Tour Trophy Cabinet
                  </span>
                  <span className="font-mono-nums text-[#F5B942]">
                    {trophiesEarnedCount} / {CAREER_CHAPTERS.length} Claimed
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-5 gap-2.5">
                  {CAREER_CHAPTERS.map((ch) => {
                    const earned = Boolean(profile.worldTrophies?.[ch.worldId]);
                    return (
                      <div
                        key={ch.id}
                        className={`p-3 border rounded-sm text-xs ${
                          earned
                            ? 'bg-[#0D1E1B] border-[#F5B942]/55'
                            : 'bg-[#080B10] border-white/10 opacity-70'
                        }`}
                      >
                        <Trophy
                          className={`w-4 h-4 ${earned ? 'text-[#F5B942]' : 'text-[#C8D1DE]/35'}`}
                        />
                        <div className="font-display font-bold uppercase text-[#F4F6FA] mt-1.5 truncate">
                          {ch.trophyName}
                        </div>
                        <div className="text-[11px] text-[#C8D1DE]/70 truncate mt-0.5">
                          {getWorldById(ch.worldId).name}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Achievements */}
              <div className="pt-2 border-t border-white/10 space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-display font-bold uppercase tracking-wider text-[#F4F6FA]">
                    Career &amp; Exploration Achievements
                  </span>
                  <span className="font-mono-nums text-[#00E5FF]">
                    {(profile.achievements ?? []).length} / {ACHIEVEMENTS_CATALOG.length} Unlocked
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {ACHIEVEMENTS_CATALOG.map((ach) => {
                    const earned = (profile.achievements ?? []).includes(ach.id);
                    return (
                      <div
                        key={ach.id}
                        className={`p-3 border rounded-sm text-xs ${
                          earned ? 'bg-[#0E241E] border-[#10B981]/55' : 'bg-[#080B10] border-white/10 opacity-65'
                        }`}
                      >
                        <div className="font-display font-bold uppercase text-[#F4F6FA]">{ach.title}</div>
                        <div className="text-[11px] text-[#C8D1DE]/75 mt-0.5">{ach.description}</div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="pt-2 border-t border-white/10 flex items-center justify-between text-xs text-[#C8D1DE]/75">
                <span className="inline-flex items-center gap-1.5">
                  <Flag className="w-3.5 h-3.5 text-[#00E5FF]" />
                  <span>{xpNeededForNext} XP until Level {profile.level + 1}</span>
                </span>
                <span className="font-mono-nums">{championshipPct}% World Tour Cleared</span>
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
};
