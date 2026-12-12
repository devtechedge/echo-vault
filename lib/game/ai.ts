import { hasLineOfSight, moveActorWithCollisions, rayIntersectsAABB } from './physics';
import {
  AABB,
  DifficultySpec,
  ENEMY_SPECS,
  EnemyActor,
  EnemySpawnSpec,
  HitRegion,
  SoundEvent,
  Vec3,
  WaterVolume,
  Waypoint,
  lerpAngle,
  normalizeAngle,
} from './types';

export interface EnemyAttackEvent {
  enemyId: string;
  enemyType: EnemyActor['type'];
  from: Vec3;
  to: Vec3;
  damage: number;
  hitPlayer: boolean;
}

export interface EnemyStepResult {
  attacks: EnemyAttackEvent[];
  screamerPulse: number; // 0..1 intensity if a Screamer/Guardian fired a disruption pulse
  reinforceTriggered: boolean;
}

export interface SoundBus {
  events: SoundEvent[];
  nextId: number;
}

export function createSoundBus(): SoundBus {
  return { events: [], nextId: 1 };
}

export function emitSoundEvent(
  bus: SoundBus,
  x: number,
  y: number,
  z: number,
  radius: number,
  intensity: number,
  source: SoundEvent['source'],
  timestamp: number,
  frequency: SoundEvent['frequency'] = 'mid',
  duration = 0.6
): SoundEvent {
  const ev: SoundEvent = {
    id: bus.nextId++,
    x,
    y,
    z,
    radius,
    intensity,
    frequency,
    source,
    duration,
    timestamp,
  };
  bus.events.push(ev);
  if (bus.events.length > 36) {
    bus.events.shift();
  }
  return ev;
}

export function createEnemyFromSpawn(
  spec: EnemySpawnSpec,
  difficulty?: DifficultySpec
): EnemyActor {
  const cfg = ENEMY_SPECS[spec.type];
  const hpMult = difficulty?.enemyHpMult ?? 1.0;
  const maxHp = Math.round(cfg.maxHp * hpMult);
  return {
    id: spec.id,
    type: spec.type,
    zone: spec.zone,
    x: spec.x,
    y: spec.y,
    z: spec.z,
    vx: 0,
    vz: 0,
    yaw: spec.yaw,
    targetYaw: spec.yaw,
    hp: maxHp,
    maxHp,
    state: 'patrol',
    stateTimer: 0,
    patrolIds: [...spec.patrolIds],
    patrolIndex: 0,
    currentWaypointId: spec.patrolIds[0] ?? null,
    targetPos: null,
    investigatePos: null,
    alertness: 0,
    confidence: 0,
    lastSeenPos: null,
    lastSeenTime: -999,
    attackCooldown: 0.75 + Math.random() * 0.7,
    windupTimer: 0,
    burstRemaining: 0,
    burstTimer: 0,
    hitFlashTimer: 0,
    shieldFlashTimer: 0,
    staggerAccum: 0,
    empTimer: 0,
    destroyTimer: 0,
    scannedTimer: 0,
    camoAlpha: cfg.camo ? 0.24 : 1.0,
    bossPhase: 1,
    specialCooldown: 5.0 + Math.random() * 2.0,
    reinforceCalled: false,
    hasAttackToken: false,
    active: spec.wave !== 'final' && spec.wave !== 'reinforce',
    strafeDir: Math.random() < 0.5 ? -1 : 1,
    repositionTimer: 1.5,
    bobPhase: Math.random() * Math.PI * 2,
    lastSoundId: 0,
  };
}

/**
 * Computes material-based acoustic attenuation (0.1..1.0) between a sound event and an enemy.
 * Concrete, steel, baffles, closed doors, and water damp sound differently by frequency.
 */
