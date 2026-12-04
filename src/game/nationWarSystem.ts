import {
  ForceCommandOrder,
  MilitaryAssignment,
  MilitaryBranch,
  NationDef,
  NationId,
  NationRuntimeState,
  WarDashboardSnapshot,
  WarFrontlineEvent,
  WarHistoryPoint,
  WarOutcome,
} from './types';

export const WORLD_EXTENT_6X_HALF = 13500; // 27km x 27km (~6.25x previous 10.8km x 10.8km area)

export const MIN_WAR_MILITARY = 12;
export const MIN_WAR_TREASURY = 120;

export const BRANCH_DEPLOY_COST: Record<
  MilitaryBranch,
  { treasuryCost: number; minProduction: number; unitsAdded: number; label: string }
> = {
  army: { treasuryCost: 80, minProduction: 15, unitsAdded: 6, label: '陸軍機甲部隊' },
  navy: { treasuryCost: 140, minProduction: 25, unitsAdded: 3, label: '戦艦・空母艦隊' },
  air: { treasuryCost: 120, minProduction: 20, unitsAdded: 3, label: '戦闘機・爆撃機隊' },
};

export const NATION_DEFS: NationDef[] = [
  {
    id: 'tsukuba',
    jpName: 'つくば市（研究学園国家）',
    capitalName: 'つくば中央駅',
    baseName: '航空自衛隊 百里基地',
    battleshipNames: ['海上自衛隊 イージス戦艦 こんごう', '海上自衛隊 ミサイル戦艦 やまぐも'],
    carrierName: '海上自衛隊 空母 いずも改',
    escortName: '海上自衛隊 護衛艦 つくば',
    leaderName: '自衛隊 司令官（百里基地 司令）',
    color: '#38bdf8',
    colorHex: 0x38bdf8,
    centerX: 0,
    centerZ: 0,
    landRadius: 1220,
    baseX: 550,
    baseZ: -360,
    harborX: 1110,
    harborZ: -620,
    respawnX: -75,
    respawnZ: 45,
    natureType: 'research_hills',
    urbanSpecialty: 'tech_campus',
    terrainFeature: 'tech_hills',
    archStyle: 'tech_modern',
    cityLayout: 'central_grid',
    towerName: 'つくばEXPO研究タワー',
    towerHeight: 110,
    trainName: 'TXつくばエクスプレス',
    trainColorHex: 0x0ea5e9,
    highwayName: '常磐・学園都市高速',
    initialForces: { army: 42, navy: 14, air: 16, territorySqKm: 88, treasury: 950, production: 48 },
  },
  {
    id: 'arcadia',
    jpName: 'アルカディア帝国',
    capitalName: 'アルカディア黄金宮殿',
    baseName: 'アルカディア帝国 巨大軍事基地',
    battleshipNames: ['帝国戦艦 ギガント1号', '帝国戦艦 ギガント2号'],
    carrierName: 'アルカディア重空母 キング',
    escortName: '帝国哨戒駆逐艦',
    leaderName: '総統・独裁者ブラッド',
    color: '#f59e0b',
    colorHex: 0xf59e0b,
    centerX: 3750,
    centerZ: 0,
    landRadius: 1260,
    baseX: 3780,
    baseZ: -980,
    harborX: 2980,
    harborZ: -160,
    respawnX: 3750,
    respawnZ: 55,
    natureType: 'imperial_volcanic',
    urbanSpecialty: 'imperial_citadel',
    terrainFeature: 'imperial_citadel_plains',
    archStyle: 'imperial_gold',
    cityLayout: 'imperial_grid',
    towerName: 'アルカディア総統尖塔',
    towerHeight: 132,
    trainName: '帝国ゴールデン鉄道',
    trainColorHex: 0xf59e0b,
    highwayName: '帝国凱旋高速道',
    initialForces: { army: 46, navy: 16, air: 18, territorySqKm: 96, treasury: 1100, production: 52 },
  },
  {
    id: 'usa',
    jpName: 'アメリカ合衆国（ニューヨーク＆キャニオン）',
    capitalName: 'ニューヨーク・マンハッタン',
    baseName: 'ノーフォーク・NY 統合空軍基地',
    battleshipNames: ['米海軍 イージス戦艦 ニミッツ', '米海軍 戦艦 ミズーリ改'],
    carrierName: '米海軍 空母 エンタープライズ',
    escortName: '米海軍 駆逐艦 ハドソン',
    leaderName: 'アメリカ合衆国 統合参謀司令 モーガン',
    color: '#60a5fa',
    colorHex: 0x3b82f6,
    centerX: -6800,
    centerZ: -8600,
    landRadius: 3000,
    baseX: -5750,
    baseZ: -7550,
    harborX: -4080,
    harborZ: -8100,
    respawnX: -6800,
    respawnZ: -8520,
    natureType: 'canyon_mesa',
    urbanSpecialty: 'liberty_skyline',
    terrainFeature: 'grand_canyon',
    archStyle: 'manhattan_deco',
    cityLayout: 'boulevard_park',
    towerName: 'ワンワールド・自由展望タワー',
    towerHeight: 172,
    trainName: 'NYC サブウェイ急行',
    trainColorHex: 0x2563eb,
    highwayName: 'I-95 NY・キャニオン高速',
    initialForces: { army: 74, navy: 38, air: 36, territorySqKm: 255, treasury: 1850, production: 82 },
  },
  {
    id: 'india',
    jpName: 'インド共和国（タージ・マハル＆ヒマラヤ）',
    capitalName: 'ニューデリー・アグラ',
    baseName: 'ヒマラヤ・デリー 北部空軍基地',
    battleshipNames: ['インド海軍 戦艦 ヴィクラント', 'インド海軍 戦艦 ガンガー'],
    carrierName: 'インド海軍 空母 ヴィクラマーディティヤ',
    escortName: 'インド海軍 護衛艦 デリー',
    leaderName: 'インド国防軍 司令 シン',
    color: '#fb923c',
    colorHex: 0xf97316,
    centerX: 7000,
    centerZ: -8000,
    landRadius: 2900,
    baseX: 8050,
    baseZ: -6950,
    harborX: 4400,
    harborZ: -7600,
    respawnX: 7000,
    respawnZ: -7920,
    natureType: 'monsoon_peaks',
    urbanSpecialty: 'taj_palace',
    terrainFeature: 'himalayan_ganges',
    archStyle: 'mughal_marble',
    cityLayout: 'canyon_river',
    towerName: 'ニューデリー・ロータスタワー',
    towerHeight: 140,
    trainName: 'ガンジス急行エクスプレス',
    trainColorHex: 0xf97316,
    highwayName: 'デリー・アグラ黄金高速',
    initialForces: { army: 66, navy: 26, air: 28, territorySqKm: 235, treasury: 1450, production: 64 },
  },
  {
    id: 'france',
    jpName: 'フランス共和国（パリ・エッフェル塔）',
    capitalName: 'パリ・シャンゼリゼ',
    baseName: 'パリ・シャルル防衛航空基地',
    battleshipNames: ['フランス海軍 戦艦 リシュリュー', 'フランス海軍 戦艦 セーヌ'],
    carrierName: 'フランス海軍 空母 シャルル・ド・ゴール',
    escortName: 'フランス海軍 護衛艦 ノルマンディ',
    leaderName: 'フランス軍 司令官 ベルナール',
    color: '#818cf8',
    colorHex: 0x6366f1,
    centerX: -8600,
    centerZ: -2800,
    landRadius: 2700,
    baseX: -7550,
    baseZ: -3700,
    harborX: -6160,
    harborZ: -2450,
    respawnX: -8600,
    respawnZ: -2720,
    natureType: 'alpine_meadow',
    urbanSpecialty: 'eiffel_paris',
    terrainFeature: 'seine_vineyards',
    archStyle: 'haussmann_stone',
    cityLayout: 'radial_moat',
    towerName: 'エッフェル塔（パリ象徴塔）',
    towerHeight: 168,
    trainName: 'TGV パリ超特急',
    trainColorHex: 0x6366f1,
    highwayName: 'ペリフェリック・パリ環状高速',
    initialForces: { army: 60, navy: 28, air: 30, territorySqKm: 215, treasury: 1600, production: 68 },
  },
  {
    id: 'uk',
    jpName: 'イギリス（ロンドン・ビッグベン）',
    capitalName: 'ロンドン・ウェストミンスター',
    baseName: 'ロイヤルエアフォース 英国基地',
    battleshipNames: ['英国海軍 戦艦 プリンス・オブ・ウェールズ', '英国海軍 戦艦 ネルソン'],
    carrierName: '英国海軍 空母 クイーン・エリザベス',
    escortName: '英国海軍 駆逐艦 テムズ',
    leaderName: '英国王立軍 司令官 アーサー',
    color: '#f472b6',
    colorHex: 0xec4899,
    centerX: 3400,
    centerZ: 5300,
    landRadius: 2700,
    baseX: 2350,
    baseZ: 4350,
    harborX: 5860,
    harborZ: 5050,
    respawnX: 3400,
    respawnZ: 5380,
    natureType: 'highland_cliffs',
    urbanSpecialty: 'big_ben_bridge',
    terrainFeature: 'thames_highlands',
    archStyle: 'london_brick',
    cityLayout: 'waterfront_arc',
    towerName: 'ビッグ・ベン＆ザ・シャード',
    towerHeight: 156,
    trainName: 'ユーロスター・ロンドン特急',
    trainColorHex: 0xec4899,
    highwayName: 'M25 ロンドン環状高速',
    initialForces: { army: 60, navy: 36, air: 30, territorySqKm: 215, treasury: 1650, production: 70 },
  },
  {
    id: 'germany',
    jpName: 'ドイツ連邦（ベルリン＆アルプス城塞）',
    capitalName: 'ベルリン・ミュンヘン',
    baseName: 'ラムシュタイン ドイツ空軍基地',
    battleshipNames: ['ドイツ海軍 戦艦 ビスマルク改', 'ドイツ海軍 戦艦 ライン'],
    carrierName: 'ドイツ海軍 重空母 ベルリン',
    escortName: 'ドイツ海軍 フリゲート エルベ',
    leaderName: 'ドイツ国防総督 ヴァーグナー',
    color: '#fde047',
    colorHex: 0xeab308,
    centerX: -4100,
    centerZ: 5200,
    landRadius: 2650,
    baseX: -3100,
    baseZ: 4250,
    harborX: -1720,
    harborZ: 5450,
    respawnX: -4100,
    respawnZ: 5280,
    natureType: 'alpine_forest',
    urbanSpecialty: 'brandenburg_castle',
    terrainFeature: 'bavarian_alps',
    archStyle: 'bavarian_timber',
    cityLayout: 'industrial_grid',
    towerName: 'ベルリンテレビ塔',
    towerHeight: 148,
    trainName: 'ICE ドイツ超特急',
    trainColorHex: 0xeab308,
    highwayName: 'アウトバーン A9 高速道路',
    initialForces: { army: 72, navy: 24, air: 30, territorySqKm: 222, treasury: 1680, production: 76 },
  },
  {
    id: 'italy',
    jpName: 'イタリア共和国（ピサの斜塔・ローマ）',
    capitalName: 'ローマ・ピサ・ヴェネツィア',
    baseName: 'ローマ・地中海 空軍要塞基地',
    battleshipNames: ['イタリア海軍 戦艦 ローマ', 'イタリア海軍 戦艦 ヴェネツィア'],
    carrierName: 'イタリア海軍 空母 カヴール',
    escortName: 'イタリア海軍 護衛艦 ナポリ',
    leaderName: 'イタリア軍 司令官 ロッシ',
    color: '#4ade80',
    colorHex: 0x22c55e,
    centerX: -9600,
    centerZ: 3200,
    landRadius: 2700,
    baseX: -8550,
    baseZ: 2150,
    harborX: -7150,
    harborZ: 3500,
    respawnX: -9600,
    respawnZ: 3280,
    natureType: 'mediterranean_olive',
    urbanSpecialty: 'pisa_colosseum',
    terrainFeature: 'tuscany_canals',
    archStyle: 'italian_terracotta',
    cityLayout: 'shrine_axis',
    towerName: 'ピサの斜塔（白大理石鐘楼）',
    towerHeight: 128,
    trainName: 'フレッチャロッサ特急',
    trainColorHex: 0x22c55e,
    highwayName: 'アウトストラーダ・太陽高速',
    initialForces: { army: 58, navy: 28, air: 26, territorySqKm: 210, treasury: 1400, production: 60 },
  },
  {
    id: 'china',
    jpName: '中華人民共和国（紫禁城・上海）',
    capitalName: '北京・上海外灘',
    baseName: '北京・上海 東方航空要塞基地',
    battleshipNames: ['中国海軍 戦艦 北京', '中国海軍 戦艦 長江'],
    carrierName: '中国海軍 空母 福建',
    escortName: '中国海軍 駆逐艦 上海',
    leaderName: '東方戦区 司令 龍（ロン）',
    color: '#fb7185',
    colorHex: 0xf43f5e,
    centerX: -300,
    centerZ: 9900,
    landRadius: 2800,
    baseX: 750,
    baseZ: 8900,
    harborX: 2250,
    harborZ: 9550,
    respawnX: -300,
    respawnZ: 9960,
    natureType: 'karst_gorges',
    urbanSpecialty: 'forbidden_shanghai',
    terrainFeature: 'yellow_gorges',
    archStyle: 'chinese_imperial',
    cityLayout: 'twin_canal',
    towerName: '上海 東方明珠テレビ塔',
    towerHeight: 176,
    trainName: '復興号 中国高速鉄道',
    trainColorHex: 0xf43f5e,
    highwayName: '北京・上海 龍脈高速道路',
    initialForces: { army: 76, navy: 34, air: 32, territorySqKm: 245, treasury: 1800, production: 80 },
  },
  {
    id: 'brazil',
    jpName: 'ブラジル連邦（リオ・アマゾン大瀑布）',
    capitalName: 'リオデジャネイロ・サンパウロ',
    baseName: 'アマゾン・リオ 南米航空基地',
    battleshipNames: ['ブラジル海軍 戦艦 アマゾン', 'ブラジル海軍 戦艦 リオ'],
    carrierName: 'ブラジル海軍 強襲空母 アトランティコ',
    escortName: 'ブラジル海軍 護衛艦 サンパウロ',
    leaderName: '南米軍 司令官 シルバ',
    color: '#34d399',
    colorHex: 0x10b981,
    centerX: -9200,
    centerZ: 9400,
    landRadius: 2750,
    baseX: -8150,
    baseZ: 8400,
    harborX: -6700,
    harborZ: 9200,
    respawnX: -9200,
    respawnZ: 9480,
    natureType: 'amazon_rainforest',
    urbanSpecialty: 'rio_christ',
    terrainFeature: 'amazon_falls',
    archStyle: 'rio_modern',
    cityLayout: 'delta_fan',
    towerName: 'リオ・コパカバーナ展望塔',
    towerHeight: 132,
    trainName: 'リオ・モノレール特急',
    trainColorHex: 0x10b981,
    highwayName: 'ブラジル縦貫パンアメリカン高速',
    initialForces: { army: 60, navy: 28, air: 28, territorySqKm: 225, treasury: 1350, production: 58 },
  },
  {
    id: 'egypt',
    jpName: 'エジプト（ギザのピラミッド・ナイル）',
    capitalName: 'カイロ・ギザ',
    baseName: 'スエズ・カイロ 砂漠軍事基地',
    battleshipNames: ['エジプト海軍 戦艦 アレクサンドリア', 'エジプト海軍 戦艦 スフィンクス'],
    carrierName: 'エジプト海軍 空母 ナイル・キング',
    escortName: 'エジプト海軍 護衛艦 ギザ',
    leaderName: '砂漠防衛司令官 ラムセス',
    color: '#f59e0b',
    colorHex: 0xd97706,
    centerX: 8800,
    centerZ: 7800,
    landRadius: 2800,
    baseX: 9800,
    baseZ: 6800,
    harborX: 6260,
    harborZ: 7450,
    respawnX: 8800,
    respawnZ: 7880,
    natureType: 'sahara_dunes',
    urbanSpecialty: 'giza_pyramids',
    terrainFeature: 'sahara_nile',
    archStyle: 'egyptian_sandstone',
    cityLayout: 'coastal_strip',
    towerName: 'カイロ・オベリスクタワー',
    towerHeight: 142,
    trainName: 'ナイル・デザート急行',
    trainColorHex: 0xd97706,
    highwayName: 'カイロ・ギザ 砂漠高速',
    initialForces: { army: 62, navy: 26, air: 26, territorySqKm: 224, treasury: 1380, production: 56 },
  },
  {
    id: 'australia',
    jpName: 'オーストラリア連邦（シドニー・ウルル）',
    capitalName: 'シドニー・ハーバー',
    baseName: 'ダーウィン・シドニー 南半球基地',
    battleshipNames: ['豪州海軍 戦艦 シドニー', '豪州海軍 戦艦 サザンクロス'],
    carrierName: '豪州海軍 空母 キャンベラ',
    escortName: '豪州海軍 護衛艦 メルボルン',
    leaderName: '豪州防衛司令官 ハーパー',
    color: '#2dd4bf',
    colorHex: 0x14b8a6,
    centerX: 9900,
    centerZ: -1000,
    landRadius: 2650,
    baseX: 10850,
    baseZ: -1950,
    harborX: 7520,
    harborZ: -750,
    respawnX: 9900,
    respawnZ: -920,
    natureType: 'outback_coral',
    urbanSpecialty: 'sydney_opera',
    terrainFeature: 'outback_uluru',
    archStyle: 'coral_resort',
    cityLayout: 'lagoon_ring',
    towerName: 'シドニー・アイ・タワー',
    towerHeight: 138,
    trainName: 'シドニー・ハーバー線',
    trainColorHex: 0x14b8a6,
    highwayName: 'パシフィック・オージー高速',
    initialForces: { army: 56, navy: 34, air: 28, territorySqKm: 218, treasury: 1420, production: 62 },
  },
];

