import test from 'node:test';
import assert from 'node:assert/strict';
import { NationWarManager } from './nationWarSystem';
import { createCharacterModel } from './proceduralModels';
import { QuestManager } from './questManager';
import {
  getModeRules,
  INITIAL_PROTAGONISTS,
  isCivilianVehicle,
  isPeacefulCivilianVisit,
  MISSIONS,
  shouldAttackOnNationVisit,
  shouldTriggerBaseIntrusionAlert,
} from './rules';
import {
  deleteGameSave,
  GameSaveData,
  listGameSaves,
  readGameSave,
  writeGameSave,
} from './saveSystem';
import { getStoryScript, STORY_CAST, STORY_SCRIPTS } from './storyData';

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

test('all 17 missions have intro and outro cutscene scripts featuring supervisor, colleague, and junior cast', () => {
  assert.equal(MISSIONS.length, 17);

  const spokenBy = new Set<string>();
  for (const mission of MISSIONS) {
    const script = STORY_SCRIPTS[mission.id];
    assert.ok(script, `Missing story script for ${mission.id}`);
    assert.ok(script.introLines.length >= 2, `Intro too short for ${mission.id}`);
    assert.ok(script.outroLines.length >= 2, `Outro too short for ${mission.id}`);

    const fetched = getStoryScript(mission.id);
    assert.equal(fetched.introLines.length, script.introLines.length);

    for (const line of [...script.introLines, ...script.outroLines]) {
      assert.ok(STORY_CAST[line.speakerId], `Unknown speaker ${line.speakerId}`);
      assert.ok(STORY_CAST[line.listenerId], `Unknown listener ${line.listenerId}`);
      assert.ok(
        line.presence === 'in_person' || line.presence === 'radio',
        `Expected presence to be 'in_person' or 'radio' in ${mission.id}`,
      );
      if (line.gesture === 'radio') {
        // Note: protagonist talking into radio on-scene can be 'in_person', while callers must be 'radio'
        if (line.speakerId === 'kujo' || line.speakerId === 'mochizuki') {
          if (mission.id !== 'm17_world_hegemony') {
            assert.equal(line.presence, 'radio', `Off-site speaker ${line.speakerId} in ${mission.id} must be radio`);
          }
        }
      }
      assert.ok(line.text.trim().length > 0);
      spokenBy.add(line.speakerId);
    }
  }

  assert.equal(spokenBy.has('kujo'), true, 'Supervisor Kujo should participate');
  assert.equal(spokenBy.has('kiryu'), true, 'Colleague Kiryu should participate');
  assert.equal(spokenBy.has('mochizuki'), true, 'Junior Mochizuki should participate');
  assert.equal(spokenBy.has('kotaro'), true);
  assert.equal(spokenBy.has('yuri'), true);

  const encounterTypes = new Set(MISSIONS.map((m) => m.arenaEncounter).filter(Boolean));
  assert.equal(encounterTypes.has('maze_chase'), true);
  assert.equal(encounterTypes.has('cover_shootout'), true);
  assert.equal(encounterTypes.has('duel_1v1'), true);
});

test('Story Mode and Open World Mode enforce distinct rules including partner autonomous firing', () => {
  const storyRules = getModeRules('story');
  assert.equal(storyRules.storyCutscenesEnabled, true);
  assert.equal(storyRules.warTheaterEnabled, false);
  assert.equal(storyRules.freeWantedEnabled, false);
  assert.equal(storyRules.baseIntrusionAlertsEnabled, false);
  assert.equal(storyRules.retroactiveConquestAutoSkip, false);
  assert.equal(storyRules.aggressiveWildlifeEnabled, false);
  assert.equal(storyRules.partnerAutoFireEnabled, false);

  const openRules = getModeRules('open_world');
  assert.equal(openRules.storyCutscenesEnabled, false);
  assert.equal(openRules.warTheaterEnabled, true);
  assert.equal(openRules.freeWantedEnabled, true);
  assert.equal(openRules.baseIntrusionAlertsEnabled, true);
  assert.equal(openRules.retroactiveConquestAutoSkip, true);
  assert.equal(openRules.aggressiveWildlifeEnabled, true);
  assert.equal(openRules.partnerAutoFireEnabled, true);
});

