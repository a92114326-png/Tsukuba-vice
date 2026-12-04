import { MISSIONS } from './rules';
import { GameMode, MissionDef, NationId } from './types';

export type QuestEventType =
  | 'robbed_tx_mart'
  | 'changed_outfit_safehouse'
  | 'cracked_bank_vault'
  | 'boarded_military_aircraft'
  | 'secured_mission_beacon'
  | 'sabotaged_target'
  | 'conquered_nation'
  | 'defeated_dictator'
  | 'police_defeated';

export interface QuestEventContext {
  nationId?: NationId;
  alliedOrConqueredCount?: number;
  playerOwnsNation?: boolean;
  gameMode?: GameMode;
}

export interface QuestAutoSyncFlags {
  dictatorDefeated: boolean;
  conqueredNations: NationId[];
  alliedOrConqueredCount: number;
  playerOwnsNation: boolean;
}

export interface QuestProgressState {
  currentIndex: number;
  completedIds: string[];
  totalRewardEarned: number;
  policeDefeatedCount: number;
}

export class QuestManager {
  private state: QuestProgressState = {
    currentIndex: 0,
    completedIds: [],
    totalRewardEarned: 0,
    policeDefeatedCount: 0,
  };

  reset() {
    this.state = {
      currentIndex: 0,
      completedIds: [],
      totalRewardEarned: 0,
      policeDefeatedCount: 0,
    };
  }

  getCurrentMission(): MissionDef {
    return MISSIONS[this.state.currentIndex] ?? MISSIONS[MISSIONS.length - 1];
  }

  getCompletedCount(): number {
    return this.state.completedIds.length;
  }

  getState(): QuestProgressState {
    return { ...this.state, completedIds: [...this.state.completedIds] };
  }

  loadState(saved?: Partial<QuestProgressState> | null) {
    if (!saved) {
      this.reset();
      return;
    }
    const maxIdx = Math.max(0, MISSIONS.length - 1);
    const idx =
      typeof saved.currentIndex === 'number' && Number.isFinite(saved.currentIndex)
        ? Math.max(0, Math.min(maxIdx, Math.floor(saved.currentIndex)))
        : 0;
    const validIds = new Set(MISSIONS.map((m) => m.id));
    const completedIds = Array.isArray(saved.completedIds)
      ? Array.from(new Set(saved.completedIds.filter((id) => typeof id === 'string' && validIds.has(id))))
      : [];
    this.state = {
      currentIndex: idx,
      completedIds,
      totalRewardEarned:
        typeof saved.totalRewardEarned === 'number' && Number.isFinite(saved.totalRewardEarned)
          ? Math.max(0, saved.totalRewardEarned)
          : 0,
      policeDefeatedCount:
        typeof saved.policeDefeatedCount === 'number' && Number.isFinite(saved.policeDefeatedCount)
          ? Math.max(0, Math.floor(saved.policeDefeatedCount))
          : 0,
    };
  }

  private matchesEvent(
    current: MissionDef,
    event: QuestEventType,
    context?: QuestEventContext,
  ): boolean {
    if (this.state.completedIds.includes(current.id)) return false;

    switch (current.objectiveKind) {
      case 'rob_store':
        return event === 'robbed_tx_mart';
      case 'change_outfit':
        return event === 'changed_outfit_safehouse';
      case 'crack_vault':
        return event === 'cracked_bank_vault';
      case 'board_aircraft':
        return event === 'boarded_military_aircraft';
      case 'secure_intel':
        return (
          event === 'secured_mission_beacon' ||
          (event === 'conquered_nation' &&
            current.nationId !== 'ocean' &&
            context?.nationId === current.nationId)
        );
      case 'sabotage_site':
        return (
          event === 'sabotaged_target' ||
          event === 'secured_mission_beacon' ||
          (event === 'conquered_nation' &&
            current.nationId !== 'ocean' &&
            context?.nationId === current.nationId)
        );
      case 'conquer_or_secure':
        return (
          event === 'secured_mission_beacon' ||
          event === 'sabotaged_target' ||
          (event === 'conquered_nation' &&
            current.nationId !== 'ocean' &&
            context?.nationId === current.nationId)
        );
      case 'defeat_dictator':
        return (
          event === 'defeated_dictator' ||
          (event === 'conquered_nation' && context?.nationId === 'arcadia')
        );
      case 'world_hegemony':
        return (
          (context?.gameMode === 'story' &&
            (event === 'secured_mission_beacon' ||
              event === 'sabotaged_target' ||
              event === 'defeated_dictator')) ||
          (event === 'conquered_nation' && (context?.alliedOrConqueredCount ?? 0) >= 3) ||
          (event === 'police_defeated' &&
            this.state.policeDefeatedCount >= 10 &&
            Boolean(context?.playerOwnsNation))
        );
      default:
        return false;
    }
  }

