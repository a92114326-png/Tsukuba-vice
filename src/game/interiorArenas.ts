import {
  ArenaEnemyArchetype,
  ArenaEncounterType,
  ArenaHudState,
  BuildingCollider,
  DuelMoveKind,
} from './types';
import { hasLineOfSight3D, intersectRayAABBs3D, resolveCircleVsAABBs } from './rules';

export const ARENA_ORIGIN_X = -22000;
export const ARENA_ORIGIN_Z = -22000;

export type MazeVariant = 'pacific_bunker' | 'rome_catacomb';
export type CoverVariant = 'berlin_bunker' | 'liberty_vault' | 'shanghai_core';
export type DuelVariant = 'arcadia_throne' | 'hyakuri_core';

export interface MazeNodePos {
  id: string;
  label: string;
  kind: 'keycard' | 'breaker' | 'terminal' | 'exit';
  x: number;
  z: number;
  activated: boolean;
}

export interface MazeStalkerState {
  name: string;
  x: number;
  z: number;
  yaw: number;
  speed: number;
  state: 'patrol' | 'chase' | 'search' | 'stunned';
  stunTimer: number;
  patrolIdx: number;
  walkPhase: number;
  caughtCooldown: number;
  lastSeenX: number | null;
  lastSeenZ: number | null;
  lastSeenDirX: number;
  lastSeenDirZ: number;
  predictedX: number | null;
  predictedZ: number | null;
  searchTimer: number;
  searchPhase: 'to_last_seen' | 'to_predicted';
  prevPlayerX: number | null;
  prevPlayerZ: number | null;
}

export interface MazeChaseState {
  kind: 'maze_chase';
  variant: MazeVariant;
  title: string;
  cellSize: number;
  gridCols: number;
  gridRows: number;
  layout: string[];
  colliders: BuildingCollider[];
  spawnX: number;
  spawnZ: number;
  nodes: MazeNodePos[];
  patrolPoints: { x: number; z: number }[];
  stalker: MazeStalkerState;
  hasKeycard: boolean;
  keysCollected: number;
  totalKeys: number;
  breakersActivated: number;
  totalBreakers: number;
  terminalUnlocked: boolean;
  cleared: boolean;
  caughtCount: number;
}

export interface CoverBoxDef {
  id: string;
  x: number;
  z: number;
  w: number;
  d: number;
  h: number;
  kind: 'waist' | 'crate_stack' | 'pillar' | 'wall';
}

export interface CoverEnemyActor {
  id: string;
  name: string;
  archetype: ArenaEnemyArchetype;
  x: number;
  y: number;
  z: number;
  yaw: number;
  hp: number;
  maxHp: number;
  shootCooldown: number;
  windupTimer: number;
  flankDir: 1 | -1;
  walkPhase: number;
  hitFlash: number;
}

export interface CoverShootoutState {
  kind: 'cover_shootout';
  variant: CoverVariant;
  title: string;
  halfW: number;
  halfD: number;
  colliders: BuildingCollider[];
  boxes: CoverBoxDef[];
  spawnX: number;
  spawnZ: number;
  enemies: CoverEnemyActor[];
  totalEnemies: number;
  cleared: boolean;
}

export interface Duel1v1State {
  kind: 'duel_1v1';
  variant: DuelVariant;
  title: string;
  halfW: number;
  halfD: number;
  colliders: BuildingCollider[];
  player: {
    x: number;
    z: number;
    yaw: number;
    hp: number;
    maxHp: number;
    guard: number;
    stamina: number;
    action: 'idle' | 'light' | 'heavy' | 'guard' | 'dodge' | 'hitstun';
    actionTimer: number;
    parryWindow: number;
    comboStep: number;
    hitApplied: boolean;
    dodgeDirX: number;
    dodgeDirZ: number;
  };
  boss: {
    name: string;
    title: string;
    x: number;
    z: number;
    yaw: number;
    hp: number;
    maxHp: number;
    guard: number;
    aiState: 'idle' | 'approach' | 'windup' | 'active' | 'recovery' | 'staggered';
    stateTimer: number;
    attackKind: 'slash' | 'heavy_slam' | 'dash_strike';
    hitApplied: boolean;
    walkPhase: number;
  };
  hitstopTimer: number;
  bannerText: string | null;
  bannerTimer: number;
  outcome: 'ongoing' | 'victory' | 'defeat';
}

export type ActiveArenaSim = MazeChaseState | CoverShootoutState | Duel1v1State;

const PACIFIC_MAZE_LAYOUT: string[] = [
  '#############',
  '#S..#...#..B#',
  '#.#.#.#.#.#.#',
  '#.#...#...#.#',
  '#.###.###.#.#',
  '#...#..K#...#',
  '###.#.###.###',
  '#B..#...P...#',
  '#.#.###.#.#.#',
  '#.#...#.#.#T#',
  '#.###.#.#.###',
  '#.....#....E#',
  '#############',
];

const ROME_CATACOMB_LAYOUT: string[] = [
  '###############',
  '#S....#K..#..B#',
  '#.###.#.#.#.#.#',
  '#...#...#...#.#',
  '###.###.###.#.#',
  '#K..#.....#...#',
  '#.#.#.#.#.#.###',
  '#.#...#P..#..K#',
  '#.#.###.#.#.#.#',
  '#B..#...#...#.#',
  '###.#.#.#.###.#',
  '#...#.#...#..B#',
  '#.#.#.###.#.#.#',
  '#T..#.....#..E#',
  '###############',
];

function mazeCellCenter(col: number, row: number, cols: number, rows: number, cellSize: number): { x: number; z: number } {
  const halfW = (cols * cellSize) / 2;
  const halfH = (rows * cellSize) / 2;
  return {
    x: ARENA_ORIGIN_X - halfW + (col + 0.5) * cellSize,
    z: ARENA_ORIGIN_Z - halfH + (row + 0.5) * cellSize,
  };
}

function worldToMazeCell(
  x: number,
  z: number,
  cols: number,
  rows: number,
  cellSize: number,
): [number, number] {
  const halfW = (cols * cellSize) / 2;
  const halfH = (rows * cellSize) / 2;
  const col = Math.max(0, Math.min(cols - 1, Math.floor((x - (ARENA_ORIGIN_X - halfW)) / cellSize)));
  const row = Math.max(0, Math.min(rows - 1, Math.floor((z - (ARENA_ORIGIN_Z - halfH)) / cellSize)));
  return [row, col];
}

function nearestWalkableCell(layout: string[], row: number, col: number): [number, number] {
  const rows = layout.length;
  const cols = layout[0]?.length ?? 0;
  if (layout[row]?.[col] && layout[row][col] !== '#') return [row, col];
  for (let rad = 1; rad <= 3; rad++) {
    for (let dr = -rad; dr <= rad; dr++) {
      for (let dc = -rad; dc <= rad; dc++) {
        const nr = row + dr;
        const nc = col + dc;
        if (nr >= 0 && nr < rows && nc >= 0 && nc < cols && layout[nr][nc] !== '#') {
          return [nr, nc];
        }
      }
    }
  }
  return [row, col];
}

function findNextMazePathWaypoint(
  maze: MazeChaseState,
  fromX: number,
  fromZ: number,
  toX: number,
  toZ: number,
): { x: number; z: number } {
  const layout = maze.layout;
  const rows = maze.gridRows;
  const cols = maze.gridCols;
  const [sr0, sc0] = worldToMazeCell(fromX, fromZ, cols, rows, maze.cellSize);
  const [gr0, gc0] = worldToMazeCell(toX, toZ, cols, rows, maze.cellSize);
  const [sr, sc] = nearestWalkableCell(layout, sr0, sc0);
  const [gr, gc] = nearestWalkableCell(layout, gr0, gc0);

  if (sr === gr && sc === gc) {
    return { x: toX, z: toZ };
  }

  const total = rows * cols;
  const parent = new Int32Array(total).fill(-1);
  const startIdx = sr * cols + sc;
  const goalIdx = gr * cols + gc;
  parent[startIdx] = startIdx;

  const queue: number[] = [startIdx];
  let qHead = 0;
  const dirs = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];

  let found = false;
  while (qHead < queue.length) {
    const cur = queue[qHead++];
    if (cur === goalIdx) {
      found = true;
      break;
    }
    const r = Math.floor(cur / cols);
    const c = cur % cols;
    for (const [dr, dc] of dirs) {
      const nr = r + dr;
      const nc = c + dc;
      if (nr < 0 || nr >= rows || nc < 0 || nc >= cols) continue;
      if (layout[nr][nc] === '#') continue;
      const ni = nr * cols + nc;
      if (parent[ni] === -1) {
        parent[ni] = cur;
        queue.push(ni);
      }
    }
  }

  if (!found) return { x: toX, z: toZ };

  let step = goalIdx;
  while (parent[step] !== startIdx && parent[step] !== step) {
    step = parent[step];
  }
  const stepR = Math.floor(step / cols);
  const stepC = step % cols;
  return mazeCellCenter(stepC, stepR, cols, rows, maze.cellSize);
}

