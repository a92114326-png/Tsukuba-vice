import {
  BiomeType,
  BuildingCollider,
  ControlledNationSide,
  FacilityDef,
  FactionId,
  GameMode,
  HeatProfile,
  MissionDef,
  NationId,
  ProtagonistId,
  ProtagonistProfile,
  RelationshipStage,
  SnsPost,
  VehicleKind,
  WeaponDef,
  WeaponId,
} from './types';

export interface ModeRules {
  warTheaterEnabled: boolean;
  freeWantedEnabled: boolean;
  baseIntrusionAlertsEnabled: boolean;
  retroactiveConquestAutoSkip: boolean;
  aggressiveWildlifeEnabled: boolean;
  storyCutscenesEnabled: boolean;
  partnerAutoFireEnabled: boolean;
}

export function getModeRules(mode: GameMode): ModeRules {
  if (mode === 'story') {
    return {
      warTheaterEnabled: false,
      freeWantedEnabled: false,
      baseIntrusionAlertsEnabled: false,
      retroactiveConquestAutoSkip: false,
      aggressiveWildlifeEnabled: false,
      storyCutscenesEnabled: true,
      partnerAutoFireEnabled: false,
    };
  }
  return {
    warTheaterEnabled: true,
    freeWantedEnabled: true,
    baseIntrusionAlertsEnabled: true,
    retroactiveConquestAutoSkip: true,
    aggressiveWildlifeEnabled: true,
    storyCutscenesEnabled: false,
    partnerAutoFireEnabled: true,
  };
}
import {
  computeRegionalNationTerrainHeight,
  findRegionalNationAt,
  WORLD_EXTENT_6X_HALF,
} from './nationWarSystem';

// Tsukuba Station center (Lat: 36.0825, Lon: 140.1117) in EPSG:3857 Web Mercator
export const TSUKUBA_ORIGIN = {
  lat: 36.0825,
  lon: 140.1117,
  mercatorX: 15597160.3,
  mercatorY: 4312018.8,
  groundZ: 25.0,
  cosLat: Math.cos((36.0825 * Math.PI) / 180),
};

export const WORLD_HALF_EXTENT = WORLD_EXTENT_6X_HALF; // 27km x 27km (~6.25x area) 12-nation archipelago open world

export const GREAT_LAKE = {
  x: 4820,
  z: 0,
  radius: 330,
};

export const DICTATORSHIP_START_X = 2950; // >1800m across the sea from Tsukuba coast (1106)

export type IslandSizeId = 'large' | 'medium' | 'small';

export interface IslandDef {
  id: string;
  sizeClass: IslandSizeId;
  name: string;
  x: number;
  z: number;
  radius: number;
  peakHeight: number;
  boatX: number;
  boatZ: number;
  fuelPadX: number;
  fuelPadZ: number;
  fuelPadElevation: number;
}

export const ISLANDS: IslandDef[] = [
  {
    id: 'large',
    sizeClass: 'large',
    name: '蒼樹大島（無人島・大）',
    x: 2050,
    z: -450,
    radius: 270,
    peakHeight: 26,
    boatX: 1765,
    boatZ: -450,
    fuelPadX: 1905,
    fuelPadZ: -450,
    fuelPadElevation: 6.2,
  },
  {
    id: 'medium',
    sizeClass: 'medium',
    name: '翠風中島（無人島・中）',
    x: 1850,
    z: 520,
    radius: 165,
    peakHeight: 18,
    boatX: 1672,
    boatZ: 520,
    fuelPadX: 1770,
    fuelPadZ: 520,
    fuelPadElevation: 5.0,
  },
  {
    id: 'small',
    sizeClass: 'small',
    name: '孤岩小島（無人島・小）',
    x: 2420,
    z: 180,
    radius: 95,
    peakHeight: 13,
    boatX: 2312,
    boatZ: 180,
    fuelPadX: 2374,
    fuelPadZ: 180,
    fuelPadElevation: 4.4,
  },
  {
    id: 'izu_oshima',
    sizeClass: 'medium',
    name: '伊豆大島（給油島）',
    x: 1200,
    z: -3400,
    radius: 230,
    peakHeight: 22,
    boatX: 955,
    boatZ: -3400,
    fuelPadX: 1090,
    fuelPadZ: -3400,
    fuelPadElevation: 5.8,
  },
  {
    id: 'sado_island',
    sizeClass: 'large',
    name: '佐渡ヶ島（北海給油島）',
    x: -1200,
    z: -5600,
    radius: 260,
    peakHeight: 24,
    boatX: -1475,
    boatZ: -5600,
    fuelPadX: -1315,
    fuelPadZ: -5600,
    fuelPadElevation: 6.0,
  },
  {
    id: 'oshika_island',
    sizeClass: 'medium',
    name: '牡鹿沖島（東北給油島）',
    x: 2800,
    z: -5400,
    radius: 200,
    peakHeight: 19,
    boatX: 2585,
    boatZ: -5400,
    fuelPadX: 2705,
    fuelPadZ: -5400,
    fuelPadElevation: 5.4,
  },
  {
    id: 'noto_reef',
    sizeClass: 'small',
    name: '能登沖島（日本海給油島）',
    x: -4800,
    z: -4900,
    radius: 170,
    peakHeight: 16,
    boatX: -4985,
    boatZ: -4900,
    fuelPadX: -4882,
    fuelPadZ: -4900,
    fuelPadElevation: 4.8,
  },
  {
    id: 'hakodate_isle',
    sizeClass: 'medium',
    name: '津軽北島（北端給油島）',
    x: -200,
    z: -9400,
    radius: 220,
    peakHeight: 21,
    boatX: -435,
    boatZ: -9400,
    fuelPadX: -305,
    fuelPadZ: -9400,
    fuelPadElevation: 5.6,
  },
  {
    id: 'ogasawara_north',
    sizeClass: 'large',
    name: '父島（太平洋沖給油島）',
    x: 7400,
    z: -4200,
    radius: 255,
    peakHeight: 25,
    boatX: 7130,
    boatZ: -4200,
    fuelPadX: 7285,
    fuelPadZ: -4200,
    fuelPadElevation: 6.2,
  },
  {
    id: 'torishima',
    sizeClass: 'medium',
    name: '鳥島（外洋給油島）',
    x: 6600,
    z: 1800,
    radius: 210,
    peakHeight: 20,
    boatX: 6375,
    boatZ: 1800,
    fuelPadX: 6502,
    fuelPadZ: 1800,
    fuelPadElevation: 5.5,
  },
  {
    id: 'miyakejima',
    sizeClass: 'medium',
    name: '三宅島（東海給油島）',
    x: -1100,
    z: 3200,
    radius: 205,
    peakHeight: 20,
    boatX: -1320,
    boatZ: 3200,
    fuelPadX: -1198,
    fuelPadZ: 3200,
    fuelPadElevation: 5.4,
  },
  {
    id: 'awaji_isle',
    sizeClass: 'medium',
    name: '淡路沖島（瀬戸内給油島）',
    x: -5600,
    z: 900,
    radius: 215,
    peakHeight: 21,
    boatX: -5830,
    boatZ: 900,
    fuelPadX: -5700,
    fuelPadZ: 900,
    fuelPadElevation: 5.6,
  },
  {
    id: 'shikoku_cape',
    sizeClass: 'large',
    name: '土佐沖島（南海給油島）',
    x: -4900,
    z: 9200,
    radius: 245,
    peakHeight: 23,
    boatX: -5160,
    boatZ: 9200,
    fuelPadX: -5012,
    fuelPadZ: 9200,
    fuelPadElevation: 6.0,
  },
  {
    id: 'tanegashima',
    sizeClass: 'large',
    name: '種子島（南洋給油島）',
    x: 4200,
    z: 9600,
    radius: 250,
    peakHeight: 23,
    boatX: 3935,
    boatZ: 9600,
    fuelPadX: 4088,
    fuelPadZ: 9600,
    fuelPadElevation: 6.0,
  },
  {
    id: 'amami_isle',
    sizeClass: 'medium',
    name: '奄美大島（黒潮南給油島）',
    x: 9800,
    z: 2600,
    radius: 210,
    peakHeight: 19,
    boatX: 9575,
    boatZ: 2600,
    fuelPadX: 9702,
    fuelPadZ: 2600,
    fuelPadElevation: 5.4,
  },
  {
    id: 'tsushima_west',
    sizeClass: 'medium',
    name: '対馬西島（玄界給油島）',
    x: -11800,
    z: -5800,
    radius: 200,
    peakHeight: 18,
    boatX: -12015,
    boatZ: -5800,
    fuelPadX: -11905,
    fuelPadZ: -5800,
    fuelPadElevation: 5.2,
  },
  {
    id: 'goto_island',
    sizeClass: 'large',
    name: '五島列島（西海給油島）',
    x: -12300,
    z: 6200,
    radius: 235,
    peakHeight: 22,
    boatX: -12550,
    boatZ: 6200,
    fuelPadX: -12408,
    fuelPadZ: 6200,
    fuelPadElevation: 5.8,
  },
  {
    id: 'hachijo_isle',
    sizeClass: 'medium',
    name: '八丈島（黒潮東給油島）',
    x: 6400,
    z: 3800,
    radius: 215,
    peakHeight: 20,
    boatX: 6170,
    boatZ: 3800,
    fuelPadX: 6300,
    fuelPadZ: 3800,
    fuelPadElevation: 5.5,
  },
];

export function findIslandAt(x: number, z: number, margin = 8): IslandDef | null {
  for (const isl of ISLANDS) {
    if (Math.hypot(x - isl.x, z - isl.z) <= isl.radius + margin) {
      return isl;
    }
  }
  return null;
}

export function findNearestAircraftFuelPad(x: number, z: number, radius = 40): IslandDef | null {
  let best: IslandDef | null = null;
  let bestDist = radius;
  for (const isl of ISLANDS) {
    const d = Math.hypot(x - isl.fuelPadX, z - isl.fuelPadZ);
    if (d <= bestDist) {
      bestDist = d;
      best = isl;
    }
  }
  return best;
}

