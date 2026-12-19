import assert from 'node:assert/strict';
import test from 'node:test';
import {
  applyDamageToEnemy,
  computeAcousticAttenuation,
  createEnemyFromSpawn,
  createSoundBus,
  emitSoundEvent,
  evaluateEnemyHit,
  findPerceivedSound,
  stepEnemies,
} from './ai';
import {
  DIFFICULTY_MAP,
  INTEL_LOGS,
  OPERATIONS,
  SKILL_NODES,
  WEAPON_LIST,
  computeEffectiveWeaponStats,
} from './campaignData';
import { buildLevelData } from './levelData';
import {
  calculateFinalScore,
  calculateMissionRewards,
  computeMissionSnapshot,
} from './mission';
import {
  canUnlockWeapon,
  computePlayerStats,
  createDefaultProfile,
  getSkillUpgradeCost,
  isOperationUnlocked,
  sanitizeProfile,
  applyMissionRewards,
} from './progression';
import {
  AABB,
  ENEMY_SPECS,
  OperationId,
  WEAPON_SPECS,
  normalizeBestScore,
  sanitizeSettings,
  wrapAngleDegrees,
} from './types';

test('all 4 campaign operations build with valid bounds, cores, waypoints, and interactables', () => {
  const opIds: OperationId[] = ['op1', 'op2', 'op3', 'op4'];
  for (const opId of opIds) {
    const level = buildLevelData(opId);
    assert.equal(level.cores.length, 3, `${opId} must have 3 Signal Cores`);
    assert.ok(level.waypoints.length >= 6, `${opId} must have waypoints`);
    assert.ok(level.spawns.length >= 5, `${opId} must have enemy spawns`);
    assert.ok(level.bounds.minZ < level.bounds.maxZ, `${opId} bounds Z valid`);
    assert.ok(level.bounds.minX < level.bounds.maxX, `${opId} bounds X valid`);
    assert.ok(
      level.playerSpawn.x >= level.bounds.minX && level.playerSpawn.x <= level.bounds.maxX,
      `${opId} spawn X inside bounds`
    );
    assert.ok(
      level.playerSpawn.z >= level.bounds.minZ && level.playerSpawn.z <= level.bounds.maxZ,
      `${opId} spawn Z inside bounds`
    );
    // Every waypoint neighbor exists
    const wpIds = new Set(level.waypoints.map((w) => w.id));
    for (const w of level.waypoints) {
      for (const n of w.neighbors) {
        assert.ok(wpIds.has(n), `${opId} waypoint ${w.id} missing neighbor ${n}`);
      }
    }
  }
});

test('op2 has drainable/electrifiable water volumes and op3 has lasers and holograms', () => {
  const op2 = buildLevelData('op2');
  assert.ok(op2.waterVolumes.length >= 1, 'op2 should include flooded water volumes');
  assert.ok(
    op2.interactables.some((i) => i.kind === 'water_valve'),
    'op2 should have a water valve'
  );
  assert.ok(
    op2.interactables.some((i) => i.kind === 'electric_hazard'),
    'op2 should have an electrical junction'
  );

  const op3 = buildLevelData('op3');
  assert.ok(op3.laserGates.length >= 1, 'op3 should include laser detection gates');
  assert.ok(op3.holograms.length >= 1, 'op3 should include hologram decoys');
  assert.ok(
    op3.spawns.some((e) => e.type === 'warden'),
    'op3 should include WARDEN-09 boss'
  );

  const op4 = buildLevelData('op4');
  assert.ok(
    op4.spawns.some((e) => e.type === 'guardian'),
    'op4 should include Resonance Guardian boss'
  );
  assert.ok(
    op4.interactables.some((i) => i.kind === 'choice_purge') &&
      op4.interactables.some((i) => i.kind === 'choice_contain'),
    'op4 should include PURGE and CONTAIN terminals'
  );
});

test('all 6 weapons have distinct roles and attachments enforce real trade-offs', () => {
  assert.equal(WEAPON_LIST.length, 6);
  const profile = createDefaultProfile();
  const baseKestrel = computeEffectiveWeaponStats('kestrel', profile.weaponConfigs.kestrel, profile.skills);
  const suppressedKestrel = computeEffectiveWeaponStats(
    'kestrel',
    { ...profile.weaponConfigs.kestrel, muzzle: 'suppressor' },
    profile.skills
  );
  assert.ok(suppressedKestrel.soundRadius < baseKestrel.soundRadius * 0.55);
  assert.ok(suppressedKestrel.damage < baseKestrel.damage);
  assert.equal(suppressedKestrel.suppressed, true);

  const extMagKestrel = computeEffectiveWeaponStats(
    'kestrel',
    { ...profile.weaponConfigs.kestrel, mag: 'ext_mag' },
    profile.skills
  );
  assert.ok(extMagKestrel.magSize > baseKestrel.magSize);
  assert.ok(extMagKestrel.reloadTime > baseKestrel.reloadTime);

  assert.equal(WEAPON_SPECS.morrow12.pellets, 6);
  assert.ok(WEAPON_SPECS.bastion.empDuration > 0);
  assert.ok(WEAPON_SPECS.vesper.weakPointMultiplier > WEAPON_SPECS.kestrel.weakPointMultiplier);
});

