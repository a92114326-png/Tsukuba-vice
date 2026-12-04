export type GameScreenState = 'title' | 'playing' | 'paused' | 'gameover';

export type GameMode = 'story' | 'open_world';

export type ProtagonistId = 'kotaro' | 'yuri';

export type CastRoleId = 'kotaro' | 'yuri' | 'kujo' | 'kiryu' | 'mochizuki';

export interface StoryCastProfile {
  id: CastRoleId;
  name: string;
  codename: string;
  relationLabel: string;
  tintHex: number;
  accentColor: string;
  bio: string;
}

export type CutsceneEmotion = 'calm' | 'urgent' | 'suspicious' | 'determined' | 'shocked';
export type CutsceneGesture = 'point' | 'salute' | 'radio' | 'brace' | 'confront';

export type CutscenePresence = 'in_person' | 'radio';

export interface StoryDialogueLine {
  speakerId: CastRoleId;
  listenerId: CastRoleId;
  presence: CutscenePresence;
  emotion: CutsceneEmotion;
  gesture: CutsceneGesture;
  text: string;
}

export interface CutsceneSnapshot {
  active: boolean;
  phase: 'intro' | 'outro';
  missionId: string;
  operationCode: string;
  missionTitle: string;
  actTitle: string;
  lines: StoryDialogueLine[];
  lineIndex: number;
}

export type RelationshipStage =
  | 'Hot Together'
  | 'Crazy in Love'
  | 'Not So Hot'
  | 'Running on Empty';

export type WeatherMode = 'clear' | 'sunset' | 'night_rain' | 'foggy_dawn';

export type BiomeType =
  | 'city'
  | 'desert'
  | 'beach'
  | 'ocean'
  | 'island'
  | 'airbase'
  | 'dictatorship'
  | 'dictator_base'
  | 'dictator_forest'
  | 'dictator_lake'
  | 'regional_city'
  | 'regional_nature';

export type NationId =
  | 'tsukuba'
  | 'arcadia'
  | 'usa'
  | 'france'
  | 'italy'
  | 'china'
  | 'egypt'
  | 'uk'
  | 'germany'
  | 'india'
  | 'brazil'
  | 'australia';

export type NationNatureType =
  | 'research_hills'
  | 'imperial_volcanic'
  | 'canyon_mesa'
  | 'monsoon_peaks'
  | 'alpine_meadow'
  | 'highland_cliffs'
  | 'alpine_forest'
  | 'mediterranean_olive'
  | 'karst_gorges'
  | 'amazon_rainforest'
  | 'sahara_dunes'
  | 'outback_coral';

export type NationUrbanSpecialty =
  | 'tech_campus'
  | 'imperial_citadel'
  | 'liberty_skyline'
  | 'taj_palace'
  | 'eiffel_paris'
  | 'big_ben_bridge'
  | 'brandenburg_castle'
  | 'pisa_colosseum'
  | 'forbidden_shanghai'
  | 'rio_christ'
  | 'giza_pyramids'
  | 'sydney_opera';

export type NationTerrainFeature =
  | 'tech_hills'
  | 'imperial_citadel_plains'
  | 'grand_canyon'
  | 'seine_vineyards'
  | 'tuscany_canals'
  | 'yellow_gorges'
  | 'sahara_nile'
  | 'thames_highlands'
  | 'bavarian_alps'
  | 'himalayan_ganges'
  | 'amazon_falls'
  | 'outback_uluru';

export type NationArchStyle =
  | 'tech_modern'
  | 'imperial_gold'
  | 'manhattan_deco'
  | 'haussmann_stone'
  | 'italian_terracotta'
  | 'chinese_imperial'
  | 'egyptian_sandstone'
  | 'london_brick'
  | 'bavarian_timber'
  | 'mughal_marble'
  | 'rio_modern'
  | 'coral_resort';

export type NationCityLayout =
  | 'central_grid'
  | 'imperial_grid'
  | 'boulevard_park'
  | 'canyon_river'
  | 'radial_moat'
  | 'waterfront_arc'
  | 'industrial_grid'
  | 'shrine_axis'
  | 'twin_canal'
  | 'delta_fan'
  | 'coastal_strip'
  | 'lagoon_ring';

