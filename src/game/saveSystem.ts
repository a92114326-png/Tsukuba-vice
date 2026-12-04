import {
  ControlledNationSide,
  ForceCommandOrder,
  GameMode,
  HeatProfile,
  NationId,
  ProtagonistId,
  ProtagonistProfile,
  SnsPost,
  WeaponId,
  WeatherMode,
} from './types';
import { QuestProgressState } from './questManager';
import { NationWarSaveData } from './nationWarSystem';

export type SaveSlotId = 'autosave' | 'slot1' | 'slot2' | 'slot3';

export interface SaveSlotMeta {
  slotId: SaveSlotId;
  label: string;
  savedAt: string;
  gameMode?: GameMode;
  missionTitle: string;
  missionStep: number;
  sharedCash: number;
  nationName: string;
  conqueredCount: number;
  playTimeSeconds: number;
}

export interface ActorSavedPose {
  x: number;
  y: number;
  z: number;
  yaw: number;
  walkPhase: number;
}

export interface GameSaveData {
  version: 1;
  gameMode?: GameMode;
  storyCompleted?: boolean;
  meta: SaveSlotMeta;
  activeId: ProtagonistId;
  protagonists: Record<ProtagonistId, ProtagonistProfile>;
  sharedCash: number;
  relationshipScore: number;
  crimeScore: number;
  heat: HeatProfile;
  weather: WeatherMode;
  timeOfDay: number;
  equippedWeapon: WeaponId;
  carriedWeapons: WeaponId[];
  trunkWeapons: WeaponId[];
  ammo: Record<WeaponId, number>;
  actorPositions: Record<ProtagonistId, ActorSavedPose>;
  cameraYaw: number;
  warActive: boolean;
  autoWarEnabled: boolean;
  playerOwnsNation: boolean;
  controlledSide: ControlledNationSide;
  dictatorDefeated: boolean;
  dictatorshipAlerted: boolean;
  alertedRegionalNations: NationId[];
  forceOrder: ForceCommandOrder;
  snsPosts: SnsPost[];
  stats: {
    kills: number;
    heistsCompleted: number;
    lootCollected: number;
    playTimeSeconds: number;
  };
  questState: QuestProgressState;
  nationWarState: NationWarSaveData;
  commanderStates: Record<string, { alive: boolean; hp: number }>;
}

export const SAVE_SLOT_IDS: SaveSlotId[] = ['autosave', 'slot1', 'slot2', 'slot3'];

export const SAVE_SLOT_LABELS: Record<SaveSlotId, string> = {
  autosave: 'オートセーブ',
  slot1: 'スロット 1',
  slot2: 'スロット 2',
  slot3: 'スロット 3',
};

const STORAGE_KEY_PREFIX = 'tsukuba_vice_save_v1_';

function resolveStorage(customStorage?: Storage | null): Storage | null {
  if (customStorage) return customStorage;
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

export function writeGameSave(
  slotId: SaveSlotId,
  data: GameSaveData,
  customStorage?: Storage | null,
): boolean {
  const storage = resolveStorage(customStorage);
  if (!storage) return false;
  try {
    const payload: GameSaveData = {
      ...data,
      version: 1,
      meta: {
        ...data.meta,
        slotId,
        label: SAVE_SLOT_LABELS[slotId],
      },
    };
    storage.setItem(`${STORAGE_KEY_PREFIX}${slotId}`, JSON.stringify(payload));
    return true;
  } catch {
    return false;
  }
}

export function readGameSave(
  slotId: SaveSlotId,
  customStorage?: Storage | null,
): GameSaveData | null {
  const storage = resolveStorage(customStorage);
  if (!storage) return null;
  try {
    const raw = storage.getItem(`${STORAGE_KEY_PREFIX}${slotId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<GameSaveData>;
    if (!parsed || parsed.version !== 1 || !parsed.meta || !parsed.protagonists) {
      return null;
    }
    return parsed as GameSaveData;
  } catch {
    return null;
  }
}

export function listGameSaves(customStorage?: Storage | null): SaveSlotMeta[] {
  const result: SaveSlotMeta[] = [];
  for (const id of SAVE_SLOT_IDS) {
    const save = readGameSave(id, customStorage);
    if (save?.meta) {
      result.push(save.meta);
    }
  }
  return result.sort((a, b) => Date.parse(b.savedAt) - Date.parse(a.savedAt));
}

export function getLatestSaveMeta(customStorage?: Storage | null): SaveSlotMeta | null {
  const list = listGameSaves(customStorage);
  return list[0] ?? null;
}

export function deleteGameSave(
  slotId: SaveSlotId,
  customStorage?: Storage | null,
): void {
  const storage = resolveStorage(customStorage);
  if (!storage) return;
  try {
    storage.removeItem(`${STORAGE_KEY_PREFIX}${slotId}`);
  } catch {
    // Ignore storage removal failure
  }
}

export function formatPlayTime(seconds: number): string {
  const total = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  const hrs = Math.floor(mins / 60);
  const remMins = mins % 60;
  if (hrs > 0) {
    return `${hrs}時間${String(remMins).padStart(2, '0')}分`;
  }
  return `${remMins}分${String(secs).padStart(2, '0')}秒`;
}
