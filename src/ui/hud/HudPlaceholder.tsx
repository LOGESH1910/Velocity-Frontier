import React from 'react';

export interface RaceHudProps {
  speedKmh: number;
  gear: string;
  nitroRatio: number;
  lapCurrent: number;
  lapTotal: number;
  position: number;
  totalRacers: number;
}

/**
 * Modular Phase 2/6 HUD Shell Placeholder.
 * Kept isolated under src/ui/hud/ so gameplay phases mount directly without restructuring UI layers.
 */
export const HudPlaceholder: React.FC<RaceHudProps> = () => {
  return null;
};
