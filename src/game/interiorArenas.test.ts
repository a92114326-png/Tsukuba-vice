import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ARENA_ORIGIN_X,
  ARENA_ORIGIN_Z,
  buildArenaHudState,
  createCoverShootoutArena,
  createDuel1v1Arena,
  createMazeChaseArena,
  interactMazeNode,
  isPlayerProtectedByCover,
  resolveCoverKnifeSlash,
  resolveCoverShotRay,
  respawnPlayerInCoverShootout,
  stepCoverEnemies,
  stepDuel1v1,
  stepMazeStalker,
  triggerPlayerDuelMove,
  verifyMazeConnectivity,
} from './interiorArenas';

test('maze_chase labyrinth is 100% solvable, breaker stuns stalker, and full puzzle sequence unlocks exit', () => {
  const maze = createMazeChaseArena('pacific_bunker');
  const bfs = verifyMazeConnectivity(maze.layout);
  assert.equal(bfs.reachable, true, `Maze should reach all ${bfs.expectedTargets} targets, found ${bfs.foundTargets}`);
  assert.ok(maze.colliders.length > 30);

  // Stalker transitions to stunned when player flips a breaker
  const b1 = maze.nodes.find((n) => n.id === 'maze_breaker_1')!;
  const resB1 = interactMazeNode(maze, b1.x, b1.z);
  assert.equal(resB1.acted, true);
  assert.equal(maze.stalker.state, 'stunned');
  const tickStun = stepMazeStalker(maze, maze.spawnX, maze.spawnZ, 0.25);
  assert.equal(tickStun.caught, false);

  // Attempting terminal without keycard & 2nd breaker is rejected cleanly
  const term = maze.nodes.find((n) => n.kind === 'terminal')!;
  const lockedTry = interactMazeNode(maze, term.x, term.z);
  assert.equal(lockedTry.acted, true);
  assert.equal(maze.terminalUnlocked, false);

  // Collect keycard + flip 2nd breaker -> unlock terminal -> exit clears arena
  const key = maze.nodes.find((n) => n.kind === 'keycard')!;
  const b2 = maze.nodes.find((n) => n.id === 'maze_breaker_2')!;
  const exit = maze.nodes.find((n) => n.kind === 'exit')!;

  interactMazeNode(maze, key.x, key.z);
  assert.equal(maze.hasKeycard, true);
  interactMazeNode(maze, b2.x, b2.z);
  assert.equal(maze.breakersActivated, 2);
  interactMazeNode(maze, term.x, term.z);
  assert.equal(maze.terminalUnlocked, true);

  const win = interactMazeNode(maze, exit.x, exit.z);
  assert.equal(win.cleared, true);
  assert.equal(maze.cleared, true);
});