export const WEAPONS: Record<WeaponId, WeaponDef> = {
  knife: {
    id: 'knife',
    name: 'Tactical Combat Knife',
    jpName: 'コンバットナイフ',
    slotType: 'melee',
    damage: 85,
    fireInterval: 0.32,
    range: 3.1,
    spread: 0,
    color: '#e2e8f0',
  },
  pistol: {
    id: 'pistol',
    name: '9mm Tactical Auto',
    jpName: 'タクティカル拳銃 (連射)',
    slotType: 'sidearm',
    damage: 28,
    fireInterval: 0.14,
    range: 75,
    spread: 0.025,
    color: '#38bdf8',
  },
  smg: {
    id: 'smg',
    name: 'PDW-9 Rapid SMG',
    jpName: '高速連射SMG',
    slotType: 'sidearm',
    damage: 22,
    fireInterval: 0.085,
    range: 80,
    spread: 0.04,
    color: '#fbbf24',
  },
  assault_rifle: {
    id: 'assault_rifle',
    name: 'Type-20 Carbine',
    jpName: '20式アサルトライフル',
    slotType: 'heavy',
    damage: 38,
    fireInterval: 0.095,
    range: 110,
    spread: 0.02,
    color: '#fb7185',
  },
  rail_carbine: {
    id: 'rail_carbine',
    name: 'Tsukuba Pulse Rifle',
    jpName: '研究学園パルスライフル',
    slotType: 'heavy',
    damage: 54,
    fireInterval: 0.11,
    range: 130,
    spread: 0.01,
    color: '#22d3ee',
  },
  rpg: {
    id: 'rpg',
    name: 'AT-4 Launcher',
    jpName: '携帯ロケットランチャー',
    slotType: 'heavy',
    damage: 180,
    fireInterval: 0.65,
    range: 140,
    spread: 0.015,
    color: '#f97316',
  },
};

export const INITIAL_PROTAGONISTS: Record<ProtagonistId, ProtagonistProfile> = {
  kotaro: {
    id: 'kotaro',
    name: '関 航太郎 (Kotaro)',
    codename: 'PHANTOM-01',
    backstory:
      '元・陸上自衛隊特殊作戦群のサイバー偵察官。つくば研究学園都市の極秘計画を巡る陰謀で無実の罪を着せられ、地下へと潜伏した。体内に試作型の戦術生体アーマーを秘めている。',
    transformName: '蒼穹の幻影 (Exo-Phantom)',
    transformDesc: '生体強化外骨格を展開し、移動速度+60%・被ダメ半減・超高速連射を発動',
    focusName: 'タクティカル・クロノス',
    hp: 100,
    maxHp: 100,
    focus: 100,
    transformEnergy: 100,
    isTransformed: false,
    outfitIndex: 0,
    outfitName: 'ダークタクティカル・ジャケット',
    lifestyle: {
      stamina: 72,
      strength: 68,
      physique: 'Athletic',
      hunger: 85,
    },
  },
  yuri: {
    id: 'yuri',
    name: '黒澤 ユリ (Yuri)',
    codename: 'VALKYRIE-X',
    backstory:
      'つくば学園東大通りの伝説的ストリートレーサー兼量子暗号ハッカー。研究施設の金庫室で消息を絶った兄の行方を追うため、航太郎と手を組み巨大シンジケートに挑む。',
    transformName: '紅蓮の夜叉 (Crimson Valkyrie)',
    transformDesc: '量子神経オーバードライブを発動し、機動力とオートエイム火力を極限強化',
    focusName: 'クォンタム・ブリーチ',
    hp: 100,
    maxHp: 100,
    focus: 100,
    transformEnergy: 100,
    isTransformed: false,
    outfitIndex: 0,
    outfitName: 'クリムゾン・ライダース',
    lifestyle: {
      stamina: 80,
      strength: 58,
      physique: 'Lean',
      hunger: 80,
    },
  },
};

export const OUTFIT_CATALOG: Record<ProtagonistId, string[]> = {
  kotaro: [
    'ダークタクティカル・ジャケット',
    'つくば市役所・スーツ偽装',
    '研究員・白衣スタイル',
    'ストリート・パーカー',
  ],
  yuri: [
    'クリムゾン・ライダース',
    'ナイトクラブ・レザーコート',
    'テックラボ・ワークウェア',
    'ステルス・サイバーフーディ',
  ],
};

export const FACILITIES: FacilityDef[] = [
  {
    id: 'safehouse',
    kind: 'safehouse',
    name: 'Sakura Safehouse',
    jpName: '航太郎＆ユリの隠れ家',
    x: -75,
    z: 65,
    doorX: -75,
    doorZ: 51,
    enterable: true,
    interiorId: 'safehouse',
    accentColor: '#38bdf8',
    description: '着替え（手配ヒート解除）・睡眠・武器トランク管理',
  },
  {
    id: 'tx_mart',
    kind: 'convenience_store',
    name: 'TX Mart Tsukuba',
    jpName: 'TXマート つくば駅前店',
    x: 68,
    z: -48,
    doorX: 68,
    doorZ: -35,
    enterable: true,
    interiorId: 'convenience_store',
    accentColor: '#34d399',
    description: '2人協力コンビニ強盗ターゲット（店員制圧＆現金強奪）',
  },
  {
    id: 'tsukuba_bank',
    kind: 'bank',
    name: 'Tsukuba Central Bank',
    jpName: 'つくば中央銀行',
    x: -165,
    z: -145,
    doorX: -165,
    doorZ: -124,
    enterable: true,
    interiorId: 'bank',
    accentColor: '#fbbf24',
    description: '巨大金庫室あり！金庫破りで高額報酬を獲得',
  },
  {
    id: 'police_hq',
    kind: 'police_hq',
    name: 'Tsukuba Police HQ',
    jpName: 'つくば中央警察署',
    x: 185,
    z: 165,
    doorX: 185,
    doorZ: 142,
    enterable: true,
    interiorId: 'police_hq',
    accentColor: '#3b82f6',
    description: '多数の警察官が常駐・パトカー＆警察ヘリ配備・武器庫あり',
  },
  {
    id: 'jsdf_base',
    kind: 'jsdf_base',
    name: 'JASDF Hyakuri-Tsukuba Air Base',
    jpName: '航空自衛隊 百里基地',
    x: 550,
    z: -360,
    doorX: 380,
    doorZ: -310,
    enterable: true,
    interiorId: 'jsdf_base',
    accentColor: '#22c55e',
    description: '超大型・百里基地：自衛隊司令官を倒せば自衛隊を乗っ取り独裁国家と戦争可能！戦闘機/爆撃機/ヘリ/装甲戦闘車両多数配備',
  },
  {
    id: 'gym_ramen',
    kind: 'gym_ramen',
    name: 'Tsukuba Iron Gym & Ramen',
    jpName: 'つくば鉄人ジム＆ラーメン',
    x: -155,
    z: 165,
    doorX: -155,
    doorZ: 150,
    enterable: true,
    interiorId: 'gym_ramen',
    accentColor: '#f43f5e',
    description: '食事でHP回復＆ジムトレーニングで筋力・スタミナ強化',
  },
  {
    id: 'gas_station',
    kind: 'gas_station',
    name: 'Gakuen Fuel Station',
    jpName: '学園エネオス給油所',
    x: 140,
    z: -180,
    doorX: 140,
    doorZ: -168,
    enterable: false,
    accentColor: '#f97316',
    description: '車両のガソリン満タン補給・カーチェイス中継点',
  },
  {
    id: 'island_gas_station',
    kind: 'gas_station',
    name: 'Aoki Island Fuel Station',
    jpName: '蒼樹大島 マリン給油所',
    x: 1905,
    z: -450,
    doorX: 1905,
    doorZ: -440,
    enterable: false,
    accentColor: '#f97316',
    description: '一番大きい無人島の海上・航空機給油ステーション',
  },
  {
    id: 'marina',
    kind: 'marina',
    name: 'Tsukuba East Marina',
    jpName: 'つくば東港マリーナ（高速船乗り場）',
    x: 1096,
    z: 120,
    doorX: 1096,
    doorZ: 120,
    enterable: false,
    accentColor: '#06b6d4',
    description: '高速船の係留桟橋・太平洋＆3つの無人島・対岸国家への出発拠点',
  },
  {
    id: 'jmsdf_naval_base',
    kind: 'jmsdf_naval_base',
    name: 'JMSDF Tsukuba Naval Pier',
    jpName: '海上自衛隊 つくば基地（護衛艦桟橋）',
    x: 1110,
    z: -620,
    doorX: 1098,
    doorZ: -620,
    enterable: false,
    accentColor: '#0ea5e9',
    description: '海上自衛隊の空母・イージス戦艦・護衛艦が配備された重警備軍港',
  },
  {
    id: 'dictator_port',
    kind: 'dictator_port',
    name: 'Neo-Arcadia Imperial Naval Port',
    jpName: 'アルカディア帝国 軍港（戦艦・空母泊地）',
    x: 2980,
    z: -160,
    doorX: 2995,
    doorZ: -160,
    enterable: false,
    accentColor: '#eab308',
    description: '海の向こうの独裁国家軍港・大砲戦艦＆各種戦闘機搭載の空母が停泊',
  },
  {
    id: 'dictator_palace',
    kind: 'dictator_palace',
    name: 'Grand Dictator Citadel',
    jpName: '独裁者の黄金宮殿（総統府）',
    x: 3750,
    z: 0,
    doorX: 3750,
    doorZ: 31,
    enterable: true,
    interiorId: 'dictator_palace',
    accentColor: '#f59e0b',
    description: '街でひときわ高い派手な黄金宮殿。中に入り総統を倒せばこの国家を掌握できる！',
  },
  {
    id: 'dictator_base',
    kind: 'dictator_base',
    name: 'Neo-Arcadia Grand Military Base',
    jpName: 'アルカディア帝国 巨大軍事基地',
    x: 3780,
    z: -980,
    doorX: 3355,
    doorZ: -980,
    enterable: false,
    accentColor: '#dc2626',
    description: '840m級 巨大軍事基地：全周防壁・複滑走路・6格納庫・戦闘機/爆撃機/ヘリ/装甲戦闘車両多数配備',
  },
];

