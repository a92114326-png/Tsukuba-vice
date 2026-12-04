import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { soundFX } from './audio';
import { loadTsukubaI3SCity } from './i3sLoader';
import {
  AnimatedTrainRef,
  CharacterModelRefs,
  createAsphaltTexture,
  createBiomeDenseStructures,
  createCharacterModel,
  createClusteredTreeCrownGeometry,
  createDenseDictatorshipInfill,
  createDenseTsukubaInfill,
  createDrapedRoadStrip,
  createEncounterArena3D,
  createFacilityExterior,
  createInteriorRoom,
  createRegionalNationsEnvironment,
  createSkyDomeAndClouds,
  createTerrainAndOcean,
  createTsukubaAndArcadiaUrbanLandmarks,
  createUrbanIntersectionsAndSignals,
  createVehicleModel,
  createWildlifeModel,
  EncounterArena3DRefs,
  SkyDomeRefs,
  TrafficSignalSystemRef,
  VehicleModelRefs,
  VehicleSignSpec,
  WildlifeModelRefs,
} from './proceduralModels';
import {
  buildTsukubaPopulationSpawns,
  buildWildlifeSpawns,
  NpcSpawnBlueprint,
  rollNpcLootDrops,
} from './npcSpawner';
import {
  findAnyNationAt,
  findIntrudedRegionalBase,
  getNationDef,
  NationWarManager,
  REGIONAL_NATION_DEFS,
} from './nationWarSystem';
import { QuestEventType, QuestManager } from './questManager';
import {
  ActiveArenaSim,
  ARENA_ORIGIN_X,
  ARENA_ORIGIN_Z,
  buildArenaHudState,
  CoverVariant,
  createCoverShootoutArena,
  createDuel1v1Arena,
  createMazeChaseArena,
  DuelVariant,
  interactMazeNode,
  isPlayerProtectedByCover,
  MazeVariant,
  resolveCoverKnifeSlash,
  resolveCoverShotRay,
  respawnPlayerInCoverShootout,
  stepCoverEnemies,
  stepDuel1v1,
  stepMazeStalker,
  triggerPlayerDuelMove,
} from './interiorArenas';
import {
  AimTargetCandidate,
  AIRCRAFT_BOOST_MULTIPLIER,
  applyHeatReduction,
  BATTLESHIP_CANNON_SPECS,
  BOMBER_SPECS,
  clearTerrainPatches,
  ColliderSpatialGrid,
  computeCameraRelativeMove,
  computeCameraRelativeVehicleControl,
  computeRelationshipStage,
  computeWantedLevel,
  DICTATORSHIP_START_X,
  FACILITIES,
  findAutoAimTarget,
  findNearestAircraftFuelPad,
  getBiomeAt,
  getDictatorshipResponseCaps,
  getEnemyFactionForPlayerSide,
  getModeRules,
  getTerrainHeight,
  getVehicleAirEffectiveSpeed,
  getVehicleMaxHp,
  getWantedResponseCaps,
  getWarCommandAnchors,
  GREAT_LAKE,
  hasLineOfSight3D,
  INITIAL_PROTAGONISTS,
  INITIAL_SNS_POSTS,
  intersectRayAABBs3D,
  ISLANDS,
  isCivilianVehicle,
  isFlyingVehicleKind,
  isPeacefulCivilianVisit,
  isPlayerDisguisedInFactionVehicle,
  isWaterAt,
  MISSIONS,
  OUTFIT_CATALOG,
  resolveCircleVsAABBs,
  resolveCircleVsGrid,
  shouldAlertDictatorship,
  shouldAttackOnNationVisit,
  shouldTriggerAutoWar,
  shouldTriggerBaseIntrusionAlert,
  WEAPONS,
  WORLD_HALF_EXTENT,
} from './rules';
import { getStoryScript } from './storyData';
import {
  GameSaveData,
  getLatestSaveMeta,
  readGameSave,
  SAVE_SLOT_LABELS,
  SaveSlotId,
  writeGameSave,
} from './saveSystem';
import {
  ArenaHudState,
  BuildingCollider,
  CastRoleId,
  ControlledNationSide,
  CutsceneSnapshot,
  DuelMoveKind,
  FacilityDef,
  FactionId,
  ForceCommandOrder,
  GameHudSnapshot,
  GameMode,
  GameScreenState,
  HeatProfile,
  MilitaryAssignment,
  MilitaryBranch,
  MinimapBlip,
  MissionDef,
  NationId,
  NearbyActionPrompt,
  ProtagonistId,
  ProtagonistProfile,
  SnsPost,
  VehicleKind,
  WeaponId,
  WeatherMode,
  WildlifeSpecies,
} from './types';

interface NpcActor {
  id: string;
  role: NpcSpawnBlueprint['role'];
  faction: FactionId;
  nationId?: NationId;
  name: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  vx: number;
  vz: number;
  hp: number;
  maxHp: number;
  walkPhase: number;
  wanderTimer: number;
  shootCooldown: number;
  hitFlash: number;
  homeX: number;
  homeZ: number;
  tint?: number;
  npcBucketKey?: number;
  storyGuardMissionId?: string;
  model?: CharacterModelRefs;
}

interface WildlifeActor {
  id: string;
  species: WildlifeSpecies;
  name: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  hp: number;
  maxHp: number;
  aggressive: boolean;
  islandId?: string;
  homeX: number;
  homeZ: number;
  walkPhase: number;
  wanderTimer: number;
  attackCooldown: number;
  hitFlash: number;
  model: WildlifeModelRefs;
}

interface VehicleEntity {
  id: string;
  kind: VehicleKind;
  name: string;
  plate: string;
  faction: FactionId;
  nationId?: NationId;
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  speed: number;
  fuel: number;
  hp: number;
  maxHp: number;
  driver: 'none' | 'player' | 'npc' | 'pursuit';
  pursuitFaction?: 'police' | 'jsdf' | 'jmsdf' | 'dictatorship' | 'player_nation';
  shootCooldown?: number;
  npcTargetAxis: 'x' | 'z';
  npcDir: 1 | -1;
  trafficBounds?: { minX: number; maxX: number; minZ: number; maxZ: number };
  model: VehicleModelRefs;
}

interface PickupEntity {
  id: string;
  kind: 'cash' | 'ammo' | 'medkit' | 'weapon' | 'keycard';
  value: number;
  weaponId?: WeaponId;
  x: number;
  y: number;
  z: number;
  mesh: THREE.Group;
  age: number;
}

interface TracerBeam {
  mesh: THREE.Mesh;
  life: number;
}

interface ExplosiveProjectile {
  kind: 'bomb' | 'shell';
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  damage: number;
  vehicleDamage: number;
  radius: number;
  ownerFaction: FactionId;
  fromPlayer: boolean;
  life: number;
  mesh: THREE.Mesh;
}

interface ExplosionFlash {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
}

export interface EngineCallbacks {
  onHudUpdate: (snapshot: GameHudSnapshot) => void;
  onOpenVaultMinigame: () => void;
  onTogglePhone: () => void;
}

const INTERIOR_ORIGIN_X = 5000;
const INTERIOR_ORIGIN_Z = 5000;

export class TsukubaWorldEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;

  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private isSoftwareGl = false;

  private sunLight!: THREE.DirectionalLight;
  private hemiLight!: THREE.HemisphereLight;
  private streetLampMaterials: THREE.MeshStandardMaterial[] = [];
  private i3sMaterials: THREE.MeshStandardMaterial[] = [];
  private cityWindowMaterials: THREE.MeshStandardMaterial[] = [];
  private radarSpinners: THREE.Object3D[] = [];
  private rainPoints: THREE.Points | null = null;

  private frameId = 0;
  private disposed = false;
  private lastTime = performance.now();
  private hudEmitAccum = 0;
  private hitstopTimer = 0;
  private cameraShake = 0;

  // Game state
  private screen: GameScreenState = 'title';
  private gameMode: GameMode = 'story';
  private storyCompleted = false;
  private activeCutscene: CutsceneSnapshot | null = null;
  private cutsceneTimer = 0;
  private cutsceneStagePos: Record<CastRoleId, { x: number; y: number; z: number; yaw: number }> = {
    kotaro: { x: 0, y: 0, z: 8, yaw: 0 },
    yuri: { x: 2, y: 0, z: 8, yaw: 0 },
    kujo: { x: -2, y: 0, z: 8, yaw: 0 },
    kiryu: { x: 0, y: 0, z: 6, yaw: 0 },
    mochizuki: { x: 0, y: 0, z: 10, yaw: 0 },
  };
  private activeId: ProtagonistId = 'kotaro';
  private protagonists: Record<ProtagonistId, ProtagonistProfile> = JSON.parse(
    JSON.stringify(INITIAL_PROTAGONISTS),
  );
  private sharedCash = 45000;
  private relationshipScore = 76;
  private crimeScore = 0;
  private heat: HeatProfile = {
    faceRecognized: false,
    outfitAlert: false,
    vehiclePlateKnown: false,
    witnesses: 0,
  };
  private weather: WeatherMode = 'clear';
  private timeOfDay = 15.5; // Afternoon sunlight on Tsukuba
  private focusActive = false;
  private isCrouching = false;
  private meleeSlashTimer = 0;

  private equippedWeapon: WeaponId = 'pistol';
  private carriedWeapons: WeaponId[] = ['pistol', 'smg', 'knife'];
  private trunkWeapons: WeaponId[] = ['assault_rifle', 'rail_carbine'];
  private ammo: Record<WeaponId, number> = {
    knife: 999,
    pistol: 999,
    smg: 180,
    assault_rifle: 120,
    rail_carbine: 60,
    rpg: 4,
  };

  private questManager = new QuestManager();
  private snsPosts: SnsPost[] = [...INITIAL_SNS_POSTS];
  private toastMessage: string | null = null;
  private toastTimer = 0;
  private i3sStatus = { loadedNodes: 0, buildingsCount: 0, loading: true };
  private stats = { kills: 0, heistsCompleted: 0, lootCollected: 0, playTimeSeconds: 0 };

  // World & entities
  private colliders: BuildingCollider[] = [];
  private interiorColliders: BuildingCollider[] = [];
  private exteriorColliderGrid = new ColliderSpatialGrid(80);
  private interiorColliderGrid = new ColliderSpatialGrid(80);
  private readonly NPC_CELL = 320;
  private npcBuckets = new Map<number, NpcActor[]>();
  private combatActiveNpcs: NpcActor[] = [];
  private interiorGroup: THREE.Group | null = null;
  private insideBuilding: {
    active: boolean;
    facility: FacilityDef | null;
    returnX: number;
    returnZ: number;
  } = { active: false, facility: null, returnX: 0, returnZ: 0 };

  // Special Interior Encounter Arenas (Maze Chase / Cover Shootout / 1v1 Boss Duel)
  private activeArena: ActiveArenaSim | null = null;
  private arenaRefs: EncounterArena3DRefs | null = null;
  private arenaReturnPose: { x: number; y: number; z: number; yaw: number } = { x: 0, y: 0, z: 8, yaw: 0 };
  private activeArenaMissionId: string | null = null;
  private arenaExitCooldown = 0;
  private storyGuardMissionIdSpawned: string | null = null;

  private actorPositions: Record<ProtagonistId, { x: number; y: number; z: number; yaw: number; walkPhase: number }> = {
    kotaro: { x: 0, y: 0, z: 8, yaw: 0, walkPhase: 0 },
    yuri: { x: 2.2, y: 0, z: 9.5, yaw: 0, walkPhase: 0 },
  };
  private actorModels!: Record<ProtagonistId, CharacterModelRefs>;
  private cutsceneNpcActors!: Record<'kujo' | 'kiryu' | 'mochizuki', CharacterModelRefs>;
  private activeVehicle: VehicleEntity | null = null;
  private lastDrivenPlate = '';

  private npcs: NpcActor[] = [];
  private wildlife: WildlifeActor[] = [];
  private vehicles: VehicleEntity[] = [];
  private pickups: PickupEntity[] = [];
  private tracers: TracerBeam[] = [];
  private projectiles: ExplosiveProjectile[] = [];
  private explosionFlashes: ExplosionFlash[] = [];
  private oceanMesh: THREE.Mesh | null = null;
  private lakeMesh: THREE.Mesh | null = null;
  private skyDomeRefs: SkyDomeRefs | null = null;
  private trafficSignals: TrafficSignalSystemRef | null = null;
  private npcCivPool: { refs: CharacterModelRefs; npcId: string | null }[] = [];
  private npcMilPool: { refs: CharacterModelRefs; npcId: string | null }[] = [];
  private crowdTorsoInst: THREE.InstancedMesh | null = null;
  private crowdHeadInst: THREE.InstancedMesh | null = null;
  private _crowdDummy = new THREE.Object3D();
  private _crowdColor = new THREE.Color();
  private autoAimRing!: THREE.Mesh;
  private missionBeaconGroup: THREE.Group | null = null;
  private missionBeaconRing: THREE.Mesh | null = null;
  private missionBeaconCrate: THREE.Mesh | null = null;

  // Reusable scratch collections to avoid GC pressure on 60fps loop
  private _nearbyColliders: BuildingCollider[] = [];
  private _nearbyNpcScratch: NpcActor[] = [];
  private _aimCandidates: AimTargetCandidate[] = [];
  private _nearCiv: { npc: NpcActor; distSq: number }[] = [];
  private _nearMil: { npc: NpcActor; distSq: number }[] = [];
  private _farCrowd: NpcActor[] = [];
  private _detailCivs: NpcActor[] = [];
  private _detailMils: NpcActor[] = [];
  private npcPoolSyncAccum = 0;
  private autosaveAccum = 0;

  // Nation war & faction disguise state
  private disguiseCompromised = false;
  private warActive = false;
  private autoWarEnabled = true;
  private playerOwnsNation = false;
  private controlledSide: ControlledNationSide = 'none';
  private dictatorDefeated = false;
  private forceOrder: ForceCommandOrder = 'attack_tsukuba';
  private dictatorNpcRef: NpcActor | null = null;
  private jsdfCommanderRef: NpcActor | null = null;
  private nationCommanders = new Map<NationId, NpcActor>();
  private nationWar = new NationWarManager();
  private trains: AnimatedTrainRef[] = [];
  private warCombatTimer = 0;
  private dictatorshipAlerted = false;
  private dictRetaliationTimer = 0;
  private alertedRegionalNations = new Set<NationId>();
  private regionalRetaliationTimer = 0;
  private civilianSupersonicJetRef: VehicleEntity | null = null;
  private arrivedByCivilianCraft = false;
  private civilianPeaceViolated = false;

  // Input state
  private keys = new Set<string>();
  private stickInput = { x: 0, y: 0 };
  private vehicleVertical = 0;
  private aircraftBoost = false;
  private isFiring = false;
  private tapFireTimer = 0;
  private hitmarkerTimer = 0;
  private fireCooldown = 0;
  private partnerFireCooldown = 0;
  private cameraYaw = 0;
  private cameraPitch = 0.28;
  private camPos = new THREE.Vector3(0, 6, 18);
  private camLook = new THREE.Vector3(0, 1.5, 0);
  private titleTourAngle = 0;
  private reinforceTimer = 0;
  private pursuitSpawnTimer = 0;

  // Scratch vectors to avoid GC in render loop
  private _v1 = new THREE.Vector3();
  private _v2 = new THREE.Vector3();

  constructor(container: HTMLElement, callbacks: EngineCallbacks) {
    this.container = container;
    this.callbacks = callbacks;
    this.initRendererAndScene();
    this.buildTsukubaWorld();
    this.spawnEntities();
    this.bindEvents();
    this.emitHud();
    this.startLoop();
  }

  private detectSoftwareWebGL(): boolean {
    try {
      const canvas = document.createElement('canvas');
      const gl = canvas.getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    } catch {
      return true;
    }
  }

  private initRendererAndScene() {
    this.isSoftwareGl = this.detectSoftwareWebGL();
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 1.5),
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(this.container.clientWidth || window.innerWidth, this.container.clientHeight || window.innerHeight);

    this.container.innerHTML = '';
    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x93c5fd);
    this.scene.fog = new THREE.FogExp2(0x93c5fd, 0.00052);

    const aspect =
      (this.container.clientWidth || window.innerWidth) /
      (this.container.clientHeight || window.innerHeight);
    this.camera = new THREE.PerspectiveCamera(58, aspect, 0.25, 24500);

    // Studio PMREM Environment Map for realistic PBR reflections
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    // Warm Sun Key + Cool Sky Hemisphere Fill
    this.hemiLight = new THREE.HemisphereLight(0xbae6fd, 0x334155, 0.8);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff7ed, 1.85);
    this.sunLight.position.set(110, 180, 95);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 420;
    const d = 140;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.02;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    // Auto-aim ground lock ring
    const ringGeo = new THREE.RingGeometry(0.75, 1.05, 24);
    ringGeo.rotateX(-Math.PI / 2);
    this.autoAimRing = new THREE.Mesh(
      ringGeo,
      new THREE.MeshBasicMaterial({ color: 0xf43f5e, side: THREE.DoubleSide }),
    );
    this.autoAimRing.visible = false;
    this.scene.add(this.autoAimRing);
  }

  private buildTsukubaWorld() {
    clearTerrainPatches();
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    const roadTex = createAsphaltTexture(maxAniso);

    // 27km x 27km Multi-Biome Terrain + PBR Wave-Shimmery Ocean + Procedural SkyDome/Clouds/Stars
    const { terrainMesh, oceanMesh, lakeMesh } = createTerrainAndOcean();
    this.oceanMesh = oceanMesh;
    this.lakeMesh = lakeMesh;
    this.scene.add(terrainMesh, oceanMesh, lakeMesh);

    this.skyDomeRefs = createSkyDomeAndClouds();
    this.scene.add(this.skyDomeRefs.group);

    this.trafficSignals = createUrbanIntersectionsAndSignals();
    this.scene.add(this.trafficSignals.group);

    // Draped Sloped Road Network across Tsukuba Hills, Desert Highway, & Coastal Avenue
    const roadCoords = [-960, -800, -640, -480, -320, -160, 0, 160, 320, 480, 640, 800, 960];
    const roadWidth = 16;

    for (const rx of roadCoords) {
      this.scene.add(createDrapedRoadStrip('z', rx, -1680, 1680, roadWidth, roadTex));
    }
    for (const rz of roadCoords) {
      const westEnd = rz === 0 || rz === -480 || rz === 480 ? -2850 : -1060;
      this.scene.add(createDrapedRoadStrip('x', rz, westEnd, 1075, roadWidth, roadTex));
    }
    // Coastal Highway along x = 1060 connecting Tsukuba Marina & JMSDF Naval Base
    this.scene.add(createDrapedRoadStrip('z', 1060, -1680, 1680, 15, roadTex));

    // Foreign Dictatorship Nation Road Grid (kept south of the 840x560 Grand Military Base at z=-1260..-700)
    const dictXs = [3060, 3240, 3420, 3600, 3780, 3960, 4140];
    const dictZs = [-720, -540, -360, -180, 0, 180, 360, 540, 720];
    for (const dx of dictXs) {
      const northLimit = dx <= 3240 ? -1180 : -690;
      this.scene.add(createDrapedRoadStrip('z', dx, northLimit, 800, 18, roadTex));
    }
    for (const dz of dictZs) {
      this.scene.add(createDrapedRoadStrip('x', dz, 3000, 4280, 18, roadTex));
    }
    // Highway spur straight to the West Gate of the Dictatorship Grand Military Base
    this.scene.add(createDrapedRoadStrip('x', -980, 3060, 3360, 18, roadTex));

    // Dense Gold/Crimson/Obsidian Dictatorship Metropolis Skylines
    const dictInfill = createDenseDictatorshipInfill(FACILITIES, maxAniso);
    this.scene.add(dictInfill.group);
    this.colliders.push(...dictInfill.colliders);
    this.cityWindowMaterials.push(...dictInfill.materials);

    // Tsukuba Station Iconic Plaza Landmark at (0, 0, -44)
    const plazaGroup = new THREE.Group();
    plazaGroup.position.set(0, 0, -44);
    const plazaFloor = new THREE.Mesh(
      new THREE.CylinderGeometry(18, 18, 0.1, 32),
      new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.7 }),
    );
    plazaFloor.position.y = 0.05;
    plazaGroup.add(plazaFloor);

    const archMat = new THREE.MeshStandardMaterial({
      color: 0x0ea5e9,
      emissive: 0x0284c7,
      emissiveIntensity: 0.45,
      metalness: 0.6,
      roughness: 0.25,
    });
    const pylonLeft = new THREE.Mesh(new THREE.BoxGeometry(2.0, 11.5, 2.0), archMat);
    pylonLeft.position.set(-9, 5.75, -6);
    const pylonRight = new THREE.Mesh(new THREE.BoxGeometry(2.0, 11.5, 2.0), archMat);
    pylonRight.position.set(9, 5.75, -6);
    const archBeam = new THREE.Mesh(new THREE.BoxGeometry(21, 1.8, 2.6), archMat);
    archBeam.position.set(0, 11.8, -6);
    plazaGroup.add(pylonLeft, pylonRight, archBeam);
    this.scene.add(plazaGroup);

    // Hero Facilities (including Hyakuri Air Base, Marina, & JMSDF Naval Pier)
    for (const f of FACILITIES) {
      const ext = createFacilityExterior(f, this.colliders);
      ext.traverse((obj) => {
        if (obj.userData?.radarSpinner) {
          this.radarSpinners.push(obj);
        }
      });
      this.scene.add(ext);
    }

    // Streetlights along central avenues (grounded on terrain slopes!)
    const poleGeo = new THREE.CylinderGeometry(0.14, 0.18, 6.2, 8);
    const bulbGeo = new THREE.BoxGeometry(0.9, 0.24, 0.45);
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.7, roughness: 0.3 });
    const bulbMat = new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      emissive: 0xfbbf24,
      emissiveIntensity: 0.1,
    });
    this.streetLampMaterials.push(bulbMat);

    for (let pos = -600; pos <= 600; pos += 55) {
      if (Math.abs(pos) < 25) continue;
      for (const side of [-10.5, 10.5]) {
        const lamp = new THREE.Group();
        lamp.position.set(side, getTerrainHeight(side, pos), pos);
        const pole = new THREE.Mesh(poleGeo, poleMat);
        pole.position.y = 3.1;
        const bulb = new THREE.Mesh(bulbGeo, bulbMat);
        bulb.position.set(side < 0 ? 0.5 : -0.5, 6.1, 0);
        lamp.add(pole, bulb);
        this.scene.add(lamp);
      }
    }

    // Instanced Roadside & Hillside Trees across Tsukuba slopes (multi-cluster organic foliage)
    const treeCount = 360;
    const trunkGeo = new THREE.CylinderGeometry(0.28, 0.42, 3.2, 7);
    trunkGeo.translate(0, 1.6, 0);
    const crownGeo = createClusteredTreeCrownGeometry();
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c4033, roughness: 0.9 });
    const crownMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.85 });

    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCount);
    const crowns = new THREE.InstancedMesh(crownGeo, crownMat, treeCount);
    const dummy = new THREE.Object3D();
    const colorTmp = new THREE.Color();
    let placed = 0;

    for (let i = 0; i < 1100 && placed < treeCount; i++) {
      const tx = ((i * 173) % 1960) - 980;
      const tz = ((i * 293) % 2600) - 1300;
      if (Math.abs(tz) < 35 && Math.abs(tx) < 35) continue;
      if (Math.abs(tx % 160) < 12 || Math.abs(tz % 160) < 12) continue;
      if (Math.abs(tx - 470) < 190 && Math.abs(tz + 320) < 140) continue;

      const ty = getTerrainHeight(tx, tz);
      const s = 0.85 + (i % 5) * 0.1;
      dummy.position.set(tx, ty, tz);
      dummy.scale.set(s, s, s);
      dummy.rotation.y = (i * 1.1) % (Math.PI * 2);
      dummy.updateMatrix();
      trunks.setMatrixAt(placed, dummy.matrix);
      crowns.setMatrixAt(placed, dummy.matrix);
      colorTmp.setHSL(0.34 + ((i % 7) - 3) * 0.015, 0.55, 0.3 + (i % 4) * 0.04);
      crowns.setColorAt(placed, colorTmp);
      placed++;
    }
    trunks.count = placed;
    crowns.count = placed;
    trunks.computeBoundingSphere();
    crowns.computeBoundingSphere();
    this.scene.add(trunks, crowns);

    // Dense Desert Mesas/Boulders/Cacti + 3 Forested Uninhabited Islands + Lighthouses
    const biomeStructs = createBiomeDenseStructures();
    this.scene.add(biomeStructs.group);
    this.colliders.push(...biomeStructs.colliders);

    // Complex Urban Landmarks (Towers, Shops, Schools, Churches, Elevated Highways, Trains) for Tsukuba & Arcadia
    const coreUrban = createTsukubaAndArcadiaUrbanLandmarks();
    this.scene.add(coreUrban.group);
    this.colliders.push(...coreUrban.colliders);
    this.trains.push(...coreUrban.trains);

    // 10 Additional Japanese City Nations across the 6x expanded 27km x 27km archipelago
    const regionalEnv = createRegionalNationsEnvironment(maxAniso);
    this.scene.add(regionalEnv.group);
    this.colliders.push(...regionalEnv.colliders);
    this.trains.push(...regionalEnv.trains);

    // Rain particles for Night Rain weather
    const rainCount = 900;
    const rainPos = new Float32Array(rainCount * 3);
    for (let i = 0; i < rainCount; i++) {
      rainPos[i * 3] = (Math.random() - 0.5) * 140;
      rainPos[i * 3 + 1] = Math.random() * 45;
      rainPos[i * 3 + 2] = (Math.random() - 0.5) * 140;
    }
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
    this.rainPoints = new THREE.Points(
      rainGeo,
      new THREE.PointsMaterial({ color: 0x93c5fd, size: 0.28, transparent: true, opacity: 0.65 }),
    );
    this.rainPoints.visible = false;
    this.scene.add(this.rainPoints);

    // 3D Tactical Mission Objective Beacon & Encrypted Terminal
    const beaconGroup = new THREE.Group();
    const crateMesh = new THREE.Mesh(
      new THREE.BoxGeometry(1.5, 1.35, 1.5),
      new THREE.MeshStandardMaterial({
        color: 0x0f172a,
        emissive: 0x0284c7,
        emissiveIntensity: 0.75,
        metalness: 0.65,
        roughness: 0.25,
      }),
    );
    crateMesh.position.y = 1.1;
    const haloMesh = new THREE.Mesh(
      new THREE.TorusGeometry(2.6, 0.14, 10, 32),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.92 }),
    );
    haloMesh.rotation.x = Math.PI / 2;
    haloMesh.position.y = 0.28;
    const beamMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.42, 1.05, 42, 14, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.28,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    beamMesh.position.y = 21;
    beaconGroup.add(crateMesh, haloMesh, beamMesh);
    beaconGroup.visible = false;
    this.scene.add(beaconGroup);
    this.missionBeaconGroup = beaconGroup;
    this.missionBeaconRing = haloMesh;
    this.missionBeaconCrate = crateMesh;

    // Stream Real Tsukuba City 3D Buildings from ArcGIS I3S SceneServer, then pack Tsukuba blocks with ultra-dense architectural infill
    loadTsukubaI3SCity(FACILITIES, maxAniso, (partial) => {
      if (this.disposed) return;
      this.i3sStatus = {
        loadedNodes: partial.loadedNodes,
        buildingsCount: partial.buildingsCount,
        loading: true,
      };
    }).then((res) => {
      if (this.disposed) return;
      this.scene.add(res.group);
      this.colliders.push(...res.colliders);
      this.i3sMaterials.push(...res.materials);

      const infill = createDenseTsukubaInfill(this.colliders, FACILITIES, maxAniso, 1450);
      this.scene.add(infill.group);
      this.colliders.push(...infill.colliders);
      this.cityWindowMaterials.push(...infill.materials);

      this.i3sStatus = {
        loadedNodes: res.loadedNodes,
        buildingsCount: res.buildingsCount + infill.colliders.length,
        loading: false,
      };
      this.exteriorColliderGrid.rebuild(this.colliders);
      this.applyTimeAndWeatherVisuals();
      this.emitHud();
    });

    // Immediate Tsukuba Research Skyscrapers around central avenues so skyline is rich on Frame 0
    const fallbackBuildings: [number, number, number, number, number, number][] = [
      [-45, -45, 22, 22, 34, 0x64748b],
      [45, 45, 24, 20, 42, 0x475569],
      [-50, 120, 26, 22, 28, 0x64748b],
      [120, -110, 28, 24, 48, 0x334155],
      [-120, -50, 22, 24, 32, 0x475569],
      [125, 45, 20, 24, 26, 0x64748b],
      [-210, -45, 24, 22, 38, 0x475569],
      [215, -55, 24, 24, 44, 0x334155],
      [-45, -210, 22, 24, 36, 0x64748b],
      [45, -210, 24, 22, 40, 0x475569],
      [220, 48, 22, 22, 32, 0x334155],
      [-220, 48, 24, 22, 30, 0x64748b],
    ];
    fallbackBuildings.forEach(([bx, bz, bw, bd, bh, col], i) => {
      const gy = getTerrainHeight(bx, bz);
      const m = new THREE.Mesh(
        new THREE.BoxGeometry(bw, bh + 2, bd),
        new THREE.MeshStandardMaterial({ color: col, roughness: 0.65, metalness: 0.15 }),
      );
      m.position.set(bx, gy + bh / 2 - 1, bz);
      m.receiveShadow = true;
      this.scene.add(m);
      this.colliders.push({
        id: `landmark_${i}`,
        minX: bx - bw / 2,
        maxX: bx + bw / 2,
        minZ: bz - bd / 2,
        maxZ: bz + bd / 2,
        height: gy + bh,
        source: 'facility',
      });
    });

    this.exteriorColliderGrid.rebuild(this.colliders);
    this.applyTimeAndWeatherVisuals();
  }

  private spawnEntities() {
    // Protagonists: Kotaro & Yuri + Recurring Story Squad Cast (Kujo, Kiryu, Mochizuki)
    this.actorModels = {
      kotaro: createCharacterModel('kotaro'),
      yuri: createCharacterModel('yuri'),
    };
    this.cutsceneNpcActors = {
      kujo: createCharacterModel('kujo'),
      kiryu: createCharacterModel('kiryu'),
      mochizuki: createCharacterModel('mochizuki'),
    };
    this.cutsceneNpcActors.kujo.group.visible = false;
    this.cutsceneNpcActors.kiryu.group.visible = false;
    this.cutsceneNpcActors.mochizuki.group.visible = false;
    this.scene.add(
      this.actorModels.kotaro.group,
      this.actorModels.yuri.group,
      this.cutsceneNpcActors.kujo.group,
      this.cutsceneNpcActors.kiryu.group,
      this.cutsceneNpcActors.mochizuki.group,
    );

    // High-Density Population: Tsukuba, Police, JSDF, JSDF Commander, Dictatorship, & 10 Regional Nations
    this.dictatorNpcRef = null;
    this.jsdfCommanderRef = null;
    this.nationCommanders.clear();
    const spawns = buildTsukubaPopulationSpawns();
    for (const sp of spawns) {
      this.spawnNpc(sp.role, sp.faction, sp.name, sp.x, sp.z, sp.tint, sp.nationId);
    }
    this.initNpcVisualPools();

    // Wildlife across Desert (Camels), Ocean (Sharks & Fish), 3 Uninhabited Islands, & Backland Forest
    const wildSpawns = buildWildlifeSpawns();
    for (const w of wildSpawns) {
      this.spawnWildlife(w.species, w.name, w.x, w.z, w.aggressive, w.islandId);
    }

    // Hero Vehicles + Civilian Ultra-High-Speed Jet at Tsukuba Start / Respawn Plaza:
    this.spawnVehicle('sports', 'Tsukuba GT-R', 'つくば 300 せ 7777', -16, 12, 0, 'none', 'x', 1, 0xef4444, undefined, undefined, 'neutral');
    this.spawnVehicle('helicopter', 'Tsukuba News Heli', 'JA-0820', 28, 28, 0.4, 'none', 'x', 1, 0x0284c7, undefined, undefined, 'neutral');
    this.civilianSupersonicJetRef = this.spawnVehicle(
      'fighter_jet',
      '民間超高速ジェット コンコルド改',
      'CIV-HYPER01',
      -38,
      46,
      0,
      'none',
      'x',
      1,
      0xf8fafc,
      undefined,
      undefined,
      'neutral',
    );
    this.spawnVehicle('police_car', '茨城県警 パトカー1号', 'つくば 800 け 110', 168, 134, 0, 'none', 'x', 1, undefined, undefined, undefined, 'tsukuba');
    this.spawnVehicle('police_car', '茨城県警 パトカー2号', 'つくば 800 け 111', 202, 134, 0, 'none', 'x', 1, undefined, undefined, undefined, 'tsukuba');
    this.spawnVehicle('helicopter', '警察航空隊 へり', 'JA-110P', 210, 175, 0, 'none', 'x', 1, 0x1e3a8a, undefined, undefined, 'tsukuba');

    // Desert Buggies across Western Desert (including entrance (-1140, 12))
    const buggySpots: [number, number, number][] = [
      [-1140, 12, Math.PI / 2],
      [-1340, -160, 0.3],
      [-1540, 220, -0.5],
      [-1780, -340, Math.PI / 2],
      [-2020, 180, -Math.PI / 2],
      [-2300, -120, 0],
    ];
    buggySpots.forEach(([bx, bz, byaw], i) => {
      this.spawnVehicle(
        'desert_buggy',
        `砂漠バギー #${i + 1}`,
        `DESERT-0${i + 1}`,
        bx,
        bz,
        byaw,
        'none',
        'x',
        1,
        i % 2 === 0 ? 0xf59e0b : 0xd97706,
        undefined,
        undefined,
        'neutral',
      );
    });

    // Expanded Hyakuri Air Base (550, -360): 5 Fighter Jets, 4 Helicopters, 3 Bombers, 2 Tactical Vehicles
    const hyakuriJets: [number, number, string, string][] = [
      [410, -280, 'F-2A 支援戦闘機 1号', 'JSDF-501'],
      [460, -280, 'F-35J ステルス戦闘機 1号', 'JSDF-701'],
      [510, -280, 'F-15J 要撃戦闘機', 'JSDF-802'],
      [580, -242, 'F-35J ステルス戦闘機 2号', 'JSDF-703'],
      [650, -242, 'F-2A 支援戦闘機 2号', 'JSDF-504'],
    ];
    for (const [jx, jz, jname, jplate] of hyakuriJets) {
      this.spawnVehicle('fighter_jet', jname, jplate, jx, jz, -Math.PI / 2, 'none', 'x', 1, undefined, undefined, undefined, 'tsukuba');
    }
    const hyakuriHelis: [number, number, string, string, number][] = [
      [440, -338, 'AH-64 戦闘ヘリ 1号', 'JG-401', 0x365314],
      [505, -338, 'UH-60 多用途ヘリ 1号', 'JG-402', 0x3f6212],
      [570, -338, 'AH-64 戦闘ヘリ 2号', 'JG-403', 0x365314],
      [635, -338, 'CH-47 大型輸送ヘリ', 'JG-404', 0x4d7c0f],
    ];
    for (const [hx, hz, hname, hplate, hcol] of hyakuriHelis) {
      this.spawnVehicle('helicopter', hname, hplate, hx, hz, 0, 'none', 'x', 1, hcol, undefined, undefined, 'tsukuba');
    }
    const hyakuriBombers: [number, number, string, string][] = [
      [480, -478, '自衛隊 重爆撃機 1号', 'JSDF-B01'],
      [610, -478, '自衛隊 重爆撃機 2号', 'JSDF-B02'],
      [720, -335, '自衛隊 ステルス爆撃機', 'JSDF-B03'],
    ];
    for (const [bx, bz, bname, bplate] of hyakuriBombers) {
      this.spawnVehicle('bomber', bname, bplate, bx, bz, -Math.PI / 2, 'none', 'x', 1, 0x1e293b, undefined, undefined, 'tsukuba');
    }
    // 8 Armored Ground Combat Vehicles stationed inside Hyakuri Air Base!
    const hyakuriMotorXs = [390, 445, 500, 555];
    hyakuriMotorXs.forEach((mx, i) => {
      this.spawnVehicle(
        'desert_buggy',
        `自衛隊 装甲戦闘バギー #${i + 1}`,
        `防衛 01-500${i + 1}`,
        mx,
        -382,
        Math.PI / 2,
        'none',
        'x',
        1,
        i % 2 === 0 ? 0x365314 : 0x3f6212,
        undefined,
        undefined,
        'tsukuba',
      );
    });
    const hyakuriApronXs = [445, 510, 575, 640];
    hyakuriApronXs.forEach((mx, i) => {
      this.spawnVehicle(
        'sedan',
        `自衛隊 高機動装甲車 #${i + 1}`,
        `防衛 01-442${i + 1}`,
        mx,
        -292,
        Math.PI,
        'none',
        'x',
        1,
        i % 2 === 0 ? 0x3f4f32 : 0x1e293b,
        undefined,
        undefined,
        'tsukuba',
      );
    });

    // Speedboats moored at Tsukuba East Marina & all 3 Uninhabited Islands
    this.spawnVehicle('speedboat', 'つくば高速船 シーウルフ', 'SEA-001', 1138, 110, -Math.PI / 2, 'none', 'x', 1, 0xf8fafc);
    this.spawnVehicle('speedboat', 'つくば高速船 ターボX', 'SEA-002', 1138, 132, -Math.PI / 2, 'none', 'x', 1, 0x06b6d4);
    for (const isl of ISLANDS) {
      this.spawnVehicle(
        'speedboat',
        `${isl.name.slice(0, 4)} 高速船`,
        `ISL-${isl.id.toUpperCase()}`,
        isl.boatX,
        isl.boatZ,
        Math.PI / 2,
        'none',
        'x',
        1,
        0xf59e0b,
      );
    }

    // JMSDF / Hyakuri Coastal Fleet off JMSDF Naval Pier (Carrier + Deck Planes + Battleships + Patrol Ships!)
    this.spawnVehicle('speedboat', '海上自衛隊 連絡高速艇', 'JMSDF-T01', 1140, -595, -Math.PI / 2, 'none', 'x', 1, 0x0ea5e9, undefined, undefined, 'tsukuba', 'tsukuba');
    this.spawnVehicle('jmsdf_ship', '海上自衛隊 ミサイル艇 はやぶさ', 'JMSDF-824', 1152, -620, -Math.PI / 2, 'none', 'z', 1, undefined, undefined, undefined, 'tsukuba', 'tsukuba', { text: '海上自衛隊 はやぶさ', bg: '#0f172a', fg: '#38bdf8', border: '#0ea5e9' });
    this.spawnVehicle('jmsdf_ship', '海上自衛隊 護衛艦 つくば', 'JMSDF-118', 1320, -250, 0, 'npc', 'z', 1, undefined, 'jmsdf', undefined, 'tsukuba', 'tsukuba', { text: '海上自衛隊 護衛艦つくば', bg: '#0f172a', fg: '#38bdf8', border: '#0ea5e9' });
    this.spawnVehicle('jmsdf_ship', '海上自衛隊 哨戒艦 鹿島', 'JMSDF-305', 1520, 260, Math.PI, 'npc', 'z', -1, undefined, 'jmsdf', undefined, 'tsukuba', 'tsukuba', { text: '海上自衛隊 哨戒艦鹿島', bg: '#0f172a', fg: '#38bdf8', border: '#0ea5e9' });

    // JMSDF Aircraft Carrier "いずも改" + Deck Aircraft + 2 Aegis Battleships east of Hyakuri / JMSDF Naval Base
    this.spawnVehicle('aircraft_carrier', '海上自衛隊 空母 いずも改', 'JMSDF-DDH183', 1235, -430, 0, 'none', 'z', 1, undefined, undefined, 0.05, 'tsukuba', 'tsukuba', { text: '海上自衛隊 空母 いずも改', bg: '#0f172a', fg: '#38bdf8', border: '#0ea5e9' });
    this.spawnVehicle('fighter_jet', '空母艦載 F-35B 戦闘機 1号', 'JMSDF-F1', 1228, -460, 0, 'none', 'x', 1, 0x1e293b, undefined, 9.2, 'tsukuba', 'tsukuba');
    this.spawnVehicle('fighter_jet', '空母艦載 F-35B 戦闘機 2号', 'JMSDF-F2', 1228, -430, 0, 'none', 'x', 1, 0x334155, undefined, 9.2, 'tsukuba', 'tsukuba');
    this.spawnVehicle('fighter_jet', '空母艦載 F-2 支援戦闘機', 'JMSDF-F3', 1228, -400, 0, 'none', 'x', 1, 0x0ea5e9, undefined, 9.2, 'tsukuba', 'tsukuba');
    this.spawnVehicle('bomber', '空母艦載 重爆撃機', 'JMSDF-B1', 1235, -390, 0, 'none', 'x', 1, 0x1e293b, undefined, 9.2, 'tsukuba', 'tsukuba');
    this.spawnVehicle('helicopter', '空母艦載 SH-60 哨戒ヘリ', 'JMSDF-H1', 1232, -445, 0, 'none', 'x', 1, 0x365314, undefined, 9.2, 'tsukuba', 'tsukuba');
    this.spawnVehicle('battleship', '海上自衛隊 イージス戦艦 こんごう', 'JMSDF-BB173', 1270, -580, 0, 'none', 'z', 1, undefined, undefined, 0.05, 'tsukuba', 'tsukuba', { text: '海上自衛隊 戦艦こんごう', bg: '#0f172a', fg: '#38bdf8', border: '#0ea5e9' });
    this.spawnVehicle('battleship', '海上自衛隊 ミサイル戦艦 やまぐも', 'JMSDF-BB175', 1390, -340, Math.PI, 'npc', 'z', -1, undefined, 'jmsdf', 0.05, 'tsukuba', 'tsukuba', { text: '海上自衛隊 戦艦やまぐも', bg: '#0f172a', fg: '#38bdf8', border: '#0ea5e9' });

    // Foreign Dictatorship Naval Port (2815..2885): Giant Aircraft Carrier + Deck Aircraft + 2 Cannon Battleships!
    this.spawnVehicle('aircraft_carrier', 'アルカディア重空母 キング', 'ARC-CV01', 2815, 220, 0, 'none', 'z', 1, undefined, undefined, 0.05, 'dictatorship', 'arcadia', { text: 'アルカディア重空母 キング', bg: '#450a0a', fg: '#fbbf24', border: '#f59e0b' });
    this.spawnVehicle('fighter_jet', '空母艦載機 F-35紅蓮', 'ARC-J01', 2808, 185, 0, 'none', 'x', 1, 0x991b1b, undefined, 9.2, 'dictatorship', 'arcadia');
    this.spawnVehicle('fighter_jet', '空母艦載機 Su-57帝国型', 'ARC-J02', 2808, 215, 0, 'none', 'x', 1, 0x7f1d1d, undefined, 9.2, 'dictatorship', 'arcadia');
    this.spawnVehicle('fighter_jet', '空母艦載機 黄金ファルコン', 'ARC-J03', 2808, 245, 0, 'none', 'x', 1, 0xd97706, undefined, 9.2, 'dictatorship', 'arcadia');
    this.spawnVehicle('bomber', '空母艦載 重爆撃機', 'ARC-B01', 2815, 258, 0, 'none', 'x', 1, 0x450a0a, undefined, 9.2, 'dictatorship', 'arcadia');
    this.spawnVehicle('helicopter', '空母艦載 攻撃ヘリ 1号', 'ARC-H01', 2812, 198, 0, 'none', 'x', 1, 0x7f1d1d, undefined, 9.2, 'dictatorship', 'arcadia');
    this.spawnVehicle('helicopter', '空母艦載 攻撃ヘリ 2号', 'ARC-H02', 2812, 232, 0, 'none', 'x', 1, 0x991b1b, undefined, 9.2, 'dictatorship', 'arcadia');
    this.spawnVehicle('battleship', '帝国戦艦 ギガント1号', 'ARC-BB01', 2885, -160, 0, 'none', 'z', 1, undefined, undefined, 0.05, 'dictatorship', 'arcadia', { text: '帝国戦艦 ギガント1号', bg: '#450a0a', fg: '#fbbf24', border: '#dc2626' });
    this.spawnVehicle('battleship', '帝国戦艦 ギガント2号', 'ARC-BB02', 2885, -350, Math.PI, 'npc', 'z', -1, undefined, 'dictatorship', 0.05, 'dictatorship', 'arcadia', { text: '帝国戦艦 ギガント2号', bg: '#450a0a', fg: '#fbbf24', border: '#dc2626' });

    // Foreign Dictatorship Grand Military Base (3780, -980, 840m x 560m):
    // 6 Fighter Jets, 4 Attack Helicopters, 3 Strategic Bombers, & 8 Armored Ground Combat Vehicles!
    for (let i = 0; i < 6; i++) {
      this.spawnVehicle(
        'fighter_jet',
        `帝国軍 迎撃戦闘機 #${i + 1}`,
        `ARC-BF${i + 1}`,
        3480 + i * 115,
        -1165,
        -Math.PI / 2,
        'none',
        'x',
        1,
        i % 2 === 0 ? 0x991b1b : 0x7f1d1d,
        undefined,
        undefined,
        'dictatorship',
      );
    }
    const dictHeliXs = [3520, 3645, 3770, 3895];
    dictHeliXs.forEach((hx, i) => {
      this.spawnVehicle(
        'helicopter',
        `帝国軍 攻撃ヘリ #${i + 1}`,
        `ARC-BH${i + 1}`,
        hx,
        -888,
        0,
        'none',
        'x',
        1,
        0x450a0a,
        undefined,
        undefined,
        'dictatorship',
      );
    });
    const dictBomberSpots: [number, number, string, string, number][] = [
      [3560, -795, '帝国軍 戦略爆撃機 1号', 'ARC-BBM1', 0x27272a],
      [3760, -795, '帝国軍 戦略爆撃機 2号', 'ARC-BBM2', 0x450a0a],
      [3960, -795, '帝国軍 重爆撃機 3号', 'ARC-BBM3', 0x18181b],
    ];
    for (const [bx, bz, bname, bplate, bcol] of dictBomberSpots) {
      this.spawnVehicle('bomber', bname, bplate, bx, bz, -Math.PI / 2, 'none', 'x', 1, bcol, undefined, undefined, 'dictatorship');
    }
    const motorPoolXs = [3455, 3525, 3595, 3665];
    motorPoolXs.forEach((mx, i) => {
      this.spawnVehicle(
        'desert_buggy',
        `帝国軍 装甲戦闘バギー #${i + 1}`,
        `ARC-BUG${i + 1}`,
        mx,
        -1010,
        Math.PI / 2,
        'none',
        'x',
        1,
        0x7f1d1d,
        undefined,
        undefined,
        'dictatorship',
      );
      this.spawnVehicle(
        'sedan',
        `帝国軍 装甲指揮車両 #${i + 1}`,
        `ARC-CMD${i + 1}`,
        mx,
        -945,
        Math.PI / 2,
        'none',
        'x',
        1,
        0x27272a,
        undefined,
        undefined,
        'dictatorship',
      );
    });

    // Liberty Island <-> Manhattan Battery Park Harbor Ferry Boats (guaranteed deep bay coords)
    this.spawnVehicle(
      'speedboat',
      'リバティ島 連絡フェリー1号',
      'NY-LIBERTY1',
      -6155,
      -8740,
      -Math.PI / 2,
      'none',
      'x',
      1,
      0x0284c7,
      undefined,
      0.05,
      'neutral',
      'usa',
    );
    this.spawnVehicle(
      'speedboat',
      'リバティ島 連絡フェリー2号',
      'NY-LIBERTY2',
      -6042,
      -8740,
      Math.PI / 2,
      'none',
      'x',
      1,
      0x38bdf8,
      undefined,
      0.05,
      'neutral',
      'usa',
    );

    // Autonomous NPC Street Traffic across Tsukuba & Arcadia avenues (streamlined density for smooth FPS)
    const carColors = [0x3b82f6, 0xeab308, 0x10b981, 0xf8fafc, 0x64748b, 0xf97316, 0xdc2626, 0x0ea5e9];
    const tsukubaRoads = [-960, -800, -640, -480, -320, -160, 0, 160, 320, 480, 640, 800, 960];
    for (let i = 0; i < 32; i++) {
      const alongX = i % 2 === 0;
      const laneOffset = i % 4 < 2 ? 4 : -4;
      const roadCoord = tsukubaRoads[i % tsukubaRoads.length];
      const posAlong = -880 + ((i * 193) % 1760);
      const x = alongX ? posAlong : roadCoord + laneOffset;
      const z = alongX ? roadCoord + laneOffset : posAlong;
      const dir = laneOffset > 0 ? 1 : -1;
      const yaw = alongX ? (dir > 0 ? -Math.PI / 2 : Math.PI / 2) : dir > 0 ? Math.PI : 0;
      const isPolice = i % 7 === 0;
      this.spawnVehicle(
        isPolice ? 'police_car' : i % 3 === 0 ? 'sports' : 'sedan',
        isPolice ? '茨城県警 パトロールカー' : 'つくば乗用車',
        `つくば 500 あ ${1000 + i * 37}`,
        x,
        z,
        yaw,
        'npc',
        alongX ? 'x' : 'z',
        dir as 1 | -1,
        carColors[i % carColors.length],
        undefined,
        undefined,
        isPolice ? 'tsukuba' : 'neutral',
        'tsukuba',
        undefined,
        { minX: -940, maxX: 940, minZ: -940, maxZ: 940 },
      );
    }
    const dictXsTraffic = [3060, 3240, 3420, 3600, 3780, 3960, 4140];
    const dictZsTraffic = [-540, -360, -180, 0, 180, 360, 540, 720];
    for (let i = 0; i < 18; i++) {
      const alongX = i % 2 === 0;
      const dir = i % 4 < 2 ? 1 : -1;
      const roadZ = dictZsTraffic[i % dictZsTraffic.length];
      const roadX = dictXsTraffic[i % dictXsTraffic.length];
      const x = alongX ? 3100 + ((i * 157) % 1020) : roadX + dir * 4;
      const z = alongX ? roadZ + dir * 4 : -580 + ((i * 179) % 1240);
      const yaw = alongX ? (dir > 0 ? -Math.PI / 2 : Math.PI / 2) : dir > 0 ? Math.PI : 0;
      this.spawnVehicle(
        i % 3 === 0 ? 'sports' : 'sedan',
        i % 3 === 0 ? '帝国高級スポーツカー' : 'アルカディア市民車',
        `ARC-${2000 + i * 19}`,
        x,
        z,
        yaw,
        'npc',
        alongX ? 'x' : 'z',
        dir as 1 | -1,
        i % 3 === 0 ? 0xf59e0b : carColors[i % carColors.length],
        undefined,
        undefined,
        'dictatorship',
        'arcadia',
        undefined,
        { minX: 3060, maxX: 4180, minZ: -660, maxZ: 740 },
      );
    }

    // 10 Regional Japanese City Nations: Expanded Naval Port Fleets + Grand 640x440 Military Base Aircraft & Armor
    for (const n of REGIONAL_NATION_DEFS) {
      const hdx = n.harborX - n.centerX;
      const hdz = n.harborZ - n.centerZ;
      const hlen = Math.hypot(hdx, hdz) || 1;
      const ux = hdx / hlen;
      const uz = hdz / hlen;
      const carrierX = n.centerX + ux * (n.landRadius + 165);
      const carrierZ = n.centerZ + uz * (n.landRadius + 165);
      const bb1X = n.centerX + ux * (n.landRadius + 250) - uz * 105;
      const bb1Z = n.centerZ + uz * (n.landRadius + 250) + ux * 105;
      const bb2X = n.centerX + ux * (n.landRadius + 250) + uz * 105;
      const bb2Z = n.centerZ + uz * (n.landRadius + 250) - ux * 105;
      const dd1X = n.centerX + ux * (n.landRadius + 145) - uz * 135;
      const dd1Z = n.centerZ + uz * (n.landRadius + 145) + ux * 135;
      const dd2X = n.centerX + ux * (n.landRadius + 145) + uz * 135;
      const dd2Z = n.centerZ + uz * (n.landRadius + 145) - ux * 135;
      const shipSignBase = { bg: '#0f172a', fg: n.color, border: n.color };

      this.spawnVehicle(
        'aircraft_carrier',
        n.carrierName,
        `${n.id.toUpperCase()}-CV`,
        carrierX,
        carrierZ,
        0,
        'none',
        'z',
        1,
        undefined,
        undefined,
        0.05,
        'neutral',
        n.id,
        { text: n.carrierName, ...shipSignBase },
      );
      this.spawnVehicle('fighter_jet', `${n.capitalName} 艦載戦闘機 1番機`, `${n.id.toUpperCase()}-CF1`, carrierX - 6, carrierZ - 26, 0, 'none', 'x', 1, n.colorHex, undefined, 9.2, 'neutral', n.id);
      this.spawnVehicle('fighter_jet', `${n.capitalName} 艦載戦闘機 2番機`, `${n.id.toUpperCase()}-CF2`, carrierX + 6, carrierZ - 6, 0, 'none', 'x', 1, 0x334155, undefined, 9.2, 'neutral', n.id);
      this.spawnVehicle('helicopter', `${n.capitalName} 艦載哨戒ヘリ`, `${n.id.toUpperCase()}-CH1`, carrierX + 4, carrierZ + 22, 0, 'none', 'x', 1, n.colorHex, undefined, 9.2, 'neutral', n.id);
      this.spawnVehicle(
        'battleship',
        n.battleshipNames[0],
        `${n.id.toUpperCase()}-BB1`,
        bb1X,
        bb1Z,
        0,
        'npc',
        'z',
        1,
        undefined,
        undefined,
        0.05,
        'neutral',
        n.id,
        { text: n.battleshipNames[0], ...shipSignBase },
      );
      this.spawnVehicle(
        'battleship',
        n.battleshipNames[1],
        `${n.id.toUpperCase()}-BB2`,
        bb2X,
        bb2Z,
        Math.PI,
        'none',
        'z',
        -1,
        undefined,
        undefined,
        0.05,
        'neutral',
        n.id,
        { text: n.battleshipNames[1], ...shipSignBase },
      );
      this.spawnVehicle(
        'jmsdf_ship',
        `${n.escortName} 1番艦`,
        `${n.id.toUpperCase()}-DD1`,
        dd1X,
        dd1Z,
        0,
        'npc',
        'z',
        1,
        undefined,
        undefined,
        0.05,
        'neutral',
        n.id,
        { text: n.escortName, ...shipSignBase },
      );
      this.spawnVehicle(
        'jmsdf_ship',
        `${n.escortName} 2番艦`,
        `${n.id.toUpperCase()}-DD2`,
        dd2X,
        dd2Z,
        Math.PI,
        'none',
        'z',
        -1,
        undefined,
        undefined,
        0.05,
        'neutral',
        n.id,
        { text: n.escortName, ...shipSignBase },
      );

      // Expanded 640x440 Military Base Aircraft (Twin Runways) & Armored Vehicles
      this.spawnVehicle('fighter_jet', `${n.capitalName} 防空戦闘機 1号`, `${n.id.toUpperCase()}-F1`, n.baseX - 180, n.baseZ - 105, -Math.PI / 2, 'none', 'x', 1, n.colorHex, undefined, undefined, 'neutral', n.id);
      this.spawnVehicle('fighter_jet', `${n.capitalName} 防空戦闘機 2号`, `${n.id.toUpperCase()}-F2`, n.baseX - 60, n.baseZ - 105, -Math.PI / 2, 'none', 'x', 1, 0x334155, undefined, undefined, 'neutral', n.id);
      this.spawnVehicle('fighter_jet', `${n.capitalName} 防空戦闘機 3号`, `${n.id.toUpperCase()}-F3`, n.baseX + 60, n.baseZ - 35, -Math.PI / 2, 'none', 'x', 1, n.colorHex, undefined, undefined, 'neutral', n.id);
      this.spawnVehicle('fighter_jet', `${n.capitalName} 防空戦闘機 4号`, `${n.id.toUpperCase()}-F4`, n.baseX + 180, n.baseZ - 35, -Math.PI / 2, 'none', 'x', 1, 0x1e293b, undefined, undefined, 'neutral', n.id);
      this.spawnVehicle('bomber', `${n.capitalName} 戦略爆撃機 1号`, `${n.id.toUpperCase()}-B1`, n.baseX - 160, n.baseZ - 35, -Math.PI / 2, 'none', 'x', 1, 0x1e293b, undefined, undefined, 'neutral', n.id);
      this.spawnVehicle('bomber', `${n.capitalName} 戦略爆撃機 2号`, `${n.id.toUpperCase()}-B2`, n.baseX + 160, n.baseZ - 105, -Math.PI / 2, 'none', 'x', 1, 0x0f172a, undefined, undefined, 'neutral', n.id);
      this.spawnVehicle('helicopter', `${n.capitalName} 攻撃ヘリ 1号`, `${n.id.toUpperCase()}-H1`, n.baseX - 140, n.baseZ + 32, 0, 'none', 'x', 1, n.colorHex, undefined, undefined, 'neutral', n.id);
      this.spawnVehicle('helicopter', `${n.capitalName} 攻撃ヘリ 2号`, `${n.id.toUpperCase()}-H2`, n.baseX, n.baseZ + 32, 0, 'none', 'x', 1, 0x334155, undefined, undefined, 'neutral', n.id);
      this.spawnVehicle('helicopter', `${n.capitalName} 強襲輸送ヘリ 3号`, `${n.id.toUpperCase()}-H3`, n.baseX + 130, n.baseZ + 32, 0, 'none', 'x', 1, n.colorHex, undefined, undefined, 'neutral', n.id);
      this.spawnVehicle('desert_buggy', `${n.capitalName} 基地装甲バギー 1号`, `${n.id.toUpperCase()}-A1`, n.baseX - 180, n.baseZ + 168, 0, 'none', 'x', 1, n.colorHex, undefined, undefined, 'neutral', n.id);
      this.spawnVehicle('desert_buggy', `${n.capitalName} 基地装甲バギー 2号`, `${n.id.toUpperCase()}-A2`, n.baseX - 75, n.baseZ + 168, 0, 'none', 'x', 1, 0x3f4f32, undefined, undefined, 'neutral', n.id);
      this.spawnVehicle('desert_buggy', `${n.capitalName} 基地装甲バギー 3号`, `${n.id.toUpperCase()}-A3`, n.baseX + 75, n.baseZ + 168, 0, 'none', 'x', 1, n.colorHex, undefined, undefined, 'neutral', n.id);
      this.spawnVehicle('desert_buggy', `${n.capitalName} 基地司令装甲車`, `${n.id.toUpperCase()}-A4`, n.baseX + 180, n.baseZ + 168, 0, 'none', 'x', 1, 0x1e293b, undefined, undefined, 'neutral', n.id);

      // Downtown Metropolitan Vehicles & 28 Moving Street Cars along city-specific dry avenues
      const pickDryAvenue = (ox: number, oz: number): [number, number] => {
        const cx = n.centerX + ox;
        const cz = n.centerZ + oz;
        if (!isWaterAt(cx, cz)) return [cx, cz];
        return [n.centerX + 48, n.centerZ + 48];
      };
      const [c1x, c1z] = pickDryAvenue(96, 36);
      const [p1x, p1z] = pickDryAvenue(-96, -42);
      const [p2x, p2z] = pickDryAvenue(140, -95);
      this.spawnVehicle('sports', `${n.capitalName} 市街スポーツカー`, `${n.id.toUpperCase()}-C1`, c1x, c1z, 0, 'none', 'x', 1, n.colorHex, undefined, undefined, 'neutral', n.id);
      this.spawnVehicle('sedan', `${n.capitalName} 都市巡回パトロール車`, `${n.id.toUpperCase()}-P1`, p1x, p1z, 0, 'npc', 'z', 1, 0x1e293b, undefined, undefined, 'neutral', n.id, undefined, { minX: n.centerX - 420, maxX: n.centerX + 420, minZ: n.centerZ - 420, maxZ: n.centerZ + 420 });
      this.spawnVehicle('police_car', `${n.capitalName} 警備隊車両`, `${n.id.toUpperCase()}-P2`, p2x, p2z, Math.PI / 2, 'none', 'x', 1, undefined, undefined, undefined, 'neutral', n.id);

      const cityAvenues = [-320, -160, 0, 160, 320];
      for (let t = 0; t < 8; t++) {
        const alongX = t % 2 === 0;
        const dir = t % 4 < 2 ? 1 : -1;
        const lane = dir * 4;
        const offset = cityAvenues[t % cityAvenues.length];
        const span = -340 + ((t * 79) % 680);
        let vx = n.centerX + (alongX ? span : offset + lane);
        let vz = n.centerZ + (alongX ? offset + lane : span);
        if (isWaterAt(vx, vz)) {
          [vx, vz] = pickDryAvenue(dir * (40 + (t % 5) * 28), ((t % 3) - 1) * 44);
        }
        const yaw = alongX ? (dir > 0 ? -Math.PI / 2 : Math.PI / 2) : dir > 0 ? Math.PI : 0;
        const isPatrol = t % 8 === 0;
        this.spawnVehicle(
          isPatrol ? 'police_car' : t % 3 === 0 ? 'sports' : 'sedan',
          isPatrol ? `${n.capitalName} 交通警備パトカー` : `${n.capitalName} 市街車両 #${t + 1}`,
          `${n.id.toUpperCase()}-T${t + 1}`,
          vx,
          vz,
          yaw,
          'npc',
          alongX ? 'x' : 'z',
          dir as 1 | -1,
          isPatrol ? undefined : t % 4 === 0 ? n.colorHex : carColors[t % carColors.length],
          undefined,
          undefined,
          'neutral',
          n.id,
          undefined,
          { minX: n.centerX - 420, maxX: n.centerX + 420, minZ: n.centerZ - 420, maxZ: n.centerZ + 420 },
        );
      }
    }
  }

  private getNpcRoleColor(npc: NpcActor): number {
    if (npc.role === 'police') return 0x1d4ed8;
    if (npc.role === 'jsdf') return 0x3f6212;
    if (npc.role === 'jsdf_commander') return 0x14532d;
    if (npc.role === 'dictator') return 0xfbbf24;
    if (npc.role === 'dictator_soldier') return 0x7f1d1d;
    if (npc.tint !== undefined) return npc.tint;
    if (npc.role === 'dictator_citizen') return 0xd97706;
    if (npc.role === 'regional_citizen' || npc.role === 'regional_soldier' || npc.role === 'nation_commander') {
      return 0x38bdf8;
    }
    return 0x64748b;
  }

  private initNpcVisualPools() {
    this.npcCivPool = [];
    for (let i = 0; i < 64; i++) {
      const refs = createCharacterModel('civilian');
      refs.group.visible = false;
      this.scene.add(refs.group);
      this.npcCivPool.push({ refs, npcId: null });
    }
    this.npcMilPool = [];
    for (let i = 0; i < 32; i++) {
      const refs = createCharacterModel('jsdf');
      refs.group.visible = false;
      this.scene.add(refs.group);
      this.npcMilPool.push({ refs, npcId: null });
    }

    const crowdCap = 900;
    const torsoGeo = new THREE.BoxGeometry(0.54, 1.32, 0.34);
    const torsoMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.72, metalness: 0.08 });
    this.crowdTorsoInst = new THREE.InstancedMesh(torsoGeo, torsoMat, crowdCap);
    this.crowdTorsoInst.frustumCulled = false;
    this.crowdTorsoInst.count = 0;

    const headGeo = new THREE.SphereGeometry(0.24, 8, 8);
    const headMat = new THREE.MeshStandardMaterial({ color: 0xf1c27d, roughness: 0.65 });
    this.crowdHeadInst = new THREE.InstancedMesh(headGeo, headMat, crowdCap);
    this.crowdHeadInst.frustumCulled = false;
    this.crowdHeadInst.count = 0;

    this.scene.add(this.crowdTorsoInst, this.crowdHeadInst);
  }

  private npcCellKey(x: number, z: number): number {
    const cx = Math.floor(x / this.NPC_CELL) + 512;
    const cz = Math.floor(z / this.NPC_CELL) + 512;
    return (cx << 12) ^ cz;
  }

  private registerNpcInGrid(npc: NpcActor) {
    const key = this.npcCellKey(npc.x, npc.z);
    npc.npcBucketKey = key;
    let bucket = this.npcBuckets.get(key);
    if (!bucket) {
      bucket = [];
      this.npcBuckets.set(key, bucket);
    }
    bucket.push(npc);
  }

  private updateNpcSpatialCell(npc: NpcActor) {
    const newKey = this.npcCellKey(npc.x, npc.z);
    if (npc.npcBucketKey === newKey) return;
    if (npc.npcBucketKey !== undefined) {
      const oldBucket = this.npcBuckets.get(npc.npcBucketKey);
      if (oldBucket) {
        const idx = oldBucket.indexOf(npc);
        if (idx !== -1) {
          const last = oldBucket.pop()!;
          if (idx < oldBucket.length) oldBucket[idx] = last;
        }
      }
    }
    npc.npcBucketKey = newKey;
    let nextBucket = this.npcBuckets.get(newKey);
    if (!nextBucket) {
      nextBucket = [];
      this.npcBuckets.set(newKey, nextBucket);
    }
    nextBucket.push(npc);
  }

  private queryNearbyNpcs(x: number, z: number, radius: number, out: NpcActor[]): NpcActor[] {
    out.length = 0;
    const minCx = Math.floor((x - radius) / this.NPC_CELL) + 512;
    const maxCx = Math.floor((x + radius) / this.NPC_CELL) + 512;
    const minCz = Math.floor((z - radius) / this.NPC_CELL) + 512;
    const maxCz = Math.floor((z + radius) / this.NPC_CELL) + 512;
    for (let cx = minCx; cx <= maxCx; cx++) {
      for (let cz = minCz; cz <= maxCz; cz++) {
        const bucket = this.npcBuckets.get((cx << 12) ^ cz);
        if (!bucket) continue;
        for (let i = 0; i < bucket.length; i++) {
          out.push(bucket[i]);
        }
      }
    }
    return out;
  }

  private syncNpcVisualPools(playerX: number, playerZ: number) {
    if (!this.crowdTorsoInst || !this.crowdHeadInst) return;

    const nearCiv = this._nearCiv;
    const nearMil = this._nearMil;
    const farCrowd = this._farCrowd;
    const detailCivs = this._detailCivs;
    const detailMils = this._detailMils;
    nearCiv.length = 0;
    nearMil.length = 0;
    farCrowd.length = 0;
    detailCivs.length = 0;
    detailMils.length = 0;

    const detailMaxSq = 145 * 145;
    const crowdMaxSq = 580 * 580;
    const nearby = this.queryNearbyNpcs(playerX, playerZ, 600, this._nearbyNpcScratch);

    for (let i = 0; i < nearby.length; i++) {
      const npc = nearby[i];
      if (npc.hp <= 0 || npc.model) continue;
      const dx = npc.x - playerX;
      const dz = npc.z - playerZ;
      const distSq = dx * dx + dz * dz;
      if (distSq > crowdMaxSq) continue;

      const isMil =
        npc.role === 'police' ||
        npc.role === 'jsdf' ||
        npc.role === 'dictator_soldier' ||
        npc.role === 'regional_soldier';

      if (distSq <= detailMaxSq) {
        if (isMil) nearMil.push({ npc, distSq });
        else nearCiv.push({ npc, distSq });
      } else {
        farCrowd.push(npc);
      }
    }

    nearCiv.sort((a, b) => a.distSq - b.distSq);
    nearMil.sort((a, b) => a.distSq - b.distSq);

    const civCap = this.npcCivPool.length;
    for (let i = 0; i < nearCiv.length; i++) {
      if (i < civCap) detailCivs.push(nearCiv[i].npc);
      else farCrowd.push(nearCiv[i].npc);
    }

    const milCap = this.npcMilPool.length;
    for (let i = 0; i < nearMil.length; i++) {
      if (i < milCap) detailMils.push(nearMil[i].npc);
      else farCrowd.push(nearMil[i].npc);
    }

    const applyPool = (
      pool: { refs: CharacterModelRefs; npcId: string | null }[],
      list: NpcActor[],
    ) => {
      for (let i = 0; i < pool.length; i++) {
        const slot = pool[i];
        const npc = list[i];
        if (!npc) {
          slot.npcId = null;
          slot.refs.group.visible = false;
          continue;
        }
        slot.npcId = npc.id;
        slot.refs.group.visible = true;
        slot.refs.group.position.set(npc.x, npc.y, npc.z);
        slot.refs.group.rotation.y = npc.yaw;
        const swing = Math.sin(npc.walkPhase) * 0.5;
        slot.refs.leftLeg.rotation.x = swing;
        slot.refs.rightLeg.rotation.x = -swing;

        const col = this.getNpcRoleColor(npc);
        const torsoMat = slot.refs.torso.material as THREE.MeshStandardMaterial;
        torsoMat.color.setHex(col);
        torsoMat.emissive.setHex(npc.hitFlash > 0 ? 0xffffff : 0x000000);
        const armMat = slot.refs.leftArm.material as THREE.MeshStandardMaterial;
        armMat.color.setHex(col);
      }
    };

    applyPool(this.npcCivPool, detailCivs);
    applyPool(this.npcMilPool, detailMils);

    const maxCrowd = Math.min(farCrowd.length, 900);
    for (let i = 0; i < maxCrowd; i++) {
      const npc = farCrowd[i];
      this._crowdDummy.position.set(npc.x, npc.y + 0.68, npc.z);
      this._crowdDummy.rotation.set(0, npc.yaw, 0);
      this._crowdDummy.scale.set(1, 1, 1);
      this._crowdDummy.updateMatrix();
      this.crowdTorsoInst.setMatrixAt(i, this._crowdDummy.matrix);
      this.crowdTorsoInst.setColorAt(i, this._crowdColor.setHex(this.getNpcRoleColor(npc)));

      this._crowdDummy.position.set(npc.x, npc.y + 1.56, npc.z);
      this._crowdDummy.updateMatrix();
      this.crowdHeadInst.setMatrixAt(i, this._crowdDummy.matrix);
    }
    this.crowdTorsoInst.count = maxCrowd;
    this.crowdHeadInst.count = maxCrowd;
    this.crowdTorsoInst.instanceMatrix.needsUpdate = true;
    this.crowdHeadInst.instanceMatrix.needsUpdate = true;
    if (this.crowdTorsoInst.instanceColor) {
      this.crowdTorsoInst.instanceColor.needsUpdate = true;
    }
  }

  private spawnNpc(
    role: NpcSpawnBlueprint['role'],
    faction: FactionId,
    name: string,
    x: number,
    z: number,
    tint?: number,
    nationId?: NationId,
  ) {
    const isBoss = role === 'dictator' || role === 'jsdf_commander' || role === 'nation_commander';
    const gy = getTerrainHeight(x, z);
    let model: CharacterModelRefs | undefined;
    if (isBoss) {
      model = createCharacterModel(role, tint);
      model.group.position.set(x, gy, z);
      this.scene.add(model.group);
    }
    const maxHp =
      isBoss
        ? 900
        : role === 'dictator_soldier' || role === 'regional_soldier'
          ? 135
          : role === 'jsdf'
            ? 130
            : role === 'police'
              ? 95
              : 55;
    const initialFaction: FactionId =
      role === 'regional_soldier' || role === 'nation_commander' ? 'neutral' : faction;
    const actor: NpcActor = {
      id: `${role}_${Math.random().toString(36).slice(2, 9)}`,
      role,
      faction: initialFaction,
      nationId,
      name,
      x,
      y: gy,
      z,
      yaw: Math.random() * Math.PI * 2,
      vx: 0,
      vz: 0,
      hp: maxHp,
      maxHp,
      walkPhase: Math.random() * 10,
      wanderTimer: Math.random() * 3,
      shootCooldown: 0.4 + Math.random() * 0.6,
      hitFlash: 0,
      homeX: x,
      homeZ: z,
      tint,
      model,
    };
    if (role === 'dictator') this.dictatorNpcRef = actor;
    if (role === 'jsdf_commander') this.jsdfCommanderRef = actor;
    if (role === 'nation_commander' && nationId) this.nationCommanders.set(nationId, actor);
    this.npcs.push(actor);
    if (
      role !== 'civilian' &&
      role !== 'dictator_citizen' &&
      role !== 'regional_citizen'
    ) {
      this.combatActiveNpcs.push(actor);
    }
    this.registerNpcInGrid(actor);
  }

  private spawnWildlife(
    species: WildlifeSpecies,
    name: string,
    x: number,
    z: number,
    aggressive: boolean,
    islandId?: string,
  ) {
    const model = createWildlifeModel(species);
    const isAquatic = species === 'shark' || species === 'fish';
    const gy = isAquatic ? (species === 'shark' ? -0.15 : -0.65) : getTerrainHeight(x, z);
    model.group.position.set(x, gy, z);
    this.scene.add(model.group);
    const maxHp =
      species === 'bear' ? 150 : species === 'shark' ? 115 : species === 'camel' || species === 'boar' ? 85 : 40;
    this.wildlife.push({
      id: `wild_${species}_${Math.random().toString(36).slice(2, 9)}`,
      species,
      name,
      x,
      y: gy,
      z,
      yaw: Math.random() * Math.PI * 2,
      hp: maxHp,
      maxHp,
      aggressive,
      islandId,
      homeX: x,
      homeZ: z,
      walkPhase: Math.random() * 10,
      wanderTimer: 1 + Math.random() * 4,
      attackCooldown: 0,
      hitFlash: 0,
      model,
    });
  }

  private spawnVehicle(
    kind: VehicleKind,
    name: string,
    plate: string,
    x: number,
    z: number,
    yaw: number,
    driver: 'none' | 'npc' | 'pursuit',
    npcTargetAxis: 'x' | 'z',
    npcDir: 1 | -1,
    colorHex?: number,
    pursuitFaction?: 'police' | 'jsdf' | 'jmsdf' | 'dictatorship' | 'player_nation',
    startY?: number,
    faction: FactionId = 'neutral',
    nationId?: NationId,
    signSpec?: VehicleSignSpec,
    trafficBounds?: { minX: number; maxX: number; minZ: number; maxZ: number },
  ): VehicleEntity {
    const model = createVehicleModel(kind, colorHex, faction, signSpec);
    const isWaterCraft =
      kind === 'speedboat' || kind === 'jmsdf_ship' || kind === 'battleship' || kind === 'aircraft_carrier';
    const gy = startY ?? (isWaterCraft ? 0.05 : getTerrainHeight(x, z));
    model.group.position.set(x, gy, z);
    model.group.rotation.y = yaw;
    this.scene.add(model.group);
    const maxHp = getVehicleMaxHp(kind);
    const entity: VehicleEntity = {
      id: `veh_${Math.random().toString(36).slice(2, 9)}`,
      kind,
      name,
      plate,
      faction,
      nationId,
      x,
      y: gy,
      z,
      yaw,
      pitch: 0,
      speed: 0,
      fuel: 100,
      hp: maxHp,
      maxHp,
      driver,
      pursuitFaction,
      shootCooldown: 1.0,
      npcTargetAxis,
      npcDir,
      trafficBounds,
      model,
    };
    this.vehicles.push(entity);
    return entity;
  }

  private spawnLootDrop(x: number, z: number, role: NpcSpawnBlueprint['role']) {
    const specs = rollNpcLootDrops(role);
    specs.forEach((spec, idx) => {
      const { kind, value, weaponId, colorHex: color } = spec;
      const spreadAngle = idx * Math.PI + Math.random() * 0.9;
      const spreadRadius = specs.length > 1 ? 0.85 : 0.35;
      const dropX = THREE.MathUtils.clamp(
        x + Math.cos(spreadAngle) * spreadRadius,
        -WORLD_HALF_EXTENT + 2,
        WORLD_HALF_EXTENT - 2,
      );
      const dropZ = THREE.MathUtils.clamp(
        z + Math.sin(spreadAngle) * spreadRadius,
        -WORLD_HALF_EXTENT + 2,
        WORLD_HALF_EXTENT - 2,
      );

      const group = new THREE.Group();
      const mat = new THREE.MeshStandardMaterial({
        color,
        emissive: color,
        emissiveIntensity: 1.05,
        roughness: 0.25,
        metalness: 0.35,
      });

      // Distinct 3D item silhouette per drop type
      if (kind === 'cash') {
        const stack = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.36, 0.48), mat);
        stack.position.y = 0.65;
        const strap = new THREE.Mesh(
          new THREE.BoxGeometry(0.2, 0.38, 0.5),
          new THREE.MeshStandardMaterial({ color: 0xfbbf24, emissive: 0xfbbf24, emissiveIntensity: 0.6 }),
        );
        strap.position.y = 0.65;
        group.add(stack, strap);
      } else if (kind === 'medkit') {
        const kit = new THREE.Mesh(
          new THREE.BoxGeometry(0.68, 0.46, 0.48),
          new THREE.MeshStandardMaterial({ color: 0xf8fafc, emissive: 0xf43f5e, emissiveIntensity: 0.35 }),
        );
        kit.position.y = 0.68;
        const crossA = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.12, 0.52), mat);
        crossA.position.y = 0.68;
        const crossB = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.32, 0.52), mat);
        crossB.position.y = 0.68;
        group.add(kit, crossA, crossB);
      } else if (kind === 'weapon') {
        const body = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.26, 0.92), mat);
        body.position.y = 0.72;
        const barrel = new THREE.Mesh(
          new THREE.CylinderGeometry(0.055, 0.055, 0.55, 8),
          new THREE.MeshStandardMaterial({ color: 0xe2e8f0, emissive: color, emissiveIntensity: 0.7 }),
        );
        barrel.rotation.x = Math.PI / 2;
        barrel.position.set(0, 0.76, -0.52);
        group.add(body, barrel);
      } else {
        const crate = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.52, 0.58), mat);
        crate.position.y = 0.68;
        group.add(crate);
      }

      // Glowing ground ring + translucent vertical beacon so drops are clearly visible
      const ringGeo = new THREE.RingGeometry(0.58, 0.92, 24);
      ringGeo.rotateX(-Math.PI / 2);
      const ring = new THREE.Mesh(
        ringGeo,
        new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, transparent: true, opacity: 0.85 }),
      );
      ring.position.y = 0.05;

      const beam = new THREE.Mesh(
        new THREE.CylinderGeometry(0.08, 0.24, 2.3, 10),
        new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.24, depthWrite: false }),
      );
      beam.position.y = 1.15;

      const dropY = this.insideBuilding.active ? 0 : Math.max(0, getTerrainHeight(dropX, dropZ));
      group.add(ring, beam);
      group.position.set(dropX, dropY, dropZ);
      this.scene.add(group);

      this.pickups.push({
        id: `drop_${Math.random().toString(36).slice(2, 9)}`,
        kind,
        value,
        weaponId,
        x: dropX,
        y: dropY,
        z: dropZ,
        mesh: group,
        age: 0,
      });
    });
  }

  private bindEvents() {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
    window.addEventListener('resize', this.onResize);
  }

  private onKeyDown = (e: KeyboardEvent) => {
    const code = e.code;
    this.keys.add(code);

    if (this.screen === 'title' && (code === 'Enter' || code === 'Space')) {
      e.preventDefault();
      this.startGame(this.gameMode);
      return;
    }

    if (code === 'Escape') {
      if (this.screen === 'playing') this.setScreen('paused');
      else if (this.screen === 'paused') this.setScreen('playing');
      return;
    }

    if (this.screen !== 'playing') return;

    if (this.activeCutscene?.active) {
      if (code === 'Enter' || code === 'Space') {
        e.preventDefault();
        this.advanceCutscene();
      }
      return;
    }

    if (this.activeArena?.kind === 'duel_1v1') {
      if (code === 'Space' || code === 'KeyJ') {
        e.preventDefault();
        this.triggerDuelMove('light');
        return;
      }
      if (code === 'KeyQ' || code === 'KeyK') {
        e.preventDefault();
        this.triggerDuelMove('heavy');
        return;
      }
      if (code === 'ShiftLeft' || code === 'KeyE' || code === 'KeyL') {
        e.preventDefault();
        this.triggerDuelMove('guard');
        return;
      }
      if (code === 'KeyF') {
        e.preventDefault();
        this.triggerDuelMove('dodge');
        return;
      }
    }

    if (this.activeArena?.kind === 'cover_shootout' && (code === 'Space' || code === 'KeyJ')) {
      e.preventDefault();
      this.triggerTapFire();
      return;
    }

    if (
      (code === 'ControlLeft' || code === 'ControlRight' || code === 'KeyX') &&
      !this.activeVehicle &&
      this.activeArena?.kind !== 'duel_1v1'
    ) {
      e.preventDefault();
      this.toggleCrouch();
      return;
    }

    if (code === 'KeyQ') this.switchProtagonist();
    else if (code === 'KeyT') this.toggleTransform();
    else if (code === 'KeyC' && !this.activeVehicle) this.toggleFocus();
    else if (code === 'KeyF') this.toggleVehicle();
    else if (code === 'KeyB') this.toggleAircraftBoost();
    else if (code === 'KeyE') this.interact();
    else if (code === 'KeyP') this.callbacks.onTogglePhone();
    else if (code === 'KeyM') this.toggleMute();
    else if (code === 'Digit1') this.selectWeaponSlot(0);
    else if (code === 'Digit2') this.selectWeaponSlot(1);
    else if (code === 'Digit3') this.selectWeaponSlot(2);
    else if (code === 'Digit4') this.selectWeaponSlot(3);
    else if (code === 'Digit5') this.selectWeaponSlot(4);
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
  };

  private onBlur = () => {
    this.keys.clear();
    this.isFiring = false;
    this.stickInput.x = 0;
    this.stickInput.y = 0;
  };

  private onResize = () => {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  // --- Public UI Controls ---

  public startGame(mode?: GameMode) {
    if (mode) {
      this.gameMode = mode;
    }
    if (this.gameMode === 'story') {
      this.crimeScore = 0;
      this.heat = { faceRecognized: false, outfitAlert: false, vehiclePlateKnown: false, witnesses: 0 };
      this.warActive = false;
      this.dictatorshipAlerted = false;
      this.alertedRegionalNations.clear();
      this.disguiseCompromised = false;
    }
    this.arrivedByCivilianCraft = false;
    this.civilianPeaceViolated = false;
    this.setScreen('playing');
    const cur = this.questManager.getCurrentMission();
    if (getModeRules(this.gameMode).storyCutscenesEnabled && !this.activeCutscene && !this.storyCompleted) {
      this.startCutscene(cur.id, 'intro');
    } else {
      this.showToast(`【OP ${cur.operationCode}】${cur.briefingSpeaker}: ${cur.briefingLine}`);
    }
    this.emitHud();
  }

  public setScreen(next: GameScreenState) {
    if (next === 'paused' && this.screen === 'playing') {
      this.saveToSlot('autosave', true);
    }
    this.screen = next;
    document.body.dataset.state = next;
    this.keys.clear();
    this.isFiring = false;
    this.emitHud();
  }

  public restartGame(mode?: GameMode) {
    if (mode) {
      this.gameMode = mode;
    }
    this.storyCompleted = false;
    this.activeCutscene = null;
    this.cutsceneNpcActors.kujo.group.visible = false;
    this.cutsceneNpcActors.kiryu.group.visible = false;
    this.cutsceneNpcActors.mochizuki.group.visible = false;
    this.protagonists = JSON.parse(JSON.stringify(INITIAL_PROTAGONISTS));
    this.activeId = 'kotaro';
    this.sharedCash = 45000;
    this.relationshipScore = 76;
    this.crimeScore = 0;
    this.heat = { faceRecognized: false, outfitAlert: false, vehiclePlateKnown: false, witnesses: 0 };
    this.disguiseCompromised = false;
    this.warActive = false;
    this.playerOwnsNation = false;
    this.controlledSide = 'none';
    this.dictatorDefeated = false;
    this.dictatorshipAlerted = false;
    this.dictRetaliationTimer = 0;
    this.alertedRegionalNations.clear();
    this.regionalRetaliationTimer = 0;
    this.forceOrder = 'attack_tsukuba';
    this.actorPositions = {
      kotaro: { x: 0, y: 0, z: 8, yaw: 0, walkPhase: 0 },
      yuri: { x: 2.2, y: 0, z: 9.5, yaw: 0, walkPhase: 0 },
    };
    this.activeVehicle = null;
    this.aircraftBoost = false;
    this.arrivedByCivilianCraft = false;
    this.civilianPeaceViolated = false;
    if (this.activeArena) this.exitEncounterArena(true);
    if (this.insideBuilding.active) this.exitBuildingInterior();
    this.storyGuardMissionIdSpawned = null;
    this.arenaExitCooldown = 0;
    this.nationWar.reset();
    this.questManager.reset();
    this.setScreen('playing');
    if (getModeRules(this.gameMode).storyCutscenesEnabled) {
      this.startCutscene(this.questManager.getCurrentMission().id, 'intro');
    } else {
      this.showToast('オープンワールド編：つくば市へ再出撃！');
    }
  }

  private syncNationFactions() {
    for (const n of this.combatActiveNpcs) {
      if (n.hp <= 0 || !n.nationId) continue;
      if (this.nationWar.isFriendlyNation(n.nationId)) {
        this.alertedRegionalNations.delete(n.nationId);
        n.faction = 'player_nation';
      } else if (this.nationWar.getState(n.nationId).conquered) {
        this.alertedRegionalNations.delete(n.nationId);
        if (n.role === 'regional_soldier' || n.role === 'nation_commander') {
          n.faction = 'neutral';
        }
      } else if (this.nationWar.isEnemyNation(n.nationId)) {
        if (n.role === 'regional_soldier' || n.role === 'nation_commander' || n.role === 'dictator_soldier' || n.role === 'dictator') {
          n.faction = 'dictatorship';
        }
      } else if (n.role === 'regional_soldier' || n.role === 'nation_commander') {
        n.faction = 'neutral';
      }
    }
    for (let i = this.vehicles.length - 1; i >= 0; i--) {
      const v = this.vehicles[i];
      if (v.hp <= 0 || !v.nationId) continue;
      if (this.nationWar.isFriendlyNation(v.nationId)) {
        v.faction = 'player_nation';
        if (v.driver === 'pursuit') v.pursuitFaction = 'player_nation';
      } else if (this.nationWar.getState(v.nationId).conquered) {
        if (v.driver === 'pursuit') {
          this.scene.remove(v.model.group);
          this.vehicles.splice(i, 1);
          continue;
        }
        v.faction = 'neutral';
      } else if (this.nationWar.isEnemyNation(v.nationId)) {
        if (v.nationId !== 'tsukuba') v.faction = 'dictatorship';
      } else if (v.nationId !== 'tsukuba' && v.nationId !== 'arcadia') {
        v.faction = 'neutral';
      }
    }
  }

  public declareWarOnNation(id: NationId) {
    const res = this.nationWar.declareWarAgainst(id);
    if (!res.ok) {
      this.showToast(res.message);
      this.emitHud();
      return;
    }
    this.warActive = true;
    this.syncNationFactions();
    if (id === 'arcadia' && !this.dictatorDefeated) {
      this.triggerDictatorshipAlert();
    }
    soundFX.playSirenPulse();
    this.showToast(res.message);
    this.pushSnsPost('国際戦況速報', '@war_theater', res.message, '#全面戦争');
    this.emitHud();
  }

  public recruitAllyNation(id: NationId) {
    const res = this.nationWar.recruitSurrenderedNation(id);
    if (res.ok) {
      this.playerOwnsNation = true;
      this.syncNationFactions();
      soundFX.playMissionComplete();
      this.pushSnsPost('同盟外交速報', '@coalition_hq', res.message, '#同盟結成');
      this.triggerQuestEvent('conquered_nation', { nationId: id });
      this.syncMissionAutoCompletion();
    }
    this.showToast(res.message);
    this.emitHud();
  }

  public deployToCurrentMission() {
    const cur = this.questManager.getCurrentMission();
    if (this.activeArena) {
      this.exitEncounterArena(true);
    }
    this.arenaExitCooldown = 0;
    this.storyGuardMissionIdSpawned = null;
    if (this.insideBuilding.active) {
      this.exitBuildingInterior();
    }
    if (this.activeVehicle) {
      this.activeVehicle.driver = 'none';
      this.activeVehicle.speed = 0;
      this.activeVehicle = null;
      this.aircraftBoost = false;
    }

    // Choose safe dry exterior drop point near objective
    let tx = cur.targetX;
    let tz = cur.targetZ;
    if (cur.id === 'm1_tx_mart' || cur.id === 'm2_safehouse_heat' || cur.id === 'm3_bank_vault') {
      tz += 7;
    } else if (cur.objectiveKind === 'defeat_dictator') {
      tz += 10;
    } else {
      tz += 18;
    }

    if (isWaterAt(tx, tz)) {
      const candidates = [
        [0, 14],
        [14, 0],
        [-14, 0],
        [0, -14],
        [18, 18],
        [-18, -18],
      ];
      for (const [ox, oz] of candidates) {
        if (!isWaterAt(cur.targetX + ox, cur.targetZ + oz)) {
          tx = cur.targetX + ox;
          tz = cur.targetZ + oz;
          break;
        }
      }
    }

    const resolved = resolveCircleVsGrid(
      tx,
      tz,
      0.85,
      this.exteriorColliderGrid,
      this._nearbyColliders,
      WORLD_HALF_EXTENT,
    );
    tx = resolved.x;
    tz = resolved.z;

    const ty = getTerrainHeight(tx, tz);
    const faceYaw = Math.atan2(-(cur.targetX - tx), -(cur.targetZ - tz));
    this.actorPositions[this.activeId] = { x: tx, y: ty, z: tz, yaw: faceYaw, walkPhase: 0 };
    this.actorModels[this.activeId].group.visible = true;
    this.actorModels[this.activeId].group.position.set(tx, ty, tz);
    this.actorModels[this.activeId].group.rotation.y = faceYaw;

    const partnerId = this.activeId === 'kotaro' ? 'yuri' : 'kotaro';
    const px = tx + 2.2;
    const pz = tz + 1.8;
    const py = getTerrainHeight(px, pz);
    this.actorPositions[partnerId] = {
      x: px,
      y: py,
      z: pz,
      yaw: faceYaw,
      walkPhase: 0,
    };
    this.actorModels[partnerId].group.visible = true;
    this.actorModels[partnerId].group.position.set(px, py, pz);
    this.actorModels[partnerId].group.rotation.y = faceYaw;

    this.cameraYaw = faceYaw;
    if (this.skyDomeRefs) {
      this.skyDomeRefs.group.visible = true;
    }
    this.camera.fov = 62;
    this.camera.updateProjectionMatrix();
    this.camPos.set(
      tx + Math.sin(faceYaw) * 7.8,
      ty + 2.6,
      tz + Math.cos(faceYaw) * 7.8,
    );
    this.camLook.set(tx, ty + 2.1, tz);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);
    this.sunLight.position.set(tx + 110, 180, tz + 95);
    this.sunLight.target.position.set(tx, 0, tz);

    this.screen = 'playing';
    document.body.dataset.state = 'playing';
    soundFX.playPickup(true);
    this.showToast(`【OP ${cur.operationCode} 現地展開】${cur.briefingSpeaker}${cur.briefingLine}`);
    this.renderer.render(this.scene, this.camera);
    this.emitHud();
  }

  private cloneProtagonists(): Record<ProtagonistId, ProtagonistProfile> {
    return {
      kotaro: {
        ...this.protagonists.kotaro,
        lifestyle: { ...this.protagonists.kotaro.lifestyle },
      },
      yuri: {
        ...this.protagonists.yuri,
        lifestyle: { ...this.protagonists.yuri.lifestyle },
      },
    };
  }

  public exportSaveData(slotId: SaveSlotId): GameSaveData {
    const activePose = this.actorPositions[this.activeId];
    const partnerId: ProtagonistId = this.activeId === 'kotaro' ? 'yuri' : 'kotaro';
    const partnerPose = this.actorPositions[partnerId];
    const savePos = (id: ProtagonistId) => {
      if (this.activeArena) {
        const offset = id === this.activeId ? 0 : 2;
        return {
          x: this.arenaReturnPose.x + offset,
          y: this.arenaReturnPose.y,
          z: this.arenaReturnPose.z,
          yaw: this.arenaReturnPose.yaw,
          walkPhase: 0,
        };
      }
      if (this.insideBuilding.active) {
        const offset = id === this.activeId ? 0 : 2;
        const rx = this.insideBuilding.returnX + offset;
        const rz = this.insideBuilding.returnZ;
        return { x: rx, y: getTerrainHeight(rx, rz), z: rz, yaw: 0, walkPhase: 0 };
      }
      const p = id === this.activeId ? activePose : partnerPose;
      return { x: p.x, y: p.y, z: p.z, yaw: p.yaw, walkPhase: p.walkPhase };
    };
    const pos = savePos(this.activeId);
    const curMission = this.questManager.getCurrentMission();
    const curNation = findAnyNationAt(pos.x, pos.z);
    const commanderStates: Record<string, { alive: boolean; hp: number }> = {
      tsukuba: {
        alive: !!this.jsdfCommanderRef && this.jsdfCommanderRef.hp > 0,
        hp: Math.max(0, Math.round(this.jsdfCommanderRef?.hp ?? 0)),
      },
      arcadia: {
        alive: !!this.dictatorNpcRef && this.dictatorNpcRef.hp > 0,
        hp: Math.max(0, Math.round(this.dictatorNpcRef?.hp ?? 0)),
      },
    };
    for (const [nid, cmd] of this.nationCommanders.entries()) {
      commanderStates[nid] = {
        alive: cmd.hp > 0,
        hp: Math.max(0, Math.round(cmd.hp)),
      };
    }

    return {
      version: 1,
      gameMode: this.gameMode,
      storyCompleted: this.storyCompleted,
      meta: {
        slotId,
        label: SAVE_SLOT_LABELS[slotId],
        savedAt: new Date().toISOString(),
        gameMode: this.gameMode,
        missionTitle: `${curMission.operationCode}: ${curMission.title}`,
        missionStep: curMission.stepNumber,
        sharedCash: Math.round(this.sharedCash),
        nationName: curNation ? curNation.jpName : 'ワールド大洋海域',
        conqueredCount: this.nationWar.getConqueredIds().length,
        playTimeSeconds: Math.round(this.stats.playTimeSeconds),
      },
      activeId: this.activeId,
      protagonists: this.cloneProtagonists(),
      sharedCash: this.sharedCash,
      relationshipScore: this.relationshipScore,
      crimeScore: this.crimeScore,
      heat: { ...this.heat },
      weather: this.weather,
      timeOfDay: this.timeOfDay,
      equippedWeapon: this.equippedWeapon,
      carriedWeapons: [...this.carriedWeapons],
      trunkWeapons: [...this.trunkWeapons],
      ammo: { ...this.ammo },
      actorPositions: {
        kotaro: savePos('kotaro'),
        yuri: savePos('yuri'),
      },
      cameraYaw: this.cameraYaw,
      warActive: this.warActive,
      autoWarEnabled: this.autoWarEnabled,
      playerOwnsNation: this.playerOwnsNation,
      controlledSide: this.controlledSide,
      dictatorDefeated: this.dictatorDefeated,
      dictatorshipAlerted: this.dictatorshipAlerted,
      alertedRegionalNations: Array.from(this.alertedRegionalNations),
      forceOrder: this.forceOrder,
      snsPosts: this.snsPosts.slice(0, 15).map((p) => ({ ...p })),
      stats: { ...this.stats },
      questState: this.questManager.getState(),
      nationWarState: this.nationWar.exportSaveData(),
      commanderStates,
    };
  }

  public loadSaveData(data: GameSaveData): boolean {
    if (!data || data.version !== 1) return false;

    this.gameMode = data.gameMode ?? 'open_world';
    this.storyCompleted = Boolean(data.storyCompleted);
    this.activeCutscene = null;
    this.cutsceneNpcActors.kujo.group.visible = false;
    this.cutsceneNpcActors.kiryu.group.visible = false;
    this.cutsceneNpcActors.mochizuki.group.visible = false;

    if (this.activeArena) {
      this.exitEncounterArena(false);
    }
    this.arenaExitCooldown = 0;
    if (this.insideBuilding.active) {
      this.exitBuildingInterior();
    }
    if (this.activeVehicle) {
      this.activeVehicle.driver = 'none';
      this.activeVehicle.speed = 0;
      this.activeVehicle = null;
      this.aircraftBoost = false;
    }

    this.activeId = data.activeId === 'yuri' ? 'yuri' : 'kotaro';
    this.protagonists = {
      kotaro: {
        ...INITIAL_PROTAGONISTS.kotaro,
        ...(data.protagonists?.kotaro ?? {}),
        lifestyle: {
          ...INITIAL_PROTAGONISTS.kotaro.lifestyle,
          ...(data.protagonists?.kotaro?.lifestyle ?? {}),
        },
      },
      yuri: {
        ...INITIAL_PROTAGONISTS.yuri,
        ...(data.protagonists?.yuri ?? {}),
        lifestyle: {
          ...INITIAL_PROTAGONISTS.yuri.lifestyle,
          ...(data.protagonists?.yuri?.lifestyle ?? {}),
        },
      },
    };
    this.sharedCash = Number.isFinite(data.sharedCash) ? data.sharedCash : 45000;
    this.relationshipScore = Number.isFinite(data.relationshipScore) ? data.relationshipScore : 76;
    this.crimeScore = this.gameMode === 'story' ? 0 : Number.isFinite(data.crimeScore) ? data.crimeScore : 0;
    this.heat =
      this.gameMode === 'story' || !data.heat
        ? { faceRecognized: false, outfitAlert: false, vehiclePlateKnown: false, witnesses: 0 }
        : { ...data.heat };
    this.disguiseCompromised = false;
    this.arrivedByCivilianCraft = false;
    this.civilianPeaceViolated = false;
    this.weather = data.weather ?? 'clear';
    this.timeOfDay = Number.isFinite(data.timeOfDay) ? data.timeOfDay : 15.5;
    this.equippedWeapon = data.equippedWeapon ?? 'pistol';
    this.carriedWeapons =
      Array.isArray(data.carriedWeapons) && data.carriedWeapons.length > 0
        ? [...data.carriedWeapons]
        : ['pistol', 'smg', 'knife'];
    if (!this.carriedWeapons.includes('knife')) {
      this.carriedWeapons.push('knife');
    }
    this.trunkWeapons = Array.isArray(data.trunkWeapons)
      ? data.trunkWeapons.filter((w) => w !== 'knife')
      : ['assault_rifle', 'rail_carbine'];
    if (data.ammo) {
      this.ammo = { ...this.ammo, ...data.ammo, knife: 999 };
    }

    (['kotaro', 'yuri'] as ProtagonistId[]).forEach((pid) => {
      const savedPose = data.actorPositions?.[pid];
      const sx = THREE.MathUtils.clamp(savedPose?.x ?? (pid === 'kotaro' ? 0 : 2.2), -WORLD_HALF_EXTENT + 20, WORLD_HALF_EXTENT - 20);
      const sz = THREE.MathUtils.clamp(savedPose?.z ?? (pid === 'kotaro' ? 8 : 9.5), -WORLD_HALF_EXTENT + 20, WORLD_HALF_EXTENT - 20);
      const gy = isWaterAt(sx, sz) ? -0.42 : getTerrainHeight(sx, sz);
      const sy = savedPose && Number.isFinite(savedPose.y) && savedPose.y > gy ? savedPose.y : gy;
      const yaw = Number.isFinite(savedPose?.yaw) ? savedPose.yaw : 0;
      this.actorPositions[pid] = {
        x: sx,
        y: sy,
        z: sz,
        yaw,
        walkPhase: savedPose?.walkPhase ?? 0,
      };
      const mdl = this.actorModels[pid];
      mdl.group.visible = true;
      mdl.group.position.set(sx, sy, sz);
      mdl.group.rotation.y = yaw;
      if (mdl.transformAuraGroup) {
        mdl.transformAuraGroup.visible = this.protagonists[pid].isTransformed;
      }
    });

    this.cameraYaw = Number.isFinite(data.cameraYaw) ? data.cameraYaw : 0;
    const pNow = this.actorPositions[this.activeId];
    if (this.skyDomeRefs) {
      this.skyDomeRefs.group.visible = true;
    }
    this.camera.fov = 62;
    this.camera.updateProjectionMatrix();
    this.camPos.set(
      pNow.x + Math.sin(this.cameraYaw) * 7.5,
      pNow.y + 3.2,
      pNow.z + Math.cos(this.cameraYaw) * 7.5,
    );
    this.camLook.set(pNow.x, pNow.y + 2.1, pNow.z);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);
    this.sunLight.position.set(pNow.x + 110, 180, pNow.z + 95);
    this.sunLight.target.position.set(pNow.x, 0, pNow.z);

    if (this.gameMode === 'story') {
      this.warActive = false;
      this.dictatorshipAlerted = false;
      this.alertedRegionalNations.clear();
    } else {
      this.warActive = Boolean(data.warActive);
      this.dictatorshipAlerted = Boolean(data.dictatorshipAlerted);
      this.alertedRegionalNations = new Set(data.alertedRegionalNations ?? []);
    }
    this.autoWarEnabled = data.autoWarEnabled ?? true;
    this.playerOwnsNation = Boolean(data.playerOwnsNation);
    this.controlledSide = data.controlledSide ?? 'none';
    this.dictatorDefeated = Boolean(data.dictatorDefeated);
    this.forceOrder = data.forceOrder ?? 'attack_tsukuba';
    if (Array.isArray(data.snsPosts) && data.snsPosts.length > 0) {
      this.snsPosts = data.snsPosts.map((p) => ({ ...p }));
    }
    if (data.stats) {
      this.stats = { ...data.stats };
    }

    this.questManager.loadState(data.questState);
    this.nationWar.loadSaveData(data.nationWarState);

    const syncCommander = (npc: NpcActor | null, nid: NationId) => {
      if (!npc) return;
      const savedCmd = data.commanderStates?.[nid];
      const conquered = this.nationWar.getState(nid).conquered;
      const alive = savedCmd ? savedCmd.alive && !conquered : !conquered;
      if (!alive) {
        npc.hp = 0;
        if (npc.model) this.scene.remove(npc.model.group);
      } else {
        npc.hp = savedCmd && savedCmd.hp > 0 ? Math.min(npc.maxHp, savedCmd.hp) : npc.maxHp;
        npc.x = npc.homeX;
        npc.z = npc.homeZ;
        npc.y = getTerrainHeight(npc.homeX, npc.homeZ);
        this.updateNpcSpatialCell(npc);
        if (npc.model) {
          npc.model.group.position.set(npc.x, npc.y, npc.z);
          npc.model.group.visible = true;
          this.scene.add(npc.model.group);
        }
      }
    };
    syncCommander(this.jsdfCommanderRef, 'tsukuba');
    syncCommander(this.dictatorNpcRef, 'arcadia');
    for (const [nid, cmd] of this.nationCommanders.entries()) {
      syncCommander(cmd, nid);
    }

    this.syncNationFactions();
    this.applyTimeAndWeatherVisuals();
    this.keys.clear();
    this.isFiring = false;
    this.screen = 'playing';
    document.body.dataset.state = 'playing';
    const cur = this.questManager.getCurrentMission();
    this.showToast(`「${data.meta.label}」から再開！（OP ${cur.operationCode} · ${cur.title}）`);
    this.renderer.render(this.scene, this.camera);
    this.emitHud();
    return true;
  }

  public saveToSlot(slotId: SaveSlotId, silent = false): boolean {
    const ok = writeGameSave(slotId, this.exportSaveData(slotId));
    if (!silent) {
      this.showToast(
        ok
          ? `「${SAVE_SLOT_LABELS[slotId]}」にセーブしました！`
          : 'セーブに失敗しました（ブラウザ保存領域を確認してください）',
      );
      this.emitHud();
    }
    return ok;
  }

  public loadFromSlot(slotId: SaveSlotId): boolean {
    const data = readGameSave(slotId);
    if (!data) {
      this.showToast(`「${SAVE_SLOT_LABELS[slotId]}」にセーブデータがありません`);
      return false;
    }
    return this.loadSaveData(data);
  }

  public continueFromLatestSave(): boolean {
    const latest = getLatestSaveMeta();
    if (!latest) return false;
    return this.loadFromSlot(latest.slotId);
  }

  public deployNationBranch(id: NationId, branch: 'army' | 'navy' | 'air') {
    const res = this.nationWar.deployBranch(id, branch);
    this.showToast(res.message);
    if (res.ok) {
      this.syncNationFactions();
      // Also spawn active 3D coalition support units when player owns a nation
      if (this.playerOwnsNation) {
        const def = getNationDef(id);
        const player = this.actorPositions[this.activeId];
        if (branch === 'air') {
          this.spawnVehicle(
            'fighter_jet',
            `${def.capitalName} 同盟戦闘機`,
            `${id.toUpperCase()}-ALLY`,
            THREE.MathUtils.clamp(player.x + 90, -WORLD_HALF_EXTENT + 120, WORLD_HALF_EXTENT - 120),
            THREE.MathUtils.clamp(player.z - 50, -WORLD_HALF_EXTENT + 120, WORLD_HALF_EXTENT - 120),
            0,
            'pursuit',
            'x',
            1,
            def.colorHex,
            'player_nation',
            74,
            'player_nation',
            id,
          );
        } else if (branch === 'navy') {
          const hdx = def.harborX - def.centerX;
          const hdz = def.harborZ - def.centerZ;
          const hlen = Math.hypot(hdx, hdz) || 1;
          const sx = def.centerX + (hdx / hlen) * (def.landRadius + 200);
          const sz = def.centerZ + (hdz / hlen) * (def.landRadius + 200);
          this.spawnVehicle(
            'battleship',
            def.battleshipNames[0],
            `${id.toUpperCase()}-ALLYBB`,
            isWaterAt(sx, sz) ? sx : 1380,
            isWaterAt(sx, sz) ? sz : -280,
            0,
            'pursuit',
            'z',
            1,
            undefined,
            'player_nation',
            0.05,
            'player_nation',
            id,
            { text: def.battleshipNames[0], bg: '#0f172a', fg: def.color, border: def.color },
          );
        } else {
          const sx = THREE.MathUtils.clamp(player.x + 28, -WORLD_HALF_EXTENT + 80, WORLD_HALF_EXTENT - 80);
          const sz = THREE.MathUtils.clamp(player.z + 28, -WORLD_HALF_EXTENT + 80, WORLD_HALF_EXTENT - 80);
          if (!isWaterAt(sx, sz)) {
            this.spawnNpc('regional_soldier', 'player_nation', `${def.capitalName} 連合歩兵`, sx, sz, def.colorHex, id);
          }
        }
      }
      soundFX.playPickup(true);
    }
    this.emitHud();
  }

  public setRespawnCapitalNation(id: NationId) {
    const res = this.nationWar.setRespawnNation(id);
    if (res.ok) {
      this.showToast(`リスポーン首都を「${res.capitalName}」に設定しました`);
    } else {
      this.showToast('占拠済みの国家の首都のみ選択できます');
    }
    this.emitHud();
  }

  public ceasefireAllNations() {
    const msg = this.nationWar.declareCeasefireAll();
    this.warActive = false;
    this.alertedRegionalNations.clear();
    this.syncNationFactions();
    this.showToast(msg);
    this.emitHud();
  }

  public respawnAtSelectedCapital() {
    const rid = this.nationWar.getRespawnNationId();
    const def = getNationDef(rid);
    (['kotaro', 'yuri'] as ProtagonistId[]).forEach((id) => {
      this.protagonists[id].hp = this.protagonists[id].maxHp;
      this.protagonists[id].focus = 100;
      this.protagonists[id].transformEnergy = 100;
      this.protagonists[id].lifestyle.hunger = 100;
    });
    this.crimeScore = 0;
    this.heat = { faceRecognized: false, outfitAlert: false, vehiclePlateKnown: false, witnesses: 0 };
    this.disguiseCompromised = false;
    this.arrivedByCivilianCraft = false;
    this.civilianPeaceViolated = false;
    this.activeVehicle = null;
    this.aircraftBoost = false;
    if (this.insideBuilding.active) this.exitBuildingInterior();

    const gy = getTerrainHeight(def.respawnX, def.respawnZ);
    this.actorPositions[this.activeId] = { x: def.respawnX, y: gy, z: def.respawnZ, yaw: 0, walkPhase: 0 };
    const partnerId = this.activeId === 'kotaro' ? 'yuri' : 'kotaro';
    this.actorPositions[partnerId] = { x: def.respawnX + 2.2, y: gy, z: def.respawnZ + 1.5, yaw: 0, walkPhase: 0 };
    this.actorModels.kotaro.group.visible = true;
    this.actorModels.yuri.group.visible = true;

    // Ensure a civilian ultra-high-speed jet is parked cleanly near the selected respawn plaza
    let jx = def.respawnX + 26;
    let jz = def.respawnZ + 8;
    if (isWaterAt(jx, jz)) {
      jx = def.centerX + 36;
      jz = def.centerZ + 36;
    }
    const jgy = Math.max(0, getTerrainHeight(jx, jz));
    if (
      this.civilianSupersonicJetRef &&
      this.civilianSupersonicJetRef.hp > 0 &&
      this.civilianSupersonicJetRef.driver === 'none'
    ) {
      this.civilianSupersonicJetRef.x = jx;
      this.civilianSupersonicJetRef.y = jgy;
      this.civilianSupersonicJetRef.z = jz;
      this.civilianSupersonicJetRef.speed = 0;
      this.civilianSupersonicJetRef.fuel = 100;
      this.civilianSupersonicJetRef.model.group.position.set(jx, jgy, jz);
    } else if (!this.civilianSupersonicJetRef || this.civilianSupersonicJetRef.hp <= 0) {
      this.civilianSupersonicJetRef = this.spawnVehicle(
        'fighter_jet',
        '民間超高速ジェット コンコルド改',
        'CIV-HYPER01',
        jx,
        jz,
        0,
        'none',
        'x',
        1,
        0xf8fafc,
        undefined,
        jgy,
        'neutral',
      );
    }

    this.setScreen('playing');
    this.showToast(`${def.capitalName}（${def.jpName}）でリスポーンしました！`);
  }

  private triggerDictatorshipAlert() {
    if (!getModeRules(this.gameMode).baseIntrusionAlertsEnabled) return;
    if (this.dictatorDefeated || this.dictatorshipAlerted) return;
    this.dictatorshipAlerted = true;
    this.dictRetaliationTimer = Math.min(this.dictRetaliationTimer, 0.35);
    soundFX.playSirenPulse();
    this.showToast('警告！アルカディア独裁国家が迎撃態勢！総統を倒すまで戦闘機・ヘリ・戦闘車両が出撃！');
    this.pushSnsPost(
      'アルカディア帝国 防空指令部',
      '@arcadia_command',
      '【緊急迎撃発令】攻撃を検知！独裁者防衛のため帝国空軍の戦闘機・攻撃ヘリ・装甲部隊を緊急スクランブル！',
      '#独裁国家迎撃',
    );
  }

  private triggerRegionalNationAlert(id: NationId, reason: 'intrusion' | 'attack' = 'intrusion') {
    if (!getModeRules(this.gameMode).baseIntrusionAlertsEnabled) return;
    if (id === 'tsukuba' || id === 'arcadia') return;
    if (this.nationWar.isFriendlyNation(id) || this.nationWar.getState(id).conquered) return;
    if (this.alertedRegionalNations.has(id)) return;

    this.alertedRegionalNations.add(id);
    this.regionalRetaliationTimer = Math.min(this.regionalRetaliationTimer, 0.35);
    const def = getNationDef(id);
    soundFX.playSirenPulse();
    this.showToast(
      reason === 'intrusion'
        ? `警告！${def.baseName}への無断侵入を検知！${def.jpName}軍（戦闘機・ヘリ・装甲部隊）が迎撃開始！`
        : `緊急迎撃！${def.jpName}軍が反撃態勢！司令官 ${def.leaderName} を倒すまで攻撃継続！`,
    );
    this.pushSnsPost(
      `${def.capitalName} 防空指令部`,
      `@${def.id}_defense`,
      reason === 'intrusion'
        ? `【軍事区域侵入警報】${def.baseName}への侵入を確認！${def.jpName}防衛軍が戦闘機・攻撃ヘリ・装甲部隊で迎撃中！`
        : `【交戦警報】${def.jpName}防衛軍が迎撃態勢へ移行！`,
      '#軍事基地迎撃',
    );
  }

  public toggleAutoWar() {
    this.autoWarEnabled = !this.autoWarEnabled;
    this.showToast(
      this.autoWarEnabled
        ? '自律開戦トリガー ON（警察・自衛隊車両で対岸国を攻撃すると開戦）'
        : '自律開戦トリガー OFF',
    );
    this.emitHud();
  }

  public setBranchAssignment(branch: MilitaryBranch, assignment: MilitaryAssignment) {
    const res = this.nationWar.setBranchAssignment(branch, assignment);
    if (!this.playerOwnsNation) {
      this.showToast('先にどこかの国の司令官・指導者を倒すと各軍種が命令を実行します！');
      this.emitHud();
      return;
    }
    this.showToast(res.message);
    this.emitHud();
  }

  public setForceOrder(order: ForceCommandOrder) {
    this.forceOrder = order;
    const homeId: NationId =
      this.nationWar.getControlledOrAlliedIds()[0] ??
      (this.controlledSide === 'dictatorship' ? 'arcadia' : 'tsukuba');
    const snapTarget = this.nationWar.getSnapshot(0, 0).activeTargetNationId;
    const enemyIds = this.nationWar.getEnemyNationIds();
    const defaultEnemy: NationId =
      snapTarget ??
      enemyIds[0] ??
      (this.controlledSide === 'tsukuba' ? 'arcadia' : 'tsukuba');
    this.nationWar.setAllBranchesOrder(order, homeId, defaultEnemy);

    if (!this.playerOwnsNation) {
      this.showToast('百里基地の自衛隊司令官または黄金宮殿の総統を倒すと全軍が作戦命令を実行します！');
      this.emitHud();
      return;
    }
    const homeDef = getNationDef(homeId);
    const targetDef = getNationDef(defaultEnemy);
    if (order === 'attack_tsukuba') {
      this.warActive = true;
      this.showToast(`全軍指令：${targetDef.capitalName}（${targetDef.jpName}）へ総攻撃！陸・海・空軍が進軍開始！`);
    } else if (order === 'escort_player') {
      this.showToast('全軍指令：プレイヤー周辺を護衛・追従せよ！');
    } else {
      this.showToast(`全軍指令：${homeDef.capitalName}・${homeDef.baseName}を防衛せよ！`);
    }
    this.emitHud();
  }

  public toggleWarWithTsukuba() {
    this.warActive = !this.warActive;
    if (this.warActive) {
      soundFX.playSirenPulse();
      if (this.controlledSide === 'tsukuba') {
        this.forceOrder = 'attack_tsukuba';
        this.nationWar.declareWarAgainst('arcadia');
        this.syncNationFactions();
        this.triggerDictatorshipAlert();
        this.showToast('対独裁国家 全面戦争を発令！自衛隊（陸・海・空）が海を越え進軍開始！');
        this.pushSnsPost(
          '国際緊急軍事速報',
          '@global_defense',
          '新司令官が率いるつくば自衛隊艦隊・航空隊が太平洋を越え独裁国家アルカディアへ進軍開始！',
          '#自衛隊反攻作戦',
        );
      } else if (this.controlledSide === 'dictatorship') {
        this.forceOrder = 'attack_tsukuba';
        this.nationWar.declareWarAgainst('tsukuba');
        this.syncNationFactions();
        this.showToast('対つくば全面戦争を発令！新帝国 陸・海・空軍が進軍開始！');
        this.pushSnsPost(
          '国際緊急軍事速報',
          '@global_defense',
          '新総統が指揮するアルカディア軍が太平洋を越えつくば方面へ進軍開始！両国が戦争状態に突入！',
          '#国家戦争勃発',
        );
      } else {
        this.nationWar.declareWarAgainst('arcadia');
        this.syncNationFactions();
        this.triggerDictatorshipAlert();
        this.showToast('全面戦争勃発！つくば軍と独裁国家が交戦開始！（司令官または総統を倒すと自軍を指揮可能）');
        this.pushSnsPost(
          '国際緊急軍事速報',
          '@global_defense',
          'つくば防衛軍と独裁国家アルカディア軍が全面交戦に突入！',
          '#国家戦争勃発',
        );
      }
    } else {
      this.nationWar.declareCeasefireAll();
      this.alertedRegionalNations.clear();
      this.syncNationFactions();
      this.showToast('停戦命令を発令しました');
    }
    this.emitHud();
  }

  public deployForce(branch: 'army' | 'navy' | 'air') {
    if (!this.playerOwnsNation) {
      this.showToast('先に百里基地の自衛隊司令官(X:382, Z:-316)または各国の指導者を倒してください！');
      return;
    }
    const homeId: NationId =
      this.nationWar.getControlledOrAlliedIds()[0] ??
      (this.controlledSide === 'dictatorship' ? 'arcadia' : 'tsukuba');
    const ecoRes = this.nationWar.deployBranch(homeId, branch);
    if (!ecoRes.ok) {
      this.showToast(ecoRes.message);
      this.emitHud();
      return;
    }

    const assign = this.nationWar.getBranchAssignments()[branch];
    if (assign.mode === 'attack_nation') {
      this.warActive = true;
    }
    const isJsdf = this.controlledSide === 'tsukuba';
    const player = this.actorPositions[this.activeId];
    const orderLabel =
      assign.mode === 'attack_nation'
        ? `${getNationDef(assign.nationId).capitalName}侵攻`
        : assign.mode === 'escort_player'
          ? '護衛任務'
          : `${getNationDef(assign.nationId).capitalName}防衛`;

    if (branch === 'army') {
      const targetDef = assign.mode !== 'escort_player' ? getNationDef(assign.nationId) : null;
      const baseX =
        targetDef && assign.mode === 'defend_nation'
          ? targetDef.centerX
          : targetDef && assign.mode === 'attack_nation' && Math.hypot(player.x - targetDef.centerX, player.z - targetDef.centerZ) > 900
            ? targetDef.centerX - Math.min(260, targetDef.landRadius * 0.4)
            : isWaterAt(player.x, player.z)
              ? getNationDef(homeId).centerX
              : THREE.MathUtils.clamp(player.x, -WORLD_HALF_EXTENT + 90, WORLD_HALF_EXTENT - 90);
      const baseZ =
        targetDef && (assign.mode === 'defend_nation' || (assign.mode === 'attack_nation' && Math.hypot(player.x - targetDef.centerX, player.z - targetDef.centerZ) > 900))
          ? targetDef.centerZ
          : THREE.MathUtils.clamp(player.z, -WORLD_HALF_EXTENT + 90, WORLD_HALF_EXTENT - 90);

      for (let i = 0; i < 4; i++) {
        const sx = THREE.MathUtils.clamp(baseX + (i - 1.5) * 10, -WORLD_HALF_EXTENT + 70, WORLD_HALF_EXTENT - 70);
        const sz = THREE.MathUtils.clamp(baseZ + 18, -WORLD_HALF_EXTENT + 70, WORLD_HALF_EXTENT - 70);
        if (!isWaterAt(sx, sz)) {
          this.spawnNpc(
            isJsdf ? 'jsdf' : 'dictator_soldier',
            'player_nation',
            isJsdf ? `自衛隊 突撃小隊 #${i + 1}` : `統合陸軍 派遣部隊 #${i + 1}`,
            sx,
            sz,
            isJsdf ? 0x16a34a : 0x0ea5e9,
            homeId,
          );
        }
      }
      const vehX = !isWaterAt(baseX + 8, baseZ) ? baseX + 8 : baseX;
      if (!isWaterAt(vehX, baseZ)) {
        this.spawnVehicle(
          'desert_buggy',
          isJsdf ? '陸上自衛隊 装甲戦闘バギー' : '統合陸軍 強襲バギー',
          isJsdf ? 'JSDF-ARMY' : 'ARMY-01',
          vehX,
          baseZ,
          0,
          'pursuit',
          'x',
          1,
          isJsdf ? 0x365314 : 0x0284c7,
          'player_nation',
          undefined,
          'player_nation',
          homeId,
        );
      }
      this.showToast(`陸軍部隊を出撃（${orderLabel} · ${ecoRes.message}）`);
    } else if (branch === 'navy') {
      const targetDef = assign.mode !== 'escort_player' ? getNationDef(assign.nationId) : getNationDef(homeId);
      const hdx = targetDef.harborX - targetDef.centerX;
      const hdz = targetDef.harborZ - targetDef.centerZ;
      const hlen = Math.hypot(hdx, hdz) || 1;
      const seaX =
        assign.mode === 'escort_player'
          ? THREE.MathUtils.clamp(player.x + 140, -WORLD_HALF_EXTENT + 140, WORLD_HALF_EXTENT - 140)
          : targetDef.centerX + (hdx / hlen) * (targetDef.landRadius + 220);
      const seaZ =
        assign.mode === 'escort_player'
          ? THREE.MathUtils.clamp(player.z + 45, -WORLD_HALF_EXTENT + 140, WORLD_HALF_EXTENT - 140)
          : targetDef.centerZ + (hdz / hlen) * (targetDef.landRadius + 220);
      const spawnSeaX = isWaterAt(seaX, seaZ) ? seaX : 1480;
      const spawnSeaZ = isWaterAt(seaX, seaZ) ? seaZ : -280;
      this.spawnVehicle(
        'battleship',
        isJsdf ? '海上自衛隊 イージス戦艦 むらさめ' : '連合海軍戦艦 オーディン',
        isJsdf ? 'JMSDF-BB' : 'NAVY-BB',
        spawnSeaX,
        spawnSeaZ,
        isJsdf ? -Math.PI / 2 : Math.PI / 2,
        'pursuit',
        'z',
        1,
        undefined,
        'player_nation',
        0.05,
        'player_nation',
        homeId,
      );
      this.showToast(`海軍戦艦を出撃（${orderLabel} · ${ecoRes.message}）`);
    } else {
      const targetDef = assign.mode !== 'escort_player' ? getNationDef(assign.nationId) : null;
      const sx = THREE.MathUtils.clamp(
        (targetDef && assign.mode === 'defend_nation' ? targetDef.centerX : player.x) + 80,
        -WORLD_HALF_EXTENT + 120,
        WORLD_HALF_EXTENT - 120,
      );
      const sz = THREE.MathUtils.clamp(
        (targetDef && assign.mode === 'defend_nation' ? targetDef.centerZ : player.z) - 40,
        -WORLD_HALF_EXTENT + 120,
        WORLD_HALF_EXTENT - 120,
      );
      this.spawnVehicle(
        'fighter_jet',
        isJsdf ? '航空自衛隊 F-35J改 戦闘機' : '連合空軍 迎撃戦闘機',
        isJsdf ? 'JASDF-F1' : 'AIR-F1',
        sx,
        sz,
        0,
        'pursuit',
        'x',
        1,
        isJsdf ? 0x22c55e : 0x0ea5e9,
        'player_nation',
        72,
        'player_nation',
        homeId,
      );
      this.spawnVehicle(
        'bomber',
        isJsdf ? '航空自衛隊 重爆撃機' : '連合空軍 重爆撃機',
        isJsdf ? 'JASDF-B1' : 'AIR-B1',
        sx + 35,
        sz + 30,
        0,
        'pursuit',
        'x',
        1,
        isJsdf ? 0x1e293b : 0x0369a1,
        'player_nation',
        88,
        'player_nation',
        homeId,
      );
      this.showToast(`空軍編隊を出撃（${orderLabel} · ${ecoRes.message}）`);
    }
    soundFX.playPickup(true);
    this.emitHud();
  }

  public setStickInput(x: number, y: number) {
    this.stickInput.x = x;
    this.stickInput.y = y;
  }

  public setVehicleVertical(dir: number) {
    this.vehicleVertical = dir;
  }

  public toggleAircraftBoost() {
    if (!this.activeVehicle || !isFlyingVehicleKind(this.activeVehicle.kind)) {
      return;
    }
    this.aircraftBoost = !this.aircraftBoost;
    soundFX.playPickup(this.aircraftBoost);
    this.showToast(
      this.aircraftBoost
        ? '飛行ブースト ON（6倍速・ゲージ無限）！'
        : '飛行ブースト OFF（通常巡航速度）',
    );
    this.emitHud();
  }

  public swipeCamera(deltaX: number, deltaY: number) {
    this.cameraYaw -= deltaX * 0.0055;
    const minPitch = this.activeArena?.kind === 'cover_shootout' ? -0.42 : -0.15;
    const maxPitch = this.activeArena?.kind === 'cover_shootout' ? 0.72 : 0.95;
    this.cameraPitch = THREE.MathUtils.clamp(this.cameraPitch + deltaY * 0.0045, minPitch, maxPitch);
    // Align protagonist facing immediately to the swiped camera front when on foot & not firing
    if (this.screen === 'playing' && !this.activeVehicle && !this.isFiring) {
      this.actorPositions[this.activeId].yaw = this.cameraYaw;
    }
  }

  public setFiring(active: boolean) {
    this.isFiring = active;
    if (active && this.screen === 'playing' && this.activeArena?.kind === 'cover_shootout' && this.fireCooldown <= 0) {
      this.handleCoverShootoutCombat(0);
    }
  }

  public triggerTapFire() {
    if (this.screen !== 'playing' || this.activeCutscene?.active) return;
    if (this.activeArena?.kind === 'duel_1v1') return;
    this.tapFireTimer = 0.14;
    if (this.activeArena?.kind === 'cover_shootout' && this.fireCooldown <= 0) {
      this.handleCoverShootoutCombat(0);
    }
  }

  public switchProtagonist() {
    if (this.activeVehicle) {
      this.showToast('車両搭乗中は車から降りて切り替えよう');
      return;
    }
    this.activeId = this.activeId === 'kotaro' ? 'yuri' : 'kotaro';
    soundFX.playPickup(false);
    this.showToast(`操作キャラ切替: ${this.protagonists[this.activeId].name}`);
    this.emitHud();
  }

  public toggleTransform() {
    const p = this.protagonists[this.activeId];
    if (!p.isTransformed && p.transformEnergy < 20) {
      this.showToast('変身エネルギーが不足しています');
      return;
    }
    p.isTransformed = !p.isTransformed;
    const model = this.actorModels[this.activeId];
    if (model.transformAuraGroup) {
      model.transformAuraGroup.visible = p.isTransformed;
    }
    if (p.isTransformed) {
      soundFX.playTransform();
      this.cameraShake = 0.45;
      this.showToast(`変身発動！ ${p.transformName}`);
      this.pushSnsPost(
        'つくばSNSトレンド',
        '@tsukuba_trending',
        `【騒然】つくば市内で光り輝く強化形態「${p.transformName}」の目撃動画が拡散中！`,
        '#変身目撃',
      );
    } else {
      this.showToast('変身を解除しました');
    }
    this.emitHud();
  }

  public toggleFocus() {
    const p = this.protagonists[this.activeId];
    if (!this.focusActive && p.focus < 15) {
      this.showToast('Focusゲージが不足しています');
      return;
    }
    this.focusActive = !this.focusActive;
    this.showToast(this.focusActive ? `Focus発動: ${p.focusName} (スローモーション)` : 'Focus解除');
    this.emitHud();
  }

  public toggleMute() {
    soundFX.setMuted(!soundFX.isMuted());
    this.emitHud();
  }

  public cycleWeather() {
    const order: WeatherMode[] = ['clear', 'sunset', 'night_rain', 'foggy_dawn'];
    const next = order[(order.indexOf(this.weather) + 1) % order.length];
    this.weather = next;
    if (next === 'clear') this.timeOfDay = 14;
    else if (next === 'sunset') this.timeOfDay = 17.8;
    else if (next === 'night_rain') this.timeOfDay = 22.5;
    else this.timeOfDay = 6.2;
    this.applyTimeAndWeatherVisuals();
    this.emitHud();
  }

  public toggleCrouch() {
    if (this.activeVehicle || this.activeArena?.kind === 'duel_1v1') return;
    this.isCrouching = !this.isCrouching;
    this.emitHud();
  }

  public setCrouching(active: boolean) {
    if (this.activeVehicle || this.activeArena?.kind === 'duel_1v1') {
      this.isCrouching = false;
      return;
    }
    if (this.isCrouching === active) return;
    this.isCrouching = active;
    this.emitHud();
  }

  public selectWeaponSlot(idx: number) {
    if (idx < this.carriedWeapons.length) {
      this.equippedWeapon = this.carriedWeapons[idx];
      this.syncEquippedWeaponMesh();
      this.emitHud();
    }
  }

  private syncEquippedWeaponMesh() {
    const useKnife = this.equippedWeapon === 'knife';
    (['kotaro', 'yuri'] as ProtagonistId[]).forEach((pid) => {
      const m = this.actorModels[pid];
      if (!m) return;
      if (m.gunMesh) m.gunMesh.visible = pid === this.activeId ? !useKnife : true;
      if (m.knifeMesh) m.knifeMesh.visible = pid === this.activeId ? useKnife : false;
    });
  }

  public transferWeaponToTrunk(weaponId: WeaponId) {
    if (weaponId === 'pistol' || weaponId === 'knife') return;
    if (this.carriedWeapons.includes(weaponId)) {
      this.carriedWeapons = this.carriedWeapons.filter((w) => w !== weaponId);
      if (!this.trunkWeapons.includes(weaponId)) this.trunkWeapons.push(weaponId);
      if (this.equippedWeapon === weaponId) this.equippedWeapon = this.carriedWeapons[0] ?? 'pistol';
      this.showToast(`${WEAPONS[weaponId].jpName} を車のトランクに保管`);
    } else if (this.trunkWeapons.includes(weaponId)) {
      if (this.carriedWeapons.length >= 5) {
        this.showToast('携帯武器上限（5種）に達しています');
        return;
      }
      this.trunkWeapons = this.trunkWeapons.filter((w) => w !== weaponId);
      this.carriedWeapons.push(weaponId);
      this.equippedWeapon = weaponId;
      this.showToast(`${WEAPONS[weaponId].jpName} をトランクから取り出した`);
    }
    this.syncEquippedWeaponMesh();
    this.emitHud();
  }

  private getVehicleBoardingRadius(kind: VehicleKind): number {
    if (kind === 'aircraft_carrier') return 44;
    if (kind === 'battleship') return 26;
    if (kind === 'jmsdf_ship') return 15;
    if (kind === 'bomber') return 11;
    return 7.5;
  }

  public toggleVehicle() {
    if (this.insideBuilding.active) {
      this.showToast('建物の中では車両に乗れません');
      return;
    }
    if (this.activeVehicle) {
      const v = this.activeVehicle;
      v.driver = 'none';
      const pos = this.actorPositions[this.activeId];
      pos.x = v.x - Math.cos(v.yaw) * (v.kind === 'aircraft_carrier' ? 8 : v.kind === 'battleship' ? 6 : 3.2);
      pos.z = v.z + Math.sin(v.yaw) * (v.kind === 'aircraft_carrier' ? 8 : v.kind === 'battleship' ? 6 : 3.2);
      pos.y = v.y >= 8 ? v.y : getTerrainHeight(pos.x, pos.z);
      this.actorModels[this.activeId].group.visible = true;
      this.actorModels[this.activeId === 'kotaro' ? 'yuri' : 'kotaro'].group.visible = true;
      const keepCivilianPeace =
        isCivilianVehicle(v.kind, v.faction) &&
        !this.civilianPeaceViolated &&
        computeWantedLevel(this.crimeScore) === 0;
      this.arrivedByCivilianCraft = keepCivilianPeace;
      this.activeVehicle = null;
      this.aircraftBoost = false;
      this.disguiseCompromised = false;
      this.showToast(
        keepCivilianPeace
          ? `${v.name} から降りました（民間機入国：悪事を犯さない限り攻撃されません）`
          : `${v.name} から降りました`,
      );
      this.emitHud();
      return;
    }

    const pos = this.actorPositions[this.activeId];
    let nearest: VehicleEntity | null = null;
    let bestScore = Infinity;
    for (const v of this.vehicles) {
      if (v.hp <= 0) continue;
      const d = Math.hypot(v.x - pos.x, v.z - pos.z);
      const maxR = this.getVehicleBoardingRadius(v.kind);
      if (d < maxR && d < bestScore) {
        bestScore = d;
        nearest = v;
      }
    }
    if (!nearest) {
      this.showToast('近くに乗り込める車両・艦船・航空機がありません');
      return;
    }

    if (nearest.driver === 'npc' || nearest.driver === 'pursuit') {
      this.civilianPeaceViolated = true;
      this.arrivedByCivilianCraft = false;
      this.addCrime(25, true, false);
      if (shouldAlertDictatorship(nearest.faction, this.dictatorDefeated, nearest.nationId)) {
        this.triggerDictatorshipAlert();
      } else if (nearest.nationId && nearest.nationId !== 'tsukuba' && nearest.nationId !== 'arcadia') {
        this.triggerRegionalNationAlert(nearest.nationId, 'attack');
      }
      this.showToast(`${nearest.name} を乗っ取った！`);
    } else if (isCivilianVehicle(nearest.kind, nearest.faction)) {
      this.arrivedByCivilianCraft = true;
      this.civilianPeaceViolated = computeWantedLevel(this.crimeScore) > 0;
      this.showToast(`${nearest.name} に搭乗！`);
    } else {
      this.arrivedByCivilianCraft = false;
      this.showToast(`${nearest.name} に搭乗！`);
    }

    // Check Heat vehicle swap bonus
    if (this.lastDrivenPlate && this.lastDrivenPlate !== nearest.plate && this.heat.vehiclePlateKnown) {
      const reduced = applyHeatReduction(this.heat, this.crimeScore, 'swap_vehicle');
      this.heat = reduced.heat;
      this.crimeScore = reduced.crimeScore;
      this.showToast('車両乗り換えにより車両ナンバー手配を解除！');
    }
    this.lastDrivenPlate = nearest.plate;

    nearest.driver = 'player';
    this.activeVehicle = nearest;
    this.aircraftBoost = false;
    this.disguiseCompromised = false;
    if (nearest.faction === 'tsukuba' || nearest.kind === 'police_car' || nearest.kind === 'jmsdf_ship') {
      this.showToast(`${nearest.name} に搭乗（偽装中：バレるまで警察・自衛隊は撃ってきません）`);
    }

    this.actorModels.kotaro.group.visible = false;
    this.actorModels.yuri.group.visible = false;
    soundFX.playPickup(false);

    if (nearest.kind === 'fighter_jet' || nearest.kind === 'helicopter' || nearest.kind === 'bomber') {
      this.triggerQuestEvent('boarded_military_aircraft');
    }

    this.emitHud();
  }

  public interact() {
    if (this.activeArena) {
      if (this.activeArena.kind === 'maze_chase') {
        const pos = this.actorPositions[this.activeId];
        const res = interactMazeNode(this.activeArena, pos.x, pos.z);
        if (res.message) {
          this.showToast(res.message);
        }
        if (res.acted) {
          soundFX.playPickup(res.cleared);
        }
        if (res.cleared) {
          this.completeEncounterArena();
        }
        this.emitHud();
      }
      return;
    }

    const prompt = this.computeNearbyPrompt();
    if (!prompt) return;

    if (prompt.kind === 'enter_building' && prompt.targetId) {
      const fac = FACILITIES.find((f) => f.id === prompt.targetId);
      if (fac) this.enterBuildingInterior(fac);
    } else if (prompt.kind === 'exit_building') {
      this.exitBuildingInterior();
    } else if (prompt.kind === 'rob_store') {
      this.executeStoreRobbery();
    } else if (prompt.kind === 'crack_vault') {
      this.callbacks.onOpenVaultMinigame();
    } else if (prompt.kind === 'change_outfit') {
      this.executeChangeOutfit();
    } else if (prompt.kind === 'sleep_safehouse') {
      this.executeSafehouseRest();
    } else if (prompt.kind === 'eat_ramen') {
      this.executeEatRamen();
    } else if (prompt.kind === 'train_gym') {
      this.executeTrainGym();
    } else if (prompt.kind === 'refuel') {
      if (this.activeVehicle) {
        this.activeVehicle.fuel = 100;
        soundFX.playPickup(false);
        this.showToast(
          prompt.subLabel
            ? `${prompt.subLabel}で燃料を満タンに給油しました！`
            : '燃料を満タンに給油しました！',
        );
      }
    } else if (prompt.kind === 'mission_objective') {
      const cur = this.questManager.getCurrentMission();
      if (this.shouldEnterMissionArena(cur)) {
        this.enterEncounterArena(cur);
        return;
      }
      if (this.gameMode === 'story') {
        const remaining = this.countAliveStoryGuards(cur.id);
        if (remaining > 0) {
          this.showToast(`周辺の敵守備隊（残り${remaining}名）を排除してから確保せよ！`);
          this.emitHud();
          return;
        }
      }
      const ev: QuestEventType =
        cur.objectiveKind === 'sabotage_site' ? 'sabotaged_target' : 'secured_mission_beacon';
      this.triggerQuestEvent(ev, {
        nationId: cur.nationId !== 'ocean' ? cur.nationId : undefined,
      });
    } else if (prompt.kind === 'enter_vehicle') {
      this.toggleVehicle();
    }
    this.emitHud();
  }

  public onVaultCrackedSuccess(bonusCash: number) {
    const total = 750000 + bonusCash;
    this.sharedCash += total;
    this.stats.heistsCompleted++;
    this.relationshipScore = Math.min(100, this.relationshipScore + 12);
    this.addCrime(160, true, true);
    soundFX.playMissionComplete();
    this.showToast(`金庫破り大成功！ +¥${total.toLocaleString()} 獲得！`);
    this.pushSnsPost(
      'つくば中央銀行 緊急警報',
      '@tsukuba_police_pr',
      `つくば中央銀行の金庫室が突破され¥${total.toLocaleString()}が強奪されました！周辺封鎖中！`,
      '#銀行強盗',
    );
    this.triggerQuestEvent('cracked_bank_vault');
    this.emitHud();
  }

  private enterBuildingInterior(fac: FacilityDef) {
    if (this.activeVehicle) this.toggleVehicle();
    const pos = this.actorPositions[this.activeId];
    this.insideBuilding = {
      active: true,
      facility: fac,
      returnX: fac.doorX,
      returnZ: fac.doorZ + 2.5,
    };

    if (this.interiorGroup) {
      this.scene.remove(this.interiorGroup);
    }
    const { group, colliders } = createInteriorRoom(
      fac.kind,
      INTERIOR_ORIGIN_X,
      INTERIOR_ORIGIN_Z,
    );
    this.interiorGroup = group;
    this.interiorColliders = colliders;
    this.interiorColliderGrid.rebuild(colliders);
    this.scene.add(group);

    pos.x = INTERIOR_ORIGIN_X;
    pos.y = 0;
    pos.z = INTERIOR_ORIGIN_Z + 8;
    const partnerId = this.activeId === 'kotaro' ? 'yuri' : 'kotaro';
    this.actorPositions[partnerId].x = INTERIOR_ORIGIN_X + 2;
    this.actorPositions[partnerId].y = 0;
    this.actorPositions[partnerId].z = INTERIOR_ORIGIN_Z + 8.5;

    if (fac.kind === 'police_hq') {
      this.spawnNpc('police', 'tsukuba', '警察署・当直警官', INTERIOR_ORIGIN_X - 4, INTERIOR_ORIGIN_Z - 2);
      this.spawnNpc('police', 'tsukuba', '警察署・武装警官', INTERIOR_ORIGIN_X + 4, INTERIOR_ORIGIN_Z - 3);
      if (!this.carriedWeapons.includes('assault_rifle')) {
        this.carriedWeapons.push('assault_rifle');
        this.ammo.assault_rifle += 90;
        this.showToast('警察署の武器庫から20式アサルトライフルを入手！');
      }
    } else if (fac.kind === 'jsdf_base') {
      if (this.jsdfCommanderRef && this.jsdfCommanderRef.hp > 0 && this.controlledSide !== 'tsukuba') {
        this.jsdfCommanderRef.x = INTERIOR_ORIGIN_X;
        this.jsdfCommanderRef.y = 0;
        this.jsdfCommanderRef.z = INTERIOR_ORIGIN_Z - 5.5;
        this.jsdfCommanderRef.yaw = 0;
        this.jsdfCommanderRef.model?.group.position.set(
          this.jsdfCommanderRef.x,
          0,
          this.jsdfCommanderRef.z,
        );
      }
      const hasJsdfGuardInside = this.npcs.some(
        (n) => n.hp > 0 && n.role === 'jsdf' && Math.hypot(n.x - INTERIOR_ORIGIN_X, n.z - INTERIOR_ORIGIN_Z) < 25,
      );
      if (!hasJsdfGuardInside) {
        const gf: FactionId = this.controlledSide === 'tsukuba' ? 'player_nation' : 'tsukuba';
        this.spawnNpc('jsdf', gf, '百里基地・司令室警衛', INTERIOR_ORIGIN_X - 4, INTERIOR_ORIGIN_Z - 2);
        this.spawnNpc('jsdf', gf, '百里基地・特殊警備隊', INTERIOR_ORIGIN_X + 4, INTERIOR_ORIGIN_Z - 3);
      }
      if (!this.carriedWeapons.includes('rail_carbine')) {
        this.carriedWeapons.push('rail_carbine');
      }
      this.ammo.rail_carbine += 60;
      this.ammo.rpg += 2;
      this.showToast(
        this.jsdfCommanderRef && this.jsdfCommanderRef.hp > 0 && this.controlledSide !== 'tsukuba'
          ? '百里基地司令部に突入！自衛隊司令官を倒せば自衛隊の全権を掌握できる！'
          : '百里・つくば基地司令部から研究学園パルスライフル＆弾薬を確保！',
      );
    } else if (fac.kind === 'dictator_palace') {
      if (this.dictatorNpcRef && this.dictatorNpcRef.hp > 0) {
        this.dictatorNpcRef.x = INTERIOR_ORIGIN_X;
        this.dictatorNpcRef.y = 0;
        this.dictatorNpcRef.z = INTERIOR_ORIGIN_Z - 5.5;
        this.dictatorNpcRef.yaw = 0;
        this.dictatorNpcRef.model?.group.position.set(
          this.dictatorNpcRef.x,
          0,
          this.dictatorNpcRef.z,
        );
        const hasPalaceGuardInside = this.npcs.some(
          (n) =>
            n.hp > 0 &&
            n.role === 'dictator_soldier' &&
            Math.hypot(n.x - INTERIOR_ORIGIN_X, n.z - INTERIOR_ORIGIN_Z) < 25,
        );
        if (!hasPalaceGuardInside) {
          this.spawnNpc('dictator_soldier', 'dictatorship', '黄金宮殿・近衛隊長', INTERIOR_ORIGIN_X - 4.2, INTERIOR_ORIGIN_Z - 4.2);
          this.spawnNpc('dictator_soldier', 'dictatorship', '黄金宮殿・親衛隊', INTERIOR_ORIGIN_X + 4.2, INTERIOR_ORIGIN_Z - 4.2);
        }
        soundFX.playSirenPulse();
        this.showToast('黄金宮殿・玉座の間に突入！総統・独裁者ブラッドを倒し国家を掌握せよ！');
      } else {
        soundFX.playPickup(false);
        this.showToast('黄金宮殿・玉座の間に入りました（新帝国 統治中）');
      }
      return;
    }

    soundFX.playPickup(false);
    this.showToast(`${fac.jpName} に入りました`);
  }

  private exitBuildingInterior() {
    if (!this.insideBuilding.active) return;
    const { returnX, returnZ, facility } = this.insideBuilding;
    this.insideBuilding = { active: false, facility: null, returnX: 0, returnZ: 0 };
    if (this.interiorGroup) {
      this.scene.remove(this.interiorGroup);
      this.interiorGroup = null;
    }
    this.interiorColliders = [];

    if (facility?.kind === 'jsdf_base') {
      if (this.jsdfCommanderRef && this.jsdfCommanderRef.hp > 0) {
        this.jsdfCommanderRef.x = 382;
        this.jsdfCommanderRef.z = -316;
        this.jsdfCommanderRef.y = getTerrainHeight(382, -316);
        this.jsdfCommanderRef.model?.group.position.set(382, this.jsdfCommanderRef.y, -316);
      }
      for (const n of this.npcs) {
        if (n !== this.jsdfCommanderRef && Math.hypot(n.x - INTERIOR_ORIGIN_X, n.z - INTERIOR_ORIGIN_Z) < 35) {
          n.hp = 0;
          if (n.model) this.scene.remove(n.model.group);
        }
      }
    }

    if (facility?.kind === 'dictator_palace') {
      if (this.dictatorNpcRef && this.dictatorNpcRef.hp > 0) {
        this.dictatorNpcRef.x = 3750;
        this.dictatorNpcRef.z = 48;
        this.dictatorNpcRef.y = getTerrainHeight(3750, 48);
        this.dictatorNpcRef.model?.group.position.set(3750, this.dictatorNpcRef.y, 48);
      }
      for (const n of this.npcs) {
        if (n !== this.dictatorNpcRef && Math.hypot(n.x - INTERIOR_ORIGIN_X, n.z - INTERIOR_ORIGIN_Z) < 35) {
          n.hp = 0;
          if (n.model) this.scene.remove(n.model.group);
        }
      }
    }

    const groundY = getTerrainHeight(returnX, returnZ);
    this.actorPositions[this.activeId].x = returnX;
    this.actorPositions[this.activeId].y = groundY;
    this.actorPositions[this.activeId].z = returnZ;
    const partnerId = this.activeId === 'kotaro' ? 'yuri' : 'kotaro';
    this.actorPositions[partnerId].x = returnX + 2;
    this.actorPositions[partnerId].y = getTerrainHeight(returnX + 2, returnZ);
    this.actorPositions[partnerId].z = returnZ;
    this.showToast(`${facility?.jpName ?? '建物'} から外に出ました`);
  }

  public triggerDuelMove(move: DuelMoveKind) {
    if (this.screen !== 'playing' || !this.activeArena || this.activeArena.kind !== 'duel_1v1') return;
    const triggered = triggerPlayerDuelMove(this.activeArena, move);
    if (triggered) {
      soundFX.playShot(move === 'heavy');
      this.emitHud();
    }
  }

  private enterEncounterArena(mission: MissionDef) {
    if (this.activeArena) this.exitEncounterArena(true);
    if (this.insideBuilding.active) this.exitBuildingInterior();
    if (this.activeVehicle) this.toggleVehicle();

    const pos = this.actorPositions[this.activeId];
    this.arenaReturnPose = {
      x: pos.x,
      y: Math.max(0, getTerrainHeight(pos.x, pos.z)),
      z: pos.z,
      yaw: pos.yaw,
    };
    this.activeArenaMissionId = mission.id;

    let sim: ActiveArenaSim;
    if (mission.arenaEncounter === 'maze_chase') {
      sim = createMazeChaseArena((mission.arenaVariant as MazeVariant) ?? 'pacific_bunker');
    } else if (mission.arenaEncounter === 'cover_shootout') {
      sim = createCoverShootoutArena((mission.arenaVariant as CoverVariant) ?? 'berlin_bunker');
    } else {
      sim = createDuel1v1Arena((mission.arenaVariant as DuelVariant) ?? 'arcadia_throne');
    }

    this.activeArena = sim;
    this.arenaRefs = createEncounterArena3D(sim);
    this.scene.add(this.arenaRefs.group);

    this.keys.clear();
    this.isFiring = false;
    this.isCrouching = false;
    this.meleeSlashTimer = 0;
    this.tapFireTimer = 0;
    this.hitmarkerTimer = 0;
    this.fireCooldown = 0;
    this.autoAimRing.visible = false;
    this.syncEquippedWeaponMesh();

    const spawnX = sim.kind === 'duel_1v1' ? sim.player.x : sim.spawnX;
    const spawnZ = sim.kind === 'duel_1v1' ? sim.player.z : sim.spawnZ;
    const spawnYaw = sim.kind === 'duel_1v1' ? sim.player.yaw : 0;

    this.actorPositions[this.activeId] = {
      x: spawnX,
      y: 0,
      z: spawnZ,
      yaw: spawnYaw,
      walkPhase: 0,
    };
    this.actorModels[this.activeId].group.visible = true;
    this.actorModels[this.activeId].group.position.set(spawnX, 0, spawnZ);
    this.actorModels[this.activeId].group.rotation.y = spawnYaw;

    // Hide AI partner inside solo maze & 1v1 fighting duel; allow partner behind cover in shootout only cleanly
    const partnerId: ProtagonistId = this.activeId === 'kotaro' ? 'yuri' : 'kotaro';
    this.actorModels[partnerId].group.visible = false;

    if (this.skyDomeRefs) {
      this.skyDomeRefs.group.visible = false;
    }

    this.cameraYaw = 0;
    this.cameraPitch =
      sim.kind === 'cover_shootout' ? 0.025 : sim.kind === 'maze_chase' ? 0.24 : 0.22;
    this.camera.fov = sim.kind === 'duel_1v1' ? 56 : 62;
    this.camera.updateProjectionMatrix();

    if (sim.kind === 'cover_shootout') {
      const shoulderX = spawnX + 0.88;
      const shoulderY = 1.68;
      const shoulderZ = spawnZ;
      const aimSin = Math.sin(this.cameraPitch);
      const aimCos = Math.cos(this.cameraPitch);
      this.camPos.set(shoulderX, shoulderY + 0.34 + aimSin * 3.55, shoulderZ + aimCos * 3.55);
      this.camLook.set(shoulderX, shoulderY - aimSin * 28, shoulderZ - aimCos * 28);
      this.camera.position.copy(this.camPos);
      this.camera.lookAt(this.camLook);
      this.sunLight.position.set(spawnX + 18, 28, spawnZ - 12);
      this.sunLight.target.position.set(spawnX, 0, spawnZ - 20);
    } else {
      const lookX = sim.kind === 'duel_1v1' ? (sim.player.x + sim.boss.x) * 0.5 : spawnX;
      const lookZ = sim.kind === 'duel_1v1' ? ARENA_ORIGIN_Z : spawnZ;
      this.camPos.set(
        lookX,
        sim.kind === 'duel_1v1' ? 3.5 : 2.6,
        lookZ + (sim.kind === 'duel_1v1' ? 9.5 : 4.5),
      );
      this.camLook.set(lookX, 1.5, lookZ);
      this.camera.position.copy(this.camPos);
      this.camera.lookAt(this.camLook);
      this.sunLight.position.set(lookX + 12, 24, lookZ + 18);
      this.sunLight.target.position.set(lookX, 0, lookZ);
    }

    // Dark indoor atmosphere
    const indoorBg = new THREE.Color(0x090d16);
    this.scene.background = indoorBg;
    this.scene.fog = new THREE.FogExp2(
      0x090d16,
      sim.kind === 'maze_chase' ? 0.032 : sim.kind === 'cover_shootout' ? 0.0045 : 0.012,
    );

    soundFX.playSirenPulse();
    if (sim.kind === 'maze_chase') {
      this.showToast(`【迷宮潜入】${sim.title} — カードキーとブレーカーを探し、追跡者から逃げ切れ！`);
    } else if (sim.kind === 'cover_shootout') {
      this.showToast(`【銃撃戦・オートエイム無効】${sim.title} — 遮蔽物を活用し、手動照準で敵部隊を制圧せよ！`);
    } else {
      this.showToast(`【一騎討ち決闘】${sim.title} — 1v1格闘戦開始！パリィと強攻撃でガードを崩せ！`);
    }
    this.renderer.render(this.scene, this.camera);
    this.emitHud();
  }

  private exitEncounterArena(restorePose = true) {
    if (!this.activeArena) return;
    if (this.arenaRefs) {
      this.scene.remove(this.arenaRefs.group);
      this.arenaRefs = null;
    }
    this.activeArena = null;
    this.activeArenaMissionId = null;
    this.isCrouching = false;
    this.arenaExitCooldown = 3.0;
    this.autoAimRing.visible = false;
    if (this.skyDomeRefs) {
      this.skyDomeRefs.group.visible = true;
    }
    this.camera.fov = 62;
    this.camera.updateProjectionMatrix();
    this.applyTimeAndWeatherVisuals();

    if (restorePose) {
      const rp = this.arenaReturnPose;
      this.actorPositions[this.activeId] = {
        x: rp.x,
        y: rp.y,
        z: rp.z,
        yaw: rp.yaw,
        walkPhase: 0,
      };
      this.actorModels[this.activeId].group.visible = true;
      this.actorModels[this.activeId].group.position.set(rp.x, rp.y, rp.z);
      this.actorModels[this.activeId].group.rotation.y = rp.yaw;
      const partnerId: ProtagonistId = this.activeId === 'kotaro' ? 'yuri' : 'kotaro';
      this.actorPositions[partnerId] = {
        x: rp.x + 2,
        y: getTerrainHeight(rp.x + 2, rp.z),
        z: rp.z + 1.5,
        yaw: rp.yaw,
        walkPhase: 0,
      };
      this.actorModels[partnerId].group.visible = true;
      this.actorModels[partnerId].group.position.set(
        this.actorPositions[partnerId].x,
        this.actorPositions[partnerId].y,
        this.actorPositions[partnerId].z,
      );
      this.cameraYaw = rp.yaw;
      this.camPos.set(
        rp.x + Math.sin(rp.yaw) * 7.8,
        rp.y + 2.6,
        rp.z + Math.cos(rp.yaw) * 7.8,
      );
      this.camLook.set(rp.x, rp.y + 2.1, rp.z);
      this.camera.position.copy(this.camPos);
      this.camera.lookAt(this.camLook);
      this.sunLight.position.set(rp.x + 110, 180, rp.z + 95);
      this.sunLight.target.position.set(rp.x, 0, rp.z);
      this.renderer.render(this.scene, this.camera);
    }
  }

  private completeEncounterArena() {
    const completedArena = this.activeArena;
    const missionId = this.activeArenaMissionId;
    const cur = MISSIONS.find((m) => m.id === missionId) ?? this.questManager.getCurrentMission();
    this.exitEncounterArena(true);

    const prof = this.protagonists[this.activeId];
    prof.hp = prof.maxHp;

    if (cur.id === 'm16_arcadia_blood' && !this.dictatorDefeated) {
      this.dictatorDefeated = true;
      this.playerOwnsNation = true;
      if (this.controlledSide === 'none') this.controlledSide = 'tsukuba';
      this.nationWar.conquerNation('arcadia', false);
      if (this.dictatorNpcRef) {
        this.dictatorNpcRef.hp = 0;
        if (this.dictatorNpcRef.model) this.scene.remove(this.dictatorNpcRef.model.group);
      }
      this.triggerQuestEvent('defeated_dictator', { nationId: 'arcadia' });
    } else if (cur.objectiveKind === 'sabotage_site') {
      this.triggerQuestEvent('sabotaged_target', {
        nationId: cur.nationId !== 'ocean' ? cur.nationId : undefined,
      });
    } else {
      this.triggerQuestEvent('secured_mission_beacon', {
        nationId: cur.nationId !== 'ocean' ? cur.nationId : undefined,
      });
    }
    if (completedArena) {
      soundFX.playMissionComplete();
    }
    this.emitHud();
  }

  private updateActiveArena(simDt: number, dt: number, inX: number, inY: number) {
    const arena = this.activeArena;
    if (!arena) return;

    if (this.hitmarkerTimer > 0) {
      this.hitmarkerTimer = Math.max(0, this.hitmarkerTimer - dt);
    }

    const pState = this.actorPositions[this.activeId];
    const prof = this.protagonists[this.activeId];
    const model = this.actorModels[this.activeId];

    if (arena.kind === 'maze_chase') {
      const move = computeCameraRelativeMove(inX, inY, this.cameraYaw);
      const spd = prof.isTransformed ? 12.2 : 8.6;
      if (move.magnitude > 0.02) {
        const res = resolveCircleVsAABBs(
          pState.x + move.dx * spd * simDt,
          pState.z + move.dz * spd * simDt,
          0.52,
          arena.colliders,
          30000,
        );
        pState.x = res.x;
        pState.z = res.z;
        if (move.targetYaw !== null) {
          let diff = move.targetYaw - pState.yaw;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          pState.yaw += diff * (1 - Math.exp(-20 * simDt));
        }
        pState.walkPhase += simDt * spd * 1.4;
        const swing = Math.sin(pState.walkPhase) * 0.65;
        model.leftLeg.rotation.x = swing;
        model.rightLeg.rotation.x = -swing;
      } else {
        model.leftLeg.rotation.x *= 0.8;
        model.rightLeg.rotation.x *= 0.8;
      }
      pState.y = 0;
      model.group.position.set(pState.x, 0, pState.z);
      model.group.rotation.y = pState.yaw;

      const stepRes = stepMazeStalker(arena, pState.x, pState.z, simDt);
      if (stepRes.stateChanged) {
        if (arena.stalker.state === 'chase') {
          soundFX.playSirenPulse();
          this.showToast(`警告！${arena.stalker.name} に視認された！逃げろ！`);
        } else if (arena.stalker.state === 'search') {
          this.showToast(`視線を切った！だが ${arena.stalker.name} は最後の目撃位置から移動先を予測して追ってくる！`);
        }
      }
      if (stepRes.caught) {
        this.cameraShake = Math.max(this.cameraShake, 0.35);
        soundFX.playHit();
        prof.hp = Math.max(0, prof.hp - 45);
        if (prof.hp <= 0) {
          prof.hp = prof.maxHp;
          pState.x = arena.spawnX;
          pState.z = arena.spawnZ;
          arena.stalker.stunTimer = 2.0;
          this.showToast('追跡者に捕まった！区画入口からリトライ！（体力回復）');
        } else {
          this.showToast(`${arena.stalker.name} の強襲を受けた！ (-45 HP)`);
        }
      }

      if (this.arenaRefs) {
        const sMdl = this.arenaRefs.stalkerModel;
        if (sMdl) {
          sMdl.group.position.set(arena.stalker.x, 0, arena.stalker.z);
          sMdl.group.rotation.y = arena.stalker.yaw;
          const sSwing = arena.stalker.state === 'stunned' ? 0 : Math.sin(arena.stalker.walkPhase) * 0.62;
          sMdl.leftLeg.rotation.x = sSwing;
          sMdl.rightLeg.rotation.x = -sSwing;
          (sMdl.torso.material as THREE.MeshStandardMaterial).emissive.setHex(
            arena.stalker.state === 'stunned'
              ? 0x0284c7
              : arena.stalker.state === 'chase'
                ? 0x991b1b
                : 0x000000,
          );
        }
        const nowSpin = performance.now() * 0.003;
        for (const node of arena.nodes) {
          const obj = this.arenaRefs.mazeNodes.get(node.id);
          if (obj) {
            obj.visible = !node.activated || node.kind === 'exit';
            obj.rotation.y = nowSpin;
          }
        }
      }
    } else if (arena.kind === 'cover_shootout') {
      const move = computeCameraRelativeMove(inX, inY, this.cameraYaw);
      const baseSpd = prof.isTransformed ? 12.2 : 8.8;
      const spd = this.isCrouching ? baseSpd * 0.62 : baseSpd;
      if (move.magnitude > 0.02) {
        const res = resolveCircleVsAABBs(
          pState.x + move.dx * spd * simDt,
          pState.z + move.dz * spd * simDt,
          0.52,
          arena.colliders,
          30000,
        );
        pState.x = res.x;
        pState.z = res.z;
        pState.walkPhase += simDt * spd * 1.4;
        const swing = Math.sin(pState.walkPhase) * (this.isCrouching ? 0.42 : 0.62);
        model.leftLeg.rotation.x = swing;
        model.rightLeg.rotation.x = -swing;
      } else {
        model.leftLeg.rotation.x *= 0.8;
        model.rightLeg.rotation.x *= 0.8;
      }
      // Face manual camera aim direction cleanly in Cover Shootout
      let yawDiff = this.cameraYaw - pState.yaw;
      while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
      while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
      pState.yaw += yawDiff * (1 - Math.exp(-22 * simDt));

      if (this.meleeSlashTimer > 0) {
        this.meleeSlashTimer = Math.max(0, this.meleeSlashTimer - dt);
      }
      const aimingOrFiring =
        this.isFiring || this.keys.has('Space') || this.tapFireTimer > 0;
      if (this.meleeSlashTimer > 0) {
        const tSlash = 1 - this.meleeSlashTimer / 0.24;
        model.rightArm.rotation.x = 2.15 - tSlash * 1.65;
        model.rightArm.rotation.z = -0.35 + tSlash * 0.7;
      } else {
        model.rightArm.rotation.z = 0;
        model.rightArm.rotation.x =
          this.equippedWeapon === 'knife' ? 0.65 : aimingOrFiring ? 1.48 : 1.05;
      }

      const targetScaleY = this.isCrouching ? 0.68 : 1.0;
      model.group.scale.y = THREE.MathUtils.lerp(model.group.scale.y, targetScaleY, 1 - Math.exp(-18 * dt));
      model.torso.rotation.x = this.isCrouching ? 0.16 : 0;
      pState.y = 0;
      model.group.position.set(pState.x, 0, pState.z);
      model.group.rotation.y = pState.yaw;
      this.syncEquippedWeaponMesh();

      this.handleCoverShootoutCombat(simDt);

      const enemyRes = stepCoverEnemies(arena, pState.x, pState.z, simDt, this.isCrouching);
      for (const shot of enemyRes.shotsFired) {
        this.spawnTracer(shot.fromX, shot.fromY, shot.fromZ, shot.toX, shot.toY, shot.toZ, 0xf97316);
        if (shot.hitPlayer && shot.damage > 0) {
          prof.hp = Math.max(0, prof.hp - shot.damage);
          this.cameraShake = Math.max(this.cameraShake, 0.14);
          soundFX.playHit();
        }
      }

      if (this.arenaRefs) {
        for (const e of arena.enemies) {
          const ref = this.arenaRefs.coverEnemies.get(e.id);
          if (!ref) continue;
          if (e.hp <= 0) {
            ref.model.group.visible = false;
            continue;
          }
          ref.model.group.visible = true;
          ref.model.group.position.set(e.x, e.y, e.z);
          ref.model.group.rotation.y = e.yaw;
          const swing = Math.sin(e.walkPhase) * 0.45;
          ref.model.leftLeg.rotation.x = swing;
          ref.model.rightLeg.rotation.x = -swing;
          if (ref.windupRing) {
            ref.windupRing.visible = e.windupTimer > 0;
          }
          (ref.model.torso.material as THREE.MeshStandardMaterial).emissive.setHex(
            e.hitFlash > 0 ? 0xffffff : e.windupTimer > 0 ? 0xf97316 : 0x000000,
          );
        }
      }

      if (prof.hp <= 0) {
        prof.hp = prof.maxHp;
        const respawn = respawnPlayerInCoverShootout(arena);
        pState.x = respawn.spawnX;
        pState.z = respawn.spawnZ;
        this.isCrouching = false;
        this.cameraYaw = 0;
        this.cameraPitch = 0.025;
        this.fireCooldown = 0;
        this.showToast(`突入地点から復帰！（残存敵 ${respawn.remaining}/${arena.totalEnemies} 撃破数維持）`);
        this.emitHud();
      } else if (arena.cleared) {
        this.completeEncounterArena();
        return;
      }
    } else if (arena.kind === 'duel_1v1') {
      const stepRes = stepDuel1v1(arena, simDt, inX, -inY);
      prof.hp = Math.max(0, Math.round(arena.player.hp));

      pState.x = arena.player.x;
      pState.y = 0;
      pState.z = arena.player.z;
      pState.yaw = arena.player.yaw;
      model.group.position.set(arena.player.x, 0, arena.player.z);
      model.group.rotation.y = arena.player.yaw;
      model.rightArm.rotation.x =
        arena.player.action === 'heavy'
          ? 1.95
          : arena.player.action === 'light'
            ? 1.48
            : arena.player.action === 'guard'
              ? 1.05
              : 0.25;
      model.leftArm.rotation.x =
        arena.player.action === 'guard' ? 1.15 : arena.player.action === 'dodge' ? 0.9 : 0.25;

      if (stepRes.parried || stepRes.guardBroken || stepRes.playerLandedHit) {
        soundFX.playShot(stepRes.guardBroken || stepRes.parried);
        this.cameraShake = Math.max(this.cameraShake, stepRes.parried || stepRes.guardBroken ? 0.28 : 0.14);
      }
      if (stepRes.bossLandedHit) {
        soundFX.playHit();
        this.cameraShake = Math.max(this.cameraShake, 0.22);
      }

      if (this.arenaRefs?.duelBossModel) {
        const bm = this.arenaRefs.duelBossModel;
        bm.group.position.set(arena.boss.x, 0, arena.boss.z);
        bm.group.rotation.y = arena.boss.yaw;
        const swing = arena.boss.aiState === 'approach' ? Math.sin(arena.boss.walkPhase) * 0.52 : 0;
        bm.leftLeg.rotation.x = swing;
        bm.rightLeg.rotation.x = -swing;
        bm.rightArm.rotation.x =
          arena.boss.aiState === 'windup'
            ? 2.2
            : arena.boss.aiState === 'active'
              ? 1.55
              : arena.boss.aiState === 'staggered'
                ? -0.3
                : 0.35;
        bm.torso.rotation.x = arena.boss.aiState === 'staggered' ? 0.25 : 0;
        (bm.torso.material as THREE.MeshStandardMaterial).emissive.setHex(
          arena.boss.aiState === 'windup'
            ? 0xdc2626
            : arena.boss.aiState === 'staggered'
              ? 0x0284c7
              : 0x000000,
        );
        if (this.arenaRefs.duelBossRing) {
          const mat = this.arenaRefs.duelBossRing.material as THREE.MeshBasicMaterial;
          mat.color.setHex(
            arena.boss.aiState === 'windup'
              ? 0xef4444
              : arena.boss.aiState === 'staggered'
                ? 0x38bdf8
                : 0xfacc15,
          );
        }
      }

      if (stepRes.outcome === 'defeat') {
        prof.hp = prof.maxHp;
        const resetDuel = createDuel1v1Arena(arena.variant);
        if (this.arenaRefs) this.scene.remove(this.arenaRefs.group);
        this.activeArena = resetDuel;
        this.arenaRefs = createEncounterArena3D(resetDuel);
        this.scene.add(this.arenaRefs.group);
        this.showToast('決闘で体力が尽きた！ラウンド最初からリトライ！');
      } else if (stepRes.outcome === 'victory') {
        this.completeEncounterArena();
        return;
      }
    }

    this.updateTracers(dt);
    this.updateCamera(dt);
    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.08) {
      this.hudEmitAccum = 0;
      this.emitHud();
    }
  }

  private sampleCoverCrosshairRay() {
    const arena = this.activeArena;
    if (!arena || arena.kind !== 'cover_shootout') return null;
    this.camera.updateMatrixWorld();
    const camDir = this._v1;
    this.camera.getWorldDirection(camDir).normalize();
    const player = this.actorPositions[this.activeId];
    const toPlayerDot =
      (player.x - this.camera.position.x) * camDir.x +
      (player.z - this.camera.position.z) * camDir.z;
    const minDist = Math.max(0.25, toPlayerDot + 0.12);
    const wDef = WEAPONS[this.equippedWeapon];
    return resolveCoverShotRay(
      this.camera.position.x,
      this.camera.position.y,
      this.camera.position.z,
      camDir.x,
      camDir.y,
      camDir.z,
      Math.max(wDef.range, 95),
      arena.colliders,
      arena.enemies,
      minDist,
    );
  }

  private handleCoverShootoutCombat(dt: number) {
    const arena = this.activeArena;
    if (!arena || arena.kind !== 'cover_shootout') return;
    this.autoAimRing.visible = false;

    this.fireCooldown = Math.max(0, this.fireCooldown - dt);
    this.tapFireTimer = Math.max(0, this.tapFireTimer - dt);

    const player = this.actorPositions[this.activeId];
    const prof = this.protagonists[this.activeId];
    const wDef = WEAPONS[this.equippedWeapon];
    const firingNow = this.isFiring || this.keys.has('Space') || this.tapFireTimer > 0;
    const interval = prof.isTransformed ? wDef.fireInterval * 0.65 : wDef.fireInterval;

    if (!firingNow || this.fireCooldown > 0) return;
    this.fireCooldown = interval;
    this.tapFireTimer = 0;

    const rightX = Math.cos(this.cameraYaw);
    const rightZ = -Math.sin(this.cameraYaw);
    const fwdX = -Math.sin(this.cameraYaw);
    const fwdZ = -Math.cos(this.cameraYaw);

    if (this.equippedWeapon === 'knife') {
      this.meleeSlashTimer = 0.24;
      this.cameraShake = Math.max(this.cameraShake, 0.08);
      // Visual blade slash arc right in front of the player
      const arcStartY = player.y + (this.isCrouching ? 0.95 : 1.32);
      this.spawnTracer(
        player.x - rightX * 0.5 + fwdX * 1.1,
        arcStartY + 0.15,
        player.z - rightZ * 0.5 + fwdZ * 1.1,
        player.x + rightX * 0.65 + fwdX * 1.65,
        arcStartY - 0.18,
        player.z + rightZ * 0.65 + fwdZ * 1.65,
        0xe2e8f0,
      );
      const meleeHit = resolveCoverKnifeSlash(arena, player.x, player.z, fwdX, fwdZ, wDef.range);
      if (meleeHit) {
        const dmg = wDef.damage * (prof.isTransformed ? 1.4 : 1.0);
        meleeHit.hp = Math.max(0, meleeHit.hp - dmg);
        meleeHit.hitFlash = 0.18;
        this.hitmarkerTimer = 0.22;
        soundFX.playHit();
        if (meleeHit.hp <= 0) {
          this.stats.kills++;
          this.showToast(`KNIFE KILL! ${meleeHit.name} を斬り伏せた！`);
          if (arena.enemies.every((e) => e.hp <= 0)) {
            arena.cleared = true;
          }
        }
        this.emitHud();
      } else {
        soundFX.playShot(false);
      }
      return;
    }

    if (this.ammo[this.equippedWeapon] <= 0 && this.equippedWeapon !== 'pistol') {
      this.equippedWeapon = 'pistol';
    } else if (this.equippedWeapon !== 'pistol') {
      this.ammo[this.equippedWeapon]--;
    }

    soundFX.playShot(wDef.slotType === 'heavy');
    this.cameraShake = Math.max(this.cameraShake, 0.06);

    // Strictly manual 3D aim along camera center crosshair (NO auto-aim!)
    const res = this.sampleCoverCrosshairRay();
    if (!res) return;

    const muzzleX = player.x + rightX * 0.28 + fwdX * 0.45;
    const muzzleY = player.y + (this.isCrouching ? 1.02 : 1.38);
    const muzzleZ = player.z + rightZ * 0.28 + fwdZ * 0.45;
    const colorHex = parseInt(wDef.color.slice(1), 16);
    this.spawnTracer(muzzleX, muzzleY, muzzleZ, res.hitX, res.hitY, res.hitZ, colorHex);

    if (res.hitEnemyId) {
      const target = arena.enemies.find((e) => e.id === res.hitEnemyId);
      if (target && target.hp > 0) {
        const isHeadshot = res.hitY >= target.y + 1.42;
        const dmg = wDef.damage * (isHeadshot ? 1.55 : 1.0) * (prof.isTransformed ? 1.4 : 1.0);
        target.hp = Math.max(0, target.hp - dmg);
        target.hitFlash = 0.16;
        this.hitmarkerTimer = 0.2;
        soundFX.playHit();
        if (target.hp <= 0) {
          this.stats.kills++;
          this.showToast(isHeadshot ? `HEADSHOT! ${target.name} 排除！` : `${target.name} を排除！`);
          if (arena.enemies.every((e) => e.hp <= 0)) {
            arena.cleared = true;
          }
        }
        this.emitHud();
      }
    }
  }

  private executeStoreRobbery() {
    this.civilianPeaceViolated = true;
    this.arrivedByCivilianCraft = false;
    const loot = 95000 + Math.floor(Math.random() * 65000);
    this.sharedCash += loot;
    this.stats.heistsCompleted++;
    this.relationshipScore = Math.min(100, this.relationshipScore + 8);
    this.addCrime(75, true, true);
    soundFX.playMissionComplete();
    this.showToast(`2人協力コンビニ強盗成功！ +¥${loot.toLocaleString()}`);
    this.pushSnsPost(
      'TXマート防犯速報',
      '@tx_mart_tsukuba',
      'つくば駅前店に2人組が押し入り売上金を強奪！パトカーが急行しています！',
      '#コンビニ強盗',
    );
    this.triggerQuestEvent('robbed_tx_mart');
  }

  private executeChangeOutfit() {
    const p = this.protagonists[this.activeId];
    const catalog = OUTFIT_CATALOG[this.activeId];
    p.outfitIndex = (p.outfitIndex + 1) % catalog.length;
    p.outfitName = catalog[p.outfitIndex];
    const reduced = applyHeatReduction(this.heat, this.crimeScore, 'change_outfit');
    this.heat = reduced.heat;
    this.crimeScore = reduced.crimeScore;
    soundFX.playPickup(true);
    this.showToast(`着替え完了「${p.outfitName}」— 顔・服装プロファイル手配を解除！`);
    this.triggerQuestEvent('changed_outfit_safehouse');
  }

  private executeSafehouseRest() {
    (['kotaro', 'yuri'] as ProtagonistId[]).forEach((id) => {
      this.protagonists[id].hp = this.protagonists[id].maxHp;
      this.protagonists[id].focus = 100;
      this.protagonists[id].transformEnergy = 100;
      this.protagonists[id].lifestyle.hunger = 100;
    });
    this.timeOfDay = (this.timeOfDay + 6) % 24;
    this.crimeScore = Math.max(0, this.crimeScore - 80);
    this.applyTimeAndWeatherVisuals();
    soundFX.playMissionComplete();
    this.showToast('隠れ家で休息し、HP・変身・Focusを全回復しました！');
  }

  private executeEatRamen() {
    const p = this.protagonists[this.activeId];
    p.hp = Math.min(p.maxHp, p.hp + 50);
    p.lifestyle.hunger = 100;
    this.sharedCash = Math.max(0, this.sharedCash - 1200);
    this.relationshipScore = Math.min(100, this.relationshipScore + 7);
    soundFX.playPickup(true);
    this.showToast('つくば濃厚ラーメンでHP+50 & 関係性UP！');
  }

  private executeTrainGym() {
    const p = this.protagonists[this.activeId];
    p.lifestyle.strength = Math.min(100, p.lifestyle.strength + 8);
    p.lifestyle.stamina = Math.min(100, p.lifestyle.stamina + 8);
    p.lifestyle.physique = p.lifestyle.strength >= 80 ? 'Heavyweight' : 'Athletic';
    this.relationshipScore = Math.min(100, this.relationshipScore + 5);
    soundFX.playPickup(true);
    this.showToast(`トレーニング完了！ 筋力:${p.lifestyle.strength} / スタミナ:${p.lifestyle.stamina}`);
  }

  private getCutsceneActorModel(id: CastRoleId): CharacterModelRefs {
    if (id === 'kotaro' || id === 'yuri') return this.actorModels[id];
    return this.cutsceneNpcActors[id];
  }

  public startCutscene(missionId: string, phase: 'intro' | 'outro') {
    if (!getModeRules(this.gameMode).storyCutscenesEnabled) return;
    const mission = MISSIONS.find((m) => m.id === missionId) ?? this.questManager.getCurrentMission();
    const script = getStoryScript(mission.id);
    const lines = phase === 'intro' ? script.introLines : script.outroLines;
    if (!lines || lines.length === 0) return;

    this.keys.clear();
    this.isFiring = false;
    this.stickInput.x = 0;
    this.stickInput.y = 0;

    if (this.activeVehicle) {
      this.activeVehicle.speed = 0;
      this.activeVehicle.model.group.visible = false;
    }

    const pos = this.actorPositions[this.activeId];
    let stageX = pos.x;
    let stageY = pos.y;
    let stageZ = pos.z;

    if (this.insideBuilding.active) {
      stageX = INTERIOR_ORIGIN_X;
      stageY = 0;
      stageZ = INTERIOR_ORIGIN_Z + 4.5;
    } else if (isWaterAt(stageX, stageZ)) {
      if (!isWaterAt(mission.targetX, mission.targetZ)) {
        stageX = mission.targetX;
        stageZ = mission.targetZ + 8;
        stageY = getTerrainHeight(stageX, stageZ);
      } else {
        stageX = 0;
        stageZ = 8;
        stageY = getTerrainHeight(0, 8);
      }
    } else {
      stageY = getTerrainHeight(stageX, stageZ);
    }

    // Resolve center slightly clear of buildings
    if (!this.insideBuilding.active) {
      const safeCenter = resolveCircleVsGrid(
        stageX,
        stageZ,
        2.4,
        this.exteriorColliderGrid,
        this._nearbyColliders,
        WORLD_HALF_EXTENT,
      );
      stageX = safeCenter.x;
      stageZ = safeCenter.z;
      stageY = getTerrainHeight(stageX, stageZ);
    }

    // Only spawn physically in-scene actors who actually appear in_person (remote radio callers stay off-scene!)
    const participants = new Set<CastRoleId>(['kotaro', 'yuri']);
    for (const ln of lines) {
      if (ln.presence !== 'radio') {
        participants.add(ln.speakerId);
        participants.add(ln.listenerId);
      } else if (ln.listenerId === 'kotaro' || ln.listenerId === 'yuri') {
        participants.add(ln.listenerId);
      }
    }

    // Hide non-participating / radio-only cast NPCs
    (['kujo', 'kiryu', 'mochizuki'] as const).forEach((cid) => {
      this.cutsceneNpcActors[cid].group.visible = participants.has(cid);
    });
    this.actorModels.kotaro.group.visible = true;
    this.actorModels.yuri.group.visible = true;

    const list = Array.from(participants);
    const radius = list.length >= 4 ? 2.1 : 1.75;
    list.forEach((cid, idx) => {
      const ang = (idx / list.length) * Math.PI * 2;
      const ax = stageX + Math.cos(ang) * radius;
      const az = stageZ + Math.sin(ang) * radius;
      const ay = this.insideBuilding.active ? 0 : Math.max(0, getTerrainHeight(ax, az));
      const yawToCenter = Math.atan2(-(stageX - ax), -(stageZ - az));
      this.cutsceneStagePos[cid] = { x: ax, y: ay, z: az, yaw: yawToCenter };
      const mdl = this.getCutsceneActorModel(cid);
      mdl.group.position.set(ax, ay, az);
      mdl.group.rotation.y = yawToCenter;
      mdl.leftLeg.rotation.set(0, 0, 0);
      mdl.rightLeg.rotation.set(0, 0, 0);
      mdl.leftArm.rotation.set(0, 0, 0);
      mdl.rightArm.rotation.set(0, 0, 0);
      mdl.head.rotation.set(0, 0, 0);
      mdl.torso.rotation.set(0, 0, 0);
    });

    this.cutsceneTimer = 0;
    this.activeCutscene = {
      active: true,
      phase,
      missionId: mission.id,
      operationCode: mission.operationCode,
      missionTitle: mission.title,
      actTitle: mission.actTitle,
      lines,
      lineIndex: 0,
    };

    const firstLine = lines[0];
    const focusSpk =
      firstLine.presence === 'radio' && !participants.has(firstLine.speakerId)
        ? participants.has(firstLine.listenerId)
          ? firstLine.listenerId
          : this.activeId
        : firstLine.speakerId;
    const focusLst =
      participants.has(firstLine.listenerId) && firstLine.listenerId !== focusSpk
        ? firstLine.listenerId
        : focusSpk === 'kotaro'
          ? 'yuri'
          : 'kotaro';
    const spk = this.cutsceneStagePos[focusSpk];
    const lst = this.cutsceneStagePos[focusLst] ?? spk;
    const dx = lst.x - spk.x;
    const dz = lst.z - spk.z;
    const dlen = Math.hypot(dx, dz) || 1;
    const nx = dx / dlen;
    const nz = dz / dlen;
    this.camPos.set(spk.x + nx * 3.1 - nz * 0.95, Math.max(spk.y, lst.y) + 1.85, spk.z + nz * 3.1 + nx * 0.95);
    this.camLook.set(spk.x * 0.72 + lst.x * 0.28, spk.y + 1.48, spk.z * 0.72 + lst.z * 0.28);

    soundFX.playPickup(false);
    this.emitHud();
  }

  public advanceCutscene() {
    if (!this.activeCutscene || !this.activeCutscene.active) return;
    if (this.activeCutscene.lineIndex + 1 < this.activeCutscene.lines.length) {
      this.activeCutscene = {
        ...this.activeCutscene,
        lineIndex: this.activeCutscene.lineIndex + 1,
      };
      soundFX.playPickup(false);
      this.emitHud();
      return;
    }
    this.finishCutscene();
  }

  public skipCutscene() {
    if (!this.activeCutscene || !this.activeCutscene.active) return;
    this.finishCutscene();
  }

  private finishCutscene() {
    const finished = this.activeCutscene;
    if (!finished) return;
    this.activeCutscene = null;

    (['kujo', 'kiryu', 'mochizuki'] as const).forEach((cid) => {
      const mdl = this.cutsceneNpcActors[cid];
      mdl.group.visible = false;
      mdl.leftArm.rotation.set(0, 0, 0);
      mdl.rightArm.rotation.set(0, 0, 0);
      mdl.head.rotation.set(0, 0, 0);
      mdl.torso.rotation.set(0, 0, 0);
    });

    (['kotaro', 'yuri'] as ProtagonistId[]).forEach((pid) => {
      const mdl = this.actorModels[pid];
      const pos = this.actorPositions[pid];
      mdl.leftArm.rotation.set(0, 0, 0);
      mdl.rightArm.rotation.set(0, 0, 0);
      mdl.head.rotation.set(0, 0, 0);
      mdl.torso.rotation.set(0, 0, 0);
      mdl.group.position.set(pos.x, pos.y, pos.z);
      mdl.group.rotation.y = pos.yaw;
      mdl.group.visible = !this.activeVehicle;
    });

    if (this.activeVehicle) {
      this.activeVehicle.model.group.visible = true;
    }

    const pNow = this.actorPositions[this.activeId];
    this.camPos.set(
      pNow.x + Math.sin(this.cameraYaw) * 7.5,
      pNow.y + 3.2,
      pNow.z + Math.cos(this.cameraYaw) * 7.5,
    );

    if (finished.phase === 'outro') {
      if (this.questManager.getCompletedCount() >= MISSIONS.length) {
        this.storyCompleted = true;
        soundFX.playMissionComplete();
        this.showToast('STORY COMPLETE! 全17話「エクリプス・ソヴリン」完結！');
        this.saveToSlot('autosave', true);
      } else {
        const nextMission = this.questManager.getCurrentMission();
        this.startCutscene(nextMission.id, 'intro');
        return;
      }
    } else {
      const cur = this.questManager.getCurrentMission();
      this.showToast(`【OP ${cur.operationCode} 作戦開始】${cur.instruction}`);
    }

    this.emitHud();
  }

  private updateCutscene(dt: number) {
    const cs = this.activeCutscene;
    if (!cs || !cs.active) return;
    this.cutsceneTimer += dt;
    const t = this.cutsceneTimer;
    const line = cs.lines[cs.lineIndex] ?? cs.lines[0];
    if (!line) return;

    const speakerModel = this.getCutsceneActorModel(line.speakerId);
    const listenerModel = this.getCutsceneActorModel(line.listenerId);
    const isRemoteRadio = line.presence === 'radio' && !speakerModel.group.visible;

    const focusSpeakerId: CastRoleId = isRemoteRadio
      ? listenerModel.group.visible
        ? line.listenerId
        : this.activeId
      : line.speakerId;
    const focusListenerId: CastRoleId =
      listenerModel.group.visible && line.listenerId !== focusSpeakerId
        ? line.listenerId
        : focusSpeakerId === 'kotaro'
          ? 'yuri'
          : 'kotaro';

    const spkPos = this.cutsceneStagePos[focusSpeakerId];
    const lstPos = this.cutsceneStagePos[focusListenerId] ?? spkPos;

    // Face speaker <-> listener and animate expressive 3rd-person gestures
    const faceYawSpk = Math.atan2(-(lstPos.x - spkPos.x), -(lstPos.z - spkPos.z));
    const faceYawLst = Math.atan2(-(spkPos.x - lstPos.x), -(spkPos.z - lstPos.z));

    const allCast: CastRoleId[] = ['kotaro', 'yuri', 'kujo', 'kiryu', 'mochizuki'];
    const damp = 1 - Math.exp(-9 * dt);

    allCast.forEach((cid, idx) => {
      const mdl = this.getCutsceneActorModel(cid);
      if (!mdl.group.visible) return;
      const st = this.cutsceneStagePos[cid];
      const isFocusedActor = cid === focusSpeakerId;
      const isOtherListener = cid === focusListenerId;

      const targetYaw = isFocusedActor
        ? faceYawSpk
        : isOtherListener
          ? faceYawLst
          : Math.atan2(-(spkPos.x - st.x), -(spkPos.z - st.z));
      let diff = targetYaw - mdl.group.rotation.y;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      mdl.group.rotation.y += diff * damp;

      if (isFocusedActor) {
        const beat = Math.sin(t * 6.5);
        const effGesture = isRemoteRadio ? 'radio' : line.gesture;
        if (effGesture === 'point') {
          mdl.rightArm.rotation.x = THREE.MathUtils.lerp(mdl.rightArm.rotation.x, 1.15 + beat * 0.18, damp);
          mdl.leftArm.rotation.x = THREE.MathUtils.lerp(mdl.leftArm.rotation.x, 0.15, damp);
          mdl.rightArm.rotation.z = THREE.MathUtils.lerp(mdl.rightArm.rotation.z, 0, damp);
          mdl.leftArm.rotation.z = THREE.MathUtils.lerp(mdl.leftArm.rotation.z, 0, damp);
        } else if (effGesture === 'salute') {
          mdl.rightArm.rotation.x = THREE.MathUtils.lerp(mdl.rightArm.rotation.x, 2.05, damp);
          mdl.rightArm.rotation.z = THREE.MathUtils.lerp(mdl.rightArm.rotation.z, -0.35, damp);
          mdl.leftArm.rotation.x = THREE.MathUtils.lerp(mdl.leftArm.rotation.x, 0.08, damp);
        } else if (effGesture === 'radio') {
          mdl.leftArm.rotation.x = THREE.MathUtils.lerp(mdl.leftArm.rotation.x, 1.55 + beat * 0.08, damp);
          mdl.leftArm.rotation.z = THREE.MathUtils.lerp(mdl.leftArm.rotation.z, 0.45, damp);
          mdl.rightArm.rotation.x = THREE.MathUtils.lerp(mdl.rightArm.rotation.x, 0.12, damp);
        } else if (effGesture === 'brace') {
          mdl.leftArm.rotation.x = THREE.MathUtils.lerp(mdl.leftArm.rotation.x, 0.8 + beat * 0.2, damp);
          mdl.rightArm.rotation.x = THREE.MathUtils.lerp(mdl.rightArm.rotation.x, 0.88 - beat * 0.18, damp);
        } else {
          mdl.rightArm.rotation.x = THREE.MathUtils.lerp(mdl.rightArm.rotation.x, 1.32 + beat * 0.14, damp);
          mdl.leftArm.rotation.x = THREE.MathUtils.lerp(mdl.leftArm.rotation.x, 0.45, damp);
          mdl.torso.rotation.x = THREE.MathUtils.lerp(mdl.torso.rotation.x, -0.06, damp);
        }
        mdl.head.rotation.y = Math.sin(t * 3.1) * 0.12;
        mdl.head.rotation.x = isRemoteRadio ? Math.sin(t * 3.4) * 0.08 : Math.sin(t * 5.2) * 0.05;
      } else {
        mdl.leftArm.rotation.x *= 0.86;
        mdl.rightArm.rotation.x *= 0.86;
        mdl.leftArm.rotation.z *= 0.86;
        mdl.rightArm.rotation.z *= 0.86;
        mdl.torso.rotation.x *= 0.86;
        mdl.head.rotation.y *= 0.86;
        mdl.head.rotation.x = isOtherListener ? Math.sin(t * 2.4) * 0.07 : Math.sin(t * 1.5 + idx) * 0.03;
      }
    });

    // 3rd-person over-the-shoulder / two-shot camera choreography (with wall collision pull-in)
    const dx = lstPos.x - spkPos.x;
    const dz = lstPos.z - spkPos.z;
    const dlen = Math.hypot(dx, dz) || 1;
    const nx = dx / dlen;
    const nz = dz / dlen;
    const sideSign = cs.lineIndex % 2 === 0 ? 1 : -1;

    const lookTargetX = spkPos.x * 0.72 + lstPos.x * 0.28;
    const lookTargetY = spkPos.y + 1.48;
    const lookTargetZ = spkPos.z * 0.72 + lstPos.z * 0.28;

    let targetCamX = spkPos.x + nx * 3.15 - nz * 0.95 * sideSign;
    let targetCamZ = spkPos.z + nz * 3.15 + nx * 0.95 * sideSign;
    let targetCamY = Math.max(spkPos.y, lstPos.y) + 1.84 + Math.sin(t * 0.6) * 0.05;

    const rayDx = targetCamX - lookTargetX;
    const rayDy = targetCamY - lookTargetY;
    const rayDz = targetCamZ - lookTargetZ;
    const rayLen = Math.hypot(rayDx, rayDy, rayDz) || 1;
    const checkList = this.insideBuilding.active
      ? this.interiorColliders
      : this.exteriorColliderGrid.query(lookTargetX, lookTargetZ, 8, this._nearbyColliders);
    const camHit = intersectRayAABBs3D(
      lookTargetX,
      lookTargetY,
      lookTargetZ,
      rayDx / rayLen,
      rayDy / rayLen,
      rayDz / rayLen,
      rayLen,
      checkList,
    );
    if (camHit) {
      const clampedDist = Math.max(1.25, camHit.dist - 0.35);
      const scale = clampedDist / rayLen;
      targetCamX = lookTargetX + rayDx * scale;
      targetCamY = lookTargetY + rayDy * scale;
      targetCamZ = lookTargetZ + rayDz * scale;
    }

    const camDamp = 1 - Math.exp(-6.5 * dt);
    this.camPos.x = THREE.MathUtils.lerp(this.camPos.x, targetCamX, camDamp);
    this.camPos.y = THREE.MathUtils.lerp(this.camPos.y, targetCamY, camDamp);
    this.camPos.z = THREE.MathUtils.lerp(this.camPos.z, targetCamZ, camDamp);

    this.camLook.x = THREE.MathUtils.lerp(this.camLook.x, lookTargetX, camDamp);
    this.camLook.y = THREE.MathUtils.lerp(this.camLook.y, lookTargetY, camDamp);
    this.camLook.z = THREE.MathUtils.lerp(this.camLook.z, lookTargetZ, camDamp);

    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);
    this.sunLight.position.set(spkPos.x + 90, 160, spkPos.z + 80);
    this.sunLight.target.position.set(spkPos.x, 0, spkPos.z);
  }

  private triggerQuestEvent(event: QuestEventType, extraContext?: { nationId?: NationId }) {
    const alliedOrConquered = new Set<NationId>([
      ...this.nationWar.getControlledOrAlliedIds(),
      ...this.nationWar.getConqueredIds(),
    ]);
    const res = this.questManager.handleEvent(event, {
      nationId: extraContext?.nationId,
      alliedOrConqueredCount: alliedOrConquered.size,
      playerOwnsNation: this.playerOwnsNation,
      gameMode: this.gameMode,
    });
    if (res.completedMission) {
      this.sharedCash += res.rewardCash;
      soundFX.playMissionComplete();
      this.pushSnsPost(
        `作戦指令部 [OP ${res.completedMission.operationCode}]`,
        '@overlord_ops',
        `${res.completedMission.title} 完了 (+¥${res.rewardCash.toLocaleString()}) — ${res.completedMission.debriefLine} 次の作戦【${res.nextMission.operationCode}】: ${res.nextMission.briefingLine}`,
        '#作戦完了',
      );
      this.showToast(
        `OP完了「${res.completedMission.title}」+¥${res.rewardCash.toLocaleString()} — 次: ${res.nextMission.title}`,
      );
      if (getModeRules(this.gameMode).retroactiveConquestAutoSkip) {
        this.syncMissionAutoCompletion();
      }
      if (this.gameMode === 'story') {
        this.crimeScore = 0;
        this.heat = { faceRecognized: false, outfitAlert: false, vehiclePlateKnown: false, witnesses: 0 };
        this.alertedRegionalNations.clear();
        this.dictatorshipAlerted = false;
      }
      this.saveToSlot('autosave', true);
      if (getModeRules(this.gameMode).storyCutscenesEnabled) {
        this.startCutscene(res.completedMission.id, 'outro');
      }
    }
  }

  private syncMissionAutoCompletion() {
    if (!getModeRules(this.gameMode).retroactiveConquestAutoSkip) return;
    const conquered = this.nationWar.getConqueredIds();
    const alliedOrConquered = new Set<NationId>([
      ...this.nationWar.getControlledOrAlliedIds(),
      ...conquered,
    ]);
    const auto = this.questManager.syncAutoCompletion({
      dictatorDefeated: this.dictatorDefeated,
      conqueredNations: conquered,
      alliedOrConqueredCount: alliedOrConquered.size,
      playerOwnsNation: this.playerOwnsNation,
    });
    if (auto.completedMissions.length > 0) {
      this.sharedCash += auto.totalRewardCash;
      soundFX.playMissionComplete();
      const lastDone = auto.completedMissions[auto.completedMissions.length - 1];
      this.showToast(
        `先行制圧により「${lastDone.title}」等を達成！ +¥${auto.totalRewardCash.toLocaleString()} — 次: ${auto.nextMission.title}`,
      );
    }
  }

  private shouldEnterMissionArena(mission: MissionDef): boolean {
    if (!mission.arenaEncounter) return false;
    if (mission.id === 'm16_arcadia_blood' || mission.id === 'm17_world_hegemony') {
      return this.gameMode === 'story';
    }
    return true;
  }

  private countAliveStoryGuards(missionId: string): number {
    let count = 0;
    for (let i = 0; i < this.combatActiveNpcs.length; i++) {
      const n = this.combatActiveNpcs[i];
      if (n.hp > 0 && n.storyGuardMissionId === missionId) count++;
    }
    return count;
  }

  private spawnStoryMissionGuards(mission: MissionDef) {
    if (this.storyGuardMissionIdSpawned === mission.id) return;
    this.storyGuardMissionIdSpawned = mission.id;
    const offsets: [number, number][] = [
      [16, 10],
      [-16, 10],
      [14, -14],
      [-14, -14],
    ];
    let spawned = 0;
    for (let i = 0; i < offsets.length; i++) {
      const gx = THREE.MathUtils.clamp(mission.targetX + offsets[i][0], -WORLD_HALF_EXTENT + 40, WORLD_HALF_EXTENT - 40);
      const gz = THREE.MathUtils.clamp(mission.targetZ + offsets[i][1], -WORLD_HALF_EXTENT + 40, WORLD_HALF_EXTENT - 40);
      if (isWaterAt(gx, gz)) continue;
      const gy = getTerrainHeight(gx, gz);
      const actor: NpcActor = {
        id: `story_guard_${mission.id}_${i}`,
        role: 'dictator_soldier',
        faction: 'dictatorship',
        name: `エクリプス工作衛兵 #${i + 1}`,
        x: gx,
        y: gy,
        z: gz,
        yaw: 0,
        vx: 0,
        vz: 0,
        hp: 135,
        maxHp: 135,
        walkPhase: Math.random() * 5,
        wanderTimer: 0.5,
        shootCooldown: 0.4 + i * 0.15,
        hitFlash: 0,
        homeX: gx,
        homeZ: gz,
        tint: 0x1e293b,
        storyGuardMissionId: mission.id,
      };
      this.npcs.push(actor);
      this.combatActiveNpcs.push(actor);
      this.registerNpcInGrid(actor);
      spawned++;
    }
    if (spawned > 0) {
      this.showToast(`警戒警報：目標地点に武装工作員（${spawned}名）が展開！排除して確保せよ！`);
    }
  }

  private updateMissionObjective(dt: number) {
    if (this.arenaExitCooldown > 0) {
      this.arenaExitCooldown = Math.max(0, this.arenaExitCooldown - dt);
    }
    const cur = this.questManager.getCurrentMission();
    const isFieldObjective =
      cur.objectiveKind === 'secure_intel' ||
      cur.objectiveKind === 'sabotage_site' ||
      cur.objectiveKind === 'conquer_or_secure' ||
      ((cur.objectiveKind === 'world_hegemony' || cur.objectiveKind === 'defeat_dictator') &&
        this.gameMode === 'story');
    const isAlreadyDone = this.questManager.getState().completedIds.includes(cur.id);

    if (this.missionBeaconGroup) {
      const showBeacon =
        !this.insideBuilding.active && !this.activeArena && !isAlreadyDone && isFieldObjective;
      this.missionBeaconGroup.visible = showBeacon;
      if (showBeacon) {
        const gy = Math.max(0, getTerrainHeight(cur.targetX, cur.targetZ));
        this.missionBeaconGroup.position.set(cur.targetX, gy, cur.targetZ);
        if (this.missionBeaconRing) {
          this.missionBeaconRing.rotation.z += dt * 1.9;
        }
        if (this.missionBeaconCrate) {
          this.missionBeaconCrate.rotation.y += dt * 1.1;
          this.missionBeaconCrate.position.y = 1.2 + Math.sin(performance.now() * 0.004) * 0.25;
        }
      }
    }

    if (this.insideBuilding.active || this.activeArena || isAlreadyDone || !isFieldObjective) return;

    const p = this.actorPositions[this.activeId];
    const gy = Math.max(0, getTerrainHeight(cur.targetX, cur.targetZ));
    const dist2d = Math.hypot(p.x - cur.targetX, p.z - cur.targetZ);

    // Spawn active opposition squads on outdoor Story Mode objectives without an interior arena
    if (
      this.gameMode === 'story' &&
      !this.shouldEnterMissionArena(cur) &&
      cur.id !== 'm1_tx_mart' &&
      cur.id !== 'm2_safehouse_heat' &&
      cur.id !== 'm3_bank_vault' &&
      cur.id !== 'm4_tsukuba_aerial' &&
      dist2d <= 140
    ) {
      this.spawnStoryMissionGuards(cur);
    }

    if (dist2d <= 10 && p.y <= gy + 14) {
      if (this.shouldEnterMissionArena(cur)) {
        if (this.arenaExitCooldown <= 0) {
          this.enterEncounterArena(cur);
        }
        return;
      }
      if (this.gameMode === 'story' && this.countAliveStoryGuards(cur.id) > 0) {
        return;
      }
      const ev: QuestEventType =
        cur.objectiveKind === 'sabotage_site' ? 'sabotaged_target' : 'secured_mission_beacon';
      this.triggerQuestEvent(ev, {
        nationId: cur.nationId !== 'ocean' ? cur.nationId : undefined,
      });
    }
  }

  private addCrime(amount: number, faceSeen: boolean, outfitSeen: boolean) {
    this.civilianPeaceViolated = true;
    this.arrivedByCivilianCraft = false;
    if (!getModeRules(this.gameMode).freeWantedEnabled) return;
    const prevStars = computeWantedLevel(this.crimeScore);
    this.crimeScore = Math.min(600, this.crimeScore + amount);
    if (faceSeen) this.heat.faceRecognized = true;
    if (outfitSeen) this.heat.outfitAlert = true;
    if (this.activeVehicle) this.heat.vehiclePlateKnown = true;
    this.heat.witnesses++;
    const nextStars = computeWantedLevel(this.crimeScore);
    if (nextStars > prevStars) {
      soundFX.playSirenPulse();
      this.showToast(`手配度 ★${nextStars} に上昇！警察が急行中！`);
    }
  }

  private pushSnsPost(author: string, handle: string, content: string, tag: string) {
    this.snsPosts = [
      {
        id: `sns_${Date.now()}`,
        author,
        handle,
        timeAgo: 'たった今',
        content,
        likes: 120 + Math.floor(Math.random() * 800),
        tag,
      },
      ...this.snsPosts.slice(0, 14),
    ];
  }

  private showToast(msg: string) {
    this.toastMessage = msg;
    this.toastTimer = 4.2;
  }

  private applyTimeAndWeatherVisuals() {
    const isNight = this.timeOfDay >= 19 || this.timeOfDay <= 5.5;
    const isSunset = this.timeOfDay > 16.5 && this.timeOfDay < 19;

    if (isNight) {
      const bg = new THREE.Color(0x0b1220);
      this.scene.background = bg;
      this.scene.fog = new THREE.FogExp2(0x0b1220, 0.00085);
      this.sunLight.color.setHex(0x64748b);
      this.sunLight.intensity = 0.55;
      this.hemiLight.color.setHex(0x1e3a8a);
      this.hemiLight.groundColor.setHex(0x0f172a);
      this.hemiLight.intensity = 0.55;
    } else if (isSunset) {
      const bg = new THREE.Color(0xfb923c);
      this.scene.background = bg;
      this.scene.fog = new THREE.FogExp2(0xfdba74, 0.00062);
      this.sunLight.color.setHex(0xfdba74);
      this.sunLight.intensity = 1.6;
      this.hemiLight.color.setHex(0xfed7aa);
      this.hemiLight.groundColor.setHex(0x431407);
      this.hemiLight.intensity = 0.7;
    } else if (this.weather === 'foggy_dawn') {
      const bg = new THREE.Color(0xcbd5e1);
      this.scene.background = bg;
      this.scene.fog = new THREE.FogExp2(0xcbd5e1, 0.00125);
      this.sunLight.color.setHex(0xfef3c7);
      this.sunLight.intensity = 1.25;
      this.hemiLight.color.setHex(0xe2e8f0);
      this.hemiLight.groundColor.setHex(0x475569);
      this.hemiLight.intensity = 0.75;
    } else {
      const bg = new THREE.Color(0x7dd3fc);
      this.scene.background = bg;
      this.scene.fog = new THREE.FogExp2(0x93c5fd, 0.00046);
      this.sunLight.color.setHex(0xfffbeb);
      this.sunLight.intensity = 1.85;
      this.hemiLight.color.setHex(0xbae6fd);
      this.hemiLight.groundColor.setHex(0x334155);
      this.hemiLight.intensity = 0.85;
    }

    if (this.skyDomeRefs) {
      const u = this.skyDomeRefs.domeMat.uniforms;
      if (isNight) {
        u.uTopColor.value.setHex(0x020617);
        u.uHorizonColor.value.setHex(0x0f172a);
        u.uGroundColor.value.setHex(0x020617);
        u.uSunColor.value.setHex(0x94a3b8);
        u.uSunGlow.value = 0.25;
        this.skyDomeRefs.cloudMat.opacity = 0.28;
        this.skyDomeRefs.starMat.opacity = 0.92;
        this.skyDomeRefs.stars.visible = true;
      } else if (isSunset) {
        u.uTopColor.value.setHex(0x1e3a8a);
        u.uHorizonColor.value.setHex(0xfb923c);
        u.uGroundColor.value.setHex(0x7c2d12);
        u.uSunColor.value.setHex(0xfdba74);
        u.uSunGlow.value = 1.4;
        this.skyDomeRefs.cloudMat.opacity = 0.62;
        this.skyDomeRefs.starMat.opacity = 0.18;
        this.skyDomeRefs.stars.visible = true;
      } else if (this.weather === 'foggy_dawn') {
        u.uTopColor.value.setHex(0x64748b);
        u.uHorizonColor.value.setHex(0xe2e8f0);
        u.uGroundColor.value.setHex(0x94a3b8);
        u.uSunColor.value.setHex(0xfef3c7);
        u.uSunGlow.value = 0.7;
        this.skyDomeRefs.cloudMat.opacity = 0.75;
        this.skyDomeRefs.starMat.opacity = 0;
        this.skyDomeRefs.stars.visible = false;
      } else {
        u.uTopColor.value.setHex(0x0284c7);
        u.uHorizonColor.value.setHex(0xbae6fd);
        u.uGroundColor.value.setHex(0x38bdf8);
        u.uSunColor.value.setHex(0xfffbeb);
        u.uSunGlow.value = 1.1;
        this.skyDomeRefs.cloudMat.opacity = 0.68;
        this.skyDomeRefs.starMat.opacity = 0;
        this.skyDomeRefs.stars.visible = false;
      }
    }

    for (const m of this.streetLampMaterials) {
      m.emissiveIntensity = isNight || isSunset ? 2.2 : 0.1;
    }
    for (const m of this.i3sMaterials) {
      m.emissiveIntensity = isNight ? 0.25 : 0.0;
    }
    for (const m of this.cityWindowMaterials) {
      m.emissiveIntensity = isNight ? 1.15 : isSunset ? 0.45 : 0.04;
    }
    if (this.rainPoints) {
      this.rainPoints.visible = this.weather === 'night_rain';
    }
  }

  private startLoop() {
    const tick = () => {
      if (this.disposed) return;
      const now = performance.now();
      const rawDt = Math.min((now - this.lastTime) / 1000, 0.05);
      this.lastTime = now;

      this.updateSimulation(rawDt);
      this.renderer.render(this.scene, this.camera);

      if (this.isSoftwareGl) {
        this.afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };

    // Draw Frame 0 immediately so Title Screen 3D backdrop is visible on first paint
    this.updateSimulation(0.016);
    this.renderer.render(this.scene, this.camera);

    if (this.isSoftwareGl) {
      this.afterDraw(tick);
    } else {
      this.frameId = requestAnimationFrame(tick);
    }
  }

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private updateSimulation(dt: number) {
    if (this.screen === 'title') {
      // Live World Camera Tour over Tsukuba Station & skyline
      this.titleTourAngle += dt * 0.18;
      const r = 48;
      this.camera.position.set(
        Math.sin(this.titleTourAngle) * r,
        22 + Math.sin(this.titleTourAngle * 0.7) * 4,
        Math.cos(this.titleTourAngle) * r - 10,
      );
      this.camera.lookAt(0, 6, -24);
      this.updateAmbientVehicles(dt);
      this.npcPoolSyncAccum += dt;
      if (this.npcPoolSyncAccum >= 0.25) {
        this.npcPoolSyncAccum = 0;
        this.syncNpcVisualPools(0, 0);
      }
      return;
    }

    if (this.screen !== 'playing') return;

    if (this.activeCutscene?.active) {
      this.updateCutscene(dt);
      if (this.skyDomeRefs) {
        const refPos = this.actorPositions[this.activeId];
        this.skyDomeRefs.cloudLayer.position.set(refPos.x, 740, refPos.z);
        this.skyDomeRefs.stars.position.set(refPos.x, 0, refPos.z);
        this.skyDomeRefs.cloudTex.offset.x = (this.skyDomeRefs.cloudTex.offset.x + dt * 0.004) % 1;
        this.skyDomeRefs.cloudTex.offset.y = (this.skyDomeRefs.cloudTex.offset.y + dt * 0.002) % 1;
      }
      if (this.oceanMesh) {
        this.oceanMesh.position.y = Math.sin(performance.now() * 0.0015) * 0.08;
      }
      this.hudEmitAccum += dt;
      if (this.hudEmitAccum >= 0.12) {
        this.hudEmitAccum = 0;
        this.emitHud();
      }
      return;
    }

    this.autosaveAccum += dt;
    if (this.autosaveAccum >= 25) {
      this.autosaveAccum = 0;
      this.saveToSlot('autosave', true);
    }

    for (const spinner of this.radarSpinners) {
      spinner.rotation.y += dt * 1.8;
    }

    this.stats.playTimeSeconds += dt;
    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) this.toastMessage = null;
    }

    // Hitstop freeze for heavy kills/impacts
    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      this.updateCamera(dt);
      return;
    }

    const activeProf = this.protagonists[this.activeId];
    const simDt = this.focusActive ? dt * 0.35 : dt;

    // Drain/Regen Focus & Transform energy
    if (this.focusActive) {
      activeProf.focus = Math.max(0, activeProf.focus - dt * 18);
      if (activeProf.focus <= 0) this.focusActive = false;
    } else {
      activeProf.focus = Math.min(100, activeProf.focus + dt * 5);
    }
    if (activeProf.isTransformed) {
      activeProf.transformEnergy = Math.max(0, activeProf.transformEnergy - dt * 7);
      if (activeProf.transformEnergy <= 0) {
        activeProf.isTransformed = false;
        if (this.actorModels[this.activeId].transformAuraGroup) {
          this.actorModels[this.activeId].transformAuraGroup!.visible = false;
        }
      }
    } else {
      activeProf.transformEnergy = Math.min(100, activeProf.transformEnergy + dt * 4);
    }

    // Gather unified movement input (Virtual Stick + WASD / Arrow Keys)
    let inX = this.stickInput.x;
    let inY = this.stickInput.y;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) inX -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) inX += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) inY += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) inY -= 1;

    const mag = Math.hypot(inX, inY);
    if (mag > 1) {
      inX /= mag;
      inY /= mag;
    }

    const activeGrid = this.insideBuilding.active ? this.interiorColliderGrid : this.exteriorColliderGrid;

    if (this.activeArena) {
      this.updateActiveArena(simDt, dt, inX, inY);
      return;
    }

    if (this.activeVehicle) {
      this.updatePlayerVehicle(simDt, inX, inY, activeGrid);
    } else {
      this.updatePlayerOnFoot(simDt, inX, inY, activeGrid);
      this.updateAiPartner(simDt, activeGrid);
    }

    const modeRules = getModeRules(this.gameMode);

    this.updateAmbientVehicles(simDt);
    this.updatePursuitUnits(simDt, activeGrid);
    this.updateNpcs(simDt, activeGrid);
    const pNow = this.actorPositions[this.activeId];
    this.npcPoolSyncAccum += dt;
    if (this.npcPoolSyncAccum >= 0.045) {
      this.npcPoolSyncAccum = 0;
      this.syncNpcVisualPools(pNow.x, pNow.z);
    }
    this.updateWildlife(simDt, activeGrid);
    if (modeRules.warTheaterEnabled) {
      this.updateWarCombat(simDt);
    }
    this.updateCombatAndAutoAim(simDt);
    this.updateProjectilesAndExplosions(simDt);
    this.updateVehicleDamageVisuals();
    this.updatePickups(simDt);
    this.updateTracers(dt);
    if (modeRules.freeWantedEnabled) {
      this.updateWantedReinforcements(simDt);
    }
    if (modeRules.baseIntrusionAlertsEnabled) {
      this.updateDictatorshipRetaliation(simDt);
      this.checkBaseIntrusionAlerts();
      this.updateRegionalRetaliation(simDt);
    }
    this.updateWeatherParticles(dt);
    this.updateMissionObjective(simDt);
    this.updateCamera(dt);

    // Animate 12 cities' elevated railway trains
    for (const tr of this.trains) {
      tr.angle += tr.speed * simDt;
      tr.group.position.x = tr.centerX + Math.cos(tr.angle) * tr.radiusX;
      tr.group.position.z = tr.centerZ + Math.sin(tr.angle) * tr.radiusZ;
      tr.group.rotation.y = Math.atan2(Math.sin(tr.angle), -Math.cos(tr.angle));
    }

    // Animate SkyDome cloud drift & Traffic signal R/Y/G phases & Ocean wave shimmer
    if (this.skyDomeRefs) {
      this.skyDomeRefs.cloudLayer.position.set(pNow.x, 740, pNow.z);
      this.skyDomeRefs.stars.position.set(pNow.x, 0, pNow.z);
      this.skyDomeRefs.cloudTex.offset.x = (this.skyDomeRefs.cloudTex.offset.x + dt * 0.004) % 1;
      this.skyDomeRefs.cloudTex.offset.y = (this.skyDomeRefs.cloudTex.offset.y + dt * 0.002) % 1;
    }
    if (this.trafficSignals) {
      const cyc = (performance.now() * 0.001) % 10;
      this.trafficSignals.greenMat.emissiveIntensity = cyc < 4.5 ? 2.0 : 0.12;
      this.trafficSignals.yellowMat.emissiveIntensity = cyc >= 4.5 && cyc < 5.5 ? 2.0 : 0.12;
      this.trafficSignals.redMat.emissiveIntensity = cyc >= 5.5 ? 2.0 : 0.12;
    }

    // Advance 12-nation grand-strategy theater simulation ONLY in Open World mode
    if (modeRules.warTheaterEnabled) {
      const warEvent = this.nationWar.stepSimulation(simDt);
      if (warEvent) {
        if (this.nationWar.getWarOutcome() === 'player_defeated') {
          this.warActive = false;
          soundFX.playSirenPulse();
        }
        this.syncNationFactions();
        this.showToast(warEvent);
        this.pushSnsPost('戦況速報センター', '@war_theater', warEvent, '#戦況速報');
      }
    }

    if (this.oceanMesh) {
      this.oceanMesh.position.y = Math.sin(performance.now() * 0.0015) * 0.08;
      const oceanMat = this.oceanMesh.material as THREE.MeshStandardMaterial;
      if (oceanMat.bumpMap) {
        oceanMat.bumpMap.offset.x = (oceanMat.bumpMap.offset.x + dt * 0.015) % 1;
        oceanMat.bumpMap.offset.y = (oceanMat.bumpMap.offset.y + dt * 0.01) % 1;
      }
    }
    if (this.lakeMesh) {
      this.lakeMesh.position.y = -0.04 + Math.sin(performance.now() * 0.0015) * 0.04;
    }

    // Subtle day-night time progression
    this.timeOfDay = (this.timeOfDay + dt * 0.03) % 24;

    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.1) {
      this.hudEmitAccum = 0;
      this.emitHud();
    }
  }

  private updatePlayerOnFoot(
    dt: number,
    inX: number,
    inY: number,
    colliderGrid: ColliderSpatialGrid,
  ) {
    const pState = this.actorPositions[this.activeId];
    const prof = this.protagonists[this.activeId];
    const model = this.actorModels[this.activeId];

    if (this.meleeSlashTimer > 0) {
      this.meleeSlashTimer = Math.max(0, this.meleeSlashTimer - dt);
    }

    const swimming = !this.insideBuilding.active && isWaterAt(pState.x, pState.z);
    if (swimming || this.activeVehicle) this.isCrouching = false;
    const move = computeCameraRelativeMove(inX, inY, this.cameraYaw);
    const speedMult = (prof.isTransformed ? 1.62 : 1.0) * (this.isCrouching ? 0.65 : 1.0);
    const baseSpeed = (swimming ? 6.4 : 9.4 + (prof.lifestyle.stamina / 100) * 2.5) * speedMult;

    if (move.magnitude > 0.02) {
      const nextX = pState.x + move.dx * baseSpeed * dt;
      const nextZ = pState.z + move.dz * baseSpeed * dt;
      const resolved = resolveCircleVsGrid(
        nextX,
        nextZ,
        0.55,
        colliderGrid,
        this._nearbyColliders,
        this.insideBuilding.active ? 5500 : WORLD_HALF_EXTENT,
      );
      pState.x = resolved.x;
      pState.z = resolved.z;

      if (move.targetYaw !== null) {
        let diff = move.targetYaw - pState.yaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        pState.yaw += diff * (1 - Math.exp(-22 * dt));
      }

      pState.walkPhase += dt * baseSpeed * 1.45;
      const swing = Math.sin(pState.walkPhase) * 0.65;
      model.leftLeg.rotation.x = swing;
      model.rightLeg.rotation.x = -swing;
      model.leftArm.rotation.x = swimming ? 1.1 + swing * 0.5 : -swing * 0.7;
      if (this.meleeSlashTimer > 0) {
        const tSlash = 1 - this.meleeSlashTimer / 0.24;
        model.rightArm.rotation.x = 2.15 - tSlash * 1.65;
        model.rightArm.rotation.z = -0.35 + tSlash * 0.7;
      } else {
        model.rightArm.rotation.z = 0;
        model.rightArm.rotation.x = this.isFiring ? 1.35 : swimming ? 1.1 - swing * 0.5 : swing * 0.7;
      }
    } else {
      if (!this.isFiring) {
        let diff = this.cameraYaw - pState.yaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        pState.yaw += diff * (1 - Math.exp(-16 * dt));
      }
      model.leftLeg.rotation.x *= 0.8;
      model.rightLeg.rotation.x *= 0.8;
      model.leftArm.rotation.x *= 0.8;
      if (this.meleeSlashTimer > 0) {
        const tSlash = 1 - this.meleeSlashTimer / 0.24;
        model.rightArm.rotation.x = 2.15 - tSlash * 1.65;
        model.rightArm.rotation.z = -0.35 + tSlash * 0.7;
      } else {
        model.rightArm.rotation.z = 0;
        model.rightArm.rotation.x = this.isFiring ? 1.35 : model.rightArm.rotation.x * 0.8;
      }
    }

    const targetScaleY = this.isCrouching ? 0.68 : 1.0;
    model.group.scale.y = THREE.MathUtils.lerp(model.group.scale.y, targetScaleY, 1 - Math.exp(-18 * dt));
    model.torso.rotation.x = this.isCrouching ? 0.16 : 0;
    this.syncEquippedWeaponMesh();

    const onCarrier = !this.insideBuilding.active && this.isOnCarrierDeck(pState.x, pState.z);
    const groundY = this.insideBuilding.active
      ? 0
      : onCarrier
        ? 9.2
        : isWaterAt(pState.x, pState.z)
          ? -0.42
          : getTerrainHeight(pState.x, pState.z);
    pState.y = groundY;
    model.group.position.set(pState.x, pState.y, pState.z);
    model.group.rotation.y = pState.yaw;
  }

  private isOnCarrierDeck(x: number, z: number): boolean {
    for (const v of this.vehicles) {
      if (v.kind !== 'aircraft_carrier' || v.hp <= 0) continue;
      if (Math.abs(x - v.x) < 14 && Math.abs(z - v.z) < 54) return true;
    }
    return false;
  }

  private updateAiPartner(dt: number, colliderGrid: ColliderSpatialGrid) {
    const partnerId: ProtagonistId = this.activeId === 'kotaro' ? 'yuri' : 'kotaro';
    const leader = this.actorPositions[this.activeId];
    const partner = this.actorPositions[partnerId];
    const model = this.actorModels[partnerId];

    const desiredX = leader.x + Math.cos(leader.yaw) * 2.4 + Math.sin(leader.yaw) * 1.8;
    const desiredZ = leader.z + Math.sin(leader.yaw) * 2.4 + Math.cos(leader.yaw) * 1.8;
    const dx = desiredX - partner.x;
    const dz = desiredZ - partner.z;
    const dist = Math.hypot(dx, dz);

    if (dist > 1.6) {
      const spd = dist > 18 ? 14 : 7.8;
      const nx = partner.x + (dx / dist) * spd * dt;
      const nz = partner.z + (dz / dist) * spd * dt;
      const res = resolveCircleVsGrid(
        nx,
        nz,
        0.5,
        colliderGrid,
        this._nearbyColliders,
        this.insideBuilding.active ? 5500 : WORLD_HALF_EXTENT,
      );
      partner.x = res.x;
      partner.z = res.z;
      partner.yaw = Math.atan2(-dx, -dz);
      partner.walkPhase += dt * spd * 1.4;
      const swing = Math.sin(partner.walkPhase) * 0.6;
      model.leftLeg.rotation.x = swing;
      model.rightLeg.rotation.x = -swing;
    } else {
      model.leftLeg.rotation.x *= 0.85;
      model.rightLeg.rotation.x *= 0.85;
    }

    partner.y = this.insideBuilding.active
      ? 0
      : this.isOnCarrierDeck(partner.x, partner.z)
        ? 9.2
        : isWaterAt(partner.x, partner.z)
          ? -0.42
          : getTerrainHeight(partner.x, partner.z);

    this.partnerFireCooldown -= dt;
    const partnerWanted = computeWantedLevel(this.crimeScore);
    if (
      getModeRules(this.gameMode).partnerAutoFireEnabled &&
      (partnerWanted > 0 || this.warActive) &&
      this.partnerFireCooldown <= 0
    ) {
      const near = this.queryNearbyNpcs(partner.x, partner.z, 45, this._nearbyNpcScratch);
      let hostile: NpcActor | null = null;
      for (let i = 0; i < near.length; i++) {
        const n = near[i];
        if (n.hp <= 0 || n.faction === 'player_nation') continue;
        if (Math.hypot(n.x - partner.x, n.z - partner.z) >= 42) continue;
        const isActuallyHostile =
          (n.role === 'police' && partnerWanted > 0) ||
          ((n.role === 'jsdf' || n.role === 'jsdf_commander') &&
            n.faction === 'tsukuba' &&
            this.controlledSide !== 'tsukuba' &&
            partnerWanted >= 1) ||
          ((n.role === 'dictator' || n.role === 'dictator_soldier') &&
            !this.dictatorDefeated &&
            (this.warActive || this.dictatorshipAlerted)) ||
          ((n.role === 'regional_soldier' || n.role === 'nation_commander') &&
            Boolean(
              n.nationId &&
                (this.nationWar.isEnemyNation(n.nationId) ||
                  this.alertedRegionalNations.has(n.nationId)),
            ));
        if (isActuallyHostile) {
          hostile = n;
          break;
        }
      }
      if (hostile) {
        this.partnerFireCooldown = 0.45;
        partner.yaw = Math.atan2(-(hostile.x - partner.x), -(hostile.z - partner.z));
        this.spawnTracer(partner.x, partner.y + 1.35, partner.z, hostile.x, hostile.y + 1.2, hostile.z, 0xf43f5e);
        this.damageNpc(hostile, 18);
      }
    }

    model.group.position.set(partner.x, partner.y, partner.z);
    model.group.rotation.y = partner.yaw;
  }

  private updatePlayerVehicle(
    dt: number,
    inX: number,
    inY: number,
    colliderGrid: ColliderSpatialGrid,
  ) {
    const v = this.activeVehicle!;
    const pState = this.actorPositions[this.activeId];
    const isBoat =
      v.kind === 'speedboat' ||
      v.kind === 'jmsdf_ship' ||
      v.kind === 'battleship' ||
      v.kind === 'aircraft_carrier';
    const isFixedWing = v.kind === 'fighter_jet' || v.kind === 'bomber';
    const isBoostActive =
      isFlyingVehicleKind(v.kind) && (this.aircraftBoost || this.keys.has('ShiftRight'));
    const deckMinY = this.isOnCarrierDeck(v.x, v.z) ? 9.2 : Math.max(0, getTerrainHeight(v.x, v.z));

    if (v.fuel <= 0 && Math.hypot(inX, inY) > 0.05) {
      this.showToast('燃料切れ！給油所または車両乗換が必要です');
      v.speed *= 0.95;
    } else if (isFixedWing) {
      const maxSpd = getVehicleAirEffectiveSpeed(v.kind, v.faction, isBoostActive);
      const turnRate = v.kind === 'bomber' ? BOMBER_SPECS.playerTurnRate : 2.6;
      const ctrl = computeCameraRelativeVehicleControl(
        inX,
        inY,
        v.yaw,
        this.cameraYaw,
        maxSpd,
        v.speed,
        turnRate,
        dt,
      );
      v.yaw = ctrl.yaw;
      v.speed = ctrl.speed;
      if (Math.hypot(inX, inY) < 0.05 && v.y > deckMinY + 2) {
        if (isBoostActive) {
          v.speed = THREE.MathUtils.lerp(v.speed, maxSpd, 1 - Math.exp(-3.5 * dt));
        } else {
          v.speed = Math.max(v.speed, 44);
        }
      }

      const climb =
        this.keys.has('Space') || this.vehicleVertical > 0
          ? 26
          : this.keys.has('ShiftLeft') || this.vehicleVertical < 0
            ? -22
            : inY * 7;
      if (v.speed > 18 || v.y > deckMinY + 0.2) {
        v.y = THREE.MathUtils.clamp(v.y + climb * dt, deckMinY, 300);
      } else {
        v.y = deckMinY;
      }
      v.pitch = THREE.MathUtils.lerp(v.pitch, climb * 0.012, 0.1);
      v.fuel = Math.max(0, v.fuel - dt * 0.65);
    } else if (v.kind === 'helicopter') {
      const climb =
        this.keys.has('Space') || this.vehicleVertical > 0
          ? 20
          : this.keys.has('ShiftLeft') || this.vehicleVertical < 0
            ? -18
            : Math.hypot(inX, inY) > 0.1 && v.y < deckMinY + 2.5
              ? 10
              : 0;
      v.y = THREE.MathUtils.clamp(v.y + climb * dt, deckMinY, 220);
      const move = computeCameraRelativeMove(inX, inY, this.cameraYaw);
      const flySpeed = getVehicleAirEffectiveSpeed('helicopter', v.faction, isBoostActive);
      if (move.magnitude > 0.02) {
        if (v.y > deckMinY + 0.4) {
          v.x = THREE.MathUtils.clamp(v.x + move.dx * flySpeed * dt, -WORLD_HALF_EXTENT, WORLD_HALF_EXTENT);
          v.z = THREE.MathUtils.clamp(v.z + move.dz * flySpeed * dt, -WORLD_HALF_EXTENT, WORLD_HALF_EXTENT);
          v.speed = move.magnitude * flySpeed;
        }
        if (move.targetYaw !== null) {
          let diff = move.targetYaw - v.yaw;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          v.yaw += diff * (1 - Math.exp(-8 * dt));
        }
      } else {
        v.speed *= 0.92;
      }
      v.fuel = Math.max(0, v.fuel - dt * 0.5);
    } else if (isBoat) {
      const maxSpd =
        v.kind === 'speedboat'
          ? 44
          : v.kind === 'jmsdf_ship'
            ? 30
            : v.kind === 'battleship'
              ? 24
              : 18;
      const turnRate =
        v.kind === 'speedboat'
          ? 3.8
          : v.kind === 'jmsdf_ship'
            ? 2.2
            : v.kind === 'battleship'
              ? 1.25
              : 0.75;
      const ctrl = computeCameraRelativeVehicleControl(
        inX,
        inY,
        v.yaw,
        this.cameraYaw,
        maxSpd,
        v.speed,
        turnRate,
        dt,
      );
      v.yaw = ctrl.yaw;
      v.speed = ctrl.speed;
      v.fuel = Math.max(0, v.fuel - Math.abs(v.speed) * dt * 0.012);
    } else {
      const maxSpd =
        v.kind === 'sports'
          ? 48
          : v.kind === 'desert_buggy'
            ? 44
            : v.kind === 'police_car'
              ? 40
              : 34;
      const turnRate = v.kind === 'desert_buggy' ? 5.2 : 4.6;
      const ctrl = computeCameraRelativeVehicleControl(
        inX,
        inY,
        v.yaw,
        this.cameraYaw,
        maxSpd,
        v.speed,
        turnRate,
        dt,
      );
      v.yaw = ctrl.yaw;
      v.speed = ctrl.speed;
      v.fuel = Math.max(0, v.fuel - Math.abs(v.speed) * dt * 0.02);
    }

    if (v.kind !== 'helicopter') {
      const fwdX = -Math.sin(v.yaw);
      const fwdZ = -Math.cos(v.yaw);
      const nextX = v.x + fwdX * v.speed * dt;
      const nextZ = v.z + fwdZ * v.speed * dt;

      if (isBoat) {
        const clampedX = THREE.MathUtils.clamp(nextX, -WORLD_HALF_EXTENT + 20, WORLD_HALF_EXTENT - 20);
        const clampedZ = THREE.MathUtils.clamp(nextZ, -WORLD_HALF_EXTENT + 20, WORLD_HALF_EXTENT - 20);
        if (getTerrainHeight(clampedX, clampedZ) < -0.1) {
          v.x = clampedX;
          v.z = clampedZ;
        } else {
          if (getTerrainHeight(clampedX, v.z) < -0.1) v.x = clampedX;
          else if (getTerrainHeight(v.x, clampedZ) < -0.1) v.z = clampedZ;
          else v.speed *= -0.25;
        }
        v.y = 0.05;
        v.pitch = THREE.MathUtils.lerp(v.pitch, -v.speed * 0.002, 0.12);
      } else if (v.y < deckMinY + 8) {
        const res = resolveCircleVsGrid(
          nextX,
          nextZ,
          isFixedWing ? 3.5 : 1.9,
          colliderGrid,
          this._nearbyColliders,
        );
        if (res.collided) {
          v.speed *= -0.3;
          this.cameraShake = Math.min(0.6, Math.abs(v.speed) * 0.02);
        }
        if (isWaterAt(res.x, res.z) && !isFixedWing) {
          v.speed *= -0.3;
        } else {
          v.x = res.x;
          v.z = res.z;
        }
        if (!isFixedWing) {
          const gy = getTerrainHeight(v.x, v.z);
          const aheadY = getTerrainHeight(v.x + fwdX * 2.5, v.z + fwdZ * 2.5);
          v.y = gy;
          v.pitch = THREE.MathUtils.lerp(v.pitch, Math.atan2(aheadY - gy, 2.5) * 0.65, 0.25);
        }
      } else {
        v.x = THREE.MathUtils.clamp(nextX, -WORLD_HALF_EXTENT, WORLD_HALF_EXTENT);
        v.z = THREE.MathUtils.clamp(nextZ, -WORLD_HALF_EXTENT, WORLD_HALF_EXTENT);
      }
    } else {
      const minY = deckMinY;
      if (v.y < minY + 8) {
        const res = resolveCircleVsGrid(v.x, v.z, 2.8, colliderGrid, this._nearbyColliders);
        v.x = res.x;
        v.z = res.z;
      }
      v.y = Math.max(v.y, minY);
    }

    // Ramming NPCs or Sharks (compromises disguise if hitting Tsukuba police/JSDF!)
    if (Math.abs(v.speed) > 6 && v.y < getTerrainHeight(v.x, v.z) + 4) {
      const nearRamNpcs = this.queryNearbyNpcs(v.x, v.z, 12, this._nearbyNpcScratch);
      const hitRad = isBoat ? 6.5 : 2.35;
      for (let i = 0; i < nearRamNpcs.length; i++) {
        const npc = nearRamNpcs[i];
        if (npc.hp <= 0) continue;
        if (Math.hypot(npc.x - v.x, npc.z - v.z) < hitRad) {
          if (npc.faction === 'tsukuba') this.disguiseCompromised = true;
          this.damageNpc(npc, 999);
          this.cameraShake = Math.max(this.cameraShake, 0.22);
        }
      }
      if (isBoat) {
        for (const w of this.wildlife) {
          if (w.hp <= 0 || w.species !== 'shark') continue;
          if (Math.hypot(w.x - v.x, w.z - v.z) < 4.5) {
            this.damageWildlife(w, 120);
          }
        }
      }
    }

    if (v.model.mainRotor) v.model.mainRotor.rotation.y += dt * 24;
    if (v.model.tailRotor) v.model.tailRotor.rotation.x += dt * 32;
    if (v.model.afterburner) {
      v.model.afterburner.visible = isBoat ? Math.abs(v.speed) > 8 : v.speed > 25 || isBoostActive;
      const flameLen = isBoostActive ? 2.4 + Math.random() * 1.1 : 0.7 + Math.random() * 0.6;
      const flameRad = isBoostActive ? 1.5 : 1;
      v.model.afterburner.scale.set(flameRad, flameLen, flameRad);
    }

    v.model.group.position.set(v.x, v.y, v.z);
    v.model.group.rotation.set(v.pitch, v.yaw, 0);

    pState.x = v.x;
    pState.y = v.kind === 'aircraft_carrier' ? 9.5 : v.kind === 'battleship' ? 5.5 : v.y;
    pState.z = v.z;
    pState.yaw = v.yaw;
    const partnerId = this.activeId === 'kotaro' ? 'yuri' : 'kotaro';
    this.actorPositions[partnerId] = { ...pState };

    this.relationshipScore = Math.min(100, this.relationshipScore + dt * 0.35);
  }

  private updateAmbientVehicles(dt: number) {
    const player = this.actorPositions[this.activeId];
    const wanted = computeWantedLevel(this.crimeScore);
    const disguised = isPlayerDisguisedInFactionVehicle(
      this.activeVehicle?.kind ?? null,
      this.activeVehicle?.faction,
      this.disguiseCompromised,
    );

    for (const v of this.vehicles) {
      if (v.hp <= 0) continue;
      if (v.driver !== 'npc') {
        if (
          v.model.mainRotor &&
          (v.y > 0.5 || v.kind === 'jmsdf_ship' || v.kind === 'battleship' || v.kind === 'aircraft_carrier')
        ) {
          v.model.mainRotor.rotation.y += dt * (v.kind === 'helicopter' ? 22 : 2.5);
        }
        continue;
      }
      const distToPlayer = Math.hypot(player.x - v.x, player.z - v.z);
      const isWarship = v.kind === 'jmsdf_ship' || v.kind === 'battleship';
      const isSeaShip = isWarship || v.kind === 'aircraft_carrier';
      v.model.group.visible = isSeaShip || distToPlayer < 950;
      if (!isSeaShip && distToPlayer >= 950) {
        continue;
      }

      const spd = isWarship ? 12 : v.kind === 'police_car' ? 16 : 12;
      const inDictNation = v.faction === 'dictatorship' && v.x > 2900;

      if (v.npcTargetAxis === 'x') {
        const minX = v.trafficBounds?.minX ?? (inDictNation ? 3080 : -880);
        const maxX = v.trafficBounds?.maxX ?? (inDictNation ? 4180 : 880);
        const nextX = v.x + v.npcDir * spd * dt;
        if (nextX > maxX || (!isWarship && isWaterAt(nextX, v.z))) {
          v.npcDir = -1;
          v.yaw = Math.PI / 2;
        } else if (nextX < minX) {
          v.npcDir = 1;
          v.yaw = -Math.PI / 2;
        } else {
          v.x = nextX;
        }
      } else {
        const minZ = v.trafficBounds?.minZ ?? (isWarship ? -1200 : inDictNation ? -680 : -880);
        const maxZ = v.trafficBounds?.maxZ ?? (isWarship ? 1200 : inDictNation ? 680 : 880);
        const nextZ = v.z + v.npcDir * spd * dt;
        if (nextZ > maxZ || (!isWarship && isWaterAt(v.x, nextZ))) {
          v.npcDir = -1;
          v.yaw = 0;
        } else if (nextZ < minZ) {
          v.npcDir = 1;
          v.yaw = Math.PI;
        } else {
          v.z = nextZ;
        }
      }
      v.y = isWarship ? 0.05 : getTerrainHeight(v.x, v.z);
      v.model.group.position.set(v.x, v.y, v.z);
      v.model.group.rotation.y = v.yaw;
      if (v.model.lightBar) {
        const flash = Math.floor(performance.now() / 160) % 2 === 0;
        (v.model.lightBar.material as THREE.MeshStandardMaterial).emissive.setHex(
          flash ? 0xef4444 : 0x3b82f6,
        );
      }

      // Active Sea Patrol Combat for JMSDF Patrol Ships, Dictatorship Battleships, & Regional Nation Warships!
      if (isWarship && this.screen === 'playing') {
        v.shootCooldown = (v.shootCooldown ?? 1.2) - dt;
        const distPlayer = Math.hypot(player.x - v.x, player.z - v.z);
        const isTsukubaShip = v.faction === 'tsukuba';
        const isRegionalShip = Boolean(v.nationId && v.nationId !== 'tsukuba' && v.nationId !== 'arcadia');
        const regDisguised = Boolean(
          v.nationId && this.activeVehicle && this.activeVehicle.nationId === v.nationId && !this.disguiseCompromised,
        );
        const isCivVeh = isPeacefulCivilianVisit(
          this.activeVehicle?.kind ?? null,
          this.activeVehicle?.faction,
          this.arrivedByCivilianCraft,
          this.civilianPeaceViolated,
        );
        const shouldFireAtPlayer =
          v.faction === 'player_nation'
            ? false
            : isTsukubaShip
              ? wanted >= 1 && !disguised && distPlayer < 190
              : isRegionalShip
                ? Boolean(
                    v.nationId &&
                      !this.nationWar.isFriendlyNation(v.nationId) &&
                      !this.nationWar.getState(v.nationId).conquered &&
                      !regDisguised &&
                      shouldAttackOnNationVisit(
                        this.nationWar.isEnemyNation(v.nationId),
                        this.alertedRegionalNations.has(v.nationId),
                        isCivVeh,
                      ),
                  ) && distPlayer < 210
                : (this.warActive || this.dictatorshipAlerted) && !this.dictatorDefeated && !isCivVeh && distPlayer < 210;

        if (v.shootCooldown <= 0 && shouldFireAtPlayer) {
          v.shootCooldown = v.kind === 'battleship' ? 1.85 : 1.45;
          this.fireNavalShell(
            v.x,
            v.y + 3.4,
            v.z,
            player.x,
            player.y + 1.0,
            player.z,
            v.faction,
            false,
            v.kind === 'battleship' ? BATTLESHIP_CANNON_SPECS.aiPlayerTargetHumanDamage : 16,
            v.kind === 'battleship' ? BATTLESHIP_CANNON_SPECS.shellVehicleDamage : 28,
            v.kind === 'battleship' ? 32 : 14,
          );
        }
      }
    }
  }

  private updatePursuitUnits(dt: number, colliderGrid: ColliderSpatialGrid) {
    const player = this.actorPositions[this.activeId];
    const wanted = computeWantedLevel(this.crimeScore);
    const disguised = isPlayerDisguisedInFactionVehicle(
      this.activeVehicle?.kind ?? null,
      this.activeVehicle?.faction,
      this.disguiseCompromised,
    );

    for (let i = this.vehicles.length - 1; i >= 0; i--) {
      const v = this.vehicles[i];
      if (v.hp <= 0 || v.driver !== 'pursuit') continue;

      const isAlly = v.pursuitFaction === 'player_nation' || v.faction === 'player_nation';
      const isRegionalEnemy = Boolean(
        v.nationId && v.nationId !== 'tsukuba' && v.nationId !== 'arcadia' && !isAlly,
      );
      const isDictEnemy =
        !isRegionalEnemy && (v.pursuitFaction === 'dictatorship' || v.faction === 'dictatorship');

      // Tsukuba pursuit units despawn only when wanted == 0 AND not at war
      if (!isAlly && !isDictEnemy && !isRegionalEnemy && wanted <= 0 && !this.warActive) {
        this.scene.remove(v.model.group);
        this.vehicles.splice(i, 1);
        continue;
      }
      if (isDictEnemy && !this.dictatorshipAlerted && !this.warActive && Math.hypot(player.x - v.x, player.z - v.z) > 420) {
        this.scene.remove(v.model.group);
        this.vehicles.splice(i, 1);
        continue;
      }
      if (isRegionalEnemy && v.nationId) {
        const regAlerted =
          this.nationWar.isEnemyNation(v.nationId) || this.alertedRegionalNations.has(v.nationId);
        const regConquered = this.nationWar.getState(v.nationId).conquered;
        if (regConquered || (!regAlerted && Math.hypot(player.x - v.x, player.z - v.z) > 520)) {
          this.scene.remove(v.model.group);
          this.vehicles.splice(i, 1);
          continue;
        }
      }

      if (v.model.mainRotor) {
        v.model.mainRotor.rotation.y += dt * (v.kind === 'jmsdf_ship' || v.kind === 'battleship' ? 3 : 24);
      }
      if (v.model.tailRotor) v.model.tailRotor.rotation.x += dt * 30;
      if (v.model.lightBar) {
        const flash = Math.floor(performance.now() / 150) % 2 === 0;
        (v.model.lightBar.material as THREE.MeshStandardMaterial).emissive.setHex(
          flash ? 0xef4444 : 0x3b82f6,
        );
      }

      // Determine target position & target entity
      let tx = player.x;
      let ty = player.y;
      let tz = player.z;
      let targetVehicle: VehicleEntity | null = null;
      let targetNpc: NpcActor | null = null;
      let attackingPlayer = false;

      if (isAlly) {
        const branch: MilitaryBranch =
          v.kind === 'fighter_jet' || v.kind === 'bomber' || v.kind === 'helicopter'
            ? 'air'
            : v.kind === 'battleship' || v.kind === 'jmsdf_ship' || v.kind === 'aircraft_carrier'
              ? 'navy'
              : 'army';
        const assign = this.nationWar.getBranchAssignments()[branch];
        const enemyFaction = getEnemyFactionForPlayerSide(this.controlledSide);

        if (assign.mode === 'escort_player') {
          let bestD = 190;
          for (const tv of this.vehicles) {
            if (tv === v || tv.hp <= 0 || tv === this.activeVehicle || tv.faction === 'player_nation') continue;
            const isHostile =
              tv.faction === enemyFaction ||
              (tv.nationId ? this.nationWar.isEnemyNation(tv.nationId) : false);
            if (!isHostile) continue;
            const d = Math.hypot(tv.x - player.x, tv.z - player.z);
            if (d < bestD) {
              bestD = d;
              targetVehicle = tv;
            }
          }
          for (const tn of this.combatActiveNpcs) {
            if (tn.hp <= 0 || tn.faction === 'player_nation') continue;
            const isHostile =
              tn.faction === enemyFaction ||
              (tn.nationId ? this.nationWar.isEnemyNation(tn.nationId) : false);
            if (!isHostile) continue;
            const d = Math.hypot(tn.x - player.x, tn.z - player.z);
            if (d < bestD) {
              bestD = d;
              targetVehicle = null;
              targetNpc = tn;
            }
          }
          if (targetVehicle) {
            tx = targetVehicle.x;
            ty = targetVehicle.y;
            tz = targetVehicle.z;
          } else if (targetNpc) {
            tx = targetNpc.x;
            ty = targetNpc.y;
            tz = targetNpc.z;
          } else {
            tx = v.kind === 'battleship' || v.kind === 'jmsdf_ship' ? THREE.MathUtils.clamp(player.x, 1250, 2850) : player.x + 18;
            ty = player.y;
            tz = player.z + 18;
          }
        } else if (assign.mode === 'defend_nation') {
          const defDef = getNationDef(assign.nationId);
          let bestD = defDef.landRadius + 320;
          for (const tv of this.vehicles) {
            if (tv === v || tv.hp <= 0 || tv === this.activeVehicle || tv.faction === 'player_nation') continue;
            const isHostile =
              tv.faction === enemyFaction ||
              (tv.nationId ? this.nationWar.isEnemyNation(tv.nationId) : false);
            if (!isHostile) continue;
            const d = Math.hypot(tv.x - defDef.centerX, tv.z - defDef.centerZ);
            if (d < bestD) {
              bestD = d;
              targetVehicle = tv;
            }
          }
          for (const tn of this.combatActiveNpcs) {
            if (tn.hp <= 0 || tn.faction === 'player_nation') continue;
            const isHostile =
              tn.faction === enemyFaction ||
              (tn.nationId ? this.nationWar.isEnemyNation(tn.nationId) : false);
            if (!isHostile) continue;
            const d = Math.hypot(tn.x - defDef.centerX, tn.z - defDef.centerZ);
            if (d < bestD) {
              bestD = d;
              targetVehicle = null;
              targetNpc = tn;
            }
          }
          if (targetVehicle) {
            tx = targetVehicle.x;
            ty = targetVehicle.y;
            tz = targetVehicle.z;
          } else if (targetNpc) {
            tx = targetNpc.x;
            ty = targetNpc.y;
            tz = targetNpc.z;
          } else {
            const t = performance.now() * 0.0005;
            if (branch === 'navy') {
              const hdx = defDef.harborX - defDef.centerX;
              const hdz = defDef.harborZ - defDef.centerZ;
              const hlen = Math.hypot(hdx, hdz) || 1;
              tx = defDef.centerX + (hdx / hlen) * (defDef.landRadius + 220) + Math.cos(t) * 60;
              tz = defDef.centerZ + (hdz / hlen) * (defDef.landRadius + 220) + Math.sin(t) * 60;
              ty = 0.05;
            } else {
              tx = defDef.centerX + Math.cos(t) * 180;
              ty = 2.4;
              tz = defDef.centerZ + Math.sin(t) * 240;
            }
          }
        } else {
          const atkDef = getNationDef(assign.nationId);
          let bestD = Infinity;
          for (const tv of this.vehicles) {
            if (tv === v || tv.hp <= 0 || tv === this.activeVehicle || tv.faction === 'player_nation') continue;
            const matchesTarget =
              tv.nationId === assign.nationId ||
              (assign.nationId === 'arcadia' && tv.faction === 'dictatorship') ||
              (assign.nationId === 'tsukuba' && tv.faction === 'tsukuba') ||
              (tv.nationId ? this.nationWar.isEnemyNation(tv.nationId) : false);
            if (!matchesTarget) continue;
            const d = Math.hypot(tv.x - v.x, tv.z - v.z);
            if (d < bestD) {
              bestD = d;
              targetVehicle = tv;
            }
          }
          for (const tn of this.combatActiveNpcs) {
            if (tn.hp <= 0 || tn.faction === 'player_nation') continue;
            const matchesTarget =
              tn.nationId === assign.nationId ||
              (assign.nationId === 'arcadia' && tn.faction === 'dictatorship') ||
              (assign.nationId === 'tsukuba' && tn.faction === 'tsukuba') ||
              (tn.nationId ? this.nationWar.isEnemyNation(tn.nationId) : false);
            if (!matchesTarget) continue;
            const d = Math.hypot(tn.x - v.x, tn.z - v.z);
            if (d < bestD) {
              bestD = d;
              targetVehicle = null;
              targetNpc = tn;
            }
          }
          if (targetVehicle) {
            tx = targetVehicle.x;
            ty = targetVehicle.y;
            tz = targetVehicle.z;
          } else if (targetNpc) {
            tx = targetNpc.x;
            ty = targetNpc.y;
            tz = targetNpc.z;
          } else {
            const t = performance.now() * 0.0005;
            if (branch === 'navy') {
              const hdx = atkDef.harborX - atkDef.centerX;
              const hdz = atkDef.harborZ - atkDef.centerZ;
              const hlen = Math.hypot(hdx, hdz) || 1;
              tx = atkDef.centerX + (hdx / hlen) * (atkDef.landRadius + 240);
              tz = atkDef.centerZ + (hdz / hlen) * (atkDef.landRadius + 240);
              ty = 0.05;
            } else {
              tx = atkDef.centerX;
              ty = 0;
              tz = atkDef.centerZ + Math.sin(t) * 260;
            }
          }
        }
      } else if (isRegionalEnemy && v.nationId) {
        const playerBiome = getBiomeAt(player.x, player.z);
        const playerNation = findAnyNationAt(player.x, player.z);
        const onOtherSafeTerritory =
          playerBiome === 'island' ||
          (playerNation !== null && playerNation.id !== v.nationId);
        const regDisguised = Boolean(
          this.activeVehicle && this.activeVehicle.nationId === v.nationId && !this.disguiseCompromised,
        );
        const isCivVeh = isPeacefulCivilianVisit(
          this.activeVehicle?.kind ?? null,
          this.activeVehicle?.faction,
          this.arrivedByCivilianCraft,
          this.civilianPeaceViolated,
        );
        const regAlerted =
          this.nationWar.isEnemyNation(v.nationId) || this.alertedRegionalNations.has(v.nationId);
        attackingPlayer =
          !onOtherSafeTerritory &&
          !regDisguised &&
          !this.nationWar.getState(v.nationId).conquered &&
          shouldAttackOnNationVisit(
            this.nationWar.isEnemyNation(v.nationId),
            this.alertedRegionalNations.has(v.nationId),
            isCivVeh,
          ) &&
          regAlerted;
        let bestD = attackingPlayer ? Math.hypot(player.x - v.x, player.z - v.z) : Infinity;
        for (const tv of this.vehicles) {
          if (tv === v || tv.hp <= 0 || tv.faction !== 'player_nation' || tv === this.activeVehicle) continue;
          const d = Math.hypot(tv.x - v.x, tv.z - v.z);
          if (d < bestD) {
            bestD = d;
            targetVehicle = tv;
            attackingPlayer = false;
          }
        }
        if (targetVehicle) {
          tx = targetVehicle.x;
          ty = targetVehicle.y;
          tz = targetVehicle.z;
        } else if (!attackingPlayer) {
          const homeDef = getNationDef(v.nationId);
          tx = homeDef.centerX;
          tz = homeDef.centerZ;
          ty = 0;
        }
      } else if (isDictEnemy) {
        const playerBiome = getBiomeAt(player.x, player.z);
        const playerNation = findAnyNationAt(player.x, player.z);
        const isCivVeh = isPeacefulCivilianVisit(
          this.activeVehicle?.kind ?? null,
          this.activeVehicle?.faction,
          this.arrivedByCivilianCraft,
          this.civilianPeaceViolated,
        );
        const onIslandOrNeutral =
          playerBiome === 'island' ||
          (playerNation !== null &&
            playerNation.id !== 'arcadia' &&
            !(this.warActive && playerNation.id === 'tsukuba') &&
            !this.nationWar.isEnemyNation(playerNation.id));
        attackingPlayer =
          !onIslandOrNeutral &&
          !this.dictatorDefeated &&
          !isCivVeh &&
          (this.warActive || this.dictatorshipAlerted);
        // Check Tsukuba / JSDF enemy forces too during war
        if (this.warActive) {
          let bestD = attackingPlayer ? Math.hypot(player.x - v.x, player.z - v.z) : Infinity;
          for (const tv of this.vehicles) {
            if (
              tv === v ||
              tv.hp <= 0 ||
              (tv.faction !== 'tsukuba' && !(this.controlledSide === 'tsukuba' && tv.faction === 'player_nation'))
            ) {
              continue;
            }
            const d = Math.hypot(tv.x - v.x, tv.z - v.z);
            if (d < bestD) {
              bestD = d;
              targetVehicle = tv;
              attackingPlayer = false;
            }
          }
          if (targetVehicle) {
            tx = targetVehicle.x;
            ty = targetVehicle.y;
            tz = targetVehicle.z;
          }
        }
        if (!attackingPlayer && !targetVehicle) {
          tx = 3750;
          ty = 0;
          tz = 0;
        }
      } else {
        // Tsukuba police / JSDF / JMSDF
        if (this.warActive) {
          // Fight Dictatorship / Player Nation forces first if closer than player
          let bestD = disguised || wanted <= 0 ? Infinity : Math.hypot(player.x - v.x, player.z - v.z);
          attackingPlayer = !disguised && wanted > 0;
          for (const ev of this.vehicles) {
            if (ev === v || ev.hp <= 0 || (ev.faction !== 'dictatorship' && ev.faction !== 'player_nation')) continue;
            const d = Math.hypot(ev.x - v.x, ev.z - v.z);
            if (d < bestD) {
              bestD = d;
              targetVehicle = ev;
              attackingPlayer = false;
            }
          }
          if (targetVehicle) {
            tx = targetVehicle.x;
            ty = targetVehicle.y;
            tz = targetVehicle.z;
          }
        } else {
          attackingPlayer = !disguised && wanted > 0;
        }
      }

      const dx = tx - v.x;
      const dz = tz - v.z;
      const dist = Math.hypot(dx, dz) || 1;
      const targetYaw = Math.atan2(-dx, -dz);

      if (v.kind === 'fighter_jet' || v.kind === 'bomber') {
        let diff = targetYaw - v.yaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        const turnRate = v.kind === 'bomber' ? BOMBER_SPECS.aiTurnRate : 1.45;
        v.yaw += Math.sign(diff) * Math.min(Math.abs(diff), turnRate * dt);
        const jetSpd = v.kind === 'bomber' ? BOMBER_SPECS.aiSpeed : 68;
        v.x += -Math.sin(v.yaw) * jetSpd * dt;
        v.z += -Math.cos(v.yaw) * jetSpd * dt;
        v.y = Math.max(getTerrainHeight(v.x, v.z) + (v.kind === 'bomber' ? 76 : 58), v.kind === 'bomber' ? 86 : 68);
        if (v.model.afterburner) v.model.afterburner.visible = true;

        v.shootCooldown = (v.shootCooldown ?? 1.5) - dt;
        if (v.kind === 'bomber') {
          if (
            v.shootCooldown <= 0 &&
            dist < BOMBER_SPECS.aiDropRange &&
            (attackingPlayer || targetVehicle || targetNpc)
          ) {
            v.shootCooldown = BOMBER_SPECS.aiDropInterval;
            this.dropBomb(v.x, v.y - 2, v.z, v.yaw, jetSpd * 0.55, v.faction, false);
          }
        } else if (v.shootCooldown <= 0 && dist < 140) {
          v.shootCooldown = 1.6;
          if (targetVehicle) {
            this.spawnTracer(v.x, v.y - 1, v.z, targetVehicle.x, targetVehicle.y + 1.5, targetVehicle.z, 0xf97316);
            this.damageVehicle(targetVehicle, 18, false);
          } else if (targetNpc) {
            this.spawnTracer(v.x, v.y - 1, v.z, targetNpc.x, targetNpc.y + 1.1, targetNpc.z, 0xf97316);
            this.damageNpc(targetNpc, 28, false);
          } else if (attackingPlayer) {
            this.spawnTracer(v.x, v.y - 1, v.z, player.x, player.y + 1, player.z, 0xf97316);
            this.applyDamageToPlayerOrVehicle(8, v.faction);
          }
        }
      } else if (v.kind === 'helicopter') {
        v.yaw = targetYaw;
        const heliSpd = dist > 38 ? 26 : 9;
        if (dist > 26) {
          v.x += (dx / dist) * heliSpd * dt;
          v.z += (dz / dist) * heliSpd * dt;
        }
        v.y = Math.max(getTerrainHeight(v.x, v.z) + 28, ty + 24);
        v.shootCooldown = (v.shootCooldown ?? 1.2) - dt;
        if (v.shootCooldown <= 0 && dist < 115) {
          v.shootCooldown = 1.15;
          if (targetVehicle) {
            this.spawnTracer(v.x, v.y - 1, v.z, targetVehicle.x, targetVehicle.y + 1.4, targetVehicle.z, 0xfbbf24);
            this.damageVehicle(targetVehicle, 14, false);
          } else if (targetNpc) {
            this.spawnTracer(v.x, v.y - 1, v.z, targetNpc.x, targetNpc.y + 1.1, targetNpc.z, 0xfbbf24);
            this.damageNpc(targetNpc, 24, false);
          } else if (attackingPlayer) {
            this.spawnTracer(v.x, v.y - 1, v.z, player.x, player.y + 1.1, player.z, 0xfbbf24);
            this.applyDamageToPlayerOrVehicle(6, v.faction);
          }
        }
      } else if (v.kind === 'jmsdf_ship' || v.kind === 'battleship') {
        v.yaw = targetYaw;
        const shipSpd = v.kind === 'battleship' ? 16 : 20;
        if (dist > 60 && isWaterAt(v.x + (dx / dist) * shipSpd * dt, v.z + (dz / dist) * shipSpd * dt)) {
          v.x += (dx / dist) * shipSpd * dt;
          v.z += (dz / dist) * shipSpd * dt;
        }
        v.y = 0.05;
        v.shootCooldown = (v.shootCooldown ?? 1.4) - dt;
        if (v.shootCooldown <= 0 && dist < 290 && (attackingPlayer || targetVehicle || targetNpc)) {
          v.shootCooldown = v.kind === 'battleship' ? 1.75 : 1.45;
          const isPlayerAllied = v.faction === 'player_nation';
          const shellHumanDmg =
            v.kind === 'battleship'
              ? attackingPlayer && !isPlayerAllied
                ? BATTLESHIP_CANNON_SPECS.aiPlayerTargetHumanDamage
                : BATTLESHIP_CANNON_SPECS.shellHumanDamage
              : 24;
          const shellVehDmg =
            v.kind === 'battleship' ? BATTLESHIP_CANNON_SPECS.shellVehicleDamage : 40;
          const shellRad =
            v.kind === 'battleship'
              ? isPlayerAllied
                ? BATTLESHIP_CANNON_SPECS.shellRadius
                : BATTLESHIP_CANNON_SPECS.aiWarRadius
              : 18;
          this.fireNavalShell(
            v.x,
            v.y + 3.8,
            v.z,
            tx,
            ty + 1.2,
            tz,
            v.faction,
            false,
            shellHumanDmg,
            shellVehDmg,
            shellRad,
          );
        }
      } else {
        // Ground Police / JSDF / Desert Buggy / Nation Army Pursuit Vehicle
        v.yaw = targetYaw;
        const carSpd = v.pursuitFaction === 'jsdf' || v.pursuitFaction === 'player_nation' ? 23 : 21;
        if (dist > 18 && !isWaterAt(tx, tz)) {
          const res = resolveCircleVsGrid(
            v.x + (dx / dist) * carSpd * dt,
            v.z + (dz / dist) * carSpd * dt,
            2.1,
            colliderGrid,
            this._nearbyColliders,
            WORLD_HALF_EXTENT,
          );
          if (!isWaterAt(res.x, res.z)) {
            v.x = res.x;
            v.z = res.z;
          }
        }
        v.y = getTerrainHeight(v.x, v.z);
        v.shootCooldown = (v.shootCooldown ?? 1.0) - dt;
        if (v.shootCooldown <= 0 && dist < 64 && ty < getTerrainHeight(tx, tz) + 16) {
          v.shootCooldown = 1.05;
          if (targetVehicle) {
            this.spawnTracer(v.x, v.y + 1.4, v.z, targetVehicle.x, targetVehicle.y + 1.2, targetVehicle.z, 0xfbbf24);
            this.damageVehicle(targetVehicle, 10, false);
          } else if (targetNpc) {
            this.spawnTracer(v.x, v.y + 1.4, v.z, targetNpc.x, targetNpc.y + 1.1, targetNpc.z, 0xfbbf24);
            this.damageNpc(targetNpc, 18, false);
          } else if (attackingPlayer) {
            this.spawnTracer(v.x, v.y + 1.4, v.z, player.x, player.y + 1.2, player.z, 0xfbbf24);
            this.applyDamageToPlayerOrVehicle(5, v.faction);
          }
        }
      }

      v.model.group.position.set(v.x, v.y, v.z);
      v.model.group.rotation.set(0, v.yaw, 0);
    }
  }

  private updateSingleNpc(
    npc: NpcActor,
    dt: number,
    colliderGrid: ColliderSpatialGrid,
    player: { x: number; y: number; z: number },
    wanted: number,
    disguised: boolean,
    isCivVeh: boolean,
  ) {
    if (npc.hitFlash > 0) {
      npc.hitFlash -= dt;
      if (npc.hitFlash <= 0 && npc.model) {
        (npc.model.torso.material as THREE.MeshStandardMaterial).emissive.setHex(0x000000);
      }
    }

    const dx = player.x - npc.x;
    const dz = player.z - npc.z;
    const distToPlayer = Math.hypot(dx, dz);
    const isAllyTroop = npc.faction === 'player_nation';

    const isHostilePolice =
      npc.role === 'police' && npc.faction === 'tsukuba' && wanted > 0 && !disguised && distToPlayer < 160;
    const isHostileJsdf =
      (npc.role === 'jsdf' || npc.role === 'jsdf_commander') &&
      npc.faction === 'tsukuba' &&
      this.controlledSide !== 'tsukuba' &&
      !disguised &&
      !isCivVeh &&
      (wanted >= (npc.role === 'jsdf_commander' ? 1 : 3) ||
        (this.gameMode !== 'story' && getBiomeAt(player.x, player.z) === 'airbase' && distToPlayer < 260));
    const isHostileDictator =
      (npc.role === 'dictator' || (npc.role === 'dictator_soldier' && npc.faction === 'dictatorship')) &&
      !this.dictatorDefeated &&
      !isCivVeh &&
      (this.warActive || (this.dictatorshipAlerted && distToPlayer < 160));
    const regDisguised = Boolean(
      npc.nationId && this.activeVehicle && this.activeVehicle.nationId === npc.nationId && !this.disguiseCompromised,
    );
    const isHostileRegional =
      (npc.role === 'regional_soldier' || npc.role === 'nation_commander') &&
      npc.faction !== 'player_nation' &&
      !(npc.nationId && this.nationWar.getState(npc.nationId).conquered) &&
      !regDisguised &&
      Boolean(
        npc.nationId &&
          shouldAttackOnNationVisit(
            this.nationWar.isEnemyNation(npc.nationId),
            this.alertedRegionalNations.has(npc.nationId),
            isCivVeh,
          ),
      ) &&
      distToPlayer < 160;
    const curMission = this.questManager.getCurrentMission();
    const isHostileStoryGuard = Boolean(
      this.gameMode === 'story' &&
        npc.storyGuardMissionId &&
        npc.storyGuardMissionId === curMission.id &&
        distToPlayer < 165,
    );

    if (isHostilePolice || isHostileJsdf || isHostileDictator || isHostileRegional || isHostileStoryGuard) {
      npc.yaw = Math.atan2(-dx, -dz);
      if (distToPlayer > 14) {
        const spd =
          npc.role === 'dictator' || npc.role === 'jsdf_commander' || npc.role === 'nation_commander'
            ? 7.2
            : npc.role === 'jsdf' || npc.role === 'dictator_soldier' || npc.role === 'regional_soldier'
              ? 6.6
              : 5.8;
        const res = resolveCircleVsGrid(
          npc.x + (dx / distToPlayer) * spd * dt,
          npc.z + (dz / distToPlayer) * spd * dt,
          0.48,
          colliderGrid,
          this._nearbyColliders,
          WORLD_HALF_EXTENT,
        );
        if (!isWaterAt(res.x, res.z)) {
          npc.x = res.x;
          npc.z = res.z;
          this.updateNpcSpatialCell(npc);
        }
        npc.walkPhase += dt * spd * 1.4;
      }
      npc.shootCooldown -= dt;
      if (npc.shootCooldown <= 0 && distToPlayer < 62 && player.y < getTerrainHeight(player.x, player.z) + 16) {
        npc.shootCooldown =
          npc.role === 'dictator' || npc.role === 'jsdf_commander' || npc.role === 'nation_commander'
            ? 0.42
            : npc.role === 'jsdf' || npc.role === 'dictator_soldier' || npc.role === 'regional_soldier'
              ? 0.58
              : 0.85;
        this.spawnTracer(
          npc.x,
          npc.y + 1.35,
          npc.z,
          player.x,
          player.y + 1.2,
          player.z,
          npc.role === 'dictator' ? 0xfacc15 : npc.role === 'jsdf_commander' ? 0x4ade80 : 0xfbbf24,
        );
        const dmg =
          npc.role === 'dictator' || npc.role === 'jsdf_commander' || npc.role === 'nation_commander'
            ? 12
            : npc.role === 'jsdf' || npc.role === 'dictator_soldier' || npc.role === 'regional_soldier'
              ? 8
              : 5;
        this.applyDamageToPlayerOrVehicle(dmg, npc.faction);
      }
    } else if (isAllyTroop) {
      const armyAssign = this.nationWar.getBranchAssignments().army;
      const enemyFaction = getEnemyFactionForPlayerSide(this.controlledSide);
      let targetEnemy: NpcActor | null = null;
      let bestEnemyD = 95;
      for (const tn of this.combatActiveNpcs) {
        if (tn.hp <= 0 || tn.faction === 'player_nation') continue;
        const isTargetNation =
          (tn.nationId && this.nationWar.isEnemyNation(tn.nationId)) ||
          (armyAssign.mode === 'attack_nation' && tn.nationId === armyAssign.nationId);
        const isCombatant =
          tn.faction === enemyFaction
            ? enemyFaction === 'tsukuba'
              ? tn.role === 'police' || tn.role === 'jsdf' || tn.role === 'jsdf_commander'
              : tn.role === 'dictator_soldier' || tn.role === 'dictator'
            : isTargetNation && (tn.role === 'regional_soldier' || tn.role === 'nation_commander' || tn.role === 'dictator_soldier' || tn.role === 'dictator');
        if (!isCombatant) continue;
        const d = Math.hypot(tn.x - npc.x, tn.z - npc.z);
        if (d < bestEnemyD) {
          bestEnemyD = d;
          targetEnemy = tn;
        }
      }
      if (targetEnemy) {
        const ex = targetEnemy.x - npc.x;
        const ez = targetEnemy.z - npc.z;
        const ed = Math.hypot(ex, ez) || 1;
        npc.yaw = Math.atan2(-ex, -ez);
        if (ed > 18) {
          const res = resolveCircleVsGrid(
            npc.x + (ex / ed) * 6.4 * dt,
            npc.z + (ez / ed) * 6.4 * dt,
            0.46,
            colliderGrid,
            this._nearbyColliders,
            WORLD_HALF_EXTENT,
          );
          if (!isWaterAt(res.x, res.z)) {
            npc.x = res.x;
            npc.z = res.z;
            this.updateNpcSpatialCell(npc);
          }
          npc.walkPhase += dt * 9.0;
        }
        npc.shootCooldown -= dt;
        if (npc.shootCooldown <= 0 && ed < 55) {
          npc.shootCooldown = 0.65;
          this.spawnTracer(npc.x, npc.y + 1.35, npc.z, targetEnemy.x, targetEnemy.y + 1.2, targetEnemy.z, 0x38bdf8);
          this.damageNpc(targetEnemy, 18, false);
        }
      } else if (armyAssign.mode === 'escort_player' && !this.insideBuilding.active && !isWaterAt(player.x, player.z)) {
        if (distToPlayer > 10 && distToPlayer < 260) {
          npc.yaw = Math.atan2(-dx, -dz);
          const res = resolveCircleVsGrid(
            npc.x + (dx / (distToPlayer || 1)) * 7.2 * dt,
            npc.z + (dz / (distToPlayer || 1)) * 7.2 * dt,
            0.46,
            colliderGrid,
            this._nearbyColliders,
            WORLD_HALF_EXTENT,
          );
          if (!isWaterAt(res.x, res.z)) {
            npc.x = res.x;
            npc.z = res.z;
            this.updateNpcSpatialCell(npc);
          }
          npc.walkPhase += dt * 9.5;
        }
      } else if (
        armyAssign.mode === 'attack_nation' ||
        armyAssign.mode === 'defend_nation'
      ) {
        const destDef = getNationDef(armyAssign.nationId);
        const tx = destDef.centerX - npc.x;
        const tz = destDef.centerZ - npc.z;
        const td = Math.hypot(tx, tz) || 1;
        if (td > 35 && td < destDef.landRadius) {
          npc.yaw = Math.atan2(-tx, -tz);
          const res = resolveCircleVsGrid(
            npc.x + (tx / td) * 5.8 * dt,
            npc.z + (tz / td) * 5.8 * dt,
            0.46,
            colliderGrid,
            this._nearbyColliders,
            WORLD_HALF_EXTENT,
          );
          if (!isWaterAt(res.x, res.z)) {
            npc.x = res.x;
            npc.z = res.z;
            this.updateNpcSpatialCell(npc);
          }
          npc.walkPhase += dt * 8.0;
        }
      } else {
        npc.wanderTimer -= dt;
        if (npc.wanderTimer <= 0) {
          npc.wanderTimer = 2 + Math.random() * 4;
          const hd = Math.hypot(npc.homeX - npc.x, npc.homeZ - npc.z);
          npc.yaw = hd > 45 ? Math.atan2(-(npc.homeX - npc.x), -(npc.homeZ - npc.z)) : npc.yaw + (Math.random() - 0.5) * 2.2;
        }
        const nx = npc.x - Math.sin(npc.yaw) * 2.6 * dt;
        const nz = npc.z - Math.cos(npc.yaw) * 2.6 * dt;
        const res = resolveCircleVsGrid(nx, nz, 0.45, colliderGrid, this._nearbyColliders, WORLD_HALF_EXTENT);
        if (res.collided || isWaterAt(res.x, res.z)) npc.yaw += Math.PI * 0.75;
        else {
          npc.x = res.x;
          npc.z = res.z;
          this.updateNpcSpatialCell(npc);
        }
        npc.walkPhase += dt * 4.2;
      }
    } else {
      npc.wanderTimer -= dt;
      if (npc.wanderTimer <= 0) {
        npc.wanderTimer = 2 + Math.random() * 4;
        const hd = Math.hypot(npc.homeX - npc.x, npc.homeZ - npc.z);
        npc.yaw =
          hd > 55
            ? Math.atan2(-(npc.homeX - npc.x), -(npc.homeZ - npc.z))
            : npc.yaw + (Math.random() - 0.5) * 2.4;
      }
      const spd = npc.role === 'civilian' || npc.role === 'dictator_citizen' || npc.role === 'regional_citizen' ? 2.1 : 2.6;
      const nx = npc.x - Math.sin(npc.yaw) * spd * dt;
      const nz = npc.z - Math.cos(npc.yaw) * spd * dt;
      const res = resolveCircleVsGrid(nx, nz, 0.45, colliderGrid, this._nearbyColliders, WORLD_HALF_EXTENT);
      if (res.collided || isWaterAt(res.x, res.z)) {
        npc.yaw += Math.PI * 0.75;
      } else {
        npc.x = res.x;
        npc.z = res.z;
        this.updateNpcSpatialCell(npc);
      }
      npc.walkPhase += dt * spd * 1.6;
    }

    const inInterior =
      this.insideBuilding.active && Math.hypot(npc.x - INTERIOR_ORIGIN_X, npc.z - INTERIOR_ORIGIN_Z) < 40;
    npc.y = inInterior ? 0 : getTerrainHeight(npc.x, npc.z);
    if (npc.model) {
      const swing = Math.sin(npc.walkPhase) * 0.5;
      npc.model.leftLeg.rotation.x = swing;
      npc.model.rightLeg.rotation.x = -swing;
      npc.model.group.position.set(npc.x, npc.y, npc.z);
      npc.model.group.rotation.y = npc.yaw;
    }
  }

  private updateNpcs(dt: number, colliderGrid: ColliderSpatialGrid) {
    const player = this.actorPositions[this.activeId];
    const wanted = computeWantedLevel(this.crimeScore);
    const disguised = isPlayerDisguisedInFactionVehicle(
      this.activeVehicle?.kind ?? null,
      this.activeVehicle?.faction,
      this.disguiseCompromised,
    );
    const isCivVeh = isPeacefulCivilianVisit(
      this.activeVehicle?.kind ?? null,
      this.activeVehicle?.faction,
      this.arrivedByCivilianCraft,
      this.civilianPeaceViolated,
    );

    const nearby = this.queryNearbyNpcs(player.x, player.z, 340, this._nearbyNpcScratch);
    for (let i = 0; i < nearby.length; i++) {
      const npc = nearby[i];
      if (npc.hp <= 0) continue;
      if (Math.hypot(player.x - npc.x, player.z - npc.z) > 340) continue;
      this.updateSingleNpc(npc, dt, colliderGrid, player, wanted, disguised, isCivVeh);
    }

    // Distant player coalition troops still advance/engage on frontlines
    for (let i = 0; i < this.combatActiveNpcs.length; i++) {
      const npc = this.combatActiveNpcs[i];
      if (npc.hp <= 0 || npc.faction !== 'player_nation') continue;
      if (Math.hypot(player.x - npc.x, player.z - npc.z) <= 340) continue;
      this.updateSingleNpc(npc, dt, colliderGrid, player, wanted, disguised, isCivVeh);
    }
  }

  private updateWildlife(dt: number, colliderGrid: ColliderSpatialGrid) {
    const player = this.actorPositions[this.activeId];
    const playerInWater = !this.insideBuilding.active && isWaterAt(player.x, player.z) && !this.activeVehicle;
    const maxCullSq = 320 * 320;

    for (const w of this.wildlife) {
      if (w.hp <= 0) continue;
      const dx = player.x - w.x;
      const dz = player.z - w.z;
      const distSq = dx * dx + dz * dz;
      if (distSq > maxCullSq) {
        w.model.group.visible = false;
        continue;
      }
      w.model.group.visible = true;

      if (w.attackCooldown > 0) w.attackCooldown -= dt;
      if (w.hitFlash > 0) w.hitFlash -= dt;

      const dist = Math.sqrt(distSq) || 1;

      const canWildlifeAmbush = getModeRules(this.gameMode).aggressiveWildlifeEnabled;

      if (w.species === 'shark') {
        const chasing = canWildlifeAmbush && playerInWater && dist < 78;
        if (chasing) {
          w.yaw = Math.atan2(-dx, -dz);
          const spd = 10.5;
          const nx = w.x + (dx / dist) * spd * dt;
          const nz = w.z + (dz / dist) * spd * dt;
          if (isWaterAt(nx, nz)) {
            w.x = nx;
            w.z = nz;
          }
          if (dist < 3.4 && w.attackCooldown <= 0) {
            w.attackCooldown = 1.25;
            this.cameraShake = 0.45;
            soundFX.playHit();
            this.showToast('ホオジロザメに襲われた！高速船か陸地へ逃げろ！');
            this.applyDamageToPlayerOrVehicle(18, 'neutral');
          }
        } else {
          w.wanderTimer -= dt;
          if (w.wanderTimer <= 0) {
            w.wanderTimer = 2 + Math.random() * 4;
            w.yaw += (Math.random() - 0.5) * 1.6;
          }
          const nx = w.x - Math.sin(w.yaw) * 4.5 * dt;
          const nz = w.z - Math.cos(w.yaw) * 4.5 * dt;
          if (isWaterAt(nx, nz) && Math.abs(nx) < WORLD_HALF_EXTENT - 40 && Math.abs(nz) < WORLD_HALF_EXTENT - 40) {
            w.x = nx;
            w.z = nz;
          } else {
            w.yaw += Math.PI * 0.85;
          }
        }
        w.walkPhase += dt * (chasing ? 12 : 5);
        w.y = -0.15 + Math.sin(w.walkPhase * 0.4) * 0.06;
        if (w.model.limbs[0]) w.model.limbs[0].rotation.y = Math.sin(w.walkPhase) * 0.45;
      } else if (w.species === 'fish') {
        w.walkPhase += dt * 7;
        w.yaw += dt * 0.45;
        const nx = w.x - Math.sin(w.yaw) * 2.6 * dt;
        const nz = w.z - Math.cos(w.yaw) * 2.6 * dt;
        if (isWaterAt(nx, nz)) {
          w.x = nx;
          w.z = nz;
        } else {
          w.yaw += Math.PI * 0.7;
        }
        w.y = -0.65 + Math.sin(w.walkPhase * 0.5) * 0.12;
        if (w.model.limbs[0]) w.model.limbs[0].rotation.y = Math.sin(w.walkPhase) * 0.5;
      } else {
        // Land wildlife: Desert Camels & Island/Forest Bears/Boars/Deer/Foxes/Rabbits
        const charging = canWildlifeAmbush && w.aggressive && !this.activeVehicle && dist < 18 && !isWaterAt(player.x, player.z);
        const fleeing = !w.aggressive && dist < 14;
        let spd = 2.4;

        if (charging) {
          w.yaw = Math.atan2(-dx, -dz);
          spd = w.species === 'bear' ? 7.2 : 6.4;
          if (dist < 2.4 && w.attackCooldown <= 0) {
            w.attackCooldown = 1.4;
            this.cameraShake = 0.35;
            soundFX.playHit();
            this.showToast(`${w.name} に突撃された！`);
            this.applyDamageToPlayerOrVehicle(w.species === 'bear' ? 14 : 9, 'neutral');
          }
        } else if (fleeing) {
          w.yaw = Math.atan2(dx, dz);
          spd = w.species === 'camel' ? 4.8 : 6.5;
        } else {
          w.wanderTimer -= dt;
          if (w.wanderTimer <= 0) {
            w.wanderTimer = 2.5 + Math.random() * 4;
            const hd = Math.hypot(w.homeX - w.x, w.homeZ - w.z);
            w.yaw = hd > 45 ? Math.atan2(-(w.homeX - w.x), -(w.homeZ - w.z)) : w.yaw + (Math.random() - 0.5) * 2.2;
          }
        }

        const nx = w.x - Math.sin(w.yaw) * spd * dt;
        const nz = w.z - Math.cos(w.yaw) * spd * dt;
        const res = resolveCircleVsGrid(nx, nz, 0.55, colliderGrid, this._nearbyColliders, WORLD_HALF_EXTENT);
        if (!isWaterAt(res.x, res.z) && !res.collided) {
          w.x = res.x;
          w.z = res.z;
        } else {
          w.yaw += Math.PI * 0.75;
        }
        w.y = getTerrainHeight(w.x, w.z);
        w.walkPhase += dt * spd * 1.6;
        const legSwing = Math.sin(w.walkPhase) * 0.55;
        w.model.limbs.forEach((limb, idx) => {
          limb.rotation.x = idx % 2 === 0 ? legSwing : -legSwing;
        });
      }

      w.model.group.position.set(w.x, w.y, w.z);
      w.model.group.rotation.y = w.yaw;
    }
  }

  private fillAimCandidates(
    px: number,
    pz: number,
    range: number,
    wanted: number,
  ): AimTargetCandidate[] {
    const out = this._aimCandidates;
    out.length = 0;

    const curMission = this.questManager.getCurrentMission();
    const nearNpcs = this.queryNearbyNpcs(px, pz, range + 10, this._nearbyNpcScratch);
    for (let i = 0; i < nearNpcs.length; i++) {
      const n = nearNpcs[i];
      if (n.hp <= 0 || n.faction === 'player_nation') continue;
      if (Math.abs(n.x - px) > range + 10 || Math.abs(n.z - pz) > range + 10) continue;
      out.push({
        id: n.id,
        name: n.name,
        x: n.x,
        y: n.y,
        z: n.z,
        isHostile:
          (this.gameMode === 'story' &&
            Boolean(n.storyGuardMissionId && n.storyGuardMissionId === curMission.id)) ||
          n.role === 'dictator' ||
          n.role === 'nation_commander' ||
          (n.role === 'dictator_soldier' && n.faction === 'dictatorship') ||
          (n.role === 'regional_soldier' &&
            Boolean(
              n.nationId &&
                (this.nationWar.isEnemyNation(n.nationId) || this.alertedRegionalNations.has(n.nationId)),
            )) ||
          (n.role === 'police' && wanted > 0) ||
          ((n.role === 'jsdf' || n.role === 'jsdf_commander') &&
            n.faction === 'tsukuba' &&
            this.controlledSide !== 'tsukuba'),
        hp: n.hp,
      });
    }

    for (let i = 0; i < this.wildlife.length; i++) {
      const w = this.wildlife[i];
      if (w.hp <= 0 || w.species === 'fish') continue;
      if (Math.abs(w.x - px) > range + 10 || Math.abs(w.z - pz) > range + 10) continue;
      out.push({
        id: w.id,
        name: w.name,
        x: w.x,
        y: w.y,
        z: w.z,
        isHostile: w.aggressive,
        hp: w.hp,
      });
    }

    for (let i = 0; i < this.vehicles.length; i++) {
      const v = this.vehicles[i];
      if (v.hp <= 0 || v === this.activeVehicle || v.faction === 'player_nation') continue;
      if (Math.abs(v.x - px) > range + 16 || Math.abs(v.z - pz) > range + 16) continue;
      out.push({
        id: v.id,
        name: v.name,
        x: v.x,
        y: v.y + 1.2,
        z: v.z,
        isHostile:
          v.driver === 'pursuit' ||
          v.faction === 'dictatorship' ||
          Boolean(v.nationId && this.alertedRegionalNations.has(v.nationId)) ||
          (v.faction === 'tsukuba' && (wanted > 0 || (this.warActive && this.controlledSide !== 'tsukuba'))),
        hp: v.hp,
      });
    }

    return out;
  }

  private updateCombatAndAutoAim(dt: number) {
    this.fireCooldown = Math.max(0, this.fireCooldown - dt);
    if (this.activeArena?.kind === 'cover_shootout') {
      this.handleCoverShootoutCombat(dt);
      return;
    }
    if (this.activeArena) {
      this.autoAimRing.visible = false;
      return;
    }
    const player = this.actorPositions[this.activeId];
    const prof = this.protagonists[this.activeId];
    const wDef = WEAPONS[this.equippedWeapon];

    const camFwdX = -Math.sin(this.cameraYaw);
    const camFwdZ = -Math.cos(this.cameraYaw);
    const wanted = computeWantedLevel(this.crimeScore);
    const aimRange =
      this.activeVehicle?.kind === 'battleship'
        ? BATTLESHIP_CANNON_SPECS.aimRange
        : this.activeVehicle
          ? Math.max(wDef.range, 165)
          : wDef.range;

    const candidates = this.fillAimCandidates(player.x, player.z, aimRange, wanted);

    const locked = findAutoAimTarget(
      player.x,
      player.z,
      camFwdX,
      camFwdZ,
      candidates,
      aimRange,
    );

    const firingNow = this.isFiring || this.keys.has('Space');
    const showAutoAimLock =
      locked && (firingNow || locked.isHostile || wanted > 0);

    if (showAutoAimLock && locked) {
      this.autoAimRing.visible = true;
      this.autoAimRing.position.set(locked.x, Math.max(0.06, locked.y + 0.08), locked.z);
    } else {
      this.autoAimRing.visible = false;
    }

    const vKind = this.activeVehicle?.kind;
    const isHeavyCannon = vKind === 'battleship' || vKind === 'jmsdf_ship';
    const isBomber = vKind === 'bomber';
    const interval = isBomber
      ? BOMBER_SPECS.playerDropInterval
      : vKind === 'battleship'
        ? BATTLESHIP_CANNON_SPECS.playerFireInterval
        : isHeavyCannon
          ? 0.68
          : prof.isTransformed
            ? wDef.fireInterval * 0.65
            : wDef.fireInterval;

    if (firingNow && this.fireCooldown <= 0) {
      this.fireCooldown = interval;
      this.civilianPeaceViolated = true;
      this.arrivedByCivilianCraft = false;
      if (
        !this.dictatorDefeated &&
        (getBiomeAt(player.x, player.z) === 'dictator_base' || this.insideBuilding.facility?.kind === 'dictator_palace')
      ) {
        this.triggerDictatorshipAlert();
      }
      const intrudedReg = findIntrudedRegionalBase(player.x, player.z);
      if (intrudedReg) {
        if (this.activeVehicle?.nationId === intrudedReg.id) {
          this.disguiseCompromised = true;
        }
        this.triggerRegionalNationAlert(intrudedReg.id, 'attack');
      }

      // 1. Strategic Bomber: Drop explosive gravity bombs!
      if (isBomber && this.activeVehicle) {
        soundFX.playShot(true);
        this.cameraShake = Math.max(this.cameraShake, 0.14);
        this.dropBomb(
          this.activeVehicle.x,
          this.activeVehicle.y - 1.2,
          this.activeVehicle.z,
          this.activeVehicle.yaw,
          Math.max(18, Math.abs(this.activeVehicle.speed)),
          this.playerOwnsNation ? 'player_nation' : this.activeVehicle.faction,
          true,
        );
        return;
      }

      // 2. Battleship / JMSDF Patrol Ship: Fire explosive naval shells!
      if (isHeavyCannon && this.activeVehicle) {
        soundFX.playShot(true);
        this.cameraShake = Math.max(this.cameraShake, vKind === 'battleship' ? 0.34 : 0.18);
        const fallbackDist = vKind === 'battleship' ? 240 : 150;
        const tx = locked ? locked.x : player.x + camFwdX * fallbackDist;
        const tz = locked ? locked.z : player.z + camFwdZ * fallbackDist;
        const ty = locked ? locked.y + 0.8 : Math.max(0, getTerrainHeight(tx, tz));
        this.fireNavalShell(
          this.activeVehicle.x,
          this.activeVehicle.y + 4.4,
          this.activeVehicle.z,
          tx,
          ty,
          tz,
          this.playerOwnsNation ? 'player_nation' : this.activeVehicle.faction,
          true,
          vKind === 'battleship' ? BATTLESHIP_CANNON_SPECS.shellHumanDamage : 85,
          vKind === 'battleship' ? BATTLESHIP_CANNON_SPECS.shellVehicleDamage : 120,
          vKind === 'battleship' ? BATTLESHIP_CANNON_SPECS.shellRadius : 22,
        );
        return;
      }

      // 3. On-foot OR any other vehicle (Cars, Desert Buggies, Speedboats, Jets, Helis, Carrier):
      // Melee knife slash when equipped on foot, otherwise equipped firearm + auto-aim!
      if (!this.activeVehicle && this.equippedWeapon === 'knife') {
        this.meleeSlashTimer = 0.24;
        this.cameraShake = Math.max(this.cameraShake, 0.08);
        const rX = Math.cos(this.cameraYaw);
        const rZ = -Math.sin(this.cameraYaw);
        this.spawnTracer(
          player.x - rX * 0.5 + camFwdX * 1.1,
          player.y + 1.25,
          player.z - rZ * 0.5 + camFwdZ * 1.1,
          player.x + rX * 0.65 + camFwdX * 1.65,
          player.y + 0.95,
          player.z + rZ * 0.65 + camFwdZ * 1.65,
          0xe2e8f0,
        );
        if (locked && Math.hypot(locked.x - player.x, locked.z - player.z) <= wDef.range + 0.4) {
          player.yaw = Math.atan2(-(locked.x - player.x), -(locked.z - player.z));
          const meleeDmg = wDef.damage * (prof.isTransformed ? 1.5 : 1.0);
          soundFX.playHit();
          const targetNpc = this.npcs.find((n) => n.id === locked.id);
          if (targetNpc) {
            this.damageNpc(targetNpc, meleeDmg, true);
          } else {
            const targetWild = this.wildlife.find((w) => w.id === locked.id);
            if (targetWild) this.damageWildlife(targetWild, meleeDmg);
          }
        } else {
          soundFX.playShot(false);
        }
        return;
      }

      if (!this.activeVehicle && this.ammo[this.equippedWeapon] <= 0 && this.equippedWeapon !== 'pistol') {
        this.equippedWeapon = 'pistol';
      } else if (!this.activeVehicle && this.equippedWeapon !== 'pistol') {
        this.ammo[this.equippedWeapon]--;
      }

      const isAirGun = vKind === 'fighter_jet' || vKind === 'helicopter';
      soundFX.playShot(isAirGun || wDef.slotType === 'heavy');
      this.cameraShake = Math.max(this.cameraShake, 0.09);

      const muzzleY = this.activeVehicle ? this.activeVehicle.y + 1.6 : player.y + 1.4;
      const colorHex = isAirGun ? 0xf97316 : parseInt(wDef.color.slice(1), 16);

      if (locked) {
        if (!this.activeVehicle) {
          player.yaw = Math.atan2(-(locked.x - player.x), -(locked.z - player.z));
        }
        this.spawnTracer(
          player.x,
          muzzleY,
          player.z,
          locked.x,
          locked.y + 0.85,
          locked.z,
          colorHex,
        );
        const baseDmg = isAirGun ? 42 : wDef.damage * (prof.isTransformed ? 1.5 : 1.0);
        const targetNpc = this.npcs.find((n) => n.id === locked.id);
        if (targetNpc) {
          this.damageNpc(targetNpc, baseDmg, true);
        } else {
          const targetVeh = this.vehicles.find((v) => v.id === locked.id);
          if (targetVeh) {
            this.damageVehicle(targetVeh, baseDmg * 1.35, true);
          } else {
            const targetWild = this.wildlife.find((w) => w.id === locked.id);
            if (targetWild) this.damageWildlife(targetWild, baseDmg);
          }
        }
      } else {
        const endX = player.x + camFwdX * aimRange;
        const endZ = player.z + camFwdZ * aimRange;
        this.spawnTracer(player.x, muzzleY, player.z, endX, muzzleY, endZ, colorHex);
      }
    }
  }

  private applyDamageToPlayerOrVehicle(amount: number, sourceFaction: FactionId) {
    if (this.screen !== 'playing' || amount <= 0) return;

    // While riding any vehicle with durability > 0, the vehicle absorbs ALL damage!
    if (this.activeVehicle && this.activeVehicle.hp > 0) {
      this.activeVehicle.hp = Math.max(0, this.activeVehicle.hp - amount);
      this.cameraShake = Math.max(this.cameraShake, 0.16);
      soundFX.playHit();
      if (this.activeVehicle.hp <= 0) {
        this.destroyPlayerVehicle(sourceFaction);
      }
      return;
    }

    const prof = this.protagonists[this.activeId];
    const scaled = amount * (prof.isTransformed ? 0.5 : 1.0);
    prof.hp = Math.max(0, prof.hp - scaled);
    if (prof.hp <= 0) {
      this.setScreen('gameover');
    }
  }

  private destroyPlayerVehicle(_sourceFaction: FactionId) {
    const v = this.activeVehicle;
    if (!v) return;
    const vx = v.x;
    const vy = v.y;
    const vz = v.z;

    this.activeVehicle = null;
    this.aircraftBoost = false;
    this.disguiseCompromised = false;
    this.arrivedByCivilianCraft = false;
    this.applyExplosion(vx, Math.max(0.5, vy + 1), vz, 9, 0, 'neutral', false);
    this.scene.remove(v.model.group);
    const idx = this.vehicles.indexOf(v);
    if (idx !== -1) this.vehicles.splice(idx, 1);

    const pState = this.actorPositions[this.activeId];
    pState.x = vx + 2.8;
    pState.z = vz + 2.8;
    pState.y = Math.max(0, getTerrainHeight(pState.x, pState.z));
    this.actorModels[this.activeId].group.visible = true;
    const partnerId = this.activeId === 'kotaro' ? 'yuri' : 'kotaro';
    this.actorModels[partnerId].group.visible = true;
    this.actorPositions[partnerId] = { ...pState, x: pState.x + 1.4 };

    this.showToast(`${v.name} が大破した！緊急脱出！`);
    this.emitHud();
  }

  private damageVehicle(v: VehicleEntity, amount: number, fromPlayer: boolean) {
    if (v.hp <= 0) return;
    if (v === this.activeVehicle) {
      this.applyDamageToPlayerOrVehicle(amount, fromPlayer ? 'neutral' : v.faction);
      return;
    }
    v.hp = Math.max(0, v.hp - amount);

    if (fromPlayer) {
      this.civilianPeaceViolated = true;
      this.arrivedByCivilianCraft = false;
      if (v.faction === 'tsukuba') {
        this.disguiseCompromised = true;
        this.addCrime(18, true, true);
      }
      if (
        v.nationId &&
        v.nationId !== 'tsukuba' &&
        v.nationId !== 'arcadia' &&
        !this.nationWar.isFriendlyNation(v.nationId)
      ) {
        this.disguiseCompromised = true;
        this.triggerRegionalNationAlert(v.nationId, 'attack');
        if (this.playerOwnsNation && !this.nationWar.isEnemyNation(v.nationId)) {
          const res = this.nationWar.declareWarAgainst(v.nationId);
          if (res.ok) {
            this.warActive = true;
            this.syncNationFactions();
            this.showToast(res.message);
          }
        }
      }
      if (shouldAlertDictatorship(v.faction, this.dictatorDefeated, v.nationId)) {
        this.triggerDictatorshipAlert();
      }
      if (
        !this.warActive &&
        this.playerOwnsNation &&
        v.faction === 'dictatorship' &&
        (!v.nationId || v.nationId === 'arcadia') &&
        shouldTriggerAutoWar(
          this.autoWarEnabled,
          this.activeVehicle?.kind ?? null,
          this.activeVehicle?.faction,
          v.faction,
          this.playerOwnsNation,
        )
      ) {
        this.warActive = true;
        this.nationWar.declareWarAgainst('arcadia');
        this.syncNationFactions();
        this.showToast('開戦！つくば車両での攻撃により両国が全面戦争に突入！');
      }
    }

    if (v.hp <= 0) {
      this.stats.kills++;
      this.applyExplosion(v.x, Math.max(0.5, v.y + 1.2), v.z, 11, 25, fromPlayer ? 'player_nation' : 'neutral', fromPlayer);
      this.scene.remove(v.model.group);
      const idx = this.vehicles.indexOf(v);
      if (idx !== -1) this.vehicles.splice(idx, 1);
      if (fromPlayer) {
        this.spawnLootDrop(v.x, v.z, v.faction === 'dictatorship' ? 'dictator_soldier' : 'jsdf');
        this.showToast(`${v.name} を撃破！`);
        this.emitHud();
      }
    }
  }

  private fireNavalShell(
    x: number,
    y: number,
    z: number,
    tx: number,
    ty: number,
    tz: number,
    ownerFaction: FactionId,
    fromPlayer: boolean,
    damage: number,
    vehicleDamage = Math.round(damage * 1.4),
    radius = 22,
  ) {
    const dx = tx - x;
    const dy = ty - y;
    const dz = tz - z;
    const horiz = Math.hypot(dx, dz) || 1;
    const speed = radius >= 45 ? 165 : 135;
    const flightTime = Math.min(2.3, Math.max(0.22, horiz / speed));
    const vx = dx / flightTime;
    const vz = dz / flightTime;
    const gravity = 28;
    const vy = (dy + 0.5 * gravity * flightTime * flightTime) / flightTime;

    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(radius >= 45 ? 1.15 : 0.68, 10, 10),
      new THREE.MeshBasicMaterial({ color: fromPlayer ? 0x38bdf8 : 0xf97316 }),
    );
    mesh.position.set(x, y, z);
    this.scene.add(mesh);

    this.projectiles.push({
      kind: 'shell',
      x,
      y,
      z,
      vx,
      vy,
      vz,
      damage,
      vehicleDamage,
      radius,
      ownerFaction,
      fromPlayer,
      life: 4.5,
      mesh,
    });
  }

  private dropBomb(
    x: number,
    y: number,
    z: number,
    yaw: number,
    forwardSpeed: number,
    ownerFaction: FactionId,
    fromPlayer: boolean,
  ) {
    const mesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.45, 0.58, 1.9, 8),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, emissive: 0xef4444, emissiveIntensity: 0.55 }),
    );
    mesh.position.set(x, y, z);
    this.scene.add(mesh);

    this.projectiles.push({
      kind: 'bomb',
      x,
      y,
      z,
      vx: -Math.sin(yaw) * forwardSpeed,
      vy: -6,
      vz: -Math.cos(yaw) * forwardSpeed,
      damage: BOMBER_SPECS.bombHumanDamage,
      vehicleDamage: BOMBER_SPECS.bombVehicleDamage,
      radius: BOMBER_SPECS.bombRadius,
      ownerFaction,
      fromPlayer,
      life: 6.5,
      mesh,
    });
  }

  private applyExplosion(
    x: number,
    y: number,
    z: number,
    radius: number,
    damage: number,
    ownerFaction: FactionId,
    fromPlayer: boolean,
    vehicleDamage?: number,
  ) {
    soundFX.playShot(true);
    this.cameraShake = Math.max(this.cameraShake, radius >= 65 ? 0.92 : radius >= 40 ? 0.72 : 0.48);

    const flashMesh = new THREE.Mesh(
      new THREE.SphereGeometry(Math.max(2, radius * 0.46), 16, 16),
      new THREE.MeshBasicMaterial({ color: radius >= 65 ? 0xfbbf24 : 0xf97316, transparent: true, opacity: 0.88 }),
    );
    flashMesh.position.set(x, y, z);
    this.scene.add(flashMesh);
    const flashDuration = radius >= 65 ? 0.72 : radius >= 40 ? 0.58 : 0.42;
    this.explosionFlashes.push({ mesh: flashMesh, life: flashDuration, maxLife: flashDuration });

    if (damage <= 0) return;

    const player = this.actorPositions[this.activeId];
    if (
      !fromPlayer &&
      ownerFaction !== 'player_nation' &&
      Math.hypot(player.x - x, player.z - z) <= radius &&
      Math.abs(player.y - y) < radius * 1.2
    ) {
      this.applyDamageToPlayerOrVehicle(damage, ownerFaction);
    }

    const nearExplNpcs = this.queryNearbyNpcs(x, z, radius + 6, this._nearbyNpcScratch);
    for (let i = 0; i < nearExplNpcs.length; i++) {
      const n = nearExplNpcs[i];
      if (n.hp <= 0) continue;
      if (n.faction === ownerFaction && !fromPlayer) continue;
      if (fromPlayer && n.faction === 'player_nation') continue;
      if (Math.hypot(n.x - x, n.z - z) <= radius) {
        this.damageNpc(n, damage, fromPlayer);
      }
    }

    for (const w of this.wildlife) {
      if (w.hp <= 0 || w.species === 'fish') continue;
      if (Math.hypot(w.x - x, w.z - z) <= radius) {
        this.damageWildlife(w, damage);
      }
    }

    const vehDmg = vehicleDamage ?? (radius >= 40 ? BOMBER_SPECS.bombVehicleDamage : damage * 0.9);
    for (let i = this.vehicles.length - 1; i >= 0; i--) {
      const v = this.vehicles[i];
      if (v.hp <= 0 || v === this.activeVehicle) continue;
      if (v.faction === ownerFaction && !fromPlayer) continue;
      if (fromPlayer && v.faction === 'player_nation') continue;
      if (Math.hypot(v.x - x, v.z - z) <= radius + 4 && Math.abs(v.y - y) < radius + 6) {
        this.damageVehicle(v, vehDmg, fromPlayer);
      }
    }
  }

  private updateProjectilesAndExplosions(dt: number) {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.life -= dt;
      p.vy -= 28 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.mesh.position.set(p.x, p.y, p.z);

      const groundY = Math.max(0, getTerrainHeight(p.x, p.z));
      if (p.y <= groundY || p.life <= 0) {
        this.scene.remove(p.mesh);
        p.mesh.geometry.dispose();
        (p.mesh.material as THREE.Material).dispose();
        this.projectiles.splice(i, 1);
        this.applyExplosion(
          p.x,
          groundY + 0.5,
          p.z,
          p.radius,
          p.damage,
          p.ownerFaction,
          p.fromPlayer,
          p.vehicleDamage,
        );
      }
    }

    for (let i = this.explosionFlashes.length - 1; i >= 0; i--) {
      const e = this.explosionFlashes[i];
      e.life -= dt;
      const t = 1 - Math.max(0, e.life) / e.maxLife;
      e.mesh.scale.setScalar(1 + t * 1.9);
      (e.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.85 * (1 - t));
      if (e.life <= 0) {
        this.scene.remove(e.mesh);
        e.mesh.geometry.dispose();
        (e.mesh.material as THREE.Material).dispose();
        this.explosionFlashes.splice(i, 1);
      }
    }
  }

  private updateVehicleDamageVisuals() {
    for (const v of this.vehicles) {
      if (v.hp <= 0 || !v.model.group.visible) continue;
      const ratio = v.hp / Math.max(1, v.maxHp);
      const isDamaged = ratio < 0.7;
      if (!isDamaged && !v.model.group.userData.wasDamaged) continue;
      v.model.group.userData.wasDamaged = isDamaged;

      if (v.model.damageSmoke) {
        v.model.damageSmoke.visible = isDamaged;
      }
      if (v.model.damageFlame) {
        v.model.damageFlame.visible = ratio < 0.35;
        if (v.model.damageFlame.visible) {
          v.model.damageFlame.scale.setScalar(0.85 + Math.sin(performance.now() * 0.025) * 0.22);
        }
      }
      if (v.model.hullMeshes) {
        const darkFactor = isDamaged ? 0.35 + ratio * 0.65 : 1.0;
        for (const m of v.model.hullMeshes) {
          const mat = m.material as THREE.MeshStandardMaterial;
          if (!mat.userData.origColorHex) {
            mat.userData.origColorHex = mat.color.getHex();
          }
          mat.color.setHex(mat.userData.origColorHex).multiplyScalar(darkFactor);
        }
      }
    }
  }

  private updateWarCombat(dt: number) {
    if (!this.warActive) return;
    this.warCombatTimer -= dt;
    if (this.warCombatTimer > 0) return;
    this.warCombatTimer = 0.75;

    // Pair nearby opposing NPCs (Tsukuba + JSDF allies vs Dictatorship + Empire allies) into active firefights
    const tsukubaSideTroops: NpcActor[] = [];
    const dictSideTroops: NpcActor[] = [];
    for (let i = 0; i < this.combatActiveNpcs.length; i++) {
      const n = this.combatActiveNpcs[i];
      if (n.hp <= 0) continue;
      if (
        (n.faction === 'tsukuba' && (n.role === 'police' || n.role === 'jsdf' || n.role === 'jsdf_commander')) ||
        (this.controlledSide === 'tsukuba' && n.faction === 'player_nation')
      ) {
        tsukubaSideTroops.push(n);
      } else if (
        (n.faction === 'dictatorship' && (n.role === 'dictator_soldier' || n.role === 'dictator')) ||
        (this.controlledSide === 'dictatorship' && n.faction === 'player_nation')
      ) {
        dictSideTroops.push(n);
      }
    }

    const limit = Math.min(dictSideTroops.length, 12);
    for (let i = 0; i < limit; i++) {
      const imp = dictSideTroops[i];
      let best: NpcActor | null = null;
      let bestD = 95;
      for (const tsu of tsukubaSideTroops) {
        const d = Math.hypot(tsu.x - imp.x, tsu.z - imp.z);
        if (d < bestD) {
          bestD = d;
          best = tsu;
        }
      }
      if (best) {
        this.spawnTracer(imp.x, imp.y + 1.3, imp.z, best.x, best.y + 1.2, best.z, 0x38bdf8);
        this.damageNpc(best, 16, false);
        this.spawnTracer(best.x, best.y + 1.3, best.z, imp.x, imp.y + 1.2, imp.z, 0xef4444);
        this.damageNpc(imp, 12, false);
      }
    }
  }

  private damageWildlife(w: WildlifeActor, amount: number) {
    if (w.hp <= 0) return;
    w.hp -= amount;
    w.hitFlash = 0.08;
    soundFX.playHit();
    if (w.hp <= 0) {
      this.stats.kills++;
      this.scene.remove(w.model.group);
      this.spawnLootDrop(w.x, w.z, w.aggressive ? 'police' : 'civilian');
      this.showToast(`${w.name} を討伐！`);
      this.emitHud();
    }
  }

  private damageNpc(npc: NpcActor, amount: number, fromPlayer = true) {
    if (npc.hp <= 0) return;
    npc.hp -= amount;
    npc.hitFlash = 0.08;
    if (npc.model) {
      (npc.model.torso.material as THREE.MeshStandardMaterial).emissive.setHex(0xffffff);
    }
    soundFX.playHit();

    if (fromPlayer) {
      this.civilianPeaceViolated = true;
      this.arrivedByCivilianCraft = false;
      if (npc.faction === 'tsukuba' && (npc.role === 'police' || npc.role === 'jsdf' || npc.role === 'jsdf_commander')) {
        this.disguiseCompromised = true;
      }
      if (
        getModeRules(this.gameMode).warTheaterEnabled &&
        npc.nationId &&
        npc.nationId !== 'tsukuba' &&
        npc.nationId !== 'arcadia' &&
        (npc.role === 'regional_soldier' || npc.role === 'nation_commander') &&
        !this.nationWar.isFriendlyNation(npc.nationId)
      ) {
        this.disguiseCompromised = true;
        this.triggerRegionalNationAlert(npc.nationId, 'attack');
        if (this.playerOwnsNation && !this.nationWar.isEnemyNation(npc.nationId) && npc.hp > 0) {
          const res = this.nationWar.declareWarAgainst(npc.nationId);
          if (res.ok) {
            this.warActive = true;
            this.syncNationFactions();
            this.showToast(res.message);
          }
        }
      }
      if (
        shouldAlertDictatorship(npc.faction, this.dictatorDefeated, npc.nationId) &&
        !(npc.role === 'dictator' && npc.hp <= 0)
      ) {
        this.triggerDictatorshipAlert();
      }
      if (
        getModeRules(this.gameMode).warTheaterEnabled &&
        !this.warActive &&
        this.playerOwnsNation &&
        npc.faction === 'dictatorship' &&
        (!npc.nationId || npc.nationId === 'arcadia') &&
        shouldTriggerAutoWar(
          this.autoWarEnabled,
          this.activeVehicle?.kind ?? null,
          this.activeVehicle?.faction,
          npc.faction,
          this.playerOwnsNation,
        )
      ) {
        this.warActive = true;
        this.nationWar.declareWarAgainst('arcadia');
        this.syncNationFactions();
        this.showToast('開戦！つくば車両での攻撃により、両国家が全面戦争に突入！');
        this.pushSnsPost(
          '国際軍事速報',
          '@global_defense',
          '【緊急速報】つくば市軍用車両による越境攻撃を確認！新帝国とつくば防衛軍が全面戦争へ！',
          '#国家戦争開戦',
        );
      }
    }

    if (npc.hp <= 0) {
      this.stats.kills++;
      this.hitstopTimer = 0.035;
      if (npc.model) this.scene.remove(npc.model.group);
      this.spawnLootDrop(npc.x, npc.z, npc.role);

      if (npc.role === 'jsdf_commander') {
        this.controlledSide = 'tsukuba';
        this.playerOwnsNation = true;
        this.crimeScore = 0;
        this.heat = { faceRecognized: false, outfitAlert: false, vehiclePlateKnown: false, witnesses: 0 };
        this.disguiseCompromised = false;
        this.sharedCash += 2000000;
        this.nationWar.conquerNation('tsukuba', true);
        // Convert JSDF soldiers & military hardware (Hyakuri Air Base + JMSDF Carrier/Battleships) to player command!
        for (const n of this.combatActiveNpcs) {
          if (n.hp > 0 && n.faction === 'tsukuba' && (n.role === 'jsdf' || n.role === 'jsdf_commander')) {
            n.faction = 'player_nation';
          }
        }
        for (const v of this.vehicles) {
          if (v.hp > 0 && v.faction === 'tsukuba' && v.kind !== 'police_car') {
            v.faction = 'player_nation';
            if (v.driver === 'pursuit') v.pursuitFaction = 'player_nation';
          }
        }
        soundFX.playMissionComplete();
        this.showToast('百里基地 自衛隊司令官を討伐！自衛隊（陸・海・空）の全権を掌握した！+¥2,000,000');
        this.pushSnsPost(
          '防衛省・百里基地 緊急広報',
          '@jsdf_command',
          '【司令部交代】百里基地司令官が倒され、新司令官が陸上・海上・航空自衛隊の指揮権を掌握しました！',
          '#自衛隊乗っ取り',
        );
        this.triggerQuestEvent('conquered_nation', { nationId: 'tsukuba' });
        this.syncMissionAutoCompletion();
        this.saveToSlot('autosave', true);
        this.emitHud();
        return;
      }

      if (npc.role === 'dictator') {
        const alreadyLeadsJsdf = this.controlledSide === 'tsukuba';
        this.dictatorDefeated = true;
        this.playerOwnsNation = true;
        if (!alreadyLeadsJsdf) {
          this.controlledSide = 'dictatorship';
        }
        this.dictatorshipAlerted = false;
        this.sharedCash += 2500000;
        this.nationWar.conquerNation('arcadia', !alreadyLeadsJsdf);
        // Convert Dictatorship forces & military hardware to the player's command!
        for (const n of this.combatActiveNpcs) {
          if (n.faction === 'dictatorship' && n.hp > 0) {
            n.faction = 'player_nation';
          }
        }
        for (const v of this.vehicles) {
          if (v.faction === 'dictatorship' && v.hp > 0) {
            v.faction = 'player_nation';
            if (v.driver === 'pursuit') v.pursuitFaction = 'player_nation';
          }
        }
        soundFX.playMissionComplete();
        this.showToast(
          alreadyLeadsJsdf
            ? '総統ブラッドを討伐！自衛隊が独裁国家を完全制圧・占拠した！+¥2,500,000'
            : '総統ブラッドを討伐！新帝国の全権（陸・海・空軍）を掌握した！+¥2,500,000',
        );
        this.pushSnsPost(
          '新帝国 国営放送',
          '@new_empire_tv',
          alreadyLeadsJsdf
            ? '【決着】自衛隊を率いた新司令官が総統ブラッドを討伐し、アルカディア帝国を完全制圧しました！'
            : '【歴史的クーデター】独裁者ブラッドが倒され、新政権が陸・海・空軍の統帥権を掌握しました！',
          '#新国家樹立',
        );
        this.triggerQuestEvent('defeated_dictator', { nationId: 'arcadia' });
        this.syncMissionAutoCompletion();
        this.saveToSlot('autosave', true);
        this.emitHud();
        return;
      }

      if (npc.role === 'nation_commander' && npc.nationId) {
        const def = getNationDef(npc.nationId);
        this.alertedRegionalNations.delete(npc.nationId);
        const msg = this.nationWar.conquerNation(npc.nationId, false);
        this.playerOwnsNation = true;
        this.sharedCash += 1500000;
        this.syncNationFactions();
        soundFX.playMissionComplete();
        this.showToast(`${msg}（戦況ダッシュボードから仲間編入・首都リスポーン設定可能）+¥1,500,000`);
        this.pushSnsPost(
          `${def.capitalName} 緊急広報`,
          `@${def.id}_gov`,
          `【降伏・占領】${def.leaderName}が倒され、${def.jpName}が降伏しました！`,
          '#国家占領',
        );
        this.triggerQuestEvent('conquered_nation', { nationId: npc.nationId });
        this.syncMissionAutoCompletion();
        this.saveToSlot('autosave', true);
        this.emitHud();
        return;
      }

      if (npc.faction === 'tsukuba' || npc.role === 'civilian') {
        const prevStars = computeWantedLevel(this.crimeScore);
        this.addCrime(npc.role === 'police' ? 45 : npc.role === 'jsdf' ? 55 : 22, true, true);
        if (computeWantedLevel(this.crimeScore) === prevStars) {
          this.showToast(`${npc.name} を撃破！アイテムをドロップ！`);
        }
      } else {
        this.showToast(`${npc.name} を撃破！アイテムをドロップ！`);
      }
      if (npc.role === 'police' || npc.role === 'jsdf') {
        this.triggerQuestEvent('police_defeated');
      }
      this.emitHud();
    }
  }

  private spawnTracer(
    x1: number,
    y1: number,
    z1: number,
    x2: number,
    y2: number,
    z2: number,
    colorHex: number,
  ) {
    this._v1.set(x1, y1, z1);
    this._v2.set(x2, y2, z2);
    const len = this._v1.distanceTo(this._v2);
    if (len < 0.2) return;
    const geo = new THREE.CylinderGeometry(0.04, 0.04, len, 5);
    geo.rotateX(Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({ color: colorHex });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.copy(this._v1).lerp(this._v2, 0.5);
    mesh.lookAt(this._v2);
    this.scene.add(mesh);
    this.tracers.push({ mesh, life: 0.09 });
  }

  private updateTracers(dt: number) {
    for (let i = this.tracers.length - 1; i >= 0; i--) {
      const t = this.tracers[i];
      t.life -= dt;
      if (t.life <= 0) {
        this.scene.remove(t.mesh);
        t.mesh.geometry.dispose();
        (t.mesh.material as THREE.Material).dispose();
        this.tracers.splice(i, 1);
      }
    }
  }

  private updatePickups(dt: number) {
    const player = this.actorPositions[this.activeId];
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const p = this.pickups[i];
      p.age += dt;
      p.mesh.rotation.y += dt * 2.5;
      const baseY = this.insideBuilding.active ? 0 : Math.max(0, getTerrainHeight(p.x, p.z));

      if (p.age < 0.45) {
        const bounce = Math.sin((p.age / 0.45) * Math.PI) * 1.15;
        p.mesh.position.set(p.x, baseY + bounce, p.z);
        continue;
      }

      p.mesh.position.y = baseY + Math.sin(p.age * 3.5) * 0.14;

      const dist = Math.hypot(p.x - player.x, p.z - player.z);
      if (dist < 4.5 && dist > 0.1 && Math.abs(player.y - baseY) < 4.5) {
        const pull = 7.5 * dt;
        p.x += ((player.x - p.x) / dist) * pull;
        p.z += ((player.z - p.z) / dist) * pull;
        p.mesh.position.x = p.x;
        p.mesh.position.z = p.z;
      }

      if (dist < 2.2 && Math.abs(player.y - baseY) < 4.5) {
        this.stats.lootCollected++;
        if (p.kind === 'cash') {
          this.sharedCash += p.value;
          soundFX.playPickup(true);
          this.showToast(`ドロップ回収: +¥${p.value.toLocaleString()}`);
        } else if (p.kind === 'ammo') {
          this.ammo.smg += p.value;
          this.ammo.assault_rifle += Math.round(p.value * 0.6);
          soundFX.playPickup(false);
          this.showToast(`弾薬ドロップ回収: +${p.value}発`);
        } else if (p.kind === 'medkit') {
          const prof = this.protagonists[this.activeId];
          prof.hp = Math.min(prof.maxHp, prof.hp + p.value);
          soundFX.playPickup(false);
          this.showToast(`救急パック回収: HP +${p.value}`);
        } else if (p.kind === 'weapon' && p.weaponId) {
          if (!this.carriedWeapons.includes(p.weaponId) && this.carriedWeapons.length < 5) {
            this.carriedWeapons.push(p.weaponId);
          }
          this.ammo[p.weaponId] += 45;
          this.equippedWeapon = p.weaponId;
          this.syncEquippedWeaponMesh();
          soundFX.playPickup(true);
          this.showToast(`武器ドロップ獲得: ${WEAPONS[p.weaponId].jpName}`);
        }
        this.scene.remove(p.mesh);
        this.pickups.splice(i, 1);
        this.emitHud();
      }
    }
  }

  private updateWantedReinforcements(dt: number) {
    const wanted = computeWantedLevel(this.crimeScore);
    const disguised = isPlayerDisguisedInFactionVehicle(
      this.activeVehicle?.kind ?? null,
      this.activeVehicle?.faction,
      this.disguiseCompromised,
    );
    if (wanted <= 0 || disguised) return;

    const player = this.actorPositions[this.activeId];
    const inOcean = isWaterAt(player.x, player.z);
    const inForeignNation = player.x > DICTATORSHIP_START_X - 150;
    const caps = getWantedResponseCaps(wanted);

    // 1. Foot Squads (Police + JSDF) — strictly scaled by wanted level & reduced swarm
    this.reinforceTimer -= dt;
    if (this.reinforceTimer <= 0) {
      this.reinforceTimer = caps.spawnInterval;
      const nearWanted = this.queryNearbyNpcs(player.x, player.z, 220, this._nearbyNpcScratch);
      let activeHostiles = 0;
      for (let i = 0; i < nearWanted.length; i++) {
        const n = nearWanted[i];
        if (n.hp > 0 && n.faction === 'tsukuba' && (n.role === 'police' || n.role === 'jsdf')) {
          activeHostiles++;
        }
      }
      if (activeHostiles < caps.maxFootHostiles && !inOcean && !inForeignNation) {
        const ang = Math.random() * Math.PI * 2;
        const sx = THREE.MathUtils.clamp(player.x + Math.cos(ang) * 46, -WORLD_HALF_EXTENT + 40, 1050);
        const sz = THREE.MathUtils.clamp(player.z + Math.sin(ang) * 46, -WORLD_HALF_EXTENT + 40, WORLD_HALF_EXTENT - 40);
        if (!isWaterAt(sx, sz)) {
          this.spawnNpc(
            wanted >= 3 ? 'jsdf' : 'police',
            'tsukuba',
            wanted >= 3 ? '自衛隊 増援部隊' : '茨城県警 機動隊',
            sx,
            sz,
          );
        }
      }
    }

    // 2. Pursuit Vehicles, Helicopters, Fighter Jets, & JMSDF Warships
    this.pursuitSpawnTimer -= dt;
    if (this.pursuitSpawnTimer <= 0) {
      this.pursuitSpawnTimer = caps.spawnInterval;
      const pursuers = this.vehicles.filter((v) => v.driver === 'pursuit' && v.faction === 'tsukuba');
      const groundCount = pursuers.filter(
        (v) => v.kind === 'police_car' || v.kind === 'sedan' || v.kind === 'desert_buggy',
      ).length;
      const heliCount = pursuers.filter((v) => v.kind === 'helicopter').length;
      const jetCount = pursuers.filter((v) => v.kind === 'fighter_jet').length;
      const shipCount = pursuers.filter((v) => v.kind === 'jmsdf_ship').length;

      // Ground Police / JSDF Pursuit Cars & Desert Buggies (also pursues into Western Desert!)
      if (!inOcean && !inForeignNation && groundCount < caps.maxGroundCars) {
        const ang = Math.random() * Math.PI * 2;
        const sx = THREE.MathUtils.clamp(player.x + Math.cos(ang) * 95, -WORLD_HALF_EXTENT + 60, 1040);
        const sz = THREE.MathUtils.clamp(player.z + Math.sin(ang) * 95, -WORLD_HALF_EXTENT + 60, WORLD_HALF_EXTENT - 60);
        if (!isWaterAt(sx, sz)) {
          const isDesert = sx < -1050;
          const isJsdf = wanted >= 3;
          const vKind: VehicleKind = isDesert ? 'desert_buggy' : isJsdf ? 'sedan' : 'police_car';
          this.spawnVehicle(
            vKind,
            isDesert
              ? isJsdf
                ? '自衛隊 砂漠偵察バギー'
                : '茨城県警 砂漠パトロール車'
              : isJsdf
                ? '自衛隊 追跡装甲車'
                : '茨城県警 追跡パトカー',
            isJsdf ? '防衛 追撃' : '警察 追撃',
            sx,
            sz,
            0,
            'pursuit',
            'x',
            1,
            isJsdf ? 0x3f4f32 : isDesert ? 0x1e3a8a : undefined,
            isJsdf ? 'jsdf' : 'police',
            undefined,
            'tsukuba',
          );
        }
      }

      // Pursuit Helicopters
      if (!inForeignNation && heliCount < caps.maxHelis) {
        const ang = Math.random() * Math.PI * 2;
        const sx = THREE.MathUtils.clamp(player.x + Math.cos(ang) * 140, -WORLD_HALF_EXTENT + 80, WORLD_HALF_EXTENT - 80);
        const sz = THREE.MathUtils.clamp(player.z + Math.sin(ang) * 140, -WORLD_HALF_EXTENT + 80, WORLD_HALF_EXTENT - 80);
        const isJsdf = wanted >= 4;
        this.spawnVehicle(
          'helicopter',
          isJsdf ? '自衛隊 追撃攻撃ヘリ' : '警察航空隊 追撃ヘリ',
          'HELI-PURSUIT',
          sx,
          sz,
          0,
          'pursuit',
          'x',
          1,
          isJsdf ? 0x365314 : 0x1e3a8a,
          isJsdf ? 'jsdf' : 'police',
          getTerrainHeight(sx, sz) + 32,
          'tsukuba',
        );
      }

      // JSDF Fighter Jet Interceptors
      if (!inForeignNation && jetCount < caps.maxJets) {
        const ang = Math.random() * Math.PI * 2;
        const sx = THREE.MathUtils.clamp(player.x + Math.cos(ang) * 260, -WORLD_HALF_EXTENT + 100, WORLD_HALF_EXTENT - 100);
        const sz = THREE.MathUtils.clamp(player.z + Math.sin(ang) * 260, -WORLD_HALF_EXTENT + 100, WORLD_HALF_EXTENT - 100);
        this.spawnVehicle(
          'fighter_jet',
          '航空自衛隊 追撃戦闘機',
          'JASDF-INT',
          sx,
          sz,
          0,
          'pursuit',
          'x',
          1,
          undefined,
          'jsdf',
          72,
          'tsukuba',
        );
      }

      // JMSDF Pursuit Patrol Ships when near/in Eastern Ocean
      if (player.x > 880 && player.x < DICTATORSHIP_START_X - 100 && shipCount < caps.maxShips) {
        const sx = THREE.MathUtils.clamp(player.x + 140, 1180, DICTATORSHIP_START_X - 180);
        const sz = THREE.MathUtils.clamp(player.z + (Math.random() - 0.5) * 180, -WORLD_HALF_EXTENT + 80, WORLD_HALF_EXTENT - 80);
        if (isWaterAt(sx, sz)) {
          this.spawnVehicle(
            'jmsdf_ship',
            '海上自衛隊 追撃哨戒艦',
            'JMSDF-追撃',
            sx,
            sz,
            0,
            'pursuit',
            'z',
            1,
            undefined,
            'jmsdf',
            0.05,
            'tsukuba',
          );
        }
      }
    }
  }

  private updateDictatorshipRetaliation(dt: number) {
    const player = this.actorPositions[this.activeId];
    const playerBiome = getBiomeAt(player.x, player.z);
    const playerNationId = findAnyNationAt(player.x, player.z)?.id ?? null;
    const caps = getDictatorshipResponseCaps(
      this.dictatorshipAlerted,
      this.dictatorDefeated,
      player.x,
      isWaterAt(player.x, player.z),
      playerBiome,
      playerNationId,
    );
    if (!caps.active) return;

    this.dictRetaliationTimer -= dt;
    if (this.dictRetaliationTimer > 0) return;
    this.dictRetaliationTimer = caps.spawnInterval;

    const pursuers = this.vehicles.filter(
      (v) => v.hp > 0 && v.driver === 'pursuit' && v.faction === 'dictatorship',
    );
    const jetCount = pursuers.filter((v) => v.kind === 'fighter_jet').length;
    const heliCount = pursuers.filter((v) => v.kind === 'helicopter').length;
    const bomberCount = pursuers.filter((v) => v.kind === 'bomber').length;
    const carCount = pursuers.filter(
      (v) => v.kind === 'desert_buggy' || v.kind === 'sedan' || v.kind === 'police_car',
    ).length;
    const shipCount = pursuers.filter((v) => v.kind === 'battleship').length;

    if (jetCount < caps.maxJets) {
      const ang = Math.random() * Math.PI * 2;
      const sx = THREE.MathUtils.clamp(player.x + Math.cos(ang) * 240, 2600, 5200);
      const sz = THREE.MathUtils.clamp(player.z + Math.sin(ang) * 240, -1650, 1650);
      this.spawnVehicle(
        'fighter_jet',
        '帝国空軍 迎撃戦闘機',
        'ARC-INT',
        sx,
        sz,
        0,
        'pursuit',
        'x',
        1,
        0x991b1b,
        'dictatorship',
        72,
        'dictatorship',
        'arcadia',
      );
    }

    if (heliCount < caps.maxHelis) {
      const ang = Math.random() * Math.PI * 2;
      const sx = THREE.MathUtils.clamp(player.x + Math.cos(ang) * 145, 2700, 5100);
      const sz = THREE.MathUtils.clamp(player.z + Math.sin(ang) * 145, -1600, 1600);
      this.spawnVehicle(
        'helicopter',
        '帝国軍 攻撃ヘリ',
        'ARC-HELI',
        sx,
        sz,
        0,
        'pursuit',
        'x',
        1,
        0x450a0a,
        'dictatorship',
        Math.max(0, getTerrainHeight(sx, sz)) + 30,
        'dictatorship',
        'arcadia',
      );
    }

    if (bomberCount < caps.maxBombers) {
      const ang = Math.random() * Math.PI * 2;
      const sx = THREE.MathUtils.clamp(player.x + Math.cos(ang) * 290, 2700, 5200);
      const sz = THREE.MathUtils.clamp(player.z + Math.sin(ang) * 290, -1650, 1650);
      this.spawnVehicle(
        'bomber',
        '帝国軍 報復爆撃機',
        'ARC-BMB',
        sx,
        sz,
        0,
        'pursuit',
        'x',
        1,
        0x27272a,
        'dictatorship',
        88,
        'dictatorship',
        'arcadia',
      );
    }

    if (carCount < caps.maxCombatCars) {
      const ang = Math.random() * Math.PI * 2;
      const sx = THREE.MathUtils.clamp(player.x + Math.cos(ang) * 85, 2950, 4650);
      const sz = THREE.MathUtils.clamp(player.z + Math.sin(ang) * 85, -1450, 1450);
      if (!isWaterAt(sx, sz)) {
        this.spawnVehicle(
          'desert_buggy',
          '帝国軍 迎撃装甲バギー',
          'ARC-ARM',
          sx,
          sz,
          0,
          'pursuit',
          'x',
          1,
          0x7f1d1d,
          'dictatorship',
          undefined,
          'dictatorship',
          'arcadia',
        );
      }
    }

    if (shipCount < caps.maxShips) {
      const sx = THREE.MathUtils.clamp(player.x + 170, 1850, 2880);
      const sz = THREE.MathUtils.clamp(player.z + (Math.random() - 0.5) * 180, -1450, 1450);
      if (isWaterAt(sx, sz)) {
        this.spawnVehicle(
          'battleship',
          '帝国海軍 迎撃戦艦',
          'ARC-BB',
          sx,
          sz,
          0,
          'pursuit',
          'z',
          1,
          undefined,
          'dictatorship',
          0.05,
          'dictatorship',
          'arcadia',
        );
      }
    }

    if (caps.maxSoldiers > 0 && !this.insideBuilding.active) {
      const nearDict = this.queryNearbyNpcs(player.x, player.z, 150, this._nearbyNpcScratch);
      let nearbySoldiers = 0;
      for (let i = 0; i < nearDict.length; i++) {
        const n = nearDict[i];
        if (
          n.hp > 0 &&
          n.faction === 'dictatorship' &&
          n.role === 'dictator_soldier' &&
          Math.hypot(n.x - player.x, n.z - player.z) < 140
        ) {
          nearbySoldiers++;
        }
      }
      if (nearbySoldiers < caps.maxSoldiers) {
        const ang = Math.random() * Math.PI * 2;
        const sx = THREE.MathUtils.clamp(player.x + Math.cos(ang) * 44, 2960, 4600);
        const sz = THREE.MathUtils.clamp(player.z + Math.sin(ang) * 44, -1450, 1450);
        if (!isWaterAt(sx, sz)) {
          this.spawnNpc('dictator_soldier', 'dictatorship', '帝国軍 緊急迎撃兵', sx, sz, 0x7f1d1d, 'arcadia');
        }
      }
    }
  }

  private checkBaseIntrusionAlerts() {
    if (this.insideBuilding.active) return;
    const player = this.actorPositions[this.activeId];
    const isCivVeh = isPeacefulCivilianVisit(
      this.activeVehicle?.kind ?? null,
      this.activeVehicle?.faction,
      this.arrivedByCivilianCraft,
      this.civilianPeaceViolated,
    );

    // 1. Tsukuba Hyakuri Air Base Intrusion Detection (matches Arcadia & Regional Nations)
    if (this.controlledSide !== 'tsukuba' && getBiomeAt(player.x, player.z) === 'airbase') {
      const disguised = isPlayerDisguisedInFactionVehicle(
        this.activeVehicle?.kind ?? null,
        this.activeVehicle?.faction,
        this.disguiseCompromised,
      );
      if (!isCivVeh && !disguised && player.y < getTerrainHeight(player.x, player.z) + 55) {
        if (computeWantedLevel(this.crimeScore) < 3) {
          this.crimeScore = Math.max(this.crimeScore, 260);
          soundFX.playSirenPulse();
          this.showToast('警告！百里基地（自衛隊軍事区域）への無断侵入を検知！自衛隊が迎撃開始！');
        }
      }
    }

    // 2. Arcadia Dictator Base Intrusion Detection
    if (!isCivVeh && !this.dictatorDefeated && !this.dictatorshipAlerted && getBiomeAt(player.x, player.z) === 'dictator_base') {
      if (player.y < getTerrainHeight(player.x, player.z) + 60) {
        this.triggerDictatorshipAlert();
      }
    }

    // 3. All 10 World Country Base & Naval Harbor Intrusion Detection (peaceful civilian vehicles excluded)
    const intruded = findIntrudedRegionalBase(player.x, player.z);
    if (intruded) {
      const regDisguised = Boolean(
        this.activeVehicle && this.activeVehicle.nationId === intruded.id && !this.disguiseCompromised,
      );
      const shouldAlert = shouldTriggerBaseIntrusionAlert(
        this.nationWar.isFriendlyNation(intruded.id),
        this.nationWar.getState(intruded.id).conquered,
        regDisguised,
        isCivVeh,
      );
      if (shouldAlert && player.y < Math.max(0, getTerrainHeight(intruded.baseX, intruded.baseZ)) + 65) {
        this.triggerRegionalNationAlert(intruded.id, 'intrusion');
      }
    }
  }

  private updateRegionalRetaliation(dt: number) {
    this.regionalRetaliationTimer -= dt;
    if (this.regionalRetaliationTimer > 0) return;
    this.regionalRetaliationTimer = 4.2;

    const player = this.actorPositions[this.activeId];
    const playerBiome = getBiomeAt(player.x, player.z);
    if (playerBiome === 'island') return;
    const playerNation = findAnyNationAt(player.x, player.z);

    for (const def of REGIONAL_NATION_DEFS) {
      if (this.nationWar.isFriendlyNation(def.id) || this.nationWar.getState(def.id).conquered) {
        this.alertedRegionalNations.delete(def.id);
        continue;
      }
      const isAlerted = this.alertedRegionalNations.has(def.id);
      const isAtWar = this.nationWar.isEnemyNation(def.id);
      if (!isAlerted && !isAtWar) continue;

      if (playerNation && playerNation.id !== def.id) continue;

      const distToNation = Math.hypot(player.x - def.centerX, player.z - def.centerZ);
      if (distToNation > def.landRadius + 450) continue;

      const pursuers = this.vehicles.filter(
        (v) => v.hp > 0 && v.driver === 'pursuit' && v.nationId === def.id && v.faction !== 'player_nation',
      );
      const jetCount = pursuers.filter((v) => v.kind === 'fighter_jet').length;
      const heliCount = pursuers.filter((v) => v.kind === 'helicopter').length;
      const carCount = pursuers.filter((v) => v.kind === 'desert_buggy').length;
      const shipCount = pursuers.filter((v) => v.kind === 'battleship').length;

      if (jetCount < 2) {
        const ang = Math.random() * Math.PI * 2;
        const sx = THREE.MathUtils.clamp(player.x + Math.cos(ang) * 240, def.centerX - def.landRadius - 200, def.centerX + def.landRadius + 200);
        const sz = THREE.MathUtils.clamp(player.z + Math.sin(ang) * 240, def.centerZ - def.landRadius - 200, def.centerZ + def.landRadius + 200);
        this.spawnVehicle(
          'fighter_jet',
          `${def.capitalName} 防空迎撃戦闘機`,
          `${def.id.toUpperCase()}-INT`,
          sx,
          sz,
          0,
          'pursuit',
          'x',
          1,
          def.colorHex,
          'dictatorship',
          74,
          'dictatorship',
          def.id,
        );
      }

      if (heliCount < 2) {
        const ang = Math.random() * Math.PI * 2;
        const sx = THREE.MathUtils.clamp(player.x + Math.cos(ang) * 140, def.centerX - def.landRadius - 120, def.centerX + def.landRadius + 120);
        const sz = THREE.MathUtils.clamp(player.z + Math.sin(ang) * 140, def.centerZ - def.landRadius - 120, def.centerZ + def.landRadius + 120);
        this.spawnVehicle(
          'helicopter',
          `${def.capitalName} 基地防衛攻撃ヘリ`,
          `${def.id.toUpperCase()}-HELI`,
          sx,
          sz,
          0,
          'pursuit',
          'x',
          1,
          def.colorHex,
          'dictatorship',
          Math.max(0, getTerrainHeight(sx, sz)) + 30,
          'dictatorship',
          def.id,
        );
      }

      if (carCount < 2 && !isWaterAt(player.x, player.z)) {
        const ang = Math.random() * Math.PI * 2;
        const sx = THREE.MathUtils.clamp(player.x + Math.cos(ang) * 85, def.centerX - def.landRadius + 80, def.centerX + def.landRadius - 80);
        const sz = THREE.MathUtils.clamp(player.z + Math.sin(ang) * 85, def.centerZ - def.landRadius + 80, def.centerZ + def.landRadius - 80);
        if (!isWaterAt(sx, sz)) {
          this.spawnVehicle(
            'desert_buggy',
            `${def.capitalName} 基地迎撃装甲車`,
            `${def.id.toUpperCase()}-ARM`,
            sx,
            sz,
            0,
            'pursuit',
            'x',
            1,
            def.colorHex,
            'dictatorship',
            undefined,
            'dictatorship',
            def.id,
          );
        }
      }

      if (shipCount < 1 && isWaterAt(player.x, player.z)) {
        const hdx = def.harborX - def.centerX;
        const hdz = def.harborZ - def.centerZ;
        const hlen = Math.hypot(hdx, hdz) || 1;
        const sx = def.centerX + (hdx / hlen) * (def.landRadius + 220);
        const sz = def.centerZ + (hdz / hlen) * (def.landRadius + 220);
        if (isWaterAt(sx, sz)) {
          this.spawnVehicle(
            'battleship',
            def.battleshipNames[0],
            `${def.id.toUpperCase()}-DEF`,
            sx,
            sz,
            0,
            'pursuit',
            'z',
            1,
            undefined,
            'dictatorship',
            0.05,
            'dictatorship',
            def.id,
            { text: def.battleshipNames[0], bg: '#0f172a', fg: def.color, border: def.color },
          );
        }
      }
    }
  }

  private updateWeatherParticles(dt: number) {
    if (!this.rainPoints || !this.rainPoints.visible) return;
    const player = this.actorPositions[this.activeId];
    this.rainPoints.position.set(player.x, 0, player.z);
    const posAttr = this.rainPoints.geometry.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < posAttr.count; i++) {
      let y = posAttr.getY(i) - dt * 32;
      if (y < 0) y = 45;
      posAttr.setY(i, y);
    }
    posAttr.needsUpdate = true;
  }

  private updateCamera(dt: number) {
    if (this.activeArena?.kind === 'duel_1v1') {
      const duel = this.activeArena;
      const midX = (duel.player.x + duel.boss.x) * 0.5;
      const spanX = Math.abs(duel.boss.x - duel.player.x);
      const camDistZ = Math.min(duel.halfD - 0.85, Math.max(8.8, Math.min(12.8, spanX * 0.85 + 6.2)));
      const targetCamX = midX;
      const targetCamY = 3.5;
      const targetCamZ = ARENA_ORIGIN_Z + camDistZ;
      const damp = 1 - Math.exp(-14 * dt);
      this.camPos.x = THREE.MathUtils.lerp(this.camPos.x, targetCamX, damp);
      this.camPos.y = THREE.MathUtils.lerp(this.camPos.y, targetCamY, damp);
      this.camPos.z = THREE.MathUtils.lerp(this.camPos.z, targetCamZ, damp);
      this.camLook.set(midX, 1.5, ARENA_ORIGIN_Z);
      if (this.cameraShake > 0) {
        this.cameraShake = Math.max(0, this.cameraShake - dt * 2.6);
        const s = this.cameraShake * this.cameraShake;
        this.camera.position.set(
          this.camPos.x + (Math.random() - 0.5) * s * 1.2,
          this.camPos.y + (Math.random() - 0.5) * s * 1.2,
          this.camPos.z,
        );
      } else {
        this.camera.position.copy(this.camPos);
      }
      if (Math.abs(this.camera.fov - 56) > 0.05) {
        this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, 56, 1 - Math.exp(-6 * dt));
        this.camera.updateProjectionMatrix();
      }
      this.camera.lookAt(this.camLook);
      this.sunLight.position.set(midX + 12, 24, ARENA_ORIGIN_Z + 18);
      this.sunLight.target.position.set(midX, 0, ARENA_ORIGIN_Z);
      return;
    }

    const player = this.actorPositions[this.activeId];

    // Over-the-shoulder manual aiming camera inside cover_shootout so the center crosshair stays unobstructed and level
    if (this.activeArena?.kind === 'cover_shootout') {
      const fwdX = -Math.sin(this.cameraYaw);
      const fwdZ = -Math.cos(this.cameraYaw);
      const rightX = Math.cos(this.cameraYaw);
      const rightZ = -Math.sin(this.cameraYaw);
      const shoulderHit = intersectRayAABBs3D(
        player.x,
        1.68,
        player.z,
        rightX,
        0,
        rightZ,
        0.95,
        this.activeArena.colliders,
      );
      const shoulderDist = shoulderHit ? Math.max(0.2, shoulderHit.dist - 0.35) : 0.88;
      const sx = player.x + rightX * shoulderDist;
      const sy = player.y + (this.isCrouching ? 1.24 : 1.68);
      const sz = player.z + rightZ * shoulderDist;

      const cosP = Math.cos(this.cameraPitch);
      const sinP = Math.sin(this.cameraPitch);
      const aimX = fwdX * cosP;
      const aimY = -sinP;
      const aimZ = fwdZ * cosP;

      this.camLook.set(sx + aimX * 28, sy + aimY * 28, sz + aimZ * 28);

      let targetCamX = sx - aimX * 3.55;
      let targetCamY = THREE.MathUtils.clamp(sy + 0.34 - aimY * 3.55, 0.85, 8.8);
      let targetCamZ = sz - aimZ * 3.55;

      const rdx = targetCamX - sx;
      const rdy = targetCamY - sy;
      const rdz = targetCamZ - sz;
      const rlen = Math.hypot(rdx, rdy, rdz) || 1;
      const wallHit = intersectRayAABBs3D(
        sx,
        sy,
        sz,
        rdx / rlen,
        rdy / rlen,
        rdz / rlen,
        rlen,
        this.activeArena.colliders,
      );
      if (wallHit) {
        const pulled = Math.max(1.0, wallHit.dist - 0.42);
        const sc = pulled / rlen;
        targetCamX = sx + rdx * sc;
        targetCamY = THREE.MathUtils.clamp(sy + rdy * sc, 0.85, 8.8);
        targetCamZ = sz + rdz * sc;
      }

      const damp = 1 - Math.exp(-26 * dt);
      this.camPos.x = THREE.MathUtils.lerp(this.camPos.x, targetCamX, damp);
      this.camPos.y = THREE.MathUtils.lerp(this.camPos.y, targetCamY, damp);
      this.camPos.z = THREE.MathUtils.lerp(this.camPos.z, targetCamZ, damp);

      if (this.cameraShake > 0) {
        this.cameraShake = Math.max(0, this.cameraShake - dt * 2.4);
        const s = this.cameraShake * this.cameraShake;
        this.camera.position.set(
          this.camPos.x + (Math.random() - 0.5) * s * 0.9,
          this.camPos.y + (Math.random() - 0.5) * s * 0.9,
          this.camPos.z,
        );
      } else {
        this.camera.position.copy(this.camPos);
      }
      if (Math.abs(this.camera.fov - 62) > 0.05) {
        this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, 62, 1 - Math.exp(-8 * dt));
        this.camera.updateProjectionMatrix();
      }
      this.camera.lookAt(this.camLook);
      this.sunLight.position.set(player.x + 18, 28, player.z - 12);
      this.sunLight.target.position.set(player.x, 0, player.z - 12);
      return;
    }

    const vKind = this.activeVehicle?.kind;

    const dist =
      vKind === 'aircraft_carrier'
        ? 66
        : vKind === 'battleship'
          ? 34
          : vKind === 'bomber'
            ? 21
            : vKind === 'jmsdf_ship'
              ? 20
              : vKind === 'fighter_jet' || vKind === 'helicopter'
                ? 16
                : this.activeVehicle
                  ? 10.5
                  : this.activeArena?.kind === 'maze_chase'
                    ? 4.6
                    : this.insideBuilding.active
                      ? 6.2
                      : 7.8;
    const heightOffset =
      vKind === 'aircraft_carrier'
        ? 14
        : vKind === 'battleship'
          ? 8
          : vKind === 'bomber'
            ? 5.2
            : vKind === 'jmsdf_ship'
              ? 4.5
              : vKind === 'fighter_jet' || vKind === 'helicopter'
                ? 4.2
                : this.activeVehicle
                  ? 2.8
                  : 2.1;

    let targetCamX = player.x + Math.sin(this.cameraYaw) * Math.cos(this.cameraPitch) * dist;
    let targetCamY = Math.max(
      1.2,
      player.y + heightOffset + Math.sin(this.cameraPitch) * dist,
    );
    let targetCamZ = player.z + Math.cos(this.cameraYaw) * Math.cos(this.cameraPitch) * dist;

    const lookY = player.y + (vKind === 'aircraft_carrier' ? 8 : 2.1);
    this.camLook.set(player.x, lookY, player.z);

    // Wall/Cover collision pull-in so cameras never clip through walls or solid cover
    if (!this.activeVehicle) {
      const rdx = targetCamX - this.camLook.x;
      const rdy = targetCamY - this.camLook.y;
      const rdz = targetCamZ - this.camLook.z;
      const rlen = Math.hypot(rdx, rdy, rdz) || 1;
      const colliders = this.activeArena
        ? this.activeArena.colliders
        : this.insideBuilding.active
          ? this.interiorColliders
          : this.exteriorColliderGrid.query(player.x, player.z, 10, this._nearbyColliders);
      const hit = intersectRayAABBs3D(
        this.camLook.x,
        this.camLook.y,
        this.camLook.z,
        rdx / rlen,
        rdy / rlen,
        rdz / rlen,
        rlen,
        colliders,
      );
      if (hit) {
        const pulled = Math.max(1.15, hit.dist - 0.45);
        const s = pulled / rlen;
        targetCamX = this.camLook.x + rdx * s;
        targetCamY = Math.max(player.y + 0.85, this.camLook.y + rdy * s);
        targetCamZ = this.camLook.z + rdz * s;
      }
      if (this.activeArena) {
        targetCamY = Math.min(targetCamY, 5.4);
      }
    }

    const damp = 1 - Math.exp(-22 * dt);
    this.camPos.x = THREE.MathUtils.lerp(this.camPos.x, targetCamX, damp);
    this.camPos.y = THREE.MathUtils.lerp(this.camPos.y, targetCamY, damp);
    this.camPos.z = THREE.MathUtils.lerp(this.camPos.z, targetCamZ, damp);

    if (this.cameraShake > 0) {
      this.cameraShake = Math.max(0, this.cameraShake - dt * 2.2);
      const s = this.cameraShake * this.cameraShake;
      this.camera.position.set(
        this.camPos.x + (Math.random() - 0.5) * s * 1.4,
        this.camPos.y + (Math.random() - 0.5) * s * 1.4,
        this.camPos.z,
      );
    } else {
      this.camera.position.copy(this.camPos);
    }
    const isBoostingAir = Boolean(
      this.activeVehicle &&
        isFlyingVehicleKind(this.activeVehicle.kind) &&
        (this.aircraftBoost || this.keys.has('ShiftRight')),
    );
    const targetFov = isBoostingAir ? 76 : 62;
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, targetFov, 1 - Math.exp(-6 * dt));
      this.camera.updateProjectionMatrix();
    }
    this.camera.lookAt(this.camLook);

    // Move sun shadow frustum smoothly with player
    this.sunLight.position.set(player.x + 110, 180, player.z + 95);
    this.sunLight.target.position.set(player.x, 0, player.z);
  }

  private computeNearbyPrompt(): NearbyActionPrompt | null {
    const pos = this.actorPositions[this.activeId];

    if (this.activeArena) {
      if (this.activeArena.kind === 'maze_chase') {
        const nearNode = this.activeArena.nodes.find(
          (n) => !n.activated && Math.hypot(n.x - pos.x, n.z - pos.z) < 2.8,
        );
        if (nearNode) {
          return {
            kind: 'mission_objective',
            label: nearNode.label,
            subLabel:
              nearNode.kind === 'breaker'
                ? '起動で追跡者を6.5秒スタン'
                : nearNode.kind === 'exit'
                  ? '暗号解錠後に脱出可能'
                  : '迷宮ギミック解除',
          };
        }
      }
      return null;
    }

    if (this.insideBuilding.active && this.insideBuilding.facility) {
      const fac = this.insideBuilding.facility;
      // Near South Exit Door
      if (Math.hypot(pos.x - INTERIOR_ORIGIN_X, pos.z - (INTERIOR_ORIGIN_Z + 10.5)) < 3.6) {
        return { kind: 'exit_building', label: '外へ出る', subLabel: fac.jpName };
      }
      if (fac.kind === 'convenience_store' && pos.z < INTERIOR_ORIGIN_Z - 2) {
        return { kind: 'rob_store', label: 'レジを襲撃（2人協力強盗）', subLabel: '¥95,000〜' };
      }
      if (fac.kind === 'bank' && pos.z < INTERIOR_ORIGIN_Z - 3) {
        return { kind: 'crack_vault', label: '金庫破りに挑む', subLabel: 'ダイヤル解錠' };
      }
      if (fac.kind === 'safehouse') {
        if (pos.x > INTERIOR_ORIGIN_X + 1.5) {
          return { kind: 'change_outfit', label: '服を着替える（Heat解除）', subLabel: '顔・服装リセット' };
        }
        if (pos.x < INTERIOR_ORIGIN_X - 1.5) {
          return { kind: 'sleep_safehouse', label: '睡眠・休息する', subLabel: 'HP全回復' };
        }
      }
      if (fac.kind === 'gym_ramen') {
        if (pos.x < INTERIOR_ORIGIN_X) {
          return { kind: 'eat_ramen', label: 'ラーメンを食べる (¥1,200)', subLabel: 'HP+50 & 関係性UP' };
        }
        return { kind: 'train_gym', label: 'ジムで筋トレする', subLabel: '筋力 & スタミナUP' };
      }
      return null;
    }

    if (this.activeVehicle) {
      const isAir = isFlyingVehicleKind(this.activeVehicle.kind);
      const islandPad = findNearestAircraftFuelPad(pos.x, pos.z, isAir ? 42 : 24);
      if (islandPad && (!isAir || pos.y <= islandPad.fuelPadElevation + 32)) {
        return {
          kind: 'refuel',
          label: isAir ? '飛行機 給油する（満タン）' : '給油する（満タン）',
          subLabel: `${islandPad.name} 航空給油スタンド`,
        };
      }
      const gas = FACILITIES.find(
        (f) => f.kind === 'gas_station' && Math.hypot(pos.x - f.x, pos.z - f.z) < (isAir ? 28 : 18),
      );
      if (gas) {
        return { kind: 'refuel', label: '給油する（満タン）', subLabel: gas.jpName };
      }
      return null;
    }

    const curMission = this.questManager.getCurrentMission();
    const isFieldObjective =
      curMission.objectiveKind === 'secure_intel' ||
      curMission.objectiveKind === 'sabotage_site' ||
      curMission.objectiveKind === 'conquer_or_secure' ||
      ((curMission.objectiveKind === 'world_hegemony' || curMission.objectiveKind === 'defeat_dictator') &&
        this.gameMode === 'story');
    if (
      isFieldObjective &&
      !this.questManager.getState().completedIds.includes(curMission.id) &&
      Math.hypot(pos.x - curMission.targetX, pos.z - curMission.targetZ) < 34
    ) {
      return {
        kind: 'mission_objective',
        label: this.shouldEnterMissionArena(curMission)
          ? `突入する（特殊作戦エリア）: ${curMission.targetLabel}`
          : curMission.objectiveKind === 'sabotage_site'
            ? `工作破壊を実行: ${curMission.targetLabel}`
            : curMission.objectiveKind === 'world_hegemony'
              ? `黒幕・九条の暗号端末を確保: ${curMission.targetLabel}`
              : `暗号ビーコン確保: ${curMission.targetLabel}`,
        subLabel: `OP ${curMission.operationCode}`,
      };
    }

    for (const f of FACILITIES) {
      const doorRadius = f.kind === 'dictator_palace' ? 7.2 : 5.2;
      if (f.enterable && Math.hypot(pos.x - f.doorX, pos.z - f.doorZ) < doorRadius) {
        return { kind: 'enter_building', label: `${f.jpName} に入る`, targetId: f.id };
      }
    }

    let bestV: VehicleEntity | null = null;
    let bestScore = Infinity;
    for (const v of this.vehicles) {
      if (v.hp <= 0) continue;
      const d = Math.hypot(v.x - pos.x, v.z - pos.z);
      const rad = this.getVehicleBoardingRadius(v.kind);
      if (d < rad) {
        const score = d + (v.kind === 'aircraft_carrier' ? 18 : 0);
        if (score < bestScore) {
          bestScore = score;
          bestV = v;
        }
      }
    }
    if (bestV) {
      return {
        kind: 'enter_vehicle',
        label: `${bestV.name} に乗る`,
        subLabel:
          bestV.kind === 'fighter_jet'
            ? '超高速飛行'
            : bestV.kind === 'bomber'
              ? '戦略爆撃・爆弾投下'
              : bestV.kind === 'helicopter'
                ? 'ヘリ飛行'
                : bestV.kind === 'battleship'
                  ? '大砲砲撃・海上制圧'
                  : bestV.kind === 'aircraft_carrier'
                    ? '空母操艦'
                    : bestV.kind === 'speedboat' || bestV.kind === 'jmsdf_ship'
                      ? '海上航行'
                      : bestV.kind === 'desert_buggy'
                        ? '砂漠走破'
                        : '運転',
      };
    }
    return null;
  }

  private emitHud() {
    const pos = this.actorPositions[this.activeId];
    const wantedStars = computeWantedLevel(this.crimeScore);
    const camFwdX = -Math.sin(this.cameraYaw);
    const camFwdZ = -Math.cos(this.cameraYaw);
    const aimRange = this.activeVehicle ? Math.max(WEAPONS[this.equippedWeapon].range, 165) : WEAPONS[this.equippedWeapon].range;

    const candidates = this.fillAimCandidates(pos.x, pos.z, aimRange, wantedStars);
    const locked = findAutoAimTarget(
      pos.x,
      pos.z,
      camFwdX,
      camFwdZ,
      candidates,
      aimRange,
    );

    const blips: MinimapBlip[] = [];
    for (const f of FACILITIES) {
      blips.push({ x: f.x, z: f.z, kind: 'facility', color: f.accentColor, label: f.jpName });
    }
    for (const isl of ISLANDS) {
      blips.push({ x: isl.x, z: isl.z, kind: 'island', color: '#22c55e', label: isl.name });
      if (Math.hypot(isl.fuelPadX - pos.x, isl.fuelPadZ - pos.z) < 2200) {
        blips.push({
          x: isl.fuelPadX,
          z: isl.fuelPadZ,
          kind: 'facility',
          color: '#f97316',
          label: `${isl.name} 給油スタンド`,
        });
      }
    }
    for (const rn of REGIONAL_NATION_DEFS) {
      if (Math.hypot(rn.centerX - pos.x, rn.centerZ - pos.z) < 2200 || this.nationWar.isEnemyNation(rn.id)) {
        blips.push({ x: rn.centerX, z: rn.centerZ, kind: 'facility', color: rn.color, label: rn.capitalName });
      }
    }
    let vehicleBlipCount = 0;
    for (const v of this.vehicles) {
      if (v.hp <= 0 || v.driver === 'player') continue;
      if (Math.hypot(v.x - pos.x, v.z - pos.z) < 850) {
        const isWarship =
          v.kind === 'jmsdf_ship' || v.kind === 'battleship' || v.kind === 'aircraft_carrier';
        const isBoat = v.kind === 'speedboat';
        if (v.driver === 'npc' && !isWarship && vehicleBlipCount >= 80) continue;
        if (v.driver === 'npc' && !isWarship) vehicleBlipCount++;
        blips.push({
          x: v.x,
          z: v.z,
          kind:
            v.kind === 'fighter_jet'
              ? 'jet'
              : v.kind === 'bomber'
                ? 'bomber'
                : v.kind === 'helicopter'
                  ? 'heli'
                  : isWarship
                    ? 'warship'
                    : isBoat
                      ? 'boat'
                      : 'vehicle',
          color:
            v.faction === 'player_nation'
              ? '#38bdf8'
              : v.driver === 'pursuit' || v.faction === 'dictatorship'
                ? '#ef4444'
                : v.kind === 'fighter_jet' || v.kind === 'bomber'
                  ? '#22c55e'
                  : v.kind === 'helicopter'
                    ? '#38bdf8'
                    : isWarship || isBoat
                      ? '#06b6d4'
                      : '#cbd5e1',
        });
      }
    }
    const nearBlipNpcs = this.queryNearbyNpcs(pos.x, pos.z, 290, this._nearbyNpcScratch);
    for (let i = 0; i < nearBlipNpcs.length; i++) {
      const n = nearBlipNpcs[i];
      if (n.hp <= 0 || Math.hypot(n.x - pos.x, n.z - pos.z) > 280) continue;
      if (
        n.role === 'police' ||
        n.role === 'jsdf' ||
        n.role === 'jsdf_commander' ||
        n.role === 'dictator' ||
        n.role === 'dictator_soldier' ||
        n.role === 'regional_soldier' ||
        n.role === 'nation_commander'
      ) {
        blips.push({
          x: n.x,
          z: n.z,
          kind:
            n.role === 'dictator' || n.role === 'dictator_soldier' || n.role === 'nation_commander' || n.role === 'regional_soldier'
              ? 'dictatorship'
              : n.role === 'jsdf_commander'
                ? 'jsdf'
                : n.role,
          color:
            n.role === 'dictator' || n.role === 'jsdf_commander' || n.role === 'nation_commander'
              ? '#facc15'
              : n.faction === 'player_nation'
                ? '#38bdf8'
                : n.role === 'dictator_soldier' || n.role === 'regional_soldier'
                  ? '#dc2626'
                  : n.role === 'police'
                    ? '#3b82f6'
                    : '#22c55e',
        });
      }
    }
    for (const w of this.wildlife) {
      if (w.hp <= 0 || Math.hypot(w.x - pos.x, w.z - pos.z) > 320) continue;
      if (w.species === 'shark') {
        blips.push({ x: w.x, z: w.z, kind: 'shark', color: '#f43f5e' });
      }
    }
    for (const p of this.pickups) {
      blips.push({ x: p.x, z: p.z, kind: 'loot', color: '#fbbf24' });
    }
    const curMission = this.questManager.getCurrentMission();
    blips.push({
      x: curMission.targetX,
      z: curMission.targetZ,
      kind: 'mission',
      color: '#f43f5e',
      label: curMission.targetLabel,
    });

    const dictatorAlive = !!this.dictatorNpcRef && this.dictatorNpcRef.hp > 0;
    const dictatorDistMeters = this.dictatorNpcRef
      ? Math.round(Math.hypot(this.dictatorNpcRef.x - pos.x, this.dictatorNpcRef.z - pos.z))
      : 9999;
    const jsdfCommanderAlive = !!this.jsdfCommanderRef && this.jsdfCommanderRef.hp > 0;
    const jsdfCommanderDistMeters = this.jsdfCommanderRef
      ? Math.round(Math.hypot(this.jsdfCommanderRef.x - pos.x, this.jsdfCommanderRef.z - pos.z))
      : 9999;

    this.nationWar.syncLeaderStatus(
      'tsukuba',
      jsdfCommanderAlive,
      this.jsdfCommanderRef?.hp ?? 0,
      this.jsdfCommanderRef?.maxHp ?? 900,
      pos.x,
      pos.z,
    );
    this.nationWar.syncLeaderStatus(
      'arcadia',
      dictatorAlive,
      this.dictatorNpcRef?.hp ?? 0,
      this.dictatorNpcRef?.maxHp ?? 900,
      pos.x,
      pos.z,
    );
    for (const [nid, cmd] of this.nationCommanders.entries()) {
      this.nationWar.syncLeaderStatus(nid, cmd.hp > 0, cmd.hp, cmd.maxHp, pos.x, pos.z);
    }

    const curNation = findAnyNationAt(pos.x, pos.z);
    const currentNationName = curNation ? curNation.jpName : 'ワールド大洋海域';

    let playerArmyCount = 0;
    let playerNavyCount = 0;
    let playerAirCount = 0;
    let tsukubaForcesCount = 0;
    let dictatorshipForcesCount = 0;

    for (let i = 0; i < this.combatActiveNpcs.length; i++) {
      const n = this.combatActiveNpcs[i];
      if (n.hp <= 0) continue;
      if (n.faction === 'player_nation') {
        playerArmyCount++;
      } else if (
        n.faction === 'tsukuba' &&
        (n.role === 'police' || n.role === 'jsdf' || n.role === 'jsdf_commander')
      ) {
        tsukubaForcesCount++;
      } else if (
        n.faction === 'dictatorship' &&
        (n.role === 'dictator_soldier' || n.role === 'dictator' || n.role === 'regional_soldier' || n.role === 'nation_commander')
      ) {
        dictatorshipForcesCount++;
      }
    }
    for (let i = 0; i < this.vehicles.length; i++) {
      const v = this.vehicles[i];
      if (v.hp <= 0) continue;
      if (v.faction === 'player_nation') {
        if (v.kind === 'desert_buggy' || v.kind === 'sedan') playerArmyCount++;
        else if (v.kind === 'battleship' || v.kind === 'aircraft_carrier' || v.kind === 'jmsdf_ship') playerNavyCount++;
        else if (v.kind === 'fighter_jet' || v.kind === 'bomber' || v.kind === 'helicopter') playerAirCount++;
      } else if (v.faction === 'tsukuba') {
        tsukubaForcesCount++;
      } else if (v.faction === 'dictatorship') {
        dictatorshipForcesCount++;
      }
    }

    const isManualAim =
      this.activeArena?.kind === 'cover_shootout' || this.activeArena?.kind === 'duel_1v1';
    const arenaHud: ArenaHudState | null = this.activeArena
      ? buildArenaHudState(this.activeArena, pos.x, pos.z)
      : null;
    if (arenaHud?.encounterType === 'cover_shootout' && arenaHud.cover && this.activeArena?.kind === 'cover_shootout') {
      const ray = this.sampleCoverCrosshairRay();
      const targeted = ray?.hitEnemyId
        ? this.activeArena.enemies.find((e) => e.id === ray.hitEnemyId && e.hp > 0)
        : null;
      arenaHud.cover.reticleTargetName = targeted ? targeted.name : null;
      arenaHud.cover.reticleTargetHp = targeted ? Math.ceil(targeted.hp) : null;
      arenaHud.cover.reticleTargetMaxHp = targeted ? targeted.maxHp : null;
      arenaHud.cover.hitmarkerActive = this.hitmarkerTimer > 0;
      arenaHud.cover.isCrouching = this.isCrouching;
      arenaHud.cover.inCoverProtected = isPlayerProtectedByCover(
        this.activeArena,
        pos.x,
        pos.z,
        this.isCrouching,
      );
    }

    const snapshot: GameHudSnapshot = {
      screen: this.screen,
      gameMode: this.gameMode,
      storyCompleted: this.storyCompleted,
      cutscene: this.activeCutscene
        ? {
            ...this.activeCutscene,
            lines: this.activeCutscene.lines,
          }
        : null,
      activeId: this.activeId,
      protagonists: this.cloneProtagonists(),
      sharedCash: this.sharedCash,
      relationshipScore: this.relationshipScore,
      relationshipStage: computeRelationshipStage(this.relationshipScore),
      wantedStars,
      crimeScore: this.crimeScore,
      heat: { ...this.heat },
      weather: this.weather,
      timeOfDay: this.timeOfDay,
      biome: getBiomeAt(pos.x, pos.z),
      currentNationName,
      isSwimming: !this.insideBuilding.active && !this.activeArena && !this.activeVehicle && isWaterAt(pos.x, pos.z),
      disguisedInFactionVehicle: isPlayerDisguisedInFactionVehicle(
        this.activeVehicle?.kind ?? null,
        this.activeVehicle?.faction,
        this.disguiseCompromised,
      ),
      equippedWeapon: this.equippedWeapon,
      carriedWeapons: [...this.carriedWeapons],
      trunkWeapons: [...this.trunkWeapons],
      ammo: { ...this.ammo },
      inVehicle: {
        active: !!this.activeVehicle,
        kind: this.activeVehicle?.kind ?? null,
        name: this.activeVehicle?.name ?? '',
        speedKmh: this.activeVehicle ? Math.round(Math.abs(this.activeVehicle.speed) * 3.6) : 0,
        fuel: this.activeVehicle ? Math.round(this.activeVehicle.fuel) : 100,
        altitude: this.activeVehicle ? Math.round(this.activeVehicle.y) : 0,
        plate: this.activeVehicle?.plate ?? '',
        hp: this.activeVehicle ? Math.round(this.activeVehicle.hp) : 0,
        maxHp: this.activeVehicle ? Math.round(this.activeVehicle.maxHp) : 100,
        faction: this.activeVehicle?.faction ?? 'neutral',
        boostActive: Boolean(
          this.activeVehicle &&
            isFlyingVehicleKind(this.activeVehicle.kind) &&
            (this.aircraftBoost || this.keys.has('ShiftRight')),
        ),
        boostGauge: 100,
        boostMultiplier:
          this.activeVehicle &&
          isFlyingVehicleKind(this.activeVehicle.kind) &&
          (this.aircraftBoost || this.keys.has('ShiftRight'))
            ? AIRCRAFT_BOOST_MULTIPLIER
            : 1,
      },
      insideBuilding: {
        active: this.insideBuilding.active,
        facilityId: this.insideBuilding.facility?.id ?? null,
        facilityName: this.insideBuilding.facility?.jpName ?? '',
        kind: this.insideBuilding.facility?.kind ?? null,
      },
      focusActive: this.focusActive,
      isCrouching: this.isCrouching,
      autoAimTargetName:
        !isManualAim &&
        !this.activeArena &&
        locked &&
        (this.isFiring || this.keys.has('Space') || locked.isHostile)
          ? locked.name
          : null,
      manualAimOnly: isManualAim,
      arenaHud,
      currentMission: curMission,
      completedMissionCount: this.questManager.getCompletedCount(),
      nearbyPrompt: this.computeNearbyPrompt(),
      playerPos: { x: pos.x, y: pos.y, z: pos.z, yaw: pos.yaw },
      cameraYaw: this.cameraYaw,
      minimapBlips: blips,
      snsPosts: this.snsPosts,
      toastMessage: this.toastMessage,
      i3sStatus: { ...this.i3sStatus },
      stats: { ...this.stats },
      warState: {
        warActive: this.warActive,
        autoWarEnabled: this.autoWarEnabled,
        playerOwnsNation: this.playerOwnsNation,
        controlledSide: this.controlledSide,
        dictatorshipAlerted: this.dictatorshipAlerted && !this.dictatorDefeated,
        alertedNationIds: Array.from(this.alertedRegionalNations),
        commandOrder: this.forceOrder,
        branchAssignments: this.nationWar.getBranchAssignments(),
        dictatorAlive,
        dictatorHp: this.dictatorNpcRef ? Math.max(0, Math.round(this.dictatorNpcRef.hp)) : 0,
        dictatorMaxHp: this.dictatorNpcRef ? Math.round(this.dictatorNpcRef.maxHp) : 900,
        dictatorDistMeters,
        jsdfCommanderAlive,
        jsdfCommanderHp: this.jsdfCommanderRef ? Math.max(0, Math.round(this.jsdfCommanderRef.hp)) : 0,
        jsdfCommanderMaxHp: this.jsdfCommanderRef ? Math.round(this.jsdfCommanderRef.maxHp) : 900,
        jsdfCommanderDistMeters,
        playerArmyCount,
        playerNavyCount,
        playerAirCount,
        tsukubaForcesCount,
        dictatorshipForcesCount,
        dashboard: this.nationWar.getSnapshot(pos.x, pos.z),
      },
    };

    this.callbacks.onHudUpdate(snapshot);
  }

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
    window.removeEventListener('resize', this.onResize);
    this.renderer.dispose();
  }
}