export const REGIONAL_NATION_DEFS: NationDef[] = NATION_DEFS.filter(
  (n) => n.id !== 'tsukuba' && n.id !== 'arcadia',
);

export function getNationDef(id: NationId): NationDef {
  return NATION_DEFS.find((n) => n.id === id) ?? NATION_DEFS[0];
}

export function findRegionalNationAt(x: number, z: number): NationDef | null {
  for (const n of REGIONAL_NATION_DEFS) {
    if (Math.hypot(x - n.centerX, z - n.centerZ) <= n.landRadius + 110) {
      return n;
    }
  }
  return null;
}

export function findAnyNationAt(x: number, z: number): NationDef | null {
  const reg = findRegionalNationAt(x, z);
  if (reg) return reg;
  if (x >= 2915 && x <= 5500 && Math.abs(z) <= 1850) {
    return getNationDef('arcadia');
  }
  if (x >= -3000 && x <= 1150 && Math.abs(z) <= 1850) {
    return getNationDef('tsukuba');
  }
  return null;
}

export function findIntrudedRegionalBase(x: number, z: number): NationDef | null {
  for (const n of REGIONAL_NATION_DEFS) {
    if (Math.abs(x - n.baseX) < 330 && Math.abs(z - n.baseZ) < 230) {
      return n;
    }
    if (Math.hypot(x - n.harborX, z - n.harborZ) < 120) {
      return n;
    }
  }
  return null;
}

