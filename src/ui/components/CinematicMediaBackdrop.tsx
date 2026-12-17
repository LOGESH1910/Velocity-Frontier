import React, { useEffect, useState } from 'react';
import { WorldId } from '../../game/core/types';

interface CinematicMediaBackdropProps {
  imageUrl?: string;
  alt: string;
  worldId?: WorldId;
  palette?: [string, string, string];
  className?: string;
  scrimClassName?: string;
  imgClassName?: string;
  lazy?: boolean;
}

const WORLD_GRADIENTS: Record<WorldId, string> = {
  azure_coast:
    'radial-gradient(circle at 75% 22%, rgba(245,185,66,0.28), transparent 45%), linear-gradient(135deg, #061A29 0%, #0C3A47 52%, #080B10 100%)',
  dustline_desert:
    'radial-gradient(circle at 76% 24%, rgba(255,106,43,0.36), transparent 50%), linear-gradient(135deg, #27150C 0%, #3E2212 50%, #0B0F17 100%)',
  apex_alpine:
    'radial-gradient(circle at 68% 20%, rgba(0,229,255,0.26), transparent 48%), linear-gradient(135deg, #071926 0%, #0E2A3A 52%, #080B10 100%)',
  neon_metropolis:
    'radial-gradient(circle at 72% 28%, rgba(168,85,247,0.32), transparent 48%), linear-gradient(135deg, #100E1F 0%, #152538 55%, #080B10 100%)',
  wildshadow_forest:
    'radial-gradient(circle at 75% 25%, rgba(16,185,129,0.28), transparent 48%), linear-gradient(135deg, #071D17 0%, #103227 52%, #080B10 100%)',
};

const WorldVectorHorizon: React.FC<{ worldId: WorldId; palette?: [string, string, string] }> = ({
  worldId,
  palette = ['#00E5FF', '#F5B942', '#0B0F17'],
}) => {
  const [accentA, accentB] = palette;

  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 800 450"
      preserveAspectRatio="xMidYMid slice"
      className="absolute inset-0 w-full h-full opacity-55"
    >
      <defs>
        <linearGradient id={`horizon-${worldId}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={accentA} stopOpacity="0.22" />
          <stop offset="100%" stopColor={accentB} stopOpacity="0.08" />
        </linearGradient>
      </defs>

      <circle cx="590" cy="128" r="78" fill={accentB} fillOpacity="0.16" />
      <circle cx="590" cy="128" r="42" fill={accentA} fillOpacity="0.14" />

      {worldId === 'dustline_desert' && (
        <>
          <path d="M0 320 Q 190 220 390 295 T 800 265 L 800 450 L 0 450 Z" fill={accentA} fillOpacity="0.16" />
          <path d="M0 370 Q 260 290 520 350 T 800 325 L 800 450 L 0 450 Z" fill="#080B10" fillOpacity="0.72" />
        </>
      )}
      {worldId === 'apex_alpine' && (
        <>
          <path d="M40 110 Q 280 55 520 120 T 800 75" stroke={accentA} strokeWidth="28" strokeOpacity="0.14" fill="none" />
          <polygon points="0,360 140,220 270,330 410,185 570,320 700,210 800,290 800,450 0,450" fill="#0B1626" fillOpacity="0.82" />
        </>
      )}
      {worldId === 'wildshadow_forest' && (
        <>
          <path d="M0 315 C 140 245, 290 320, 460 250 C 610 195, 710 260, 800 230 L 800 450 L 0 450 Z" fill={accentA} fillOpacity="0.15" />
          <path d="M0 375 C 210 330, 420 385, 800 340 L 800 450 L 0 450 Z" fill="#07130F" fillOpacity="0.85" />
        </>
      )}
      {(worldId === 'azure_coast' || worldId === 'neon_metropolis') && (
        <path d="M0 320 Q 220 255 440 310 T 800 280 L 800 450 L 0 450 Z" fill={`url(#horizon-${worldId})`} />
      )}

      <path
        d="M 110 450 Q 340 345 535 280"
        stroke={accentA}
        strokeWidth="3"
        strokeOpacity="0.5"
        fill="none"
      />
      <path
        d="M 245 450 Q 410 350 545 282"
        stroke="#F4F6FA"
        strokeWidth="1.5"
        strokeDasharray="10 10"
        strokeOpacity="0.35"
        fill="none"
      />
    </svg>
  );
};

export const CinematicMediaBackdrop: React.FC<CinematicMediaBackdropProps> = ({
  imageUrl,
  alt,
  worldId = 'azure_coast',
  palette,
  className = '',
  scrimClassName = 'bg-gradient-to-t from-[#080B10] via-[#080B10]/65 to-[#080B10]/20',
  imgClassName = '',
  lazy = false,
}) => {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [imageUrl]);

  return (
    <div
      className={`absolute inset-0 overflow-hidden pointer-events-none select-none ${className}`}
      style={{ background: WORLD_GRADIENTS[worldId] ?? WORLD_GRADIENTS.azure_coast }}
    >
      {!imageUrl || imgFailed ? (
        <WorldVectorHorizon worldId={worldId} palette={palette} />
      ) : (
        <img
          src={imageUrl}
          alt={alt}
          referrerPolicy="no-referrer"
          loading={lazy ? 'lazy' : 'eager'}
          onError={() => setImgFailed(true)}
          className={`w-full h-full object-cover ${imgClassName}`}
        />
      )}
      <div className={`absolute inset-0 ${scrimClassName}`} />
    </div>
  );
};
