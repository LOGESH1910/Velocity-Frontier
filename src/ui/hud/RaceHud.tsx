import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Camera,
  Flag,
  Gamepad2,
  Pause,
  Play,
  RotateCcw,
  Trophy,
  Wrench,
} from 'lucide-react';
import { TouchDrivingState } from '../../game/controls/InputManager';
import { PostRaceViewMode } from '../../game/core/GameManager';
import { RaceResultSummary, RaceTelemetry, WeatherPresetId } from '../../game/core/types';
import { PodiumScreen } from '../screens/PodiumScreen';
import { RaceResultsScreen } from '../screens/RaceResultsScreen';
import { RacePositionHud } from './RacePositionHud';
import { WORLD_CATALOG } from '../../game/tracks/worldCatalog';

interface RaceHudProps {
  telemetry: RaceTelemetry;
  result: RaceResultSummary | null;
  worldName?: string;
  postRaceView?: PostRaceViewMode;
  weatherPreset?: WeatherPresetId;
  isPaused: boolean;
  onPause: () => void;
  onResume: () => void;
  onRestart: () => void;
  onExitToGarage: () => void;
  onCycleCamera: () => void;
  onSetPostRaceView?: (mode: PostRaceViewMode) => void;
  onTouchControl: (key: keyof TouchDrivingState, active: boolean) => void;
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
  worldName,
  postRaceView = 'podium',
  weatherPreset = 'clear_sunset',
  isPaused,
  onPause,
  onResume,
  onRestart,
  onExitToGarage,
  onCycleCamera,
  onSetPostRaceView,
  onTouchControl,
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

  const rpmRatio = Math.min(1, Math.max(0, (telemetry.rpm - 900) / 7900));
  const arcRadius = 56;
  const arcLength = Math.PI * 1.45 * arcRadius;
  const dashOffset = arcLength * (1 - rpmRatio);
  const redline = rpmRatio > 0.84;

  const bindTouch = (key: keyof TouchDrivingState) => ({
    onPointerDown: (e: React.PointerEvent) => {
      e.preventDefault();
      e.currentTarget.setPointerCapture?.(e.pointerId);
      onTouchControl(key, true);
    },
    onPointerUp: (e: React.PointerEvent) => {
      e.preventDefault();
      onTouchControl(key, false);
    },
    onPointerCancel: () => onTouchControl(key, false),
    onPointerLeave: () => onTouchControl(key, false),
  });

  const showWindshieldDroplets =
    (weatherPreset === 'light_rain' || weatherPreset === 'heavy_rain') &&
    (telemetry.cameraPreset === 'hood' || telemetry.cameraPreset === 'bumper');
  const activeWorldName =
    worldName ??
    WORLD_CATALOG.find((w) => w.tracks.some((t) => t.name === telemetry.trackName))?.name ??
    'Azure Coast';

