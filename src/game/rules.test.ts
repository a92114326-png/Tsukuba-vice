import test from 'node:test';
import assert from 'node:assert/strict';
import {
  advanceMissionIndex,
  AIRCRAFT_BOOST_MULTIPLIER,
  applyHeatReduction,
  BATTLESHIP_CANNON_SPECS,
  BOMBER_SPECS,
  canPlaceCityBuilding,
  clearTerrainPatches,
  CIVILIAN_SUPERSONIC_JET_BASE_SPEED,
  computeCameraRelativeMove,
  computeCameraRelativeVehicleControl,
  computeRelationshipStage,
  computeWantedLevel,
  DICTATORSHIP_START_X,
  FACILITIES,
  findAutoAimTarget,
  findNearestAircraftFuelPad,
  getAircraftBaseMaxSpeed,
  getAircraftEffectiveSpeed,
  getAnalyticalTerrainHeight,
  getBiomeAt,
  getDictatorshipResponseCaps,
  getEnemyFactionForPlayerSide,
  getTerrainHeight,
  getVehicleAirEffectiveSpeed,
  getVehicleMaxHp,
  getWantedResponseCaps,
  getWarCommandAnchors,
  GREAT_LAKE,
  hasLineOfSight3D,
  intersectRayAABBs3D,
  ISLANDS,
  isCivilianVehicle,
  isFlyingVehicleKind,
  isPlayerDisguisedInFactionVehicle,
  isWaterAt,
  registerTerrainPatch,
  resolveCircleVsAABBs,
  shouldAlertDictatorship,
  shouldAttackOnNationVisit,
  shouldTriggerAutoWar,
  shouldTriggerBaseIntrusionAlert,
  TSUKUBA_ORIGIN,
  webMercatorToLocal,
  WORLD_HALF_EXTENT,
} from './rules';
import { REGIONAL_NATION_DEFS } from './nationWarSystem';

test('webMercatorToLocal maps Tsukuba Station origin to (0, 0, 0)', () => {
  const local = webMercatorToLocal(
    TSUKUBA_ORIGIN.mercatorX,
    TSUKUBA_ORIGIN.mercatorY,
    TSUKUBA_ORIGIN.groundZ,
  );
  assert.ok(Math.abs(local.x) < 1e-6);
  assert.ok(Math.abs(local.y) < 1e-6);
  assert.ok(Math.abs(local.z) < 1e-6);
});

test('computeCameraRelativeMove moves straight along swiped camera forward direction', () => {
  const m0 = computeCameraRelativeMove(0, 1, 0);
  assert.ok(Math.abs(m0.dx) < 1e-6);
  assert.ok(m0.dz < -0.99);

  const mRight = computeCameraRelativeMove(0, 1, -Math.PI / 2);
  assert.ok(mRight.dx > 0.99);
  assert.ok(Math.abs(mRight.dz) < 1e-6);

  const mBack = computeCameraRelativeMove(0, 1, Math.PI);
  assert.ok(Math.abs(mBack.dx) < 1e-6);
  assert.ok(mBack.dz > 0.99);
});

test('computeCameraRelativeVehicleControl steers vehicle toward swiped camera front', () => {
  const ctrl = computeCameraRelativeVehicleControl(0, 1, 0, -Math.PI / 2, 40, 10, 4.6, 0.2);
  assert.equal(ctrl.targetYaw, -Math.PI / 2);
  assert.ok(ctrl.yaw < 0, 'Vehicle should steer toward swiped right (-PI/2) camera front');
  assert.ok(ctrl.speed > 10, 'Vehicle should accelerate toward swiped camera front');
});

test('resolveCircleVsAABBs prevents walking through Tsukuba buildings and allows sliding', () => {
  const buildings = [
    { id: 'b1', minX: -5, maxX: 5, minZ: -5, maxZ: 5, height: 20, source: 'i3s' as const },
  ];
  const res = resolveCircleVsAABBs(0, 4.6, 0.8, buildings);
  assert.equal(res.collided, true);
  assert.ok(res.z >= 5.79, `Expected player pushed outside z=5.8, got ${res.z}`);
});