function smooth01(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
}

function smoothstepPad(dist: number, span: number): number {
  return smooth01(dist / span);
}

export type RegionalSurfaceKind =
  | 'ocean'
  | 'river'
  | 'urban'
  | 'snow'
  | 'canyon'
  | 'desert'
  | 'coral_sand'
  | 'volcano'
  | 'lava'
  | 'autumn'
  | 'moss'
  | 'forest';

export interface RegionalWaterfallSite {
  x: number;
  z: number;
  cliffHeight: number;
  facingAngle: number;
  width: number;
}

export interface RegionalPeakSite {
  x: number;
  z: number;
  height: number;
  radius: number;
  kind: 'snow_peak' | 'volcano' | 'cedar_peak' | 'autumn_peak' | 'granite_peak';
}

/**
 * Computes organic irregular peninsula/island coastline radius at polar angle `ang`,
 * always meeting the nation's harbor pier cleanly at shore level.
 */
export function getRegionalCoastRadius(ang: number, n: NationDef): number {
  const seed = ((n.centerX * 0.0017 + n.centerZ * 0.0029) % 6.283) + 1.1;
  const wave =
    0.92 +
    0.075 * Math.sin(ang * 3 + seed) +
    0.045 * Math.cos(ang * 5 - seed * 0.7) +
    0.025 * Math.sin(ang * 7 + seed * 1.4);
  const rawR = Math.max(n.landRadius * 0.81, Math.min(n.landRadius * 1.01, n.landRadius * wave));

  // Blend smoothly to the exact harbor shoreline radius around harbor direction
  const hAng = Math.atan2(n.harborZ - n.centerZ, n.harborX - n.centerX);
  const hDist = Math.hypot(n.harborX - n.centerX, n.harborZ - n.centerZ);
  let dAng = ang - hAng;
  while (dAng > Math.PI) dAng -= Math.PI * 2;
  while (dAng < -Math.PI) dAng += Math.PI * 2;
  const harborBlend = Math.exp(-(dAng * dAng) / (2 * 0.22 * 0.22));
  return rawR * (1 - harborBlend) + (hDist + 14) * harborBlend;
}

export function getRegionalWaterfallSites(n: NationDef): RegionalWaterfallSite[] {
  switch (n.terrainFeature) {
    case 'himalayan_ganges':
      return [
        { x: n.centerX - 1180, z: n.centerZ + 740, cliffHeight: 64, facingAngle: 0, width: 58 },
      ];
    case 'seine_vineyards':
      return [
        { x: n.centerX + 980, z: n.centerZ + 960, cliffHeight: 46, facingAngle: Math.PI, width: 42 },
      ];
    case 'amazon_falls':
      return [
        { x: n.centerX - 1120, z: n.centerZ - 980, cliffHeight: 60, facingAngle: Math.PI / 2, width: 64 },
      ];
    case 'outback_uluru':
      return [
        { x: n.centerX - 1050, z: n.centerZ + 920, cliffHeight: 40, facingAngle: 0, width: 38 },
      ];
    default:
      return [];
  }
}

export function getRegionalPeakSites(n: NationDef): RegionalPeakSite[] {
  switch (n.terrainFeature) {
    case 'grand_canyon':
      return [
        { x: n.centerX - 1550, z: n.centerZ - 1350, height: 185, radius: 560, kind: 'granite_peak' },
        { x: n.centerX + 1250, z: n.centerZ - 1620, height: 155, radius: 460, kind: 'granite_peak' },
      ];
    case 'himalayan_ganges':
      return [
        { x: n.centerX - 1420, z: n.centerZ + 1150, height: 240, radius: 580, kind: 'snow_peak' },
        { x: n.centerX + 1350, z: n.centerZ - 1350, height: 215, radius: 520, kind: 'snow_peak' },
      ];
    case 'seine_vineyards':
      return [
        { x: n.centerX + 1250, z: n.centerZ + 1280, height: 205, radius: 520, kind: 'snow_peak' },
        { x: n.centerX - 1380, z: n.centerZ + 1120, height: 140, radius: 400, kind: 'granite_peak' },
      ];
    case 'tuscany_canals':
      return [
        { x: n.centerX - 1420, z: n.centerZ - 1250, height: 205, radius: 520, kind: 'volcano' },
        { x: n.centerX - 1480, z: n.centerZ + 1280, height: 152, radius: 430, kind: 'cedar_peak' },
      ];
    case 'yellow_gorges':
      return [
        { x: n.centerX + 1350, z: n.centerZ + 1320, height: 196, radius: 540, kind: 'granite_peak' },
        { x: n.centerX - 1480, z: n.centerZ + 1250, height: 162, radius: 440, kind: 'cedar_peak' },
      ];
    case 'bavarian_alps':
      return [
        { x: n.centerX - 1350, z: n.centerZ - 1250, height: 210, radius: 540, kind: 'snow_peak' },
        { x: n.centerX + 1400, z: n.centerZ + 1250, height: 168, radius: 460, kind: 'cedar_peak' },
      ];
    case 'thames_highlands':
      return [
        { x: n.centerX - 1450, z: n.centerZ + 1180, height: 155, radius: 440, kind: 'granite_peak' },
        { x: n.centerX + 1200, z: n.centerZ - 1420, height: 132, radius: 380, kind: 'cedar_peak' },
      ];
    case 'amazon_falls':
      return [
        { x: n.centerX - 1420, z: n.centerZ - 1220, height: 165, radius: 460, kind: 'cedar_peak' },
        { x: n.centerX + 1280, z: n.centerZ + 1350, height: 145, radius: 400, kind: 'cedar_peak' },
      ];
    case 'sahara_nile':
      return [
        { x: n.centerX + 1420, z: n.centerZ + 1220, height: 155, radius: 480, kind: 'granite_peak' },
        { x: n.centerX - 1450, z: n.centerZ + 1350, height: 118, radius: 380, kind: 'granite_peak' },
      ];
    case 'outback_uluru':
      return [
        { x: n.centerX - 1300, z: n.centerZ + 1200, height: 155, radius: 450, kind: 'granite_peak' },
      ];
    default:
      return [];
  }
}

/**
 * Full deterministic regional terrain sampler returning both elevation and surface type
 * for rivers, canyons/valleys, waterfall basins, deserts, volcanoes, snow peaks, and coral lagoons.
 */
