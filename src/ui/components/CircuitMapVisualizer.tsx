import React, { useMemo, useState } from 'react';
import { Camera, Compass, Flag, Image as ImageIcon, Layers, Mountain, Navigation, Play, Route } from 'lucide-react';
import { TrackDefinition, WeatherPresetId, WorldDefinition } from '../../game/core/types';
import { SURFACE_PROFILES } from '../../game/physics/SurfacePhysicsManager';
import { getWorldPoiSpecs, WorldPoiPreview } from '../../game/racing/FreeRoamWorldSystem';
import { getWeatherMeta } from '../../game/rendering/GraphicsQualityManager';
import { buildTrackMapGeometry } from '../../game/tracks/trackGeometry';
import { WORLD_PRESENTATION } from '../../game/tracks/worldCatalog';
import { CinematicMediaBackdrop } from './CinematicMediaBackdrop';
import { TrackPreviewViewport } from './TrackPreviewViewport';

interface CircuitMapVisualizerProps {
  world: WorldDefinition;
  track: TrackDefinition;
  weatherPreset: WeatherPresetId;
  laps: number;
  isPlayable: boolean;
  bestPosition?: number;
  bestTimeMs?: number;
  onLaunchTrack?: (trackId: string) => void;
}

function formatBestTime(ms?: number): string {
  if (!ms || !Number.isFinite(ms)) return '--:--.--';
  const totalSec = ms / 1000;
  const m = Math.floor(totalSec / 60);
  const s = Math.floor(totalSec % 60);
  const cs = Math.floor((ms % 1000) / 10);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(cs).padStart(2, '0')}`;
}

function buildExpansionRoutePoints(seedIndex: number): [number, number][] {
  const pts: [number, number][] = [];
  const count = 48;
  for (let i = 0; i <= count; i++) {
    const a = (i / count) * Math.PI * 2;
    const rx = 28 + Math.sin(a * (2 + (seedIndex % 2))) * 8;
    const ry = 24 + Math.cos(a * (3 + (seedIndex % 2))) * 7;
    const x = 50 + Math.cos(a) * rx;
    const y = 50 + Math.sin(a) * ry;
    pts.push([Number(x.toFixed(2)), Number(y.toFixed(2))]);
  }
  return pts;
}

export const CircuitMapVisualizer: React.FC<CircuitMapVisualizerProps> = ({
  world,
  track,
  weatherPreset,
  laps,
  isPlayable,
  bestPosition,
  bestTimeMs,
  onLaunchTrack,
}) => {
  const worldMeta = WORLD_PRESENTATION[world.id];
  const weatherMeta = getWeatherMeta(weatherPreset, world.id);
  const surfaceMeta = SURFACE_PROFILES[track.surfaceType ?? 'dry_asphalt'];
  const shoulderMeta = SURFACE_PROFILES[track.shoulderSurface ?? 'gravel'];
  const worldPois = useMemo(() => getWorldPoiSpecs(world.id), [world.id]);
  const [selectedPoiId, setSelectedPoiId] = useState<string | null>(null);
  const [show3DPreview, setShow3DPreview] = useState(false);

  const mapData = useMemo(() => {
    if (isPlayable) {
      return buildTrackMapGeometry(track.id);
    }
    const idx = Math.max(0, world.tracks.findIndex((t) => t.id === track.id));
    const expPts = buildExpansionRoutePoints(idx + 1);
    const s1End = Math.floor(expPts.length / 3);
    const s2End = Math.floor((expPts.length * 2) / 3);
    const sf = expPts[0];
    const sfNext = expPts[1];
    const dx = sfNext[0] - sf[0];
    const dy = sfNext[1] - sf[1];
    const len = Math.hypot(dx, dy) || 1;
    return {
      trackId: track.id,
      points: expPts,
      sectorPoints: [
        expPts.slice(0, s1End + 1),
        expPts.slice(s1End, s2End + 1),
        expPts.slice(s2End),
      ] as [[number, number][], [number, number][], [number, number][]],
      startFinish: { x: sf[0], y: sf[1], nx: -dy / len, ny: dx / len, tx: dx / len, ty: dy / len },
      directionArrows: [
        { x: expPts[12][0], y: expPts[12][1], angleDeg: 90 },
        { x: expPts[30][0], y: expPts[30][1], angleDeg: -90 },
      ],
      corners: [
        { id: 't_1', label: 'T1', x: expPts[8][0], y: expPts[8][1], severity: 'medium' as const },
        { id: 't_2', label: 'T2', x: expPts[22][0], y: expPts[22][1], severity: 'hairpin' as const },
        { id: 't_3', label: 'T3', x: expPts[38][0], y: expPts[38][1], severity: 'fast' as const },
      ],
      sectors: [
        { sector: 1, label: 'S1', x: expPts[6][0], y: expPts[6][1], tStart: 0, tEnd: 0.33 },
        { sector: 2, label: 'S2', x: expPts[20][0], y: expPts[20][1], tStart: 0.33, tEnd: 0.66 },
        { sector: 3, label: 'S3', x: expPts[37][0], y: expPts[37][1], tStart: 0.66, tEnd: 1.0 },
      ],
      elevationProfile: Array.from({ length: 24 }, (_, k) => 0.25 + 0.55 * Math.abs(Math.sin(k * 0.45))),
      minElevationM: 2.0,
      maxElevationM: 24.0,
      lengthMeters: Math.round(track.lengthKm * 1000),
      turnsCount: 8,
    };
  }, [isPlayable, track.id, track.lengthKm, world.tracks]);

  const toPolyline = (pts: [number, number][]) =>
    pts.map(([x, y]) => `${x.toFixed(2)},${y.toFixed(2)}`).join(' ');

  const fullPath = toPolyline(mapData.points);
  const sectorColors = ['#00E5FF', '#F5B942', '#10B981'];
  const elevationPoints = useMemo(() => {
    const vals = mapData.elevationProfile;
    if (vals.length < 2) return '';
    return vals
      .map((v, idx) => {
        const x = (idx / (vals.length - 1)) * 100;
        const y = 26 - v * 20;
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');
  }, [mapData.elevationProfile]);

  const sf = mapData.startFinish;
  const sfBarLen = 3.2;

  const plottedPois = useMemo(() => {
    const pts = mapData.points;
    if (pts.length < 2) return [];
    return worldPois.map((poi) => {
      const idx = Math.min(pts.length - 1, Math.max(0, Math.floor(poi.t * (pts.length - 1))));
      const [px, py] = pts[idx];
      const distKm = Number((poi.t * track.lengthKm).toFixed(2));
      return { ...poi, x: px, y: py, idx, distKm };
    });
  }, [mapData.points, track.lengthKm, worldPois]);

  const activePoi = plottedPois.find((p) => p.id === selectedPoiId) ?? plottedPois[3] ?? plottedPois[0] ?? null;
  const gpsRoutePolyline = useMemo(() => {
    if (!activePoi || mapData.points.length < 2) return '';
    return toPolyline(mapData.points.slice(0, activePoi.idx + 1));
  }, [activePoi, mapData.points]);

  const poiColor = (kind: WorldPoiPreview['kind']): string => {
    switch (kind) {
      case 'garage':
        return '#00E5FF';
      case 'speed_trap':
        return '#FF6A2B';
      case 'drift_zone':
        return '#A855F7';
      case 'jump_zone':
        return '#F5B942';
      case 'event_beacon':
        return '#10B981';
      case 'token':
        return '#FBBF24';
      default:
        return '#38BDF8';
    }
  };

  return (
    <div
      data-testid="circuit-map-visualizer"
      className="relative w-full h-full min-h-[340px] sm:min-h-[450px] lg:min-h-[520px] flex flex-col justify-between overflow-hidden rounded-sm border border-white/14 bg-[#080B10]"
    >
      {/* Environment Artwork Backdrop OR Live 3D Spline Flyover Camera */}
      {show3DPreview && isPlayable ? (
        <div className="absolute inset-0 pointer-events-none">
          <TrackPreviewViewport
            trackId={track.id}
            worldId={world.id}
            weatherPreset={weatherPreset}
          />
          <div className="absolute inset-0 bg-gradient-to-br from-[#080B10]/78 via-[#080B10]/45 to-[#080B10]/82" />
        </div>
      ) : (
        <CinematicMediaBackdrop
          imageUrl={track.imageUrl ?? worldMeta.imageUrl}
          alt={`${track.name} — ${world.name}`}
          worldId={world.id}
          palette={world.palette}
          imgClassName="opacity-42 scale-105 transition-transform duration-500"
          scrimClassName="bg-gradient-to-br from-[#080B10]/92 via-[#080B10]/74 to-[#080B10]/90"
        />
      )}

      {/* Top Track & Environment Header Overlay */}
      <div className="relative z-10 flex flex-wrap items-start justify-between gap-3 px-4 pt-4 sm:px-6 sm:pt-5">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-[#00E5FF]">
            <span>{world.name}</span>
            <span className="text-white/30">·</span>
            <span className="text-[#C8D1DE]">{track.category ?? `${track.difficulty} Class`}</span>
            <span className="text-white/30">·</span>
            <span className="text-[#F5B942]">{weatherMeta.shortLabel}</span>
          </div>
          <h3 className="font-display text-2xl sm:text-3xl font-extrabold uppercase tracking-wide text-[#F4F6FA] mt-0.5 text-balance">
            {track.name}
          </h3>
          {track.description && (
            <p className="text-xs text-[#C8D1DE]/80 mt-1 max-w-xl line-clamp-2">
              {track.description}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs font-mono-nums text-[#C8D1DE]">
          {isPlayable && (
            <button
              type="button"
              data-testid="toggle-3d-flyover-btn"
              onClick={() => setShow3DPreview((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-display font-bold uppercase tracking-wider rounded-sm border cursor-pointer transition-colors ${
                show3DPreview
                  ? 'bg-[#00E5FF] text-[#080B10] border-[#00E5FF]'
                  : 'bg-[#0B0F17]/90 text-[#F4F6FA] border-white/18 hover:border-[#00E5FF]'
              }`}
            >
              {show3DPreview ? <ImageIcon className="w-3.5 h-3.5" /> : <Camera className="w-3.5 h-3.5 text-[#00E5FF]" />}
              <span>{show3DPreview ? 'Artwork' : '3D Flyover'}</span>
            </button>
          )}
          <div>
            <span className="block text-[10px] uppercase tracking-wider text-[#C8D1DE]/65">Length</span>
            <span className="text-sm font-bold text-[#F4F6FA]">
              {track.lengthKm.toFixed(1)} km
            </span>
          </div>
          <div>
            <span className="block text-[10px] uppercase tracking-wider text-[#C8D1DE]/65">Distance</span>
            <span className="text-sm font-bold text-[#F4F6FA]">{laps} Laps</span>
          </div>
          <div>
            <span className="block text-[10px] uppercase tracking-wider text-[#C8D1DE]/65">Best</span>
            <span className="text-sm font-bold text-[#00E5FF]">
              {bestPosition ? `P${bestPosition}` : '--'}
            </span>
          </div>
        </div>
      </div>

      {/* Central Large Interactive SVG Circuit Map */}
      <div
        onClick={() => {
          if (isPlayable && onLaunchTrack) onLaunchTrack(track.id);
        }}
        role={isPlayable && onLaunchTrack ? 'button' : undefined}
        tabIndex={isPlayable && onLaunchTrack ? 0 : -1}
        onKeyDown={(e) => {
          if (isPlayable && onLaunchTrack && (e.key === 'Enter' || e.key === ' ')) {
            e.preventDefault();
            onLaunchTrack(track.id);
          }
        }}
        aria-label={isPlayable ? `Launch race on ${track.name}` : `${track.name} locked`}
        className={`relative z-10 flex-1 flex items-center justify-center px-3 py-2 sm:px-6 ${
          isPlayable && onLaunchTrack ? 'cursor-pointer group' : ''
        }`}
      >
        <svg
          key={track.id}
          viewBox="0 0 100 100"
          className="w-full h-full max-h-[340px] sm:max-h-[410px] overflow-visible transition-opacity duration-300"
          aria-label={`${track.name} circuit layout`}
        >
          <defs>
            <filter id="routeGlow" x="-20%" y="-20%" width="140%" height="140%">
              <feGaussianBlur stdDeviation="1.4" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          {/* Subtle Cartographic Grid */}
          {[20, 40, 60, 80].map((g) => (
            <g key={g} opacity="0.14">
              <line x1={g} y1="6" x2={g} y2="94" stroke="#94A3B8" strokeWidth="0.25" />
              <line x1="6" y1={g} x2="94" y2={g} stroke="#94A3B8" strokeWidth="0.25" />
            </g>
          ))}

          {/* Outer Asphalt Track Shadow / Shoulder */}
          <polyline
            points={fullPath}
            fill="none"
            stroke="#06090E"
            strokeWidth="5.4"
            strokeLinejoin="round"
            strokeLinecap="round"
          />
          <polyline
            points={fullPath}
            fill="none"
            stroke="#1F2937"
            strokeWidth="3.8"
            strokeLinejoin="round"
            strokeLinecap="round"
          />

          {/* Three Distinct Color-Coded Timing Sectors */}
          {mapData.sectorPoints.map((pts, idx) => (
            <polyline
              key={idx}
              points={toPolyline(pts)}
              fill="none"
              stroke={isPlayable ? sectorColors[idx] : '#64748B'}
              strokeOpacity={isPlayable ? 0.88 : 0.45}
              strokeWidth="1.65"
              strokeLinejoin="round"
              strokeLinecap="round"
              filter={isPlayable ? 'url(#routeGlow)' : undefined}
            />
          ))}

          {/* Animated Flow Highlight along the Racing Line */}
          {isPlayable && (
            <polyline
              points={fullPath}
              fill="none"
              stroke="#FFFFFF"
              strokeOpacity="0.65"
              strokeWidth="0.85"
              strokeDasharray="3.5 9.5"
              strokeLinejoin="round"
              strokeLinecap="round"
              className="vf-route-flow"
            />
          )}

          {/* Active GPS Route Highlight from Garage to Selected Destination */}
          {gpsRoutePolyline && (
            <polyline
              points={gpsRoutePolyline}
              fill="none"
              stroke="#00E5FF"
              strokeWidth="2.2"
              strokeDasharray="2.2 1.8"
              strokeOpacity="0.92"
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          )}

          {/* Interactive World Map POIs (Garage, Speed Traps, Drift Zone, Landmarks, Street Meet) */}
          {plottedPois.map((poi) => {
            const isSel = activePoi?.id === poi.id;
            const col = poiColor(poi.kind);
            return (
              <g
                key={poi.id}
                transform={`translate(${poi.x}, ${poi.y})`}
                onClick={(e) => {
                  e.stopPropagation();
                  setSelectedPoiId(poi.id);
                }}
                className="cursor-pointer"
              >
                {isSel && (
                  <circle r="3.4" fill="none" stroke="#00E5FF" strokeWidth="0.55" strokeDasharray="1 0.8" />
                )}
                <circle r={isSel ? '2.0' : '1.45'} fill={col} stroke="#080B10" strokeWidth="0.5" />
                {isSel && (
                  <text
                    x="2.8"
                    y="1.1"
                    fill="#F4F6FA"
                    fontSize="2.7"
                    fontWeight="700"
                    fontFamily="Oxanium, sans-serif"
                  >
                    {poi.label}
                  </text>
                )}
              </g>
            );
          })}

          {/* Track Direction Indicators */}
          {mapData.directionArrows.map((arr, idx) => (
            <g
              key={idx}
              transform={`translate(${arr.x}, ${arr.y}) rotate(${arr.angleDeg})`}
            >
              <polygon
                points="2.3,0 -1.3,-1.5 -0.6,0 -1.3,1.5"
                fill={isPlayable ? '#F4F6FA' : '#94A3B8'}
                fillOpacity="0.9"
              />
            </g>
          ))}

          {/* Corner Markers (T1..Tn from spline curvature) */}
          {mapData.corners.map((c) => (
            <g key={c.id} transform={`translate(${c.x}, ${c.y})`}>
              <circle
                r="1.45"
                fill="#080B10"
                stroke={c.severity === 'hairpin' ? '#FF6A2B' : '#F5B942'}
                strokeWidth="0.65"
              />
              <text
                x="2.3"
                y="-1.4"
                fill="#E2E8F0"
                fontSize="2.7"
                fontWeight="700"
                fontFamily="JetBrains Mono, monospace"
              >
                {c.label}
              </text>
            </g>
          ))}

          {/* Sector Anchor Labels (S1 / S2 / S3) */}
          {mapData.sectors.map((sec, idx) => (
            <g key={sec.sector} transform={`translate(${sec.x}, ${sec.y})`}>
              <text
                x="0"
                y="4.8"
                textAnchor="middle"
                fill={isPlayable ? sectorColors[idx] : '#94A3B8'}
                fontSize="2.7"
                fontWeight="700"
                fontFamily="JetBrains Mono, monospace"
              >
                {sec.label}
              </text>
            </g>
          ))}

          {/* Prominent Start / Finish Gantry Marker */}
          <g>
            <line
              x1={sf.x - sf.nx * sfBarLen}
              y1={sf.y - sf.ny * sfBarLen}
              x2={sf.x + sf.nx * sfBarLen}
              y2={sf.y + sf.ny * sfBarLen}
              stroke="#FFFFFF"
              strokeWidth="1.6"
            />
            <line
              x1={sf.x - sf.nx * sfBarLen}
              y1={sf.y - sf.ny * sfBarLen}
              x2={sf.x + sf.nx * sfBarLen}
              y2={sf.y + sf.ny * sfBarLen}
              stroke="#080B10"
              strokeWidth="1.6"
              strokeDasharray="1.1 1.1"
            />
            <circle cx={sf.x} cy={sf.y} r="2.1" fill="#00E5FF" stroke="#080B10" strokeWidth="0.7" />
            <text
              x={sf.x - sf.nx * 5.4}
              y={sf.y - sf.ny * 5.4 + 1}
              textAnchor="middle"
              fill="#00E5FF"
              fontSize="3.1"
              fontWeight="800"
              fontFamily="Oxanium, sans-serif"
            >
              START/FINISH
            </text>
          </g>
        </svg>

        {isPlayable && onLaunchTrack && (
          <div className="pointer-events-none absolute bottom-3 right-4 hidden sm:flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-[#00E5FF]/90 group-hover:text-[#F4F6FA] transition-colors">
            <Play className="w-3.5 h-3.5" />
            <span>Click route or track card to enter grid</span>
          </div>
        )}
      </div>

      {/* Bottom Circuit Telemetry Strip: Elevation Profile + Sectors + Best Lap */}
      <div className="relative z-10 grid grid-cols-1 sm:grid-cols-[1fr_auto] items-center gap-3 px-4 py-3 sm:px-6 sm:py-3.5 border-t border-white/10 bg-[#080B10]/85">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs">
          <div className="flex items-center gap-2 text-[#C8D1DE]">
            <Route className="w-3.5 h-3.5 text-[#00E5FF] shrink-0" />
            <span className="font-mono-nums">{mapData.turnsCount} Technical Turns · 3 Sectors</span>
          </div>
          <div className="flex items-center gap-2 text-[#C8D1DE]">
            <Mountain className="w-3.5 h-3.5 text-[#F5B942] shrink-0" />
            <span className="font-mono-nums">
              Elevation {mapData.minElevationM}m – {mapData.maxElevationM}m
            </span>
          </div>
          <div className="flex items-center gap-2 text-[#C8D1DE]">
            <Layers className="w-3.5 h-3.5 text-[#00E5FF] shrink-0" />
            <span>
              {surfaceMeta.label}
              {shoulderMeta.surface !== surfaceMeta.surface ? ` / ${shoulderMeta.label}` : ''}
            </span>
          </div>
          <div className="flex items-center gap-2 text-[#C8D1DE]">
            <Flag className="w-3.5 h-3.5 text-[#10B981] shrink-0" />
            <span className="font-mono-nums">Best Lap {formatBestTime(bestTimeMs)}</span>
          </div>
          {activePoi && (
            <div className="flex items-center gap-1.5 text-[#00E5FF]">
              <Navigation className="w-3.5 h-3.5 shrink-0" />
              <span className="font-mono-nums truncate max-w-[230px]">
                GPS: {activePoi.label} ({activePoi.distKm} km)
              </span>
            </div>
          )}
        </div>

        {/* Elevation Sparkline Strip */}
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5 text-[10px] font-mono-nums uppercase text-[#C8D1DE]/70 whitespace-nowrap">
            <Compass className="w-3 h-3 text-[#00E5FF]" />
            <span>Elevation</span>
          </div>
          <svg viewBox="0 0 100 30" className="w-28 h-6 overflow-visible" aria-label="Track elevation profile">
            <polyline
              points={elevationPoints}
              fill="none"
              stroke={isPlayable ? '#00E5FF' : '#64748B'}
              strokeWidth="1.6"
              strokeLinejoin="round"
            />
          </svg>
        </div>
      </div>
    </div>
  );
};
