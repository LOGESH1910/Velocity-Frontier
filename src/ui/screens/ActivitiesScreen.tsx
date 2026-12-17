import React from 'react';
import { ArrowLeft, Award, Flame, Play, Trophy } from 'lucide-react';
import { ActivityTypeId, PlayerProfile } from '../../game/core/types';
import { DRIVING_ACTIVITIES } from '../../game/racing/DrivingActivities';
import { getTrackById } from '../../game/tracks/worldCatalog';
import { CinematicMediaBackdrop } from '../components/CinematicMediaBackdrop';

interface ActivitiesScreenProps {
  profile: PlayerProfile;
  onStartActivity: (activityId: ActivityTypeId) => void;
  onBack: () => void;
  onHoverSound: () => void;
}

function formatTarget(val: number, unit: string): string {
  if (unit === 'MS') {
    const sec = (val / 1000).toFixed(1);
    return `${sec}s`;
  }
  return `${val.toLocaleString()} ${unit}`;
}

export const ActivitiesScreen: React.FC<ActivitiesScreenProps> = ({
  profile,
  onStartActivity,
  onBack,
  onHoverSound,
}) => {
  const records = profile.activityRecords ?? {};
  const completedCount = DRIVING_ACTIVITIES.filter((a) => records[a.id]?.completed).length;

  return (
    <div
      data-testid="screen-activities"
      className="fixed inset-0 z-30 flex items-stretch justify-center p-3 sm:p-6 pointer-events-none"
    >
      <div className="pointer-events-auto w-full max-w-[1360px] max-h-full flex flex-col bg-[#080B10]/96 border border-white/12 rounded-sm overflow-hidden shadow-2xl">
        {/* Header */}
        <header className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6 sm:py-4 border-b border-white/10 bg-[#0B0F17]">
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
              <div className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#00E5FF]">
                15 Precision, Stunt &amp; Pursuit Challenges
              </div>
              <h2 className="font-display text-lg sm:text-2xl font-extrabold uppercase tracking-wider text-[#F4F6FA] truncate">
                Driving Activities
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-3 text-xs font-mono-nums">
            <span className="px-3 py-1.5 bg-[#121721] border border-white/12 rounded-sm text-[#C8D1DE]">
              Cleared:{' '}
              <strong className="text-[#00E5FF]">
                {completedCount}/{DRIVING_ACTIVITIES.length}
              </strong>
            </span>
            <span className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#121721] border border-[#F5B942]/40 rounded-sm text-[#F5B942]">
              <Trophy className="w-3.5 h-3.5" />
              <span>{profile.credits.toLocaleString()} CR</span>
            </span>
          </div>
        </header>

        {/* Scrollable Grid of 8 Large Visual Activity Cards */}
        <div className="flex-1 overflow-y-auto vf-scroll p-4 sm:p-6">
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
            {DRIVING_ACTIVITIES.map((act, idx) => {
              const rec = records[act.id];
              const track = getTrackById(act.trackId);
              const medal = rec?.medal ?? 'none';

              return (
                <article
                  key={act.id}
                  data-testid={`activity-card-${act.id}`}
                  onMouseEnter={onHoverSound}
                  onClick={() => onStartActivity(act.id)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onStartActivity(act.id);
                    }
                  }}
                  tabIndex={0}
                  role="button"
                  className="group relative min-h-[280px] flex flex-col justify-between overflow-hidden rounded-sm border border-white/14 hover:border-[#00E5FF] p-4 sm:p-5 cursor-pointer transition-all duration-200 hover:-translate-y-0.5"
                >
                  <CinematicMediaBackdrop
                    imageUrl={act.imageUrl}
                    alt={`${act.title} — ${track.name}`}
                    worldId={act.worldId}
                    palette={['#00E5FF', '#F5B942', '#080B10']}
                    imgClassName="transition-transform duration-500 group-hover:scale-105"
                    scrimClassName="bg-gradient-to-t from-[#080B10] via-[#080B10]/78 to-[#080B10]/30"
                  />

                  {/* Top Badge Row */}
                  <div className="relative z-10 flex items-center justify-between gap-2 text-[11px] font-mono-nums">
                    <span className="px-2 py-0.5 bg-[#080B10]/85 border border-white/14 rounded-xs text-[#00E5FF] font-bold">
                      0{idx + 1} · {track.name}
                    </span>
                    {medal !== 'none' ? (
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-xs font-bold uppercase ${
                          medal === 'gold'
                            ? 'bg-[#F5B942] text-[#080B10]'
                            : medal === 'silver'
                              ? 'bg-[#C8D1DE] text-[#080B10]'
                              : 'bg-[#FF6A2B] text-[#080B10]'
                        }`}
                      >
                        <Award className="w-3 h-3" />
                        <span>{medal}</span>
                      </span>
                    ) : (
                      <span className="text-[#C8D1DE]/75 uppercase">Open</span>
                    )}
                  </div>

                  {/* Body + Targets + Action */}
                  <div className="relative z-10 space-y-3 mt-4">
                    <div>
                      <div className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#F5B942]">
                        {act.subtitle}
                      </div>
                      <h3 className="font-display text-xl font-extrabold uppercase tracking-wide text-[#F4F6FA] group-hover:text-[#00E5FF] transition-colors mt-0.5">
                        {act.title}
                      </h3>
                      <p className="text-xs text-[#C8D1DE]/85 mt-1 leading-relaxed line-clamp-2">
                        {act.description}
                      </p>
                    </div>

                    {/* Medal Targets & Best Record */}
                    <div className="grid grid-cols-2 gap-2 pt-2.5 border-t border-white/12 text-[11px] font-mono-nums">
                      <div>
                        <span className="block text-[9px] uppercase text-[#C8D1DE]/65">Gold Target</span>
                        <span className="text-[#F5B942] font-bold">
                          {formatTarget(act.targetGold, act.metricUnit)}
                        </span>
                      </div>
                      <div className="text-right">
                        <span className="block text-[9px] uppercase text-[#C8D1DE]/65">Best Record</span>
                        <span className="text-[#00E5FF] font-bold">
                          {rec && rec.bestMetric > 0
                            ? formatTarget(rec.bestMetric, act.metricUnit)
                            : '--'}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-2 text-xs">
                      <span className="inline-flex items-center gap-1 font-mono-nums text-[#10B981] font-semibold">
                        <Flame className="w-3.5 h-3.5" />
                        <span>Up to +{act.rewardCredits.gold.toLocaleString()} CR</span>
                      </span>
                      <span className="inline-flex items-center gap-1 font-display font-bold uppercase tracking-wider text-[#00E5FF]">
                        <Play className="w-3.5 h-3.5 fill-current" />
                        <span>Start</span>
                      </span>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
