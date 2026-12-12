import React from 'react';
import { Award, ListOrdered, RotateCcw, Trophy, Wrench } from 'lucide-react';
import { RaceResultSummary } from '../../game/core/types';
import { getWorldForTrackId, WORLD_CATALOG } from '../../game/tracks/worldCatalog';

interface PodiumScreenProps {
  result: RaceResultSummary;
  onShowFullResults: () => void;
  onRestart: () => void;
  onExitToGarage: () => void;
}

function formatMs(ms: number | null): string {
  if (ms === null || !Number.isFinite(ms)) return '--:--.--';
  const totalSec = Math.max(0, ms / 1000);
  const mins = Math.floor(totalSec / 60);
  const secs = Math.floor(totalSec % 60);
  const hundredths = Math.floor((ms % 1000) / 10);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(hundredths).padStart(2, '0')}`;
}

export const PodiumScreen: React.FC<PodiumScreenProps> = ({
  result,
  onShowFullResults,
  onRestart,
  onExitToGarage,
}) => {
  const top3 = result.standings.slice(0, 3);
  // Display visually as 2nd (left) · 1st (center) · 3rd (right)
  const ordered = [top3[1], top3[0], top3[2]].filter(Boolean);
  const worldName = result.trackId
    ? getWorldForTrackId(result.trackId).name
    : (WORLD_CATALOG.find((w) => w.tracks.some((t) => t.name === result.trackName))?.name ??
      'Azure Coast');

  return (
    <div
      data-testid="race-podium-overlay"
      className="fixed inset-0 z-40 pointer-events-none flex flex-col justify-between p-4 sm:p-8"
    >
      {/* Top Celebration Banner (leaves center 3D Podium cars cleanly visible!) */}
      <div className="pointer-events-auto mx-auto w-full max-w-[780px] bg-[#080B10]/88 border border-[#F5B942]/45 rounded-sm px-5 py-3.5 flex flex-wrap items-center justify-between gap-4 shadow-2xl">
        <div className="flex items-center gap-3">
          <Trophy className="w-7 h-7 text-[#F5B942] shrink-0" />
          <div>
            <div className="text-[10px] font-semibold uppercase tracking-[0.22em] text-[#00E5FF]">
              {worldName} Podium Ceremony · {result.trackName}
            </div>
            <h2 className="font-display text-xl sm:text-2xl font-extrabold uppercase text-[#F4F6FA]">
              Finished P{result.finalPosition} of {result.totalRacers}
            </h2>
          </div>
        </div>

        <div className="flex items-center gap-5 font-mono-nums text-xs">
          <div>
            <div className="text-[#C8D1DE]/65 uppercase">Prize Payout</div>
            <div className="text-base font-bold text-[#F5B942]">
              +{result.creditsEarned.toLocaleString()} CR
            </div>
          </div>
          <div>
            <div className="text-[#C8D1DE]/65 uppercase">XP Earned</div>
            <div className="text-base font-bold text-[#00E5FF]">+{result.xpEarned} XP</div>
          </div>
        </div>
      </div>

      {/* Bottom Top-3 Cards + Actions */}
      <div className="pointer-events-auto mx-auto w-full max-w-[820px] space-y-3">
        {result.careerEventTitle && (
          <div
            className={`px-4 py-2 rounded-sm border text-xs flex items-center justify-between gap-2 ${
              result.careerGoalMet
                ? 'bg-[#0E241E]/95 border-[#10B981]/55 text-[#10B981]'
                : 'bg-[#1D1510]/95 border-[#FF6A2B]/55 text-[#FF6A2B]'
            }`}
          >
            <div className="flex items-center gap-2 font-semibold">
              <Award className="w-4 h-4 shrink-0" />
              <span>
                {result.careerEventTitle}:{' '}
                {result.careerGoalMet ? 'Objective Cleared!' : 'Target Position Missed — Try Again'}
              </span>
            </div>
            {result.careerUnlockedLabel && (
              <span className="font-mono-nums text-[#F5B942]">{result.careerUnlockedLabel}</span>
            )}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          {ordered.map((racer) => {
            const isFirst = racer.position === 1;
            return (
              <div
                key={racer.racerId}
                className={`p-3 rounded-sm border bg-[#080B10]/92 ${
                  racer.isPlayer
                    ? 'border-[#00E5FF]'
                    : isFirst
                      ? 'border-[#F5B942]/70'
                      : 'border-white/14'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`font-display text-lg font-extrabold ${
                      isFirst
                        ? 'text-[#F5B942]'
                        : racer.position === 2
                          ? 'text-[#E2E8F0]'
                          : 'text-[#FF8A4C]'
                    }`}
                  >
                    P{racer.position}
                  </span>
                  <span className="font-mono-nums text-[11px] text-[#C8D1DE]/75">
                    #{racer.number} · {formatMs(racer.finishTimeMs)}
                  </span>
                </div>
                <div className="font-display text-sm font-bold text-[#F4F6FA] truncate mt-0.5">
                  {racer.name} {racer.isPlayer ? '(YOU)' : ''}
                </div>
                <div className="text-[11px] text-[#C8D1DE]/70 truncate">{racer.vehicleName}</div>
              </div>
            );
          })}
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5">
          <button
            type="button"
            data-testid="podium-results-btn"
            onClick={onShowFullResults}
            className="flex-1 flex items-center justify-center gap-2 px-4 py-3 bg-[#00E5FF] text-[#080B10] font-display text-sm font-bold uppercase tracking-wider rounded-sm cursor-pointer hover:bg-[#4EEFFF] whitespace-nowrap"
          >
            <ListOrdered className="w-4 h-4" />
            <span>Full Standings &amp; Rewards</span>
          </button>
          <button
            type="button"
            data-testid="podium-restart-btn"
            onClick={onRestart}
            className="flex items-center justify-center gap-2 px-5 py-3 bg-[#121824] border border-white/15 text-[#F4F6FA] font-display text-sm font-bold uppercase tracking-wider rounded-sm cursor-pointer hover:border-[#00E5FF] whitespace-nowrap"
          >
            <RotateCcw className="w-4 h-4 text-[#00E5FF]" />
            <span>Race Again</span>
          </button>
          <button
            type="button"
            data-testid="podium-garage-btn"
            onClick={onExitToGarage}
            className="flex items-center justify-center gap-2 px-5 py-3 bg-[#121824] border border-white/15 text-[#F4F6FA] font-display text-sm font-bold uppercase tracking-wider rounded-sm cursor-pointer hover:border-[#00E5FF] whitespace-nowrap"
          >
            <Wrench className="w-4 h-4 text-[#00E5FF]" />
            <span>Garage</span>
          </button>
        </div>
      </div>
    </div>
  );
};
