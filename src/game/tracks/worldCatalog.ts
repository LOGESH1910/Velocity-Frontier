import { GameModeId, TrackDefinition, WeatherPresetId, WorldDefinition, WorldId } from '../core/types';

export interface WorldPresentationMeta {
  difficultyLabel: string;
  availableWeather: WeatherPresetId[];
  unlockRequirement: string;
  imageUrl?: string;
  defaultLaps: number;
  surfaceSummary: string;
}

export const WORLD_PRESENTATION: Record<WorldId, WorldPresentationMeta> = {
  azure_coast: {
    difficultyLabel: 'Beginner – Apex',
    availableWeather: ['clear_sunset', 'golden_hour', 'cloudy', 'light_rain', 'heavy_rain', 'night'],
    unlockRequirement: 'Open Access · World Tour Stage 01',
    imageUrl: '/src/assets/images/event_coastal_rookie_1796982016726.jpg',
    defaultLaps: 2,
    surfaceSummary: 'Coastal Tarmac & Gravel Shoulders',
  },
  dustline_desert: {
    difficultyLabel: 'Intermediate – Apex',
    availableWeather: ['clear_sunset', 'golden_hour', 'cloudy', 'light_rain', 'heavy_rain', 'night'],
    unlockRequirement: 'World Tour Stage 02 · Red Rock & Dune Circuits',
    imageUrl: '/src/assets/images/world_dustline_desert_1796986220289.jpg',
    defaultLaps: 2,
    surfaceSummary: 'Highway Asphalt, Desert Sand & Canyon Gravel',
  },
  apex_alpine: {
    difficultyLabel: 'Pro – Apex',
    availableWeather: ['clear_sunset', 'golden_hour', 'cloudy', 'light_rain', 'heavy_rain', 'night'],
    unlockRequirement: 'World Tour Stage 03 · High-Altitude Peaks',
    imageUrl: '/src/assets/images/world_apex_alpine_1796986220955.jpg',
    defaultLaps: 2,
    surfaceSummary: 'Alpine Tarmac, Packed Snow & Glacial Ice',
  },
  neon_metropolis: {
    difficultyLabel: 'Intermediate – Apex',
    availableWeather: ['clear_sunset', 'golden_hour', 'cloudy', 'light_rain', 'heavy_rain', 'night'],
    unlockRequirement: 'World Tour Stage 04 · Cyber Skyline Express',
    imageUrl: '/src/assets/images/world_neon_metropolis_1796986220107.jpg',
    defaultLaps: 2,
    surfaceSummary: 'Mirror-Wet Urban Asphalt & Neon Tunnels',
  },
  wildshadow_forest: {
    difficultyLabel: 'Pro – Apex',
    availableWeather: ['clear_sunset', 'golden_hour', 'cloudy', 'light_rain', 'heavy_rain', 'night'],
    unlockRequirement: 'World Tour Finale · Waterfall & Timber Trails',
    imageUrl: '/src/assets/images/world_wildshadow_forest_1796986221963.jpg',
    defaultLaps: 2,
    surfaceSummary: 'Forest Asphalt, Loose Gravel & Mud Crossings',
  },
};

