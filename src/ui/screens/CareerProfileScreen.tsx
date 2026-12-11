import React, { useState } from 'react';
import { ArrowLeft, Award, Check, CheckCircle2, Lock, Play, Trophy } from 'lucide-react';
import { CAREER_CHAPTERS, CAREER_EVENTS } from '../../career/CareerData';
import { CareerEventManager } from '../../game/racing/CareerEventManager';
import { PlayerProfile } from '../../game/core/types';
import { getVehicleById } from '../../game/vehicles/vehicleCatalog';
import { getWorldById } from '../../game/tracks/worldCatalog';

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

  const activeVehicle = getVehicleById(profile.selectedVehicle);
  const activeWorld = getWorldById(profile.selectedWorld);

  const handleSaveName = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateDriverName(nameInput);
    setSavedFlag(true);
    window.setTimeout(() => setSavedFlag(false), 1800);
  };

  return (
    <div
      data-testid={`screen-${mode}`}
      className="fixed inset-0 z-30 flex items-stretch justify-start p-4 sm:p-8 pointer-events-none"
    >
      <div className="pointer-events-auto w-full max-w-[680px] max-h-full flex flex-col bg-[#0B0F17]/94 border border-white/14 rounded-sm overflow-hidden shadow-2xl">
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
                {mode === 'career' ? 'Career Tour' : 'Driver Profile'}
              </h2>
              <p className="text-xs text-[#C8D1DE]/75">
                {mode === 'career'
                  ? 'Progression roadmap, regional championships & credit payouts'
                  : 'Callsign identity, progression stats & garage summary'}
              </p>
            </div>
          </div>
          <div className="font-mono-nums text-sm font-bold text-[#F5B942]">
            {profile.credits.toLocaleString()} CR
          </div>
        </div>

        <div className="flex-1 overflow-y-auto vf-scroll p-5 space-y-6">
          {/* Profile Summary & Callsign Form */}
          <section className="p-4 bg-[#101621] border border-white/10 rounded-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="text-[11px] uppercase tracking-[0.2em] text-[#00E5FF]">
                  Driver License
                </div>
                <div className="font-display text-2xl font-bold text-[#F4F6FA] mt-0.5">
                  {profile.driverName}
                </div>
              </div>

              <div className="flex items-center gap-5 font-mono-nums text-xs">
                <div>
                  <div className="text-[#C8D1DE]/65">LEVEL</div>
                  <div className="text-base font-bold text-[#F4F6FA]">{profile.level}</div>
                </div>
                <div>
                  <div className="text-[#C8D1DE]/65">FLEET</div>
                  <div className="text-base font-bold text-[#00E5FF]">
                    {profile.unlockedVehicles.length} / 8
                  </div>
                </div>
                <div>
                  <div className="text-[#C8D1DE]/65">XP</div>
                  <div className="text-base font-bold text-[#F4F6FA]">{profile.xp}</div>
                </div>
              </div>
            </div>

            <form onSubmit={handleSaveName} className="flex flex-col sm:flex-row gap-2.5 pt-2 border-t border-white/8">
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
                className="flex-1 px-3 py-2 text-sm bg-[#080B10] border border-white/15 text-[#F4F6FA] focus:outline-none focus:border-[#00E5FF] rounded-sm"
              />
              <button
                type="submit"
                onMouseEnter={onHoverSound}
                className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-bold uppercase tracking-wider bg-[#00E5FF] text-[#080B10] hover:bg-[#49EEFF] cursor-pointer rounded-sm whitespace-nowrap"
              >
                {savedFlag ? <Check className="w-3.5 h-3.5" /> : <Award className="w-3.5 h-3.5" />}
                <span>{savedFlag ? 'Saved' : 'Update Callsign'}</span>
              </button>
            </form>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-1 text-xs">
              <div className="p-2.5 bg-[#080B10] border border-white/8 rounded-sm">
                <span className="text-[#C8D1DE]/65 block">Active Machine</span>
                <span className="font-display font-bold text-[#F4F6FA] truncate block">{activeVehicle.name}</span>
              </div>
              <div className="p-2.5 bg-[#080B10] border border-white/8 rounded-sm">
                <span className="text-[#C8D1DE]/65 block">Selected World</span>
                <span className="font-display font-bold text-[#F4F6FA] truncate block">{activeWorld.name}</span>
              </div>
              <div className="p-2.5 bg-[#080B10] border border-white/8 rounded-sm">
                <span className="text-[#C8D1DE]/65 block">Wins / Podiums</span>
                <span className="font-mono-nums font-bold text-[#F5B942]">
                  {profile.totalWins ?? 0} / {profile.totalPodiums ?? 0}
                </span>
              </div>
              <div className="p-2.5 bg-[#080B10] border border-white/8 rounded-sm">
                <span className="text-[#C8D1DE]/65 block">Career Cleared</span>
                <span className="font-mono-nums font-bold text-[#10B981]">
                  {(profile.completedCareerEvents ?? []).length} / {CAREER_EVENTS.length}
                </span>
              </div>
            </div>
          </section>

          {/* Playable Azure Coast Career Ladder */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold uppercase tracking-[0.2em] text-[#C8D1DE]/75">
                Azure Coast Career Events
              </h3>
              <span className="font-mono-nums text-[11px] text-[#00E5FF]">
                {(profile.completedCareerEvents ?? []).length} / {CAREER_EVENTS.length} Cleared
              </span>
            </div>

            {CAREER_EVENTS.map((evt) => {
              const unlocked = careerHelper.isEventUnlocked(evt.id, profile);
              const completed = careerHelper.isEventCompleted(evt.id, profile);
              const unlockVehicleName = evt.unlocksVehicleId
                ? getVehicleById(evt.unlocksVehicleId).name
                : null;
              return (
                <div
                  key={evt.id}
                  data-testid={`career-event-${evt.id}`}
                  className={`p-3.5 border rounded-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                    completed
                      ? 'bg-[#0E1E1B] border-[#10B981]/50'
                      : unlocked
                        ? 'bg-[#101621] border-[#00E5FF]/45'
                        : 'bg-[#0B0F17] border-white/8 opacity-75'
                  }`}
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono-nums text-[11px] text-[#00E5FF]">
                        EVT 0{evt.order}
                      </span>
                      <span className="font-display text-sm sm:text-base font-bold uppercase text-[#F4F6FA]">
                        {evt.title}
                      </span>
                      {completed && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase text-[#10B981]">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Cleared</span>
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#C8D1DE]/80">{evt.subtitle}</p>
                    <div className="flex items-center gap-3 text-[11px] font-mono-nums text-[#C8D1DE]/70 flex-wrap">
                      <span>{evt.recommendedDifficulty.toUpperCase()} AI</span>
                      <span>{evt.laps} Laps</span>
                      <span className="text-[#F5B942]">+{evt.rewardCredits.toLocaleString()} CR</span>
                      {unlockVehicleName && (
                        <span className="text-[#00E5FF]">Unlocks {unlockVehicleName}</span>
                      )}
                    </div>
                  </div>

                  {unlocked ? (
                    <button
                      type="button"
                      data-testid={`career-launch-${evt.id}`}
                      onMouseEnter={onHoverSound}
                      onClick={() => onStartCareerEvent(evt.id)}
                      className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-display font-bold uppercase tracking-wider bg-[#00E5FF] text-[#080B10] hover:bg-[#49EEFF] cursor-pointer rounded-sm shrink-0 whitespace-nowrap"
                    >
                      <Play className="w-3.5 h-3.5" />
                      <span>{completed ? 'Replay Event' : 'Race Event'}</span>
                    </button>
                  ) : (
                    <div className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-mono-nums text-[#C8D1DE]/60 border border-white/10 rounded-sm shrink-0 whitespace-nowrap">
                      <Lock className="w-3.5 h-3.5" />
                      <span>Locked</span>
                    </div>
                  )}
                </div>
              );
            })}
          </section>

          {/* Career Tour Chapters */}
          <section className="space-y-2.5">
            <h3 className="text-xs font-semibold uppercase tracking-[0.2em] text-[#C8D1DE]/75">
              Career Series Roadmap
            </h3>
            {CAREER_CHAPTERS.map((chapter) => (
              <div
                key={chapter.id}
                className={`p-4 border rounded-sm ${
                  chapter.unlockedByDefault
                    ? 'bg-[#101621] border-[#00E5FF]/40'
                    : 'bg-[#0B0F17] border-white/8 opacity-85'
                }`}
              >
                <div className="flex items-center justify-between gap-3 mb-1">
                  <div className="flex items-center gap-2.5">
                    <span className="font-mono-nums text-xs text-[#00E5FF]">
                      CH {chapter.chapterNumber}
                    </span>
                    <span className="font-display text-base font-bold uppercase text-[#F4F6FA]">
                      {chapter.title}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 font-mono-nums text-xs text-[#F5B942]">
                    {chapter.unlockedByDefault ? (
                      <Trophy className="w-3.5 h-3.5" />
                    ) : (
                      <Lock className="w-3.5 h-3.5 text-[#C8D1DE]/60" />
                    )}
                    <span>+{chapter.rewardCredits.toLocaleString()} CR</span>
                  </div>
                </div>
                <p className="text-xs text-[#C8D1DE]/80 leading-relaxed">{chapter.summary}</p>
              </div>
            ))}
          </section>
        </div>
      </div>
    </div>
  );
};
