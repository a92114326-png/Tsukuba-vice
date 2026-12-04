import { REGIONAL_NATION_DEFS } from './nationWarSystem';
import { GREAT_LAKE, ISLANDS, isWaterAt } from './rules';
import { FactionId, NationId, WeaponId, WildlifeSpecies } from './types';

export interface NpcSpawnBlueprint {
  role:
    | 'civilian'
    | 'police'
    | 'jsdf'
    | 'jsdf_commander'
    | 'dictator_citizen'
    | 'dictator_soldier'
    | 'dictator'
    | 'regional_citizen'
    | 'regional_soldier'
    | 'nation_commander';
  faction: FactionId;
  nationId?: NationId;
  name: string;
  x: number;
  z: number;
  tint?: number;
}

export interface WildlifeSpawnBlueprint {
  species: WildlifeSpecies;
  name: string;
  x: number;
  z: number;
  aggressive: boolean;
  islandId?: string;
}

export interface LootDropSpec {
  kind: 'cash' | 'ammo' | 'medkit' | 'weapon';
  value: number;
  weaponId?: WeaponId;
  colorHex: number;
}

/**
 * Generates NPC populations across Tsukuba City, Western Desert Outposts, Hyakuri Air Base,
 * JMSDF Naval Pier, and the opposite Dictatorship Nation (Metropolis, Military Base, & Palace).
 */