export type NationStatus =
  | 'player_controlled'
  | 'allied'
  | 'surrendered'
  | 'at_war'
  | 'enemy_ally'
  | 'neutral';

export type MilitaryBranch = 'army' | 'navy' | 'air';

export type MilitaryAssignment =
  | { mode: 'escort_player' }
  | { mode: 'defend_nation'; nationId: NationId }
  | { mode: 'attack_nation'; nationId: NationId };

export type WarOutcome = 'ongoing' | 'player_victorious' | 'player_defeated';

export interface NationDef {
  id: NationId;
  jpName: string;
  capitalName: string;
  baseName: string;
  battleshipNames: [string, string];
  carrierName: string;
  escortName: string;
  leaderName: string;
  color: string;
  colorHex: number;
  centerX: number;
  centerZ: number;
  landRadius: number;
  baseX: number;
  baseZ: number;
  harborX: number;
  harborZ: number;
  respawnX: number;
  respawnZ: number;
  natureType: NationNatureType;
  urbanSpecialty: NationUrbanSpecialty;
  terrainFeature: NationTerrainFeature;
  archStyle: NationArchStyle;
  cityLayout: NationCityLayout;
  towerName: string;
  towerHeight: number;
  trainName: string;
  trainColorHex: number;
  highwayName: string;
  initialForces: {
    army: number;
    navy: number;
    air: number;
    territorySqKm: number;
    treasury: number;
    production: number;
  };
}

export interface NationRuntimeState {
  id: NationId;
  jpName: string;
  capitalName: string;
  baseName: string;
  color: string;
  status: NationStatus;
  centerX: number;
  centerZ: number;
  leaderName: string;
  leaderAlive: boolean;
  leaderHp: number;
  leaderMaxHp: number;
  leaderDistMeters: number;
  army: number;
  navy: number;
  air: number;
  treasury: number;
  maxTreasury: number;
  production: number;
  territorySqKm: number;
  territoryPct: number;
  alliedWith: NationId[];
  conquered: boolean;
  isRespawnCapital: boolean;
}

export interface WarFrontlineEvent {
  id: string;
  fromNationId: NationId;
  toNationId: NationId;
  fromX: number;
  fromZ: number;
  toX: number;
  toZ: number;
  intensity: number;
  attackerSide: 'player' | 'enemy';
  label: string;
}

export interface WarHistoryPoint {
  tick: number;
  label: string;
  playerPct: number;
  enemyPct: number;
  neutralPct: number;
  playerPower: number;
  enemyPower: number;
}

export interface WarDashboardSnapshot {
  nations: NationRuntimeState[];
  frontlines: WarFrontlineEvent[];
  history: WarHistoryPoint[];
  activeTargetNationId: NationId | null;
  respawnNationId: NationId;
  playerCoalitionForce: { army: number; navy: number; air: number };
  enemyCoalitionForce: { army: number; navy: number; air: number };
  playerCoalitionTreasury: number;
  playerCoalitionProduction: number;
  enemyCoalitionTreasury: number;
  enemyCoalitionProduction: number;
  defeatThresholds: { minMilitary: number; minTreasury: number };
  warOutcome: WarOutcome;
  branchAssignments: Record<MilitaryBranch, MilitaryAssignment>;
  diplomaticLog: string[];
  worldExtentMeters: number;
}

export type WildlifeSpecies =
  | 'camel'
  | 'shark'
  | 'fish'
  | 'deer'
  | 'boar'
  | 'bear'
  | 'rabbit'
  | 'fox';

export type VehicleKind =
  | 'sedan'
  | 'sports'
  | 'police_car'
  | 'desert_buggy'
  | 'helicopter'
  | 'fighter_jet'
  | 'bomber'
  | 'speedboat'
  | 'jmsdf_ship'
  | 'battleship'
  | 'aircraft_carrier';

export type FactionId = 'tsukuba' | 'dictatorship' | 'player_nation' | 'neutral';

export type WeaponId = 'knife' | 'pistol' | 'smg' | 'assault_rifle' | 'rail_carbine' | 'rpg';