export const MISSIONS: MissionDef[] = [
  // =========================================================================
  // ACT 1: SHADOW LEDGER（第1幕：つくば資金洗浄と洋上地下迷宮）
  // =========================================================================
  {
    id: 'm1_tx_mart',
    stepNumber: 1,
    actNumber: 1,
    actTitle: '第1幕：つくば資金洗浄と洋上地下迷宮',
    operationCode: 'BLACK RECEIPT',
    nationId: 'tsukuba',
    objectiveKind: 'rob_store',
    title: 'OP 01: TXマート・偽装資金ドロップ奪取',
    instruction: '「TXマート つくば駅前店」に入り、裏金庫から正体不明の武器取引資金と暗号請求書を回収せよ！',
    briefingSpeaker: '上司 · 九条 誠二 (OVERLORD / 暗号無線)',
    briefingLine: '「極秘作戦『エクリプス・ソヴリン』を開始する。まずは工作資金の受け渡しに使われたTXマート裏金庫を制圧しろ。」',
    debriefLine: '「金庫から出た請求書の承認欄に『第0特務司令部：OVERLORD』の偽装署名を発見――内部の裏切りが疑われる。」',
    targetX: 68,
    targetZ: -35,
    targetLabel: 'TXマート入口',
    rewardCash: 150000,
  },
  {
    id: 'm2_safehouse_heat',
    stepNumber: 2,
    actNumber: 1,
    actTitle: '第1幕：つくば資金洗浄と洋上地下迷宮',
    operationCode: 'GHOST PROTOCOL',
    nationId: 'tsukuba',
    objectiveKind: 'change_outfit',
    title: 'OP 02: 隠れ家・生体情報抹消',
    instruction: '隠れ家（セーフハウス）に入って着替えを実行し、司令部の暗号鍵で漏洩した生体プロファイルを消去せよ！',
    briefingSpeaker: '同僚 · 桐生 蓮 (WOLF-03)',
    briefingLine: '「直前に防犯カメラを切ったのは本部の鍵だ。警察に売られる前に隠れ家で着替えて痕跡を消せ！」',
    debriefLine: '「生体ログは抹消。だが望月が『中央銀行の地下金庫に30分後自動焼却コマンド』が仕込まれたことを突き止めた！」',
    targetX: -75,
    targetZ: 51,
    targetLabel: '隠れ家（セーフハウス）',
    rewardCash: 120000,
  },
  {
    id: 'm3_bank_vault',
    stepNumber: 3,
    actNumber: 1,
    actTitle: '第1幕：つくば資金洗浄と洋上地下迷宮',
    operationCode: 'SWIFT LEDGER',
    nationId: 'tsukuba',
    objectiveKind: 'crack_vault',
    title: 'OP 03: つくば中央銀行・国際武器送金台帳奪取',
    instruction: 'つくば中央銀行に入り、自動焼却前に奥の3重金庫を破って欧州・中東・米亜を結ぶSWIFT送金台帳を奪取せよ！',
    briefingSpeaker: '後輩 · 望月 隼人 (ROOKIE-04 / 無線)',
    briefingLine: '「金庫室の防壁は僕がバイパスしました！ 誰がどの国へ軍事資金を流したか、原本を抜いてください！」',
    debriefLine: '「SWIFT台帳の承認ハッシュが九条司令官の個人トークンと完全一致――送金先は世界10カ国の闇インフラだった！」',
    targetX: -165,
    targetZ: -124,
    targetLabel: 'つくば中央銀行',
    rewardCash: 750000,
  },
  {
    id: 'm4_jsdf_jet',
    stepNumber: 4,
    actNumber: 1,
    actTitle: '第1幕：つくば資金洗浄と洋上地下迷宮',
    operationCode: 'SKY THIEF',
    nationId: 'tsukuba',
    objectiveKind: 'board_aircraft',
    title: 'OP 04: 百里航空基地・超音速機強奪＆離脱',
    instruction: '「自衛隊 つくば基地」または民間超音速機エリアから航空機を奪い、包囲網を突破して洋上へ離陸せよ！',
    briefingSpeaker: '同僚 · 桐生 蓮 (WOLF-03 / 衛星無線)',
    briefingLine: '「九条が君たちに反逆罪の極秘手配書を起案した！ 基地から機体を奪い、太平洋の海底ケーブル中継施設へ飛べ！」',
    debriefLine: '「離陸成功！ 九条に端末を封鎖される直前、望月が蒼樹大島・地下ケーブル区画の侵入経路を転送した！」',
    targetX: 470,
    targetZ: -320,
    targetLabel: '自衛隊つくば基地',
    rewardCash: 500000,
  },
  {
    id: 'm5_ocean_recon',
    stepNumber: 5,
    actNumber: 1,
    actTitle: '第1幕：つくば資金洗浄と洋上地下迷宮',
    operationCode: 'DEEP LABYRINTH',
    nationId: 'ocean',
    objectiveKind: 'secure_intel',
    arenaEncounter: 'maze_chase',
    arenaVariant: 'pacific_bunker',
    title: 'OP 05: 蒼樹大島 海底ケーブル迷宮潜入（チェイス＆謎解き）',
    instruction: '東の洋上「蒼樹大島」へ着陸しビーコンから地下迷宮へ突入！ 追跡者《プロトタイプX》を回避しつつ【カードキー】と【ブレーカー2基】を作動させ、端末を復号して脱出せよ！',
    briefingSpeaker: '後輩 · 望月 隼人 (ROOKIE-04 / 無線)',
    briefingLine: '「地下ケーブル中継室は迷路状の保安区画で、無人追跡兵器が巡回しています。ブレーカーで足を止めながら暗号端末を抜いてください！」',
    debriefLine: '「迷宮から生還＆通信ログ復号成功！ パリ（SWIFT暗号ルータ）・ロンドン（艦隊IFF偽装）・ベルリン（重火器出荷）・ローマ（債権マスター鍵）の連鎖を特定！」',
    targetX: 1905,
    targetZ: -450,
    targetLabel: '蒼樹大島 地下迷宮入口',
    rewardCash: 700000,
  },

  // =========================================================================
  // ACT 2: EUROPEAN SYNDICATE（第2幕：欧州金融・兵器シンジケート壊滅）
  // =========================================================================
  {
    id: 'm6_france_eiffel',
    stepNumber: 6,
    actNumber: 2,
    actTitle: '第2幕：欧州金融・兵器シンジケート壊滅',
    operationCode: 'PARIS CIPHER',
    nationId: 'france',
    objectiveKind: 'secure_intel',
    title: 'OP 06: フランス・パリ SWIFT偽装暗号局制圧',
    instruction: 'パリ（X:-8750, Z:-2775）のエッフェル塔広場の護衛部隊を突破し、九条の国際手配＆送金ルータを押収せよ！',
    briefingSpeaker: '同僚 · 桐生 蓮 (WOLF-03)',
    briefingLine: '「パリで合流だ。エッフェル塔下の偽装SWIFTルータを奪えば、九条が流した国際手配の証明と英国艦隊への罠の証拠が掴める！」',
    debriefLine: '「パリ暗号ログ回収！ 欧州防衛網を暴走させる偽造IFF信号がロンドンから送信されていると判明！」',
    targetX: -8750,
    targetZ: -2775,
    targetLabel: 'パリ・エッフェル塔暗号局',
    rewardCash: 850000,
  },
  {
    id: 'm7_uk_thames',
    stepNumber: 7,
    actNumber: 2,
    actTitle: '第2幕：欧州金融・兵器シンジケート壊滅',
    operationCode: 'FOGHORN DOWN',
    nationId: 'uk',
    objectiveKind: 'sabotage_site',
    title: 'OP 07: イギリス・ロンドン 敵味方識別(IFF)偽装局破壊',
    instruction: 'ロンドン（X:3565, Z:5320）のタワーブリッジ防衛班を制圧し、英艦隊へ誤射命令を送るIFF中継ノードを破壊せよ！',
    briefingSpeaker: '後輩 · 望月 隼人 (ROOKIE-04 / 緊急無線)',
    briefingLine: '「あと数分で英国海軍がアルカディアと全面衝突します！ 現場の護衛を排除して中継ノードを物理破壊してください！」',
    debriefLine: '「偽装IFF遮断完了！ だが直後、ベルリンのKSC地下武器庫から重装甲コンテナが自動出荷され始めた！」',
    targetX: 3565,
    targetZ: 5320,
    targetLabel: 'ロンドン・テムズ管制ノード',
    rewardCash: 950000,
  },
  {
    id: 'm8_germany_bavaria',
    stepNumber: 8,
    actNumber: 2,
    actTitle: '第2幕：欧州金融・兵器シンジケート壊滅',
    operationCode: 'IRON BUNKER',
    nationId: 'germany',
    objectiveKind: 'conquer_or_secure',
    arenaEncounter: 'cover_shootout',
    arenaVariant: 'berlin_bunker',
    title: 'OP 08: ドイツ・ベルリン 地下武器庫制圧戦（遮蔽銃撃戦・手動エイム）',
    instruction: 'ベルリン（X:-4245, Z:5225）から地下武器庫へ突入！ 【オートエイム無効】の広大な遮蔽室内で敵3兵種を全滅させ、兵器出荷を止めよ！',
    briefingSpeaker: '相棒 · 黒澤 ユリ (VIPER-02)',
    briefingLine: '「武器庫内は強力なジャミングで照準補助が効かないわ！ 柱とバリケードに隠れながら自分の狙いで一人ずつ仕留めるわよ！」',
    debriefLine: '「ベルリン武器庫制圧！ 出荷契約書に『総統ブラッド＆OVERLORD(九条)』連名のローマ認証番号が記載されていた！」',
    targetX: -4245,
    targetZ: 5225,
    targetLabel: 'ベルリン地下武器庫入口',
    rewardCash: 1150000,
  },
  {
    id: 'm9_italy_rome',
    stepNumber: 9,
    actNumber: 2,
    actTitle: '第2幕：欧州金融・兵器シンジケート壊滅',
    operationCode: 'CATACOMB KEY',
    nationId: 'italy',
    objectiveKind: 'secure_intel',
    arenaEncounter: 'maze_chase',
    arenaVariant: 'rome_catacomb',
    title: 'OP 09: イタリア・ローマ 地下カタコンベ金庫迷宮（チェイス＆謎解き）',
    instruction: 'ローマ（X:-9735, Z:3085）のコロッセオ地下カタコンベへ潜入！ 最後の目撃地点から逃走経路を予測して追う処刑人《イージス》を撒き、【暗号鍵3本】と【ブレーカー3基】を作動させて世界拠点マスター鍵を奪還せよ！',
    briefingSpeaker: '同僚 · 桐生 蓮 (WOLF-03)',
    briefingLine: '「望月からの定時連絡が途絶えた……急いで地下カタコンベ迷宮から3本の暗号鍵を抜き、奴らのアジア・中東拠点の位置を割り出すぞ！《イージス》は移動方向を読んで先回りしてくるから気をつけろ！」',
    debriefLine: '「マスター鍵奪還！ だが九条から無線――望月が人質に取られた！ 照準網のあるエジプト・ギザへ急行する！」',
    targetX: -9735,
    targetZ: 3085,
    targetLabel: 'ローマ・地下カタコンベ入口',
    rewardCash: 1250000,
  },

  // =========================================================================
  // ACT 3: ORBITAL TRIANGLE（第3幕：軌道兵器照準網とニューヨーク清算銀行）
  // =========================================================================
  {
    id: 'm10_egypt_pyramids',
    stepNumber: 10,
    actNumber: 3,
    actTitle: '第3幕：軌道兵器照準網とニューヨーク清算銀行',
    operationCode: 'SUNDIAL ZERO',
    nationId: 'egypt',
    objectiveKind: 'secure_intel',
    title: 'OP 10: エジプト・ギザ 弾道誘導ステーション確保',
    instruction: 'ギザ（X:8650, Z:7760）の防衛部隊を突破し、大ピラミッド前の軌道弾道誘導ビーコンを確保せよ！',
    briefingSpeaker: '主人公 · 関 航太郎 (KESTREL-01)',
    briefingLine: '「ローマの暗号が示した第1の軌道誘導局がここギザにある。九条が核衛星の照準をロックする前にビーコンを奪うぞ！」',
    debriefLine: '「弾道誘導停止！ しかも監禁中の望月から10秒間だけ暗号通信が入った――次の迎撃衛星アレイはインドにある！」',
    targetX: 8650,
    targetZ: 7760,
    targetLabel: 'ギザ・弾道誘導局',
    rewardCash: 1300000,
  },
  {
    id: 'm11_india_taj',
    stepNumber: 11,
    actNumber: 3,
    actTitle: '第3幕：軌道兵器照準網とニューヨーク清算銀行',
    operationCode: 'MONSOON BLIND',
    nationId: 'india',
    objectiveKind: 'sabotage_site',
    title: 'OP 11: インド・アグラ 衛星追尾アレイ爆破',
    instruction: 'アグラ（X:6815, Z:-8095）のタージ南広場の警備隊を撃破し、世界の空を監視する衛星追尾アレイを爆破せよ！',
    briefingSpeaker: '相棒 · 黒澤 ユリ (VIPER-02)',
    briefingLine: '「このアレイが生きている限り私たちの飛行ルートが全て九条に筒抜けよ。アレイを破壊して敵のレーダーを盲目にする！」',
    debriefLine: '「衛星追尾アレイ爆破完了！ 桐生がつくばの監禁棟を突き止め、資金決済の中枢であるNYリバティ島が浮かび上がった！」',
    targetX: 6815,
    targetZ: -8095,
    targetLabel: 'タージ・衛星追尾アレイ',
    rewardCash: 1400000,
  },
  {
    id: 'm12_usa_manhattan',
    stepNumber: 12,
    actNumber: 3,
    actTitle: '第3幕：軌道兵器照準網とニューヨーク清算銀行',
    operationCode: 'LIBERTY VAULT',
    nationId: 'usa',
    objectiveKind: 'conquer_or_secure',
    arenaEncounter: 'cover_shootout',
    arenaVariant: 'liberty_vault',
    title: 'OP 12: 米国・リバティ島 地下決済金庫銃撃戦（手動エイム）',
    instruction: 'リバティ島（X:-5940, Z:-8692）の自由の女神展望広場から地下決済金庫へ突入！ 【オートエイム無効】の激しい遮蔽銃撃戦を制し、統合防衛コードを奪還せよ！',
    briefingSpeaker: '主人公 · 関 航太郎 (KESTREL-01)',
    briefingLine: '「OP 03の資金が最終的に流れ着いていたのが自由の女神の地下決済金庫だ。武装警備隊を正面突破してコードを奪い返す！」',
    debriefLine: '「北米統合防衛データ奪還！ 残る帝国の兵站ルートは南米リオの希少燃料基地と豪州の南十字星海底線のみ！」',
    targetX: -5940,
    targetZ: -8692,
    targetLabel: 'リバティ島・地下決済金庫入口',
    rewardCash: 1600000,
  },

  // =========================================================================
  // ACT 4: ECLIPSE RECKONING（第4幕：地球包囲網崩壊と二人の黒幕との一騎打ち）
  // =========================================================================
  {
    id: 'm13_brazil_amazon',
    stepNumber: 13,
    actNumber: 4,
    actTitle: '第4幕：地球包囲網崩壊と二人の黒幕との一騎打ち',
    operationCode: 'EMERALD CUT',
    nationId: 'brazil',
    objectiveKind: 'sabotage_site',
    title: 'OP 13: ブラジル・リオ 秘匿燃料補給レーダー破壊',
    instruction: 'リオ（X:-9035, Z:9290）のキリスト像下拠点の守備隊を突破し、アルカディア艦隊への燃料誘導レーダーを破壊せよ！',
    briefingSpeaker: '相棒 · 黒澤 ユリ (VIPER-02)',
    briefingLine: '「リオの補給レーダーを落とせば、太平洋・大西洋に展開するブラッドの艦隊は燃料切れで動けなくなるわ！」',
    debriefLine: '「補給網遮断完了！ 桐生が望月から救出座標と『シドニーの防空解除プロトコル』の在処を受信した！」',
    targetX: -9035,
    targetZ: 9290,
    targetLabel: 'リオ・秘密燃料誘導基地',
    rewardCash: 1700000,
  },
  {
    id: 'm14_australia_opera',
    stepNumber: 14,
    actNumber: 4,
    actTitle: '第4幕：地球包囲網崩壊と二人の黒幕との一騎打ち',
    operationCode: 'SOUTHERN CROSS',
    nationId: 'australia',
    objectiveKind: 'secure_intel',
    title: 'OP 14: 豪州・シドニー 防空解除プロトコル奪取',
    instruction: 'シドニー（X:10060, Z:-1080）のオペラハウス広場守備隊を突破し、アルカディア本国防空網の解除コードを確保せよ！',
    briefingSpeaker: '同僚 · 桐生 蓮 (WOLF-03)',
    briefingLine: '「オペラハウス直下の海底ターミナルを通過する防空解除コードを押さえろ。これで帝国本土の防空ミサイルを無力化できる！」',
    debriefLine: '「防空解除プロトコル取得！ いよいよアジア中枢・上海サイバーコアで全認証コードを統合する！」',
    targetX: 10060,
    targetZ: -1080,
    targetLabel: 'シドニー・オペラハウス広場',
    rewardCash: 1850000,
  },
  {
    id: 'm15_china_shanghai',
    stepNumber: 15,
    actNumber: 4,
    actTitle: '第4幕：地球包囲網崩壊と二人の黒幕との一騎打ち',
    operationCode: 'DRAGON CORE',
    nationId: 'china',
    objectiveKind: 'conquer_or_secure',
    arenaEncounter: 'cover_shootout',
    arenaVariant: 'shanghai_core',
    title: 'OP 15: 中国・上海＆紫禁城 黒室コア銃撃戦（手動エイム）',
    instruction: '北京紫禁城広場（X:-440, Z:9775）から黒室データホールへ突入！ 【オートエイム無効】の最精鋭部隊との遮蔽銃撃戦を制し、最終突入権限を奪取せよ！',
    briefingSpeaker: '同僚 · 桐生 蓮 (WOLF-03 / 無線)',
    briefingLine: '「俺がつくばで望月を救出する！ お前たちは紫禁城の黒室コアを制圧して、アルカディア黄金宮殿への突入権限を開けろ！」',
    debriefLine: '「全統合認証コード確立！ 桐生が望月を救出したとの朗報と共に、総統ブラッドが待つ黄金宮殿へ最終突入する！」',
    targetX: -440,
    targetZ: 9775,
    targetLabel: '中国・紫禁城黒室コア入口',
    rewardCash: 2200000,
  },
  {
    id: 'm16_arcadia_blood',
    stepNumber: 16,
    actNumber: 4,
    actTitle: '第4幕：地球包囲網崩壊と二人の黒幕との一騎打ち',
    operationCode: 'REGICIDE DUEL',
    nationId: 'arcadia',
    objectiveKind: 'defeat_dictator',
    arenaEncounter: 'duel_1v1',
    arenaVariant: 'arcadia_throne',
    title: 'OP 16: アルカディア黄金宮殿・総統ブラッド 1対1格闘決戦',
    instruction: 'アルカディア黄金宮殿（X:3750, Z:56）の玉座の間へ突入！ 【オートエイム無し・1対1格闘モード】で弱/強/ガード・パリィ/回避を駆使し「総統ブラッド」を叩き伏せろ！',
    briefingSpeaker: '相棒 · 黒澤 ユリ (VIPER-02)',
    briefingLine: '「宮殿奥の玉座の間――ブラッドは銃を捨てて一騎打ちを挑んでくる気よ。航太郎、奴の重撃をパリィで見切って叩き潰して！」',
    debriefLine: '「総統ブラッドを1対1で制圧！ ブラッドの遺言と救出された望月の解析で、真の黒幕・九条がつくば百里基地地下で最終衛星を起動しようとしていると判明！」',
    targetX: 3750,
    targetZ: 56,
    targetLabel: '黄金宮殿 玉座の間入口',
    rewardCash: 3500000,
  },
  {
    id: 'm17_world_hegemony',
    stepNumber: 17,
    actNumber: 4,
    actTitle: '第4幕：地球包囲網崩壊と二人の黒幕との一騎打ち',
    operationCode: 'ECLIPSE SOVEREIGN',
    nationId: 'tsukuba',
    objectiveKind: 'world_hegemony',
    arenaEncounter: 'duel_1v1',
    arenaVariant: 'hyakuri_core',
    title: 'FINAL OP 17: 百里地下リアクター・真犯人 九条 1対1最終決戦',
    instruction: 'ストーリー編：百里基地の地下司令部（X:382, Z:-316）へ突入し、1対1の最終格闘決戦で黒幕「九条 誠二」を打ち倒せ！（オープンワールド編：3カ国連合または部隊撃破で世界覇権）',
    briefingSpeaker: '同僚 · 桐生 蓮 & 後輩 · 望月 隼人',
    briefingLine: '「警備システムは俺たちが止めた！ 地下リアクターで待つ真犯人・九条を、お前自身の拳で決着をつけてこい！」',
    debriefLine: '「九条誠二を完全制圧し『エクリプス・ソヴリン』を永久凍結！ 4人の特務班は夜明けのつくばへ生還した！」',
    targetX: 382,
    targetZ: -316,
    targetLabel: '百里基地 地下リアクター（最終決戦）',
    rewardCash: 5000000,
  },
];