test('acoustic attenuation dampens sound through baffles and concrete while amplifying splashes', () => {
  const bus = createSoundBus();
  const baffle: AABB = {
    id: 'b1',
    minX: -2,
    minY: 0,
    minZ: -6,
    maxX: 2,
    maxY: 4,
    maxZ: -5,
    solid: true,
    tag: 'baffle',
    zone: 'intake',
  };
  const enemy = createEnemyFromSpawn({
    id: 'e1',
    type: 'sentinel',
    x: 0,
    y: 0,
    z: -10,
    yaw: 0,
    zone: 'intake',
    patrolIds: [],
  });

  const highEv = emitSoundEvent(bus, 0, 1.2, 0, 30, 1.0, 'player_fire', 1, 'high', 0.5);
  const attenOpen = computeAcousticAttenuation(highEv, enemy, []);
  const attenBaffle = computeAcousticAttenuation(highEv, enemy, [baffle]);
  assert.equal(attenOpen, 1.0);
  assert.ok(attenBaffle < 0.5, `Expected baffle attenuation < 0.5, got ${attenBaffle}`);

  const splashEv = emitSoundEvent(bus, 0, 0.2, 0, 20, 1.0, 'player_splash', 1.5, 'high', 0.5);
  const attenWater = computeAcousticAttenuation(splashEv, enemy, [], [
    { id: 'w1', minX: -5, maxX: 5, minZ: -5, maxZ: 5, surfaceY: 0.3, depth: 0.4 },
  ]);
  assert.ok(attenWater > 1.0, 'Water splash should boost acoustic factor');
});

test('enemy hit regions evaluate Bulwark frontal shield, rear capacitor crit, and EMP bypass', () => {
  const bulwark = createEnemyFromSpawn({
    id: 'bw1',
    type: 'bulwark',
    x: 0,
    y: 0,
    z: 0,
    yaw: 0, // facing +Z
    zone: 'archive',
    patrolIds: [],
  });

  // Shot from +Z traveling toward -Z hits frontal shield
  const frontal = evaluateEnemyHit(bulwark, 0, -1, 1.2, 30, 2.0, 0.1, 0);
  assert.equal(frontal.kind, 'shield');
  assert.equal(frontal.region, 'shield');
  assert.ok(frontal.damage < 12);

  // EMP shot pierces frontal shield and marks EMP
  const empFront = evaluateEnemyHit(bulwark, 0, -1, 1.2, 50, 1.4, 0.85, 3.0);
  assert.equal(empFront.kind, 'emp');
  assert.ok(empFront.damage >= 40);

  // Shot from -Z traveling toward +Z hits rear capacitor weak point
  const rear = evaluateEnemyHit(bulwark, 0, 1, 1.4, 30, 2.0, 0.2, 0);
  assert.equal(rear.kind, 'crit');
  assert.equal(rear.region, 'rear_capacitor');
  assert.equal(rear.damage, 60);
});

test('EMP stun sets enemy stunned and bosses transition cleanly through phases 1 -> 2 -> 3', () => {
  const warden = createEnemyFromSpawn({
    id: 'boss1',
    type: 'warden',
    x: 0,
    y: 0,
    z: 0,
    yaw: 0,
    zone: 'reactor',
    patrolIds: [],
  });
  assert.equal(warden.bossPhase, 1);

  const r1 = applyDamageToEnemy(warden, 320, 1, { x: 0, y: 1.6, z: 5 }, 2.5);
  assert.equal(warden.state, 'stunned');
  assert.equal(warden.bossPhase, 2);
  assert.equal(r1.phaseChanged, true);

  const r2 = applyDamageToEnemy(warden, 320, 5, { x: 0, y: 1.6, z: 5 }, 0);
  assert.equal(warden.bossPhase, 3);
  assert.equal(r2.phaseChanged, true);
});

