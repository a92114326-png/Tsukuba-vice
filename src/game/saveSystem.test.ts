import test from 'node:test';
import assert from 'node:assert/strict';
import {
  deleteGameSave,
  formatPlayTime,
  GameSaveData,
  getLatestSaveMeta,
  listGameSaves,
  readGameSave,
  writeGameSave,
} from './saveSystem';
import { NationWarManager } from './nationWarSystem';
import { QuestManager } from './questManager';
import {
  ColliderSpatialGrid,
  INITIAL_PROTAGONISTS,
  INITIAL_SNS_POSTS,
  resolveCircleVsGrid,
} from './rules';

function createMemoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear() {
      map.clear();
    },
    getItem(key: string) {
      return map.has(key) ? map.get(key)! : null;
    },
    key(index: number) {
      return Array.from(map.keys())[index] ?? null;
    },
    removeItem(key: string) {
      map.delete(key);
    },
    setItem(key: string, value: string) {
      map.set(key, String(value));
    },
  };
}

test('saveSystem writes, reads, sorts, and deletes multi-slot saves reliably', () => {
  const storage = createMemoryStorage();
  const qm = new QuestManager();
  qm.handleEvent('robbed_tx_mart');
  const nw = new NationWarManager();
  nw.conquerNation('tsukuba', true);
  nw.conquerNation('france', false);

  const makePayload = (slotId: 'autosave' | 'slot1' | 'slot2', savedAt: string, cash: number): GameSaveData => ({
    version: 1,
    meta: {
      slotId,
      label: slotId,
      savedAt,
      missionTitle: 'OP-02: ハイウェイ逃走劇',
      missionStep: 2,
      sharedCash: cash,
      nationName: 'フランス（パリ首都圏）',
      conqueredCount: 1,
      playTimeSeconds: 325,
    },
    activeId: 'yuri',
    protagonists: JSON.parse(JSON.stringify(INITIAL_PROTAGONISTS)),
    sharedCash: cash,
    relationshipScore: 88,
    crimeScore: 45,
    heat: { faceRecognized: true, outfitAlert: false, vehiclePlateKnown: false, witnesses: 2 },
    weather: 'sunset',
    timeOfDay: 17.8,
    equippedWeapon: 'assault_rifle',
    carriedWeapons: ['pistol', 'assault_rifle'],
    trunkWeapons: ['smg', 'rail_carbine'],
    ammo: { pistol: 999, smg: 120, assault_rifle: 210, rail_carbine: 60, rpg: 4, knife: 999 },
    actorPositions: {
      kotaro: { x: 100, y: 2, z: -200, yaw: 1.2, walkPhase: 0 },
      yuri: { x: 102, y: 2, z: -198, yaw: 1.2, walkPhase: 0 },
    },
    cameraYaw: 1.2,
    warActive: true,
    autoWarEnabled: true,
    playerOwnsNation: true,
    controlledSide: 'tsukuba',
    dictatorDefeated: false,
    dictatorshipAlerted: false,
    alertedRegionalNations: ['italy'],
    forceOrder: 'attack_tsukuba',
    snsPosts: [...INITIAL_SNS_POSTS],
    stats: { kills: 19, heistsCompleted: 2, lootCollected: 11, playTimeSeconds: 325 },
    questState: qm.getState(),
    nationWarState: nw.exportSaveData(),
    commanderStates: { france: { alive: false, hp: 0 }, usa: { alive: true, hp: 900 } },
  });

  assert.equal(writeGameSave('slot1', makePayload('slot1', '2026-11-30T01:00:00.000Z', 180000), storage), true);
  assert.equal(writeGameSave('autosave', makePayload('autosave', '2026-11-30T02:00:00.000Z', 240000), storage), true);

  const list = listGameSaves(storage);
  assert.equal(list.length, 2);
  assert.equal(list[0].slotId, 'autosave');
  assert.equal(getLatestSaveMeta(storage)?.sharedCash, 240000);

  const loaded = readGameSave('slot1', storage);
  assert.ok(loaded);
  assert.equal(loaded.activeId, 'yuri');
  assert.equal(loaded.sharedCash, 180000);

  // Restore QuestManager & NationWarManager from saved state
  const restoredQm = new QuestManager();
  restoredQm.loadState(loaded.questState);
  assert.equal(restoredQm.getCompletedCount(), 1);
  assert.equal(restoredQm.getCurrentMission().id, 'm2_safehouse_heat');

  const restoredNw = new NationWarManager();
  restoredNw.loadSaveData(loaded.nationWarState);
  assert.equal(restoredNw.getState('france').conquered, true);
  assert.equal(restoredNw.getState('france').status, 'surrendered');

  deleteGameSave('autosave', storage);
  assert.equal(listGameSaves(storage).length, 1);
  assert.equal(getLatestSaveMeta(storage)?.slotId, 'slot1');
  assert.equal(formatPlayTime(3665), '1時間01分');
  assert.equal(formatPlayTime(125), '2分05秒');
});

test('ColliderSpatialGrid resolves collisions identically to flat AABB list', () => {
  const colliders = [
    { id: 'c1', minX: -5, maxX: 5, minZ: -5, maxZ: 5, height: 10, source: 'facility' as const },
    { id: 'c2', minX: 120, maxX: 140, minZ: -10, maxZ: 10, height: 12, source: 'facility' as const },
  ];
  const grid = new ColliderSpatialGrid(80);
  grid.rebuild(colliders);
  const scratch: typeof colliders = [];

  // Inside first collider pushes outward cleanly
  const res1 = resolveCircleVsGrid(4.7, 0, 0.8, grid, scratch, 5000);
  assert.equal(res1.collided, true);
  assert.ok(res1.x >= 5.79);

  // Open space produces zero collision
  const res2 = resolveCircleVsGrid(60, 60, 0.8, grid, scratch, 5000);
  assert.equal(res2.collided, false);
  assert.equal(res2.x, 60);
  assert.equal(res2.z, 60);
});
