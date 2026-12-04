import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BRANCH_DEPLOY_COST,
  computeRegionalNationTerrainHeight,
  findAnyNationAt,
  findIntrudedRegionalBase,
  getNationDef,
  getRegionalPeakSites,
  getRegionalTerrainInfo,
  getRegionalWaterfallSites,
  MIN_WAR_MILITARY,
  MIN_WAR_TREASURY,
  NATION_DEFS,
  NationWarManager,
  REGIONAL_NATION_DEFS,
  WORLD_EXTENT_6X_HALF,
} from './nationWarSystem';
import { buildTsukubaPopulationSpawns } from './npcSpawner';
import { getBiomeAt, getTerrainHeight, ISLANDS, isWaterAt, WORLD_HALF_EXTENT } from './rules';

test('6x world map defines 12 non-linear world countries with expanded landmasses and country-named warships/bases', () => {
  assert.equal(NATION_DEFS.length, 12);
  assert.equal(REGIONAL_NATION_DEFS.length, 10);
  assert.ok(WORLD_HALF_EXTENT >= 13500 && WORLD_EXTENT_6X_HALF === WORLD_HALF_EXTENT);

  const expectedWorldIds = ['usa', 'india', 'france', 'uk', 'germany', 'italy', 'china', 'brazil', 'egypt', 'australia'];
  for (const wid of expectedWorldIds) {
    assert.ok(REGIONAL_NATION_DEFS.some((n) => n.id === wid), `Missing world country ${wid}`);
  }

  // Verify non-overlapping organic placement (> 2400m separation between all nation centers)
  for (let i = 0; i < NATION_DEFS.length; i++) {
    for (let j = i + 1; j < NATION_DEFS.length; j++) {
      const a = NATION_DEFS[i];
      const b = NATION_DEFS[j];
      const d = Math.hypot(a.centerX - b.centerX, a.centerZ - b.centerZ);
      assert.ok(d > 2400, `Nations ${a.id} and ${b.id} are too close (${d}m)`);
    }
  }

  for (const rn of REGIONAL_NATION_DEFS) {
    assert.ok(rn.landRadius >= 2600, `${rn.id} landRadius should be greatly expanded (>=2600m), got ${rn.landRadius}`);
  }

  // Zero overlaps between all 18 refueling islands and all 12 nations
  for (const isl of ISLANDS) {
    const overlap = findAnyNationAt(isl.x, isl.z);
    assert.equal(overlap, null, `Island ${isl.id} overlaps nation ${overlap?.id}`);
  }

  // All 10 world nations have unique terrainFeature, archStyle, and cityLayout identities
  const features = new Set(REGIONAL_NATION_DEFS.map((n) => n.terrainFeature));
  const styles = new Set(REGIONAL_NATION_DEFS.map((n) => n.archStyle));
  const layouts = new Set(REGIONAL_NATION_DEFS.map((n) => n.cityLayout));
  assert.equal(features.size, 10);
  assert.equal(styles.size, 10);
  assert.equal(layouts.size, 10);

  // Tsukuba warships & carrier must carry Maritime Self-Defense Force naming, not Arcadia empire naming
  const tsukuba = getNationDef('tsukuba');
  assert.ok(tsukuba.carrierName.includes('海上自衛隊'));
  assert.ok(tsukuba.battleshipNames.every((name) => name.includes('海上自衛隊')));
  assert.ok(!tsukuba.carrierName.includes('帝国') && !tsukuba.carrierName.includes('アルカディア'));

  // Every nation has distinct country-aligned tower, train, highway, base, battleship, and carrier
  for (const n of NATION_DEFS) {
    assert.ok(n.baseName.length > 0);
    assert.ok(n.battleshipNames.length === 2 && n.carrierName.length > 0);
    assert.ok(n.towerName.length > 0 && n.trainName.length > 0 && n.highwayName.length > 0);
  }
});