function projectPredictedEscapePoint(
  maze: MazeChaseState,
  lastSeenX: number,
  lastSeenZ: number,
  dirX: number,
  dirZ: number,
): { x: number; z: number } {
  const dl = Math.hypot(dirX, dirZ);
  if (dl < 0.05) return { x: lastSeenX, z: lastSeenZ };
  const nx = dirX / dl;
  const nz = dirZ / dl;
  const layout = maze.layout;
  let bestX = lastSeenX;
  let bestZ = lastSeenZ;
  for (let step = 1; step <= 4; step++) {
    const px = lastSeenX + nx * maze.cellSize * step;
    const pz = lastSeenZ + nz * maze.cellSize * step;
    const [r, c] = worldToMazeCell(px, pz, maze.gridCols, maze.gridRows, maze.cellSize);
    if (layout[r]?.[c] && layout[r][c] !== '#') {
      const center = mazeCellCenter(c, r, maze.gridCols, maze.gridRows, maze.cellSize);
      bestX = center.x;
      bestZ = center.z;
    } else {
      break;
    }
  }
  return { x: bestX, z: bestZ };
}

export function verifyMazeConnectivity(layout: string[]): {
  reachable: boolean;
  foundTargets: number;
  expectedTargets: number;
} {
  const rows = layout.length;
  const cols = layout[0]?.length ?? 0;
  let start: [number, number] | null = null;
  const targets: [number, number][] = [];

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const ch = layout[r][c];
      if (ch === 'S') start = [r, c];
      if (ch === 'K' || ch === 'B' || ch === 'T' || ch === 'E') {
        targets.push([r, c]);
      }
    }
  }
  if (!start) return { reachable: false, foundTargets: 0, expectedTargets: targets.length };

  const visited = new Set<string>();
  const queue: [number, number][] = [start];
  visited.add(`${start[0]},${start[1]}`);
  const dirs = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];

  while (queue.length > 0) {
    const [r, c] = queue.shift()!;
    for (const [dr, dc] of dirs) {
      const nr = r + dr;
      const nc = c + dc;
      if (nr < 0 || nr >= rows || nc < 0 || nc >= cols) continue;
      if (layout[nr][nc] === '#') continue;
      const key = `${nr},${nc}`;
      if (!visited.has(key)) {
        visited.add(key);
        queue.push([nr, nc]);
      }
    }
  }

  let foundTargets = 0;
  for (const [tr, tc] of targets) {
    if (visited.has(`${tr},${tc}`)) foundTargets++;
  }
  return {
    reachable: foundTargets === targets.length,
    foundTargets,
    expectedTargets: targets.length,
  };
}

export function createMazeChaseArena(variant: MazeVariant): MazeChaseState {
  const layout = variant === 'rome_catacomb' ? ROME_CATACOMB_LAYOUT : PACIFIC_MAZE_LAYOUT;
  const cellSize = variant === 'rome_catacomb' ? 4.4 : 4.2;
  const rows = layout.length;
  const cols = layout[0].length;
  const colliders: BuildingCollider[] = [];
  const nodes: MazeNodePos[] = [];
  const patrolPoints: { x: number; z: number }[] = [];

  let spawnX = ARENA_ORIGIN_X;
  let spawnZ = ARENA_ORIGIN_Z;
  let stalkerX = ARENA_ORIGIN_X;
  let stalkerZ = ARENA_ORIGIN_Z;
  let keyIdx = 0;
  let breakerIdx = 0;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const ch = layout[r][c];
      const pos = mazeCellCenter(c, r, cols, rows, cellSize);
      if (ch === '#') {
        colliders.push({
          id: `maze_wall_${r}_${c}`,
          minX: pos.x - cellSize / 2,
          maxX: pos.x + cellSize / 2,
          minZ: pos.z - cellSize / 2,
          maxZ: pos.z + cellSize / 2,
          height: 4.8,
          source: 'interior',
        });
      } else {
        if (ch === 'S') {
          spawnX = pos.x;
          spawnZ = pos.z;
        } else if (ch === 'K') {
          keyIdx++;
          nodes.push({
            id: `maze_keycard_${keyIdx}`,
            label:
              variant === 'rome_catacomb'
                ? `枢機卿の暗号鍵 #${keyIdx}`
                : 'レベル3 認証カードキー',
            kind: 'keycard',
            x: pos.x,
            z: pos.z,
            activated: false,
          });
          patrolPoints.push(pos);
        } else if (ch === 'B') {
          breakerIdx++;
          nodes.push({
            id: `maze_breaker_${breakerIdx}`,
            label: `電力遮断ブレーカー #${breakerIdx}`,
            kind: 'breaker',
            x: pos.x,
            z: pos.z,
            activated: false,
          });
          patrolPoints.push(pos);
        } else if (ch === 'T') {
          nodes.push({
            id: 'maze_terminal',
            label: variant === 'rome_catacomb' ? 'カタコンベ封印マスター端末' : '海底暗号解読端末',
            kind: 'terminal',
            x: pos.x,
            z: pos.z,
            activated: false,
          });
          patrolPoints.push(pos);
        } else if (ch === 'E') {
          nodes.push({
            id: 'maze_exit',
            label: '脱出昇降ハッチ',
            kind: 'exit',
            x: pos.x,
            z: pos.z,
            activated: false,
          });
        } else if (ch === 'P') {
          stalkerX = pos.x;
          stalkerZ = pos.z;
          patrolPoints.push(pos);
        }
      }
    }
  }

  return {
    kind: 'maze_chase',
    variant,
    title:
      variant === 'rome_catacomb'
        ? 'ローマ地下カタコンベ金庫区画 // PREDICTIVE LABYRINTH'
        : '蒼樹大島 海底ケーブル地下迷宮 // BIO-CHASE',
    cellSize,
    gridCols: cols,
    gridRows: rows,
    layout,
    colliders,
    spawnX,
    spawnZ,
    nodes,
    patrolPoints,
    stalker: {
      name: variant === 'rome_catacomb' ? '重装処刑人《イージス》' : '特務追跡者《プロトタイプX》',
      x: stalkerX,
      z: stalkerZ,
      yaw: 0,
      speed: 4.3,
      state: 'patrol',
      stunTimer: 0,
      patrolIdx: 0,
      walkPhase: 0,
      caughtCooldown: 0,
      lastSeenX: null,
      lastSeenZ: null,
      lastSeenDirX: 0,
      lastSeenDirZ: 0,
      predictedX: null,
      predictedZ: null,
      searchTimer: 0,
      searchPhase: 'to_last_seen',
      prevPlayerX: null,
      prevPlayerZ: null,
    },
    hasKeycard: false,
    keysCollected: 0,
    totalKeys: Math.max(1, keyIdx),
    breakersActivated: 0,
    totalBreakers: breakerIdx,
    terminalUnlocked: false,
    cleared: false,
    caughtCount: 0,
  };
}