export const WORLD_CATALOG: WorldDefinition[] = [
  {
    id: 'azure_coast',
    index: '01',
    name: 'Azure Coast',
    subtitle: 'Tropical Island Paradise',
    atmosphere: 'Turquoise ocean swells, limestone cliffs, palm canopy & golden sunset horizons',
    palette: ['#0FB8B3', '#F5B942', '#082032'],
    unlockedInPhase: 3,
    playable: true,
    tracks: [
      { id: 'ocean_edge_sprint', name: 'Ocean Edge Sprint', lengthKm: 4.8, difficulty: 'Beginner', surfaceType: 'dry_asphalt', shoulderSurface: 'gravel', defaultLaps: 2, playable: true },
      { id: 'coral_ridge_run', name: 'Coral Ridge Run', lengthKm: 5.4, difficulty: 'Intermediate', surfaceType: 'dry_asphalt', shoulderSurface: 'gravel', defaultLaps: 2, playable: true },
      { id: 'palmstorm_circuit', name: 'Palmstorm Circuit', lengthKm: 6.1, difficulty: 'Pro', surfaceType: 'dry_asphalt', shoulderSurface: 'gravel', defaultLaps: 2, playable: true },
      { id: 'sunset_cliff_challenge', name: 'Sunset Cliff Challenge', lengthKm: 7.2, difficulty: 'Apex', surfaceType: 'dry_asphalt', shoulderSurface: 'gravel', defaultLaps: 2, playable: true },
    ],
  },
  {
    id: 'dustline_desert',
    index: '02',
    name: 'Dustline Desert',
    subtitle: 'Sandstone Canyons & Solar Dunes',
    atmosphere: 'Towering red sandstone buttes, rolling ochre dunes, wind-blown silt & sunset highway straights',
    palette: ['#FF6A2B', '#F5B942', '#26140D'],
    unlockedInPhase: 4,
    playable: true,
    tracks: [
      { id: 'dune_velocity', name: 'Dune Velocity', lengthKm: 5.9, difficulty: 'Beginner', surfaceType: 'dry_asphalt', shoulderSurface: 'sand', defaultLaps: 2, playable: true },
      { id: 'red_canyon_run', name: 'Red Canyon Run', lengthKm: 6.4, difficulty: 'Intermediate', surfaceType: 'gravel', shoulderSurface: 'sand', defaultLaps: 2, playable: true },
      { id: 'desert_storm_gp', name: 'Desert Storm GP', lengthKm: 7.6, difficulty: 'Apex', surfaceType: 'sand', shoulderSurface: 'sand', defaultLaps: 2, playable: true },
    ],
  },
  {
    id: 'apex_alpine',
    index: '03',
    name: 'Apex Alpine',
    subtitle: 'Glacial Peaks & Stone Viaducts',
    atmosphere: 'Jagged snow-capped peaks, dense alpine pine ridges, frozen lakes & high-altitude stone tunnels',
    palette: ['#00E5FF', '#DCEEFF', '#0A1929'],
    unlockedInPhase: 4,
    playable: true,
    tracks: [
      { id: 'summit_pass', name: 'Summit Pass', lengthKm: 5.7, difficulty: 'Intermediate', surfaceType: 'wet_asphalt', shoulderSurface: 'snow', defaultLaps: 2, playable: true },
      { id: 'eagle_ridge', name: 'Eagle Ridge', lengthKm: 6.8, difficulty: 'Pro', surfaceType: 'snow', shoulderSurface: 'ice', defaultLaps: 2, playable: true },
      { id: 'glacier_run', name: 'Glacier Run', lengthKm: 7.9, difficulty: 'Apex', surfaceType: 'ice', shoulderSurface: 'ice', defaultLaps: 2, playable: true },
    ],
  },
  {
    id: 'neon_metropolis',
    index: '04',
    name: 'Neon Velocity Metropolis',
    subtitle: 'Futuristic Skyline & Elevated Highways',
    atmosphere: 'Towering glass skyscrapers, glowing holographic arches, multi-tier bridges & rain-slick streets',
    palette: ['#00E5FF', '#A855F7', '#090D18'],
    unlockedInPhase: 4,
    playable: true,
    tracks: [
      { id: 'skyline_rush', name: 'Skyline Rush', lengthKm: 5.5, difficulty: 'Intermediate', surfaceType: 'wet_asphalt', shoulderSurface: 'dry_asphalt', defaultLaps: 2, playable: true },
      { id: 'midnight_express', name: 'Midnight Express', lengthKm: 6.9, difficulty: 'Pro', surfaceType: 'wet_asphalt', shoulderSurface: 'dry_asphalt', defaultLaps: 2, playable: true },
      { id: 'cyber_district_gp', name: 'Cyber District GP', lengthKm: 7.5, difficulty: 'Apex', surfaceType: 'wet_asphalt', shoulderSurface: 'dry_asphalt', defaultLaps: 2, playable: true },
    ],
  },
  {
    id: 'wildshadow_forest',
    index: '05',
    name: 'Wildshadow Forest',
    subtitle: 'Old-Growth Canopy & Waterfall Trails',
    atmosphere: 'Towering evergreen timber, mossy granite canyons, timber bridges & cascading waterfall mist',
    palette: ['#10B981', '#0FB8B3', '#091A13'],
    unlockedInPhase: 4,
    playable: true,
    tracks: [
      { id: 'forest_run', name: 'Forest Run', lengthKm: 5.4, difficulty: 'Intermediate', surfaceType: 'dry_asphalt', shoulderSurface: 'gravel', defaultLaps: 2, playable: true },
      { id: 'emerald_valley', name: 'Emerald Valley', lengthKm: 6.3, difficulty: 'Pro', surfaceType: 'gravel', shoulderSurface: 'mud', defaultLaps: 2, playable: true },
      { id: 'waterfall_circuit', name: 'Waterfall Circuit', lengthKm: 7.1, difficulty: 'Apex', surfaceType: 'mud', shoulderSurface: 'mud', defaultLaps: 2, playable: true },
    ],
  },
];

export interface GameModeInfo {
  id: GameModeId;
  name: string;
  description: string;
}

export const GAME_MODES: GameModeInfo[] = [
  { id: 'career', name: 'Career Tour', description: 'Progress through regional championships, unlock cars, and master events.' },
  { id: 'quick_race', name: 'Quick Race', description: 'Single-event grid battle with customizable weather and rivals.' },
  { id: 'time_trial', name: 'Time Trial', description: 'Pure solo hot-lapping against sector splits and best times.' },
  { id: 'championship', name: 'Championship', description: 'Multi-race points tournament across destination circuits.' },
  { id: 'elimination', name: 'Elimination', description: 'Last car in each countdown interval drops out until one remains.' },
  { id: 'free_drive', name: 'Free Drive', description: 'Explore open highways, canyons, passes, and forest valleys at your own pace.' },
];

export function getWorldById(id: WorldId): WorldDefinition {
  return WORLD_CATALOG.find((w) => w.id === id) ?? WORLD_CATALOG[0];
}

export function getWorldForTrackId(trackId: string): WorldDefinition {
  return (
    WORLD_CATALOG.find((w) => w.tracks.some((t) => t.id === trackId)) ?? WORLD_CATALOG[0]
  );
}

export function getTrackById(trackId: string): TrackDefinition {
  for (const w of WORLD_CATALOG) {
    const found = w.tracks.find((t) => t.id === trackId);
    if (found) return found;
  }
  return WORLD_CATALOG[0].tracks[0];
}