export function computeAcousticAttenuation(
  ev: SoundEvent,
  enemy: EnemyActor,
  colliders: AABB[],
  waterVolumes: WaterVolume[] = []
): number {
  const dx = enemy.x - ev.x;
  const dy = enemy.y + 1.2 - ev.y;
  const dz = enemy.z - ev.z;
  const dist = Math.hypot(dx, dy, dz);
  if (dist < 0.25) return 1.0;

  const dirX = dx / dist;
  const dirY = dy / dist;
  const dirZ = dz / dist;

  let factor = 1.0;
  for (let i = 0; i < colliders.length; i++) {
    const b = colliders[i];
    if (!b.solid) continue;
    const hit = rayIntersectsAABB(ev.x, ev.y, ev.z, dirX, dirY, dirZ, b, dist - 0.15);
    if (!hit) continue;
    if (b.tag === 'baffle') factor *= ev.frequency === 'high' ? 0.42 : 0.58;
    else if (b.tag === 'concrete' || b.tag === 'obsidian' || b.tag === 'cathedral' || b.tag === 'water_wall') {
      factor *= ev.frequency === 'low' ? 0.72 : 0.52;
    } else if (b.tag === 'steel' || b.tag === 'door') {
      factor *= 0.62;
    } else if (b.tag === 'glass') {
      factor *= 0.85;
    } else {
      factor *= 0.92;
    }
    if (factor < 0.18) {
      factor = 0.18;
      break;
    }
  }

  // Water surfaces subtly amplify sharp splashes/high freqs while muffling low footsteps
  for (let i = 0; i < waterVolumes.length; i++) {
    const w = waterVolumes[i];
    if (ev.x >= w.minX && ev.x <= w.maxX && ev.z >= w.minZ && ev.z <= w.maxZ && w.depth > 0.05) {
      if (ev.source === 'player_splash') factor *= 1.18;
      else if (ev.frequency === 'low') factor *= 0.86;
    }
  }

  return Math.max(0.16, Math.min(1.25, factor));
}

/**
 * Evaluate directional hit region, armor absorption, frontal shield, and EMP disruption.
 */
export function evaluateEnemyHit(
  enemy: EnemyActor,
  shotDirX: number,
  shotDirZ: number,
  hitY: number,
  baseDamage: number,
  weakPointMultiplier: number,
  armorPiercing = 0,
  empDuration = 0
): { damage: number; kind: 'hit' | 'crit' | 'shield' | 'emp'; region: HitRegion } {
  const cfg = ENEMY_SPECS[enemy.type];
  const fwdX = Math.sin(enemy.yaw);
  const fwdZ = Math.cos(enemy.yaw);

  const len = Math.hypot(shotDirX, shotDirZ) || 1;
  const toShooterX = -shotDirX / len;
  const toShooterZ = -shotDirZ / len;
  const dot = fwdX * toShooterX + fwdZ * toShooterZ;

  // EMP weapons pierce frontal shields and trigger mechanical disruption!
  if (empDuration > 0 && cfg.hasFrontalShield && dot > cfg.shieldArcCos) {
    return {
      damage: Math.round(baseDamage * 0.9),
      kind: 'emp',
      region: 'shield',
    };
  }

  // Shielded units block frontal shots unless stunned/EMPed or aiming at crest
  const shieldActive = cfg.hasFrontalShield && enemy.empTimer <= 0 && enemy.state !== 'stunned';
  if (shieldActive && dot > cfg.shieldArcCos && hitY < enemy.y + cfg.height * 0.84) {
    const bleed = Math.round(baseDamage * (0.18 + armorPiercing * 0.22));
    return { damage: Math.max(1, bleed), kind: 'shield', region: 'shield' };
  }

  // Boss glowing core region
  if (cfg.isBoss && hitY >= enemy.y + cfg.height * 0.56 && hitY <= enemy.y + cfg.height * 0.78 && (dot < -0.25 || enemy.empTimer > 0)) {
    return {
      damage: Math.round(baseDamage * weakPointMultiplier * 1.1),
      kind: 'crit',
      region: 'boss_core',
    };
  }

  // Rear capacitor weak point
  if (cfg.hasFrontalShield && dot < -0.35 && hitY >= enemy.y + 0.8 && hitY <= enemy.y + cfg.height * 0.82) {
    return {
      damage: Math.round(baseDamage * weakPointMultiplier),
      kind: 'crit',
      region: 'rear_capacitor',
    };
  }

  // Head / optic sensor weak point
  if (hitY >= enemy.y + cfg.height * 0.74) {
    return {
      damage: Math.round(baseDamage * weakPointMultiplier),
      kind: empDuration > 0 ? 'emp' : 'crit',
      region: 'head',
    };
  }

  // Shoulder armor slightly reduces grazing hits
  if (hitY >= enemy.y + cfg.height * 0.62 && Math.abs(dot) < 0.35) {
    const mitigation = Math.max(0, 0.2 * (1 - armorPiercing));
    return {
      damage: Math.max(1, Math.round(baseDamage * (1 - mitigation))),
      kind: empDuration > 0 ? 'emp' : 'hit',
      region: 'shoulder_armor',
    };
  }

  // Torso with armor mitigation
  const effArmor = Math.max(0, cfg.armor * (1 - armorPiercing));
  return {
    damage: Math.max(1, Math.round(baseDamage * (1 - effArmor))),
    kind: empDuration > 0 ? 'emp' : 'hit',
    region: 'torso',
  };
}

