import test from 'node:test';
import assert from 'node:assert/strict';
import { buildLevelData, getZoneAt } from './levelData';
import {
  findVaultTarget,
  getGroundHeightAt,
  hasLineOfSight,
  moveActorWithCollisions,
  raycastWorld,
} from './physics';
import {
  applyDamageToEnemy,
  createEnemyFromSpawn,
  createSoundBus,
  emitSoundEvent,
  evaluateEnemyHit,
  findPerceivedSound,
  stepEnemies,
} from './ai';
import { calculateFinalScore, computeMissionSnapshot } from './mission';

test('level spawn, cores, and extraction are unobstructed and connected', () => {
  const level = buildLevelData();
  const spawn = level.playerSpawn;

  // Player spawn should not be trapped inside a wall
  const moved = moveActorWithCollisions(
    spawn.x,
    spawn.y,
    spawn.z,
    0,
    0,
    -5,
    0.42,
    1.78,
    0.2,
    17.5,
    0.52,
    level.colliders
  );
  assert.ok(moved.z < spawn.z - 0.5, 'Player should move freely forward from spawn');
  assert.equal(getZoneAt(spawn.z), 'intake');

  // Verify waypoint graph connects Zone A -> Zone B -> Zone C
  const visited = new Set<string>();
  const queue = ['a1'];
  while (queue.length > 0) {
    const id = queue.shift()!;
    if (visited.has(id)) continue;
    visited.add(id);
    const wp = level.waypointMap.get(id);
    assert.ok(wp, `Waypoint ${id} should exist`);
    for (const n of wp.neighbors) {
      if (!visited.has(n)) queue.push(n);
    }
  }
  assert.ok(visited.has('b7'), 'Waypoint graph should reach Archive Core 2 area');
  assert.ok(visited.has('c8'), 'Waypoint graph should reach Reactor Extraction area');
  assert.equal(level.cores.length, 3);
});

test('physics raycast, glass LOS passthrough, vaulting, and ground height', () => {
  const level = buildLevelData();

  // Solid wall blocks LOS; glass window does not
  const solidHit = raycastWorld(
    { x: 0, y: 1.5, z: -2 },
    { x: 0, y: 0, z: 1 },
    level.colliders,
    10
  );
  assert.ok(solidHit !== null, 'South back wall should block raycast');

  // Viewing glass in Archive West Bay should allow LOS
  const glassClear = hasLineOfSight(
    { x: -12.5, y: 1.5, z: -62.5 },
    { x: -9.5, y: 1.5, z: -62.5 },
    level.colliders
  );
  assert.equal(glassClear, true, 'Protective glass should not block line of sight');

  // Vault target detected in front of intake checkpoint barrier
  const vault = findVaultTarget(-2.2, 0, -9.3, 0, -1, level.colliders);
  assert.ok(vault !== null, 'Checkpoint barrier should be vaultable');

  // Ground height on Zone B elevated deck
  const deckY = getGroundHeightAt(0, -63.5, 2.3, 0.42, level.colliders, 0.52);
  assert.equal(deckY, 2.3);
});

test('sound-event propagation prioritizes Acoustic Decoy and triggers investigate', () => {
  const level = buildLevelData();
  const sentinelSpawn = level.spawns.find((s) => s.type === 'sentinel')!;
  const enemy = createEnemyFromSpawn(sentinelSpawn);
  const bus = createSoundBus();

  // Emit distant decoy and closer faint footstep
  emitSoundEvent(bus, enemy.x + 8, 0, enemy.z, 28, 1.0, 'decoy', 1.0);
  emitSoundEvent(bus, enemy.x + 3, 0, enemy.z, 10, 0.4, 'player_step', 1.0);
  const perceived = findPerceivedSound(enemy, bus, 1.1);
  assert.ok(perceived !== null);
  assert.equal(perceived.source, 'decoy', 'Decoy should out-prioritize soft footsteps');

  // Step enemy simulation: enemy should transition to investigate
  stepEnemies(
    [enemy],
    { x: -16, y: 0, z: -2 }, // behind wall/crate out of LOS
    true,
    level.colliders,
    level.waypointMap,
    bus,
    1.1,
    0.1
  );
  assert.equal(enemy.state, 'investigate');
  assert.ok(enemy.investigatePos !== null);
});

test('Bulwark frontal shield deflects front hits and rear capacitor takes crit damage', () => {
  const level = buildLevelData();
  const bulwarkSpawn = level.spawns.find((s) => s.type === 'bulwark')!;
  const bulwark = createEnemyFromSpawn(bulwarkSpawn);
  bulwark.yaw = Math.PI; // Facing -Z

  // Shot traveling +Z hits Bulwark's front shield (facing -Z)
  const frontHit = evaluateEnemyHit(bulwark, 0, 1, 1.3, 30, 2.0);
  assert.equal(frontHit.kind, 'shield');
  assert.ok(frontHit.damage < 10);

  // Shot traveling -Z hits Bulwark's rear exposed capacitor
  const rearHit = evaluateEnemyHit(bulwark, 0, -1, 1.4, 30, 2.0);
  assert.equal(rearHit.kind, 'crit');
  assert.equal(rearHit.damage, 60);

  // Stagger and kill lifecycle
  const dmg1 = applyDamageToEnemy(bulwark, 85, 2.0, { x: 0, y: 0, z: -70 });
  assert.equal(dmg1.staggered, true);
  assert.equal(bulwark.state, 'stagger');

  const dmg2 = applyDamageToEnemy(bulwark, 500, 2.2, { x: 0, y: 0, z: -70 });
  assert.equal(dmg2.killed, true);
  assert.equal(bulwark.state, 'destroyed');
});

test('mission progression advances cleanly to extraction and scoring grades runs', () => {
  const level = buildLevelData();
  const enemies = level.spawns.map(createEnemyFromSpawn);
  const cores = new Set<number>();

  // Step 1: start
  let snap = computeMissionSnapshot({
    zone: 'intake',
    coresCollected: cores,
    enemies,
    finalWaveActive: false,
    playerZ: -3,
  });
  assert.equal(snap.stepIndex, 1);

  // Recover Core 1, Core 2, kill Bulwark, recover Core 3, clear final wave -> Step 10
  cores.add(1);
  cores.add(2);
  for (const e of enemies) {
    if (e.zone === 'archive' && e.type === 'bulwark') e.state = 'destroyed';
  }
  cores.add(3);
  for (const e of enemies) {
    if (e.id.startsWith('e_c_w_')) e.state = 'destroyed';
  }

  snap = computeMissionSnapshot({
    zone: 'reactor',
    coresCollected: cores,
    enemies,
    finalWaveActive: true,
    playerZ: -120,
  });
  assert.equal(snap.stepIndex, 10);
  assert.equal(snap.extractionUnlocked, true);

  const highScore = calculateFinalScore({
    won: true,
    timeSeconds: 300,
    shotsFired: 100,
    shotsHit: 85,
    coresCollected: 3,
    kills: 11,
    damageTaken: 20,
    killScore: 3400,
  });
  assert.equal(highScore.accuracy, 85);
  assert.equal(highScore.rank, 'S');
});