test('world countries have distinct nature terrain, driveable 640x440 base pads, intrusion detection, and surrounding ocean', () => {
  const germany = getNationDef('germany');
  const italy = getNationDef('italy');
  const india = getNationDef('india');
  const egypt = getNationDef('egypt');
  const usa = getNationDef('usa');
  assert.equal(getBiomeAt(germany.centerX, germany.centerZ), 'regional_city');
  assert.equal(isWaterAt(germany.centerX, germany.centerZ), false);
  assert.equal(getBiomeAt(germany.centerX + 750, germany.centerZ), 'regional_nature');
  const peakElev = Math.max(
    computeRegionalNationTerrainHeight(germany.centerX - 285, germany.centerZ - 570, germany),
    computeRegionalNationTerrainHeight(germany.centerX + 285, germany.centerZ + 570, germany),
  );
  assert.ok(
    computeRegionalNationTerrainHeight(germany.centerX, germany.centerZ, germany) < peakElev,
    'Germany Bavarian Alpine periphery should rise above flat central urban pad',
  );

  // Base & harbor intrusion detection across world countries
  assert.equal(findIntrudedRegionalBase(germany.baseX, germany.baseZ)?.id, 'germany');
  assert.equal(findIntrudedRegionalBase(germany.baseX + 280, germany.baseZ - 180)?.id, 'germany');
  assert.equal(findIntrudedRegionalBase(italy.harborX, italy.harborZ)?.id, 'italy');
  assert.equal(findIntrudedRegionalBase(germany.centerX, germany.centerZ), null);

  assert.equal(getBiomeAt(usa.centerX, usa.centerZ), 'regional_city');
  assert.equal(findAnyNationAt(usa.centerX, usa.centerZ)?.id, 'usa');
  // Open ocean far between world countries
  assert.equal(isWaterAt(-5000, -4800), true);
  assert.equal(getTerrainHeight(-5000, -4800) < -5, true);

  // Per-nation dramatic natural wonders: Egypt Sahara + Italy Vesuvius + Germany Alps + India Waterfall
  const egyptDesert = getRegionalTerrainInfo(egypt.centerX - 1150, egypt.centerZ + 200, egypt);
  assert.equal(egyptDesert.surface, 'desert');

  const italyVolcano = getRegionalPeakSites(italy).find((p) => p.kind === 'volcano');
  assert.ok(italyVolcano);
  const italyCaldera = getRegionalTerrainInfo(italyVolcano.x, italyVolcano.z, italy);
  assert.equal(italyCaldera.surface, 'lava');
  assert.ok(italyCaldera.height > 140, `Expected high volcano rim/crater (>140m), got ${italyCaldera.height}`);

  const gerPeak = getRegionalPeakSites(germany)[0];
  const gerSummit = getRegionalTerrainInfo(gerPeak.x, gerPeak.z, germany);
  assert.equal(gerSummit.surface, 'snow');
  assert.ok(gerSummit.height > 140);

  const indiaWfs = getRegionalWaterfallSites(india);
  assert.ok(indiaWfs.length >= 1);
  assert.equal(isWaterAt(indiaWfs[0].x, indiaWfs[0].z - 35), true);

  // Statue of Liberty stands on real dry Liberty Island (-5940, -8740) inside New York Harbor bay
  assert.equal(isWaterAt(-5940, -8740), false);
  assert.equal(isWaterAt(-5940, -8692), false);
  assert.ok(getTerrainHeight(-5940, -8740) > 1.5);
  assert.equal(isWaterAt(-6155, -8740), true);
  assert.equal(isWaterAt(-6042, -8740), true);
});

