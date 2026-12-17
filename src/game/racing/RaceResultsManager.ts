import { AIDifficulty, DrivingSkillTelemetry, RaceResultSummary, RacerStanding } from '../core/types';
import { CareerEventOutcome } from './CareerEventManager';

const POSITION_PAYOUTS = [6500, 4600, 3400, 2500, 1850, 1400, 1050, 800];
const POSITION_XP = [620, 480, 380, 290, 230, 180, 140, 110];

const DIFFICULTY_MULTIPLIER: Record<AIDifficulty, number> = {
  easy: 1.0,
  easy_medium: 1.12,
  medium: 1.25,
  medium_hard: 1.4,
  hard: 1.55,
};

export interface BuildResultsParams {
  trackId: string;
  trackName: string;
  vehicleName: string;
  totalLaps: number;
  totalLengthM: number;
  raceTimeMs: number;
  bestLapTimeMs: number | null;
  topSpeedKmh: number;
  difficulty: AIDifficulty;
  standings: RacerStanding[];
  careerOutcome?: CareerEventOutcome | null;
  skillBreakdown?: DrivingSkillTelemetry;
}

export class RaceResultsManager {
  buildSummary(params: BuildResultsParams): RaceResultSummary {
    const {
      trackId,
      trackName,
      vehicleName,
      totalLaps,
      totalLengthM,
      raceTimeMs,
      bestLapTimeMs,
      topSpeedKmh,
      difficulty,
      standings,
      careerOutcome,
    } = params;

    // Resolve authoritative finishing times for every racer (unfinished AI receive pace-projected finish time)
    const completedStandings: RacerStanding[] = standings.map((s) => {
      if (s.finished && s.finishTimeMs !== null) {
        return { ...s };
      }
      if (s.isPlayer) {
        return {
          ...s,
          finished: true,
          finishTimeMs: Math.round(raceTimeMs),
        };
      }
      const remainingProgress = Math.max(0.01, totalLaps - s.totalProgress);
      const remainingM = remainingProgress * totalLengthM;
      const paceMps = Math.max(36, Math.min(78, (s.speedKmh || 195) / 3.6));
      const estRemainingMs = (remainingM / paceMps) * 1000;
      return {
        ...s,
        finished: true,
        finishTimeMs: Math.round(raceTimeMs + estRemainingMs),
      };
    });

    // Ensure order matches finishTimeMs cleanly for post-race classification table
    completedStandings.sort((a, b) => (a.finishTimeMs ?? 0) - (b.finishTimeMs ?? 0));
    const leaderTime = completedStandings[0]?.finishTimeMs ?? Math.round(raceTimeMs);
    for (let i = 0; i < completedStandings.length; i++) {
      completedStandings[i].position = i + 1;
      completedStandings[i].gapMs = Math.max(0, (completedStandings[i].finishTimeMs ?? leaderTime) - leaderTime);
    }

    const playerRow = completedStandings.find((s) => s.isPlayer);
    const finalPosition = playerRow?.position ?? 1;
    const totalRacers = completedStandings.length || 8;

    const basePosCredits = POSITION_PAYOUTS[Math.min(POSITION_PAYOUTS.length - 1, finalPosition - 1)];
    const basePosXp = POSITION_XP[Math.min(POSITION_XP.length - 1, finalPosition - 1)];
    const diffMult = DIFFICULTY_MULTIPLIER[difficulty];
    const positionCredits = Math.round(basePosCredits * diffMult);
    const speedBonus = Math.round(topSpeedKmh * 5);
    const lapBonus = totalLaps * 650;
    const careerBonusCredits = careerOutcome?.bonusCredits ?? 0;
    const careerBonusXp = careerOutcome?.bonusXp ?? 0;
    const skillBonusCredits = params.skillBreakdown
      ? Math.min(4000, Math.round(params.skillBreakdown.totalScore * 0.25))
      : 0;
    const skillBonusXp = params.skillBreakdown
      ? Math.min(450, Math.round(params.skillBreakdown.totalScore * 0.04))
      : 0;

    const creditsEarned = positionCredits + speedBonus + lapBonus + careerBonusCredits + skillBonusCredits;
    const xpEarned = Math.round(basePosXp * diffMult) + totalLaps * 90 + careerBonusXp + skillBonusXp;

    return {
      trackId,
      trackName,
      vehicleName,
      totalTimeMs: Math.round(raceTimeMs),
      bestLapTimeMs: bestLapTimeMs ? Math.round(bestLapTimeMs) : null,
      topSpeedKmh: Math.round(topSpeedKmh),
      creditsEarned,
      xpEarned,
      totalLaps,
      finalPosition,
      totalRacers,
      difficulty,
      positionCredits,
      speedBonus,
      skillBonusCredits,
      skillBreakdown: params.skillBreakdown,
      difficultyMultiplier: diffMult,
      standings: completedStandings,
      careerEventId: careerOutcome?.event.id ?? null,
      careerEventTitle: careerOutcome?.event.title ?? null,
      careerGoalMet: careerOutcome?.goalMet,
      careerRewardCredits: careerBonusCredits,
      careerUnlockedLabel: careerOutcome?.unlockedLabel ?? null,
    };
  }
}