export function getRegionalTerrainInfo(
  x: number,
  z: number,
  n: NationDef,
): { height: number; surface: RegionalSurfaceKind } {
  const dx = x - n.centerX;
  const dz = z - n.centerZ;
  const dist = Math.hypot(dx, dz);
  const ang = Math.atan2(dz, dx);
  const coastR = getRegionalCoastRadius(ang, n);

  if (dist > coastR + 85) {
    return { height: -11.5, surface: 'ocean' };
  }

  // Smooth coastal shoreline shelf rising from -11.5m sea bed up to +1.8m island elevation
  if (dist > coastR) {
    const t = smooth01((coastR + 85 - dist) / 85);
    const h = -11.5 * (1 - t) + 1.8 * t;
    return {
      height: h,
      surface: h < -0.2 ? 'ocean' : n.terrainFeature === 'outback_uluru' ? 'coral_sand' : 'forest',
    };
  }

  // Keep central city core (~540m radius) and 640x440 military base pad cleanly protected & level
  const cityPad = smooth01((dist - 535) / 165);
  const dxBase = Math.max(0, Math.abs(x - n.baseX) - 350);
  const dzBase = Math.max(0, Math.abs(z - n.baseZ) - 250);
  const basePad = smoothstepPad(Math.hypot(dxBase, dzBase), 130);
  const padWeight = cityPad * basePad;

  const centerCoreProtect = smooth01((dist - 220) / 70);
  let riverTrench = 0; // 0..1 deep water cut (-1.45m)
  let canyonCarve = 0; // -ve canyon cut or +ve cliff ridge
  let desertMask = 0;
  let waterfallCliffBoost = 0;
  let waterfallPoolCut = 0;

  let bayWaterCut = 0;
  let libIslandMask = 0;

  if (n.terrainFeature === 'grand_canyon') {
    // USA: Winding Colorado River + Dramatic Red-Ochre Grand Canyon Cliffs & Western Mesas
    const riverZ = 960 + Math.cos(dx * 0.0022) * 190;
    const dRiv = Math.abs(dz - riverZ);
    if (dRiv < 72) riverTrench = Math.max(riverTrench, smooth01((72 - dRiv) / 28));
    else if (dRiv < 280) canyonCarve += smooth01((280 - dRiv) / 190) * 48;
    if (dx < -780) desertMask = smooth01((-dx - 780) / 240);

    // New York Harbor Bay & Liberty Island (world -5940, -8740 => dx = +860, dz = -140)
    const dLib = Math.hypot(dx - 860, dz + 140);
    if (dLib < 270) {
      const bayCut = smooth01((270 - dLib) / 36);
      libIslandMask = dLib < 92 ? smooth01((92 - dLib) / 18) : 0;
      bayWaterCut = bayCut * (1 - libIslandMask);
    }
  } else if (n.terrainFeature === 'himalayan_ganges') {
    // India: Sacred Ganges Canyon River + Himalayan Plunging Waterfall Basin
    const riverZ = 920 + Math.sin(dx * 0.002) * 180;
    const dRiv = Math.abs(dz - riverZ);
    if (dRiv < 74) riverTrench = Math.max(riverTrench, smooth01((74 - dRiv) / 30));
    else if (dRiv < 250) canyonCarve += smooth01((250 - dRiv) / 160) * 38;
    const wfx = dx + 1180;
    const wfz = dz - 740;
    if (Math.abs(wfx) < 150 && wfz > 40 && wfz < 340) {
      waterfallCliffBoost = Math.max(waterfallCliffBoost, smooth01((150 - Math.abs(wfx)) / 65) * 48);
    }
    const dPool = Math.hypot(wfx, wfz + 35);
    if (dPool < 95) waterfallPoolCut = Math.max(waterfallPoolCut, smooth01((95 - dPool) / 35));
  } else if (n.terrainFeature === 'seine_vineyards') {
    // France: Seine Waterway Ring + Mont Blanc Alpine Cascade
    const dMoat = Math.abs(dist - 435);
    const roadGap = Math.abs(dx) < 55 || Math.abs(dz) < 55;
    if (dMoat < 28 && !roadGap) {
      riverTrench = Math.max(riverTrench, smooth01((28 - dMoat) / 12) * 0.95);
    }
    const wfx = dx - 980;
    const wfz = dz - 960;
    if (Math.abs(wfx) < 130 && wfz > 30 && wfz < 280) {
      waterfallCliffBoost = Math.max(waterfallCliffBoost, smooth01((130 - Math.abs(wfx)) / 55) * 40);
    }
    const dPool = Math.hypot(wfx, wfz + 30);
    if (dPool < 88) waterfallPoolCut = Math.max(waterfallPoolCut, smooth01((88 - dPool) / 32));
  } else if (n.terrainFeature === 'tuscany_canals') {
    // Italy: Grand Canal + Tiber River + Tuscany Vineyards & Vesuvius Rim
    const tiberX = -470 + Math.sin(dz * 0.0022) * 75;
    const dTib = Math.abs(dx - tiberX);
    if (dTib < 44 && Math.abs(dz) < coastR - 40) {
      riverTrench = Math.max(riverTrench, smooth01((44 - dTib) / 18) * centerCoreProtect);
    }
    const valleyZ = -1020 + Math.sin(dx * 0.002) * 140;
    const dVal = Math.abs(dz - valleyZ);
    if (dVal > 50 && dVal < 260) {
      canyonCarve += smooth01((260 - dVal) / 180) * 34;
    }
  } else if (n.terrainFeature === 'yellow_gorges') {
    // China: Twin Yangtze/Huangpu Urban Canals + Towering Karst Gorges
    for (const cZ of [-340, 340]) {
      const dC = Math.abs(dz - cZ);
      if (dC < 36 && Math.abs(dx) < coastR - 60) {
        riverTrench = Math.max(riverTrench, smooth01((36 - dC) / 14) * centerCoreProtect);
      }
    }
  } else if (n.terrainFeature === 'bavarian_alps') {
    // Germany: Wide Rhine River + Bavarian Alpine Snow Massifs
    const rivZ = -1020 + Math.sin(dx * 0.0018) * 190;
    const dRiv = Math.abs(dz - rivZ);
    if (dRiv < 82) riverTrench = Math.max(riverTrench, smooth01((82 - dRiv) / 32));
  } else if (n.terrainFeature === 'thames_highlands') {
    // UK: Thames Harbor Estuary + Scottish Highland Cliffs
    if (dx > 420 && Math.abs(dz) < 70) {
      riverTrench = Math.max(riverTrench, smooth01((70 - Math.abs(dz)) / 24));
    }
    if (dist > coastR - 420 && dist < coastR - 75 && Math.abs(dz) > 180) {
      canyonCarve += 24;
    }
  } else if (n.terrainFeature === 'amazon_falls') {
    // Brazil: Twin Amazon River Delta Branches + Iguazu Waterfall Cliff
    const branch1 = Math.abs(dz - dx * 0.42 + 460);
    const branch2 = Math.abs(dz + dx * 0.36 - 480);
    const dB = Math.min(branch1, branch2);
    if (dB < 46) riverTrench = Math.max(riverTrench, smooth01((46 - dB) / 18) * centerCoreProtect);
    else if (dB < 200) canyonCarve += smooth01((200 - dB) / 140) * 28;
    const wfx = dx + 1120;
    const wfz = dz + 980;
    if (Math.abs(wfz) < 150 && wfx < -30 && wfx > -300) {
      waterfallCliffBoost = Math.max(waterfallCliffBoost, smooth01((150 - Math.abs(wfz)) / 60) * 48);
    }
    const dPool = Math.hypot(wfx - 30, wfz);
    if (dPool < 92) waterfallPoolCut = Math.max(waterfallPoolCut, smooth01((92 - dPool) / 32));
  } else if (n.terrainFeature === 'sahara_nile') {
    // Egypt: Golden Sahara Sand Dunes surrounding Lush Nile River Oasis
    if (dx < -720 || dz > 760) {
      desertMask = Math.max(
        dx < -720 ? smooth01((-dx - 720) / 200) : 0,
        dz > 760 ? smooth01((dz - 760) / 220) : 0,
      );
    }
    const nileX = 520 + Math.sin(dz * 0.0024) * 140;
    const dNile = Math.abs(dx - nileX);
    if (dNile < 68 && Math.abs(dz) < coastR - 60) {
      riverTrench = Math.max(riverTrench, smooth01((68 - dNile) / 26) * centerCoreProtect);
      desertMask *= 0.15;
    }
  } else if (n.terrainFeature === 'outback_uluru') {
    // Australia: Red Outback Desert + White Coral Beaches + Inner Great Barrier Lagoon + Uluru Sandstone Cliffs
    if (dz < -680 || dx < -850) {
      desertMask = Math.max(
        dx < -850 ? smooth01((-dx - 850) / 240) : 0,
        dz < -680 ? smooth01((-dz - 680) / 220) : 0,
      );
    }
    const dLag = Math.abs(dist - 1480);
    if (dLag < 150 && dx > 0 && dz > -200) {
      riverTrench = Math.max(riverTrench, smooth01((150 - dLag) / 55));
    }
    const wfx = dx + 1050;
    const wfz = dz - 920;
    if (Math.abs(wfx) < 120 && wfz > 30 && wfz < 240) {
      waterfallCliffBoost = Math.max(waterfallCliffBoost, smooth01((120 - Math.abs(wfx)) / 50) * 34);
    }
    const dPool = Math.hypot(wfx, wfz + 28);
    if (dPool < 78) waterfallPoolCut = Math.max(waterfallPoolCut, smooth01((78 - dPool) / 28));
  }

  let baseRelief = 0;
  if (desertMask > 0.01) {
    const dune =
      6.5 +
      Math.sin(dx * 0.0068 + dz * 0.0022) * 7.2 +
      Math.cos(dz * 0.0072 - dx * 0.0024) * 5.8 +
      Math.sin((dx - dz) * 0.014) * 2.4;
    baseRelief += dune * desertMask;
  }
  const greenWeight = 1 - desertMask;
  if (greenWeight > 0.01) {
    const hill =
      n.natureType === 'alpine_forest' || n.natureType === 'monsoon_peaks'
        ? 12 + Math.max(0, Math.sin(dx * 0.0038) * Math.cos(dz * 0.0038) * 24)
        : 6 + Math.sin(dx * 0.0036) * Math.cos(dz * 0.0036) * 11 + Math.max(0, Math.sin((dx + dz) * 0.0025)) * 7;
    baseRelief += hill * greenWeight;
  }

  let peakBoost = 0;
  let volcanoCraterLava = false;
  const peaks = getRegionalPeakSites(n);
  for (const pk of peaks) {
    const dp = Math.hypot(x - pk.x, z - pk.z);
    if (dp < pk.radius) {
      const u = 1 - dp / pk.radius;
      if (pk.kind === 'volcano') {
        if (u > 0.8) {
          const cu = (u - 0.8) / 0.2;
          peakBoost = Math.max(peakBoost, pk.height * 0.86 - cu * 42);
          if (cu > 0.35) volcanoCraterLava = true;
        } else {
          peakBoost = Math.max(peakBoost, Math.pow(u / 0.8, 1.35) * (pk.height * 0.86));
        }
      } else {
        const ridge = 1 + 0.14 * Math.sin(dp * 0.04 + (x - z) * 0.015);
        peakBoost = Math.max(peakBoost, Math.pow(u, 1.45) * pk.height * ridge);
      }
    }
  }

  const shoreBlend = smooth01((coastR - dist) / 110);
  let elevation =
    1.8 +
    Math.max(0, (baseRelief + canyonCarve + waterfallCliffBoost + peakBoost) * padWeight * shoreBlend);

  const activeRiverCut = Math.max(
    Math.max(riverTrench, waterfallPoolCut) * basePad * shoreBlend,
    bayWaterCut * shoreBlend,
  );
  if (activeRiverCut > 0.05) {
    elevation = elevation * (1 - activeRiverCut) + -1.65 * activeRiverCut;
  }
  if (libIslandMask > 0.01) {
    elevation = elevation * (1 - libIslandMask) + 4.2 * libIslandMask;
  }

  let surface: RegionalSurfaceKind = 'forest';
  if (elevation < -0.22) {
    surface = dist > coastR - 60 ? 'ocean' : 'river';
  } else if (libIslandMask > 0.35) {
    surface = 'urban';
  } else if (volcanoCraterLava) {
    surface = 'lava';
  } else if (n.terrainFeature === 'tuscany_canals' && peakBoost > 65 && dx < -400 && dz < -400) {
    surface = 'volcano';
  } else if (padWeight < 0.32 && activeRiverCut < 0.15) {
    surface = 'urban';
  } else if (desertMask > 0.35) {
    surface = n.terrainFeature === 'outback_uluru' && dx > -950 ? 'coral_sand' : 'desert';
  } else if ((n.natureType === 'alpine_forest' || n.natureType === 'monsoon_peaks') && elevation > 52) {
    surface = 'snow';
  } else if (n.natureType === 'alpine_meadow' && elevation > 72) {
    surface = 'snow';
  } else if (canyonCarve > 16 || waterfallCliffBoost > 12 || peakBoost > 75 || n.terrainFeature === 'grand_canyon' && canyonCarve > 10) {
    surface = n.natureType === 'canyon_mesa' ? 'desert' : 'canyon';
  } else if (n.natureType === 'mediterranean_olive') {
    surface = 'moss';
  } else if (n.terrainFeature === 'outback_uluru' && elevation < 3.0) {
    surface = 'coral_sand';
  }

  return { height: elevation, surface };
}

