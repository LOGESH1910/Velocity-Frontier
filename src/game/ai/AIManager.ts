import { OpponentRosterEntry } from '../core/types';

export interface AiRivalArchetype {
  id: string;
  name: string;
  aggression: number; // 0..1
  linePrecision: number; // 0..1
  nitroUsageRate: number; // 0..1
}

export const COMPETITIVE_OPPONENT_ROSTER: OpponentRosterEntry[] = [
  {
    id: 'ai_kaelen',
    name: 'Kaelen Vance',
    number: '07',
    vehicleId: 'aero_nova',
    paintColor: '#F5B942',
    finish: 'metallic',
    wheelColor: '#1E2532',
    caliperColor: '#00E5FF',
    accentColor: '#F5B942',
    baseSkill: 1.02,
    aggression: 0.82,
    consistency: 0.91,
  },
  {
    id: 'ai_sora',
    name: 'Sora Takahashi',
    number: '14',
    vehicleId: 'pulse_9',
    paintColor: '#00E5FF',
    finish: 'pearl',
    wheelColor: '#E5EBF5',
    caliperColor: '#00E5FF',
    accentColor: '#00E5FF',
    baseSkill: 1.00,
    aggression: 0.68,
    consistency: 0.95,
  },
  {
    id: 'ai_dante',
    name: 'Dante Reyes',
    number: '23',
    vehicleId: 'ironclaw',
    paintColor: '#FF4B2B',
    finish: 'metallic',
    wheelColor: '#181E28',
    caliperColor: '#F5B942',
    accentColor: '#FF6A2B',
    baseSkill: 0.97,
    aggression: 0.90,
    consistency: 0.80,
  },
  {
    id: 'ai_mira',
    name: 'Mira Lindqvist',
    number: '31',
    vehicleId: 'vortex_x',
    paintColor: '#F4F6FA',
    finish: 'pearl',
    wheelColor: '#252E3D',
    caliperColor: '#FF4B2B',
    accentColor: '#00E5FF',
    baseSkill: 0.99,
    aggression: 0.74,
    consistency: 0.93,
  },
  {
    id: 'ai_liam',
    name: 'Liam Mercer',
    number: '44',
    vehicleId: 'tempest_r',
    paintColor: '#10B981',
    finish: 'satin',
    wheelColor: '#C8D1DE',
    caliperColor: '#FF6A2B',
    accentColor: '#10B981',
    baseSkill: 0.94,
    aggression: 0.76,
    consistency: 0.86,
  },
  {
    id: 'ai_aria',
    name: 'Aria Chen',
    number: '58',
    vehicleId: 'raven_gt',
    paintColor: '#9D4EDD',
    finish: 'metallic',
    wheelColor: '#DDE5F0',
    caliperColor: '#00E5FF',
    accentColor: '#C084FC',
    baseSkill: 0.92,
    aggression: 0.64,
    consistency: 0.88,
  },
  {
    id: 'ai_viktor',
    name: 'Viktor Novak',
    number: '77',
    vehicleId: 'titan_trail',
    paintColor: '#FF6A2B',
    finish: 'satin',
    wheelColor: '#141923',
    caliperColor: '#F5B942',
    accentColor: '#F5B942',
    baseSkill: 0.89,
    aggression: 0.86,
    consistency: 0.78,
  },
];

export class AIManager {
  private readonly rivals: AiRivalArchetype[] = COMPETITIVE_OPPONENT_ROSTER.map((o) => ({
    id: o.id,
    name: o.name,
    aggression: o.aggression,
    linePrecision: o.consistency,
    nitroUsageRate: 0.8,
  }));

  getDefaultRivals(): AiRivalArchetype[] {
    return [...this.rivals];
  }

  getCompetitiveRoster(): OpponentRosterEntry[] {
    return COMPETITIVE_OPPONENT_ROSTER.map((entry) => ({ ...entry }));
  }
}