export const INITIAL_SNS_POSTS: SnsPost[] = [
  {
    id: 'sns_1',
    author: 'つくば研究学園速報',
    handle: '@tsukuba_watch',
    timeAgo: '2分前',
    content: 'つくば駅周辺で不審な武装2人組の目撃情報。TXエクスプレス利用者は警戒を。',
    likes: 318,
    tag: '#つくば速報',
  },
  {
    id: 'sns_2',
    author: 'Gakuen Street Drift',
    handle: '@yuri_underground',
    timeAgo: '14分前',
    content: '今夜の東大通り、やけにパトカーと自衛隊のヘリが多いな。何か大きなヤマが動く予感。',
    likes: 142,
    tag: '#つくば走り屋',
  },
  {
    id: 'sns_3',
    author: 'つくば中央銀行 PR',
    handle: '@tsukuba_bank',
    timeAgo: '1時間前',
    content: '最新型の3重ダイヤル式金庫を導入しました。セキュリティは万全です。',
    likes: 89,
    tag: '#防犯強化',
  },
];

/**
 * Convert EPSG:3857 Web Mercator coordinates + elevation (meters) into local Three.js meters
 * centered at Tsukuba Station: +X = East, +Y = Up, +Z = South.
 */
export function webMercatorToLocal(
  easting: number,
  northing: number,
  elevMeters: number,
  origin = TSUKUBA_ORIGIN,
): { x: number; y: number; z: number } {
  return {
    x: (easting - origin.mercatorX) * origin.cosLat,
    y: elevMeters - origin.groundZ,
    z: -(northing - origin.mercatorY) * origin.cosLat,
  };
}