test('overseer reinforcement trigger is suppressed when Signal Jammer is active', () => {
  const bus = createSoundBus();
  const overseer = createEnemyFromSpawn({
    id: 'ov1',
    type: 'overseer',
    x: 0,
    y: 0,
    z: 0,
    yaw: 0,
    zone: 'zone2',
    patrolIds: [],
  });
  overseer.state = 'engage';
  overseer.hp = Math.round(overseer.maxHp * 0.5);
  overseer.alertness = 1;
  overseer.lastSeenPos = { x: 0, y: 1.6, z: 8 };
  overseer.lastSeenTime = 1;
  overseer.specialCooldown = 0;

  const jammed = stepEnemies(
    [overseer],
    { x: 0, y: 1.6, z: 8 },
    false,
    [],
    new Map(),
    bus,
    1.1,
    0.05,
    { jammerActive: true }
  );
  assert.equal(jammed.reinforceTriggered, false);
  assert.equal(overseer.reinforceCalled, false);
});

test('stepEnemies respects maxAttackTokens cap across a crowded squad', () => {
  const bus = createSoundBus();
  const enemies = Array.from({ length: 6 }, (_, i) => {
    const e = createEnemyFromSpawn({
      id: `s${i}`,
      type: 'sentinel',
      x: i * 1.5 - 4,
      y: 0,
      z: 0,
      yaw: 0,
      zone: 'intake',
      patrolIds: [],
    });
    e.state = 'engage';
    e.lastSeenPos = { x: 0, y: 1.6, z: 10 };
    e.lastSeenTime = 1;
    e.attackCooldown = 0;
    return e;
  });

  const res = stepEnemies(
    enemies,
    { x: 0, y: 1.6, z: 10 },
    false,
    [],
    new Map(),
    bus,
    1.1,
    0.05,
    { maxAttackTokens: 2 }
  );
  const holders = enemies.filter((e) => e.hasAttackToken).length;
  assert.ok(holders <= 2, `Expected <= 2 token holders, got ${holders}`);
  assert.ok(Array.isArray(res.attacks));
});

test('findPerceivedSound prioritizes decoy over standard footstep sound', () => {
  const bus = createSoundBus();
  const e = createEnemyFromSpawn({
    id: 'l1',
    type: 'lurker',
    x: 0,
    y: 0,
    z: 0,
    yaw: 0,
    zone: 'intake',
    patrolIds: [],
  });
  emitSoundEvent(bus, 4, 1, 0, 20, 0.8, 'player_step', 1.0, 'low', 0.4);
  const decoy = emitSoundEvent(bus, -6, 1, 0, 32, 1.0, 'decoy', 1.05, 'mid', 1.2);
  const heard = findPerceivedSound(e, bus, 1.1);
  assert.equal(heard?.id, decoy.id);
});

test('difficulty presets scale enemy HP and rewards sensibly', () => {
  const spawn = {
    id: 'd1',
    type: 'sentinel' as const,
    x: 0,
    y: 0,
    z: 0,
    yaw: 0,
    zone: 'intake' as const,
    patrolIds: [],
  };
  const recon = createEnemyFromSpawn(spawn, DIFFICULTY_MAP.recon);
  const nightmare = createEnemyFromSpawn(spawn, DIFFICULTY_MAP.nightmare);
  assert.ok(recon.maxHp < nightmare.maxHp);
  assert.ok(ENEMY_SPECS.sentinel.maxHp === 95);

  const rLow = calculateMissionRewards({
    operationId: 'op1',
    won: true,
    difficulty: 'recon',
    kills: 5,
    optionalDone: 1,
    intelCount: 1,
    resourceMult: DIFFICULTY_MAP.recon.resourceMult,
  });
  const rHigh = calculateMissionRewards({
    operationId: 'op1',
    won: true,
    difficulty: 'nightmare',
    kills: 5,
    optionalDone: 1,
    intelCount: 1,
    resourceMult: DIFFICULTY_MAP.nightmare.resourceMult,
  });
  assert.ok(rHigh.salvageEarned > rLow.salvageEarned);
  assert.ok(rHigh.creditsEarned > rLow.creditsEarned);
});

test('mission snapshot tracks objectives and extraction unlock across operations', () => {
  const snapStart = computeMissionSnapshot({
    operationId: 'op1',
    zone: 'intake',
    coresCollected: new Set(),
    enemies: [],
    finalWaveActive: false,
    playerZ: -5,
  });
  assert.equal(snapStart.extractionUnlocked, false);
  assert.equal(snapStart.totalCores, 3);

  const snapEnd = computeMissionSnapshot({
    operationId: 'op1',
    zone: 'reactor',
    coresCollected: new Set([1, 2, 3]),
    enemies: [],
    finalWaveActive: true,
    playerZ: -135,
  });
  assert.equal(snapEnd.extractionUnlocked, true);
});