export function buildTsukubaPopulationSpawns(): NpcSpawnBlueprint[] {
  const spawns: NpcSpawnBlueprint[] = [];
  const civColors = [0x3b82f6, 0x10b981, 0xf59e0b, 0xec4899, 0x8b5cf6, 0x64748b];

  const ensureDrySpot = (x: number, z: number, fallbackX: number, fallbackZ: number): [number, number] => {
    if (!isWaterAt(x, z)) return [x, z];
    for (const r of [42, 95, 165, 245]) {
      for (let k = 0; k < 8; k++) {
        const ang = (k / 8) * Math.PI * 2;
        const tx = x + Math.cos(ang) * r;
        const tz = z + Math.sin(ang) * r;
        if (!isWaterAt(tx, tz)) return [tx, tz];
      }
    }
    if (!isWaterAt(fallbackX, fallbackZ)) return [fallbackX, fallbackZ];
    return [fallbackX + 18, fallbackZ + 18];
  };

  // 1. Tsukuba Station & Sloped District Civilians (1320 pedestrians = 20x)
  for (let i = 0; i < 1320; i++) {
    const angle = (i * 2.39996) % (Math.PI * 2);
    const rad = 16 + ((i * 37) % 860);
    const [cx, cz] = ensureDrySpot(
      Math.cos(angle) * rad,
      Math.sin(angle) * rad,
      -40 + ((i % 9) - 4) * 18,
      20 + (((i >> 3) % 7) - 3) * 18,
    );
    spawns.push({
      role: 'civilian',
      faction: 'neutral',
      nationId: 'tsukuba',
      name: `つくば市民 #${i + 1}`,
      x: cx,
      z: cz,
      tint: civColors[i % civColors.length],
    });
  }

  // 2. Tsukuba Police Force (280 officers = 10x across HQ, avenues, and desert checkpoints)
  for (let i = 0; i < 280; i++) {
    if (i < 80) {
      const col = i % 10;
      const row = Math.floor(i / 10);
      const [px, pz] = ensureDrySpot(156 + col * 14, 118 + row * 14, 175, 140);
      spawns.push({
        role: 'police',
        faction: 'tsukuba',
        nationId: 'tsukuba',
        name: `茨城県警 機動隊 #${i + 1}`,
        x: px,
        z: pz,
      });
    } else if (i < 220) {
      const idx = i - 80;
      const angle = (idx * 2.39996) % (Math.PI * 2);
      const rad = 60 + ((idx * 43) % 780);
      const [px, pz] = ensureDrySpot(Math.cos(angle) * rad, Math.sin(angle) * rad, 0, 120);
      spawns.push({
        role: 'police',
        faction: 'tsukuba',
        nationId: 'tsukuba',
        name: `つくば警察署 巡査 #${idx + 1}`,
        x: px,
        z: pz,
      });
    } else {
      const idx = i - 220;
      spawns.push({
        role: 'police',
        faction: 'tsukuba',
        nationId: 'tsukuba',
        name: `砂漠警備 茨城県警 #${idx + 1}`,
        x: -1240 - (idx % 10) * 105,
        z: -540 + Math.floor(idx / 10) * 195,
      });
    }
  }

  // 3. Hyakuri Air Base (280) + JMSDF Naval Pier (90) + Desert JSDF Patrol (50) = 420 troops (10x)
  for (let i = 0; i < 280; i++) {
    const col = i % 20;
    const row = Math.floor(i / 20);
    const [jx, jz] = ensureDrySpot(335 + col * 24, -460 + row * 24, 550, -360);
    spawns.push({
      role: 'jsdf',
      faction: 'tsukuba',
      nationId: 'tsukuba',
      name: `航空自衛隊 百里基地隊員 #${i + 1}`,
      x: jx,
      z: jz,
    });
  }
  for (let i = 0; i < 90; i++) {
    const col = i % 6;
    const row = Math.floor(i / 6);
    const [nx, nz] = ensureDrySpot(1062 + col * 10, -695 + row * 12, 1088, -620);
    spawns.push({
      role: 'jsdf',
      faction: 'tsukuba',
      nationId: 'tsukuba',
      name: `海上自衛隊 基地隊員 #${i + 1}`,
      x: nx,
      z: nz,
      tint: 0x1e3a8a,
    });
  }
  for (let i = 0; i < 50; i++) {
    spawns.push({
      role: 'jsdf',
      faction: 'tsukuba',
      nationId: 'tsukuba',
      name: `砂漠展開 自衛隊偵察班 #${i + 1}`,
      x: -1380 - (i % 10) * 115,
      z: -480 + Math.floor(i / 10) * 230,
    });
  }

  // Hyakuri Air Base JSDF Commander Boss (outside Command HQ entrance at 382, -316)
  spawns.push({
    role: 'jsdf_commander',
    faction: 'tsukuba',
    nationId: 'tsukuba',
    name: '自衛隊 司令官（百里基地 司令）',
    x: 382,
    z: -316,
    tint: 0x14532d,
  });

  // 4. Opposite Dictatorship Nation: Citizens (900 = 20x) + Dictator Army (420 = 10x) + The Dictator Boss (1)
  const dictCivColors = [0xf59e0b, 0x9f1239, 0xd97706, 0x475569, 0xe2e8f0];
  for (let i = 0; i < 900; i++) {
    const ang = (i * 2.39996) % (Math.PI * 2);
    const rx = 60 + ((i * 31) % 690);
    const rz = 60 + ((i * 47) % 820);
    const [cx, cz] = ensureDrySpot(
      3750 + Math.cos(ang) * rx,
      Math.sin(ang) * rz,
      3680 + ((i % 7) - 3) * 24,
      ((i >> 3) % 7 - 3) * 24,
    );
    spawns.push({
      role: 'dictator_citizen',
      faction: 'dictatorship',
      nationId: 'arcadia',
      name: `アルカディア市民 #${i + 1}`,
      x: cx,
      z: cz,
      tint: dictCivColors[i % dictCivColors.length],
    });
  }
  for (let i = 0; i < 420; i++) {
    let sx = 3750;
    let sz = 0;
    if (i < 240) {
      sx = 3380 + (i % 20) * 42;
      sz = -1240 + Math.floor(i / 20) * 44;
    } else if (i < 340) {
      const ang = ((i - 240) / 100) * Math.PI * 2;
      const rad = 42 + ((i % 5) * 16);
      sx = 3750 + Math.cos(ang) * rad;
      sz = Math.sin(ang) * rad;
    } else {
      const idx = i - 340;
      sx = 3060 + (idx % 16) * 76;
      sz = -480 + Math.floor(idx / 16) * 210;
    }
    [sx, sz] = ensureDrySpot(sx, sz, 3750, -980);
    spawns.push({
      role: 'dictator_soldier',
      faction: 'dictatorship',
      nationId: 'arcadia',
      name: i >= 240 && i < 340 ? `親衛隊エリート #${i - 239}` : `アルカディア帝国軍兵 #${i + 1}`,
      x: sx,
      z: sz,
      tint: 0x7f1d1d,
    });
  }

  // The Dictator Boss standing in front of his flamboyant Golden Palace!
  spawns.push({
    role: 'dictator',
    faction: 'dictatorship',
    nationId: 'arcadia',
    name: '総統・独裁者ブラッド',
    x: 3750,
    z: 48,
    tint: 0xfbbf24,
  });

  // 5. All 10 Regional Japanese City Nations: 600 Citizens (20x) + 180 Base/City/Harbor Troops + Commander Boss
  for (const n of REGIONAL_NATION_DEFS) {
    for (let i = 0; i < 600; i++) {
      const ang = (i * 2.39996) % (Math.PI * 2);
      const rad = 36 + ((i * 41) % 860);
      const [cx, cz] = ensureDrySpot(
        n.centerX + Math.cos(ang) * rad,
        n.centerZ + Math.sin(ang) * rad,
        n.centerX + ((i % 7) - 3) * 20,
        n.centerZ + (((i >> 2) % 5) - 2) * 20,
      );
      spawns.push({
        role: 'regional_citizen',
        faction: 'neutral',
        nationId: n.id,
        name: `${n.capitalName} 市民 #${i + 1}`,
        x: cx,
        z: cz,
        tint: n.colorHex,
      });
    }
    for (let i = 0; i < 180; i++) {
      let sx = n.baseX;
      let sz = n.baseZ;
      let label = `${n.capitalName} 基地守備兵 #${i + 1}`;
      if (i < 100) {
        const col = i % 10;
        const row = Math.floor(i / 10);
        [sx, sz] = ensureDrySpot(
          n.baseX - 240 + col * 52,
          n.baseZ - 165 + row * 36,
          n.baseX,
          n.baseZ,
        );
      } else if (i < 150) {
        const idx = i - 100;
        const ang = (idx * 2.39996) % (Math.PI * 2);
        const rad = 60 + ((idx % 5) * 48);
        [sx, sz] = ensureDrySpot(
          n.centerX + Math.cos(ang) * rad,
          n.centerZ + Math.sin(ang) * rad,
          n.centerX + 32,
          n.centerZ + 32,
        );
        label = `${n.capitalName} 首都防衛兵 #${idx + 1}`;
      } else {
        const idx = i - 150;
        const row = Math.floor(idx / 3);
        const col = idx % 3;
        [sx, sz] = ensureDrySpot(
          n.harborX - 38 - col * 18,
          n.harborZ + (row - 5) * 22,
          n.centerX + 42,
          n.centerZ + 42,
        );
        label = `${n.capitalName} 軍港警備兵 #${idx + 1}`;
      }
      spawns.push({
        role: 'regional_soldier',
        faction: 'neutral',
        nationId: n.id,
        name: label,
        x: sx,
        z: sz,
        tint: n.colorHex,
      });
    }
    const [cmdX, cmdZ] = ensureDrySpot(n.centerX, n.centerZ + 48, n.centerX, n.centerZ + 28);
    spawns.push({
      role: 'nation_commander',
      faction: 'neutral',
      nationId: n.id,
      name: n.leaderName,
      x: cmdX,
      z: cmdZ,
      tint: n.colorHex,
    });
  }

  return spawns;
}