export function stepMazeStalker(
  maze: MazeChaseState,
  playerX: number,
  playerZ: number,
  dt: number,
): { caught: boolean; stateChanged: boolean; distToPlayer: number } {
  const s = maze.stalker;
  const prevState = s.state;
  const distToPlayer = Math.hypot(playerX - s.x, playerZ - s.z);

  // Track recent player movement vector for escape-route prediction when sight breaks
  let moveDirX = s.lastSeenDirX;
  let moveDirZ = s.lastSeenDirZ;
  if (s.prevPlayerX !== null && s.prevPlayerZ !== null) {
    const pdx = playerX - s.prevPlayerX;
    const pdz = playerZ - s.prevPlayerZ;
    const pd = Math.hypot(pdx, pdz);
    if (pd > 0.02) {
      moveDirX = pdx / pd;
      moveDirZ = pdz / pd;
    }
  }
  s.prevPlayerX = playerX;
  s.prevPlayerZ = playerZ;

  if (s.caughtCooldown > 0) s.caughtCooldown = Math.max(0, s.caughtCooldown - dt);

  if (s.stunTimer > 0) {
    s.stunTimer = Math.max(0, s.stunTimer - dt);
    s.state = 'stunned';
    s.speed = 0;
    return {
      caught: false,
      stateChanged: s.state !== prevState,
      distToPlayer,
    };
  }

  const seesPlayer =
    distToPlayer < 26 &&
    hasLineOfSight3D(s.x, 1.45, s.z, playerX, 1.35, playerZ, maze.colliders);

  if (seesPlayer || distToPlayer < 6.4) {
    s.state = 'chase';
    s.speed = maze.variant === 'rome_catacomb' ? 7.6 : 7.3;
    s.lastSeenX = playerX;
    s.lastSeenZ = playerZ;
    s.lastSeenDirX = moveDirX;
    s.lastSeenDirZ = moveDirZ;
    const pred = projectPredictedEscapePoint(maze, playerX, playerZ, moveDirX, moveDirZ);
    s.predictedX = pred.x;
    s.predictedZ = pred.z;
    s.searchTimer = 11.5;
    s.searchPhase = 'to_last_seen';
  } else if (s.lastSeenX !== null && s.lastSeenZ !== null && s.searchTimer > 0) {
    // Lost direct sight: rush to last-seen spot first, then sweep predicted escape corridor!
    s.state = 'search';
    s.speed = maze.variant === 'rome_catacomb' ? 6.7 : 6.4;
    s.searchTimer = Math.max(0, s.searchTimer - dt);
    if (s.searchPhase === 'to_last_seen') {
      if (Math.hypot(s.lastSeenX - s.x, s.lastSeenZ - s.z) < 1.8) {
        if (
          s.predictedX !== null &&
          s.predictedZ !== null &&
          Math.hypot(s.predictedX - s.x, s.predictedZ - s.z) > 1.6
        ) {
          s.searchPhase = 'to_predicted';
        } else {
          s.searchTimer = 0;
        }
      }
    } else if (s.predictedX !== null && s.predictedZ !== null) {
      if (Math.hypot(s.predictedX - s.x, s.predictedZ - s.z) < 1.8) {
        s.searchTimer = 0;
      }
    }
    if (s.searchTimer <= 0) {
      s.lastSeenX = null;
      s.lastSeenZ = null;
      s.predictedX = null;
      s.predictedZ = null;
      s.state = 'patrol';
      s.speed = 4.3;
    }
  } else {
    s.state = 'patrol';
    s.speed = 4.3;
  }

  let goalX = playerX;
  let goalZ = playerZ;
  if (s.state === 'search' && s.lastSeenX !== null && s.lastSeenZ !== null) {
    if (s.searchPhase === 'to_predicted' && s.predictedX !== null && s.predictedZ !== null) {
      goalX = s.predictedX;
      goalZ = s.predictedZ;
    } else {
      goalX = s.lastSeenX;
      goalZ = s.lastSeenZ;
    }
  } else if (s.state === 'patrol' && maze.patrolPoints.length > 0) {
    const pt = maze.patrolPoints[s.patrolIdx % maze.patrolPoints.length];
    goalX = pt.x;
    goalZ = pt.z;
    if (Math.hypot(goalX - s.x, goalZ - s.z) < 1.6) {
      s.patrolIdx = (s.patrolIdx + 1) % maze.patrolPoints.length;
      const nextPt = maze.patrolPoints[s.patrolIdx % maze.patrolPoints.length];
      goalX = nextPt.x;
      goalZ = nextPt.z;
    }
  }

  // Navigate corridors via grid BFS whenever direct line of sight to goal is obstructed by walls
  const clearToGoal = hasLineOfSight3D(s.x, 1.35, s.z, goalX, 1.35, goalZ, maze.colliders);
  const waypoint = clearToGoal
    ? { x: goalX, z: goalZ }
    : findNextMazePathWaypoint(maze, s.x, s.z, goalX, goalZ);

  const dx = waypoint.x - s.x;
  const dz = waypoint.z - s.z;
  const dist = Math.hypot(dx, dz) || 1;
  s.yaw = Math.atan2(-dx, -dz);

  const stepX = (dx / dist) * s.speed * dt;
  const stepZ = (dz / dist) * s.speed * dt;
  const res = resolveCircleVsAABBs(s.x + stepX, s.z + stepZ, 0.54, maze.colliders, 30000);
  if (res.collided && Math.hypot(res.x - s.x, res.z - s.z) < 0.05 * s.speed * dt) {
    const altX = resolveCircleVsAABBs(
      s.x + Math.sign(dx || 1) * s.speed * dt,
      s.z,
      0.54,
      maze.colliders,
      30000,
    );
    const altZ = resolveCircleVsAABBs(
      s.x,
      s.z + Math.sign(dz || 1) * s.speed * dt,
      0.54,
      maze.colliders,
      30000,
    );
    const distAltX = Math.hypot(waypoint.x - altX.x, waypoint.z - altX.z);
    const distAltZ = Math.hypot(waypoint.x - altZ.x, waypoint.z - altZ.z);
    if (distAltX <= distAltZ) {
      s.x = altX.x;
      s.z = altX.z;
    } else {
      s.x = altZ.x;
      s.z = altZ.z;
    }
  } else {
    s.x = res.x;
    s.z = res.z;
  }
  s.walkPhase += dt * s.speed * 1.3;

  const newDist = Math.hypot(playerX - s.x, playerZ - s.z);
  const caught = newDist < 1.55 && s.caughtCooldown <= 0;
  if (caught) {
    s.caughtCooldown = 1.6;
    maze.caughtCount++;
  }

  return {
    caught,
    stateChanged: s.state !== prevState,
    distToPlayer: newDist,
  };
}

export function interactMazeNode(
  maze: MazeChaseState,
  playerX: number,
  playerZ: number,
): { acted: boolean; message: string; cleared: boolean } {
  let nearest: MazeNodePos | null = null;
  let bestD = 3.2;
  for (const n of maze.nodes) {
    const d = Math.hypot(n.x - playerX, n.z - playerZ);
    if (d < bestD) {
      bestD = d;
      nearest = n;
    }
  }
  if (!nearest) {
    return { acted: false, message: '', cleared: false };
  }

  if (nearest.kind === 'keycard' && !nearest.activated) {
    nearest.activated = true;
    maze.keysCollected++;
    maze.hasKeycard = maze.keysCollected >= maze.totalKeys;
    return {
      acted: true,
      message:
        maze.totalKeys > 1
          ? `${nearest.label} を取得！（${maze.keysCollected}/${maze.totalKeys}） ${
              maze.hasKeycard ? '全ての鍵が揃った！' : '残りの暗号鍵も探せ！'
            }`
          : `${nearest.label} を取得！ ブレーカーを落として端末へ向かえ！`,
      cleared: false,
    };
  }
  if (nearest.kind === 'breaker' && !nearest.activated) {
    nearest.activated = true;
    maze.breakersActivated++;
    // Tripping breaker discharges EMP stun into the Stalker
    maze.stalker.stunTimer = 6.5;
    maze.stalker.state = 'stunned';
    return {
      acted: true,
      message: `${nearest.label} 作動（${maze.breakersActivated}/${maze.totalBreakers}）！ 電磁放電で追跡者を6.5秒間スタン！`,
      cleared: false,
    };
  }
  if (nearest.kind === 'terminal') {
    if (!maze.hasKeycard || maze.breakersActivated < maze.totalBreakers) {
      return {
        acted: true,
        message: `端末ロック中！ 必要条件: 認証鍵(${maze.keysCollected}/${maze.totalKeys}) / ブレーカー(${maze.breakersActivated}/${maze.totalBreakers})`,
        cleared: false,
      };
    }
    if (!nearest.activated) {
      nearest.activated = true;
      maze.terminalUnlocked = true;
      maze.stalker.stunTimer = Math.max(maze.stalker.stunTimer, 4.5);
      return {
        acted: true,
        message: '暗号端末を復号完了！ 脱出ハッチ（E）が開いた――今すぐ抜け出せ！',
        cleared: false,
      };
    }
  }
  if (nearest.kind === 'exit') {
    if (!maze.terminalUnlocked) {
      return {
        acted: true,
        message: '脱出ハッチ封鎖中！ 先に暗号端末を解除しろ！',
        cleared: false,
      };
    }
    nearest.activated = true;
    maze.cleared = true;
    return {
      acted: true,
      message: '迷宮区画を突破・脱出成功！',
      cleared: true,
    };
  }
  return { acted: false, message: '', cleared: false };
}