test('findAutoAimTarget locks onto nearest hostile target in sightline', () => {
  const target = findAutoAimTarget(
    0,
    0,
    0,
    -1,
    [
      { id: 'civ', name: 'Civilian', x: 0, y: 1, z: -10, isHostile: false, hp: 50 },
      { id: 'cop', name: 'Police', x: 4, y: 1, z: -15, isHostile: true, hp: 80 },
      { id: 'dead', name: 'DeadCop', x: 0, y: 1, z: -4, isHostile: true, hp: 0 },
    ],
    60,
  );
  assert.ok(target !== null);
  assert.equal(target.id, 'cop');
});

test('relationship 4-stage thresholds match GTA6 progression', () => {
  assert.equal(computeRelationshipStage(10), 'Running on Empty');
  assert.equal(computeRelationshipStage(40), 'Not So Hot');
  assert.equal(computeRelationshipStage(65), 'Crazy in Love');
  assert.equal(computeRelationshipStage(90), 'Hot Together');
});

test('wanted level scales 0 to 6 stars and heat clears on outfit/vehicle change', () => {
  assert.equal(computeWantedLevel(0), 0);
  assert.equal(computeWantedLevel(50), 2);
  assert.equal(computeWantedLevel(500), 6);

  const afterOutfit = applyHeatReduction(
    { faceRecognized: true, outfitAlert: true, vehiclePlateKnown: true, witnesses: 3 },
    200,
    'change_outfit',
  );
  assert.equal(afterOutfit.heat.faceRecognized, false);
  assert.equal(afterOutfit.heat.outfitAlert, false);
  assert.ok(afterOutfit.crimeScore < 100);

  const afterVehicle = applyHeatReduction(afterOutfit.heat, afterOutfit.crimeScore, 'swap_vehicle');
  assert.equal(afterVehicle.heat.vehiclePlateKnown, false);
});

test('guided mission progression advances step-by-step', () => {
  let idx = 0;
  idx = advanceMissionIndex(idx, 'robbed_tx_mart');
  assert.equal(idx, 1);
  idx = advanceMissionIndex(idx, 'changed_outfit_safehouse');
  assert.equal(idx, 2);
  idx = advanceMissionIndex(idx, 'cracked_bank_vault');
  assert.equal(idx, 3);
  idx = advanceMissionIndex(idx, 'boarded_military_aircraft');
  assert.equal(idx, 4);
});

test('canPlaceCityBuilding keeps roads, Hyakuri Air Base, and existing buildings clear while filling open lots', () => {
  const existing = [{ id: 'b1', minX: 65, maxX: 85, minZ: 65, maxZ: 85, height: 25, source: 'i3s' as const }];
  assert.equal(canPlaceCityBuilding(550, -360, 8, 8, FACILITIES, existing), false);
  assert.equal(canPlaceCityBuilding(0, 100, 8, 8, FACILITIES, existing), false);
  assert.equal(canPlaceCityBuilding(75, 75, 8, 8, FACILITIES, existing), false);
  assert.equal(canPlaceCityBuilding(-95, -95, 8, 8, FACILITIES, existing), true);
});