/**
 * Generates deterministic wildlife spawns across:
 * - Western Rocky Desert: Prominent Camel herds near desert highway & rock formations
 * - Eastern Ocean: Aggressive Sharks & Schools of Fish
 * - 3 Forested Uninhabited Islands: Bears, Boars, Deer, Foxes, Rabbits
 * - Dictatorship Backland Forest & Great Lake: Bears, Boars, Deer, Foxes, Rabbits, & Lake Fish
 */
export function buildWildlifeSpawns(): WildlifeSpawnBlueprint[] {
  const list: WildlifeSpawnBlueprint[] = [];

  // 1. Desert Camels (36 camels, including herds right by the desert entrance x = -1140..-1950!)
  for (let i = 0; i < 36; i++) {
    const herd = Math.floor(i / 4);
    const hx = -1155 - (herd % 4) * 260 + ((i % 4) - 1.5) * 18;
    const hz = (Math.floor(herd / 4) - 1) * 260 + ((i % 3) - 1) * 22 + (i % 2 === 0 ? 32 : -32);
    list.push({
      species: 'camel',
      name: `砂漠のラクダ #${i + 1}`,
      x: hx,
      z: hz,
      aggressive: false,
    });
  }

  // 2. Ocean Sharks (patrolling ocean waters x = 1220..2820)
  for (let i = 0; i < 28; i++) {
    const sx = 1220 + (i % 7) * 240;
    const sz = -1050 + Math.floor(i / 7) * 680 + (i % 3) * 95;
    if (!isWaterAt(sx, sz)) continue;
    list.push({
      species: 'shark',
      name: `ホオジロザメ #${i + 1}`,
      x: sx,
      z: sz,
      aggressive: true,
    });
  }

  // 3. Ocean & Great Lake Fish Schools
  for (let i = 0; i < 42; i++) {
    const fx = 1165 + (i % 8) * 210 + (i % 2) * 35;
    const fz = -900 + Math.floor(i / 8) * 360 + (i % 4) * 24;
    if (!isWaterAt(fx, fz)) continue;
    list.push({
      species: 'fish',
      name: '太平洋の魚群',
      x: fx,
      z: fz,
      aggressive: false,
    });
  }
  for (let i = 0; i < 16; i++) {
    const ang = (i / 16) * Math.PI * 2;
    const r = 60 + (i % 4) * 52;
    const lx = GREAT_LAKE.x + Math.cos(ang) * r;
    const lz = GREAT_LAKE.z + Math.sin(ang) * r;
    list.push({
      species: 'fish',
      name: '大湖の淡水魚群',
      x: lx,
      z: lz,
      aggressive: false,
    });
  }

  // 4. Three Uninhabited Islands Wildlife
  const islandRoster: Record<
    'large' | 'medium' | 'small',
    { species: WildlifeSpecies; name: string; count: number; aggressive: boolean }[]
  > = {
    large: [
      { species: 'bear', name: '無人島のヒグマ', count: 4, aggressive: true },
      { species: 'boar', name: '野生イノシシ', count: 6, aggressive: true },
      { species: 'deer', name: '野生シカ', count: 8, aggressive: false },
      { species: 'fox', name: 'キタキツネ', count: 5, aggressive: false },
      { species: 'rabbit', name: '野ウサギ', count: 7, aggressive: false },
    ],
    medium: [
      { species: 'boar', name: '野生イノシシ', count: 4, aggressive: true },
      { species: 'deer', name: '野生シカ', count: 6, aggressive: false },
      { species: 'fox', name: '島キツネ', count: 4, aggressive: false },
      { species: 'rabbit', name: '野ウサギ', count: 5, aggressive: false },
    ],
    small: [
      { species: 'deer', name: '野生シカ', count: 3, aggressive: false },
      { species: 'fox', name: '島キツネ', count: 3, aggressive: false },
      { species: 'rabbit', name: '野ウサギ', count: 4, aggressive: false },
    ],
  };

  for (let idx = 0; idx < ISLANDS.length; idx++) {
    const isl = ISLANDS[idx];
    const groups =
      idx < 3
        ? islandRoster[isl.sizeClass]
        : [
            { species: 'deer' as const, name: '島シカ', count: 2, aggressive: false },
            { species: 'fox' as const, name: '島キツネ', count: 2, aggressive: false },
          ];
    let counter = 0;
    for (const g of groups) {
      for (let k = 0; k < g.count; k++) {
        counter++;
        const ang = (counter * 2.39996) % (Math.PI * 2);
        const rad = isl.radius * (0.2 + ((counter * 0.19) % 0.6));
        const wx = isl.x + Math.cos(ang) * rad;
        const wz = isl.z + Math.sin(ang) * rad;
        if (Math.hypot(wx - isl.fuelPadX, wz - isl.fuelPadZ) < 28) continue;
        list.push({
          species: g.species,
          name: g.name,
          x: wx,
          z: wz,
          aggressive: g.aggressive,
          islandId: isl.id,
        });
      }
    }
  }

  // 5. Dictatorship Backland Forest Wildlife (around Great Lake, x = 4340..5260)
  const forestSpecs: { species: WildlifeSpecies; name: string; count: number; aggressive: boolean }[] = [
    { species: 'bear', name: '大森林のグリズリー', count: 6, aggressive: true },
    { species: 'boar', name: '大森林イノシシ', count: 8, aggressive: true },
    { species: 'deer', name: '大森林のアカシカ', count: 12, aggressive: false },
    { species: 'fox', name: '森のアカギツネ', count: 8, aggressive: false },
    { species: 'rabbit', name: '森のウサギ', count: 10, aggressive: false },
  ];
  let fc = 0;
  for (const fs of forestSpecs) {
    for (let k = 0; k < fs.count; k++) {
      fc++;
      const ang = (fc * 2.39996) % (Math.PI * 2);
      const rad = GREAT_LAKE.radius + 70 + (fc % 6) * 85;
      const fx = Math.max(4340, Math.min(5280, GREAT_LAKE.x + Math.cos(ang) * rad));
      const fz = Math.max(-1400, Math.min(1400, GREAT_LAKE.z + Math.sin(ang) * rad));
      if (isWaterAt(fx, fz)) continue;
      list.push({
        species: fs.species,
        name: fs.name,
        x: fx,
        z: fz,
        aggressive: fs.aggressive,
      });
    }
  }

  return list;
}