export function createCoverShootoutArena(variant: CoverVariant): CoverShootoutState {
  const halfW = 44;
  const halfD = 38;
  const boxes: CoverBoxDef[] = [
    // Perimeter walls (10m ceiling hall)
    { id: 'wall_n', x: ARENA_ORIGIN_X, z: ARENA_ORIGIN_Z - halfD - 1.5, w: halfW * 2 + 6, d: 3, h: 10.2, kind: 'wall' },
    { id: 'wall_s', x: ARENA_ORIGIN_X, z: ARENA_ORIGIN_Z + halfD + 1.5, w: halfW * 2 + 6, d: 3, h: 10.2, kind: 'wall' },
    { id: 'wall_w', x: ARENA_ORIGIN_X - halfW - 1.5, z: ARENA_ORIGIN_Z, w: 3, d: halfD * 2 + 6, h: 10.2, kind: 'wall' },
    { id: 'wall_e', x: ARENA_ORIGIN_X + halfW + 1.5, z: ARENA_ORIGIN_Z, w: 3, d: halfD * 2 + 6, h: 10.2, kind: 'wall' },

    // Entry tactical cover line (clear open center sightline & wide stepping lanes)
    { id: 'cov_entry_w', x: ARENA_ORIGIN_X - 7.5, z: ARENA_ORIGIN_Z + 26, w: 5.4, d: 1.5, h: 1.18, kind: 'waist' },
    { id: 'cov_entry_c', x: ARENA_ORIGIN_X, z: ARENA_ORIGIN_Z + 22, w: 4.8, d: 1.5, h: 1.18, kind: 'waist' },
    { id: 'cov_entry_e', x: ARENA_ORIGIN_X + 7.5, z: ARENA_ORIGIN_Z + 26, w: 5.4, d: 1.5, h: 1.18, kind: 'waist' },
    { id: 'cov_crate_sw', x: ARENA_ORIGIN_X - 18, z: ARENA_ORIGIN_Z + 23, w: 4.2, d: 3.2, h: 2.05, kind: 'crate_stack' },
    { id: 'cov_crate_se', x: ARENA_ORIGIN_X + 18, z: ARENA_ORIGIN_Z + 23, w: 4.2, d: 3.2, h: 2.05, kind: 'crate_stack' },

    // Mid-South structural pillars & low flanking barricades
    { id: 'cov_pil_sw', x: ARENA_ORIGIN_X - 15, z: ARENA_ORIGIN_Z + 12, w: 3.2, d: 3.2, h: 9.6, kind: 'pillar' },
    { id: 'cov_pil_se', x: ARENA_ORIGIN_X + 15, z: ARENA_ORIGIN_Z + 12, w: 3.2, d: 3.2, h: 9.6, kind: 'pillar' },
    { id: 'cov_mid_sw', x: ARENA_ORIGIN_X - 7, z: ARENA_ORIGIN_Z + 10, w: 5.8, d: 1.5, h: 1.18, kind: 'waist' },
    { id: 'cov_mid_se', x: ARENA_ORIGIN_X + 7, z: ARENA_ORIGIN_Z + 10, w: 5.8, d: 1.5, h: 1.18, kind: 'waist' },
    { id: 'cov_flank_sw', x: ARENA_ORIGIN_X - 30, z: ARENA_ORIGIN_Z + 12, w: 5.6, d: 1.5, h: 1.18, kind: 'waist' },
    { id: 'cov_flank_se', x: ARENA_ORIGIN_X + 30, z: ARENA_ORIGIN_Z + 12, w: 5.6, d: 1.5, h: 1.18, kind: 'waist' },

    // Central atrium crates & sandbagged bunkers
    { id: 'cov_ctr_crate_w', x: ARENA_ORIGIN_X - 9, z: ARENA_ORIGIN_Z + 1, w: 3.8, d: 2.8, h: 2.05, kind: 'crate_stack' },
    { id: 'cov_ctr_crate_e', x: ARENA_ORIGIN_X + 9, z: ARENA_ORIGIN_Z + 1, w: 3.8, d: 2.8, h: 2.05, kind: 'crate_stack' },
    { id: 'cov_ctr_waist', x: ARENA_ORIGIN_X, z: ARENA_ORIGIN_Z - 3, w: 6.4, d: 1.6, h: 1.18, kind: 'waist' },
    { id: 'cov_wing_w', x: ARENA_ORIGIN_X - 24, z: ARENA_ORIGIN_Z - 2, w: 5.4, d: 3.0, h: 2.05, kind: 'crate_stack' },
    { id: 'cov_wing_e', x: ARENA_ORIGIN_X + 24, z: ARENA_ORIGIN_Z - 2, w: 5.4, d: 3.0, h: 2.05, kind: 'crate_stack' },
    { id: 'cov_outer_w', x: ARENA_ORIGIN_X - 35, z: ARENA_ORIGIN_Z - 6, w: 4.8, d: 1.5, h: 1.18, kind: 'waist' },
    { id: 'cov_outer_e', x: ARENA_ORIGIN_X + 35, z: ARENA_ORIGIN_Z - 6, w: 4.8, d: 1.5, h: 1.18, kind: 'waist' },

    // North-Mid columns & heavy cover blocks
    { id: 'cov_pil_nw', x: ARENA_ORIGIN_X - 15, z: ARENA_ORIGIN_Z - 14, w: 3.2, d: 3.2, h: 9.6, kind: 'pillar' },
    { id: 'cov_pil_ne', x: ARENA_ORIGIN_X + 15, z: ARENA_ORIGIN_Z - 14, w: 3.2, d: 3.2, h: 9.6, kind: 'pillar' },
    { id: 'cov_nmid_w', x: ARENA_ORIGIN_X - 8, z: ARENA_ORIGIN_Z - 15, w: 5.6, d: 1.5, h: 1.2, kind: 'waist' },
    { id: 'cov_nmid_e', x: ARENA_ORIGIN_X + 8, z: ARENA_ORIGIN_Z - 15, w: 5.6, d: 1.5, h: 1.2, kind: 'waist' },

    // Deep enemy defensive citadel line
    { id: 'cov_rear_crate_w', x: ARENA_ORIGIN_X - 22, z: ARENA_ORIGIN_Z - 22, w: 4.6, d: 3.0, h: 2.05, kind: 'crate_stack' },
    { id: 'cov_rear_crate_e', x: ARENA_ORIGIN_X + 22, z: ARENA_ORIGIN_Z - 22, w: 4.6, d: 3.0, h: 2.05, kind: 'crate_stack' },
    { id: 'cov_rear_c', x: ARENA_ORIGIN_X, z: ARENA_ORIGIN_Z - 23, w: 7.4, d: 1.6, h: 1.2, kind: 'waist' },
    { id: 'cov_rear_w', x: ARENA_ORIGIN_X - 12, z: ARENA_ORIGIN_Z - 27, w: 5.8, d: 1.5, h: 1.2, kind: 'waist' },
    { id: 'cov_rear_e', x: ARENA_ORIGIN_X + 12, z: ARENA_ORIGIN_Z - 27, w: 5.8, d: 1.5, h: 1.2, kind: 'waist' },
  ];

  const colliders: BuildingCollider[] = boxes.map((b) => ({
    id: b.id,
    minX: b.x - b.w / 2,
    maxX: b.x + b.w / 2,
    minZ: b.z - b.d / 2,
    maxZ: b.z + b.d / 2,
    height: b.h,
    source: 'interior',
  }));

  const prefix = variant === 'berlin_bunker' ? 'KSC武器輸送護衛' : variant === 'liberty_vault' ? '清算銀行 武装班' : '黒室サイバー実働班';
  const enemies: CoverEnemyActor[] = [
    {
      id: 'cov_e1',
      name: `${prefix} 前衛突撃兵`,
      archetype: 'rifleman',
      x: ARENA_ORIGIN_X - 2.5,
      y: 0,
      z: ARENA_ORIGIN_Z + 6,
      yaw: 0,
      hp: 120,
      maxHp: 120,
      shootCooldown: 0.9,
      windupTimer: 0,
      flankDir: 1,
      walkPhase: 0,
      hitFlash: 0,
    },
    {
      id: 'cov_e2',
      name: `${prefix} ライフル兵`,
      archetype: 'rifleman',
      x: ARENA_ORIGIN_X + 6.5,
      y: 0,
      z: ARENA_ORIGIN_Z - 6,
      yaw: 0,
      hp: 130,
      maxHp: 130,
      shootCooldown: 1.1,
      windupTimer: 0,
      flankDir: -1,
      walkPhase: 1,
      hitFlash: 0,
    },
    {
      id: 'cov_e3',
      name: `${prefix} 西翼フランカー`,
      archetype: 'flanker',
      x: ARENA_ORIGIN_X - 28,
      y: 0,
      z: ARENA_ORIGIN_Z - 8,
      yaw: 0,
      hp: 115,
      maxHp: 115,
      shootCooldown: 0.85,
      windupTimer: 0,
      flankDir: 1,
      walkPhase: 2,
      hitFlash: 0,
    },
    {
      id: 'cov_e4',
      name: `${prefix} 東翼フランカー`,
      archetype: 'flanker',
      x: ARENA_ORIGIN_X + 28,
      y: 0,
      z: ARENA_ORIGIN_Z - 8,
      yaw: 0,
      hp: 115,
      maxHp: 115,
      shootCooldown: 1.0,
      windupTimer: 0,
      flankDir: -1,
      walkPhase: 3,
      hitFlash: 0,
    },
    {
      id: 'cov_e5',
      name: `${prefix} 重装制圧兵`,
      archetype: 'heavy_suppressor',
      x: ARENA_ORIGIN_X,
      y: 0,
      z: ARENA_ORIGIN_Z - 26,
      yaw: 0,
      hp: 250,
      maxHp: 250,
      shootCooldown: 1.7,
      windupTimer: 0,
      flankDir: 1,
      walkPhase: 0,
      hitFlash: 0,
    },
    {
      id: 'cov_e6',
      name: `${prefix} 指揮分隊長`,
      archetype: 'heavy_suppressor',
      x: ARENA_ORIGIN_X - 8.5,
      y: 0,
      z: ARENA_ORIGIN_Z - 17,
      yaw: 0,
      hp: 210,
      maxHp: 210,
      shootCooldown: 1.35,
      windupTimer: 0,
      flankDir: -1,
      walkPhase: 1.5,
      hitFlash: 0,
    },
    {
      id: 'cov_e7',
      name: `${prefix} 援護狙撃兵`,
      archetype: 'rifleman',
      x: ARENA_ORIGIN_X + 12,
      y: 0,
      z: ARENA_ORIGIN_Z - 29,
      yaw: 0,
      hp: 135,
      maxHp: 135,
      shootCooldown: 1.25,
      windupTimer: 0,
      flankDir: 1,
      walkPhase: 0.7,
      hitFlash: 0,
    },
    {
      id: 'cov_e8',
      name: `${prefix} 遊撃工作兵`,
      archetype: 'flanker',
      x: ARENA_ORIGIN_X - 16,
      y: 0,
      z: ARENA_ORIGIN_Z + 1.5,
      yaw: 0,
      hp: 120,
      maxHp: 120,
      shootCooldown: 0.95,
      windupTimer: 0,
      flankDir: 1,
      walkPhase: 2.2,
      hitFlash: 0,
    },
  ];

  return {
    kind: 'cover_shootout',
    variant,
    title:
      variant === 'berlin_bunker'
        ? 'ベルリン地下武器庫 // MANUAL AIM SHOOTOUT'
        : variant === 'liberty_vault'
          ? 'リバティ地下決済金庫 // MANUAL AIM SHOOTOUT'
          : '上海黒室データホール // MANUAL AIM SHOOTOUT',
    halfW,
    halfD,
    colliders,
    boxes,
    spawnX: ARENA_ORIGIN_X,
    spawnZ: ARENA_ORIGIN_Z + 32,
    enemies,
    totalEnemies: enemies.length,
    cleared: false,
  };
}