/**
 * Deterministic terrain height for each of the 10 Japanese city nations,
 * shaping wide flat city districts, 640x440 military base pads, rivers, canyons,
 * waterfall cliffs, desert dunes, volcanoes, and giant mountain peaks.
 */
export function computeRegionalNationTerrainHeight(x: number, z: number, n: NationDef): number {
  return getRegionalTerrainInfo(x, z, n).height;
}

/**
 * Pure grand-strategy & coalition war simulator governing all 12 nations:
 * - Occupy & force surrender via Boss takedown or Military conquest
 * - Recruit surrendered nations into active allies & launch joint invasions
 * - Dynamic AI defensive alliances formed automatically by defending nations based on war balance
 * - Choose any occupied/conquered nation's capital as Respawn point
 * - Tracks force strength, territory %, frontline movements, and timeline history for the War Dashboard
 */
export interface NationWarSaveData {
  states: NationRuntimeState[];
  activeTargetNationId: NationId | null;
  respawnNationId: NationId;
  history: WarHistoryPoint[];
  diplomaticLog: string[];
  simTick: number;
  historyTimer: number;
  economyTimer: number;
  allianceCooldown: number;
  warOutcome: WarOutcome;
  branchAssignments: Record<MilitaryBranch, MilitaryAssignment>;
}

export class NationWarManager {
  private states: Map<NationId, NationRuntimeState> = new Map();
  private activeTargetNationId: NationId | null = null;
  private respawnNationId: NationId = 'tsukuba';
  private history: WarHistoryPoint[] = [];
  private diplomaticLog: string[] = [];
  private simTick = 0;
  private historyTimer = 0;
  private economyTimer = 0;
  private allianceCooldown = 0;
  private warOutcome: WarOutcome = 'ongoing';
  private branchAssignments: Record<MilitaryBranch, MilitaryAssignment> = {
    army: { mode: 'attack_nation', nationId: 'arcadia' },
    navy: { mode: 'attack_nation', nationId: 'arcadia' },
    air: { mode: 'attack_nation', nationId: 'arcadia' },
  };

  constructor() {
    this.reset();
  }

  reset() {
    this.states.clear();
    this.activeTargetNationId = null;
    this.respawnNationId = 'tsukuba';
    this.simTick = 0;
    this.historyTimer = 0;
    this.economyTimer = 0;
    this.allianceCooldown = 0;
    this.warOutcome = 'ongoing';
    this.branchAssignments = {
      army: { mode: 'attack_nation', nationId: 'arcadia' },
      navy: { mode: 'attack_nation', nationId: 'arcadia' },
      air: { mode: 'attack_nation', nationId: 'arcadia' },
    };

    const totalSqKm = NATION_DEFS.reduce((acc, d) => acc + d.initialForces.territorySqKm, 0);
    for (const def of NATION_DEFS) {
      this.states.set(def.id, {
        id: def.id,
        jpName: def.jpName,
        capitalName: def.capitalName,
        baseName: def.baseName,
        color: def.color,
        status: 'neutral',
        centerX: def.centerX,
        centerZ: def.centerZ,
        leaderName: def.leaderName,
        leaderAlive: true,
        leaderHp: 900,
        leaderMaxHp: 900,
        leaderDistMeters: Math.round(Math.hypot(def.centerX, def.centerZ)),
        army: def.initialForces.army,
        navy: def.initialForces.navy,
        air: def.initialForces.air,
        treasury: def.initialForces.treasury,
        maxTreasury: def.initialForces.treasury * 3,
        production: def.initialForces.production,
        territorySqKm: def.initialForces.territorySqKm,
        territoryPct: Math.round((def.initialForces.territorySqKm / totalSqKm) * 1000) / 10,
        alliedWith: [],
        conquered: false,
        isRespawnCapital: def.id === 'tsukuba',
      });
    }

    this.diplomaticLog = [
      '世界12カ国・群雄割拠体制：各国の初期戦力は固定。10秒毎に生産力分の財力が増え、同盟国の戦力・財力を統合して制覇せよ。',
    ];
    this.history = [this.buildHistoryPoint('開戦前')];
  }

  private addLog(msg: string) {
    this.diplomaticLog.unshift(msg);
    if (this.diplomaticLog.length > 10) {
      this.diplomaticLog.length = 10;
    }
  }

  private getTotalTerritory(): number {
    let sum = 0;
    for (const s of this.states.values()) sum += s.territorySqKm;
    return Math.max(1, sum);
  }

  private recalculateTerritoryPercentages() {
    const total = this.getTotalTerritory();
    for (const s of this.states.values()) {
      s.territoryPct = Math.round((s.territorySqKm / total) * 1000) / 10;
    }
  }

  private buildHistoryPoint(label?: string): WarHistoryPoint {
    let playerTerr = 0;
    let enemyTerr = 0;
    let neutralTerr = 0;
    let playerPower = 0;
    let enemyPower = 0;
    const total = this.getTotalTerritory();

    for (const s of this.states.values()) {
      const power = s.army + s.navy * 2 + s.air * 2;
      if (s.status === 'player_controlled' || s.status === 'allied' || s.status === 'surrendered') {
        playerTerr += s.territorySqKm;
        playerPower += power;
      } else if (s.status === 'at_war' || s.status === 'enemy_ally') {
        enemyTerr += s.territorySqKm;
        enemyPower += power;
      } else {
        neutralTerr += s.territorySqKm;
      }
    }

    return {
      tick: this.simTick,
      label: label ?? `T+${this.simTick * 4}s`,
      playerPct: Math.round((playerTerr / total) * 1000) / 10,
      enemyPct: Math.round((enemyTerr / total) * 1000) / 10,
      neutralPct: Math.round((neutralTerr / total) * 1000) / 10,
      playerPower,
      enemyPower,
    };
  }

  public getState(id: NationId): NationRuntimeState {
    return this.states.get(id)!;
  }

  public getControlledOrAlliedIds(): NationId[] {
    const ids: NationId[] = [];
    for (const s of this.states.values()) {
      if (s.status === 'player_controlled' || s.status === 'allied') ids.push(s.id);
    }
    return ids;
  }

  public getConqueredIds(): NationId[] {
    const ids: NationId[] = [];
    for (const s of this.states.values()) {
      if (s.conquered) ids.push(s.id);
    }
    return ids;
  }

  public getEnemyNationIds(): NationId[] {
    const ids: NationId[] = [];
    for (const s of this.states.values()) {
      if (s.status === 'at_war' || s.status === 'enemy_ally') ids.push(s.id);
    }
    return ids;
  }