/**
 * Generates a randomized loot drop (cash, weapon, ammo, or medkit) when an NPC is defeated.
 */
export function rollNpcLootDrop(
  role: NpcSpawnBlueprint['role'],
  rng = Math.random,
): LootDropSpec {
  const r = rng();

  if (role === 'dictator' || role === 'jsdf_commander' || role === 'nation_commander') {
    return { kind: 'cash', value: 250000 + Math.floor(rng() * 150000), colorHex: 0xfbbf24 };
  }

  if (role === 'jsdf' || role === 'dictator_soldier' || role === 'regional_soldier') {
    if (r < 0.38) {
      return {
        kind: 'weapon',
        value: 1,
        weaponId: rng() < 0.55 ? 'rail_carbine' : 'rpg',
        colorHex: 0x06b6d4,
      };
    }
    if (r < 0.68) {
      return { kind: 'ammo', value: 60, colorHex: 0xfbbf24 };
    }
    if (r < 0.85) {
      return { kind: 'cash', value: 35000 + Math.floor(rng() * 25000), colorHex: 0x22c55e };
    }
    return { kind: 'medkit', value: 45, colorHex: 0xf43f5e };
  }

  if (role === 'police') {
    if (r < 0.30) {
      return {
        kind: 'weapon',
        value: 1,
        weaponId: rng() < 0.6 ? 'smg' : 'assault_rifle',
        colorHex: 0x3b82f6,
      };
    }
    if (r < 0.58) {
      return { kind: 'ammo', value: 45, colorHex: 0xfbbf24 };
    }
    if (r < 0.82) {
      return { kind: 'cash', value: 18000 + Math.floor(rng() * 14000), colorHex: 0x22c55e };
    }
    return { kind: 'medkit', value: 35, colorHex: 0xf43f5e };
  }

  // Civilian / dictator_citizen drops
  if (r < 0.72) {
    return { kind: 'cash', value: 6000 + Math.floor(rng() * 14000), colorHex: 0x22c55e };
  }
  if (r < 0.88) {
    return { kind: 'medkit', value: 25, colorHex: 0xf43f5e };
  }
  return { kind: 'ammo', value: 24, colorHex: 0xfbbf24 };
}

