import test from 'node:test';
import assert from 'node:assert/strict';
import { QuestManager } from './questManager';
import { MISSIONS, isWaterAt } from './rules';
import { NATION_DEFS } from './nationWarSystem';
import {
  buildTsukubaPopulationSpawns,
  buildWildlifeSpawns,
  rollNpcLootDrop,
  rollNpcLootDrops,
} from './npcSpawner';

test('All 17 CoD campaign missions span all 12 nations on dry, non-water coordinates', () => {
  assert.equal(MISSIONS.length, 17);
  const coveredNations = new Set(MISSIONS.map((m) => m.nationId));
  for (const def of NATION_DEFS) {
    assert.ok(coveredNations.has(def.id), `Missing campaign mission for nation ${def.id}`);
  }
  assert.ok(coveredNations.has('ocean'), 'Missing ocean island recon mission');

  for (const m of MISSIONS) {
    assert.equal(
      isWaterAt(m.targetX, m.targetZ),
      false,
      `Mission ${m.id} (${m.targetX}, ${m.targetZ}) must be on dry land!`,
    );
    assert.ok(m.briefingSpeaker.length > 0 && m.briefingLine.length > 0 && m.debriefLine.length > 0);
  }
});

test('QuestManager progresses sequentially across all 4 acts and 17 international missions', () => {
  const qm = new QuestManager();
  assert.equal(qm.getCurrentMission().id, 'm1_tx_mart');

  // Out-of-order event should not skip tutorial
  const skipAttempt = qm.handleEvent('cracked_bank_vault');
  assert.equal(skipAttempt.completedMission, null);
  assert.equal(qm.getCurrentMission().id, 'm1_tx_mart');

  const step1 = qm.handleEvent('robbed_tx_mart');
  assert.equal(step1.completedMission?.id, 'm1_tx_mart');
  assert.ok(step1.rewardCash > 0);
  assert.equal(qm.getCurrentMission().id, 'm2_safehouse_heat');

  const step2 = qm.handleEvent('changed_outfit_safehouse');
  assert.equal(step2.completedMission?.id, 'm2_safehouse_heat');
  assert.equal(qm.getCurrentMission().id, 'm3_bank_vault');

  const step3 = qm.handleEvent('cracked_bank_vault');
  assert.equal(step3.completedMission?.id, 'm3_bank_vault');
  assert.equal(qm.getCurrentMission().id, 'm4_jsdf_jet');

  const step4 = qm.handleEvent('boarded_military_aircraft');
  assert.equal(step4.completedMission?.id, 'm4_jsdf_jet');
  assert.equal(qm.getCurrentMission().id, 'm5_ocean_recon');

  // Act 1 finale -> Act 2 Europe -> Act 3 -> Act 4
  assert.equal(qm.handleEvent('secured_mission_beacon').completedMission?.id, 'm5_ocean_recon');
  assert.equal(qm.getCurrentMission().id, 'm6_france_eiffel');
  assert.equal(qm.handleEvent('secured_mission_beacon').completedMission?.id, 'm6_france_eiffel');
  assert.equal(qm.handleEvent('sabotaged_target').completedMission?.id, 'm7_uk_thames');
  assert.equal(
    qm.handleEvent('conquered_nation', { nationId: 'germany' }).completedMission?.id,
    'm8_germany_bavaria',
  );
  assert.equal(qm.handleEvent('secured_mission_beacon').completedMission?.id, 'm9_italy_rome');
  assert.equal(qm.handleEvent('secured_mission_beacon').completedMission?.id, 'm10_egypt_pyramids');
  assert.equal(qm.handleEvent('sabotaged_target').completedMission?.id, 'm11_india_taj');
  assert.equal(qm.handleEvent('secured_mission_beacon').completedMission?.id, 'm12_usa_manhattan');
  assert.equal(qm.handleEvent('sabotaged_target').completedMission?.id, 'm13_brazil_amazon');
  assert.equal(qm.handleEvent('secured_mission_beacon').completedMission?.id, 'm14_australia_opera');
  assert.equal(qm.handleEvent('secured_mission_beacon').completedMission?.id, 'm15_china_shanghai');
  assert.equal(qm.getCurrentMission().id, 'm16_arcadia_blood');
  assert.equal(
    qm.handleEvent('defeated_dictator', { nationId: 'arcadia' }).completedMission?.id,
    'm16_arcadia_blood',
  );
  assert.equal(qm.getCurrentMission().id, 'm17_world_hegemony');
  assert.equal(
    qm.handleEvent('conquered_nation', { nationId: 'china', alliedOrConqueredCount: 3 })
      .completedMission?.id,
    'm17_world_hegemony',
  );
  assert.equal(qm.getCompletedCount(), 17);
});