function smoothstep01(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
}

function getCityFlatPadWeight(x: number, z: number): number {
  // Keep central Tsukuba Station I3S core level
  const rCenter = Math.hypot(x, z);
  let w = smoothstep01((rCenter - 170) / 110);

  // Keep expanded Hyakuri Air Base runways & shelters level (550, -360)
  const dxBase = Math.max(0, Math.abs(x - 550) - 290);
  const dzBase = Math.max(0, Math.abs(z + 360) - 210);
  const distBase = Math.hypot(dxBase, dzBase);
  w *= smoothstep01(distBase / 65);

  // Keep Hero Facility footprints level
  for (const f of FACILITIES) {
    if (
      f.kind === 'jsdf_base' ||
      f.kind === 'marina' ||
      f.kind === 'jmsdf_naval_base' ||
      f.id === 'island_gas_station' ||
      f.kind === 'dictator_base' ||
      f.kind === 'dictator_palace' ||
      f.kind === 'dictator_port'
    ) {
      continue;
    }
    const d = Math.hypot(x - f.x, z - f.z);
    w *= smoothstep01((d - 28) / 32);
  }
  return w;
}

function computeCitySlopeHeight(x: number, z: number): number {
  const raw =
    Math.sin(x * 0.0052) * Math.cos(z * 0.0048) * 7.5 +
    (1 - Math.cos(z * 0.0036)) * 5.2 +
    Math.max(0, Math.sin((x + z) * 0.0032)) * 4.5;
  return Math.max(0, raw) * getCityFlatPadWeight(x, z);
}

function computeDesertHeight(x: number, z: number): number {
  const dune =
    6.5 +
    Math.sin(x * 0.0068 + z * 0.002) * 6.2 +
    Math.cos(z * 0.0074 - x * 0.0025) * 5.4 +
    Math.sin((x - z) * 0.015) * 2.2;
  // Blend smoothly across -1050 .. -1180 from urban edge
  const blend = smoothstep01((-x - 1050) / 130);
  return computeCitySlopeHeight(-1050, z) * (1 - blend) + Math.max(0.5, dune) * blend;
}

function computeDictatorshipHeight(x: number, z: number): number {
  // Coastal ramp from ocean (-11.5m) up to +2.4m solid landmass across 2920..3010
  if (x <= 3010) {
    const t = smoothstep01((x - 2915) / 95);
    return -11.5 * (1 - t) + 2.4 * t;
  }
  // Keep expanded Dictator Military Base (3780, -980, 840x560) and Palace (3750, 0) level
  const dxBase = Math.max(0, Math.abs(x - 3780) - 430);
  const dzBase = Math.max(0, Math.abs(z + 980) - 290);
  const basePad = smoothstep01(Math.hypot(dxBase, dzBase) / 55);
  const palacePad = smoothstep01((Math.hypot(x - 3750, z) - 70) / 45);

  // Backland Forest & Great Lake (centered at 4820, 0, radius 330)
  if (x > 4260) {
    const distLake = Math.hypot(x - GREAT_LAKE.x, z - GREAT_LAKE.z);
    if (distLake <= GREAT_LAKE.radius + 75) {
      if (distLake <= GREAT_LAKE.radius - 18) {
        const u = 1 - distLake / GREAT_LAKE.radius;
        return -0.5 - u * 7.0;
      }
      const shoreT = smoothstep01((distLake - (GREAT_LAKE.radius - 18)) / 93);
      const hill =
        5.2 +
        Math.sin(x * 0.0065) * Math.cos(z * 0.0065) * 4.5 +
        Math.max(0, Math.cos(z * 0.003)) * 3.5;
      return -0.5 * (1 - shoreT) + hill * shoreT;
    }
    const forestT = smoothstep01((x - 4260) / 140);
    const forestHill =
      5.2 +
      Math.sin(x * 0.0065) * Math.cos(z * 0.0065) * 4.5 +
      Math.max(0, Math.cos(z * 0.003)) * 3.5;
    return 2.4 * (1 - forestT) + forestHill * forestT;
  }

  // Metropolis gentle avenue undulations
  const cityUndulation =
    2.4 + Math.max(0, Math.sin(x * 0.004) * Math.cos(z * 0.004) * 3.8) * basePad * palacePad;
  return cityUndulation;
}

function computeIslandHeight(x: number, z: number, isl: IslandDef, dist: number): number {
  if (dist <= isl.radius) {
    const u = 1 - dist / isl.radius;
    const hill =
      u < 0.2
        ? -0.4 + (u / 0.2) * 2.0
        : 1.6 + Math.pow((u - 0.2) / 0.8, 1.15) * (isl.peakHeight - 1.6);
    const undulation = Math.sin(x * 0.035) * Math.cos(z * 0.035) * 1.4 * u;
    let h = hill + undulation;
    const dGas = Math.hypot(x - isl.fuelPadX, z - isl.fuelPadZ);
    const padOuter = isl.sizeClass === 'small' ? 30 : 38;
    const padInner = isl.sizeClass === 'small' ? 18 : 24;
    if (dGas < padOuter) {
      const blend = smoothstep01((dGas - padInner) / (padOuter - padInner));
      h = isl.fuelPadElevation * (1 - blend) + h * blend;
    }
    return h;
  }
  const t = (dist - isl.radius) / 45;
  return -0.4 * (1 - t) + -11.2 * t;
}

export interface TerrainHeightfieldPatch {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  segsX: number;
  segsZ: number;
  /** Row-major (iz * (segsX + 1) + ix) heights matching PlaneGeometry rotated -PI/2 around X */
  heights: Float32Array;
  priority: number;
  /** Optional circle mask (e.g. regional nation coast) so patch only applies inside valid radius */
  circleMask?: { cx: number; cz: number; radius: number };
}

const terrainPatches: TerrainHeightfieldPatch[] = [];

export function clearTerrainPatches(): void {
  terrainPatches.length = 0;
}

export function registerTerrainPatch(patch: TerrainHeightfieldPatch): void {
  const existingIdx = terrainPatches.findIndex((p) => p.id === patch.id);
  if (existingIdx >= 0) {
    terrainPatches[existingIdx] = patch;
  } else {
    terrainPatches.push(patch);
  }
  terrainPatches.sort((a, b) => b.priority - a.priority);
}

function sampleTerrainPatch(p: TerrainHeightfieldPatch, x: number, z: number): number | null {
  if (x < p.minX || x > p.maxX || z < p.minZ || z > p.maxZ) return null;
  if (p.circleMask) {
    const dx = x - p.circleMask.cx;
    const dz = z - p.circleMask.cz;
    if (dx * dx + dz * dz > p.circleMask.radius * p.circleMask.radius) return null;
  }
  const spanX = p.maxX - p.minX;
  const spanZ = p.maxZ - p.minZ;
  if (spanX <= 0 || spanZ <= 0) return null;

  const gx = ((x - p.minX) / spanX) * p.segsX;
  const gz = ((z - p.minZ) / spanZ) * p.segsZ;
  const ix = Math.max(0, Math.min(p.segsX - 1, Math.floor(gx)));
  const iz = Math.max(0, Math.min(p.segsZ - 1, Math.floor(gz)));
  const u = Math.max(0, Math.min(1, gx - ix));
  const v = Math.max(0, Math.min(1, gz - iz));

  const row = p.segsX + 1;
  const y00 = p.heights[iz * row + ix];
  const y10 = p.heights[iz * row + (ix + 1)];
  const y01 = p.heights[(iz + 1) * row + ix];
  const y11 = p.heights[(iz + 1) * row + (ix + 1)];

  // Exact match to Three.js PlaneGeometry quad triangulation after rotateX(-PI/2):
  // Triangle 1: (00, 01, 10) for u + v <= 1; Triangle 2: (01, 11, 10) for u + v > 1
  if (u + v <= 1) {
    return y00 + u * (y10 - y00) + v * (y01 - y00);
  }
  return y11 + (1 - u) * (y01 - y11) + (1 - v) * (y10 - y11);
}

export function getAnalyticalTerrainHeight(x: number, z: number): number {
  const regNation = findRegionalNationAt(x, z);
  if (regNation) {
    return computeRegionalNationTerrainHeight(x, z, regNation);
  }

  // Evaluate all oceanic islands (both strait & outer sea) before corridor cutoff
  for (const isl of ISLANDS) {
    const dist = Math.hypot(x - isl.x, z - isl.z);
    if (dist < isl.radius + 45) {
      return computeIslandHeight(x, z, isl, dist);
    }
  }

  // Outer archipelago ocean outside central Tsukuba-Arcadia corridor
  if (x < -2980 || x > 5420 || Math.abs(z) > 1850) {
    return -11.5 + Math.sin(x * 0.008) * Math.cos(z * 0.008) * 0.6;
  }

  // Smooth coastline drop-off on north/south/west edges of central corridor into surrounding sea
  let coreEdgeWeight = 1;
  if (Math.abs(z) > 1690) {
    coreEdgeWeight *= 1 - smoothstep01((Math.abs(z) - 1690) / 160);
  }
  if (x < -2820) {
    coreEdgeWeight *= 1 - smoothstep01((-2820 - x) / 160);
  }
  if (x > 5260) {
    coreEdgeWeight *= 1 - smoothstep01((x - 5260) / 160);
  }

  let baseCoreH = 0;
  // Eastern Continent: Foreign Dictatorship Nation + Military Base + Backland Forest + Great Lake
  if (x >= 2915) {
    baseCoreH = computeDictatorshipHeight(x, z);
  } else if (x > 1550 && x < 2850) {
    baseCoreH = -11.5 + Math.sin(x * 0.01) * Math.cos(z * 0.01) * 0.8;
  } else if (x < -1050) {
    // Western Rocky Desert
    baseCoreH = computeDesertHeight(x, z);
  } else if (x > 1020) {
    // Eastern Coast & Ocean (between Tsukuba coast 1020 and Dictatorship coast 2915)
    if (x <= 1075) {
      const t = smoothstep01((x - 1020) / 55);
      baseCoreH = computeCitySlopeHeight(1020, z) * (1 - t) + 0.9 * t;
    } else if (x <= 1112) {
      const t = smoothstep01((x - 1075) / 37);
      baseCoreH = 0.9 * (1 - t) + -0.2 * t;
    } else if (x <= 1230) {
      const t = smoothstep01((x - 1112) / 118);
      baseCoreH = -0.2 * (1 - t) + -11.5 * t;
    } else {
      baseCoreH = -11.5 + Math.sin(x * 0.01) * Math.cos(z * 0.01) * 0.8;
    }
  } else {
    baseCoreH = computeCitySlopeHeight(x, z);
  }

  return coreEdgeWeight < 1 ? baseCoreH * coreEdgeWeight + -11.5 * (1 - coreEdgeWeight) : baseCoreH;
}