test('NationWarManager enforces fixed initial forces, 10s production-to-treasury growth, ally economy assimilation, branch assignment, and war defeat', () => {
  const mgr = new NationWarManager();
  const initialSnap = mgr.getSnapshot(0, 0);
  assert.equal(initialSnap.nations.length, 12);
  assert.equal(initialSnap.respawnNationId, 'tsukuba');

  // Cannot set unconquered foreign country as respawn capital yet
  assert.equal(mgr.setRespawnNation('france').ok, false);

  // Conquer Tsukuba: forces remain strictly <= initial fixed forces (no automatic inflation)
  mgr.conquerNation('tsukuba', true);
  const tsState = mgr.getState('tsukuba');
  const tsDef = getNationDef('tsukuba');
  assert.equal(tsState.status, 'player_controlled');
  assert.equal(tsState.army, tsDef.initialForces.army);
  assert.equal(tsState.navy, tsDef.initialForces.navy);
  assert.equal(tsState.air, tsDef.initialForces.air);

  // Exact 10-second production-to-treasury cycle: 5s does NOT credit yet, +5s (10s total) adds exact `production`
  const tsInitTreasury = tsState.treasury;
  const frInitTreasury = mgr.getState('france').treasury;
  const frProd = mgr.getState('france').production;
  mgr.stepSimulation(5.0);
  assert.equal(mgr.getState('tsukuba').treasury, tsInitTreasury);
  assert.equal(mgr.getState('france').treasury, frInitTreasury);
  mgr.stepSimulation(5.0);
  assert.equal(mgr.getState('tsukuba').treasury, tsInitTreasury + tsState.production);
  assert.equal(mgr.getState('france').treasury, frInitTreasury + frProd);

  const ecoBeforeAlly = mgr.getCoalitionEconomy();
  assert.equal(ecoBeforeAlly.treasury, tsDef.initialForces.treasury + tsState.production);
  assert.equal(ecoBeforeAlly.production, tsDef.initialForces.production);

  // Conquer France -> enters 'surrendered' state ready for ally recruitment & respawn
  mgr.conquerNation('france', false);
  assert.equal(mgr.getState('france').status, 'surrendered');
  assert.equal(mgr.setRespawnNation('france').ok, true);
  assert.equal(mgr.getRespawnNationId(), 'france');

  // Recruit France -> assimilates France's treasury & production into coalition
  const recruit = mgr.recruitSurrenderedNation('france');
  assert.equal(recruit.ok, true);
  assert.equal(mgr.getState('france').status, 'allied');
  const ecoAfterAlly = mgr.getCoalitionEconomy();
  assert.ok(ecoAfterAlly.treasury > ecoBeforeAlly.treasury);
  assert.ok(ecoAfterAlly.production > ecoBeforeAlly.production);

  // Deploy navy in France deducts BRANCH_DEPLOY_COST.navy.treasuryCost and rejects when broke
  const treasuryBeforeDeploy = ecoAfterAlly.treasury;
  const deployRes = mgr.deployBranch('france', 'navy');
  assert.equal(deployRes.ok, true);
  assert.equal(
    mgr.getCoalitionEconomy().treasury,
    treasuryBeforeDeploy - BRANCH_DEPLOY_COST.navy.treasuryCost,
  );
  // Drain treasury below cost and check rejection
  mgr.getState('tsukuba').treasury = 10;
  mgr.getState('france').treasury = 10;
  assert.equal(mgr.deployBranch('france', 'navy').ok, false);

  // Restore treasury and test per-branch assignment + dynamic alliances
  mgr.getState('tsukuba').treasury = 1200;
  mgr.getState('france').treasury = 1200;
  mgr.setBranchAssignment('army', { mode: 'attack_nation', nationId: 'italy' });
  mgr.setBranchAssignment('navy', { mode: 'defend_nation', nationId: 'france' });
  mgr.setBranchAssignment('air', { mode: 'escort_player' });
  const assigns = mgr.getBranchAssignments();
  assert.equal(assigns.army.mode, 'attack_nation');
  assert.equal(assigns.navy.mode, 'defend_nation');
  assert.equal(assigns.air.mode, 'escort_player');

  const warRes = mgr.declareWarAgainst('italy');
  assert.equal(warRes.ok, true);
  assert.equal(mgr.getState('italy').status, 'at_war');
  assert.ok(warRes.newAllies.length >= 1);

  mgr.stepSimulation(4.0);
  const warSnap = mgr.getSnapshot(0, 0);
  assert.ok(warSnap.frontlines.length >= 2);
  assert.ok(warSnap.history.length >= 2);

  // Defeat threshold triggers player_defeated & ceasefire when coalition treasury/military drops below threshold
  mgr.getState('tsukuba').treasury = 0;
  mgr.getState('france').treasury = 0;
  mgr.getState('tsukuba').production = 0;
  mgr.getState('france').production = 0;
  assert.ok(mgr.getCoalitionEconomy().treasury < MIN_WAR_TREASURY);
  const defeatToast = mgr.stepSimulation(4.0);
  assert.ok(defeatToast && defeatToast.includes('敗戦'));
  assert.equal(mgr.getWarOutcome(), 'player_defeated');

  // Verify military threshold constant too
  assert.ok(MIN_WAR_MILITARY >= 10);
});

test('buildTsukubaPopulationSpawns populates 20x dense crowds across all 12 nations with zero water spawns', () => {
  const spawns = buildTsukubaPopulationSpawns();
  const commanders = spawns.filter((s) => s.role === 'nation_commander');
  const regCitizens = spawns.filter((s) => s.role === 'regional_citizen');
  const regSoldiers = spawns.filter((s) => s.role === 'regional_soldier');

  assert.equal(commanders.length, 10);
  assert.ok(spawns.length >= 10000, `Expected 20x dense total NPCs >= 10000, got ${spawns.length}`);
  assert.ok(regCitizens.length >= 6000, `Expected >=6000 regional citizens, got ${regCitizens.length}`);
  assert.ok(regSoldiers.length >= 1800, `Expected >=1800 regional soldiers, got ${regSoldiers.length}`);
  for (const rn of REGIONAL_NATION_DEFS) {
    assert.ok(commanders.some((c) => c.nationId === rn.id), `Missing commander for ${rn.id}`);
  }
  for (const s of spawns) {
    assert.equal(isWaterAt(s.x, s.z), false, `NPC ${s.name} spawned in water at (${s.x}, ${s.z})`);
  }
});