export function applyDamageToEnemy(
  enemy: EnemyActor,
  damage: number,
  now: number,
  attackerPos: Vec3,
  empDuration = 0
): { killed: boolean; staggered: boolean; phaseChanged: boolean } {
  if (enemy.state === 'destroyed' || !enemy.active) {
    return { killed: false, staggered: false, phaseChanged: false };
  }
  const cfg = ENEMY_SPECS[enemy.type];
  const prevPhase = enemy.bossPhase;
  enemy.hp = Math.max(0, enemy.hp - damage);
  enemy.hitFlashTimer = 0.085;
  enemy.staggerAccum += damage;

  if (enemy.hp <= 0) {
    enemy.state = 'destroyed';
    enemy.stateTimer = 0;
    enemy.destroyTimer = 0;
    enemy.hasAttackToken = false;
    enemy.camoAlpha = 1;
    enemy.vx = 0;
    enemy.vz = 0;
    return { killed: true, staggered: false, phaseChanged: false };
  }

  // Multi-phase boss progression
  let phaseChanged = false;
  if (cfg.isBoss) {
    const ratio = enemy.hp / enemy.maxHp;
    const nextPhase: 1 | 2 | 3 = ratio <= 0.35 ? 3 : ratio <= 0.68 ? 2 : 1;
    if (nextPhase > prevPhase) {
      enemy.bossPhase = nextPhase;
      phaseChanged = true;
      enemy.state = 'stagger';
      enemy.stateTimer = 0;
      enemy.windupTimer = 0;
      enemy.burstRemaining = 0;
    }
  }

  enemy.alertness = 1;
  enemy.confidence = 1;
  enemy.lastSeenPos = { ...attackerPos };
  enemy.lastSeenTime = now;
  enemy.investigatePos = { ...attackerPos };
  if (cfg.camo) enemy.camoAlpha = 0.95;

  if (empDuration > 0) {
    enemy.empTimer = Math.max(enemy.empTimer, empDuration);
    if (!cfg.isBoss || empDuration >= 2.5) {
      enemy.state = 'stunned';
      enemy.stateTimer = 0;
      enemy.windupTimer = 0;
      enemy.burstRemaining = 0;
      enemy.hasAttackToken = false;
      return { killed: false, staggered: true, phaseChanged };
    }
  }

  if (enemy.staggerAccum >= cfg.staggerThreshold) {
    enemy.staggerAccum = 0;
    enemy.state = 'stagger';
    enemy.stateTimer = 0;
    enemy.windupTimer = 0;
    enemy.burstRemaining = 0;
    enemy.hasAttackToken = false;
    return { killed: false, staggered: true, phaseChanged };
  }

  // Non-boss wounded support units momentarily retreat to reposition
  if (
    !cfg.isBoss &&
    (enemy.type === 'sentinel' || enemy.type === 'overseer') &&
    enemy.hp < enemy.maxHp * 0.28 &&
    enemy.state === 'engage'
  ) {
    enemy.state = 'retreat';
    enemy.stateTimer = 0;
    return { killed: false, staggered: false, phaseChanged };
  }

  if (enemy.state === 'patrol' || enemy.state === 'investigate' || enemy.state === 'search') {
    enemy.state = 'detect';
    enemy.stateTimer = 0;
  }
  return { killed: false, staggered: false, phaseChanged };
}