function intersectRayBox3D(
  ox: number,
  oy: number,
  oz: number,
  dx: number,
  dy: number,
  dz: number,
  minX: number,
  maxX: number,
  minY: number,
  maxY: number,
  minZ: number,
  maxZ: number,
  minDist: number,
  maxDist: number,
): number | null {
  let tmin = minDist;
  let tmax = maxDist;

  if (Math.abs(dx) < 1e-8) {
    if (ox < minX || ox > maxX) return null;
  } else {
    const inv = 1 / dx;
    let t1 = (minX - ox) * inv;
    let t2 = (maxX - ox) * inv;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
    }
    tmin = Math.max(tmin, t1);
    tmax = Math.min(tmax, t2);
    if (tmin > tmax) return null;
  }

  if (Math.abs(dy) < 1e-8) {
    if (oy < minY || oy > maxY) return null;
  } else {
    const inv = 1 / dy;
    let t1 = (minY - oy) * inv;
    let t2 = (maxY - oy) * inv;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
    }
    tmin = Math.max(tmin, t1);
    tmax = Math.min(tmax, t2);
    if (tmin > tmax) return null;
  }

  if (Math.abs(dz) < 1e-8) {
    if (oz < minZ || oz > maxZ) return null;
  } else {
    const inv = 1 / dz;
    let t1 = (minZ - oz) * inv;
    let t2 = (maxZ - oz) * inv;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
    }
    tmin = Math.max(tmin, t1);
    tmax = Math.min(tmax, t2);
    if (tmin > tmax) return null;
  }

  return tmin <= tmax && tmin <= maxDist ? tmin : null;
}

export function resolveCoverShotRay(
  ox: number,
  oy: number,
  oz: number,
  dx: number,
  dy: number,
  dz: number,
  maxRange: number,
  colliders: BuildingCollider[],
  enemies: { id: string; x: number; y: number; z: number; hp: number; archetype?: ArenaEnemyArchetype }[],
  minDist = 0.05,
): {
  hitEnemyId: string | null;
  hitDist: number;
  hitX: number;
  hitY: number;
  hitZ: number;
  blockedByCover: boolean;
} {
  // Check solid cover/walls strictly along [minDist, maxRange]
  let limitDist = maxRange;
  let hitWall = false;
  for (let i = 0; i < colliders.length; i++) {
    const c = colliders[i];
    const t = intersectRayBox3D(
      ox,
      oy,
      oz,
      dx,
      dy,
      dz,
      c.minX,
      c.maxX,
      0,
      c.height,
      c.minZ,
      c.maxZ,
      minDist,
      limitDist,
    );
    if (t !== null && t < limitDist) {
      limitDist = t;
      hitWall = true;
    }
  }

  let bestEnemyId: string | null = null;
  let bestEnemyDist = limitDist;

  for (const e of enemies) {
    if (e.hp <= 0) continue;
    const isHeavy = e.archetype === 'heavy_suppressor';
    const hitR = isHeavy ? 0.8 : 0.68;
    const hitH = isHeavy ? 2.28 : 1.98;
    const t = intersectRayBox3D(
      ox,
      oy,
      oz,
      dx,
      dy,
      dz,
      e.x - hitR,
      e.x + hitR,
      e.y,
      e.y + hitH,
      e.z - hitR,
      e.z + hitR,
      minDist,
      bestEnemyDist,
    );
    if (t !== null && t < bestEnemyDist) {
      bestEnemyDist = t;
      bestEnemyId = e.id;
    }
  }

  return {
    hitEnemyId: bestEnemyId,
    hitDist: bestEnemyDist,
    hitX: ox + dx * bestEnemyDist,
    hitY: oy + dy * bestEnemyDist,
    hitZ: oz + dz * bestEnemyDist,
    blockedByCover: !bestEnemyId && hitWall,
  };
}