test('OP 17 world_hegemony completes cleanly via tactical beacon in Story Mode without requiring war conquest', () => {
  const qm = new QuestManager();
  qm.loadState({
    currentIndex: MISSIONS.length - 1,
    completedIds: MISSIONS.slice(0, -1).map((m) => m.id),
    totalRewardEarned: 500000,
    policeDefeatedCount: 0,
  });
  assert.equal(qm.getCurrentMission().objectiveKind, 'world_hegemony');

  const noOp = qm.handleEvent('secured_mission_beacon', { gameMode: 'open_world' });
  assert.equal(noOp.completedMission, null, 'Open World OP 17 still requires war/alliance conquest');

  const done = qm.handleEvent('secured_mission_beacon', { gameMode: 'story' });
  assert.equal(done.completedMission?.id, 'm17_world_hegemony', 'Story Mode OP 17 completes via Hyakuri underground command beacon');
  assert.equal(qm.getCompletedCount(), MISSIONS.length);
});

test('civilian aircraft flight and disembarked peaceful walking avoid base alerts and nation gunfire until a crime/attack occurs', () => {
  assert.equal(isCivilianVehicle('fighter_jet', 'neutral'), true);

  // Flying in civilian supersonic jet
  const inFlightPeaceful = isPeacefulCivilianVisit('fighter_jet', 'neutral', true, false);
  assert.equal(inFlightPeaceful, true);

  // Landed and stepped out onto foreign soil (activeVehicleKind is now null, arrivedByCivilianCraft remains true)
  const landedOnFootPeaceful = isPeacefulCivilianVisit(null, undefined, true, false);
  assert.equal(landedOnFootPeaceful, true);
  assert.equal(shouldTriggerBaseIntrusionAlert(false, false, false, landedOnFootPeaceful), false);
  assert.equal(shouldAttackOnNationVisit(false, true, landedOnFootPeaceful), false);

  // Player commits a hostile act or crime -> protection drops immediately
  const afterCrime = isPeacefulCivilianVisit(null, undefined, false, true);
  assert.equal(afterCrime, false);
  assert.equal(shouldTriggerBaseIntrusionAlert(false, false, false, afterCrime), true);
  assert.equal(shouldAttackOnNationVisit(false, true, afterCrime), true);
});

test('procedural cast models build cleanly for kujo, kiryu, and mochizuki', () => {
  for (const role of ['kujo', 'kiryu', 'mochizuki'] as const) {
    const mdl = createCharacterModel(role);
    assert.ok(mdl.group.children.length > 0, `Expected mesh hierarchy for ${role}`);
  }
});

test('saveSystem preserves gameMode and storyCompleted flags', () => {
  const storage = createMemoryStorage();
  const qm = new QuestManager();
  const nw = new NationWarManager();
  const sample: GameSaveData = {
    version: 1,
    gameMode: 'story',
    storyCompleted: true,
    meta: {
      slotId: 'slot1',
      label: 'スロット 1',
      savedAt: '2026-11-30T05:00:00.000Z',
      gameMode: 'story',
      missionTitle: MISSIONS[0].title,
      missionStep: 1,
      sharedCash: 120000,
      nationName: 'つくば市',
      conqueredCount: 0,
      playTimeSeconds: 210,
    },
    activeId: 'kotaro',
    protagonists: INITIAL_PROTAGONISTS,
    sharedCash: 120000,
    relationshipScore: 88,
    crimeScore: 0,
    heat: { faceRecognized: false, outfitAlert: false, vehiclePlateKnown: false, witnesses: 0 },
    weather: 'clear',
    timeOfDay: 14,
    equippedWeapon: 'pistol',
    carriedWeapons: ['pistol'],
    trunkWeapons: [],
    ammo: { pistol: 999, smg: 100, assault_rifle: 50, rail_carbine: 10, rpg: 1, knife: 999 },
    actorPositions: {
      kotaro: { x: 0, y: 0, z: 8, yaw: 0, walkPhase: 0 },
      yuri: { x: 2, y: 0, z: 9, yaw: 0, walkPhase: 0 },
    },
    cameraYaw: 0,
    questState: qm.getState(),
    nationWarState: nw.exportSaveData(),
    commanderStates: {},
    warActive: false,
    autoWarEnabled: false,
    playerOwnsNation: false,
    controlledSide: 'none',
    dictatorDefeated: false,
    dictatorshipAlerted: false,
    alertedRegionalNations: [],
    forceOrder: 'escort_player',
    snsPosts: [],
    stats: { kills: 3, heistsCompleted: 1, lootCollected: 4, playTimeSeconds: 210 },
  };
  assert.equal(writeGameSave('slot1', sample, storage), true);
  const loaded = readGameSave('slot1', storage);
  assert.equal(loaded?.gameMode, 'story');
  assert.equal(loaded?.storyCompleted, true);
  const list = listGameSaves(storage);
  assert.equal(list[0]?.gameMode, 'story');
  deleteGameSave('slot1', storage);
  assert.equal(listGameSaves(storage).length, 0);
});
