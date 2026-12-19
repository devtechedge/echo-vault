import { hasLineOfSight, moveActorWithCollisions } from './physics';
import {
  AABB,
  ENEMY_SPECS,
  EnemyActor,
  EnemySpawnSpec,
  SoundEvent,
  Vec3,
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
  timestamp: number
): SoundEvent {
  const ev: SoundEvent = {
    id: bus.nextId++,
    x,
    y,
    z,
    radius,
    intensity,
    source,
    timestamp,
  };
  bus.events.push(ev);
  if (bus.events.length > 32) {
    bus.events.shift();
  }
  return ev;
}

export function createEnemyFromSpawn(spec: EnemySpawnSpec): EnemyActor {
  const cfg = ENEMY_SPECS[spec.type];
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
    hp: cfg.maxHp,
    maxHp: cfg.maxHp,
    state: 'patrol',
    stateTimer: 0,
    patrolIds: [...spec.patrolIds],
    patrolIndex: 0,
    currentWaypointId: spec.patrolIds[0] ?? null,
    targetPos: null,
    investigatePos: null,
    alertness: 0,
    lastSeenPos: null,
    lastSeenTime: -999,
    attackCooldown: 0.75 + Math.random() * 0.7,
    windupTimer: 0,
    burstRemaining: 0,
    burstTimer: 0,
    hitFlashTimer: 0,
    shieldFlashTimer: 0,
    staggerAccum: 0,
    destroyTimer: 0,
    scannedTimer: 0,
    hasAttackToken: false,
    active: spec.wave !== 'final',
    strafeDir: Math.random() < 0.5 ? -1 : 1,
    repositionTimer: 1.5,
    bobPhase: Math.random() * Math.PI * 2,
    lastSoundId: 0,
  };
}

/**
 * Evaluate directional damage against an enemy, respecting Bulwark frontal shield
 * and rear capacitor weak point multipliers.
 */
export function evaluateEnemyHit(
  enemy: EnemyActor,
  shotDirX: number,
  shotDirZ: number,
  hitY: number,
  baseDamage: number,
  weakPointMultiplier: number
): { damage: number; kind: 'hit' | 'crit' | 'shield' } {
  const cfg = ENEMY_SPECS[enemy.type];
  const fwdX = Math.sin(enemy.yaw);
  const fwdZ = Math.cos(enemy.yaw);

  // Vector from enemy toward shooter = -shotDir
  const len = Math.hypot(shotDirX, shotDirZ) || 1;
  const toShooterX = -shotDirX / len;
  const toShooterZ = -shotDirZ / len;
  const dot = fwdX * toShooterX + fwdZ * toShooterZ;

  // Bulwark frontal energy shield blocks frontal shots unless hitting high exposed crest
  if (cfg.hasFrontalShield && dot > cfg.shieldArcCos && hitY < enemy.y + cfg.height * 0.86) {
    return { damage: Math.round(baseDamage * 0.18), kind: 'shield' };
  }

  // Headshot / optic / rear capacitor weak-point check
  const isRearCrit = cfg.hasFrontalShield && dot < -0.35 && hitY >= enemy.y + 0.85 && hitY <= enemy.y + 2.05;
  const isHeadCrit = !cfg.hasFrontalShield && hitY >= enemy.y + cfg.height * 0.72;
  if (isRearCrit || isHeadCrit) {
    return { damage: Math.round(baseDamage * weakPointMultiplier), kind: 'crit' };
  }

  return { damage: baseDamage, kind: 'hit' };
}

