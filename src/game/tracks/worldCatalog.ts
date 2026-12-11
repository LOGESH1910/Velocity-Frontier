import { GameModeId, WorldDefinition, WorldId } from '../core/types';

export const WORLD_CATALOG: WorldDefinition[] = [
  {
    id: 'azure_coast',
    index: '01',
    name: 'Azure Coast',
    subtitle: 'Tropical Island Paradise',
    atmosphere: 'Turquoise ocean swells, limestone cliffs, palm canopy & golden sunset horizons',
    palette: ['#0FB8B3', '#F5B942', '#082032'],
    unlockedInPhase: 3,
    tracks: [
      { id: 'ocean_edge_sprint', name: 'Ocean Edge Sprint', lengthKm: 4.8, difficulty: 'Beginner' },
      { id: 'coral_ridge_run', name: 'Coral Ridge Run', lengthKm: 5.4, difficulty: 'Intermediate' },
      { id: 'palmstorm_circuit', name: 'Palmstorm Circuit', lengthKm: 6.1, difficulty: 'Pro' },
      { id: 'sunset_cliff_challenge', name: 'Sunset Cliff Challenge', lengthKm: 7.2, difficulty: 'Apex' },
    ],
  },
  {
    id: 'neon_kirisame',
    index: '02',
    name: 'Neon Kirisame',
    subtitle: 'Mountain Pass & Rainy Metropolis',
    atmosphere: 'Reflective rainy asphalt, cherry blossoms, mountain tunnels & neon skyline',
    palette: ['#9D4EDD', '#00E5FF', '#121721'],
    unlockedInPhase: 7,
    tracks: [
      { id: 'sakura_driftway', name: 'Sakura Driftway', lengthKm: 5.1, difficulty: 'Beginner' },
      { id: 'neon_skyline_run', name: 'Neon Skyline Run', lengthKm: 6.4, difficulty: 'Intermediate' },
      { id: 'misty_mountain_pass', name: 'Misty Mountain Pass', lengthKm: 7.0, difficulty: 'Pro' },
      { id: 'midnight_tunnel_circuit', name: 'Midnight Tunnel Circuit', lengthKm: 6.8, difficulty: 'Apex' },
    ],
  },
  {
    id: 'solar_dunes',
    index: '03',
    name: 'Solar Dunes',
    subtitle: 'Futuristic Desert Frontier',
    atmosphere: 'Towering golden dunes, elevated solar highways, canyon jumps & heat shimmer',
    palette: ['#F5B942', '#FF6A2B', '#23160E'],
    unlockedInPhase: 7,
    tracks: [
      { id: 'sunfire_rally', name: 'Sunfire Rally', lengthKm: 5.8, difficulty: 'Beginner' },
      { id: 'dune_breaker', name: 'Dune Breaker', lengthKm: 6.2, difficulty: 'Intermediate' },
      { id: 'mirage_highway', name: 'Mirage Highway', lengthKm: 7.5, difficulty: 'Pro' },
      { id: 'solar_canyon_sprint', name: 'Solar Canyon Sprint', lengthKm: 6.9, difficulty: 'Apex' },
    ],
  },
  {
    id: 'aurora_peak',
    index: '04',
    name: 'Aurora Peak',
    subtitle: 'Alpine Glacier & Ice Tunnels',
    atmosphere: 'Frozen lakes, snow bridges, alpine pine ridges & emerald-violet aurora skies',
    palette: ['#00E5FF', '#10B981', '#0B1626'],
    unlockedInPhase: 7,
    tracks: [
      { id: 'frostline_rush', name: 'Frostline Rush', lengthKm: 5.5, difficulty: 'Beginner' },
      { id: 'glacier_loop', name: 'Glacier Loop', lengthKm: 6.3, difficulty: 'Intermediate' },
      { id: 'alpine_thunder', name: 'Alpine Thunder', lengthKm: 7.1, difficulty: 'Pro' },
      { id: 'aurora_ridge', name: 'Aurora Ridge', lengthKm: 7.8, difficulty: 'Apex' },
    ],
  },
  {
    id: 'verde_wild',
    index: '05',
    name: 'Verde Wild',
    subtitle: 'Tropical Rainforest & Ancient Ruins',
    atmosphere: 'Emerald canopy, cascading waterfalls, timber bridges & tropical storm trails',
    palette: ['#10B981', '#0FB8B3', '#0D1F17'],
    unlockedInPhase: 7,
    tracks: [
      { id: 'wildriver_rally', name: 'Wildriver Rally', lengthKm: 5.3, difficulty: 'Beginner' },
      { id: 'emerald_trail', name: 'Emerald Trail', lengthKm: 6.0, difficulty: 'Intermediate' },
      { id: 'thunder_jungle', name: 'Thunder Jungle', lengthKm: 6.7, difficulty: 'Pro' },
      { id: 'waterfall_run', name: 'Waterfall Run', lengthKm: 7.3, difficulty: 'Apex' },
    ],
  },
  {
    id: 'obsidian_rift',
    index: '06',
    name: 'Obsidian Rift',
    subtitle: 'Volcanic Caldrons & Magma Ridges',
    atmosphere: 'Black basalt arches, geothermal vents, rising embers & crimson horizon glow',
    palette: ['#FF6A2B', '#F5B942', '#140B0B'],
    unlockedInPhase: 7,
    tracks: [
      { id: 'ashen_velocity', name: 'Ashen Velocity', lengthKm: 5.9, difficulty: 'Intermediate' },
      { id: 'rift_runner', name: 'Rift Runner', lengthKm: 6.5, difficulty: 'Pro' },
      { id: 'magma_ridge', name: 'Magma Ridge', lengthKm: 7.4, difficulty: 'Pro' },
      { id: 'obsidian_circuit', name: 'Obsidian Circuit', lengthKm: 8.2, difficulty: 'Apex' },
    ],
  },
];

export interface GameModeInfo {
  id: GameModeId;
  name: string;
  description: string;
}

export const GAME_MODES: GameModeInfo[] = [
  { id: 'career', name: 'Career Tour', description: 'Progress through regional series, unlock cars, and master events.' },
  { id: 'quick_race', name: 'Quick Race', description: 'Single-event grid battle with customizable weather and rivals.' },
  { id: 'time_trial', name: 'Time Trial', description: 'Pure solo hot-lapping against sector splits and best times.' },
  { id: 'championship', name: 'Championship', description: 'Multi-race points tournament across destination circuits.' },
  { id: 'elimination', name: 'Elimination', description: 'Last car in each countdown interval drops out until one remains.' },
  { id: 'free_drive', name: 'Free Drive', description: 'Explore the coastal roads and open vistas at your own pace.' },
];

export function getWorldById(id: WorldId): WorldDefinition {
  return WORLD_CATALOG.find((w) => w.id === id) ?? WORLD_CATALOG[0];
}
