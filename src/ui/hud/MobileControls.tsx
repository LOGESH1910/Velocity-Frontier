import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, ChevronDown, ChevronUp } from 'lucide-react';
import { TouchAnalogState, TouchDrivingState, TouchPulseAction } from '../../game/controls/InputManager';
import { MobileControlLayout, TransmissionMode } from '../../game/core/types';

interface MobileControlsProps {
  layout: MobileControlLayout;
  transmission: TransmissionMode;
  throttleValue: number; // 0..1 live physics
  brakeValue: number; // 0..1 live physics
  handbrakeActive: boolean;
  gear: string;
  speedKmh: number;
  onTouchControl: (key: keyof TouchDrivingState, active: boolean) => void;
  onTouchAnalog: (patch: Partial<TouchAnalogState>) => void;
  onTouchPulse: (action: TouchPulseAction) => void;
}

export const MobileControls: React.FC<MobileControlsProps> = ({
  layout,
  transmission,
  throttleValue,
  brakeValue,
  handbrakeActive,
  gear,
  speedKmh,
  onTouchControl,
  onTouchAnalog,
  onTouchPulse,
}) => {
  const [wheelAngle, setWheelAngle] = useState(0); // -1..+1 (+1 left, -1 right)
  const [gasSliderPct, setGasSliderPct] = useState<number | null>(null);
  const [brkSliderPct, setBrkSliderPct] = useState<number | null>(null);

  // Per-control pointer ID tracking prevents accidental multitouch release or pointer stealing
  const gasPointerIdRef = useRef<number | null>(null);
  const brkPointerIdRef = useRef<number | null>(null);
  const hbPointerIdRef = useRef<number | null>(null);
  const leftPointerIdRef = useRef<number | null>(null);
  const rightPointerIdRef = useRef<number | null>(null);
  const wheelPointerIdRef = useRef<number | null>(null);
  const wheelCenterRef = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    const clearAllTouches = () => {
      gasPointerIdRef.current = null;
      brkPointerIdRef.current = null;
      hbPointerIdRef.current = null;
      leftPointerIdRef.current = null;
      rightPointerIdRef.current = null;
      wheelPointerIdRef.current = null;
      wheelCenterRef.current = null;
      setWheelAngle(0);
      setGasSliderPct(null);
      setBrkSliderPct(null);
      onTouchControl('steerLeft', false);
      onTouchControl('steerRight', false);
      onTouchControl('handbrake', false);
      onTouchControl('accelerate', false);
      onTouchControl('brake', false);
      onTouchAnalog({ accelerate: 0, brake: 0, steerAxis: null });
    };
    const onVisibility = () => {
      if (document.hidden) clearAllTouches();
    };
    window.addEventListener('blur', clearAllTouches);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('blur', clearAllTouches);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [onTouchAnalog, onTouchControl]);

  /**
   * Position-based progressive analog pedal (bottom = 20%, top = 100%).
   * Sliding finger up/down smoothly modulates pedal pressure without relying on unsupported Force Touch.
   */
  const computePedalLevel = (e: React.PointerEvent<HTMLButtonElement>): number => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.height <= 0) return 0.75;
    const relY = Math.max(0, Math.min(1, 1 - (e.clientY - rect.top) / rect.height));
    return Math.max(0.2, Math.min(1, 0.2 + relY * 0.8));
  };

  const releasePedal = (kind: 'accelerate' | 'brake', pointerId: number) => {
    if (kind === 'accelerate') {
      if (gasPointerIdRef.current !== pointerId) return;
      gasPointerIdRef.current = null;
      setGasSliderPct(null);
      onTouchControl('accelerate', false);
      onTouchAnalog({ accelerate: 0 });
    } else {
      if (brkPointerIdRef.current !== pointerId) return;
      brkPointerIdRef.current = null;
      setBrkSliderPct(null);
      onTouchControl('brake', false);
      onTouchAnalog({ brake: 0 });
    }
  };

  const bindAnalogPedal = (kind: 'accelerate' | 'brake') => ({
    onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      e.currentTarget.setPointerCapture?.(e.pointerId);
      const lvl = computePedalLevel(e);
      if (kind === 'accelerate') {
        gasPointerIdRef.current = e.pointerId;
        setGasSliderPct(Math.round(lvl * 100));
        onTouchControl('accelerate', true);
        onTouchAnalog({ accelerate: lvl });
      } else {
        brkPointerIdRef.current = e.pointerId;
        setBrkSliderPct(Math.round(lvl * 100));
        onTouchControl('brake', true);
        onTouchAnalog({ brake: lvl });
      }
    },
    onPointerMove: (e: React.PointerEvent<HTMLButtonElement>) => {
      const activeId = kind === 'accelerate' ? gasPointerIdRef.current : brkPointerIdRef.current;
      if (activeId !== e.pointerId) return;
      const lvl = computePedalLevel(e);
      if (kind === 'accelerate') {
        setGasSliderPct(Math.round(lvl * 100));
        onTouchAnalog({ accelerate: lvl });
      } else {
        setBrkSliderPct(Math.round(lvl * 100));
        onTouchAnalog({ brake: lvl });
      }
    },
    onPointerUp: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      releasePedal(kind, e.pointerId);
    },
    onPointerCancel: (e: React.PointerEvent<HTMLButtonElement>) => {
      releasePedal(kind, e.pointerId);
    },
    onLostPointerCapture: (e: React.PointerEvent<HTMLButtonElement>) => {
      releasePedal(kind, e.pointerId);
    },
  });

  const bindDigitalHold = (
    key: 'steerLeft' | 'steerRight' | 'handbrake',
    idRef: React.MutableRefObject<number | null>,
  ) => ({
    onPointerDown: (e: React.PointerEvent) => {
      e.preventDefault();
      idRef.current = e.pointerId;
      e.currentTarget.setPointerCapture?.(e.pointerId);
      onTouchControl(key, true);
    },
    onPointerUp: (e: React.PointerEvent) => {
      e.preventDefault();
      if (idRef.current !== e.pointerId) return;
      idRef.current = null;
      onTouchControl(key, false);
    },
    onPointerCancel: (e: React.PointerEvent) => {
      if (idRef.current !== e.pointerId) return;
      idRef.current = null;
      onTouchControl(key, false);
    },
    onLostPointerCapture: (e: React.PointerEvent) => {
      if (idRef.current !== e.pointerId) return;
      idRef.current = null;
      onTouchControl(key, false);
    },
  });

  const updateWheelFromPointer = (e: React.PointerEvent<HTMLDivElement>) => {
    if (wheelPointerIdRef.current !== e.pointerId) return;
    const center = wheelCenterRef.current;
    if (!center) return;
    const dx = e.clientX - center.x;
    const axis = Math.max(-1, Math.min(1, -dx / 52)); // left drag => +1 steer left
    setWheelAngle(axis);
    onTouchAnalog({ steerAxis: axis });
  };

  const releaseWheel = (pointerId: number) => {
    if (wheelPointerIdRef.current !== pointerId) return;
    wheelPointerIdRef.current = null;
    wheelCenterRef.current = null;
    setWheelAngle(0);
    onTouchAnalog({ steerAxis: null });
  };

  const gasPct = gasSliderPct ?? Math.round(throttleValue * 100);
  const brkPct = brkSliderPct ?? Math.round(brakeValue * 100);

  return (
    <div
      data-testid="mobile-controls"
      className="w-full flex items-end justify-between gap-2 pointer-events-none select-none"
    >
      {/* Left Side: Steering Controls */}
      <div className="pointer-events-auto flex items-end gap-2">
        {layout === 'pedals_wheel' ? (
          <div
            data-testid="touch-wheel"
            onPointerDown={(e) => {
              e.preventDefault();
              wheelPointerIdRef.current = e.pointerId;
              e.currentTarget.setPointerCapture?.(e.pointerId);
              const rect = e.currentTarget.getBoundingClientRect();
              wheelCenterRef.current = {
                x: rect.left + rect.width / 2,
                y: rect.top + rect.height / 2,
              };
              updateWheelFromPointer(e);
            }}
            onPointerMove={updateWheelFromPointer}
            onPointerUp={(e) => {
              e.preventDefault();
              releaseWheel(e.pointerId);
            }}
            onPointerCancel={(e) => releaseWheel(e.pointerId)}
            onLostPointerCapture={(e) => releaseWheel(e.pointerId)}
            className="relative w-28 h-28 rounded-full bg-[#0B0F17]/92 border-2 border-[#00E5FF]/55 flex items-center justify-center touch-none shadow-lg"
            style={{ transform: `rotate(${-wheelAngle * 58}deg)` }}
            aria-label="Touch steering wheel"
          >
            <div className="w-20 h-20 rounded-full border border-white/20 flex items-center justify-center">
              <div className="w-full h-2 bg-[#00E5FF]/60 rounded-full" />
            </div>
            <div className="absolute top-1.5 w-2.5 h-3 bg-[#FF6A2B] rounded-xs" />
          </div>
        ) : (
          <div className="flex items-center gap-2">
            <button
              type="button"
              data-testid="touch-left"
              {...bindDigitalHold('steerLeft', leftPointerIdRef)}
              aria-label="Steer Left"
              className="w-14 h-14 sm:w-16 sm:h-16 flex items-center justify-center bg-[#0B0F17]/92 border border-white/20 active:bg-[#00E5FF] active:text-[#080B10] text-[#F4F6FA] rounded-sm touch-none"
            >
              <ArrowLeft className="w-6 h-6" />
            </button>
            <button
              type="button"
              data-testid="touch-right"
              {...bindDigitalHold('steerRight', rightPointerIdRef)}
              aria-label="Steer Right"
              className="w-14 h-14 sm:w-16 sm:h-16 flex items-center justify-center bg-[#0B0F17]/92 border border-white/20 active:bg-[#00E5FF] active:text-[#080B10] text-[#F4F6FA] rounded-sm touch-none"
            >
              <ArrowRight className="w-6 h-6" />
            </button>
          </div>
        )}
      </div>

      {/* Right Side: Gear Controls + Handbrake + Progressive Brake & Gas Pedals */}
      <div className="pointer-events-auto flex flex-col items-end gap-2">
        {/* Row 1: Manual Gears / Reverse (when stopped) + Handbrake */}
        <div className="flex items-center gap-1.5">
          {transmission === 'manual' && (
            <>
              <button
                type="button"
                data-testid="touch-gear-down"
                onPointerDown={(e) => {
                  e.preventDefault();
                  onTouchPulse('gearDown');
                }}
                aria-label="Gear Down"
                className="w-11 h-10 flex items-center justify-center bg-[#121824]/92 border border-white/20 active:bg-[#00E5FF] active:text-[#080B10] text-[#F4F6FA] rounded-sm touch-none"
              >
                <ChevronDown className="w-4 h-4" />
              </button>
              <button
                type="button"
                data-testid="touch-gear-up"
                onPointerDown={(e) => {
                  e.preventDefault();
                  onTouchPulse('gearUp');
                }}
                aria-label="Gear Up"
                className="w-11 h-10 flex items-center justify-center bg-[#121824]/92 border border-[#00E5FF]/55 active:bg-[#00E5FF] active:text-[#080B10] text-[#00E5FF] rounded-sm touch-none"
              >
                <ChevronUp className="w-4 h-4" />
              </button>
            </>
          )}

          {transmission === 'automatic' && speedKmh < 6 && (
            <button
              type="button"
              data-testid="touch-reverse"
              onPointerDown={(e) => {
                e.preventDefault();
                onTouchPulse('reverse');
              }}
              className={`px-2.5 h-10 text-[11px] font-bold uppercase tracking-wider border rounded-sm touch-none ${
                gear === 'R'
                  ? 'bg-[#FF6A2B] border-[#FF6A2B] text-[#080B10]'
                  : 'bg-[#121824]/92 border-white/20 text-[#C8D1DE]'
              }`}
            >
              REV
            </button>
          )}

          <button
            type="button"
            data-testid="touch-handbrake"
            {...bindDigitalHold('handbrake', hbPointerIdRef)}
            className={`px-3 h-10 text-[11px] font-bold uppercase tracking-wider border rounded-sm touch-none ${
              handbrakeActive
                ? 'bg-[#F5B942] border-[#F5B942] text-[#080B10]'
                : 'bg-[#141B27]/92 border-[#F5B942]/50 text-[#F5B942]'
            }`}
          >
            HB
          </button>
        </div>

        {/* Row 2: Progressive Brake & Accelerator Pedals (Slide Up/Down for 20-100%) */}
        <div className="flex items-end gap-2">
          <button
            type="button"
            data-testid="touch-brake"
            {...bindAnalogPedal('brake')}
            aria-label="Progressive Brake Pedal"
            className="relative overflow-hidden w-14 h-20 sm:w-16 sm:h-22 flex flex-col items-center justify-between py-1.5 bg-[#1B1218]/92 border border-[#FF6A2B]/65 text-[#FF6A2B] rounded-sm touch-none"
          >
            <div
              className="absolute inset-x-0 bottom-0 bg-[#FF6A2B]/35 transition-[height] duration-75"
              style={{ height: `${brkPct}%` }}
            />
            <span className="relative z-10 text-[10px] font-mono-nums font-bold">{brkPct}%</span>
            <span className="relative z-10 text-xs font-display font-extrabold uppercase">BRK</span>
          </button>

          <button
            type="button"
            data-testid="touch-accel"
            {...bindAnalogPedal('accelerate')}
            aria-label="Progressive Accelerator Pedal"
            className="relative overflow-hidden w-16 h-24 sm:w-18 sm:h-26 flex flex-col items-center justify-between py-1.5 bg-[#0E222E]/95 border border-[#00E5FF] text-[#00E5FF] rounded-sm touch-none"
          >
            <div
              className="absolute inset-x-0 bottom-0 bg-[#00E5FF]/35 transition-[height] duration-75"
              style={{ height: `${gasPct}%` }}
            />
            <span className="relative z-10 text-[10px] font-mono-nums font-bold">{gasPct}%</span>
            <span className="relative z-10 text-xs font-display font-extrabold uppercase">GAS</span>
          </button>
        </div>
      </div>
    </div>
  );
};