export function applyDamageToEnemy(
  enemy: EnemyActor,
  damage: number,
  now: number,
  attackerPos: Vec3
): { killed: boolean; staggered: boolean } {
  if (enemy.state === 'destroyed' || !enemy.active) {
    return { killed: false, staggered: false };
  }
  const cfg = ENEMY_SPECS[enemy.type];
  enemy.hp = Math.max(0, enemy.hp - damage);
  enemy.hitFlashTimer = 0.085;
  enemy.staggerAccum += damage;

  if (enemy.hp <= 0) {
    enemy.state = 'destroyed';
    enemy.stateTimer = 0;
    enemy.destroyTimer = 0;
    enemy.hasAttackToken = false;
    enemy.vx = 0;
    enemy.vz = 0;
    return { killed: true, staggered: false };
  }

  // Getting shot immediately snaps awareness to attacker
  enemy.alertness = 1;
  enemy.lastSeenPos = { ...attackerPos };
  enemy.lastSeenTime = now;
  enemy.investigatePos = { ...attackerPos };

  if (enemy.staggerAccum >= cfg.staggerThreshold) {
    enemy.staggerAccum = 0;
    enemy.state = 'stagger';
    enemy.stateTimer = cfg.staggerDuration;
    enemy.windupTimer = 0;
    enemy.burstRemaining = 0;
    enemy.hasAttackToken = false;
    return { killed: false, staggered: true };
  }

  if (enemy.state === 'patrol' || enemy.state === 'investigate' || enemy.state === 'search') {
    enemy.state = 'detect';
    enemy.stateTimer = 0.25;
  }
  return { killed: false, staggered: false };
}