export interface WeaponDef {
  id: WeaponId;
  name: string;
  jpName: string;
  slotType: 'melee' | 'sidearm' | 'heavy';
  damage: number;
  fireInterval: number; // seconds between shots
  range: number;
  spread: number;
  color: string;
}

export type FacilityKind =
  | 'safehouse'
  | 'convenience_store'
  | 'bank'
  | 'police_hq'
  | 'jsdf_base'
  | 'gym_ramen'
  | 'gas_station'
  | 'marina'
  | 'jmsdf_naval_base'
  | 'dictator_palace'
  | 'dictator_base'
  | 'dictator_port';

export interface FacilityDef {
  id: string;
  kind: FacilityKind;
  name: string;
  jpName: string;
  x: number;
  z: number;
  doorX: number;
  doorZ: number;
  enterable: boolean;
  interiorId?: string;
  accentColor: string;
  description: string;
}

export interface BuildingCollider {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  height: number;
  source: 'i3s' | 'facility' | 'interior';
}

export interface HeatProfile {
  faceRecognized: boolean;
  outfitAlert: boolean;
  vehiclePlateKnown: boolean;
  witnesses: number;
}

export interface LifestyleStats {
  stamina: number; // 0-100
  strength: number; // 0-100
  physique: 'Lean' | 'Athletic' | 'Heavyweight';
  hunger: number; // 0-100
}

export interface ProtagonistProfile {
  id: ProtagonistId;
  name: string;
  codename: string;
  backstory: string;
  transformName: string;
  transformDesc: string;
  focusName: string;
  hp: number;
  maxHp: number;
  focus: number; // 0-100
  transformEnergy: number; // 0-100
  isTransformed: boolean;
  outfitIndex: number;
  outfitName: string;
  lifestyle: LifestyleStats;
}

export type MissionObjectiveKind =
  | 'rob_store'
  | 'change_outfit'
  | 'crack_vault'
  | 'board_aircraft'
  | 'secure_intel'
  | 'sabotage_site'
  | 'conquer_or_secure'
  | 'defeat_dictator'
  | 'world_hegemony';

export type ArenaEncounterType = 'maze_chase' | 'cover_shootout' | 'duel_1v1';
export type ArenaEnemyArchetype = 'rifleman' | 'flanker' | 'heavy_suppressor';
export type DuelMoveKind = 'light' | 'heavy' | 'guard' | 'dodge';

export interface ArenaHudState {
  encounterType: ArenaEncounterType;
  title: string;
  objectiveText: string;
  maze?: {
    hasKeycard: boolean;
    keysCollected: number;
    totalKeys: number;
    breakersActivated: number;
    totalBreakers: number;
    terminalUnlocked: boolean;
    stalkerState: 'patrol' | 'chase' | 'search' | 'stunned';
    stalkerDistanceMeters: number;
  };
  cover?: {
    enemiesRemaining: number;
    totalEnemies: number;
    reticleTargetName?: string | null;
    reticleTargetHp?: number | null;
    reticleTargetMaxHp?: number | null;
    hitmarkerActive?: boolean;
    isCrouching?: boolean;
    inCoverProtected?: boolean;
  };
  duel?: {
    bossName: string;
    bossTitle: string;
    bossHp: number;
    bossMaxHp: number;
    bossGuard: number;
    bossState: 'idle' | 'approach' | 'windup' | 'active' | 'recovery' | 'staggered';
    bossTelegraphText: string | null;
    playerHp: number;
    playerMaxHp: number;
    playerGuard: number;
    playerStamina: number;
    playerAction: 'idle' | 'light' | 'heavy' | 'guard' | 'dodge' | 'hitstun';
    bannerText: string | null;
  };
}

export interface MissionDef {
  id: string;
  stepNumber: number;
  actNumber: 1 | 2 | 3 | 4;
  actTitle: string;
  operationCode: string;
  nationId: NationId | 'ocean';
  objectiveKind: MissionObjectiveKind;
  arenaEncounter?: ArenaEncounterType;
  arenaVariant?: string;
  title: string;
  instruction: string;
  briefingSpeaker: string;
  briefingLine: string;
  debriefLine: string;
  targetX: number;
  targetZ: number;
  targetLabel: string;
  rewardCash: number;
}

