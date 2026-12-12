import React from 'react';
import { motion } from 'motion/react';
import { LoadingProgress } from '../../game/core/types';
import { VelocityLogo } from '../menus/VelocityLogo';

interface LoadingScreenProps {
  loading: LoadingProgress;
}

export const LoadingScreen: React.FC<LoadingScreenProps> = ({ loading }) => {
  return (
    <motion.div
      data-testid="loading-screen"
      initial={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.45, ease: 'easeOut' }}
      className="fixed inset-0 z-50 flex flex-col justify-between p-6 sm:p-12 bg-[#080B10]"
    >
      {/* Subtle geometric horizon accent line */}
      <div
        className="pointer-events-none fixed inset-x-0 top-1/2 h-px opacity-25"
        style={{
          background: 'linear-gradient(90deg, transparent 0%, #00E5FF 35%, #F5B942 65%, transparent 100%)',
        }}
      />

      <div className="relative z-10">
        <VelocityLogo />
      </div>

      <div className="relative z-10 max-w-lg w-full">
        <div className="flex items-end justify-between gap-4 mb-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#00E5FF] mb-1">
              System Boot
            </p>
            <p className="text-sm sm:text-base font-medium text-[#F4F6FA]">{loading.stageLabel}</p>
          </div>
          <span className="font-mono-nums text-2xl font-bold text-[#F4F6FA]">
            {loading.progress}%
          </span>
        </div>

        <div className="w-full h-1.5 bg-[#121721] overflow-hidden border border-white/10">
          <div
            className="h-full transition-all duration-200 ease-out"
            style={{
              width: `${loading.progress}%`,
              background: 'linear-gradient(90deg, #00E5FF 0%, #0FB8B3 65%, #F5B942 100%)',
            }}
          />
        </div>

        <div className="mt-4 flex items-center justify-between text-xs text-[#C8D1DE]/70">
          <span>Velocity Frontier World Tour · VORTEX X Ready</span>
          <span className="font-mono-nums">PBR Studio Renderer</span>
        </div>
      </div>
    </motion.div>
  );
};
