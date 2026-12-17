import React from 'react';
import { Award, Flag, RotateCcw, Trophy, Wrench } from 'lucide-react';
import { RaceResultSummary } from '../../game/core/types';

interface RaceResultsScreenProps {
  result: RaceResultSummary;
  onViewPodium: () => void;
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

export const RaceResultsScreen: React.FC<RaceResultsScreenProps> = ({
  result,
  onViewPodium,
  onRestart,
  onExitToGarage,
}) => {
  return (
    <div
      data-testid="race-results-modal"
      className="fixed inset-0 z-40 pointer-events-auto flex items-center justify-center bg-[#080B10]/88 p-3 sm:p-6"
    >
      <div className="w-full max-w-[740px] max-h-full flex flex-col bg-[#0B0F17] border border-[#00E5FF]/45 rounded-sm overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 px-4 py-3 sm:px-5 sm:py-4 border-b border-white/10">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-[#F5B942]">
              <Flag className="w-3.5 h-3.5" />
              <span>Checkered Flag · {result.difficulty.toUpperCase()} AI</span>
            </div>
            <h2 className="font-display text-xl sm:text-3xl font-extrabold uppercase text-[#F4F6FA] mt-0.5">
              Official Classification — P{result.finalPosition}/{result.totalRacers}
            </h2>
            <p className="text-xs text-[#C8D1DE]/80">
              {result.trackName} · {result.vehicleName} · {result.totalLaps} Laps
            </p>
          </div>
          <Trophy className="w-7 h-7 sm:w-8 sm:h-8 text-[#F5B942] shrink-0" />
        </div>

        {/* Scrollable Classification + Rewards */}
        <div className="flex-1 overflow-y-auto vf-scroll p-3.5 sm:p-5 space-y-4">
          {/* Player Key Metrics & Payout */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
            <div className="p-3 bg-[#101621] border border-white/10 rounded-sm">
              <div className="text-[#C8D1DE]/70 uppercase">Total Time</div>
              <div className="font-mono-nums text-base sm:text-lg font-bold text-[#F4F6FA] mt-0.5">
                {formatMs(result.totalTimeMs)}
              </div>
            </div>
            <div className="p-3 bg-[#101621] border border-white/10 rounded-sm">
              <div className="text-[#C8D1DE]/70 uppercase">Best Lap</div>
              <div className="font-mono-nums text-base sm:text-lg font-bold text-[#00E5FF] mt-0.5">
                {formatMs(result.bestLapTimeMs)}
              </div>
            </div>
            <div className="p-3 bg-[#101621] border border-white/10 rounded-sm">
              <div className="text-[#C8D1DE]/70 uppercase">Peak Speed</div>
              <div className="font-mono-nums text-base sm:text-lg font-bold text-[#F4F6FA] mt-0.5">
                {result.topSpeedKmh} KM/H
              </div>
            </div>
            <div className="p-3 bg-[#132333] border border-[#F5B942]/45 rounded-sm">
              <div className="text-[#F5B942] uppercase font-semibold">Total Payout</div>
              <div className="font-mono-nums text-base sm:text-lg font-bold text-[#F5B942] mt-0.5">
                +{result.creditsEarned.toLocaleString()} CR
              </div>
            </div>
          </div>

          <div className="px-3.5 py-2.5 bg-[#101621] border border-white/10 rounded-sm flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono-nums text-[#C8D1DE]/85">
            <span>
              Position ({result.difficultyMultiplier}x): +{result.positionCredits.toLocaleString()} CR
            </span>
            <span>Speed Bonus: +{result.speedBonus.toLocaleString()} CR</span>
            {result.skillBonusCredits ? (
              <span className="text-[#00E5FF] font-semibold">
                Driving Skill ({result.skillBreakdown?.totalScore.toLocaleString() ?? 0} pts): +{result.skillBonusCredits.toLocaleString()} CR
              </span>
            ) : null}
            <span>XP: +{result.xpEarned} XP</span>
            {result.careerRewardCredits ? (
              <span className="text-[#10B981] font-bold">
                Career Clear: +{result.careerRewardCredits.toLocaleString()} CR
              </span>
            ) : null}
          </div>

          {result.careerUnlockedLabel && (
            <div className="px-3.5 py-2 bg-[#0E241E] border border-[#10B981]/50 rounded-sm text-xs text-[#10B981] flex items-center gap-2 font-semibold">
              <Award className="w-4 h-4 shrink-0" />
              <span>{result.careerUnlockedLabel}</span>
            </div>
          )}

          {/* 8-Car Standings Table */}
          {result.standings.length > 0 && (
            <div className="border border-white/10 rounded-sm overflow-hidden">
              <div className="grid grid-cols-[34px_minmax(0,1fr)_76px_58px] sm:grid-cols-[44px_40px_1fr_110px_86px] gap-1.5 sm:gap-0 bg-[#121926] px-2.5 sm:px-3 py-2 text-[10px] font-semibold uppercase tracking-wider text-[#C8D1DE]/70">
                <span>Pos</span>
                <span className="hidden sm:inline">No.</span>
                <span>Driver / Machine</span>
                <span className="text-right">Finish</span>
                <span className="text-right">Gap</span>
              </div>
              <div className="divide-y divide-white/8">
                {result.standings.map((row) => (
                  <div
                    key={row.racerId}
                    data-testid={`result-row-${row.position}`}
                    className={`grid grid-cols-[34px_minmax(0,1fr)_76px_58px] sm:grid-cols-[44px_40px_1fr_110px_86px] gap-1.5 sm:gap-0 items-center px-2.5 sm:px-3 py-2 text-[11px] sm:text-xs font-mono-nums ${
                      row.isPlayer ? 'bg-[#00E5FF]/12 text-[#F4F6FA]' : 'bg-[#0B0F17] text-[#C8D1DE]'
                    }`}
                  >
                    <span
                      className={`font-display font-bold ${
                        row.position <= 3 ? 'text-[#F5B942]' : 'text-[#C8D1DE]/80'
                      }`}
                    >
                      P{row.position}
                    </span>
                    <span className="hidden sm:inline text-[#C8D1DE]/70">#{row.number}</span>
                    <div className="min-w-0 pr-1 sm:pr-2">
                      <div className="font-sans font-semibold truncate text-[#F4F6FA]">
                        {row.name} {row.isPlayer ? '(YOU)' : ''}
                      </div>
                      <div className="font-sans text-[10px] text-[#C8D1DE]/65 truncate">
                        {row.vehicleName}
                      </div>
                    </div>
                    <span className="text-right text-[#F4F6FA]">
                      {formatMs(row.finishTimeMs)}
                    </span>
                    <span className="text-right text-[#00E5FF]">
                      {row.position === 1
                        ? 'WIN'
                        : `+${((row.gapMs ?? 0) / 1000).toFixed(2)}s`}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="flex flex-col sm:flex-row gap-2.5 px-5 py-4 border-t border-white/10 bg-[#080B10]/70">
          <button
            type="button"
            data-testid="results-podium-btn"
            onClick={onViewPodium}
            className="flex items-center justify-center gap-2 px-4 py-3 bg-[#121824] border border-[#F5B942]/45 text-[#F5B942] font-display text-sm font-bold uppercase tracking-wider rounded-sm cursor-pointer hover:bg-[#F5B942]/10 whitespace-nowrap"
          >
            <Trophy className="w-4 h-4" />
            <span>3D Podium</span>
          </button>
          <button
            type="button"
            data-testid="results-restart-btn"
            onClick={onRestart}
            className="flex-1 flex items-center justify-center gap-2 px-4 py-3 bg-[#00E5FF] text-[#080B10] font-display text-sm font-bold uppercase tracking-wider rounded-sm cursor-pointer hover:bg-[#4EEFFF] whitespace-nowrap"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Race Again</span>
          </button>
          <button
            type="button"
            data-testid="results-garage-btn"
            onClick={onExitToGarage}
            className="flex items-center justify-center gap-2 px-4 py-3 bg-[#121824] border border-white/15 text-[#F4F6FA] font-display text-sm font-bold uppercase tracking-wider rounded-sm cursor-pointer hover:border-[#00E5FF] whitespace-nowrap"
          >
            <Wrench className="w-4 h-4 text-[#00E5FF]" />
            <span>Garage</span>
          </button>
        </div>
      </div>
    </div>
  );
};