test('two-nation world includes expanded Tsukuba, >1000m sea, 3 islands with gas station, Dictatorship, Forest & Great Lake', () => {
  assert.ok(WORLD_HALF_EXTENT >= 5400);
  assert.ok(DICTATORSHIP_START_X - 1106 >= 1000, 'Sea crossing should exceed 1000m');

  assert.equal(getTerrainHeight(0, 0), 0);
  assert.equal(getTerrainHeight(550, -360), 0);
  assert.ok(getTerrainHeight(-560, 420) > 0.5);

  assert.equal(getBiomeAt(-1600, 200), 'desert');
  assert.equal(getBiomeAt(1500, 0), 'ocean');
  assert.equal(isWaterAt(1500, 0), true);

  assert.ok(ISLANDS.length >= 16, `Expected many islands >= 16, got ${ISLANDS.length}`);
  assert.ok(ISLANDS[0].radius > ISLANDS[1].radius && ISLANDS[1].radius > ISLANDS[2].radius);
  for (const isl of ISLANDS) {
    assert.equal(getBiomeAt(isl.x, isl.z), 'island');
    assert.equal(isWaterAt(isl.x, isl.z), false);
    assert.ok(getTerrainHeight(isl.x, isl.z) >= 10);

    // Every island has a flat aircraft refueling pad and resolves via findNearestAircraftFuelPad
    assert.equal(getBiomeAt(isl.fuelPadX, isl.fuelPadZ), 'island');
    const padH = getTerrainHeight(isl.fuelPadX, isl.fuelPadZ);
    assert.ok(
      Math.abs(padH - isl.fuelPadElevation) < 0.05,
      `Expected flat fuel pad at ${isl.id}, got ${padH} vs ${isl.fuelPadElevation}`,
    );
    assert.equal(findNearestAircraftFuelPad(isl.fuelPadX + 12, isl.fuelPadZ - 8, 40)?.id, isl.id);

    // Clear separation from all 10 regional nations
    for (const rn of REGIONAL_NATION_DEFS) {
      const distToNation = Math.hypot(isl.x - rn.centerX, isl.z - rn.centerZ);
      assert.ok(
        distToNation > rn.landRadius + isl.radius + 300,
        `Island ${isl.id} too close to ${rn.id}: ${distToNation}`,
      );
    }
  }
  assert.equal(findNearestAircraftFuelPad(0, 0, 40), null);

  // Foreign Dictatorship continent biomes
  assert.equal(getBiomeAt(3300, 0), 'dictatorship');
  assert.equal(getBiomeAt(3780, -980), 'dictator_base');
  assert.equal(getBiomeAt(4500, 600), 'dictator_forest');
  assert.equal(getBiomeAt(GREAT_LAKE.x, GREAT_LAKE.z), 'dictator_lake');
  assert.equal(isWaterAt(GREAT_LAKE.x, GREAT_LAKE.z), true);

  // Required facilities registered
  assert.ok(FACILITIES.some((f) => f.id === 'island_gas_station' && f.kind === 'gas_station'));
  const palace = FACILITIES.find((f) => f.kind === 'dictator_palace');
  assert.ok(palace && palace.enterable && palace.interiorId === 'dictator_palace');
  assert.ok(FACILITIES.some((f) => f.kind === 'dictator_base'));
  assert.ok(FACILITIES.some((f) => f.kind === 'dictator_port'));
});

test('vehicle durability, scaled wanted response, faction disguise, and toggleable auto-war behave properly', () => {
  assert.ok(getVehicleMaxHp('aircraft_carrier') > getVehicleMaxHp('battleship'));
  assert.ok(getVehicleMaxHp('battleship') > getVehicleMaxHp('bomber'));
  assert.ok(getVehicleMaxHp('bomber') > getVehicleMaxHp('police_car'));

  // Scaled & reduced police/JSDF swarming
  const star1 = getWantedResponseCaps(1);
  const star5 = getWantedResponseCaps(5);
  assert.equal(star1.maxFootHostiles <= 4 && star1.maxGroundCars === 1 && star1.maxHelis === 0, true);
  assert.ok(star5.maxFootHostiles > star1.maxFootHostiles && star5.maxJets >= 1 && star5.maxShips >= 1);

  // Disguise stealth in uncompromised Tsukuba Police / JSDF / JMSDF vehicle
  assert.equal(isPlayerDisguisedInFactionVehicle('police_car', 'tsukuba', false), true);
  assert.equal(isPlayerDisguisedInFactionVehicle('jmsdf_ship', 'tsukuba', false), true);
  assert.equal(isPlayerDisguisedInFactionVehicle('police_car', 'tsukuba', true), false);
  assert.equal(isPlayerDisguisedInFactionVehicle('sedan', 'neutral', false), false);

  // Auto-war toggle check & nation-ownership guard (crimes/attacks never start war when not head of state)
  assert.equal(shouldTriggerAutoWar(true, 'fighter_jet', 'tsukuba', 'dictatorship', true), true);
  assert.equal(shouldTriggerAutoWar(true, 'fighter_jet', 'tsukuba', 'dictatorship', false), false);
  assert.equal(shouldTriggerAutoWar(false, 'fighter_jet', 'tsukuba', 'dictatorship', true), false);
  assert.equal(shouldTriggerAutoWar(true, 'sports', 'neutral', 'dictatorship', true), false);

  // Bomber power & 50m / 200dmg bomb blast check
  assert.equal(BOMBER_SPECS.bombRadius, 50);
  assert.equal(BOMBER_SPECS.bombHumanDamage, 200);
  assert.ok(getVehicleMaxHp('bomber') >= 1400);
  assert.ok(BOMBER_SPECS.bombVehicleDamage >= 250);

  // Battleship main battery = 1.5x Bomber blast radius, anti-personnel & anti-vehicle power
  assert.equal(BATTLESHIP_CANNON_SPECS.shellRadius, BOMBER_SPECS.bombRadius * 1.5);
  assert.equal(BATTLESHIP_CANNON_SPECS.shellHumanDamage, BOMBER_SPECS.bombHumanDamage * 1.5);
  assert.equal(BATTLESHIP_CANNON_SPECS.shellVehicleDamage, BOMBER_SPECS.bombVehicleDamage * 1.5);
  assert.ok(BATTLESHIP_CANNON_SPECS.aimRange >= 300);

  // Expanded Dictatorship 840m x 560m base footprint + military retaliation until Dictator falls
  assert.equal(getBiomeAt(3400, -980), 'dictator_base');
  assert.equal(getBiomeAt(4120, -760), 'dictator_base');
  assert.equal(shouldAlertDictatorship('dictatorship', false), true);
  assert.equal(shouldAlertDictatorship('dictatorship', true), false);
  assert.equal(shouldAlertDictatorship('tsukuba', false), false);

  const retaliationLand = getDictatorshipResponseCaps(true, false, 3500, false, 'dictatorship', 'arcadia');
  assert.equal(retaliationLand.active, true);
  assert.ok(retaliationLand.maxJets >= 2 && retaliationLand.maxHelis >= 2 && retaliationLand.maxCombatCars >= 2);
  // No dictatorship troops spawn on uninhabited islands or neutral nations!
  assert.equal(getDictatorshipResponseCaps(true, false, -500, false, 'island', null).active, false);
  assert.equal(getDictatorshipResponseCaps(true, false, 8000, false, 'regional_city', 'france').active, false);
  const retaliationAfterConquest = getDictatorshipResponseCaps(true, true, 3500, false);
  assert.equal(retaliationAfterConquest.active, false);
  assert.equal(retaliationAfterConquest.maxJets, 0);

  // Dual-course war routing (JSDF takeover vs Dictatorship takeover)
  assert.equal(getEnemyFactionForPlayerSide('tsukuba'), 'dictatorship');
  assert.equal(getEnemyFactionForPlayerSide('dictatorship'), 'tsukuba');
  const jsdfAnchors = getWarCommandAnchors('tsukuba');
  assert.equal(jsdfAnchors.enemyFaction, 'dictatorship');
  assert.ok(jsdfAnchors.enemyLandX >= 3000 && jsdfAnchors.homeLandX === 550);
  const dictAnchors = getWarCommandAnchors('dictatorship');
  assert.equal(dictAnchors.enemyFaction, 'tsukuba');
  assert.ok(dictAnchors.enemyLandX < 1000 && dictAnchors.homeLandX >= 3000);
});