  public isEnemyNation(id: NationId): boolean {
    const st = this.states.get(id);
    return Boolean(st && (st.status === 'at_war' || st.status === 'enemy_ally'));
  }

  public isFriendlyNation(id: NationId): boolean {
    const st = this.states.get(id);
    return Boolean(st && (st.status === 'player_controlled' || st.status === 'allied'));
  }

  public getRespawnNationId(): NationId {
    return this.respawnNationId;
  }

  public setRespawnNation(id: NationId): { ok: boolean; capitalName: string; message: string } {
    const st = this.states.get(id);
    if (!st || (!st.conquered && id !== 'tsukuba')) {
      return {
        ok: false,
        capitalName: '',
        message: '占拠済みの国の首都のみ復活地に設定できます。',
      };
    }
    for (const s of this.states.values()) {
      s.isRespawnCapital = s.id === id;
    }
    this.respawnNationId = id;
    const def = getNationDef(id);
    this.addLog(`リスポーン地を「${def.capitalName}（${def.jpName}）」に設定。`);
    return {
      ok: true,
      capitalName: def.capitalName,
      message: `復活地点を ${def.capitalName} に設定しました！`,
    };
  }

  public getBranchAssignments(): Record<MilitaryBranch, MilitaryAssignment> {
    return {
      army: { ...this.branchAssignments.army },
      navy: { ...this.branchAssignments.navy },
      air: { ...this.branchAssignments.air },
    };
  }

  public setBranchAssignment(
    branch: MilitaryBranch,
    assignment: MilitaryAssignment,
  ): { ok: boolean; message: string } {
    this.branchAssignments[branch] = { ...assignment };
    const branchLabel = branch === 'army' ? '陸軍' : branch === 'navy' ? '海軍' : '空軍';
    if (assignment.mode === 'escort_player') {
      const msg = `${branchLabel}を「プレイヤー護衛」に配置しました。`;
      this.addLog(msg);
      return { ok: true, message: msg };
    }
    const targetDef = getNationDef(assignment.nationId);
    if (assignment.mode === 'defend_nation') {
      const msg = `${branchLabel}を「${targetDef.capitalName} 防衛」に配置しました。`;
      this.addLog(msg);
      return { ok: true, message: msg };
    }
    if (!this.isEnemyNation(assignment.nationId) && !this.isFriendlyNation(assignment.nationId)) {
      this.activeTargetNationId = assignment.nationId;
    }
    const msg = `${branchLabel}の攻撃目標を「${targetDef.capitalName}」に指定しました。`;
    this.addLog(msg);
    return { ok: true, message: msg };
  }

  public setAllBranchesOrder(
    order: ForceCommandOrder,
    homeNationId: NationId,
    targetNationId: NationId,
  ) {
    const next: MilitaryAssignment =
      order === 'escort_player'
        ? { mode: 'escort_player' }
        : order === 'defend_empire'
          ? { mode: 'defend_nation', nationId: homeNationId }
          : { mode: 'attack_nation', nationId: targetNationId };
    this.branchAssignments = {
      army: { ...next },
      navy: { ...next },
      air: { ...next },
    };
  }

  public getCoalitionEconomy(): { treasury: number; production: number } {
    let treasury = 0;
    let production = 0;
    for (const s of this.states.values()) {
      if (s.status === 'player_controlled' || s.status === 'allied') {
        treasury += s.treasury;
        production += s.production;
      }
    }
    return { treasury, production };
  }

  public getWarOutcome(): WarOutcome {
    return this.warOutcome;
  }

  /**
   * Occupies a nation after defeating its leader or winning the war.
   * Preserves fixed military cap (never inflates troops above initialForces).
   */
  public conquerNation(id: NationId, asPrimaryCapital = false): string {
    const st = this.states.get(id);
    if (!st) return '';
    const hasPrimary = Array.from(this.states.values()).some((n) => n.status === 'player_controlled');
    st.conquered = true;
    st.leaderAlive = false;
    st.leaderHp = 0;
    st.alliedWith = [];

    const def = getNationDef(id);
    // Keep surviving forces strictly <= initial fixed military (no free troop inflation)
    st.army = Math.min(def.initialForces.army, Math.max(st.army, Math.min(def.initialForces.army, 6)));
    st.navy = Math.min(def.initialForces.navy, Math.max(st.navy, Math.min(def.initialForces.navy, 3)));
    st.air = Math.min(def.initialForces.air, Math.max(st.air, Math.min(def.initialForces.air, 3)));

    if (asPrimaryCapital || !hasPrimary) {
      st.status = 'player_controlled';
      this.setRespawnNation(id);
      const defaultEnemy: NationId = id === 'arcadia' ? 'tsukuba' : 'arcadia';
      for (const br of ['army', 'navy', 'air'] as const) {
        if (this.branchAssignments[br].mode === 'attack_nation') {
          this.branchAssignments[br] = { mode: 'attack_nation', nationId: defaultEnemy };
        }
      }
      this.addLog(`${def.jpName} を完全掌握！財力(${st.treasury})・生産力(${st.production})と陸海空の指揮権を獲得。`);
    } else {
      st.status = 'surrendered';
      this.addLog(`${def.jpName} が降伏！「仲間に編入」で兵力・財力・生産力を自軍に統合可能！`);
    }

    if (this.activeTargetNationId === id) {
      this.activeTargetNationId = null;
    }
    this.recalculateTerritoryPercentages();
    const allConquered = Array.from(this.states.values()).every((n) => n.conquered);
    if (allConquered) {
      this.warOutcome = 'player_victorious';
    }
    this.simTick++;
    this.history.push(this.buildHistoryPoint(`${def.capitalName}占領`));
    if (this.history.length > 24) this.history.shift();
    return `${def.jpName} を占拠・降伏させた！`;
  }

  /**
   * Formally recruits a surrendered nation into the player's invasion coalition,
   * assimilating its remaining military, treasury, and production into the coalition.
   */
  public recruitSurrenderedNation(id: NationId): { ok: boolean; message: string } {
    const st = this.states.get(id);
    if (!st || st.status !== 'surrendered') {
      return { ok: false, message: '降伏済みの国家のみ仲間に編入できます。' };
    }
    st.status = 'allied';
    const def = getNationDef(id);
    this.addLog(
      `同盟締結：${def.jpName} が味方軍に加入！財力+${st.treasury}・生産力+${st.production}を統合。`,
    );
    this.simTick++;
    this.history.push(this.buildHistoryPoint(`${def.capitalName}同盟`));
    if (this.history.length > 24) this.history.shift();
    return {
      ok: true,
      message: `${def.jpName} を仲間に編入！財力(${st.treasury})・生産力(${st.production})を自軍に統合！`,
    };
  }

  /**
   * Declares war against a target nation, engaging all player + allied nations,
   * and letting the defending nation dynamically form defensive alliances based on war balance.
   */
  public declareWarAgainst(targetId: NationId): { ok: boolean; newAllies: NationId[]; message: string } {
    const target = this.states.get(targetId);
    if (!target || target.status === 'player_controlled' || target.status === 'allied' || target.status === 'surrendered') {
      return { ok: false, newAllies: [], message: '自軍・降伏済み国家には宣戦できません。' };
    }
    this.warOutcome = 'ongoing';
    target.status = 'at_war';
    this.activeTargetNationId = targetId;
    for (const br of ['army', 'navy', 'air'] as const) {
      const a = this.branchAssignments[br];
      if (a.mode === 'attack_nation' && !this.isEnemyNation(a.nationId)) {
        this.branchAssignments[br] = { mode: 'attack_nation', nationId: targetId };
      }
    }
    const def = getNationDef(targetId);
    this.addLog(`開戦宣言：連合軍が ${def.jpName} への侵攻を開始！`);

    const newAllies = this.evaluateDynamicAlliances(targetId);
    this.simTick++;
    this.history.push(this.buildHistoryPoint(`${def.capitalName}開戦`));
    if (this.history.length > 24) this.history.shift();
    const allyNames = newAllies.map((aid) => getNationDef(aid).capitalName).join('・');
    const message =
      newAllies.length > 0
        ? `${def.jpName} と開戦！敵国は戦況に応じ ${allyNames} と防衛同盟を結成！`
        : `${def.jpName} への全面侵攻を開始！`;
    return { ok: true, newAllies, message };
  }

  public declareCeasefireAll(): string {
    for (const s of this.states.values()) {
      if (s.status === 'at_war' || s.status === 'enemy_ally') {
        s.status = 'neutral';
        s.alliedWith = [];
      }
    }
    this.activeTargetNationId = null;
    this.addLog('全戦線で一時停戦を宣言。');
    this.simTick++;
    this.history.push(this.buildHistoryPoint('停戦'));
    if (this.history.length > 24) this.history.shift();
    return '全戦線で停戦しました。';
  }