export function findPerceivedSound(
  enemy: EnemyActor,
  bus: SoundBus,
  now: number,
  colliders: AABB[] = [],
  waterVolumes: WaterVolume[] = [],
  hearingMult = 1.0
): SoundEvent | null {
  const cfg = ENEMY_SPECS[enemy.type];
  let best: SoundEvent | null = null;
  let bestScore = 0;

  for (let i = bus.events.length - 1; i >= 0; i--) {
    const ev = bus.events[i];
    if (ev.id <= enemy.lastSoundId) continue;
    if (now - ev.timestamp > Math.max(1.8, ev.duration + 1.5)) continue;

    const attenuation = colliders.length > 0
      ? computeAcousticAttenuation(ev, enemy, colliders, waterVolumes)
      : 1.0;

    const dist = Math.hypot(ev.x - enemy.x, ev.z - enemy.z);
    const effectiveRadius = ev.radius * cfg.hearingMultiplier * hearingMult * ev.intensity * attenuation;
    if (dist > effectiveRadius) continue;

    const priorityBoost = ev.source === 'decoy' ? 2.6 : ev.source === 'alarm' ? 2.1 : 1.0;
    const score = (1 - dist / Math.max(1, effectiveRadius)) * ev.intensity * priorityBoost;
    if (score > bestScore) {
      bestScore = score;
      best = ev;
    }
  }
  return best;
}