  return (
    <div
      data-testid="race-hud"
      className="fixed inset-0 z-30 pointer-events-none flex flex-col justify-between p-3 sm:p-6 select-none"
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
      {/* Top HUD Bar (hidden during post-race podium/results) */}
      {!result && (
        <div className="flex items-start justify-between gap-2 sm:gap-3">
          {/* Top-Left: Lap, Checkpoints, Timers, Track Progress */}
          <div className="pointer-events-auto bg-[#080B10]/90 border border-white/14 px-2.5 py-2 sm:px-4 sm:py-3 rounded-sm min-w-[136px] max-w-[154px] sm:max-w-none sm:min-w-[260px]">
            <div className="flex items-center justify-between gap-1.5 sm:gap-4 border-b border-white/10 pb-1.5 mb-1.5 sm:mb-2">
              <div className="min-w-0">
                <div className="text-[9px] sm:text-[10px] font-semibold uppercase tracking-[0.1em] sm:tracking-[0.2em] text-[#00E5FF] truncate">
                  {telemetry.trackName}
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

            {/* Linear Race Progress */}
            <div className="mt-2 h-1.5 bg-[#121721] overflow-hidden">
              <div
                className="h-full transition-all duration-150"
                style={{
                  width: `${Math.round(telemetry.trackProgress * 100)}%`,
                  background: 'linear-gradient(90deg, #00E5FF 0%, #F5B942 100%)',
                }}
              />
            </div>
          </div>

          {/* Top-Right: Controls Row + Live Position & Minimap */}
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

            <RacePositionHud telemetry={telemetry} />
          </div>
        </div>
      )}

      {/* Center Countdown Banner */}
      {telemetry.countdownText && !isPaused && !result && (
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

      {/* Bottom Bar: Mobile Touch Controls + AAA Tachometer / Speedometer */}
      {!result && (
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2.5 sm:gap-3">
        {/* Mobile-only Tachometer row above touch controls OR Desktop left control hint */}
        <div className="flex items-end justify-between sm:justify-start w-full sm:w-auto order-2 sm:order-1">
          <div className="pointer-events-auto">
            {showTouchPads ? (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  data-testid="touch-left"
                  {...bindTouch('steerLeft')}
                  aria-label="Steer Left"
                  className="w-13 h-13 sm:w-16 sm:h-16 flex items-center justify-center bg-[#0B0F17]/92 border border-white/20 active:bg-[#00E5FF] active:text-[#080B10] text-[#F4F6FA] rounded-sm touch-none"
                >
                  <ArrowLeft className="w-6 h-6" />
                </button>
                <button
                  type="button"
                  data-testid="touch-right"
                  {...bindTouch('steerRight')}
                  aria-label="Steer Right"
                  className="w-13 h-13 sm:w-16 sm:h-16 flex items-center justify-center bg-[#0B0F17]/92 border border-white/20 active:bg-[#00E5FF] active:text-[#080B10] text-[#F4F6FA] rounded-sm touch-none"
                >
                  <ArrowRight className="w-6 h-6" />
                </button>
              </div>
            ) : (
              <div className="hidden md:flex items-center gap-3 px-3.5 py-2 bg-[#080B10]/85 border border-white/10 rounded-sm text-[11px] uppercase tracking-wider text-[#C8D1DE]">
                <span>W/↑ Throttle</span>
                <span className="text-white/25">·</span>
                <span>S/↓ Brake</span>
                <span className="text-white/25">·</span>
                <span>A/D Steer</span>
                <span className="text-white/25">·</span>
                <span>Space Drift</span>
              </div>
            )}
          </div>

          {showTouchPads && (
            <div className="pointer-events-auto flex sm:hidden items-end gap-1.5">
              <button
                type="button"
                data-testid="touch-handbrake"
                {...bindTouch('handbrake')}
                className="px-2.5 py-3 text-[11px] font-bold uppercase tracking-wider bg-[#141B27]/92 border border-[#F5B942]/45 text-[#F5B942] active:bg-[#F5B942] active:text-[#080B10] rounded-sm touch-none"
              >
                Drift
              </button>
              <button
                type="button"
                data-testid="touch-brake"
                {...bindTouch('brake')}
                className="w-13 h-13 flex items-center justify-center text-xs font-bold uppercase bg-[#1B1218]/92 border border-[#FF6A2B]/55 text-[#FF6A2B] active:bg-[#FF6A2B] active:text-[#080B10] rounded-sm touch-none"
              >
                BRK
              </button>
              <button
                type="button"
                data-testid="touch-accel"
                {...bindTouch('accelerate')}
                className="w-14 h-15 flex items-center justify-center text-xs font-bold uppercase bg-[#0E222E]/95 border border-[#00E5FF] text-[#00E5FF] active:bg-[#00E5FF] active:text-[#080B10] rounded-sm touch-none"
              >
                GAS
              </button>
            </div>
          )}
        </div>

        {/* Right: Desktop Touch Pedals (if toggled) + SVG Tachometer & Digital Speed */}
        <div className="flex items-end justify-end gap-2.5 sm:gap-4 order-1 sm:order-2">
          {showTouchPads && (
            <div className="pointer-events-auto hidden sm:flex items-end gap-2">
              <button
                type="button"
                data-testid="touch-handbrake"
                {...bindTouch('handbrake')}
                className="px-3 py-3 text-[11px] font-bold uppercase tracking-wider bg-[#141B27]/92 border border-[#F5B942]/45 text-[#F5B942] active:bg-[#F5B942] active:text-[#080B10] rounded-sm touch-none"
              >
                Drift
              </button>
              <button
                type="button"
                data-testid="touch-brake"
                {...bindTouch('brake')}
                className="w-14 h-14 flex items-center justify-center text-xs font-bold uppercase bg-[#1B1218]/92 border border-[#FF6A2B]/55 text-[#FF6A2B] active:bg-[#FF6A2B] active:text-[#080B10] rounded-sm touch-none"
              >
                BRK
              </button>
              <button
                type="button"
                data-testid="touch-accel"
                {...bindTouch('accelerate')}
                className="w-14 h-16 flex items-center justify-center text-xs font-bold uppercase bg-[#0E222E]/95 border border-[#00E5FF] text-[#00E5FF] active:bg-[#00E5FF] active:text-[#080B10] rounded-sm touch-none"
              >
                GAS
              </button>
            </div>
          )}

          {/* Custom SVG Tachometer & Speed Cluster */}
          <div className="pointer-events-auto relative w-[124px] h-[108px] sm:w-[172px] sm:h-[146px] bg-[#080B10]/90 border border-white/14 rounded-sm flex flex-col items-center justify-center">
            <svg viewBox="0 0 140 120" className="w-full h-full p-1" aria-hidden="true">
              {/* Background Arc */}
              <circle
                cx="70"
                cy="68"
                r={arcRadius}
                fill="none"
                stroke="#182130"
                strokeWidth="8"
                strokeDasharray={`${arcLength} 400`}
                transform="rotate(140 70 68)"
                strokeLinecap="butt"
              />
              {/* Live RPM Arc */}
              <circle
                cx="70"
                cy="68"
                r={arcRadius}
                fill="none"
                stroke={redline ? '#FF6A2B' : '#00E5FF'}
                strokeWidth="8"
                strokeDasharray={`${arcLength} 400`}
                strokeDashoffset={dashOffset}
                transform="rotate(140 70 68)"
                strokeLinecap="butt"
              />
            </svg>

            <div className="absolute inset-0 flex flex-col items-center justify-center pt-2">
              <div className="flex items-center gap-1.5 mb-0.5">
                <span
                  data-testid="hud-gear"
                  className={`px-1.5 py-0.5 font-display text-xs font-extrabold rounded-xs ${
                    telemetry.gear === 'R'
                      ? 'bg-[#FF6A2B] text-[#080B10]'
                      : 'bg-[#172232] text-[#00E5FF] border border-[#00E5FF]/40'
                  }`}
                >
                  {telemetry.gear}
                </span>
                {telemetry.isDrifting && (
                  <span className="px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider bg-[#F5B942] text-[#080B10] rounded-xs">
                    DRIFT
                  </span>
                )}
              </div>

              <div
                data-testid="hud-speed"
                className="font-mono-nums text-2xl sm:text-4xl font-extrabold leading-none text-[#F4F6FA]"
              >
                {telemetry.speedKmh}
              </div>
              <div className="text-[9px] sm:text-[10px] font-semibold uppercase tracking-[0.12em] sm:tracking-[0.22em] text-[#C8D1DE]/75 mt-1 whitespace-nowrap">
                KM/H · {Math.round(telemetry.rpm / 100) / 10}K RPM
              </div>
            </div>
          </div>
        </div>
        </div>
      )}

      {/* Pause Menu Modal */}
      {isPaused && !result && (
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
                {telemetry.trackName}
              </h2>
            </div>

            <div className="space-y-2.5">
              <button
                type="button"
                data-testid="pause-resume-btn"
                onClick={onResume}
                className="w-full flex items-center justify-between px-4 py-3 bg-[#00E5FF] text-[#080B10] font-display text-sm font-bold uppercase tracking-wider rounded-sm cursor-pointer hover:bg-[#4EEFFF] whitespace-nowrap"
              >
                <span>Resume Race</span>
                <Play className="w-4 h-4" />
              </button>

              <button
                type="button"
                data-testid="pause-restart-btn"
                onClick={onRestart}
                className="w-full flex items-center justify-between px-4 py-2.5 bg-[#121824] border border-white/14 text-[#F4F6FA] font-display text-sm font-semibold uppercase tracking-wider rounded-sm cursor-pointer hover:border-[#00E5FF] whitespace-nowrap"
              >
                <span>Restart Race</span>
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
                <span>Return to Garage</span>
                <Wrench className="w-4 h-4" />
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