export function findPerceivedSound(
  enemy: EnemyActor,
  bus: SoundBus,
  now: number
): SoundEvent | null {
  const cfg = ENEMY_SPECS[enemy.type];
  let best: SoundEvent | null = null;
  let bestScore = 0;

  for (let i = bus.events.length - 1; i >= 0; i--) {
    const ev = bus.events[i];
    if (ev.id <= enemy.lastSoundId) continue;
    if (now - ev.timestamp > 2.2) continue;
    const dist = Math.hypot(ev.x - enemy.x, ev.z - enemy.z);
    const effectiveRadius = ev.radius * cfg.hearingMultiplier * ev.intensity;
    if (dist > effectiveRadius) continue;

    // Decoys have magnetic acoustic priority when audible
    const priorityBoost = ev.source === 'decoy' ? 2.4 : 1.0;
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
  maxAttackTokens = 3
): EnemyAttackEvent[] {
  const attackEvents: EnemyAttackEvent[] = [];

  // Count currently held attack tokens
  let usedTokens = 0;
  for (let i = 0; i < enemies.length; i++) {
    const e = enemies[i];
    if (e.active && e.state !== 'destroyed' && e.hasAttackToken) {
      usedTokens++;
    }
  }

  for (let i = 0; i < enemies.length; i++) {
    const e = enemies[i];
    if (!e.active) continue;
    const cfg = ENEMY_SPECS[e.type];

    if (e.hitFlashTimer > 0) e.hitFlashTimer = Math.max(0, e.hitFlashTimer - dt);
    if (e.shieldFlashTimer > 0) e.shieldFlashTimer = Math.max(0, e.shieldFlashTimer - dt);
    if (e.scannedTimer > 0) e.scannedTimer = Math.max(0, e.scannedTimer - dt);
    if (e.attackCooldown > 0) e.attackCooldown = Math.max(0, e.attackCooldown - dt);
    e.staggerAccum = Math.max(0, e.staggerAccum - dt * 10);

    if (e.state === 'destroyed') {
      e.destroyTimer = Math.min(1, e.destroyTimer + dt * 2.1);
      e.hasAttackToken = false;
      continue;
    }

    e.stateTimer += dt;
    e.bobPhase += dt * (Math.hypot(e.vx, e.vz) * 1.6 + 1.2);

    // 1. Visual detection check
    const dx = playerPos.x - e.x;
    const dy = playerPos.y + (playerCrouching ? 0.9 : 1.35) - (e.y + cfg.height * 0.78);
    const dz = playerPos.z - e.z;
    const distToPlayer = Math.hypot(dx, dz);
    const fwdX = Math.sin(e.yaw);
    const fwdZ = Math.cos(e.yaw);
    const dotFov = distToPlayer > 0.01 ? (dx / distToPlayer) * fwdX + (dz / distToPlayer) * fwdZ : 1;
    const effectiveSight = playerCrouching ? cfg.sightRange * 0.78 : cfg.sightRange;

    let canSeePlayer = false;
    if (distToPlayer < effectiveSight && (dotFov >= cfg.sightFovCos || distToPlayer < 4.5)) {
      const eyeFrom = { x: e.x, y: e.y + cfg.height * 0.78, z: e.z };
      const eyeTo = { x: playerPos.x, y: playerPos.y + (playerCrouching ? 0.9 : 1.4), z: playerPos.z };
      canSeePlayer = hasLineOfSight(eyeFrom, eyeTo, colliders);
    }

    if (canSeePlayer) {
      e.alertness = Math.min(1, e.alertness + dt * (distToPlayer < 12 ? 3.5 : 1.9));
      e.lastSeenPos = { ...playerPos };
      e.lastSeenTime = now;
    } else {
      e.alertness = Math.max(0, e.alertness - dt * 0.25);
    }

    // 2. Acoustic perception check
    const heard = findPerceivedSound(e, bus, now);
    if (heard) {
      e.lastSoundId = heard.id;
      const isDecoy = heard.source === 'decoy';
      // Decoys can lure even investigating/pursuing units momentarily!
      if (
        isDecoy ||
        e.state === 'patrol' ||
        e.state === 'search' ||
        (e.state === 'investigate' && heard.intensity >= 0.7)
      ) {
        e.investigatePos = { x: heard.x, y: heard.y, z: heard.z };
        e.alertness = Math.max(e.alertness, isDecoy ? 0.42 : 0.35);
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

    // 3. Explicit State Machine Transitions & Movement Intent
    let moveGoalX: number | null = null;
    let moveGoalZ: number | null = null;
    let desiredSpeed = cfg.moveSpeed;

    switch (e.state) {
      case 'stagger': {
        e.vx *= 0.85;
        e.vz *= 0.85;
        if (e.stateTimer >= cfg.staggerDuration) {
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
            if (dWp < 1.3) {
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
        if (canSeePlayer && e.alertness >= 0.55) {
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
        // Sweep head/torso left and right searching for origin of sound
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
        if (!canSeePlayer && now - e.lastSeenTime > 5.5) {
          e.state = 'search';
          e.stateTimer = 0;
          e.hasAttackToken = false;
          break;
        }
        const goal = canSeePlayer ? playerPos : e.lastSeenPos;
        if (goal) {
          moveGoalX = goal.x;
          moveGoalZ = goal.z;
          desiredSpeed = cfg.pursueSpeed;
          // Lurkers weave laterally while closing in to flank!
          if (e.type === 'lurker' && distToPlayer < 16) {
            const perpX = -dz / Math.max(1, distToPlayer);
            const perpZ = dx / Math.max(1, distToPlayer);
            moveGoalX += perpX * e.strafeDir * 3.8;
            moveGoalZ += perpZ * e.strafeDir * 3.8;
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

        // Maintain class preferred distance
        if (distToPlayer > cfg.preferredRangeMax + 4) {
          e.hasAttackToken = false;
          e.state = 'pursue';
          e.stateTimer = 0;
          break;
        }

        if (e.type === 'bulwark') {
          // Bulwark advances inexorably keeping its shield facing the player
          if (distToPlayer > cfg.preferredRangeMin + 1.5) {
            moveGoalX = playerPos.x;
            moveGoalZ = playerPos.z;
            desiredSpeed = cfg.moveSpeed * 0.65;
          }
        } else if (e.type === 'lurker') {
          // Lurker circles fast around the player at close range
          const perpX = -dz / Math.max(1, distToPlayer);
          const perpZ = dx / Math.max(1, distToPlayer);
          moveGoalX = e.x + perpX * e.strafeDir * 3.5;
          moveGoalZ = e.z + perpZ * e.strafeDir * 3.5;
          desiredSpeed = cfg.pursueSpeed * 0.85;
          if (e.stateTimer > 2.2) {
            e.strafeDir *= -1;
            e.state = 'reposition';
            e.stateTimer = 0;
          }
        } else {
          // Sentinel periodically repositions laterally between bursts
          e.repositionTimer -= dt;
          if (e.repositionTimer <= 0 && e.burstRemaining === 0 && e.windupTimer === 0) {
            e.repositionTimer = 3.2 + Math.random() * 1.8;
            e.strafeDir *= -1;
            e.state = 'reposition';
            e.stateTimer = 0;
          }
        }

        // Crowd Attack Token Pool + Telegraph Windup + Burst Fire
        if (e.attackCooldown <= 0 && e.burstRemaining === 0 && e.windupTimer === 0) {
          if (e.hasAttackToken || usedTokens < maxAttackTokens) {
            if (!e.hasAttackToken) {
              e.hasAttackToken = true;
              usedTokens++;
            }
            e.windupTimer = cfg.windupTime;
          }
        }

        if (e.windupTimer > 0) {
          e.windupTimer -= dt;
          if (e.windupTimer <= 0) {
            e.windupTimer = 0;
            e.burstRemaining = cfg.burstCount;
            e.burstTimer = 0;
          }
        }

        if (e.burstRemaining > 0) {
          e.burstTimer -= dt;
          if (e.burstTimer <= 0) {
            e.burstRemaining--;
            e.burstTimer = cfg.burstSpacing;
            // Accuracy scales slightly with range and player movement/crouch
            const hitChance = e.type === 'lurker' ? 0.72 : Math.max(0.28, 0.76 - distToPlayer * 0.018);
            const hitPlayer = Math.random() < hitChance;
            attackEvents.push({
              enemyId: e.id,
              enemyType: e.type,
              from: { x: e.x + fwdX * 0.5, y: e.y + cfg.height * 0.72, z: e.z + fwdZ * 0.5 },
              to: {
                x: playerPos.x + (hitPlayer ? 0 : (Math.random() - 0.5) * 1.4),
                y: playerPos.y + 1.25 + (hitPlayer ? 0 : (Math.random() - 0.5) * 0.7),
                z: playerPos.z + (hitPlayer ? 0 : (Math.random() - 0.5) * 1.4),
              },
              damage: cfg.attackDamage,
              hitPlayer,
            });
            if (e.burstRemaining === 0) {
              e.attackCooldown = cfg.attackInterval * (0.85 + Math.random() * 0.3);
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
        desiredSpeed = e.type === 'lurker' ? cfg.pursueSpeed * 0.92 : cfg.moveSpeed * 1.05;
        e.targetYaw = Math.atan2(dx, dz);
        if (e.stateTimer > (e.type === 'lurker' ? 0.9 : 1.25)) {
          e.state = canSeePlayer ? 'engage' : 'pursue';
          e.stateTimer = 0;
        }
        break;
      }
    }

    // Apply steering + lightweight separation between enemies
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
      // Separation force so bots never stack inside each other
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

    // Smooth rotation toward target yaw (Bulwark turns deliberately slower so flanking feels great!)
    const turnRate = e.type === 'bulwark' ? 2.1 : e.type === 'lurker' ? 7.5 : 5.2;
    e.yaw = normalizeAngle(lerpAngle(e.yaw, e.targetYaw, Math.min(1, dt * turnRate)));

    // Move against level colliders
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

  return attackEvents;
}

export function getHighestAlert(enemies: EnemyActor[]): 'clear' | 'investigate' | 'combat' {
  let alert: 'clear' | 'investigate' | 'combat' = 'clear';
  for (let i = 0; i < enemies.length; i++) {
    const e = enemies[i];
    if (!e.active || e.state === 'destroyed') continue;
    if (e.state === 'engage' || e.state === 'pursue' || e.state === 'detect' || e.state === 'reposition' || e.state === 'stagger') {
      return 'combat';
    }
    if (e.state === 'investigate' || e.state === 'search') {
      alert = 'investigate';
    }
  }
  return alert;
}