export function stepCoverEnemies(
  arena: CoverShootoutState,
  playerX: number,
  playerZ: number,
  dt: number,
  playerCrouching = false,
): {
  shotsFired: { fromX: number; fromY: number; fromZ: number; toX: number; toY: number; toZ: number; hitPlayer: boolean; damage: number }[];
  remaining: number;
} {
  const shotsFired: {
    fromX: number;
    fromY: number;
    fromZ: number;
    toX: number;
    toY: number;
    toZ: number;
    hitPlayer: boolean;
    damage: number;
  }[] = [];

  // Standing chest/head target height is above 1.18m waist barriers; crouching drops well below 1.18m barriers!
  const playerTargetY = playerCrouching ? 0.56 : 1.26;

  let remaining = 0;
  for (const e of arena.enemies) {
    if (e.hp <= 0) continue;
    remaining++;
    if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);

    const dx = playerX - e.x;
    const dz = playerZ - e.z;
    const dist = Math.hypot(dx, dz) || 1;
    e.yaw = Math.atan2(-dx, -dz);

    // Flankers weave around cover toward player; Riflemen strafe behind barriers; Heavy advances slowly
    let moveX = 0;
    let moveZ = 0;
    if (e.archetype === 'flanker') {
      const spd = 6.2;
      const perpX = -dz / dist;
      const perpZ = dx / dist;
      const fwd = dist > 9.5 ? 0.75 : -0.15;
      moveX = ((dx / dist) * fwd + perpX * 0.65 * e.flankDir) * spd * dt;
      moveZ = ((dz / dist) * fwd + perpZ * 0.65 * e.flankDir) * spd * dt;
      if (Math.sin(e.walkPhase * 0.3) > 0.96) e.flankDir = e.flankDir === 1 ? -1 : 1;
      e.walkPhase += dt * spd * 1.4;
    } else if (e.archetype === 'rifleman') {
      const spd = 3.2;
      const perpX = -dz / dist;
      const perpZ = dx / dist;
      moveX = perpX * Math.sin(e.walkPhase * 0.45) * spd * dt;
      moveZ = perpZ * Math.sin(e.walkPhase * 0.45) * spd * dt;
      e.walkPhase += dt * 3.5;
    } else {
      const spd = dist > 13 ? 2.6 : 0;
      moveX = (dx / dist) * spd * dt;
      moveZ = (dz / dist) * spd * dt;
      if (spd > 0) e.walkPhase += dt * 3.5;
    }

    if (moveX !== 0 || moveZ !== 0) {
      const res = resolveCircleVsAABBs(e.x + moveX, e.z + moveZ, 0.52, arena.colliders, 30000);
      if (res.collided && e.archetype === 'flanker') e.flankDir = e.flankDir === 1 ? -1 : 1;
      e.x = res.x;
      e.z = res.z;
    }

    const muzzleY = 1.38;
    const canSeePlayer = hasLineOfSight3D(e.x, muzzleY, e.z, playerX, playerTargetY, playerZ, arena.colliders);
    const dirLen3 = Math.hypot(dx, playerTargetY - muzzleY, dz) || 1;
    const rdx = dx / dirLen3;
    const rdy = (playerTargetY - muzzleY) / dirLen3;
    const rdz = dz / dirLen3;

    if (e.archetype === 'heavy_suppressor') {
      if (e.windupTimer > 0) {
        e.windupTimer -= dt;
        if (e.windupTimer <= 0) {
          e.shootCooldown = 1.75;
          const hit = canSeePlayer;
          const blocked = !hit
            ? intersectRayAABBs3D(e.x, muzzleY, e.z, rdx, rdy, rdz, dirLen3, arena.colliders)
            : null;
          const rayEnd = hit
            ? { x: playerX, y: playerTargetY, z: playerZ }
            : blocked
              ? {
                  x: e.x + rdx * blocked.dist,
                  y: muzzleY + rdy * blocked.dist,
                  z: e.z + rdz * blocked.dist,
                }
              : { x: playerX, y: playerTargetY, z: playerZ };
          shotsFired.push({
            fromX: e.x,
            fromY: muzzleY,
            fromZ: e.z,
            toX: rayEnd.x,
            toY: rayEnd.y,
            toZ: rayEnd.z,
            hitPlayer: hit,
            damage: hit ? 16 : 0,
          });
        }
      } else {
        e.shootCooldown -= dt;
        if (e.shootCooldown <= 0 && canSeePlayer) {
          e.windupTimer = 0.6;
        }
      }
    } else {
      e.shootCooldown -= dt;
      if (e.shootCooldown <= 0) {
        e.shootCooldown = e.archetype === 'flanker' ? 0.85 : 1.08;
        if (canSeePlayer) {
          shotsFired.push({
            fromX: e.x,
            fromY: muzzleY,
            fromZ: e.z,
            toX: playerX,
            toY: playerTargetY,
            toZ: playerZ,
            hitPlayer: true,
            damage: e.archetype === 'flanker' ? 8 : 7,
          });
        } else {
          const wallHit = intersectRayAABBs3D(
            e.x,
            muzzleY,
            e.z,
            rdx,
            rdy,
            rdz,
            dirLen3,
            arena.colliders,
          );
          if (wallHit) {
            shotsFired.push({
              fromX: e.x,
              fromY: muzzleY,
              fromZ: e.z,
              toX: e.x + rdx * wallHit.dist,
              toY: muzzleY + rdy * wallHit.dist,
              toZ: e.z + rdz * wallHit.dist,
              hitPlayer: false,
              damage: 0,
            });
          }
        }
      }
    }
  }

  arena.cleared = remaining === 0;
  return { shotsFired, remaining };
}

export function isPlayerProtectedByCover(
  arena: CoverShootoutState,
  playerX: number,
  playerZ: number,
  playerCrouching: boolean,
): boolean {
  const playerTargetY = playerCrouching ? 0.56 : 1.26;
  let hasAlive = false;
  for (const e of arena.enemies) {
    if (e.hp <= 0) continue;
    hasAlive = true;
    if (hasLineOfSight3D(e.x, 1.38, e.z, playerX, playerTargetY, playerZ, arena.colliders)) {
      return false;
    }
  }
  return hasAlive;
}

export function respawnPlayerInCoverShootout(arena: CoverShootoutState): {
  spawnX: number;
  spawnZ: number;
  remaining: number;
} {
  let remaining = 0;
  for (const e of arena.enemies) {
    if (e.hp <= 0) continue;
    remaining++;
    e.windupTimer = 0;
    e.shootCooldown = Math.max(e.shootCooldown, 1.4);
  }
  arena.cleared = remaining === 0;
  return {
    spawnX: arena.spawnX,
    spawnZ: arena.spawnZ,
    remaining,
  };
}

export function resolveCoverKnifeSlash(
  arena: CoverShootoutState,
  playerX: number,
  playerZ: number,
  fwdX: number,
  fwdZ: number,
  maxRange = 3.25,
): CoverEnemyActor | null {
  const fl = Math.hypot(fwdX, fwdZ) || 1;
  const nx = fwdX / fl;
  const nz = fwdZ / fl;
  let best: CoverEnemyActor | null = null;
  let bestScore = Infinity;

  for (const e of arena.enemies) {
    if (e.hp <= 0) continue;
    const dx = e.x - playerX;
    const dz = e.z - playerZ;
    const dist = Math.hypot(dx, dz);
    if (dist > maxRange) continue;
    const dot = dist > 0.05 ? (dx / dist) * nx + (dz / dist) * nz : 1;
    // Wide tactical knife arc in front of player, or point-blank 360 within 1.45m
    if (dist > 1.45 && dot < 0.15) continue;
    if (!hasLineOfSight3D(playerX, 1.0, playerZ, e.x, 1.0, e.z, arena.colliders)) continue;
    const score = dist - dot * 0.6;
    if (score < bestScore) {
      bestScore = score;
      best = e;
    }
  }
  return best;
}