  /**
   * Defending nations autonomously evaluate coalition power imbalance and form
   * defensive pacts with nearby/neutral nations during live war.
   */
  public evaluateDynamicAlliances(defenderId: NationId): NationId[] {
    const defender = this.states.get(defenderId);
    if (!defender || (defender.status !== 'at_war' && defender.status !== 'enemy_ally')) {
      return [];
    }

    let playerPower = 0;
    let enemyPower = 0;
    for (const s of this.states.values()) {
      const p = s.army + s.navy * 2 + s.air * 2;
      if (s.status === 'player_controlled' || s.status === 'allied') playerPower += p;
      else if (s.status === 'at_war' || s.status === 'enemy_ally') enemyPower += p;
    }

    playerPower = Math.max(playerPower, 85);

    const joined: NationId[] = [];
    const desiredAllies = playerPower > enemyPower * 1.15 ? 2 : playerPower > enemyPower * 0.7 ? 1 : 0;
    if (desiredAllies === 0) return [];

    const candidates = Array.from(this.states.values())
      .filter(
        (n) =>
          n.id !== defenderId &&
          n.id !== this.respawnNationId &&
          n.status === 'neutral' &&
          !n.conquered,
      )
      .sort(
        (a, b) =>
          Math.hypot(a.centerX - defender.centerX, a.centerZ - defender.centerZ) -
          Math.hypot(b.centerX - defender.centerX, b.centerZ - defender.centerZ),
      );

    for (const cand of candidates.slice(0, desiredAllies)) {
      cand.status = 'enemy_ally';
      if (!defender.alliedWith.includes(cand.id)) defender.alliedWith.push(cand.id);
      if (!cand.alliedWith.includes(defenderId)) cand.alliedWith.push(defenderId);
      joined.push(cand.id);
    }

    if (joined.length > 0) {
      const names = joined.map((id) => getNationDef(id).jpName).join('・');
      this.addLog(`緊急同盟：${getNationDef(defenderId).jpName} が戦況不利を受け ${names} と軍事同盟を締結！`);
    }
    return joined;
  }

  /**
   * Recruits/deploys additional military units ONLY by spending coalition treasury and meeting production capacity.
   */
  public deployBranch(nationId: NationId, branch: MilitaryBranch): { ok: boolean; message: string } {
    const st = this.states.get(nationId);
    if (!st || (st.status !== 'player_controlled' && st.status !== 'allied')) {
      return {
        ok: false,
        message: '直轄または同盟済みの国家のみ財力・生産力で増強できます（降伏国は先に仲間編入が必要）。',
      };
    }

    const spec = BRANCH_DEPLOY_COST[branch];
    const eco = this.getCoalitionEconomy();
    if (eco.production < spec.minProduction) {
      return {
        ok: false,
        message: `生産力不足（必要 ${spec.minProduction} / 現在 ${eco.production}）`,
      };
    }
    if (eco.treasury < spec.treasuryCost) {
      return {
        ok: false,
        message: `財力不足（必要 ¥${spec.treasuryCost} / 連合財力 ¥${eco.treasury}）`,
      };
    }

    // Deduct treasury from selected nation first, then coalition allies
    let remCost = spec.treasuryCost;
    const payFromSelected = Math.min(st.treasury, remCost);
    st.treasury -= payFromSelected;
    remCost -= payFromSelected;
    if (remCost > 0) {
      for (const s of this.states.values()) {
        if ((s.status === 'player_controlled' || s.status === 'allied') && s.id !== st.id && remCost > 0) {
          const take = Math.min(s.treasury, remCost);
          s.treasury -= take;
          remCost -= take;
        }
      }
    }

    st[branch] += spec.unitsAdded;
    this.addLog(
      `${st.jpName} で財力${spec.treasuryCost}・生産力${spec.minProduction}を消費し ${spec.label} (+${spec.unitsAdded}) を編成！`,
    );
    return { ok: true, message: `${st.capitalName}で${spec.label}(+${spec.unitsAdded})を編成！（財力-${spec.treasuryCost}）` };
  }

  public syncLeaderStatus(
    id: NationId,
    alive: boolean,
    hp: number,
    maxHp: number,
    playerX: number,
    playerZ: number,
  ) {
    const st = this.states.get(id);
    if (!st) return;
    const def = getNationDef(id);
    st.leaderAlive = alive;
    st.leaderHp = Math.max(0, Math.round(hp));
    st.leaderMaxHp = maxHp;
    st.leaderDistMeters = Math.round(Math.hypot(def.centerX - playerX, def.centerZ - playerZ));
  }

  /**
   * Advances real-time theater economy (treasury/production), combat attrition weighted by branchAssignments,
   * enemy collapse on military/treasury depletion, and player coalition defeat if below MIN_WAR_MILITARY or MIN_WAR_TREASURY.
   */
  public stepSimulation(dt: number): string | null {
    const enemies = this.getEnemyNationIds();
    const friendlies = this.getControlledOrAlliedIds();

    this.historyTimer += dt;
    this.economyTimer += dt;
    this.allianceCooldown = Math.max(0, this.allianceCooldown - dt);

    // Every 10 seconds, each nation's treasury increases by its exact production count (capped at maxTreasury)
    while (this.economyTimer >= 10) {
      this.economyTimer -= 10;
      for (const s of this.states.values()) {
        s.treasury = Math.min(s.maxTreasury, s.treasury + s.production);
      }
    }

    if (this.historyTimer < 3.5) return null;
    this.historyTimer = 0;

    if (enemies.length === 0) return null;
    this.simTick++;

    let toastEvent: string | null = null;

    if (this.allianceCooldown <= 0 && this.activeTargetNationId) {
      const newAllies = this.evaluateDynamicAlliances(this.activeTargetNationId);
      if (newAllies.length > 0) {
        this.allianceCooldown = 18;
        toastEvent = `戦況変化：敵国が ${newAllies.map((i) => getNationDef(i).capitalName).join('・')} と同盟！`;
      }
    }

    // Active war upkeep drains treasury for both warring coalitions
    for (const eid of enemies) {
      const es = this.states.get(eid)!;
      const upkeep = Math.round((es.army * 0.4 + es.navy * 0.9 + es.air * 0.85) * 0.55);
      es.treasury = Math.max(0, es.treasury - upkeep);
    }
    for (const fid of friendlies) {
      const fs = this.states.get(fid)!;
      const upkeep = Math.round((fs.army * 0.35 + fs.navy * 0.75 + fs.air * 0.7) * 0.5);
      fs.treasury = Math.max(0, fs.treasury - upkeep);
    }

    // Factor per-branch assignments into attack & defense power
    const sumBranch = (b: MilitaryBranch) =>
      friendlies.reduce((sum, id) => sum + this.states.get(id)![b], 0);
    const armyTotal = sumBranch('army');
    const navyTotal = sumBranch('navy');
    const airTotal = sumBranch('air');

    const targetId = this.activeTargetNationId ?? enemies[0];
    const target = this.states.get(targetId);

    const branchOffensiveWeight = (b: MilitaryBranch, mult: number) => {
      const assign = this.branchAssignments[b];
      if (assign.mode === 'attack_nation') {
        return (assign.nationId === targetId ? 1.2 : 0.85) * mult;
      }
      if (assign.mode === 'defend_nation') return 0.45 * mult;
      return 0.25 * mult; // escort_player focuses on player rather than frontline push
    };

    const rawPlayerAttackPower =
      armyTotal * branchOffensiveWeight('army', 1) +
      navyTotal * branchOffensiveWeight('navy', 2) +
      airTotal * branchOffensiveWeight('air', 2);

    const playerPower = Math.max(friendlies.length > 0 ? 15 : 85, rawPlayerAttackPower);
    const enemyPower = Math.max(
      1,
      enemies.reduce((sum, id) => {
        const s = this.states.get(id)!;
        return sum + s.army + s.navy * 2 + s.air * 2;
      }, 0),
    );

    const defendingBonus = (['army', 'navy', 'air'] as const).some(
      (b) =>
        this.branchAssignments[b].mode === 'defend_nation' &&
        friendlies.includes(this.branchAssignments[b].nationId),
    )
      ? 0.6
      : 1.0;

    const ratio = playerPower / enemyPower;

    if (target && (target.status === 'at_war' || target.status === 'enemy_ally')) {
      const playerDmg = Math.max(1, Math.round(2 + ratio * 2.4));
      const enemyDmg = Math.max(1, Math.round((2 / Math.max(0.5, ratio)) * defendingBonus));

      target.army = Math.max(0, target.army - playerDmg);
      if (this.simTick % 2 === 0) target.navy = Math.max(0, target.navy - 1);
      if (this.simTick % 2 === 1) target.air = Math.max(0, target.air - 1);

      const territoryShift = Math.min(target.territorySqKm * 0.16, 2.5 * Math.min(2.2, ratio));
      target.territorySqKm = Math.max(8, Math.round((target.territorySqKm - territoryShift) * 10) / 10);

      const leadFriendly = this.states.get(friendlies[0] ?? 'tsukuba')!;
      if (friendlies.length > 0) {
        leadFriendly.territorySqKm = Math.round((leadFriendly.territorySqKm + territoryShift) * 10) / 10;
        leadFriendly.army = Math.max(0, leadFriendly.army - enemyDmg);
        if (this.simTick % 3 === 0 && leadFriendly.navy > 0) leadFriendly.navy = Math.max(0, leadFriendly.navy - 1);
        if (this.simTick % 3 === 1 && leadFriendly.air > 0) leadFriendly.air = Math.max(0, leadFriendly.air - 1);
      }

      const def = getNationDef(target.id);
      const totalRemain = target.army + target.navy + target.air;
      if (
        totalRemain < MIN_WAR_MILITARY ||
        target.treasury < MIN_WAR_TREASURY ||
        target.territorySqKm <= def.initialForces.territorySqKm * 0.25
      ) {
        toastEvent = this.conquerNation(target.id, false);
      }
    }

    // Check Player Coalition Defeat when player owns at least one nation and is at war
    if (friendlies.length > 0 && this.getEnemyNationIds().length > 0) {
      const playerMil = friendlies.reduce((sum, id) => {
        const s = this.states.get(id)!;
        return sum + s.army + s.navy + s.air;
      }, 0);
      const playerEco = this.getCoalitionEconomy();
      if (playerMil < MIN_WAR_MILITARY || playerEco.treasury < MIN_WAR_TREASURY) {
        this.warOutcome = 'player_defeated';
        for (const fid of friendlies) {
          const fs = this.states.get(fid)!;
          fs.territorySqKm = Math.max(20, Math.round(fs.territorySqKm * 0.85 * 10) / 10);
          fs.treasury = Math.max(fs.treasury, MIN_WAR_TREASURY + 160);
          const def = getNationDef(fid);
          if (fs.army + fs.navy + fs.air < MIN_WAR_MILITARY) {
            fs.army = Math.min(def.initialForces.army, Math.max(fs.army, 10));
          }
        }
        this.declareCeasefireAll();
        const reason = playerMil < MIN_WAR_MILITARY ? '軍事力' : '財力';
        this.addLog(`敗戦：連合軍の${reason}が戦争継続基準を下回り、敗戦・強制停戦となりました！`);
        toastEvent = `【敗戦】${reason}が限界を下回り戦争に敗北！財力・生産力で再建せよ`;
      }
    }

    this.recalculateTerritoryPercentages();
    this.history.push(this.buildHistoryPoint());
    if (this.history.length > 24) {
      this.history.shift();
    }

    return toastEvent;
  }