test('rome_catacomb features distinct 15x15 multi-key layout and predictive search AI around walls', () => {
  const pacific = createMazeChaseArena('pacific_bunker');
  const rome = createMazeChaseArena('rome_catacomb');

  assert.notDeepEqual(rome.layout, pacific.layout);
  assert.equal(rome.layout.length, 15);
  assert.equal(rome.totalKeys, 3);
  assert.equal(rome.totalBreakers, 3);

  const bfs = verifyMazeConnectivity(rome.layout);
  assert.equal(bfs.reachable, true, `Rome catacomb should reach all ${bfs.expectedTargets} targets, found ${bfs.foundTargets}`);

  // All 3 keys and 3 breakers are required before terminal unlocks
  const keys = rome.nodes.filter((n) => n.kind === 'keycard');
  const breakers = rome.nodes.filter((n) => n.kind === 'breaker');
  const term = rome.nodes.find((n) => n.kind === 'terminal')!;
  assert.equal(keys.length, 3);
  assert.equal(breakers.length, 3);

  interactMazeNode(rome, keys[0].x, keys[0].z);
  interactMazeNode(rome, breakers[0].x, breakers[0].z);
  interactMazeNode(rome, term.x, term.z);
  assert.equal(rome.terminalUnlocked, false, 'Terminal must stay locked until all 3 keys and 3 breakers are collected');

  interactMazeNode(rome, keys[1].x, keys[1].z);
  interactMazeNode(rome, keys[2].x, keys[2].z);
  interactMazeNode(rome, breakers[1].x, breakers[1].z);
  interactMazeNode(rome, breakers[2].x, breakers[2].z);
  assert.equal(rome.keysCollected, 3);
  assert.equal(rome.hasKeycard, true);
  assert.equal(rome.breakersActivated, 3);
  interactMazeNode(rome, term.x, term.z);
  assert.equal(rome.terminalUnlocked, true);

  // Test predictive stalker AI: spots player -> loses LOS behind a wall -> enters 'search' toward lastSeen -> predictedX/Z
  const aiMaze = createMazeChaseArena('rome_catacomb');
  aiMaze.stalker.x = aiMaze.spawnX + 1.5;
  aiMaze.stalker.z = aiMaze.spawnZ;
  aiMaze.stalker.state = 'patrol';
  aiMaze.stalker.prevPlayerX = aiMaze.spawnX - 2;
  aiMaze.stalker.prevPlayerZ = aiMaze.spawnZ;

  // Player visible & moving +X
  stepMazeStalker(aiMaze, aiMaze.spawnX, aiMaze.spawnZ, 0.25);
  assert.equal(aiMaze.stalker.state, 'chase');
  assert.ok(aiMaze.stalker.lastSeenDirX > 0.5, 'Stalker should record player escape heading');

  // Player ducks into upper corridor out of line of sight
  const upperRow = aiMaze.nodes.find((n) => n.id === 'maze_keycard_1')!;
  stepMazeStalker(aiMaze, upperRow.x, upperRow.z, 0.25);
  assert.equal(aiMaze.stalker.state, 'search', 'Stalker should enter predictive search state instead of dropping straight to patrol');
  const hud = buildArenaHudState(aiMaze, upperRow.x, upperRow.z);
  assert.equal(hud.maze?.stalkerState, 'search');
  assert.equal(hud.maze?.totalKeys, 3);
});

