import { CAREER_EVENTS, CareerEventDefinition } from '../../career/CareerData';
import { PlayerProfile } from '../core/types';
import { getVehicleById } from '../vehicles/vehicleCatalog';

export interface CareerEventOutcome {
  event: CareerEventDefinition;
  goalMet: boolean;
  firstTimeClear: boolean;
  bonusCredits: number;
  bonusXp: number;
  unlockedLabel: string | null;
  updatedProfile: PlayerProfile;
}

export class CareerEventManager {
  isEventUnlocked(eventId: string, profile: PlayerProfile): boolean {
    const evt = CAREER_EVENTS.find((e) => e.id === eventId);
    if (!evt) return false;
    if (!evt.prerequisiteEventId) return true;
    const completed = profile.completedCareerEvents ?? [];
    return completed.includes(evt.prerequisiteEventId);
  }

  isEventCompleted(eventId: string, profile: PlayerProfile): boolean {
    const completed = profile.completedCareerEvents ?? [];
    return completed.includes(eventId);
  }

  getEventById(eventId: string | null | undefined): CareerEventDefinition | null {
    if (!eventId) return null;
    return CAREER_EVENTS.find((e) => e.id === eventId) ?? null;
  }

  getEventForTrack(trackId: string): CareerEventDefinition | null {
    return CAREER_EVENTS.find((e) => e.trackId === trackId) ?? null;
  }

  evaluateCompletion(
    profile: PlayerProfile,
    eventId: string,
    finalPosition: number,
  ): CareerEventOutcome | null {
    const event = this.getEventById(eventId);
    if (!event) return null;

    const goalMet = finalPosition <= event.targetPosition;
    const prevCompleted = profile.completedCareerEvents ?? [];
    const alreadyCleared = prevCompleted.includes(event.id);
    const firstTimeClear = goalMet && !alreadyCleared;

    let bonusCredits = 0;
    let bonusXp = 0;
    let unlockedLabel: string | null = null;
    const unlockedVehicles = [...profile.unlockedVehicles];
    const completedCareerEvents = [...prevCompleted];

    const worldTrophies = { ...(profile.worldTrophies ?? {}) };
    let championshipPoints = profile.championshipPoints ?? 0;
    if (goalMet) {
      championshipPoints += Math.max(4, 26 - finalPosition * 3);
    }

    if (firstTimeClear) {
      completedCareerEvents.push(event.id);
      bonusCredits = event.rewardCredits;
      bonusXp = event.rewardXp;

      const unlockParts: string[] = [];
      if (event.grantsWorldTrophy) {
        worldTrophies[event.worldId] = true;
        unlockParts.push(`World Trophy Earned`);
      }
      if (event.unlocksEventId) {
        const nextEvt = this.getEventById(event.unlocksEventId);
        if (nextEvt) unlockParts.push(`Event Unlocked: ${nextEvt.title}`);
      }
      if (event.unlocksVehicleId && !unlockedVehicles.includes(event.unlocksVehicleId)) {
        unlockedVehicles.push(event.unlocksVehicleId);
        const veh = getVehicleById(event.unlocksVehicleId);
        unlockParts.push(`Vehicle Unlocked: ${veh.name}`);
      }
      if (unlockParts.length > 0) {
        unlockedLabel = unlockParts.join(' · ');
      }
    }

    const updatedProfile: PlayerProfile = {
      ...profile,
      unlockedVehicles,
      completedCareerEvents,
      worldTrophies,
      championshipPoints,
    };

    return {
      event,
      goalMet,
      firstTimeClear,
      bonusCredits,
      bonusXp,
      unlockedLabel,
      updatedProfile,
    };
  }
}