test('flying vehicles get exact 6x speed boost while ground and sea vehicles do not', () => {
  assert.equal(AIRCRAFT_BOOST_MULTIPLIER, 6);

  assert.equal(isFlyingVehicleKind('fighter_jet'), true);
  assert.equal(isFlyingVehicleKind('bomber'), true);
  assert.equal(isFlyingVehicleKind('helicopter'), true);
  assert.equal(isFlyingVehicleKind('sports'), false);
  assert.equal(isFlyingVehicleKind('battleship'), false);

  assert.equal(
    getAircraftEffectiveSpeed('fighter_jet', true),
    getAircraftBaseMaxSpeed('fighter_jet') * 6,
  );
  assert.equal(
    getAircraftEffectiveSpeed('bomber', true),
    getAircraftBaseMaxSpeed('bomber') * 6,
  );
  assert.equal(
    getAircraftEffectiveSpeed('helicopter', true),
    getAircraftBaseMaxSpeed('helicopter') * 6,
  );
  assert.equal(getAircraftEffectiveSpeed('fighter_jet', false), 125);
  assert.equal(getAircraftEffectiveSpeed('sports', true), 0);
});

test('civilian supersonic jet speed, peaceful country visits in civilian vehicles, and per-country alert isolation', () => {
  assert.equal(CIVILIAN_SUPERSONIC_JET_BASE_SPEED, 190);
  assert.equal(getVehicleAirEffectiveSpeed('fighter_jet', 'neutral', false), 190);
  assert.equal(getVehicleAirEffectiveSpeed('fighter_jet', 'neutral', true), 1140);
  assert.equal(getVehicleAirEffectiveSpeed('fighter_jet', 'tsukuba', false), 125);

  assert.equal(isCivilianVehicle('sports', 'neutral'), true);
  assert.equal(isCivilianVehicle('fighter_jet', 'neutral'), true);
  assert.equal(isCivilianVehicle('police_car', 'tsukuba'), false);
  assert.equal(isCivilianVehicle('fighter_jet', 'dictatorship'), false);
  assert.equal(isCivilianVehicle(null, undefined), false);

  // Visiting any neutral/non-war country in a civilian vehicle must never provoke gunfire or intrusion alerts
  assert.equal(shouldAttackOnNationVisit(false, false, true), false);
  assert.equal(shouldAttackOnNationVisit(false, true, true), false);
  assert.equal(shouldAttackOnNationVisit(true, false, true), true);
  assert.equal(shouldAttackOnNationVisit(false, true, false), true);
  assert.equal(shouldTriggerBaseIntrusionAlert(false, false, false, true), false);
  assert.equal(shouldTriggerBaseIntrusionAlert(false, false, false, false), true);

  // Attacking any world country (e.g. France/Italy) must NEVER trigger Arcadia Empire intercept alerts
  assert.equal(shouldAlertDictatorship('dictatorship', false, 'france'), false);
  assert.equal(shouldAlertDictatorship('dictatorship', false, 'italy'), false);
  assert.equal(shouldAlertDictatorship('dictatorship', false, 'arcadia'), true);
  assert.equal(shouldAlertDictatorship('dictatorship', false), true);
  assert.equal(shouldAlertDictatorship('dictatorship', true, 'arcadia'), false);
});