  private completeCurrentMission(): { completed: MissionDef; rewardCash: number } {
    const current = this.getCurrentMission();
    if (!this.state.completedIds.includes(current.id)) {
      this.state.completedIds.push(current.id);
    }
    this.state.totalRewardEarned += current.rewardCash;

    if (this.state.currentIndex < MISSIONS.length - 1) {
      this.state.currentIndex++;
    }
    return { completed: current, rewardCash: current.rewardCash };
  }

  /**
   * Advances sequential story campaign from Act 1 Tsukuba through Act 4 Global Reckoning.
   * Returns reward cash if a quest step was completed on this event.
   */
  handleEvent(
    event: QuestEventType,
    context?: QuestEventContext,
  ): {
    completedMission: MissionDef | null;
    nextMission: MissionDef;
    rewardCash: number;
  } {
    if (event === 'police_defeated') {
      this.state.policeDefeatedCount++;
    }

    const current = this.getCurrentMission();
    if (!this.matchesEvent(current, event, context)) {
      return { completedMission: null, nextMission: current, rewardCash: 0 };
    }

    const { completed, rewardCash } = this.completeCurrentMission();
    return {
      completedMission: completed,
      nextMission: this.getCurrentMission(),
      rewardCash,
    };
  }

  /**
   * Retroactively completes any reached mission whose nation/dictator objective
   * was already fulfilled earlier in free-roam so the player is never soft-locked.
   */
  syncAutoCompletion(flags: QuestAutoSyncFlags): {
    completedMissions: MissionDef[];
    nextMission: MissionDef;
    totalRewardCash: number;
  } {
    const completedMissions: MissionDef[] = [];
    let totalRewardCash = 0;

    for (let guard = 0; guard < MISSIONS.length; guard++) {
      const cur = this.getCurrentMission();
      if (this.state.completedIds.includes(cur.id)) break;

      let satisfied = false;
      if (
        (cur.objectiveKind === 'secure_intel' ||
          cur.objectiveKind === 'sabotage_site' ||
          cur.objectiveKind === 'conquer_or_secure') &&
        cur.nationId !== 'ocean' &&
        flags.conqueredNations.includes(cur.nationId)
      ) {
        satisfied = true;
      } else if (
        cur.objectiveKind === 'defeat_dictator' &&
        (flags.dictatorDefeated || flags.conqueredNations.includes('arcadia'))
      ) {
        satisfied = true;
      } else if (
        cur.objectiveKind === 'world_hegemony' &&
        (flags.alliedOrConqueredCount >= 3 ||
          (this.state.policeDefeatedCount >= 10 && flags.playerOwnsNation))
      ) {
        satisfied = true;
      }

      if (!satisfied) break;
      const done = this.completeCurrentMission();
      completedMissions.push(done.completed);
      totalRewardCash += done.rewardCash;
    }

    return {
      completedMissions,
      nextMission: this.getCurrentMission(),
      totalRewardCash,
    };
  }
}
