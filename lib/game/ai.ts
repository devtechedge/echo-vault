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