export function stepEnemies(
  enemies: EnemyActor[],
  playerPos: Vec3,
  playerCrouching: boolean,
  colliders: AABB[],
  waypointMap: Map<string, Waypoint>,
  bus: SoundBus,
  now: number,
  dt: number,
  options?: {
    maxAttackTokens?: number;
    difficulty?: DifficultySpec;
    waterVolumes?: WaterVolume[];
    jammerActive?: boolean;
  }
): EnemyStepResult {
  const maxAttackTokens = options?.maxAttackTokens ?? options?.difficulty?.maxAttackTokens ?? 3;
  const dmgMult = options?.difficulty?.enemyDamageMult ?? 1.0;
  const sightMult = options?.difficulty?.enemySightMult ?? 1.0;
  const hearingMult = options?.difficulty?.enemyHearingMult ?? 1.0;
  const waterVolumes = options?.waterVolumes ?? [];
  const jammerActive = options?.jammerActive ?? false;

  const attacks: EnemyAttackEvent[] = [];
  let screamerPulse = 0;
  let reinforceTriggered = false;

  let usedTokens = 0;
  for (let i = 0; i < enemies.length; i++) {
    const e = enemies[i];
    if (e.active && e.state !== 'destroyed' && e.hasAttackToken) usedTokens++;
  }

  for (let i = 0; i < enemies.length; i++) {
    const e = enemies[i];
    if (!e.active) continue;
    const cfg = ENEMY_SPECS[e.type];

    if (e.hitFlashTimer > 0) e.hitFlashTimer = Math.max(0, e.hitFlashTimer - dt);
    if (e.shieldFlashTimer > 0) e.shieldFlashTimer = Math.max(0, e.shieldFlashTimer - dt);
    if (e.scannedTimer > 0) e.scannedTimer = Math.max(0, e.scannedTimer - dt);
    if (e.attackCooldown > 0) e.attackCooldown = Math.max(0, e.attackCooldown - dt);
    if (e.specialCooldown > 0) e.specialCooldown = Math.max(0, e.specialCooldown - dt);
    if (e.empTimer > 0) e.empTimer = Math.max(0, e.empTimer - dt);
    e.staggerAccum = Math.max(0, e.staggerAccum - dt * 10);

    if (e.state === 'destroyed') {
      e.destroyTimer = Math.min(1, e.destroyTimer + dt * 2.1);
      e.hasAttackToken = false;
      continue;
    }

    // Wraith optical camo visibility dynamics
    if (cfg.camo) {
      const targetAlpha =
        e.scannedTimer > 0 || e.empTimer > 0 || e.hitFlashTimer > 0 || e.windupTimer > 0 || e.burstRemaining > 0
          ? 0.96
          : e.state === 'pursue'
            ? 0.32
            : 0.2;
      e.camoAlpha += (targetAlpha - e.camoAlpha) * Math.min(1, dt * 6);
    }

    e.stateTimer += dt;
    e.bobPhase += dt * (Math.hypot(e.vx, e.vz) * 1.6 + 1.2);

    // 1. Visual detection
    const dx = playerPos.x - e.x;
    const dz = playerPos.z - e.z;
    const distToPlayer = Math.hypot(dx, dz);
    const fwdX = Math.sin(e.yaw);
    const fwdZ = Math.cos(e.yaw);
    const dotFov = distToPlayer > 0.01 ? (dx / distToPlayer) * fwdX + (dz / distToPlayer) * fwdZ : 1;
    const effectiveSight = cfg.sightRange * sightMult * (playerCrouching ? 0.78 : 1.0);

    let canSeePlayer = false;
    if (distToPlayer < effectiveSight && (dotFov >= cfg.sightFovCos || distToPlayer < 4.8)) {
      const eyeFrom = { x: e.x, y: e.y + cfg.height * 0.78, z: e.z };
      const eyeTo = { x: playerPos.x, y: playerPos.y + (playerCrouching ? 0.9 : 1.4), z: playerPos.z };
      canSeePlayer = hasLineOfSight(eyeFrom, eyeTo, colliders);
    }

    if (canSeePlayer) {
      e.alertness = Math.min(1, e.alertness + dt * (distToPlayer < 12 ? 3.5 : 1.9));
      e.confidence = Math.min(1, e.confidence + dt * 2.2);
      e.lastSeenPos = { ...playerPos };
      e.lastSeenTime = now;
    } else {
      e.alertness = Math.max(0, e.alertness - dt * 0.22);
      e.confidence = Math.max(0, e.confidence - dt * 0.14);
    }

    // 2. Acoustic perception with material attenuation
    const heard = findPerceivedSound(e, bus, now, colliders, waterVolumes, hearingMult);
    if (heard && e.state !== 'stunned') {
      e.lastSoundId = heard.id;
      const isDecoy = heard.source === 'decoy';
      if (
        isDecoy ||
        e.state === 'patrol' ||
        e.state === 'search' ||
        (e.state === 'investigate' && heard.intensity >= 0.7)
      ) {
        e.investigatePos = { x: heard.x, y: heard.y, z: heard.z };
        e.alertness = Math.max(e.alertness, isDecoy ? 0.45 : 0.35);
        e.confidence = Math.max(e.confidence, heard.source === 'alarm' ? 0.85 : 0.42);
        if (isDecoy && (e.state === 'pursue' || e.state === 'engage' || e.state === 'reposition')) {
          if (!canSeePlayer || distToPlayer > 7.5) {
            e.state = 'investigate';
            e.stateTimer = 0;
            e.hasAttackToken = false;
            e.windupTimer = 0;
            e.burstRemaining = 0;
          }
        } else if (e.state === 'patrol' || e.state === 'search') {
          e.state = 'investigate';
          e.stateTimer = 0;
        }
      }
    }

    // 3. Support unit squad comms (Overseer / Bosses) — blocked by Signal Jammer!
    if (
      cfg.support &&
      !jammerActive &&
      e.empTimer <= 0 &&
      (e.state === 'engage' || e.state === 'pursue') &&
      e.specialCooldown <= 0
    ) {
      e.specialCooldown = cfg.isBoss ? 8.5 : 10.5;
      // Alert nearby allies to last known position
      for (let j = 0; j < enemies.length; j++) {
        if (j === i) continue;
        const ally = enemies[j];
        if (!ally.active || ally.state === 'destroyed' || ally.state === 'stunned') continue;
        if (Math.hypot(ally.x - e.x, ally.z - e.z) < 28 && e.lastSeenPos) {
          ally.investigatePos = { ...e.lastSeenPos };
          ally.alertness = Math.max(ally.alertness, 0.75);
          if (ally.state === 'patrol' || ally.state === 'search') {
            ally.state = 'investigate';
            ally.stateTimer = 0;
          }
        }
      }
      if (!e.reinforceCalled && (e.type === 'overseer' || (cfg.isBoss && e.bossPhase >= 2))) {
        e.reinforceCalled = true;
        reinforceTriggered = true;
      }
    }

    // 4. Screamer / Guardian acoustic disruption pulse
    if (
      cfg.disruptor &&
      e.empTimer <= 0 &&
      canSeePlayer &&
      distToPlayer < (cfg.isBoss ? 26 : 19) &&
      e.specialCooldown <= 0 &&
      e.state === 'engage'
    ) {
      e.specialCooldown = cfg.isBoss ? 9.5 : 7.8;
      screamerPulse = Math.max(screamerPulse, Math.max(0.45, 1 - distToPlayer / 26));
    }

    // 5. State machine movement intent
    let moveGoalX: number | null = null;
    let moveGoalZ: number | null = null;
    let desiredSpeed = cfg.moveSpeed * (cfg.isBoss ? 1 + (e.bossPhase - 1) * 0.16 : 1);

    switch (e.state) {
      case 'stunned': {
        e.vx *= 0.8;
        e.vz *= 0.8;
        if (e.empTimer <= 0) {
          e.state = canSeePlayer ? 'engage' : 'search';
          e.stateTimer = 0;
        }
        break;
      }

      case 'stagger': {
        e.vx *= 0.85;
        e.vz *= 0.85;
        if (e.stateTimer >= cfg.staggerDuration) {
          e.state = canSeePlayer ? 'engage' : 'search';
          e.stateTimer = 0;
        }
        break;
      }

      case 'retreat': {
        const awayLen = Math.max(0.1, distToPlayer);
        moveGoalX = e.x - (dx / awayLen) * 6.5;
        moveGoalZ = e.z - (dz / awayLen) * 6.5;
        desiredSpeed = cfg.pursueSpeed * 0.95;
        e.targetYaw = Math.atan2(dx, dz);
        if (e.stateTimer > 1.8 || distToPlayer > 17) {
          e.state = canSeePlayer ? 'engage' : 'search';
          e.stateTimer = 0;
        }
        break;
      }

      case 'patrol': {
        if (canSeePlayer && e.alertness >= 0.45) {
          e.state = 'detect';
          e.stateTimer = 0;
          e.targetYaw = Math.atan2(dx, dz);
          break;
        }
        if (e.patrolIds.length > 0) {
          const wpId = e.patrolIds[e.patrolIndex % e.patrolIds.length];
          const wp = waypointMap.get(wpId);
          if (wp) {
            const dWp = Math.hypot(wp.x - e.x, wp.z - e.z);
            if (dWp < 1.35) {
              e.patrolIndex = (e.patrolIndex + 1) % e.patrolIds.length;
            } else {
              moveGoalX = wp.x;
              moveGoalZ = wp.z;
              desiredSpeed = cfg.moveSpeed * 0.72;
            }
          }
        }
        break;
      }

      case 'investigate': {
        if (canSeePlayer && e.alertness >= 0.52) {
          e.state = 'detect';
          e.stateTimer = 0;
          break;
        }
        if (e.investigatePos) {
          const dInv = Math.hypot(e.investigatePos.x - e.x, e.investigatePos.z - e.z);
          if (dInv > 2.2 && e.stateTimer < 7.5) {
            moveGoalX = e.investigatePos.x;
            moveGoalZ = e.investigatePos.z;
            desiredSpeed = cfg.moveSpeed * 1.02;
          } else {
            e.state = 'search';
            e.stateTimer = 0;
          }
        } else {
          e.state = 'search';
          e.stateTimer = 0;
        }
        break;
      }

      case 'search': {
        if (canSeePlayer) {
          e.state = 'detect';
          e.stateTimer = 0;
          break;
        }
        e.targetYaw = e.yaw + Math.sin(e.stateTimer * 2.1) * 0.9;
        if (e.stateTimer > 4.2) {
          e.state = 'patrol';
          e.stateTimer = 0;
          e.investigatePos = null;
        }
        break;
      }

      case 'detect': {
        e.targetYaw = Math.atan2(dx, dz);
        if (e.stateTimer > 0.35) {
          e.state = canSeePlayer && distToPlayer <= cfg.preferredRangeMax ? 'engage' : 'pursue';
          e.stateTimer = 0;
        }
        break;
      }

      case 'pursue': {
        if (canSeePlayer && distToPlayer <= cfg.preferredRangeMax && distToPlayer >= cfg.preferredRangeMin * 0.65) {
          e.state = 'engage';
          e.stateTimer = 0;
          break;
        }
        if (!canSeePlayer && now - e.lastSeenTime > 5.8) {
          e.state = 'search';
          e.stateTimer = 0;
          e.hasAttackToken = false;
          break;
        }
        const goal = canSeePlayer ? playerPos : e.lastSeenPos;
        if (goal) {
          moveGoalX = goal.x;
          moveGoalZ = goal.z;
          desiredSpeed = cfg.pursueSpeed * (cfg.isBoss ? 1 + (e.bossPhase - 1) * 0.14 : 1);
          if ((e.type === 'lurker' || e.type === 'wraith') && distToPlayer < 17) {
            const perpX = -dz / Math.max(1, distToPlayer);
            const perpZ = dx / Math.max(1, distToPlayer);
            moveGoalX += perpX * e.strafeDir * 4.1;
            moveGoalZ += perpZ * e.strafeDir * 4.1;
          }
        }
        break;
      }

      case 'engage': {
        e.targetYaw = Math.atan2(dx, dz);
        if (!canSeePlayer) {
          e.hasAttackToken = false;
          e.windupTimer = 0;
          e.burstRemaining = 0;
          e.state = 'pursue';
          e.stateTimer = 0;
          break;
        }

        if (distToPlayer > cfg.preferredRangeMax + 4.5) {
          e.hasAttackToken = false;
          e.state = 'pursue';
          e.stateTimer = 0;
          break;
        }

        if (e.type === 'bulwark' || cfg.isBoss) {
          if (distToPlayer > cfg.preferredRangeMin + 1.5) {
            moveGoalX = playerPos.x;
            moveGoalZ = playerPos.z;
            desiredSpeed = cfg.moveSpeed * (cfg.isBoss ? 0.72 + (e.bossPhase - 1) * 0.14 : 0.65);
          }
        } else if (e.type === 'lurker' || e.type === 'wraith') {
          const perpX = -dz / Math.max(1, distToPlayer);
          const perpZ = dx / Math.max(1, distToPlayer);
          moveGoalX = e.x + perpX * e.strafeDir * 3.8;
          moveGoalZ = e.z + perpZ * e.strafeDir * 3.8;
          desiredSpeed = cfg.pursueSpeed * 0.85;
          if (e.stateTimer > 2.0) {
            e.strafeDir *= -1;
            e.state = 'reposition';
            e.stateTimer = 0;
          }
        } else {
          e.repositionTimer -= dt;
          if (e.repositionTimer <= 0 && e.burstRemaining === 0 && e.windupTimer === 0) {
            e.repositionTimer = 3.2 + Math.random() * 1.8;
            e.strafeDir *= -1;
            e.state = 'reposition';
            e.stateTimer = 0;
          }
        }

        const phaseAttackScale = cfg.isBoss ? 1 - (e.bossPhase - 1) * 0.18 : 1;
        if (e.attackCooldown <= 0 && e.burstRemaining === 0 && e.windupTimer === 0) {
          if (e.hasAttackToken || usedTokens < maxAttackTokens || cfg.isBoss) {
            if (!e.hasAttackToken && !cfg.isBoss) {
              e.hasAttackToken = true;
              usedTokens++;
            }
            e.windupTimer = cfg.windupTime * phaseAttackScale;
          }
        }

        if (e.windupTimer > 0) {
          e.windupTimer -= dt;
          if (e.windupTimer <= 0) {
            e.windupTimer = 0;
            e.burstRemaining = cfg.burstCount + (cfg.isBoss && e.bossPhase === 3 ? 2 : 0);
            e.burstTimer = 0;
          }
        }

        if (e.burstRemaining > 0) {
          e.burstTimer -= dt;
          if (e.burstTimer <= 0) {
            e.burstRemaining--;
            e.burstTimer = cfg.burstSpacing * phaseAttackScale;
            const hitChance =
              e.type === 'lurker' || e.type === 'wraith'
                ? 0.72
                : Math.max(0.28, 0.78 - distToPlayer * 0.017);
            const hitPlayer = Math.random() < hitChance;
            attacks.push({
              enemyId: e.id,
              enemyType: e.type,
              from: { x: e.x + fwdX * 0.55, y: e.y + cfg.height * 0.72, z: e.z + fwdZ * 0.55 },
              to: {
                x: playerPos.x + (hitPlayer ? 0 : (Math.random() - 0.5) * 1.4),
                y: playerPos.y + 1.25 + (hitPlayer ? 0 : (Math.random() - 0.5) * 0.7),
                z: playerPos.z + (hitPlayer ? 0 : (Math.random() - 0.5) * 1.4),
              },
              damage: Math.max(1, Math.round(cfg.attackDamage * dmgMult * (cfg.isBoss ? 1 + (e.bossPhase - 1) * 0.12 : 1))),
              hitPlayer,
            });
            if (e.burstRemaining === 0) {
              e.attackCooldown = cfg.attackInterval * phaseAttackScale * (0.85 + Math.random() * 0.3);
              e.hasAttackToken = false;
            }
          }
        }
        break;
      }

      case 'reposition': {
        const perpX = -dz / Math.max(1, distToPlayer);
        const perpZ = dx / Math.max(1, distToPlayer);
        moveGoalX = e.x + perpX * e.strafeDir * 4.5;
        moveGoalZ = e.z + perpZ * e.strafeDir * 4.5;
        desiredSpeed = e.type === 'lurker' || e.type === 'wraith' ? cfg.pursueSpeed * 0.92 : cfg.moveSpeed * 1.05;
        e.targetYaw = Math.atan2(dx, dz);
        if (e.stateTimer > (e.type === 'lurker' ? 0.9 : 1.25)) {
          e.state = canSeePlayer ? 'engage' : 'pursue';
          e.stateTimer = 0;
        }
        break;
      }
    }

    // Apply steering + separation
    if (moveGoalX !== null && moveGoalZ !== null) {
      let mx = moveGoalX - e.x;
      let mz = moveGoalZ - e.z;
      const md = Math.hypot(mx, mz);
      if (md > 0.2) {
        mx /= md;
        mz /= md;
      } else {
        mx = 0;
        mz = 0;
      }
      for (let j = 0; j < enemies.length; j++) {
        if (j === i) continue;
        const o = enemies[j];
        if (!o.active || o.state === 'destroyed') continue;
        const sx = e.x - o.x;
        const sz = e.z - o.z;
        const sd = Math.hypot(sx, sz);
        const minSep = cfg.radius + ENEMY_SPECS[o.type].radius + 0.65;
        if (sd > 0.01 && sd < minSep) {
          const push = (minSep - sd) / minSep;
          mx += (sx / sd) * push * 1.4;
          mz += (sz / sd) * push * 1.4;
        }
      }
      const norm = Math.hypot(mx, mz);
      if (norm > 0.01) {
        mx /= norm;
        mz /= norm;
      }
      e.vx = mx * desiredSpeed;
      e.vz = mz * desiredSpeed;
      if (e.state !== 'engage' && e.state !== 'detect' && e.state !== 'reposition' && e.state !== 'search') {
        e.targetYaw = Math.atan2(e.vx, e.vz);
      }
    } else {
      e.vx *= Math.max(0, 1 - dt * 10);
      e.vz *= Math.max(0, 1 - dt * 10);
    }

    const turnRate = e.type === 'bulwark' ? 2.1 : cfg.isBoss ? 2.5 : e.type === 'lurker' || e.type === 'wraith' ? 7.5 : 5.2;
    e.yaw = normalizeAngle(lerpAngle(e.yaw, e.targetYaw, Math.min(1, dt * turnRate)));

    const moved = moveActorWithCollisions(
      e.x,
      e.y,
      e.z,
      e.vx,
      0,
      e.vz,
      cfg.radius,
      cfg.height,
      dt,
      14,
      0.45,
      colliders
    );
    e.x = moved.x;
    e.y = moved.y;
    e.z = moved.z;

    if (moved.hitWall && (e.state === 'reposition' || e.state === 'pursue')) {
      e.strafeDir *= -1;
    }
  }

  return { attacks, screamerPulse, reinforceTriggered };
}

export function getHighestAlert(enemies: EnemyActor[]): 'clear' | 'investigate' | 'combat' {
  let alert: 'clear' | 'investigate' | 'combat' = 'clear';
  for (let i = 0; i < enemies.length; i++) {
    const e = enemies[i];
    if (!e.active || e.state === 'destroyed') continue;
    if (
      e.state === 'engage' ||
      e.state === 'pursue' ||
      e.state === 'detect' ||
      e.state === 'reposition' ||
      e.state === 'retreat' ||
      e.state === 'stagger'
    ) {
      return 'combat';
    }
    if (e.state === 'investigate' || e.state === 'search') {
      alert = 'investigate';
    }
  }
  return alert;
}
