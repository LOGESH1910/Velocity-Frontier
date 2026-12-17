import { GameModeId, TrackDefinition, WeatherPresetId, WorldDefinition, WorldId } from '../core/types';

export interface WorldPresentationMeta {
  categoryLabel: string;
  difficultyLabel: string;
  weatherSummary: string;
  availableWeather: WeatherPresetId[];
  unlockRequirement: string;
  imageUrl?: string;
  defaultLaps: number;
  surfaceSummary: string;
}

export const WORLD_PRESENTATION: Record<WorldId, WorldPresentationMeta> = {
  azure_coast: {
    categoryLabel: 'Coastal Highway',
    difficultyLabel: 'Beginner – Apex',
    weatherSummary: 'Golden Sunset · Tropical Squalls',
    availableWeather: ['clear_sunset', 'golden_hour', 'cloudy', 'light_rain', 'heavy_rain', 'night'],
    unlockRequirement: 'Open Access · World Tour Stage 01',
    imageUrl: '/src/assets/images/career_hero_championship_1796982017326.jpg',
    defaultLaps: 2,
    surfaceSummary: 'Coastal Tarmac & Gravel Shoulders',
  },
  dustline_desert: {
    categoryLabel: 'Desert & Canyons',
    difficultyLabel: 'Intermediate – Apex',
    weatherSummary: 'Amber Dusk · Sandstorm Winds',
    availableWeather: ['clear_sunset', 'golden_hour', 'cloudy', 'light_rain', 'heavy_rain', 'night'],
    unlockRequirement: 'World Tour Stage 02 · Red Rock & Dune Circuits',
    imageUrl: '/src/assets/images/world_dustline_desert_1796986220289.jpg',
    defaultLaps: 2,
    surfaceSummary: 'Highway Asphalt, Desert Sand & Canyon Gravel',
  },
  apex_alpine: {
    categoryLabel: 'Alpine Mountains',
    difficultyLabel: 'Pro – Apex',
    weatherSummary: 'Highland Overcast · Glacial Frost',
    availableWeather: ['clear_sunset', 'golden_hour', 'cloudy', 'light_rain', 'heavy_rain', 'night'],
    unlockRequirement: 'World Tour Stage 03 · High-Altitude Peaks',
    imageUrl: '/src/assets/images/world_apex_alpine_1796986220955.jpg',
    defaultLaps: 2,
    surfaceSummary: 'Alpine Tarmac, Packed Snow & Glacial Ice',
  },
  neon_metropolis: {
    categoryLabel: 'Neon Metropolis',
    difficultyLabel: 'Intermediate – Apex',
    weatherSummary: 'Midnight Neon · Mirror Rain',
    availableWeather: ['clear_sunset', 'golden_hour', 'cloudy', 'light_rain', 'heavy_rain', 'night'],
    unlockRequirement: 'World Tour Stage 04 · Cyber Skyline Express',
    imageUrl: '/src/assets/images/world_neon_metropolis_1796986220107.jpg',
    defaultLaps: 2,
    surfaceSummary: 'Mirror-Wet Urban Asphalt & Neon Tunnels',
  },
  wildshadow_forest: {
    categoryLabel: 'Forest & Streams',
    difficultyLabel: 'Pro – Apex',
    weatherSummary: 'Canopy Mist · Cascading Rain',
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
      {
        id: 'ocean_edge_sprint',
        name: 'Ocean Edge Sprint',
        lengthKm: 4.8,
        difficulty: 'Beginner',
        category: 'Coastal Highway',
        description: 'Fast sweeping shoreline curves along turquoise coves and palm-lined limestone bluffs.',
        imageUrl: '/src/assets/images/event_coastal_rookie_1796982016726.jpg',
        surfaceType: 'dry_asphalt',
        shoulderSurface: 'gravel',
        defaultLaps: 2,
        playable: true,
      },
      {
        id: 'coral_ridge_run',
        name: 'Coral Ridge Run',
        lengthKm: 5.4,
        difficulty: 'Intermediate',
        category: 'Cliffside Ridge',
        description: 'High-elevation coastal ridge linking sweeping sunset bridges with technical apexes.',
        imageUrl: '/src/assets/images/event_sunset_sprint_1796982018030.jpg',
        surfaceType: 'dry_asphalt',
        shoulderSurface: 'gravel',
        defaultLaps: 2,
        playable: true,
      },
      {
        id: 'palmstorm_circuit',
        name: 'Palmstorm Circuit',
        lengthKm: 6.1,
        difficulty: 'Pro',
        category: 'Tropical Circuit',
        description: 'Long high-speed palm boulevards and fast chicanes demanding confident late braking.',
        imageUrl: '/src/assets/images/event_palmstorm_championship_1796982017007.jpg',
        surfaceType: 'dry_asphalt',
        shoulderSurface: 'gravel',
        defaultLaps: 2,
        playable: true,
      },
      {
        id: 'sunset_cliff_challenge',
        name: 'Sunset Cliff Challenge',
        lengthKm: 7.2,
        difficulty: 'Apex',
        category: 'Endurance Switchbacks',
        description: 'Dramatic cliff-edge hairpins and elevation climbs overlooking the open ocean horizon.',
        imageUrl: '/src/assets/images/event_cliffside_challenge_1796982018205.jpg',
        surfaceType: 'dry_asphalt',
        shoulderSurface: 'gravel',
        defaultLaps: 2,
        playable: true,
      },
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
      {
        id: 'dune_velocity',
        name: 'Dune Velocity',
        lengthKm: 5.9,
        difficulty: 'Beginner',
        category: 'Desert Highway',
        description: 'Blistering desert highway straights cut by wind-swept sand and loose gravel sectors.',
        imageUrl: '/src/assets/images/world_dustline_desert_1796986220289.jpg',
        surfaceType: 'dry_asphalt',
        shoulderSurface: 'sand',
        defaultLaps: 2,
        playable: true,
      },
      {
        id: 'red_canyon_run',
        name: 'Red Canyon Run',
        lengthKm: 6.4,
        difficulty: 'Intermediate',
        category: 'Canyon Raid',
        description: 'Carved rock tunnel passages, towering sandstone mesas, and mixed canyon gravel.',
        imageUrl: '/src/assets/images/track_red_canyon_run.jpg',
        surfaceType: 'gravel',
        shoulderSurface: 'sand',
        defaultLaps: 2,
        playable: true,
      },
      {
        id: 'desert_storm_gp',
        name: 'Desert Storm GP',
        lengthKm: 7.6,
        difficulty: 'Apex',
        category: 'Sandstorm Grand Prix',
        description: 'Steel canyon bridges and shifting dune drifts across the ultimate desert endurance loop.',
        imageUrl: '/src/assets/images/track_desert_storm_gp.jpg',
        surfaceType: 'sand',
        shoulderSurface: 'sand',
        defaultLaps: 2,
        playable: true,
      },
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
      {
        id: 'summit_pass',
        name: 'Summit Pass',
        lengthKm: 5.7,
        difficulty: 'Intermediate',
        category: 'Alpine Pass',
        description: 'Stone arch viaducts, mountain rock tunnels, and high-altitude snow-lined switchbacks.',
        imageUrl: '/src/assets/images/world_apex_alpine_1796986220955.jpg',
        surfaceType: 'wet_asphalt',
        shoulderSurface: 'snow',
        defaultLaps: 2,
        playable: true,
      },
      {
        id: 'eagle_ridge',
        name: 'Eagle Ridge',
        lengthKm: 6.8,
        difficulty: 'Pro',
        category: 'Mountain Ridge',
        description: 'Cliff-hugging alpine tarmac transitioning into packed snow and icy mountain tunnels.',
        imageUrl: '/src/assets/images/track_eagle_ridge.jpg',
        surfaceType: 'snow',
        shoulderSurface: 'ice',
        defaultLaps: 2,
        playable: true,
      },
      {
        id: 'glacier_run',
        name: 'Glacier Run',
        lengthKm: 7.9,
        difficulty: 'Apex',
        category: 'Glacial Circuit',
        description: 'Frozen lake valley hairpins and treacherous glacial ice testing throttle and ABS control.',
        imageUrl: '/src/assets/images/track_glacier_run.jpg',
        surfaceType: 'ice',
        shoulderSurface: 'ice',
        defaultLaps: 2,
        playable: true,
      },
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
      {
        id: 'skyline_rush',
        name: 'Skyline Rush',
        lengthKm: 5.5,
        difficulty: 'Intermediate',
        category: 'Elevated Express',
        description: 'High-speed elevated steel skyways plunging into neon-lit downtown underground tunnels.',
        imageUrl: '/src/assets/images/world_neon_metropolis_1796986220107.jpg',
        surfaceType: 'wet_asphalt',
        shoulderSurface: 'dry_asphalt',
        defaultLaps: 2,
        playable: true,
      },
      {
        id: 'midnight_express',
        name: 'Midnight Express',
        lengthKm: 6.9,
        difficulty: 'Pro',
        category: 'Night Highway',
        description: 'Long sweeping metropolitan expressways and rain-mirror urban intersections.',
        imageUrl: '/src/assets/images/world_neon_kirisame_1796982017881.jpg',
        surfaceType: 'wet_asphalt',
        shoulderSurface: 'dry_asphalt',
        defaultLaps: 2,
        playable: true,
      },
      {
        id: 'cyber_district_gp',
        name: 'Cyber District GP',
        lengthKm: 7.5,
        difficulty: 'Apex',
        category: 'Downtown Grand Prix',
        description: 'Technical neon canyon chicanes, dual steel bridges, and high-grip tunnel sprints.',
        imageUrl: '/src/assets/images/track_cyber_district_gp.jpg',
        surfaceType: 'wet_asphalt',
        shoulderSurface: 'dry_asphalt',
        defaultLaps: 2,
        playable: true,
      },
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
      {
        id: 'forest_run',
        name: 'Forest Run',
        lengthKm: 5.4,
        difficulty: 'Intermediate',
        category: 'Woodland Trail',
        description: 'Sunlit redwood canopy roads crossing rustic timber bridges and packed gravel bends.',
        imageUrl: '/src/assets/images/world_wildshadow_forest_1796986221963.jpg',
        surfaceType: 'dry_asphalt',
        shoulderSurface: 'gravel',
        defaultLaps: 2,
        playable: true,
      },
      {
        id: 'emerald_valley',
        name: 'Emerald Valley',
        lengthKm: 6.3,
        difficulty: 'Pro',
        category: 'River & Timber',
        description: 'Mixed-surface valley trails linking rushing stream bridges with muddy rally hairpins.',
        imageUrl: '/src/assets/images/track_emerald_valley.jpg',
        surfaceType: 'gravel',
        shoulderSurface: 'mud',
        defaultLaps: 2,
        playable: true,
      },
      {
        id: 'waterfall_circuit',
        name: 'Waterfall Circuit',
        lengthKm: 7.1,
        difficulty: 'Apex',
        category: 'Waterfall Raid',
        description: 'Treacherous mist-soaked mud trails and dual timber bridges beneath towering waterfalls.',
        imageUrl: '/src/assets/images/track_waterfall_circuit.jpg',
        surfaceType: 'mud',
        shoulderSurface: 'mud',
        defaultLaps: 2,
        playable: true,
      },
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
  { id: 'arcade_powerup', name: 'Arcade Power-Up', description: 'High-energy race with Turbo Burst, Grip Pulse, Draft Charge & Shield orbs.' },
  { id: 'street_race', name: 'Street Race', description: 'High-stakes underground racing for Reputation & Credits.' },
  { id: 'pursuit', name: 'Pursuit Escape', description: 'Outrun interceptor units across the circuit and escape the pursuit zone.' },
  { id: 'time_trial', name: 'Time Trial', description: 'Pure solo hot-lapping against sector splits and best times.' },
  { id: 'championship', name: 'Championship', description: 'Multi-race points tournament across destination circuits.' },
  { id: 'elimination', name: 'Elimination', description: 'Last car in each countdown interval drops out until one remains.' },
  { id: 'free_drive', name: 'Free Roam', description: 'Explore worlds with live traffic, speed traps, viewpoints & collectibles.' },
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