export function createDuel1v1Arena(variant: DuelVariant): Duel1v1State {
  const halfW = 13.5;
  const halfD = 9.0;
  const colliders: BuildingCollider[] = [
    { id: 'duel_wall_n', minX: ARENA_ORIGIN_X - halfW - 2, maxX: ARENA_ORIGIN_X + halfW + 2, minZ: ARENA_ORIGIN_Z - halfD - 2, maxZ: ARENA_ORIGIN_Z - halfD, height: 6.5, source: 'interior' },
    { id: 'duel_wall_s', minX: ARENA_ORIGIN_X - halfW - 2, maxX: ARENA_ORIGIN_X + halfW + 2, minZ: ARENA_ORIGIN_Z + halfD, maxZ: ARENA_ORIGIN_Z + halfD + 2, height: 6.5, source: 'interior' },
    { id: 'duel_wall_w', minX: ARENA_ORIGIN_X - halfW - 2, maxX: ARENA_ORIGIN_X - halfW, minZ: ARENA_ORIGIN_Z - halfD - 2, maxZ: ARENA_ORIGIN_Z + halfD + 2, height: 6.5, source: 'interior' },
    { id: 'duel_wall_e', minX: ARENA_ORIGIN_X + halfW, maxX: ARENA_ORIGIN_X + halfW + 2, minZ: ARENA_ORIGIN_Z - halfD - 2, maxZ: ARENA_ORIGIN_Z + halfD + 2, height: 6.5, source: 'interior' },
  ];

  const isKujo = variant === 'hyakuri_core';
  return {
    kind: 'duel_1v1',
    variant,
    title: isKujo ? 'FINAL DUEL // 九条 誠二 (百里地下リアクター)' : 'IMPERIAL DUEL // 総統ブラッド (黄金宮殿・玉座)',
    halfW,
    halfD,
    colliders,
    player: {
      x: ARENA_ORIGIN_X - 5.5,
      z: ARENA_ORIGIN_Z,
      yaw: -Math.PI / 2,
      hp: 160,
      maxHp: 160,
      guard: 100,
      stamina: 100,
      action: 'idle',
      actionTimer: 0,
      parryWindow: 0,
      comboStep: 0,
      hitApplied: false,
      dodgeDirX: -1,
      dodgeDirZ: 0,
    },
    boss: {
      name: isKujo ? '九条 誠二 (OVERLORD)' : '総統ブラッド (EMPEROR BLOOD)',
      title: isKujo ? '第0特務司令官' : 'アルカディア帝国 総統',
      x: ARENA_ORIGIN_X + 5.5,
      z: ARENA_ORIGIN_Z,
      yaw: Math.PI / 2,
      hp: isKujo ? 520 : 440,
      maxHp: isKujo ? 520 : 440,
      guard: 100,
      aiState: 'approach',
      stateTimer: 0.7,
      attackKind: 'slash',
      hitApplied: false,
      walkPhase: 0,
    },
    hitstopTimer: 0,
    bannerText: 'ROUND 1 // FIGHT!',
    bannerTimer: 1.5,
    outcome: 'ongoing',
  };
}

export function triggerPlayerDuelMove(duel: Duel1v1State, move: DuelMoveKind): boolean {
  if (duel.outcome !== 'ongoing') return false;
  const p = duel.player;
  if (p.action === 'hitstun' || p.action === 'dodge') return false;
  if ((p.action === 'light' || p.action === 'heavy') && p.actionTimer > 0.12) return false;

  if (move === 'light') {
    if (p.stamina < 10) return false;
    p.stamina = Math.max(0, p.stamina - 10);
    p.action = 'light';
    p.actionTimer = 0.28;
    p.hitApplied = false;
    p.comboStep = (p.comboStep + 1) % 3;
    return true;
  }
  if (move === 'heavy') {
    if (p.stamina < 24) return false;
    p.stamina = Math.max(0, p.stamina - 24);
    p.action = 'heavy';
    p.actionTimer = 0.46;
    p.hitApplied = false;
    return true;
  }
  if (move === 'guard') {
    if (p.guard < 12) return false;
    p.action = 'guard';
    p.actionTimer = 0.48;
    p.parryWindow = 0.28;
    return true;
  }
  if (move === 'dodge') {
    if (p.stamina < 18) return false;
    p.stamina = Math.max(0, p.stamina - 18);
    p.action = 'dodge';
    p.actionTimer = 0.34;
    const dx = duel.boss.x - p.x;
    const dz = duel.boss.z - p.z;
    const d = Math.hypot(dx, dz) || 1;
    // Step back / laterally away from boss lunge
    p.dodgeDirX = -(dx / d);
    p.dodgeDirZ = -(dz / d);
    return true;
  }
  return false;
}