export interface SnsPost {
  id: string;
  author: string;
  handle: string;
  timeAgo: string;
  content: string;
  likes: number;
  tag: string;
}

export interface MinimapBlip {
  x: number;
  z: number;
  kind:
    | 'police'
    | 'jsdf'
    | 'dictatorship'
    | 'civilian'
    | 'vehicle'
    | 'heli'
    | 'jet'
    | 'bomber'
    | 'boat'
    | 'warship'
    | 'shark'
    | 'wildlife'
    | 'island'
    | 'facility'
    | 'loot'
    | 'partner'
    | 'mission';
  color: string;
  label?: string;
}

export interface NearbyActionPrompt {
  kind:
    | 'enter_building'
    | 'exit_building'
    | 'enter_vehicle'
    | 'rob_store'
    | 'crack_vault'
    | 'change_outfit'
    | 'sleep_safehouse'
    | 'eat_ramen'
    | 'train_gym'
    | 'refuel'
    | 'trunk'
    | 'mission_objective';
  label: string;
  subLabel?: string;
  targetId?: string;
}

export type ForceCommandOrder = 'attack_tsukuba' | 'escort_player' | 'defend_empire';

export type ControlledNationSide = 'none' | 'dictatorship' | 'tsukuba';

export interface NationWarSnapshot {
  warActive: boolean;
  autoWarEnabled: boolean;
  playerOwnsNation: boolean;
  controlledSide: ControlledNationSide;
  dictatorshipAlerted: boolean;
  alertedNationIds: NationId[];
  commandOrder: ForceCommandOrder;
  branchAssignments: Record<MilitaryBranch, MilitaryAssignment>;
  dictatorAlive: boolean;
  dictatorHp: number;
  dictatorMaxHp: number;
  dictatorDistMeters: number;
  jsdfCommanderAlive: boolean;
  jsdfCommanderHp: number;
  jsdfCommanderMaxHp: number;
  jsdfCommanderDistMeters: number;
  playerArmyCount: number;
  playerNavyCount: number;
  playerAirCount: number;
  tsukubaForcesCount: number;
  dictatorshipForcesCount: number;
  dashboard: WarDashboardSnapshot;
}

export interface GameHudSnapshot {
  screen: GameScreenState;
  gameMode: GameMode;
  storyCompleted: boolean;
  cutscene: CutsceneSnapshot | null;
  activeId: ProtagonistId;
  protagonists: Record<ProtagonistId, ProtagonistProfile>;
  sharedCash: number;
  relationshipScore: number;
  relationshipStage: RelationshipStage;
  wantedStars: number;
  crimeScore: number;
  heat: HeatProfile;
  weather: WeatherMode;
  timeOfDay: number; // 0..24 hours
  biome: BiomeType;
  currentNationName: string;
  isSwimming: boolean;
  disguisedInFactionVehicle: boolean;
  equippedWeapon: WeaponId;
  carriedWeapons: WeaponId[];
  trunkWeapons: WeaponId[];
  ammo: Record<WeaponId, number>;
  inVehicle: {
    active: boolean;
    kind: VehicleKind | null;
    name: string;
    speedKmh: number;
    fuel: number;
    altitude: number;
    plate: string;
    hp: number;
    maxHp: number;
    faction: FactionId;
    boostActive: boolean;
    boostGauge: number;
    boostMultiplier: number;
  };
  insideBuilding: {
    active: boolean;
    facilityId: string | null;
    facilityName: string;
    kind: FacilityKind | null;
  };
  focusActive: boolean;
  isCrouching: boolean;
  manualAimOnly: boolean;
  autoAimTargetName: string | null;
  arenaHud: ArenaHudState | null;
  currentMission: MissionDef;
  completedMissionCount: number;
  nearbyPrompt: NearbyActionPrompt | null;
  playerPos: { x: number; y: number; z: number; yaw: number };
  cameraYaw: number;
  minimapBlips: MinimapBlip[];
  snsPosts: SnsPost[];
  toastMessage: string | null;
  i3sStatus: { loadedNodes: number; buildingsCount: number; loading: boolean };
  warState: NationWarSnapshot;
  stats: {
    kills: number;
    heistsCompleted: number;
    lootCollected: number;
    playTimeSeconds: number;
  };
}