test('score calculation rewards optional objectives and difficulty multiplier', () => {
  const base = calculateFinalScore({
    won: true,
    timeSeconds: 180,
    shotsFired: 100,
    shotsHit: 75,
    coresCollected: 3,
    kills: 10,
    damageTaken: 20,
    killScore: 2500,
    optionalDone: 0,
    difficultyScoreMult: 1.0,
  });
  const boost = calculateFinalScore({
    won: true,
    timeSeconds: 180,
    shotsFired: 100,
    shotsHit: 75,
    coresCollected: 3,
    kills: 10,
    damageTaken: 20,
    killScore: 2500,
    optionalDone: 3,
    difficultyScoreMult: 1.25,
  });
  assert.ok(boost.score > base.score);
  assert.equal(base.accuracy, 75);
});

test('profile sanitizer migrates legacy v1 best score and clamps untrusted values', () => {
  const legacy = normalizeBestScore({
    score: 8420,
    timeSeconds: 210,
    accuracy: 78,
    rank: 'A',
    cores: 3,
    kills: 12,
  });
  assert.ok(legacy !== null);

  const sanitized = sanitizeProfile(
    {
      salvage: -50,
      credits: 'bad',
      unlockedWeapons: ['kestrel', 'fake_gun'],
      skills: { combat_handling: 99 },
      difficulty: 'ultra_impossible',
    },
    legacy
  );
  assert.equal(sanitized.salvage, 0);
  assert.equal(sanitized.credits, 45);
  assert.deepEqual(sanitized.unlockedWeapons, ['kestrel', 'arc9']);
  assert.equal(sanitized.skills.combat_handling, 3);
  assert.equal(sanitized.difficulty, 'standard');
  assert.equal(sanitized.legacyBestScore?.score, 8420);
});

test('progression unlocks operations, calculates skill costs, and respects showcase mode', () => {
  const profile = createDefaultProfile();
  assert.equal(isOperationUnlocked(profile, 'op1'), true);
  assert.equal(isOperationUnlocked(profile, 'op2'), false);
  assert.equal(isOperationUnlocked({ ...profile, showcaseUnlockAll: true }, 'op4'), true);

  const res = applyMissionRewards(profile, {
    opId: 'op1',
    won: true,
    score: 9100,
    rank: 'A',
    timeSeconds: 240,
    accuracy: 72,
    cores: 3,
    kills: 11,
    optionalDone: 2,
    intelUnlocked: ['intel_01'],
    salvageEarned: 150,
    creditsEarned: 120,
    xpEarned: 400,
    difficulty: 'standard',
    choirChoice: null,
  });
  assert.equal(res.nextOpId, 'op2');
  assert.ok(res.nextProfile.unlockedOps.includes('op2'));
  assert.equal(res.leveledUp, true);
  assert.equal(canUnlockWeapon(res.nextProfile, 'morrow12'), true);

  const cost0 = getSkillUpgradeCost('combat_handling', 0);
  const cost2 = getSkillUpgradeCost('combat_handling', 2);
  assert.ok(cost2 > cost0);
  assert.equal(SKILL_NODES.length, 9);
  assert.equal(INTEL_LOGS.length, 8);
  assert.equal(OPERATIONS.length, 4);
});

test('player stats scale with survival and tactical skill ranks', () => {
  const base = computePlayerStats(createDefaultProfile().skills);
  const upgraded = computePlayerStats({
    ...createDefaultProfile().skills,
    survival_hull: 2,
    tactical_scanner: 3,
    tactical_stealth: 2,
  });
  assert.equal(upgraded.maxHp, base.maxHp + 30);
  assert.equal(upgraded.maxArmor, base.maxArmor + 30);
  assert.ok(upgraded.scannerRadius > base.scannerRadius);
  assert.ok(upgraded.noiseMult < base.noiseMult);
});

test('settings sanitizer clamps vertical sensitivity and handles booleans', () => {
  const s = sanitizeSettings({
    sensitivity: 99,
    verticalSensitivity: 0.01,
    fov: 120,
    showMinimap: false,
    showPerfStats: true,
    quality: 'ultra',
  });
  assert.equal(s.sensitivity, 2.5);
  assert.equal(s.verticalSensitivity, 0.3);
  assert.equal(s.fov, 95);
  assert.equal(s.showMinimap, false);
  assert.equal(s.showPerfStats, true);
  assert.equal(s.quality, 'high');
});

test('wrapAngleDegrees prevents compass wrap-around spikes', () => {
  assert.equal(wrapAngleDegrees(1 - 359), 2);
  assert.equal(wrapAngleDegrees(359 - 1), -2);
  assert.equal(wrapAngleDegrees(Number.NaN), 0);
});