/**
 * Deterministic multi-biome terrain elevation at any (x, z) in the 27km x 27km 12-nation world.
 * Uses registered high-resolution mesh heightfield patches when loaded so physics ground matches
 * rendered triangles 1:1, with exact analytical fallback in headless tests and outer ocean.
 */
export function getTerrainHeight(x: number, z: number): number {
  for (let i = 0; i < terrainPatches.length; i++) {
    const h = sampleTerrainPatch(terrainPatches[i], x, z);
    if (h !== null) return h;
  }
  return getAnalyticalTerrainHeight(x, z);
}

export function isWaterAt(x: number, z: number): boolean {
  return getTerrainHeight(x, z) < -0.22;
}

export function getBiomeAt(x: number, z: number): BiomeType {
  const regNation = findRegionalNationAt(x, z);
  if (regNation) {
    if (isWaterAt(x, z)) return 'ocean';
    const dist = Math.hypot(x - regNation.centerX, z - regNation.centerZ);
    return dist <= 700 ? 'regional_city' : 'regional_nature';
  }
  if (findIslandAt(x, z, 8)) {
    return 'island';
  }
  if (x < -2960 || x > 5400 || Math.abs(z) > 1850) {
    return isWaterAt(x, z) ? 'ocean' : 'beach';
  }
  if (Math.hypot(x - GREAT_LAKE.x, z - GREAT_LAKE.z) <= GREAT_LAKE.radius + 10) {
    return isWaterAt(x, z) ? 'dictator_lake' : 'dictator_forest';
  }
  if (x >= 2955) {
    if (Math.abs(x - 3780) < 430 && Math.abs(z + 980) < 290) return 'dictator_base';
    if (x >= 4300) return 'dictator_forest';
    return 'dictatorship';
  }
  if (x < -1080) return 'desert';
  if (isWaterAt(x, z)) return 'ocean';
  if (x >= 1060) return 'beach';
  if (Math.abs(x - 550) < 280 && Math.abs(z + 360) < 200) return 'airbase';
  return 'city';
}

/**
 * Computes world-space XZ movement direction from virtual joystick / WASD input
 * relative to the current camera yaw so "Stick Up" ALWAYS moves toward the screen's forward direction.
 *
 * Camera convention:
 * Camera sits behind the player at offset (+sin(yaw)*dist, height, +cos(yaw)*dist),
 * looking toward the player, so the camera's forward vector on the XZ plane is:
 *   forward = (-sin(yaw), -cos(yaw))
 *   right   = (+cos(yaw), -sin(yaw))
 *
 * @param inputX Horizontal stick (-1 left, +1 right)
 * @param inputY Vertical stick (+1 forward/up, -1 backward/down)
 * @param cameraYaw Camera azimuth in radians
 */
export function computeCameraRelativeMove(
  inputX: number,
  inputY: number,
  cameraYaw: number,
): { dx: number; dz: number; magnitude: number; targetYaw: number | null } {
  const rawMag = Math.hypot(inputX, inputY);
  if (rawMag < 0.01) {
    return { dx: 0, dz: 0, magnitude: 0, targetYaw: null };
  }
  const clampedMag = Math.min(1, rawMag);
  const nx = inputX / rawMag;
  const ny = inputY / rawMag;

  const fwdX = -Math.sin(cameraYaw);
  const fwdZ = -Math.cos(cameraYaw);
  const rightX = Math.cos(cameraYaw);
  const rightZ = -Math.sin(cameraYaw);

  const dx = (fwdX * ny + rightX * nx) * clampedMag;
  const dz = (fwdZ * ny + rightZ * nx) * clampedMag;
  const targetYaw = Math.atan2(-dx, -dz);

  return { dx, dz, magnitude: clampedMag, targetYaw };
}

/**
 * Steers ground vehicles and aircraft smoothly toward the swiped camera-relative movement direction
 * so pushing Forward (Stick Up / W) after swiping always turns and drives toward the camera's front.
 */
export function computeCameraRelativeVehicleControl(
  inputX: number,
  inputY: number,
  currentYaw: number,
  cameraYaw: number,
  maxSpeed: number,
  currentSpeed: number,
  turnRate: number,
  dt: number,
): { yaw: number; speed: number; targetYaw: number | null } {
  const move = computeCameraRelativeMove(inputX, inputY, cameraYaw);
  if (move.magnitude < 0.04 || move.targetYaw === null) {
    return {
      yaw: currentYaw,
      speed: currentSpeed * Math.exp(-2.2 * dt),
      targetYaw: null,
    };
  }

  let diff = move.targetYaw - currentYaw;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;

  const maxTurn = turnRate * dt;
  const nextYaw =
    Math.abs(diff) <= maxTurn ? move.targetYaw : currentYaw + Math.sign(diff) * maxTurn;

  const alignmentFactor = Math.max(0.3, Math.cos(diff * 0.5));
  const desiredSpeed = maxSpeed * move.magnitude * alignmentFactor;
  const nextSpeed = currentSpeed + (desiredSpeed - currentSpeed) * (1 - Math.exp(-5.5 * dt));

  return { yaw: nextYaw, speed: nextSpeed, targetYaw: move.targetYaw };
}

/**
 * Resolves 2D circle vs AABB building collisions with smooth wall-sliding.
 */
export function resolveCircleVsAABBs(
  x: number,
  z: number,
  radius: number,
  colliders: BuildingCollider[],
  worldLimit = WORLD_HALF_EXTENT,
): { x: number; z: number; collided: boolean } {
  let px = Math.max(-worldLimit + radius, Math.min(worldLimit - radius, x));
  let pz = Math.max(-worldLimit + radius, Math.min(worldLimit - radius, z));
  let collided = px !== x || pz !== z;

  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < colliders.length; i++) {
      const b = colliders[i];
      // Broadphase check
      if (
        px + radius < b.minX ||
        px - radius > b.maxX ||
        pz + radius < b.minZ ||
        pz - radius > b.maxZ
      ) {
        continue;
      }

      const closestX = Math.max(b.minX, Math.min(px, b.maxX));
      const closestZ = Math.max(b.minZ, Math.min(pz, b.maxZ));
      const distX = px - closestX;
      const distZ = pz - closestZ;
      const distSq = distX * distX + distZ * distZ;

      if (distSq < radius * radius) {
        collided = true;
        if (distSq > 1e-6) {
          const dist = Math.sqrt(distSq);
          const overlap = radius - dist;
          px += (distX / dist) * overlap;
          pz += (distZ / dist) * overlap;
        } else {
          // Center is inside AABB: push out along nearest edge
          const leftPen = Math.abs(px - b.minX);
          const rightPen = Math.abs(b.maxX - px);
          const topPen = Math.abs(pz - b.minZ);
          const bottomPen = Math.abs(b.maxZ - pz);
          const minPen = Math.min(leftPen, rightPen, topPen, bottomPen);
          if (minPen === leftPen) px = b.minX - radius;
          else if (minPen === rightPen) px = b.maxX + radius;
          else if (minPen === topPen) pz = b.minZ - radius;
          else pz = b.maxZ + radius;
        }
      }
    }
  }

  return { x: px, z: pz, collided };
}

/**
 * Spatial hash grid accelerating circle-vs-AABB collision checks from O(N) over thousands
 * of buildings to O(k) over only the immediate grid cells around an actor.
 */
export class ColliderSpatialGrid {
  public readonly cellSize: number;
  private cells = new Map<number, number[]>();
  private colliders: BuildingCollider[] = [];
  private stamps = new Int32Array(0);
  private currentStamp = 1;

  constructor(cellSize = 80) {
    this.cellSize = cellSize;
  }

  private hashCell(cx: number, cz: number): number {
    return ((cx + 2048) << 16) ^ ((cz + 2048) & 0xffff);
  }

  public rebuild(colliders: BuildingCollider[]): void {
    this.cells.clear();
    this.colliders = colliders;
    if (this.stamps.length < colliders.length) {
      this.stamps = new Int32Array(Math.max(colliders.length, 64));
    } else {
      this.stamps.fill(0);
    }
    this.currentStamp = 1;

    const inv = 1 / this.cellSize;
    for (let i = 0; i < colliders.length; i++) {
      const b = colliders[i];
      const minCx = Math.floor(b.minX * inv);
      const maxCx = Math.floor(b.maxX * inv);
      const minCz = Math.floor(b.minZ * inv);
      const maxCz = Math.floor(b.maxZ * inv);
      for (let cx = minCx; cx <= maxCx; cx++) {
        for (let cz = minCz; cz <= maxCz; cz++) {
          const key = this.hashCell(cx, cz);
          let bucket = this.cells.get(key);
          if (!bucket) {
            bucket = [];
            this.cells.set(key, bucket);
          }
          bucket.push(i);
        }
      }
    }
  }

  public query(x: number, z: number, pad: number, out: BuildingCollider[]): BuildingCollider[] {
    out.length = 0;
    if (this.colliders.length === 0) return out;

    this.currentStamp++;
    if (this.currentStamp >= 0x7ffffff0) {
      this.stamps.fill(0);
      this.currentStamp = 1;
    }
    const stamp = this.currentStamp;
    const inv = 1 / this.cellSize;
    const minCx = Math.floor((x - pad) * inv);
    const maxCx = Math.floor((x + pad) * inv);
    const minCz = Math.floor((z - pad) * inv);
    const maxCz = Math.floor((z + pad) * inv);

    for (let cx = minCx; cx <= maxCx; cx++) {
      for (let cz = minCz; cz <= maxCz; cz++) {
        const bucket = this.cells.get(this.hashCell(cx, cz));
        if (!bucket) continue;
        for (let i = 0; i < bucket.length; i++) {
          const idx = bucket[i];
          if (this.stamps[idx] !== stamp) {
            this.stamps[idx] = stamp;
            out.push(this.colliders[idx]);
          }
        }
      }
    }
    return out;
  }
}

export function resolveCircleVsGrid(
  x: number,
  z: number,
  radius: number,
  grid: ColliderSpatialGrid,
  scratch: BuildingCollider[],
  worldLimit = WORLD_HALF_EXTENT,
): { x: number; z: number; collided: boolean } {
  const nearby = grid.query(x, z, radius + 12, scratch);
  return resolveCircleVsAABBs(x, z, radius, nearby, worldLimit);
}

/**
 * Casts a normalized ray from (ox, oy, oz) along (dx, dy, dz) up to maxDist against
 * 3D extruded BuildingColliders ([0, b.height] on Y), returning the nearest hit distance
 * (or null if clear). Used for camera wall pull-in, manual-aim bullet cover blocking, and LOS.
 */
