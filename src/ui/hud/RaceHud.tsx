import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Award,
  Camera,
  Flame,
  Gamepad2,
  Pause,
  Play,
  RotateCcw,
  Target,
  Wrench,
  Zap,
} from 'lucide-react';
import { TouchAnalogState, TouchDrivingState, TouchPulseAction } from '../../game/controls/InputManager';
import { PostRaceViewMode } from '../../game/core/GameManager';
import {
  ActivityResultSummary,
  MobileControlLayout,
  RaceResultSummary,
  RaceTelemetry,
  WeatherPresetId,
} from '../../game/core/types';
import { PodiumScreen } from '../screens/PodiumScreen';
import { RaceResultsScreen } from '../screens/RaceResultsScreen';
import { MobileControls } from './MobileControls';
import { RacePositionHud } from './RacePositionHud';
import { WORLD_CATALOG } from '../../game/tracks/worldCatalog';

interface RaceHudProps {
  telemetry: RaceTelemetry;
  result: RaceResultSummary | null;
  activityResult?: ActivityResultSummary | null;
  worldName?: string;
  postRaceView?: PostRaceViewMode;
  weatherPreset?: WeatherPresetId;
  mobileLayout?: MobileControlLayout;
  isPaused: boolean;
  onPause: () => void;
  onResume: () => void;
  onRestart: () => void;
  onExitToGarage: () => void;
  onCycleCamera: () => void;
  onSetPostRaceView?: (mode: PostRaceViewMode) => void;
  onTouchControl: (key: keyof TouchDrivingState, active: boolean) => void;
  onTouchAnalog?: (patch: Partial<TouchAnalogState>) => void;
  onTouchPulse?: (action: TouchPulseAction) => void;
  onActivatePowerUp?: () => void;
}