test('Liberty Island terrain forms flat 4.2m seawall plateau matching mesh geometry', () => {
  const libertyCenterH = getAnalyticalTerrainHeight(-5940, -8740);
  const libertyRimH = getAnalyticalTerrainHeight(-5940 + 68, -8740);
  assert.ok(Math.abs(libertyCenterH - 4.2) < 0.05, `Expected 4.2m center plateau, got ${libertyCenterH}`);
  assert.ok(Math.abs(libertyRimH - 4.2) < 0.05, `Expected 4.2m rim plateau, got ${libertyRimH}`);
});

test('terrain heightfield patch matches exact mesh triangle interpolation and clears cleanly', () => {
  try {
    clearTerrainPatches();
    registerTerrainPatch({
      id: 'test_patch',
      minX: 0,
      maxX: 10,
      minZ: 0,
      maxZ: 10,
      segsX: 1,
      segsZ: 1,
      heights: new Float32Array([0, 4, 2, 10]),
      priority: 5,
    });
    assert.ok(Math.abs(getTerrainHeight(0, 0) - 0) < 1e-6);
    assert.ok(Math.abs(getTerrainHeight(10, 0) - 4) < 1e-6);
    assert.ok(Math.abs(getTerrainHeight(0, 10) - 2) < 1e-6);
    assert.ok(Math.abs(getTerrainHeight(10, 10) - 10) < 1e-6);
    // Midpoint (5, 5) sits on diagonal (1,0)-(0,1) -> 0.5*4 + 0.5*2 = 3.0
    assert.ok(Math.abs(getTerrainHeight(5, 5) - 3) < 1e-6);
  } finally {
    clearTerrainPatches();
  }
});

test('intersectRayAABBs3D and hasLineOfSight3D block gunfire and camera rays against solid cover and walls', () => {
  const cover = [
    { id: 'waist_box', minX: -2, maxX: 2, minZ: 4, maxZ: 6, height: 1.3, source: 'interior' as const },
    { id: 'tall_wall', minX: 5, maxX: 7, minZ: -4, maxZ: 4, height: 4.8, source: 'interior' as const },
  ];
  // Low shot at y=0.8 hits waist_box at z=4 (distance=4 from z=0)
  const hitWaist = intersectRayAABBs3D(0, 0.8, 0, 0, 0, 1, 20, cover);
  assert.ok(hitWaist !== null && hitWaist.collider.id === 'waist_box');
  assert.ok(Math.abs(hitWaist.dist - 4) < 1e-5);
  assert.equal(hasLineOfSight3D(0, 0.8, 0, 0, 0.8, 10, cover), false);

  // High shot at y=1.8 clears waist_box (height=1.3) cleanly!
  assert.equal(hasLineOfSight3D(0, 1.8, 0, 0, 1.8, 10, cover), true);

  // Tall wall blocks shot along +X
  assert.equal(hasLineOfSight3D(0, 2.0, 0, 10, 2.0, 0, cover), false);
});


