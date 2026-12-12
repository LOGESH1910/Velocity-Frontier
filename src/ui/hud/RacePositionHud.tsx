import React from 'react';
import { MinimapRacerDot, RaceTelemetry } from '../../game/core/types';

interface RacePositionHudProps {
  telemetry: RaceTelemetry;
}

function formatGapSec(ms: number | null, prefix: string): string {
  if (ms === null || !Number.isFinite(ms)) return '--';
  return `${prefix}${(ms / 1000).toFixed(2)}s`;
}

function getOrdinalSuffix(pos: number): string {
  if (pos === 1) return 'ST';
  if (pos === 2) return 'ND';
  if (pos === 3) return 'RD';
  return 'TH';
}

export const RacePositionHud: React.FC<RacePositionHudProps> = ({ telemetry }) => {
  const pathPts = telemetry.minimapPath;
  const svgPoints =
    pathPts.length > 2
      ? pathPts.map(([x, y]) => `${(x * 100).toFixed(1)},${(y * 100).toFixed(1)}`).join(' ')
      : '';

  // Sort dots so player renders on top
  const sortedDots: MinimapRacerDot[] = [...telemetry.minimapDots].sort((a, b) =>
    a.isPlayer === b.isPlayer ? 0 : a.isPlayer ? 1 : -1,
  );

  // Compact top-standings rows: top 3 + player row if outside top 3
  const topRows = telemetry.standings.slice(0, 3);
  const playerRow = telemetry.standings.find((s) => s.isPlayer);
  const displayRows =
    playerRow && playerRow.position > 3 ? [...topRows, playerRow] : topRows;

  return (
    <div className="flex flex-col gap-2 pointer-events-none">
      {/* Live Position Badge + Ahead/Behind Gaps */}
      <div
        data-testid="hud-position-card"
        className="pointer-events-auto bg-[#080B10]/90 border border-white/14 px-2 py-1.5 sm:px-3.5 sm:py-2.5 rounded-sm flex items-center gap-2 sm:gap-3"
      >
        <div className="flex items-baseline gap-0.5 pr-2 sm:pr-3 border-r border-white/10">
          <span
            data-testid="hud-position"
            className="font-display text-xl sm:text-3xl font-extrabold leading-none text-[#F5B942]"
          >
            {telemetry.position}
          </span>
          <span className="font-display text-[10px] sm:text-[11px] font-bold text-[#F5B942]/80 mr-0.5 sm:mr-1">
            {getOrdinalSuffix(telemetry.position)}
          </span>
          <span className="font-mono-nums text-[11px] sm:text-xs text-[#C8D1DE]/70">
            /{telemetry.totalRacers}
          </span>
        </div>

        <div className="flex flex-col text-[10px] sm:text-[11px] font-mono-nums leading-tight min-w-[88px] sm:min-w-[116px]">
          <div className="flex items-center justify-between gap-1.5 sm:gap-2">
            <span className="text-[#C8D1DE]/65 truncate max-w-[46px] sm:max-w-[78px]">
              {telemetry.aheadName ? `▲ ${telemetry.aheadName.split(' ')[0]}` : '▲ LEADER'}
            </span>
            <span className="text-[#00E5FF] font-bold">
              {telemetry.position === 1 ? 'P1' : formatGapSec(telemetry.gapAheadMs, '-')}
            </span>
          </div>
          <div className="flex items-center justify-between gap-1.5 sm:gap-2 mt-0.5">
            <span className="text-[#C8D1DE]/65 truncate max-w-[46px] sm:max-w-[78px]">
              {telemetry.behindName ? `▼ ${telemetry.behindName.split(' ')[0]}` : '▼ CLEAR'}
            </span>
            <span className="text-[#F5B942]">
              {telemetry.behindName ? formatGapSec(telemetry.gapBehindMs, '+') : '--'}
            </span>
          </div>
        </div>
      </div>

      {/* Live Track Minimap + Compact Leaderboard (Desktop/Tablet) */}
      <div className="flex items-start gap-2 justify-end">
        {displayRows.length > 0 && (
          <div
            data-testid="hud-standings-strip"
            className="hidden md:flex flex-col gap-1 bg-[#080B10]/88 border border-white/12 px-2.5 py-2 rounded-sm w-[184px]"
          >
            {displayRows.map((row) => (
              <div
                key={row.racerId}
                className={`flex items-center justify-between gap-1.5 text-[10px] font-mono-nums px-1.5 py-0.5 rounded-xs ${
                  row.isPlayer
                    ? 'bg-[#00E5FF]/15 text-[#F4F6FA] ring-1 ring-[#00E5FF]/45'
                    : 'text-[#C8D1DE]/85'
                }`}
              >
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="font-bold text-[#F5B942] w-3">{row.position}</span>
                  <span
                    className="w-1.5 h-1.5 rounded-full shrink-0"
                    style={{ backgroundColor: row.isPlayer ? '#00E5FF' : row.paintColor }}
                  />
                  <span className="truncate">{row.name}</span>
                </div>
                <span className="text-[#C8D1DE]/70 shrink-0">
                  {row.position === 1 ? 'LDR' : formatGapSec(row.gapMs, '+')}
                </span>
              </div>
            ))}
          </div>
        )}

        {svgPoints && (
          <div
            data-testid="hud-minimap"
            className="bg-[#080B10]/90 border border-white/14 p-1.5 rounded-sm w-[72px] h-[72px] sm:w-[104px] sm:h-[104px] shrink-0"
          >
            <svg viewBox="0 0 100 100" className="w-full h-full overflow-visible" aria-label="Track minimap">
              <polygon
                points={svgPoints}
                fill="none"
                stroke="#253247"
                strokeWidth="5"
                strokeLinejoin="round"
              />
              <polygon
                points={svgPoints}
                fill="none"
                stroke="#64748B"
                strokeWidth="2"
                strokeLinejoin="round"
              />
              {sortedDots.map((dot) => (
                <g key={dot.racerId}>
                  {dot.isPlayer && (
                    <circle
                      cx={dot.x * 100}
                      cy={dot.y * 100}
                      r={5.2}
                      fill="rgba(0, 229, 255, 0.28)"
                    />
                  )}
                  <circle
                    cx={dot.x * 100}
                    cy={dot.y * 100}
                    r={dot.isPlayer ? 3.2 : 2.3}
                    fill={dot.isPlayer ? '#00E5FF' : dot.color}
                    stroke="#080B10"
                    strokeWidth="0.9"
                  />
                </g>
              ))}
            </svg>
          </div>
        )}
      </div>
    </div>
  );
};