function formatMs(ms: number | null): string {
  if (ms === null || !Number.isFinite(ms)) return '--:--.--';
  const totalSec = Math.max(0, ms / 1000);
  const mins = Math.floor(totalSec / 60);
  const secs = Math.floor(totalSec % 60);
  const hundredths = Math.floor((ms % 1000) / 10);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(hundredths).padStart(2, '0')}`;
}

export const RaceHud: React.FC<RaceHudProps> = ({
  telemetry,
  result,
  activityResult = null,
  worldName,
  postRaceView = 'podium',
  weatherPreset = 'clear_sunset',
  mobileLayout = 'pedals_arrows',
  isPaused,
  onPause,
  onResume,
  onRestart,
  onExitToGarage,
  onCycleCamera,
  onSetPostRaceView,
  onTouchControl,
  onTouchAnalog,
  onTouchPulse,
  onActivatePowerUp,
}) => {
  const [showTouchPads, setShowTouchPads] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.innerWidth < 860 || 'ontouchstart' in window;
  });

  useEffect(() => {
    const onResize = () => {
      if (window.innerWidth < 768) {
        setShowTouchPads(true);
      }
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const hasFinishedOverlay = Boolean(result || activityResult);

  const maxRpm = Math.max(8000, telemetry.maxRpm || 8800);
  const redlineRpm = Math.max(7000, telemetry.redlineRpm || 8100);
  const rpmRatio = Math.min(1, Math.max(0, (telemetry.rpm - 900) / (maxRpm - 900)));
  const redlineStartRatio = (redlineRpm - 900) / (maxRpm - 900);

  const arcRadius = 56;
  const arcTotal = Math.PI * 1.45 * arcRadius;
  const dashOffset = arcTotal * (1 - rpmRatio);
  const redlineZoneLen = arcTotal * Math.max(0.08, 1 - redlineStartRatio);
  const redlineArcAngle = 140 + redlineStartRatio * (1.45 * 180);
  const isRedline = telemetry.rpm >= redlineRpm - 100;

  const displaySpeed =
    telemetry.speedUnit === 'mph'
      ? Math.round(telemetry.speedKmh * 0.621371)
      : telemetry.speedKmh;
  const speedUnitLabel = telemetry.speedUnit === 'mph' ? 'MPH' : 'KM/H';

  const throttlePct = Math.round(Math.max(0, Math.min(1, telemetry.throttle)) * 100);
  const brakePct = Math.round(Math.max(0, Math.min(1, telemetry.brake)) * 100);

  const showWindshieldDroplets =
    (weatherPreset === 'light_rain' || weatherPreset === 'heavy_rain') &&
    (telemetry.cameraPreset === 'hood' || telemetry.cameraPreset === 'bumper');
  const activeWorldName =
    worldName ??
    WORLD_CATALOG.find((w) => w.tracks.some((t) => t.name === telemetry.trackName))?.name ??
    'Azure Coast';

  const skill = telemetry.skill;
  const activity = telemetry.activity;

  const assistPills: { key: string; enabled: boolean; active: boolean }[] = [
    { key: 'ABS', enabled: telemetry.assists.abs, active: telemetry.absActive },
    { key: 'TCS', enabled: telemetry.assists.tractionControl, active: telemetry.tcsActive },
    { key: 'ESC', enabled: telemetry.assists.stabilityControl, active: telemetry.escActive },
    { key: 'STR', enabled: telemetry.assists.steeringAssist, active: telemetry.steeringAssistActive },
    { key: 'LINE', enabled: telemetry.assists.racingLineAssist, active: false },
  ];

  return (
    <div
      data-testid="race-hud"
      className="fixed inset-0 z-30 pointer-events-none flex flex-col justify-between p-3 sm:p-5 select-none"
    >
      {/* Peripheral windshield water droplets in Hood/Bumper camera during rain */}
      {showWindshieldDroplets && (
        <svg
          aria-hidden="true"
          className="fixed inset-0 w-full h-full pointer-events-none -z-10 opacity-45"
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
        >
          {[
            [6, 18, 0.45],
            [9, 44, 0.55],
            [4, 71, 0.4],
            [13, 83, 0.35],
            [92, 22, 0.5],
            [89, 54, 0.42],
            [95, 76, 0.52],
            [16, 12, 0.35],
            [84, 14, 0.38],
          ].map(([cx, cy, r], idx) => (
            <ellipse
              key={idx}
              cx={cx}
              cy={cy}
              rx={r}
              ry={r * 1.6}
              fill="rgba(205, 232, 255, 0.48)"
              stroke="rgba(255,255,255,0.45)"
              strokeWidth="0.12"
            />
          ))}
        </svg>
      )}

      {/* Top HUD Bar */}
      {!hasFinishedOverlay && (
        <div className="flex items-start justify-between gap-2 sm:gap-3">
          {/* Top-Left: Lap/Track OR Activity Objective */}
          <div className="flex flex-col gap-1.5 min-w-0">
            <div className="pointer-events-auto bg-[#080B10]/90 border border-white/14 px-2.5 py-2 sm:px-4 sm:py-3 rounded-sm min-w-[144px] max-w-[172px] sm:max-w-none sm:min-w-[264px]">
              <div className="flex items-center justify-between gap-1.5 sm:gap-4 border-b border-white/10 pb-1.5 mb-1.5 sm:mb-2">
                <div className="min-w-0">
                  <div className="text-[9px] sm:text-[10px] font-semibold uppercase tracking-[0.1em] sm:tracking-[0.2em] text-[#00E5FF] truncate">
                    {activity ? activity.title : telemetry.trackName}
                  </div>
                  <div className="font-display text-sm sm:text-base font-bold uppercase text-[#F4F6FA] whitespace-nowrap">
                    LAP{' '}
                    <span data-testid="hud-lap" className="text-[#00E5FF]">
                      {telemetry.currentLap}
                    </span>{' '}
                    / {telemetry.totalLaps}
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <div className="text-[9px] sm:text-[10px] uppercase tracking-wider text-[#C8D1DE]/70">Gate</div>
                  <div data-testid="hud-cp" className="font-mono-nums text-xs sm:text-sm font-bold text-[#F5B942] whitespace-nowrap">
                    {telemetry.nextCheckpointIndex === 0 ? telemetry.totalCheckpoints : telemetry.nextCheckpointIndex} /{' '}
                    {telemetry.totalCheckpoints}
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 text-[10px] sm:text-xs font-mono-nums whitespace-nowrap">
                <div>
                  <span className="text-[#C8D1DE]/65 mr-1">TIME</span>
                  <span data-testid="hud-time" className="text-[#F4F6FA] font-bold">
                    {formatMs(telemetry.raceTimeMs)}
                  </span>
                </div>
                <div className="hidden sm:block">
                  <span className="text-[#C8D1DE]/65 mr-1">BEST</span>
                  <span className="text-[#00E5FF]">{formatMs(telemetry.bestLapTimeMs)}</span>
                </div>
              </div>

              <div className="mt-2 h-1.5 bg-[#121721] overflow-hidden">
                <div
                  className="h-full transition-all duration-150"
                  style={{
                    width: `${Math.round((activity ? activity.progressFraction : telemetry.trackProgress) * 100)}%`,
                    background: 'linear-gradient(90deg, #00E5FF 0%, #F5B942 100%)',
                  }}
                />
              </div>
            </div>

            {activity && (
              <div
                data-testid="hud-activity-card"
                className="bg-[#0B121D]/92 border border-[#F5B942]/45 px-2.5 py-1.5 sm:px-3.5 sm:py-2 rounded-sm max-w-[190px] sm:max-w-[290px]"
              >
                <div className="flex items-center justify-between gap-2 text-[10px] uppercase tracking-wider text-[#F5B942]">
                  <span className="inline-flex items-center gap-1 truncate">
                    <Target className="w-3 h-3 shrink-0" />
                    <span className="truncate">{activity.objectiveLabel}</span>
                  </span>
                  {activity.timeRemainingMs !== null && (
                    <span className="font-mono-nums font-bold shrink-0">
                      {(activity.timeRemainingMs / 1000).toFixed(1)}s
                    </span>
                  )}
                </div>
                <div className="font-mono-nums text-xs font-bold text-[#F4F6FA] mt-0.5 truncate">
                  {activity.progressText}
                </div>
              </div>
            )}

            {/* Power-Up Orb Slot (Arcade Power-Up Mode) */}
            {(telemetry.heldPowerUp || telemetry.activePowerUp) && (
              <button
                type="button"
                data-testid="hud-powerup-btn"
                onClick={() => onActivatePowerUp?.()}
                className="pointer-events-auto inline-flex items-center gap-2 px-3 py-1.5 bg-[#0E222E]/95 border border-[#00E5FF] rounded-sm text-xs font-display font-bold uppercase text-[#00E5FF] cursor-pointer"
              >
                <Zap className="w-3.5 h-3.5" />
                <span>
                  {telemetry.activePowerUp
                    ? `${telemetry.activePowerUp.replace('_', ' ')} ${(telemetry.powerUpTimerSec ?? 0).toFixed(1)}s`
                    : `${telemetry.heldPowerUp?.replace('_', ' ')} [F]`}
                </span>
              </button>
            )}

            {/* Pursuit Heat & Escape Indicator */}
            {telemetry.pursuitStatus && telemetry.pursuitStatus !== 'none' && (
              <div
                data-testid="hud-pursuit-card"
                className="bg-[#1B1218]/94 border border-[#FF4B2B]/65 px-3 py-2 rounded-sm max-w-[220px]"
              >
                <div className="flex items-center justify-between text-[10px] font-bold uppercase text-[#FF4B2B]">
                  <span>HEAT LV {telemetry.pursuitHeat ?? 1}</span>
                  <span>{telemetry.pursuitStatus.toUpperCase()}</span>
                </div>
                <div className="mt-1 h-1.5 bg-[#080B10] overflow-hidden">
                  <div
                    className="h-full bg-[#00E5FF] transition-all duration-100"
                    style={{ width: `${telemetry.pursuitEscapePct ?? 0}%` }}
                  />
                </div>
              </div>
            )}

            {/* Elimination Countdown Pill */}
            {telemetry.gameMode === 'elimination' && telemetry.eliminationTimerSec !== null && telemetry.eliminationTimerSec !== undefined && (
              <div
                data-testid="hud-elimination-card"
                className="bg-[#1B1218]/94 border border-[#F5B942]/65 px-3 py-1.5 rounded-sm text-[11px] font-mono-nums font-bold uppercase text-[#F5B942]"
              >
                ELIM IN {telemetry.eliminationTimerSec.toFixed(1)}s · {Math.max(1, telemetry.totalRacers - (telemetry.eliminatedCount ?? 0))} LEFT
              </div>
            )}

            {/* Free-Roam Discovery Banner, GPS Guidance & Damage Status */}
            {telemetry.gpsGuidance && !telemetry.freeRoamBanner && (
              <div className="px-2.5 py-1 bg-[#080B10]/88 border border-[#00E5FF]/40 rounded-sm text-[10px] font-mono-nums uppercase tracking-wider text-[#00E5FF]">
                {telemetry.gpsGuidance}
              </div>
            )}

            {telemetry.freeRoamBanner && (
              <div className="px-3 py-1.5 bg-[#0E241E]/95 border border-[#10B981]/60 rounded-sm text-[11px] font-semibold uppercase tracking-wider text-[#10B981]">
                {telemetry.freeRoamBanner}
              </div>
            )}

            {telemetry.damageOverall !== undefined && telemetry.damageOverall < 98 && (
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-[#080B10]/88 border border-[#FF6A2B]/45 rounded-sm text-[10px] font-mono-nums text-[#FF6A2B]">
                <span>INTEGRITY {telemetry.damageOverall}%</span>
              </div>
            )}
          </div>

          {/* Center Skill & Drift Combo Pill (Desktop) */}
          {(skill.currentDriftScore > 25 || skill.recentBanner || skill.totalScore > 0) && (
            <div className="hidden md:flex flex-col items-center gap-1 bg-[#080B10]/86 border border-white/12 px-4 py-2 rounded-sm">
              <div className="flex items-center gap-2 text-[10px] font-mono-nums uppercase tracking-wider">
                <span className="text-[#C8D1DE]/75">Skill Score</span>
                <span data-testid="hud-skill-score" className="text-[#00E5FF] font-bold text-xs">
                  {skill.totalScore.toLocaleString()}
                </span>
                {skill.driftCombo > 1 && (
                  <span className="px-1.5 py-0.5 bg-[#F5B942] text-[#080B10] font-extrabold rounded-xs">
                    ×{skill.driftCombo.toFixed(1)}
                  </span>
                )}
              </div>
              {skill.currentDriftScore > 25 && (
                <div className="flex items-center gap-1.5 text-xs font-display font-bold text-[#F5B942]">
                  <Flame className="w-3.5 h-3.5" />
                  <span>DRIFT +{Math.round(skill.currentDriftScore)}</span>
                </div>
              )}
              {skill.recentBanner && (
                <div className="text-[11px] font-semibold uppercase tracking-wider text-[#10B981]">
                  {skill.recentBanner} +{skill.recentBannerPoints}
                </div>
              )}
            </div>
          )}

          {/* Top-Right: Action Buttons + Live Position & Minimap */}
          <div className="flex flex-col items-end gap-2 shrink-0">
            <div className="pointer-events-auto flex items-center justify-end gap-1.5 sm:gap-2">
              <button
                type="button"
                data-testid="hud-camera-btn"
                onClick={onCycleCamera}
                aria-label={`Camera: ${telemetry.cameraLabel}`}
                title={`Camera: ${telemetry.cameraLabel}`}
                className="inline-flex items-center justify-center gap-1.5 w-8 h-8 sm:w-auto sm:h-auto sm:px-3 sm:py-2 text-[10px] sm:text-xs font-semibold uppercase tracking-wider bg-[#080B10]/90 border border-white/14 text-[#F4F6FA] hover:border-[#00E5FF] cursor-pointer rounded-sm whitespace-nowrap"
              >
                <Camera className="w-3.5 h-3.5 text-[#00E5FF]" />
                <span className="hidden sm:inline">{telemetry.cameraLabel}</span>
                <span className="hidden sm:inline font-mono-nums text-[#C8D1DE]/60">[C]</span>
              </button>

              <button
                type="button"
                data-testid="hud-touch-toggle"
                onClick={() => setShowTouchPads((v) => !v)}
                aria-label="Toggle touch controls"
                title="Toggle touch controls"
                className={`inline-flex items-center justify-center w-8 h-8 sm:w-9 sm:h-9 border rounded-sm cursor-pointer ${
                  showTouchPads
                    ? 'bg-[#00E5FF]/20 border-[#00E5FF] text-[#00E5FF]'
                    : 'bg-[#080B10]/90 border-white/14 text-[#C8D1DE] hover:text-[#F4F6FA]'
                }`}
              >
                <Gamepad2 className="w-4 h-4" />
              </button>

              <button
                type="button"
                data-testid="hud-pause-btn"
                onClick={onPause}
                aria-label="Pause race"
                className="inline-flex items-center justify-center gap-1.5 w-8 h-8 sm:w-auto sm:h-auto sm:px-3 sm:py-2 text-[10px] sm:text-xs font-semibold uppercase tracking-wider bg-[#080B10]/90 border border-white/14 text-[#F4F6FA] hover:border-[#00E5FF] cursor-pointer rounded-sm whitespace-nowrap"
              >
                <Pause className="w-3.5 h-3.5 text-[#00E5FF]" />
                <span className="hidden sm:inline">Pause</span>
              </button>
            </div>

            {telemetry.totalRacers > 1 && <RacePositionHud telemetry={telemetry} />}
          </div>
        </div>
      )}

      {/* Center Countdown Banner */}
      {telemetry.countdownText && !isPaused && !hasFinishedOverlay && (
        <div className="fixed inset-0 flex items-center justify-center pointer-events-none">
          <div
            data-testid="hud-countdown"
            className="px-8 py-4 bg-[#080B10]/88 border border-[#00E5FF]/55 rounded-sm text-center"
          >
            <div className="font-display text-5xl sm:text-7xl font-extrabold tracking-widest text-[#00E5FF]">
              {telemetry.countdownText}
            </div>
            <div className="text-[11px] uppercase tracking-[0.26em] text-[#C8D1DE] mt-1">
              {telemetry.vehicleName} · {activeWorldName}
            </div>
          </div>
        </div>
      )}

      {/* Bottom Area: Mobile Controls + Upgraded Speed/RPM/Gear/Pedals/Assists Cluster */}
      {!hasFinishedOverlay && (
        <div className="flex flex-col gap-2 sm:gap-3">
          {/* Desktop row OR Mobile stacked telemetry row above touch controls */}
          <div className="flex items-end justify-between gap-2.5 sm:gap-4">
            {/* Desktop Control Hints (Left) */}
            <div className="hidden md:flex flex-col gap-1.5">
              {!showTouchPads && (
                <div className="flex items-center gap-2.5 px-3.5 py-2 bg-[#080B10]/85 border border-white/10 rounded-sm text-[11px] uppercase tracking-wider text-[#C8D1DE]">
                  <span>W/↑ Throttle</span>
                  <span className="text-white/25">·</span>
                  <span>S/↓ Brake</span>
                  <span className="text-white/25">·</span>
                  <span>A/D Steer</span>
                  <span className="text-white/25">·</span>
                  <span>Space HB</span>
                  <span className="text-white/25">·</span>
                  <span>Q/E Gear</span>
                </div>
              )}
            </div>

            {/* Mobile Skill Banner (shown cleanly above controls on small viewports) */}
            {(skill.currentDriftScore > 25 || skill.recentBanner) && (
              <div className="flex sm:hidden items-center gap-1.5 px-2.5 py-1 bg-[#080B10]/88 border border-[#F5B942]/45 rounded-sm text-[11px] font-bold text-[#F5B942]">
                <Flame className="w-3.5 h-3.5" />
                <span>
                  {skill.currentDriftScore > 25
                    ? `DRIFT +${Math.round(skill.currentDriftScore)}`
                    : `${skill.recentBanner} +${skill.recentBannerPoints}`}
                </span>
              </div>
            )}

            {/* Upgraded Telemetry Cluster: Assists + Pedal Bars + Tachometer + Speedometer */}
            <div className="ml-auto pointer-events-auto flex items-end gap-2 sm:gap-3">
              {/* Assists & Input Bars Column */}
              <div className="hidden xs:flex sm:flex flex-col items-end gap-1.5 bg-[#080B10]/88 border border-white/14 px-2.5 py-2 rounded-sm">
                {/* Driving Assist Status Pills */}
                <div className="flex items-center gap-1" data-testid="hud-assists">
                  {assistPills.map((a) => (
                    <span
                      key={a.key}
                      className={`px-1.5 py-0.5 text-[9px] font-mono-nums font-bold rounded-xs border transition-colors ${
                        a.active
                          ? 'bg-[#F5B942] text-[#080B10] border-[#F5B942]'
                          : a.enabled
                            ? 'bg-[#00E5FF]/15 text-[#00E5FF] border-[#00E5FF]/40'
                            : 'bg-[#121721] text-[#C8D1DE]/35 border-white/8'
                      }`}
                    >
                      {a.key}
                    </span>
                  ))}
                </div>

                {/* Live Throttle & Brake Bars */}
                <div className="w-full space-y-1 min-w-[124px]">
                  <div className="flex items-center gap-1.5 text-[9px] font-mono-nums">
                    <span className="w-6 text-[#00E5FF] font-bold">THR</span>
                    <div className="flex-1 h-1.5 bg-[#121721] overflow-hidden rounded-xs">
                      <div
                        data-testid="hud-throttle-bar"
                        className="h-full bg-[#00E5FF] transition-[width] duration-75"
                        style={{ width: `${throttlePct}%` }}
                      />
                    </div>
                    <span className="w-7 text-right text-[#C8D1DE]">{throttlePct}%</span>
                  </div>
                  <div className="flex items-center gap-1.5 text-[9px] font-mono-nums">
                    <span className="w-6 text-[#FF6A2B] font-bold">BRK</span>
                    <div className="flex-1 h-1.5 bg-[#121721] overflow-hidden rounded-xs">
                      <div
                        data-testid="hud-brake-bar"
                        className="h-full bg-[#FF6A2B] transition-[width] duration-75"
                        style={{ width: `${brakePct}%` }}
                      />
                    </div>
                    <span className="w-7 text-right text-[#C8D1DE]">{brakePct}%</span>
                  </div>
                </div>
              </div>

              {/* Circular Tachometer + Digital Speedometer + Gear + Shift/Warning Lights */}
              <div className="relative w-[132px] h-[112px] sm:w-[186px] sm:h-[154px] bg-[#080B10]/92 border border-white/14 rounded-sm flex flex-col items-center justify-center">
                <svg viewBox="0 0 140 120" className="w-full h-full p-1" aria-hidden="true">
                  {/* Track Arc */}
                  <circle
                    cx="70"
                    cy="68"
                    r={arcRadius}
                    fill="none"
                    stroke="#182130"
                    strokeWidth="8"
                    strokeDasharray={`${arcTotal} 400`}
                    transform="rotate(140 70 68)"
                    strokeLinecap="butt"
                  />
                  {/* Redline Zone Arc */}
                  <circle
                    cx="70"
                    cy="68"
                    r={arcRadius}
                    fill="none"
                    stroke="rgba(255, 75, 43, 0.35)"
                    strokeWidth="8"
                    strokeDasharray={`${redlineZoneLen} 400`}
                    transform={`rotate(${redlineArcAngle} 70 68)`}
                    strokeLinecap="butt"
                  />
                  {/* Live RPM Arc */}
                  <circle
                    cx="70"
                    cy="68"
                    r={arcRadius}
                    fill="none"
                    stroke={isRedline ? '#FF4B2B' : rpmRatio > 0.78 ? '#F5B942' : '#00E5FF'}
                    strokeWidth="8"
                    strokeDasharray={`${arcTotal} 400`}
                    strokeDashoffset={dashOffset}
                    transform="rotate(140 70 68)"
                    strokeLinecap="butt"
                  />
                </svg>

                {/* Top corner indicators: Shift-Up + Engine Warning */}
                <div className="absolute top-1.5 inset-x-2 flex items-center justify-between text-[9px] font-bold">
                  <span
                    className={`px-1 py-0.5 rounded-xs uppercase tracking-wider ${
                      telemetry.transmissionMode === 'manual'
                        ? 'bg-[#F5B942]/20 text-[#F5B942]'
                        : 'bg-white/8 text-[#C8D1DE]/70'
                    }`}
                  >
                    {telemetry.transmissionMode === 'manual' ? 'MAN' : 'AUTO'}
                  </span>

                  <div className="flex items-center gap-1">
                    {telemetry.engineWarning && (
                      <span
                        data-testid="hud-engine-warning"
                        title="Engine Warning"
                        className="text-[#FF4B2B] animate-pulse"
                      >
                        <AlertTriangle className="w-3.5 h-3.5" />
                      </span>
                    )}
                    {(telemetry.shiftIndicator === 'up' || telemetry.shiftIndicator === 'redline') && (
                      <span
                        data-testid="hud-shift-up"
                        className={`px-1.5 py-0.5 rounded-xs uppercase tracking-wider ${
                          telemetry.shiftIndicator === 'redline'
                            ? 'bg-[#FF4B2B] text-[#080B10] animate-pulse'
                            : 'bg-[#F5B942] text-[#080B10]'
                        }`}
                      >
                        SHIFT
                      </span>
                    )}
                  </div>
                </div>

                {/* Center Gear + Digital Speed + RPM */}
                <div className="absolute inset-0 flex flex-col items-center justify-center pt-3">
                  <div className="flex items-center gap-1 mb-0.5">
                    <span
                      data-testid="hud-gear"
                      className={`px-1.5 py-0.5 font-display text-xs sm:text-sm font-extrabold rounded-xs ${
                        telemetry.gear === 'R'
                          ? 'bg-[#FF6A2B] text-[#080B10]'
                          : telemetry.gear === 'N'
                            ? 'bg-[#1C2636] text-[#F5B942] border border-[#F5B942]/40'
                            : 'bg-[#172232] text-[#00E5FF] border border-[#00E5FF]/40'
                      }`}
                    >
                      {telemetry.gear}
                    </span>
                    {telemetry.handbrake && (
                      <span className="px-1 py-0.5 text-[9px] font-bold uppercase bg-[#FF6A2B] text-[#080B10] rounded-xs">
                        HB
                      </span>
                    )}
                    {telemetry.isDrifting && (
                      <span className="px-1 py-0.5 text-[9px] font-bold uppercase bg-[#F5B942] text-[#080B10] rounded-xs">
                        DRIFT
                      </span>
                    )}
                  </div>

                  <div
                    data-testid="hud-speed"
                    className="font-mono-nums text-2xl sm:text-4xl font-extrabold leading-none text-[#F4F6FA]"
                  >
                    {displaySpeed}
                  </div>
                  <div className="text-[9px] sm:text-[10px] font-semibold uppercase tracking-[0.12em] sm:tracking-[0.18em] text-[#C8D1DE]/80 mt-0.5 whitespace-nowrap">
                    {speedUnitLabel} · {(telemetry.rpm / 1000).toFixed(1)}K
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Mobile & Touch Controls Row (Guaranteed non-overlapping below telemetry on mobile) */}
          {showTouchPads && (
            <MobileControls
              layout={mobileLayout}
              transmission={telemetry.transmissionMode}
              throttleValue={telemetry.throttle}
              brakeValue={telemetry.brake}
              handbrakeActive={telemetry.handbrake}
              gear={telemetry.gear}
              speedKmh={telemetry.speedKmh}
              onTouchControl={onTouchControl}
              onTouchAnalog={onTouchAnalog ?? (() => {})}
              onTouchPulse={onTouchPulse ?? (() => {})}
            />
          )}
        </div>
      )}

      {/* Pause Menu Modal */}
      {isPaused && !hasFinishedOverlay && (
        <div
          data-testid="race-pause-modal"
          className="fixed inset-0 z-40 pointer-events-auto flex items-center justify-center bg-[#080B10]/80 p-4"
        >
          <div className="w-full max-w-[380px] bg-[#0B0F17] border border-white/15 rounded-sm p-6 space-y-4 shadow-2xl">
            <div className="border-b border-white/10 pb-3">
              <div className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#00E5FF]">
                Session Paused
              </div>
              <h2 className="font-display text-2xl font-bold uppercase text-[#F4F6FA] mt-0.5">
                {activity ? activity.title : telemetry.trackName}
              </h2>
            </div>

            <div className="space-y-2.5">
              <button
                type="button"
                data-testid="pause-resume-btn"
                onClick={onResume}
                className="w-full flex items-center justify-between px-4 py-3 bg-[#00E5FF] text-[#080B10] font-display text-sm font-bold uppercase tracking-wider rounded-sm cursor-pointer hover:bg-[#4EEFFF] whitespace-nowrap"
              >
                <span>Resume</span>
                <Play className="w-4 h-4" />
              </button>

              <button
                type="button"
                data-testid="pause-restart-btn"
                onClick={onRestart}
                className="w-full flex items-center justify-between px-4 py-2.5 bg-[#121824] border border-white/14 text-[#F4F6FA] font-display text-sm font-semibold uppercase tracking-wider rounded-sm cursor-pointer hover:border-[#00E5FF] whitespace-nowrap"
              >
                <span>Restart</span>
                <RotateCcw className="w-4 h-4 text-[#00E5FF]" />
              </button>

              <button
                type="button"
                onClick={onCycleCamera}
                className="w-full flex items-center justify-between px-4 py-2.5 bg-[#121824] border border-white/14 text-[#F4F6FA] font-display text-sm font-semibold uppercase tracking-wider rounded-sm cursor-pointer hover:border-[#00E5FF] whitespace-nowrap"
              >
                <span>Camera: {telemetry.cameraLabel}</span>
                <Camera className="w-4 h-4 text-[#00E5FF]" />
              </button>

              <button
                type="button"
                data-testid="pause-garage-btn"
                onClick={onExitToGarage}
                className="w-full flex items-center justify-between px-4 py-2.5 bg-[#121824] border border-white/14 text-[#C8D1DE] font-display text-sm font-semibold uppercase tracking-wider rounded-sm cursor-pointer hover:text-[#F4F6FA] hover:border-white/30 whitespace-nowrap"
              >
                <span>Exit Session</span>
                <Wrench className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Driving Activity Result Modal */}
      {activityResult && (
        <div
          data-testid="activity-results-modal"
          className="fixed inset-0 z-40 pointer-events-auto flex items-center justify-center bg-[#080B10]/88 p-4"
        >
          <div className="w-full max-w-[520px] bg-[#0B0F17] border border-[#00E5FF]/50 rounded-sm p-6 space-y-4 shadow-2xl">
            <div className="flex items-start justify-between gap-3 border-b border-white/10 pb-3">
              <div>
                <div className="text-xs font-semibold uppercase tracking-[0.2em] text-[#F5B942]">
                  {activityResult.passed ? 'Activity Complete' : 'Attempt Ended'}
                </div>
                <h2 className="font-display text-2xl sm:text-3xl font-extrabold uppercase text-[#F4F6FA] mt-0.5">
                  {activityResult.title}
                </h2>
                <p className="text-xs text-[#C8D1DE]/80">
                  {activityResult.trackName} · {activityResult.vehicleName}
                </p>
              </div>
              <Award
                className={`w-9 h-9 shrink-0 ${
                  activityResult.medal === 'gold'
                    ? 'text-[#F5B942]'
                    : activityResult.medal === 'silver'
                      ? 'text-[#C8D1DE]'
                      : activityResult.medal === 'bronze'
                        ? 'text-[#FF6A2B]'
                        : 'text-white/25'
                }`}
              />
            </div>

            <div className="grid grid-cols-3 gap-2.5 text-xs">
              <div className="p-3 bg-[#101621] border border-white/10 rounded-sm">
                <div className="text-[#C8D1DE]/70 uppercase">Result</div>
                <div className="font-mono-nums text-lg font-bold text-[#00E5FF] mt-0.5">
                  {activityResult.metricLabel === 'MS'
                    ? formatMs(activityResult.metricValue)
                    : `${activityResult.metricValue.toLocaleString()} ${activityResult.metricLabel}`}
                </div>
              </div>
              <div className="p-3 bg-[#101621] border border-white/10 rounded-sm">
                <div className="text-[#C8D1DE]/70 uppercase">Medal</div>
                <div className="font-display text-lg font-bold uppercase text-[#F5B942] mt-0.5">
                  {activityResult.medal === 'none' ? 'None' : activityResult.medal}
                </div>
              </div>
              <div className="p-3 bg-[#132333] border border-[#F5B942]/45 rounded-sm">
                <div className="text-[#F5B942] uppercase">Reward</div>
                <div className="font-mono-nums text-lg font-bold text-[#F5B942] mt-0.5">
                  +{activityResult.creditsEarned.toLocaleString()} CR
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 text-[11px] font-mono-nums text-[#C8D1DE]/85 bg-[#101621] border border-white/10 p-3 rounded-sm">
              <span>Skill Score: {activityResult.skillBreakdown.totalScore.toLocaleString()}</span>
              <span>Clean Passes: {activityResult.skillBreakdown.cleanOvertakeCount}</span>
              <span>Near Misses: {activityResult.skillBreakdown.nearMissCount}</span>
              <span>XP Earned: +{activityResult.xpEarned} XP</span>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                data-testid="activity-retry-btn"
                onClick={onRestart}
                className="px-4 py-2.5 bg-[#121824] border border-white/15 hover:border-[#00E5FF] text-xs font-display font-bold uppercase tracking-wider text-[#F4F6FA] rounded-sm cursor-pointer"
              >
                Retry
              </button>
              <button
                type="button"
                data-testid="activity-exit-btn"
                onClick={onExitToGarage}
                className="px-4 py-2.5 bg-[#00E5FF] hover:bg-[#4EEFFF] text-xs font-display font-bold uppercase tracking-wider text-[#080B10] rounded-sm cursor-pointer"
              >
                Back to Activities
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Post-Race 3D Podium Ceremony */}
      {result && postRaceView === 'podium' && (
        <PodiumScreen
          result={result}
          onShowFullResults={() => onSetPostRaceView?.('results')}
          onRestart={onRestart}
          onExitToGarage={onExitToGarage}
        />
      )}

      {/* Post-Race Official 8-Car Results Screen */}
      {result && postRaceView === 'results' && (
        <RaceResultsScreen
          result={result}
          onViewPodium={() => onSetPostRaceView?.('podium')}
          onRestart={onRestart}
          onExitToGarage={onExitToGarage}
        />
      )}
    </div>
  );
};
