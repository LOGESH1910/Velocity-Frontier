import React from 'react';

interface VelocityLogoProps {
  compact?: boolean;
}

export const VelocityLogo: React.FC<VelocityLogoProps> = ({ compact = false }) => {
  return (
    <div className="flex items-center gap-3.5 select-none">
      {/* Bespoke geometric Velocity Frontier crest emblem */}
      <svg
        viewBox="0 0 64 48"
        className={compact ? 'w-9 h-7 shrink-0' : 'w-9 h-7 sm:w-14 sm:h-11 shrink-0'}
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="vfEmblemGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#00E5FF" />
            <stop offset="55%" stopColor="#0FB8B3" />
            <stop offset="100%" stopColor="#F5B942" />
          </linearGradient>
        </defs>
        {/* Outer aerodynamic chevron frame */}
        <path
          d="M4 10 L26 10 L36 32 L58 10 L50 38 L29 38 L19 16 L11 16 Z"
          fill="url(#vfEmblemGrad)"
        />
        {/* High-velocity horizon slash */}
        <path d="M16 42 L60 42 L56 46 L12 46 Z" fill="#F4F6FA" fillOpacity="0.9" />
      </svg>

      <div className="flex flex-col leading-none">
        <div className="flex items-baseline gap-1.5 sm:gap-2">
          <span
            className={`font-display font-extrabold tracking-[0.1em] sm:tracking-[0.14em] uppercase text-[#F4F6FA] ${
              compact ? 'text-base sm:text-xl' : 'text-lg sm:text-3xl'
            }`}
          >
            VELOCITY
          </span>
          <span
            className={`font-display font-semibold tracking-[0.14em] sm:tracking-[0.2em] uppercase text-[#00E5FF] ${
              compact ? 'text-[11px] sm:text-sm' : 'text-[11px] sm:text-base'
            }`}
          >
            FRONTIER
          </span>
        </div>
        {!compact && (
          <span className="mt-1 sm:mt-1.5 text-[9px] sm:text-[11px] font-medium tracking-[0.16em] sm:tracking-[0.24em] uppercase text-[#C8D1DE]/80">
            Apex Street &amp; Coastal Series
          </span>
        )}
      </div>
    </div>
  );
};