test('QuestManager syncAutoCompletion prevents soft-locks when countries are conquered early', () => {
  const qm = new QuestManager();
  qm.handleEvent('robbed_tx_mart');
  qm.handleEvent('changed_outfit_safehouse');
  qm.handleEvent('cracked_bank_vault');
  qm.handleEvent('boarded_military_aircraft');
  qm.handleEvent('secured_mission_beacon'); // now at m6_france_eiffel

  const auto = qm.syncAutoCompletion({
    dictatorDefeated: false,
    conqueredNations: ['france', 'uk'],
    alliedOrConqueredCount: 2,
    playerOwnsNation: true,
  });
  assert.equal(auto.completedMissions.length, 2);
  assert.equal(qm.getCurrentMission().id, 'm8_germany_bavaria');
});


test('buildTsukubaPopulationSpawns creates scaled Tsukuba forces, Dictatorship citizens/troops, and Dictator boss', () => {
  const spawns = buildTsukubaPopulationSpawns();
  const police = spawns.filter((s) => s.role === 'police');
  const jsdf = spawns.filter((s) => s.role === 'jsdf');
  const civ = spawns.filter((s) => s.role === 'civilian');
  const dictCiv = spawns.filter((s) => s.role === 'dictator_citizen');
  const dictSol = spawns.filter((s) => s.role === 'dictator_soldier');
  const dictator = spawns.filter((s) => s.role === 'dictator');
  const jsdfCommander = spawns.filter((s) => s.role === 'jsdf_commander');
  assert.ok(police.length >= 25, `Expected police >= 25, got ${police.length}`);
  assert.ok(jsdf.length >= 25, `Expected JSDF+JMSDF >= 25, got ${jsdf.length}`);
  assert.ok(civ.length >= 45, `Expected civilians >= 45, got ${civ.length}`);
  assert.ok(dictCiv.length >= 40, `Expected dictatorship citizens >= 40, got ${dictCiv.length}`);
  assert.ok(dictSol.length >= 32, `Expected dictatorship troops >= 32, got ${dictSol.length}`);
  assert.equal(dictator.length, 1);
  assert.equal(jsdfCommander.length, 1);
});

test('buildWildlifeSpawns populates desert camels, sharks, fish, 3 islands, and Backland Forest wildlife', () => {
  const wildlife = buildWildlifeSpawns();
  const camels = wildlife.filter((w) => w.species === 'camel');
  const sharks = wildlife.filter((w) => w.species === 'shark');
  const fish = wildlife.filter((w) => w.species === 'fish');
  const largeIsl = wildlife.filter((w) => w.islandId === 'large');
  const medIsl = wildlife.filter((w) => w.islandId === 'medium');
  const smallIsl = wildlife.filter((w) => w.islandId === 'small');
  const forestWild = wildlife.filter((w) => w.x >= 4300);

  assert.ok(camels.length >= 25);
  assert.ok(sharks.length >= 15 && sharks.every((s) => s.aggressive));
  assert.ok(fish.length >= 25);
  assert.ok(largeIsl.length > medIsl.length && medIsl.length > smallIsl.length && smallIsl.length >= 8);
  assert.ok(forestWild.length >= 20, `Expected Backland Forest wildlife >= 20, got ${forestWild.length}`);
});

test('rollNpcLootDrop yields valid cash, weapons, ammo, or medkits', () => {
  const dropWeapon = rollNpcLootDrop('jsdf', () => 0.1);
  assert.equal(dropWeapon.kind, 'weapon');
  assert.ok(dropWeapon.weaponId === 'rail_carbine' || dropWeapon.weaponId === 'rpg');

  const dropCash = rollNpcLootDrop('police', () => 0.7);
  assert.equal(dropCash.kind, 'cash');
  assert.ok(dropCash.value > 0);
});

test('rollNpcLootDrops guarantees multi-item drops for police/JSDF/Dictator and cash+bonus for civilians', () => {
  const jsdfDrops = rollNpcLootDrops('jsdf', () => 0.2);
  assert.equal(jsdfDrops.length, 2);
  assert.equal(jsdfDrops[0].kind, 'cash');
  assert.equal(jsdfDrops[1].kind, 'weapon');

  const policeDrops = rollNpcLootDrops('police', () => 0.2);
  assert.equal(policeDrops.length, 2);
  assert.equal(policeDrops[0].kind, 'cash');
  assert.equal(policeDrops[1].kind, 'weapon');

  const civDrops = rollNpcLootDrops('civilian', () => 0.1);
  assert.equal(civDrops.length, 2);
  assert.equal(civDrops[0].kind, 'cash');
  assert.equal(civDrops[1].kind, 'medkit');

  const dictatorDrops = rollNpcLootDrops('dictator', () => 0.1);
  assert.equal(dictatorDrops.length, 3);
  assert.equal(dictatorDrops[0].kind, 'cash');
  assert.equal(dictatorDrops[1].kind, 'weapon');
  assert.equal(dictatorDrops[2].kind, 'medkit');

  const commanderDrops = rollNpcLootDrops('jsdf_commander', () => 0.1);
  assert.equal(commanderDrops.length, 3);
  assert.equal(commanderDrops[0].kind, 'cash');
  assert.equal(commanderDrops[1].kind, 'weapon');
  assert.equal(commanderDrops[2].kind, 'medkit');
});