/**
 * Generates guaranteed 1-3 item drops whenever an NPC is defeated so players
 * always receive tangible loot (cash + weapon/ammo/medkit) on takedowns.
 */
export function rollNpcLootDrops(
  role: NpcSpawnBlueprint['role'],
  rng = Math.random,
): LootDropSpec[] {
  const drops: LootDropSpec[] = [];

  if (role === 'dictator' || role === 'jsdf_commander' || role === 'nation_commander') {
    drops.push({
      kind: 'cash',
      value: 300000 + Math.floor(rng() * 200000),
      colorHex: 0xfacc15,
    });
    drops.push({
      kind: 'weapon',
      value: 1,
      weaponId: rng() < 0.5 ? 'rpg' : 'rail_carbine',
      colorHex: 0xf97316,
    });
    drops.push({ kind: 'medkit', value: 100, colorHex: 0xf43f5e });
    return drops;
  }

  if (role === 'jsdf' || role === 'dictator_soldier' || role === 'regional_soldier') {
    drops.push({
      kind: 'cash',
      value: 35000 + Math.floor(rng() * 30000),
      colorHex: 0x22c55e,
    });
    const r = rng();
    if (r < 0.55) {
      drops.push({
        kind: 'weapon',
        value: 1,
        weaponId: rng() < 0.6 ? 'rail_carbine' : 'rpg',
        colorHex: 0x06b6d4,
      });
    } else if (r < 0.82) {
      drops.push({ kind: 'ammo', value: 65, colorHex: 0xfbbf24 });
    } else {
      drops.push({ kind: 'medkit', value: 50, colorHex: 0xf43f5e });
    }
    return drops;
  }

  if (role === 'police') {
    drops.push({
      kind: 'cash',
      value: 18000 + Math.floor(rng() * 16000),
      colorHex: 0x22c55e,
    });
    const r = rng();
    if (r < 0.48) {
      drops.push({
        kind: 'weapon',
        value: 1,
        weaponId: rng() < 0.55 ? 'smg' : 'assault_rifle',
        colorHex: 0x3b82f6,
      });
    } else if (r < 0.78) {
      drops.push({ kind: 'ammo', value: 45, colorHex: 0xfbbf24 });
    } else {
      drops.push({ kind: 'medkit', value: 40, colorHex: 0xf43f5e });
    }
    return drops;
  }

  // Civilian / dictator_citizen: always drops cash, plus chance of a second useful item
  drops.push({
    kind: 'cash',
    value: 6000 + Math.floor(rng() * 14000),
    colorHex: 0x22c55e,
  });
  const bonus = rng();
  if (bonus < 0.25) {
    drops.push({ kind: 'medkit', value: 30, colorHex: 0xf43f5e });
  } else if (bonus < 0.45) {
    drops.push({ kind: 'ammo', value: 24, colorHex: 0xfbbf24 });
  } else if (bonus < 0.58) {
    drops.push({ kind: 'weapon', value: 1, weaponId: 'smg', colorHex: 0x3b82f6 });
  }

  return drops;
}