  public getSnapshot(playerX: number, playerZ: number): WarDashboardSnapshot {
    const nations: NationRuntimeState[] = [];
    const playerCoalitionForce = { army: 0, navy: 0, air: 0 };
    const enemyCoalitionForce = { army: 0, navy: 0, air: 0 };
    let playerCoalitionTreasury = 0;
    let playerCoalitionProduction = 0;
    let enemyCoalitionTreasury = 0;
    let enemyCoalitionProduction = 0;

    for (const def of NATION_DEFS) {
      const s = this.states.get(def.id)!;
      const dist = Math.round(Math.hypot(def.centerX - playerX, def.centerZ - playerZ));
      const copy: NationRuntimeState = { ...s, leaderDistMeters: dist, alliedWith: [...s.alliedWith] };
      nations.push(copy);

      if (s.status === 'player_controlled' || s.status === 'allied') {
        playerCoalitionForce.army += s.army;
        playerCoalitionForce.navy += s.navy;
        playerCoalitionForce.air += s.air;
        playerCoalitionTreasury += s.treasury;
        playerCoalitionProduction += s.production;
      } else if (s.status === 'at_war' || s.status === 'enemy_ally') {
        enemyCoalitionForce.army += s.army;
        enemyCoalitionForce.navy += s.navy;
        enemyCoalitionForce.air += s.air;
        enemyCoalitionTreasury += s.treasury;
        enemyCoalitionProduction += s.production;
      }
    }

    const frontlines: WarFrontlineEvent[] = [];
    const friendlies = this.getControlledOrAlliedIds();
    const enemies = this.getEnemyNationIds();
    const primaryOriginId =
      friendlies[0] ?? (this.states.get('tsukuba')?.conquered ? 'tsukuba' : 'tsukuba');

    if (enemies.length > 0) {
      const defaultTargetId = this.activeTargetNationId ?? enemies[0];
      const origins = friendlies.length > 0 ? friendlies.slice(0, 4) : [primaryOriginId];

      // Reflect per-branch target assignments on frontline vectors too!
      const attackTargets = new Set<NationId>([defaultTargetId]);
      for (const br of ['army', 'navy', 'air'] as const) {
        const a = this.branchAssignments[br];
        if (a.mode === 'attack_nation' && this.isEnemyNation(a.nationId)) {
          attackTargets.add(a.nationId);
        }
      }

      for (const tId of attackTargets) {
        const targetState = this.states.get(tId)!;
        origins.forEach((fid, idx) => {
          const from = this.states.get(fid)!;
          frontlines.push({
            id: `fl_p_${fid}_${tId}`,
            fromNationId: fid,
            toNationId: tId,
            fromX: from.centerX,
            fromZ: from.centerZ,
            toX: targetState.centerX,
            toZ: targetState.centerZ,
            intensity: idx === 0 ? 1 : 0.72,
            attackerSide: 'player',
            label: `${from.capitalName} → ${targetState.capitalName} 侵攻`,
          });
        });
      }

      enemies.forEach((eid) => {
        const enemy = this.states.get(eid)!;
        const dest = this.states.get(primaryOriginId)!;
        frontlines.push({
          id: `fl_e_${eid}_${primaryOriginId}`,
          fromNationId: eid,
          toNationId: primaryOriginId,
          fromX: enemy.centerX,
          fromZ: enemy.centerZ,
          toX: dest.centerX,
          toZ: dest.centerZ,
          intensity: eid === defaultTargetId ? 0.85 : 0.6,
          attackerSide: 'enemy',
          label: `${enemy.capitalName} 反攻作戦`,
        });
      });
    }

    return {
      nations,
      frontlines,
      history: [...this.history],
      activeTargetNationId: this.activeTargetNationId,
      respawnNationId: this.respawnNationId,
      playerCoalitionForce,
      enemyCoalitionForce,
      playerCoalitionTreasury,
      playerCoalitionProduction,
      enemyCoalitionTreasury,
      enemyCoalitionProduction,
      defeatThresholds: { minMilitary: MIN_WAR_MILITARY, minTreasury: MIN_WAR_TREASURY },
      warOutcome: this.warOutcome,
      branchAssignments: this.getBranchAssignments(),
      diplomaticLog: [...this.diplomaticLog],
      worldExtentMeters: WORLD_EXTENT_6X_HALF * 2,
    };
  }

  public exportSaveData(): NationWarSaveData {
    const states: NationRuntimeState[] = [];
    for (const def of NATION_DEFS) {
      const s = this.states.get(def.id);
      if (s) {
        states.push({ ...s, alliedWith: [...s.alliedWith] });
      }
    }
    return {
      states,
      activeTargetNationId: this.activeTargetNationId,
      respawnNationId: this.respawnNationId,
      history: this.history.map((h) => ({ ...h })),
      diplomaticLog: [...this.diplomaticLog],
      simTick: this.simTick,
      historyTimer: this.historyTimer,
      economyTimer: this.economyTimer,
      allianceCooldown: this.allianceCooldown,
      warOutcome: this.warOutcome,
      branchAssignments: this.getBranchAssignments(),
    };
  }

  public loadSaveData(data?: Partial<NationWarSaveData> | null) {
    this.reset();
    if (!data) return;
    if (Array.isArray(data.states)) {
      for (const savedState of data.states) {
        if (!savedState?.id || !this.states.has(savedState.id)) continue;
        this.states.set(savedState.id, {
          ...this.states.get(savedState.id)!,
          ...savedState,
          alliedWith: Array.isArray(savedState.alliedWith) ? [...savedState.alliedWith] : [],
        });
      }
    }
    if (data.activeTargetNationId !== undefined) {
      this.activeTargetNationId = data.activeTargetNationId;
    }
    if (data.respawnNationId && this.states.has(data.respawnNationId)) {
      this.respawnNationId = data.respawnNationId;
      for (const s of this.states.values()) {
        s.isRespawnCapital = s.id === this.respawnNationId;
      }
    }
    if (Array.isArray(data.history) && data.history.length > 0) {
      this.history = data.history.map((h) => ({ ...h }));
    }
    if (Array.isArray(data.diplomaticLog) && data.diplomaticLog.length > 0) {
      this.diplomaticLog = data.diplomaticLog.slice(0, 10);
    }
    if (typeof data.simTick === 'number') this.simTick = data.simTick;
    if (typeof data.historyTimer === 'number') this.historyTimer = data.historyTimer;
    if (typeof data.economyTimer === 'number') this.economyTimer = data.economyTimer;
    if (typeof data.allianceCooldown === 'number') this.allianceCooldown = data.allianceCooldown;
    if (data.warOutcome) this.warOutcome = data.warOutcome;
    if (data.branchAssignments) {
      this.branchAssignments = {
        army: { ...(data.branchAssignments.army ?? { mode: 'attack_nation', nationId: 'arcadia' }) },
        navy: { ...(data.branchAssignments.navy ?? { mode: 'attack_nation', nationId: 'arcadia' }) },
        air: { ...(data.branchAssignments.air ?? { mode: 'attack_nation', nationId: 'arcadia' }) },
      };
    }
    this.recalculateTerritoryPercentages();
  }
}