test('cover_shootout raycast enforces solid cover occlusion, crouching dodges bullets, respawn preserves kills, and knife slashes close enemies', () => {
  const arena = createCoverShootoutArena('berlin_bunker');
  assert.ok(arena.halfW >= 40 && arena.halfD >= 34, 'Cover shootout hall should be spacious');
  assert.equal(arena.enemies.length, 8);

  // Low ray (y=0.7) from player entry toward enemy behind center waist cover is blocked by cov_entry_c / cov_ctr_waist!
  const blocked = resolveCoverShotRay(
    ARENA_ORIGIN_X,
    0.7,
    ARENA_ORIGIN_Z + 30,
    0,
    0,
    -1,
    80,
    arena.colliders,
    arena.enemies,
  );
  assert.equal(blocked.blockedByCover, true);
  assert.equal(blocked.hitEnemyId, null);

  // Stand vs Crouch behind cov_entry_c (1.18m waist barrier at z = ARENA_ORIGIN_Z + 24.5)
  const testEnemy = arena.enemies[0];
  testEnemy.x = ARENA_ORIGIN_X;
  testEnemy.z = ARENA_ORIGIN_Z + 12;
  testEnemy.hp = 120;
  // Disable other enemies for isolated line-of-fire test
  for (let i = 1; i < arena.enemies.length; i++) {
    arena.enemies[i].hp = 0;
  }

  const coverPlayerX = ARENA_ORIGIN_X;
  const coverPlayerZ = ARENA_ORIGIN_Z + 26.8;

  // Standing player (target y=1.26) gets hit over the 1.18m barrier
  testEnemy.windupTimer = 0.05;
  testEnemy.shootCooldown = 0;
  const standRes = stepCoverEnemies(arena, coverPlayerX, coverPlayerZ, 0.12, false);
  assert.equal(standRes.shotsFired.some((s) => s.hitPlayer && s.damage > 0), true, 'Enemy shot should hit standing player over 1.18m cover');
  assert.equal(isPlayerProtectedByCover(arena, coverPlayerX, coverPlayerZ, false), false);

  // Crouching player (target y=0.56) is protected behind 1.18m cover (shot blocked -> 0 damage)
  testEnemy.windupTimer = 0.05;
  testEnemy.shootCooldown = 0;
  const crouchRes = stepCoverEnemies(arena, coverPlayerX, coverPlayerZ, 0.12, true);
  assert.equal(crouchRes.shotsFired.every((s) => !s.hitPlayer && s.damage === 0), true, 'Crouching behind 1.18m cover should block enemy bullet');
  assert.equal(isPlayerProtectedByCover(arena, coverPlayerX, coverPlayerZ, true), true);

  // Kill-preserving respawn keeps dead enemies dead and resets windup
  const preKillsRemaining = arena.enemies.filter((e) => e.hp > 0).length;
  assert.equal(preKillsRemaining, 1);
  respawnPlayerInCoverShootout(arena);
  assert.equal(arena.enemies.filter((e) => e.hp > 0).length, preKillsRemaining);
  assert.equal(testEnemy.windupTimer, 0);

  // Combat Knife melee slash hits unobstructed close enemy in front and respects cover walls
  testEnemy.x = ARENA_ORIGIN_X;
  testEnemy.z = ARENA_ORIGIN_Z + 17.0; // Clear lane in front of cov_entry_c (which sits at z=+22)
  const slashHit = resolveCoverKnifeSlash(
    arena,
    ARENA_ORIGIN_X,
    ARENA_ORIGIN_Z + 19.2,
    0,
    -1,
    3.1,
  );
  assert.equal(slashHit?.id, testEnemy.id);

  // Behind cover wall (cov_entry_c at z=+22 between player at +23.5 and enemy at +20.2) should NOT connect knife slash
  testEnemy.z = ARENA_ORIGIN_Z + 20.2;
  const slashBlocked = resolveCoverKnifeSlash(
    arena,
    ARENA_ORIGIN_X,
    ARENA_ORIGIN_Z + 23.5,
    0,
    -1,
    4.5,
  );
  assert.equal(slashBlocked, null);
});

test('duel_1v1 handles light/heavy guard-break, just-parry stagger, and boss victory', () => {
  const duel = createDuel1v1Arena('hyakuri_core');
  // Move player within striking range of boss
  duel.player.x = duel.boss.x - 2.1;
  duel.player.z = duel.boss.z;

  // Test Just Parry against boss active attack
  duel.boss.aiState = 'active';
  duel.boss.stateTimer = 0.2;
  duel.boss.hitApplied = false;
  assert.equal(triggerPlayerDuelMove(duel, 'guard'), true);
  const parryStep = stepDuel1v1(duel, 0.05, 0, 0);
  assert.equal(parryStep.parried, true);
  assert.equal(duel.boss.aiState, 'staggered');

  // Heavy attack during boss stagger deals bonus damage & reduces guard
  duel.player.action = 'idle';
  duel.player.actionTimer = 0;
  duel.hitstopTimer = 0;
  const hpBefore = duel.boss.hp;
  assert.equal(triggerPlayerDuelMove(duel, 'heavy'), true);
  for (let i = 0; i < 6; i++) {
    duel.hitstopTimer = 0;
    stepDuel1v1(duel, 0.06, 0, 0);
  }
  assert.ok(duel.boss.hp < hpBefore, 'Heavy attack should damage staggered boss');

  // Finish boss HP to verify clean victory transition
  duel.boss.hp = 10;
  duel.player.action = 'idle';
  duel.player.actionTimer = 0;
  duel.player.stamina = 100;
  duel.hitstopTimer = 0;
  triggerPlayerDuelMove(duel, 'light');
  let outcome = duel.outcome;
  for (let i = 0; i < 6; i++) {
    duel.hitstopTimer = 0;
    outcome = stepDuel1v1(duel, 0.05, 0, 0).outcome;
    if (outcome === 'victory') break;
  }
  assert.equal(outcome, 'victory');
});
