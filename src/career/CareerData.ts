import { AIDifficulty, VehicleId, WeatherPresetId, WorldId } from '../game/core/types';

export interface CareerChapter {
  id: string;
  chapterNumber: string;
  title: string;
  worldId: WorldId;
  rewardCredits: number;
  unlockedByDefault: boolean;
  summary: string;
}

export interface CareerEventDefinition {
  id: string;
  order: number;
  title: string;
  subtitle: string;
  worldId: WorldId;
  trackId: string;
  weatherPreset: WeatherPresetId;
  recommendedDifficulty: AIDifficulty;
  laps: number;
  targetPosition: number; // Finish P<=targetPosition to clear event
  rewardCredits: number;
  rewardXp: number;
  unlocksEventId?: string;
  unlocksVehicleId?: VehicleId;
  prerequisiteEventId?: string;
}

export const CAREER_EVENTS: CareerEventDefinition[] = [
  {
    id: 'evt_azure_1_opener',
    order: 1,
    title: 'Coastal Qualifier',
    subtitle: 'Finish P3 or better on Ocean Edge Sprint',
    worldId: 'azure_coast',
    trackId: 'ocean_edge_sprint',
    weatherPreset: 'clear_sunset',
    recommendedDifficulty: 'easy',
    laps: 2,
    targetPosition: 3,
    rewardCredits: 4000,
    rewardXp: 350,
    unlocksEventId: 'evt_azure_2_bridge',
  },
  {
    id: 'evt_azure_2_bridge',
    order: 2,
    title: 'Golden Hour Clash',
    subtitle: 'Finish P2 or better across Skybridge Loop',
    worldId: 'azure_coast',
    trackId: 'skybridge_loop',
    weatherPreset: 'golden_hour',
    recommendedDifficulty: 'medium',
    laps: 2,
    targetPosition: 2,
    rewardCredits: 6500,
    rewardXp: 520,
    prerequisiteEventId: 'evt_azure_1_opener',
    unlocksEventId: 'evt_azure_3_storm',
    unlocksVehicleId: 'dune_hawk',
  },
  {
    id: 'evt_azure_3_storm',
    order: 3,
    title: 'Palmstorm Showdown',
    subtitle: 'Finish P2 or better on wet tarmac',
    worldId: 'azure_coast',
    trackId: 'palmstorm_circuit',
    weatherPreset: 'light_rain',
    recommendedDifficulty: 'medium',
    laps: 2,
    targetPosition: 2,
    rewardCredits: 9000,
    rewardXp: 700,
    prerequisiteEventId: 'evt_azure_2_bridge',
    unlocksEventId: 'evt_azure_4_apex',
  },
  {
    id: 'evt_azure_4_apex',
    order: 4,
    title: 'Azure Coast Finale',
    subtitle: 'Claim P1 victory on Sunset Cliff Challenge',
    worldId: 'azure_coast',
    trackId: 'sunset_cliff_challenge',
    weatherPreset: 'night',
    recommendedDifficulty: 'hard',
    laps: 2,
    targetPosition: 1,
    rewardCredits: 15000,
    rewardXp: 1100,
    prerequisiteEventId: 'evt_azure_3_storm',
    unlocksVehicleId: 'tempest_r',
  },
];

export const CAREER_CHAPTERS: CareerChapter[] = [
  {
    id: 'ch_azure_opener',
    chapterNumber: '01',
    title: 'Coastal Dawn Series',
    worldId: 'azure_coast',
    rewardCredits: 15000,
    unlockedByDefault: true,
    summary: 'Master limestone sweepers and coastal bridges along Ocean Edge Sprint.',
  },
  {
    id: 'ch_kirisame_rain',
    chapterNumber: '02',
    title: 'Midnight Kirisame Cup',
    worldId: 'neon_kirisame',
    rewardCredits: 24000,
    unlockedByDefault: false,
    summary: 'Conquer rain-slick mountain passes and neon-lit urban tunnels.',
  },
  {
    id: 'ch_solar_raid',
    chapterNumber: '03',
    title: 'Sunfire Canyon Tour',
    worldId: 'solar_dunes',
    rewardCredits: 32000,
    unlockedByDefault: false,
    summary: 'Tackle high-altitude dune jumps and elevated mirage highways.',
  },
  {
    id: 'ch_aurora_apex',
    chapterNumber: '04',
    title: 'Aurora Apex Invitational',
    worldId: 'aurora_peak',
    rewardCredits: 45000,
    unlockedByDefault: false,
    summary: 'High-speed glacier runs beneath emerald and violet northern skies.',
  },
];