export function stepDuel1v1(
  duel: Duel1v1State,
  dt: number,
  inputMoveX: number,
  inputMoveZ: number,
): {
  hitstop: boolean;
  playerLandedHit: boolean;
  bossLandedHit: boolean;
  parried: boolean;
  guardBroken: boolean;
  outcome: 'ongoing' | 'victory' | 'defeat';
} {
  let hitstop = false;
  let playerLandedHit = false;
  let bossLandedHit = false;
  let parried = false;
  let guardBroken = false;

  if (duel.bannerTimer > 0) {
    duel.bannerTimer = Math.max(0, duel.bannerTimer - dt);
    if (duel.bannerTimer <= 0) duel.bannerText = null;
  }
  if (duel.hitstopTimer > 0) {
    duel.hitstopTimer = Math.max(0, duel.hitstopTimer - dt);
    return { hitstop: true, playerLandedHit, bossLandedHit, parried, guardBroken, outcome: duel.outcome };
  }
  if (duel.outcome !== 'ongoing') {
    return { hitstop: false, playerLandedHit, bossLandedHit, parried, guardBroken, outcome: duel.outcome };
  }

  const p = duel.player;
  const b = duel.boss;

  // Recover stamina & guard when idle
  if (p.action === 'idle') {
    p.stamina = Math.min(100, p.stamina + dt * 26);
    p.guard = Math.min(100, p.guard + dt * 16);
  }
  if (b.aiState === 'approach' || b.aiState === 'idle') {
    b.guard = Math.min(100, b.guard + dt * 7);
  }

  // Face each other smoothly
  const dxPB = b.x - p.x;
  const dzPB = b.z - p.z;
  const distPB = Math.hypot(dxPB, dzPB) || 1;
  p.yaw = Math.atan2(-dxPB, -dzPB);
  b.yaw = Math.atan2(dxPB, dzPB);

  // Player state & movement
  if (p.parryWindow > 0) p.parryWindow = Math.max(0, p.parryWindow - dt);
  if (p.actionTimer > 0) {
    p.actionTimer = Math.max(0, p.actionTimer - dt);
    if (p.action === 'dodge') {
      const res = resolveCircleVsAABBs(
        p.x + p.dodgeDirX * 15.5 * dt,
        p.z + p.dodgeDirZ * 15.5 * dt,
        0.55,
        duel.colliders,
        30000,
      );
      p.x = res.x;
      p.z = res.z;
    } else if ((p.action === 'light' || p.action === 'heavy') && !p.hitApplied) {
      const triggerAt = p.action === 'light' ? 0.16 : 0.24;
      if (p.actionTimer <= triggerAt) {
        p.hitApplied = true;
        // Lunge slightly forward
        const res = resolveCircleVsAABBs(
          p.x + (dxPB / distPB) * 1.1,
          p.z + (dzPB / distPB) * 1.1,
          0.55,
          duel.colliders,
          30000,
        );
        p.x = res.x;
        p.z = res.z;
        const reach = p.action === 'heavy' ? 3.55 : 3.05;
        if (Math.hypot(b.x - p.x, b.z - p.z) <= reach) {
          const isStaggered = b.aiState === 'staggered' || b.aiState === 'recovery';
          const dmg = p.action === 'heavy' ? (isStaggered ? 76 : 52) : isStaggered ? 36 : 24 + p.comboStep * 4;
          const guardDmg = p.action === 'heavy' ? 58 : 18;
          b.hp = Math.max(0, b.hp - dmg);
          b.guard = Math.max(0, b.guard - guardDmg);
          playerLandedHit = true;
          hitstop = true;
          duel.hitstopTimer = p.action === 'heavy' ? 0.075 : 0.045;
          // Push boss back
          const push = resolveCircleVsAABBs(
            b.x + (dxPB / distPB) * (p.action === 'heavy' ? 1.8 : 0.9),
            b.z + (dzPB / distPB) * (p.action === 'heavy' ? 1.8 : 0.9),
            0.58,
            duel.colliders,
            30000,
          );
          b.x = push.x;
          b.z = push.z;
          if (b.guard <= 0) {
            b.aiState = 'staggered';
            b.stateTimer = 2.0;
            b.guard = 100;
            guardBroken = true;
            duel.bannerText = 'GUARD BREAK!!';
            duel.bannerTimer = 1.1;
          }
        }
      }
    }
    if (p.actionTimer <= 0) {
      p.action = 'idle';
    }
  } else if (inputMoveX !== 0 || inputMoveZ !== 0) {
    const spd = 7.8;
    const res = resolveCircleVsAABBs(
      p.x + inputMoveX * spd * dt,
      p.z + inputMoveZ * spd * dt,
      0.55,
      duel.colliders,
      30000,
    );
    p.x = res.x;
    p.z = res.z;
  }

  if (b.hp <= 0) {
    duel.outcome = 'victory';
    duel.bannerText = 'K.O. // VICTORY!';
    duel.bannerTimer = 3.0;
    return { hitstop: true, playerLandedHit, bossLandedHit, parried, guardBroken, outcome: 'victory' };
  }

  // Boss Fighting-Game FSM
  b.stateTimer -= dt;
  const newDist = Math.hypot(b.x - p.x, b.z - p.z) || 1;
  const toPlayerX = (p.x - b.x) / newDist;
  const toPlayerZ = (p.z - b.z) / newDist;

  if (b.aiState === 'staggered') {
    if (b.stateTimer <= 0) {
      b.aiState = 'approach';
      b.stateTimer = 0.5;
    }
  } else if (b.aiState === 'approach') {
    if (newDist > 2.65) {
      const bSpd = 6.2;
      const res = resolveCircleVsAABBs(
        b.x + toPlayerX * bSpd * dt,
        b.z + toPlayerZ * bSpd * dt,
        0.58,
        duel.colliders,
        30000,
      );
      b.x = res.x;
      b.z = res.z;
      b.walkPhase += dt * bSpd * 1.4;
    }
    if (newDist <= 3.1 || b.stateTimer <= 0) {
      b.aiState = 'windup';
      b.attackKind = newDist > 4.2 ? 'dash_strike' : Math.random() < 0.36 ? 'heavy_slam' : 'slash';
      b.stateTimer = b.attackKind === 'heavy_slam' ? 0.68 : 0.52;
      b.hitApplied = false;
    }
  } else if (b.aiState === 'windup') {
    if (b.stateTimer <= 0) {
      b.aiState = 'active';
      b.stateTimer = 0.22;
      b.hitApplied = false;
    }
  } else if (b.aiState === 'active') {
    if (b.attackKind === 'dash_strike') {
      const res = resolveCircleVsAABBs(
        b.x + toPlayerX * 15 * dt,
        b.z + toPlayerZ * 15 * dt,
        0.58,
        duel.colliders,
        30000,
      );
      b.x = res.x;
      b.z = res.z;
    }
    if (!b.hitApplied) {
      b.hitApplied = true;
      const reach = b.attackKind === 'heavy_slam' ? 3.5 : 3.0;
      if (Math.hypot(b.x - p.x, b.z - p.z) <= reach && p.action !== 'dodge') {
        if (p.action === 'guard' && p.parryWindow > 0) {
          // JUST PARRY! Staggers boss and boosts stamina
          parried = true;
          hitstop = true;
          duel.hitstopTimer = 0.085;
          b.aiState = 'staggered';
          b.stateTimer = 1.9;
          b.guard = Math.max(0, b.guard - 45);
          p.stamina = Math.min(100, p.stamina + 35);
          duel.bannerText = 'JUST PARRY!!';
          duel.bannerTimer = 1.0;
        } else if (p.action === 'guard') {
          const guardLoss = b.attackKind === 'heavy_slam' ? 48 : 24;
          p.guard = Math.max(0, p.guard - guardLoss);
          p.hp = Math.max(0, p.hp - (b.attackKind === 'heavy_slam' ? 10 : 4));
          bossLandedHit = true;
          if (p.guard <= 0) {
            p.action = 'hitstun';
            p.actionTimer = 0.55;
            p.guard = 75;
            duel.bannerText = 'GUARD BROKEN!';
            duel.bannerTimer = 0.9;
          }
        } else {
          const dmg = b.attackKind === 'heavy_slam' ? 28 : 16;
          p.hp = Math.max(0, p.hp - dmg);
          p.action = 'hitstun';
          p.actionTimer = 0.34;
          bossLandedHit = true;
          hitstop = true;
          duel.hitstopTimer = 0.06;
          const push = resolveCircleVsAABBs(
            p.x + toPlayerX * 1.4,
            p.z + toPlayerZ * 1.4,
            0.55,
            duel.colliders,
            30000,
          );
          p.x = push.x;
          p.z = push.z;
        }
      }
    }
    if (b.stateTimer <= 0 && b.aiState === 'active') {
      b.aiState = 'recovery';
      b.stateTimer = b.attackKind === 'heavy_slam' ? 0.72 : 0.48;
    }
  } else if (b.aiState === 'recovery') {
    if (b.stateTimer <= 0) {
      b.aiState = 'approach';
      b.stateTimer = 1.15;
    }
  } else {
    b.aiState = 'approach';
    b.stateTimer = 0.8;
  }

  if (p.hp <= 0) {
    duel.outcome = 'defeat';
    duel.bannerText = 'DOWN // RETRY!';
    duel.bannerTimer = 2.5;
  }

  return {
    hitstop,
    playerLandedHit,
    bossLandedHit,
    parried,
    guardBroken,
    outcome: duel.outcome,
  };
}

export function buildArenaHudState(
  arena: ActiveArenaSim,
  playerX: number,
  playerZ: number,
): ArenaHudState {
  if (arena.kind === 'maze_chase') {
    const dist = Math.hypot(playerX - arena.stalker.x, playerZ - arena.stalker.z);
    const objectiveText = !arena.hasKeycard
      ? `認証鍵を探せ (${arena.keysCollected}/${arena.totalKeys}) [Eで取得]`
      : arena.breakersActivated < arena.totalBreakers
        ? `ブレーカーを落とせ (${arena.breakersActivated}/${arena.totalBreakers}) [E]`
        : !arena.terminalUnlocked
          ? '暗号端末を復号せよ [E]'
          : '脱出ハッチ(E)へ向かえ！';
    return {
      encounterType: 'maze_chase',
      title: arena.title,
      objectiveText,
      maze: {
        hasKeycard: arena.hasKeycard,
        keysCollected: arena.keysCollected,
        totalKeys: arena.totalKeys,
        breakersActivated: arena.breakersActivated,
        totalBreakers: arena.totalBreakers,
        terminalUnlocked: arena.terminalUnlocked,
        stalkerState: arena.stalker.state,
        stalkerDistanceMeters: Math.round(dist * 10) / 10,
      },
    };
  }
  if (arena.kind === 'cover_shootout') {
    const rem = arena.enemies.filter((e) => e.hp > 0).length;
    return {
      encounterType: 'cover_shootout',
      title: arena.title,
      objectiveText:
        rem > 0
          ? `遮蔽物を活用し、手動エイムで敵部隊を殲滅せよ（残存 ${rem}/${arena.totalEnemies}）`
          : '敵部隊を完全制圧！',
      cover: {
        enemiesRemaining: rem,
        totalEnemies: arena.totalEnemies,
      },
    };
  }
  return {
    encounterType: 'duel_1v1',
    title: arena.title,
    objectiveText: '弱[攻撃]・強[ガード破壊]・[ガード/パリィ]・[回避]で宿敵を倒せ！',
    duel: {
      bossName: arena.boss.name,
      bossTitle: arena.boss.title,
      bossHp: Math.ceil(arena.boss.hp),
      bossMaxHp: arena.boss.maxHp,
      bossGuard: Math.round(arena.boss.guard),
      bossState: arena.boss.aiState,
      bossTelegraphText:
        arena.boss.aiState === 'windup'
          ? arena.boss.attackKind === 'heavy_slam'
            ? '強攻撃予備動作！パリィor回避！'
            : arena.boss.attackKind === 'dash_strike'
              ? '突進斬撃！ガードで受けろ！'
              : '攻撃動作！'
          : arena.boss.aiState === 'staggered'
            ? '体勢崩壊！コンボの好機！'
            : null,
      playerHp: Math.ceil(arena.player.hp),
      playerMaxHp: arena.player.maxHp,
      playerGuard: Math.round(arena.player.guard),
      playerStamina: Math.round(arena.player.stamina),
      playerAction: arena.player.action,
      bannerText: arena.bannerText,
    },
  };
}

export function getEncounterLabel(kind: ArenaEncounterType): string {
  if (kind === 'maze_chase') return '迷宮チェイス';
  if (kind === 'cover_shootout') return '遮蔽銃撃戦';
  return '1対1 格闘決戦';
}