export function intersectRayAABBs3D(
  ox: number,
  oy: number,
  oz: number,
  dx: number,
  dy: number,
  dz: number,
  maxDist: number,
  colliders: BuildingCollider[],
  baseMinY = -2,
): { dist: number; collider: BuildingCollider } | null {
  let closestDist = maxDist;
  let hitCollider: BuildingCollider | null = null;

  for (let i = 0; i < colliders.length; i++) {
    const b = colliders[i];
    let tmin = 0;
    let tmax = closestDist;

    // X slab
    if (Math.abs(dx) < 1e-8) {
      if (ox < b.minX || ox > b.maxX) continue;
    } else {
      const inv = 1 / dx;
      let t1 = (b.minX - ox) * inv;
      let t2 = (b.maxX - ox) * inv;
      if (t1 > t2) {
        const tmp = t1;
        t1 = t2;
        t2 = tmp;
      }
      tmin = Math.max(tmin, t1);
      tmax = Math.min(tmax, t2);
      if (tmin > tmax) continue;
    }

    // Y slab
    if (Math.abs(dy) < 1e-8) {
      if (oy < baseMinY || oy > b.height) continue;
    } else {
      const inv = 1 / dy;
      let t1 = (baseMinY - oy) * inv;
      let t2 = (b.height - oy) * inv;
      if (t1 > t2) {
        const tmp = t1;
        t1 = t2;
        t2 = tmp;
      }
      tmin = Math.max(tmin, t1);
      tmax = Math.min(tmax, t2);
      if (tmin > tmax) continue;
    }

    // Z slab
    if (Math.abs(dz) < 1e-8) {
      if (oz < b.minZ || oz > b.maxZ) continue;
    } else {
      const inv = 1 / dz;
      let t1 = (b.minZ - oz) * inv;
      let t2 = (b.maxZ - oz) * inv;
      if (t1 > t2) {
        const tmp = t1;
        t1 = t2;
        t2 = tmp;
      }
      tmin = Math.max(tmin, t1);
      tmax = Math.min(tmax, t2);
      if (tmin > tmax) continue;
    }

    if (tmin > 0.02 && tmin < closestDist) {
      closestDist = tmin;
      hitCollider = b;
    }
  }

  return hitCollider ? { dist: closestDist, collider: hitCollider } : null;
}

/**
 * Checks whether a 3D line-of-sight segment between two points is unobstructed
 * by any BuildingCollider wall or cover obstacle above `minCheckHeight`.
 */
export function hasLineOfSight3D(
  ax: number,
  ay: number,
  az: number,
  bx: number,
  by: number,
  bz: number,
  colliders: BuildingCollider[],
  minBlockHeight = 0.9,
): boolean {
  const vx = bx - ax;
  const vy = by - ay;
  const vz = bz - az;
  const dist = Math.hypot(vx, vy, vz);
  if (dist < 0.05) return true;
  const inv = 1 / dist;
  const dx = vx * inv;
  const dy = vy * inv;
  const dz = vz * inv;

  for (let i = 0; i < colliders.length; i++) {
    const c = colliders[i];
    if (c.height < minBlockHeight) continue;
    const hit = intersectRayAABBs3D(ax, ay, az, dx, dy, dz, dist - 0.15, [c], 0);
    if (hit) return false;
  }
  return true;
}

/**
 * Checks whether a procedural city building footprint can be placed without overlapping
 * roads, Tsukuba Station spawn plaza, facilities (including Hyakuri Air Base), or existing colliders.
 */
export function canPlaceCityBuilding(
  cx: number,
  cz: number,
  halfW: number,
  halfD: number,
  facilities: FacilityDef[],
  existingColliders: BuildingCollider[],
  roadGridStep = 160,
  roadHalfWidth = 10.5,
): boolean {
  // Keep urban buildings inside Tsukuba city limits (leaving West Desert & East Ocean open)
  if (cx - halfW < -1035 || cx + halfW > 1015) return false;
  if (Math.abs(cz) + halfD > 1600) return false;

  if (Math.abs(cx) < 28 + halfW && Math.abs(cz) < 28 + halfD) return false;

  const modX = Math.abs(((cx % roadGridStep) + roadGridStep) % roadGridStep);
  const modZ = Math.abs(((cz % roadGridStep) + roadGridStep) % roadGridStep);
  if (modX < roadHalfWidth + halfW || modX > roadGridStep - (roadHalfWidth + halfW)) return false;
  if (modZ < roadHalfWidth + halfD || modZ > roadGridStep - (roadHalfWidth + halfD)) return false;

  for (const f of facilities) {
    const padX =
      f.kind === 'jsdf_base'
        ? 290
        : f.kind === 'dictator_base'
          ? 445
          : f.kind === 'dictator_palace'
            ? 80
            : f.kind === 'jmsdf_naval_base' || f.kind === 'marina' || f.kind === 'dictator_port'
              ? 55
              : 32;
    const padZ =
      f.kind === 'jsdf_base'
        ? 210
        : f.kind === 'dictator_base'
          ? 300
          : f.kind === 'dictator_palace'
            ? 80
            : f.kind === 'jmsdf_naval_base' || f.kind === 'marina' || f.kind === 'dictator_port'
              ? 48
              : 32;
    if (Math.abs(cx - f.x) < padX + halfW && Math.abs(cz - f.z) < padZ + halfD) {
      return false;
    }
  }

  const minX = cx - halfW - 1.5;
  const maxX = cx + halfW + 1.5;
  const minZ = cz - halfD - 1.5;
  const maxZ = cz + halfD + 1.5;
  for (let i = 0; i < existingColliders.length; i++) {
    const b = existingColliders[i];
    if (maxX > b.minX && minX < b.maxX && maxZ > b.minZ && minZ < b.maxZ) {
      return false;
    }
  }

  return true;
}

export interface AimTargetCandidate {
  id: string;
  name: string;
  x: number;
  y: number;
  z: number;
  isHostile: boolean;
  hp: number;
}

/**
 * Selects the best auto-aim target within range, strongly favoring hostile targets (police/JSDF)
 * and targets closer to the camera's forward sightline.
 */
export function findAutoAimTarget(
  originX: number,
  originZ: number,
  camForwardX: number,
  camForwardZ: number,
  candidates: AimTargetCandidate[],
  maxRange: number,
): AimTargetCandidate | null {
  let best: AimTargetCandidate | null = null;
  let bestScore = -Infinity;

  const fwdLen = Math.hypot(camForwardX, camForwardZ) || 1;
  const fx = camForwardX / fwdLen;
  const fz = camForwardZ / fwdLen;

  for (let i = 0; i < candidates.length; i++) {
    const c = candidates[i];
    if (c.hp <= 0) continue;
    const dx = c.x - originX;
    const dz = c.z - originZ;
    const dist = Math.hypot(dx, dz);
    if (dist > maxRange || dist < 0.5) continue;

    const dirX = dx / dist;
    const dirZ = dz / dist;
    const dot = dirX * fx + dirZ * fz; // -1 to +1

    // Prefer targets in front of camera, close by, and hostile
    if (dot < -0.35 && dist > 10) continue;

    const hostileBonus = c.isHostile ? 45 : 0;
    const distScore = (1 - dist / maxRange) * 40;
    const angleScore = (dot + 1) * 25;
    const total = hostileBonus + distScore + angleScore;

    if (total > bestScore) {
      bestScore = total;
      best = c;
    }
  }

  return best;
}

/**
 * Maps numeric relationship score (0..100) to the 4 GTA6 relationship stages.
 */
export function computeRelationshipStage(score: number): RelationshipStage {
  if (score >= 80) return 'Hot Together';
  if (score >= 55) return 'Crazy in Love';
  if (score >= 30) return 'Not So Hot';
  return 'Running on Empty';
}

/**
 * Computes 0..6 Wanted stars from accumulated crime score.
 */
export function computeWantedLevel(crimeScore: number): number {
  if (crimeScore <= 0) return 0;
  if (crimeScore < 40) return 1;
  if (crimeScore < 100) return 2;
  if (crimeScore < 190) return 3;
  if (crimeScore < 310) return 4;
  if (crimeScore < 460) return 5;
  return 6;
}

/**
 * Applies Heat-reduction actions (changing outfit at Safehouse or swapping vehicles).
 */
export function applyHeatReduction(
  heat: HeatProfile,
  crimeScore: number,
  action: 'change_outfit' | 'swap_vehicle' | 'cooldown_tick',
  dt = 0,
): { heat: HeatProfile; crimeScore: number } {
  if (action === 'change_outfit') {
    return {
      heat: {
        ...heat,
        faceRecognized: false,
        outfitAlert: false,
        witnesses: Math.max(0, heat.witnesses - 2),
      },
      crimeScore: Math.max(0, crimeScore * 0.35),
    };
  }
  if (action === 'swap_vehicle') {
    return {
      heat: {
        ...heat,
        vehiclePlateKnown: false,
      },
      crimeScore: Math.max(0, crimeScore * 0.65),
    };
  }
  // cooldown_tick when out of line of sight
  const decayRate = !heat.faceRecognized && !heat.vehiclePlateKnown ? 18 : 6;
  const nextCrime = Math.max(0, crimeScore - decayRate * dt);
  return {
    heat:
      nextCrime <= 0
        ? { faceRecognized: false, outfitAlert: false, vehiclePlateKnown: false, witnesses: 0 }
        : heat,
    crimeScore: nextCrime,
  };
}

export type MissionEvent =
  | 'robbed_tx_mart'
  | 'changed_outfit_safehouse'
  | 'cracked_bank_vault'
  | 'boarded_military_aircraft';

export function advanceMissionIndex(currentIndex: number, event: MissionEvent): number {
  if (currentIndex === 0 && event === 'robbed_tx_mart') return 1;
  if (currentIndex === 1 && event === 'changed_outfit_safehouse') return 2;
  if (currentIndex === 2 && event === 'cracked_bank_vault') return 3;
  if (currentIndex === 3 && event === 'boarded_military_aircraft') return 4;
  return currentIndex;
}

export const BOMBER_SPECS = {
  maxHp: 1400,
  playerMaxSpeed: 120,
  playerTurnRate: 2.15,
  playerDropInterval: 0.35,
  aiSpeed: 64,
  aiTurnRate: 1.15,
  aiDropInterval: 1.85,
  aiDropRange: 130,
  bombRadius: 50,
  bombHumanDamage: 200,
  bombVehicleDamage: 280,
} as const;

export const BATTLESHIP_CANNON_SPECS = {
  shellRadius: Math.round(BOMBER_SPECS.bombRadius * 1.5),
  shellHumanDamage: Math.round(BOMBER_SPECS.bombHumanDamage * 1.5),
  shellVehicleDamage: Math.round(BOMBER_SPECS.bombVehicleDamage * 1.5),
  playerFireInterval: 0.85,
  aimRange: 320,
  aiPlayerTargetHumanDamage: 125,
  aiWarRadius: 48,
} as const;

export const AIRCRAFT_BOOST_MULTIPLIER = 6;
export const CIVILIAN_SUPERSONIC_JET_BASE_SPEED = 190;

export function isFlyingVehicleKind(kind: VehicleKind | null): boolean {
  return kind === 'fighter_jet' || kind === 'bomber' || kind === 'helicopter';
}

export function getAircraftBaseMaxSpeed(kind: VehicleKind): number {
  if (kind === 'fighter_jet') return 125;
  if (kind === 'bomber') return BOMBER_SPECS.playerMaxSpeed;
  if (kind === 'helicopter') return 48;
  return 0;
}

export function getAircraftEffectiveSpeed(kind: VehicleKind, boostActive: boolean): number {
  const base = getAircraftBaseMaxSpeed(kind);
  if (base <= 0) return 0;
  return boostActive && isFlyingVehicleKind(kind)
    ? base * AIRCRAFT_BOOST_MULTIPLIER
    : base;
}

export function getVehicleAirEffectiveSpeed(
  kind: VehicleKind,
  faction: FactionId | undefined,
  boostActive: boolean,
): number {
  const base =
    kind === 'fighter_jet' && faction === 'neutral'
      ? CIVILIAN_SUPERSONIC_JET_BASE_SPEED
      : getAircraftBaseMaxSpeed(kind);
  if (base <= 0) return 0;
  return boostActive && isFlyingVehicleKind(kind)
    ? base * AIRCRAFT_BOOST_MULTIPLIER
    : base;
}

export function isCivilianVehicle(
  kind: VehicleKind | null,
  faction: FactionId | undefined,
): boolean {
  return Boolean(kind && faction === 'neutral');
}

export function isPeacefulCivilianVisit(
  activeVehicleKind: VehicleKind | null,
  activeVehicleFaction: FactionId | undefined,
  arrivedByCivilianCraft: boolean,
  civilianPeaceViolated: boolean,
): boolean {
  if (civilianPeaceViolated) return false;
  return isCivilianVehicle(activeVehicleKind, activeVehicleFaction) || arrivedByCivilianCraft;
}

export function shouldAttackOnNationVisit(
  isEnemyNation: boolean,
  isAlerted: boolean,
  isCivilianVeh: boolean,
): boolean {
  if (!isEnemyNation && !isAlerted) return false;
  if (isCivilianVeh && !isEnemyNation) return false;
  return true;
}

export function shouldTriggerBaseIntrusionAlert(
  isFriendly: boolean,
  isConquered: boolean,
  isDisguised: boolean,
  isCivilianVeh: boolean,
): boolean {
  if (isFriendly || isConquered || isDisguised || isCivilianVeh) return false;
  return true;
}

/**
 * Per-vehicle durability table so vehicles absorb damage until hitting 0 HP before destroying.
 */
export function getVehicleMaxHp(kind: VehicleKind): number {
  switch (kind) {
    case 'desert_buggy':
      return 190;
    case 'sports':
      return 210;
    case 'sedan':
      return 240;
    case 'speedboat':
      return 260;
    case 'police_car':
      return 310;
    case 'helicopter':
      return 420;
    case 'fighter_jet':
      return 500;
    case 'bomber':
      return BOMBER_SPECS.maxHp;
    case 'jmsdf_ship':
      return 1250;
    case 'battleship':
      return 2600;
    case 'aircraft_carrier':
      return 4200;
  }
}

/**
 * Scales active police/JSDF reinforcements strictly by Wanted level (★1..★6)
 * so minor offenses trigger a modest squad instead of overwhelming swarms.
 */
export function getWantedResponseCaps(wantedStars: number): {
  maxFootHostiles: number;
  maxGroundCars: number;
  maxHelis: number;
  maxJets: number;
  maxBombers: number;
  maxShips: number;
  spawnInterval: number;
} {
  const s = Math.max(0, Math.min(6, Math.round(wantedStars)));
  if (s === 0) {
    return {
      maxFootHostiles: 0,
      maxGroundCars: 0,
      maxHelis: 0,
      maxJets: 0,
      maxBombers: 0,
      maxShips: 0,
      spawnInterval: 99,
    };
  }
  const table = [
    { maxFootHostiles: 0, maxGroundCars: 0, maxHelis: 0, maxJets: 0, maxBombers: 0, maxShips: 0, spawnInterval: 99 },
    { maxFootHostiles: 4, maxGroundCars: 1, maxHelis: 0, maxJets: 0, maxBombers: 0, maxShips: 1, spawnInterval: 9.0 },
    { maxFootHostiles: 7, maxGroundCars: 2, maxHelis: 1, maxJets: 0, maxBombers: 0, maxShips: 1, spawnInterval: 7.2 },
    { maxFootHostiles: 11, maxGroundCars: 3, maxHelis: 1, maxJets: 0, maxBombers: 0, maxShips: 2, spawnInterval: 6.0 },
    { maxFootHostiles: 15, maxGroundCars: 3, maxHelis: 2, maxJets: 1, maxBombers: 0, maxShips: 2, spawnInterval: 5.0 },
    { maxFootHostiles: 20, maxGroundCars: 4, maxHelis: 2, maxJets: 2, maxBombers: 1, maxShips: 2, spawnInterval: 4.2 },
    { maxFootHostiles: 26, maxGroundCars: 5, maxHelis: 3, maxJets: 2, maxBombers: 1, maxShips: 3, spawnInterval: 3.5 },
  ];
  return table[s];
}

/**
 * Returns true if the player is currently riding a Tsukuba Police/JSDF/JMSDF vehicle
 * and hasn't compromised their disguise yet—preventing immediate gunfire from Tsukuba forces.
 */
export function isPlayerDisguisedInFactionVehicle(
  vehicleKind: VehicleKind | null,
  vehicleFaction: FactionId | undefined,
  disguiseCompromised: boolean,
): boolean {
  if (!vehicleKind || disguiseCompromised) return false;
  if (vehicleFaction === 'tsukuba') return true;
  return vehicleKind === 'police_car' || vehicleKind === 'jmsdf_ship';
}

/**
 * Determines whether attacking a foreign target while riding a Tsukuba Police/JSDF/JMSDF vehicle
 * automatically ignites war between Tsukuba and the opposite dictatorship nation.
 */
export function shouldTriggerAutoWar(
  autoWarEnabled: boolean,
  playerVehicleKind: VehicleKind | null,
  playerVehicleFaction: FactionId | undefined,
  targetFaction: FactionId,
  playerOwnsNation = true,
): boolean {
  if (!playerOwnsNation || !autoWarEnabled || !playerVehicleKind) return false;
  const isTsukubaServiceVehicle =
    playerVehicleFaction === 'tsukuba' ||
    playerVehicleKind === 'police_car' ||
    playerVehicleKind === 'jmsdf_ship';
  return isTsukubaServiceVehicle && targetFaction === 'dictatorship';
}

/**
 * Triggers full military alert & air/ground retaliation by Arcadia Dictatorship ONLY
 * (never when attacking one of the 10 world nations).
 */
export function shouldAlertDictatorship(
  targetFaction: FactionId,
  playerOwnsNation: boolean,
  targetNationId?: NationId,
): boolean {
  if (targetNationId && targetNationId !== 'arcadia') return false;
  return targetFaction === 'dictatorship' && !playerOwnsNation;
}

export function getDictatorshipResponseCaps(
  alerted: boolean,
  playerOwnsNation: boolean,
  playerX: number,
  playerInWater: boolean,
  playerBiome?: BiomeType,
  playerNationId?: NationId | null,
): {
  active: boolean;
  maxJets: number;
  maxHelis: number;
  maxBombers: number;
  maxCombatCars: number;
  maxSoldiers: number;
  maxShips: number;
  spawnInterval: number;
} {
  if (!alerted || playerOwnsNation) {
    return {
      active: false,
      maxJets: 0,
      maxHelis: 0,
      maxBombers: 0,
      maxCombatCars: 0,
      maxSoldiers: 0,
      maxShips: 0,
      spawnInterval: 99,
    };
  }
  if (playerBiome === 'island') {
    return {
      active: false,
      maxJets: 0,
      maxHelis: 0,
      maxBombers: 0,
      maxCombatCars: 0,
      maxSoldiers: 0,
      maxShips: 0,
      spawnInterval: 99,
    };
  }
  if (playerNationId && playerNationId !== 'arcadia') {
    return {
      active: false,
      maxJets: 0,
      maxHelis: 0,
      maxBombers: 0,
      maxCombatCars: 0,
      maxSoldiers: 0,
      maxShips: 0,
      spawnInterval: 99,
    };
  }
  const onDictLand =
    !playerInWater &&
    playerX >= 2920 &&
    playerX <= 5450 &&
    playerBiome !== 'regional_city' &&
    playerBiome !== 'regional_nature';
  const inEastSea =
    playerInWater &&
    playerX >= 1800 &&
    playerX <= 3020 &&
    playerBiome !== 'regional_city' &&
    playerBiome !== 'regional_nature';
  if (!onDictLand && !inEastSea) {
    return {
      active: false,
      maxJets: 0,
      maxHelis: 0,
      maxBombers: 0,
      maxCombatCars: 0,
      maxSoldiers: 0,
      maxShips: 0,
      spawnInterval: 99,
    };
  }
  return {
    active: true,
    maxJets: 2,
    maxHelis: 2,
    maxBombers: 1,
    maxCombatCars: onDictLand ? 2 : 0,
    maxSoldiers: onDictLand ? 4 : 0,
    maxShips: inEastSea ? 1 : 0,
    spawnInterval: 4.5,
  };
}

/**
 * Returns the opposing nation faction for the player's currently controlled military course.
 */
export function getEnemyFactionForPlayerSide(
  controlledSide: ControlledNationSide,
): 'tsukuba' | 'dictatorship' {
  return controlledSide === 'tsukuba' ? 'dictatorship' : 'tsukuba';
}

/**
 * Returns home & enemy strategic anchor coordinates for whichever nation's military the player leads.
 */
export function getWarCommandAnchors(controlledSide: ControlledNationSide): {
  enemyFaction: 'tsukuba' | 'dictatorship';
  enemyLandX: number;
  enemyLandZ: number;
  enemySeaX: number;
  homeLandX: number;
  homeLandZ: number;
  homeSeaX: number;
} {
  if (controlledSide === 'tsukuba') {
    return {
      enemyFaction: 'dictatorship',
      enemyLandX: 3520,
      enemyLandZ: 0,
      enemySeaX: 2740,
      homeLandX: 550,
      homeLandZ: -360,
      homeSeaX: 1260,
    };
  }
  return {
    enemyFaction: 'tsukuba',
    enemyLandX: 180,
    enemyLandZ: 0,
    enemySeaX: 1480,
    homeLandX: 3450,
    homeLandZ: 0,
    homeSeaX: 2760,
  };
}

