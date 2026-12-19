export type GamePhase = 'title' | 'playing' | 'paused' | 'victory' | 'defeat';

export type QualityProfile = 'high' | 'medium' | 'low';

export type WeaponId = 'kestrel' | 'arc9';

export type EnemyType = 'sentinel' | 'lurker' | 'bulwark';

export type EnemyState =
  | 'patrol'
  | 'investigate'
  | 'search'
  | 'detect'
  | 'pursue'
  | 'engage'
  | 'reposition'
  | 'stagger'
  | 'destroyed';

export type ZoneId = 'intake' | 'archive' | 'reactor';

export type SurfaceTag =
  | 'concrete'
  | 'steel'
  | 'copper'
  | 'baffle'
  | 'glass'
  | 'hazard'
  | 'vault'
  | 'floor'
  | 'grate'
  | 'console'
  | 'extraction'
  | 'pillar';

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface AABB {
  id: string;
  minX: number;
  minY: number;
  minZ: number;
  maxX: number;
  maxY: number;
  maxZ: number;
  solid: boolean;
  vaultable?: boolean;
  tag: SurfaceTag;
  zone: ZoneId;
  blocksLos?: boolean;
}

export interface Waypoint {
  id: string;
  x: number;
  y: number;
  z: number;
  zone: ZoneId;
  neighbors: string[];
}

export interface LightFixtureSpec {
  x: number;
  y: number;
  z: number;
  color: string;
  intensity: number;
  zone: ZoneId;
  kind: 'amber' | 'cyan' | 'red' | 'mint' | 'overhead';
  range?: number;
  isPointLight?: boolean;
  hasShaft?: boolean;
}

export interface PickupSpec {
  id: string;
  kind: 'ammo' | 'health' | 'decoy';
  x: number;
  y: number;
  z: number;
  zone: ZoneId;
  amount: number;
}

export interface CoreSpec {
  id: string;
  index: 1 | 2 | 3;
  label: string;
  x: number;
  y: number;
  z: number;
  zone: ZoneId;
}

export interface EnemySpawnSpec {
  id: string;
  type: EnemyType;
  x: number;
  y: number;
  z: number;
  yaw: number;
  zone: ZoneId;
  patrolIds: string[];
  wave?: 'initial' | 'final';
}

export interface WeaponSpec {
  id: WeaponId;
  name: string;
  role: string;
  damage: number;
  weakPointMultiplier: number;
  fireInterval: number; // seconds
  magSize: number;
  startReserve: number;
  maxReserve: number;
  reloadTime: number;
  baseSpread: number; // radians
  adsSpread: number;
  moveSpreadBonus: number;
  recoilPitch: number;
  recoilYaw: number;
  recoilKickZ: number;
  adsFovDelta: number;
  soundRadius: number;
  soundIntensity: number;
  range: number;
  automatic: boolean;
  muzzleColor: string;
}

export interface EnemySpec {
  type: EnemyType;
  name: string;
  maxHp: number;
  moveSpeed: number;
  pursueSpeed: number;
  radius: number;
  height: number;
  preferredRangeMin: number;
  preferredRangeMax: number;
  sightRange: number;
  sightFovCos: number;
  hearingMultiplier: number;
  attackDamage: number;
  attackInterval: number;
  burstCount: number;
  burstSpacing: number;
  windupTime: number;
  staggerThreshold: number;
  staggerDuration: number;
  scoreValue: number;
  hasFrontalShield: boolean;
  shieldArcCos: number;
}

export interface SoundEvent {
  id: number;
  x: number;
  y: number;
  z: number;
  radius: number;
  intensity: number; // 0..1+
  source: 'player_fire' | 'player_step' | 'player_sprint' | 'player_vault' | 'decoy' | 'impact' | 'door';
  timestamp: number;
}

export interface EnemyActor {
  id: string;
  type: EnemyType;
  zone: ZoneId;
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  yaw: number;
  targetYaw: number;
  hp: number;
  maxHp: number;
  state: EnemyState;
  stateTimer: number;
  patrolIds: string[];
  patrolIndex: number;
  currentWaypointId: string | null;
  targetPos: Vec3 | null;
  investigatePos: Vec3 | null;
  alertness: number; // 0..1
  lastSeenPos: Vec3 | null;
  lastSeenTime: number;
  attackCooldown: number;
  windupTimer: number;
  burstRemaining: number;
  burstTimer: number;
  hitFlashTimer: number;
  shieldFlashTimer: number;
  staggerAccum: number;
  destroyTimer: number; // 0..1 dissolve/topple progress
  scannedTimer: number; // Echo scanner reveal
  hasAttackToken: boolean;
  active: boolean;
  strafeDir: number;
  repositionTimer: number;
  bobPhase: number;
  lastSoundId: number;
}

export interface DecoyEntity {
  id: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  landed: boolean;
  life: number;
  pulseTimer: number;
}

export interface GameSettings {
  sensitivity: number; // 0.3..2.5
  fov: number; // 65..95
  aimAssist: number; // 0..1
  gyroEnabled: boolean;
  gyroSensitivity: number; // 0.2..2.5
  hapticsEnabled: boolean;
  muted: boolean;
  volume: number; // 0..1
  leftHanded: boolean;
  buttonScale: number; // 0.75..1.3
  touchMode: 'auto' | 'always' | 'off';
  quality: QualityProfile;
  invertY: boolean;
}

export interface BestScoreRecord {
  score: number;
  timeSeconds: number;
  accuracy: number;
  rank: string;
  cores: number;
  kills: number;
}

export interface ProjectedMarker {
  id: string;
  kind: 'objective' | 'core' | 'enemy' | 'extraction' | 'decoy';
  label: string;
  screenX: number; // 0..1
  screenY: number; // 0..1
  distance: number;
  enemyType?: EnemyType;
  enemyState?: EnemyState;
  hpRatio?: number;
  onScreen: boolean;
}

export interface MissionSnapshot {
  stepIndex: number;
  objectiveTitle: string;
  objectiveDetail: string;
  zone: ZoneId;
  zoneName: string;
  coresCollected: number;
  totalCores: number;
  extractionUnlocked: boolean;
  finalWaveActive: boolean;
  finalWaveRemaining: number;
  bulwarkDefeated: boolean;
  initialWaveCleared: boolean;
}

export interface HudSnapshot {
  phase: GamePhase;
  hp: number;
  maxHp: number;
  damageGhostHp: number;
  weaponId: WeaponId;
  ammo: number;
  magSize: number;
  reserve: number;
  reloading: boolean;
  reloadProgress: number;
  ads: boolean;
  crouching: boolean;
  sprinting: boolean;
  canInteract: boolean;
  interactLabel: string;
  canVault: boolean;
  spreadPx: number;
  hitmarkerKind: 'none' | 'hit' | 'crit' | 'kill' | 'shield';
  hitmarkerSeq: number;
  damageFlash: number;
  damageDirAngle: number | null; // radians relative to player forward
  scannerCooldown: number;
  scannerMaxCooldown: number;
  scannerActive: number;
  decoys: number;
  maxDecoys: number;
  decoyCooldown: number;
  decoyActiveCount: number;
  noiseLevel: number; // 0..1 player sound emission
  highestAlert: 'clear' | 'investigate' | 'combat';
  mission: MissionSnapshot;
  elapsedSeconds: number;
  score: number;
  kills: number;
  shotsFired: number;
  shotsHit: number;
  damageTaken: number;
  eventNotice: string | null;
  playerX: number;
  playerZ: number;
  playerYaw: number;
  markers: ProjectedMarker[];
  pointerLocked: boolean;
  minimapEnemies: Array<{ x: number; z: number; type: EnemyType; state: EnemyState; scanned: boolean }>;
  minimapCores: Array<{ x: number; z: number; collected: boolean }>;
  minimapDecoys: Array<{ x: number; z: number }>;
  extractionPos: { x: number; z: number };
  fpsEstimate: number;
  outcome: {
    won: boolean;
    score: number;
    timeSeconds: number;
    accuracy: number;
    coresCollected: number;
    kills: number;
    damageTaken: number;
    rank: string;
    isNewBest: boolean;
  } | null;
}

export const WEAPON_SPECS: Record<WeaponId, WeaponSpec> = {
  kestrel: {
    id: 'kestrel',
    name: 'Kestrel Pulse',
    role: 'Auto Carbine · Mid-Range',
    damage: 24,
    weakPointMultiplier: 1.9,
    fireInterval: 0.115,
    magSize: 28,
    startReserve: 140,
    maxReserve: 224,
    reloadTime: 1.45,
    baseSpread: 0.016,
    adsSpread: 0.004,
    moveSpreadBonus: 0.014,
    recoilPitch: 0.016,
    recoilYaw: 0.007,
    recoilKickZ: 0.048,
    adsFovDelta: -18,
    soundRadius: 28,
    soundIntensity: 0.95,
    range: 95,
    automatic: true,
    muzzleColor: '#22d3ee',
  },
  arc9: {
    id: 'arc9',
    name: 'Arc-9 Sidearm',
    role: 'Sidearm · Fast Handling',
    damage: 34,
    weakPointMultiplier: 2.15,
    fireInterval: 0.21,
    magSize: 12,
    startReserve: 72,
    maxReserve: 120,
    reloadTime: 1.0,
    baseSpread: 0.013,
    adsSpread: 0.003,
    moveSpreadBonus: 0.009,
    recoilPitch: 0.022,
    recoilYaw: 0.006,
    recoilKickZ: 0.055,
    adsFovDelta: -12,
    soundRadius: 20,
    soundIntensity: 0.72,
    range: 75,
    automatic: false,
    muzzleColor: '#f59e0b',
  },
};

export const ENEMY_SPECS: Record<EnemyType, EnemySpec> = {
  sentinel: {
    type: 'sentinel',
    name: 'Sentinel',
    maxHp: 95,
    moveSpeed: 2.5,
    pursueSpeed: 3.6,
    radius: 0.55,
    height: 1.95,
    preferredRangeMin: 9,
    preferredRangeMax: 20,
    sightRange: 30,
    sightFovCos: Math.cos(Math.PI * 0.42),
    hearingMultiplier: 1.0,
    attackDamage: 8,
    attackInterval: 2.0,
    burstCount: 3,
    burstSpacing: 0.16,
    windupTime: 0.42,
    staggerThreshold: 42,
    staggerDuration: 0.55,
    scoreValue: 250,
    hasFrontalShield: false,
    shieldArcCos: 1,
  },
  lurker: {
    type: 'lurker',
    name: 'Lurker',
    maxHp: 72,
    moveSpeed: 4.3,
    pursueSpeed: 5.9,
    radius: 0.5,
    height: 1.4,
    preferredRangeMin: 3.2,
    preferredRangeMax: 8.0,
    sightRange: 26,
    sightFovCos: Math.cos(Math.PI * 0.5),
    hearingMultiplier: 1.25,
    attackDamage: 11,
    attackInterval: 1.35,
    burstCount: 1,
    burstSpacing: 0.1,
    windupTime: 0.34,
    staggerThreshold: 26,
    staggerDuration: 0.45,
    scoreValue: 320,
    hasFrontalShield: false,
    shieldArcCos: 1,
  },
  bulwark: {
    type: 'bulwark',
    name: 'Bulwark',
    maxHp: 260,
    moveSpeed: 1.85,
    pursueSpeed: 2.6,
    radius: 0.88,
    height: 2.45,
    preferredRangeMin: 6,
    preferredRangeMax: 15,
    sightRange: 32,
    sightFovCos: Math.cos(Math.PI * 0.38),
    hearingMultiplier: 0.9,
    attackDamage: 14,
    attackInterval: 2.6,
    burstCount: 4,
    burstSpacing: 0.18,
    windupTime: 0.62,
    staggerThreshold: 80,
    staggerDuration: 0.9,
    scoreValue: 750,
    hasFrontalShield: true,
    shieldArcCos: Math.cos(Math.PI * 0.36), // frontal ~130 deg shield arc
  },
};

export const DEFAULT_SETTINGS: GameSettings = {
  sensitivity: 1.0,
  fov: 76,
  aimAssist: 0.55,
  gyroEnabled: false,
  gyroSensitivity: 1.0,
  hapticsEnabled: true,
  muted: false,
  volume: 0.72,
  leftHanded: false,
  buttonScale: 1.0,
  touchMode: 'auto',
  quality: 'high',
  invertY: false,
};

export const PLAYER_CONSTANTS = {
  radius: 0.42,
  standHeight: 1.78,
  crouchHeight: 1.15,
  eyeStand: 1.62,
  eyeCrouch: 0.98,
  walkSpeed: 5.4,
  sprintSpeed: 8.6,
  crouchSpeed: 3.1,
  jumpVelocity: 6.4,
  gravity: 17.5,
  stepHeight: 0.52,
  coyoteTime: 0.11,
  jumpBufferTime: 0.12,
  maxHp: 100,
  scannerCooldown: 9.0,
  scannerDuration: 6.0,
  scannerRadius: 38,
  decoyCooldown: 3.5,
  maxDecoys: 3,
  decoyRadius: 30,
  decoyLife: 8.5,
};

export function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

export function normalizeAngle(rad: number): number {
  let a = rad;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export function lerpAngle(a: number, b: number, t: number): number {
  const diff = normalizeAngle(b - a);
  return a + diff * t;
}

/** Wraps an angular delta in degrees to the shortest signed path in [-180, 180]. */
export function wrapAngleDegrees(delta: number): number {
  if (!Number.isFinite(delta)) return 0;
  let d = ((delta + 180) % 360 + 360) % 360 - 180;
  if (d === -180 && delta > 0) d = 180;
  return d;
}

function finiteClamp(value: unknown, fallback: number, min: number, max: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return clamp(value, min, max);
}

/** Safely validates and clamps untrusted persisted settings JSON. */
export function sanitizeSettings(raw: unknown): GameSettings {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_SETTINGS };
  const s = raw as Partial<Record<keyof GameSettings, unknown>>;
  const touchMode =
    s.touchMode === 'auto' || s.touchMode === 'always' || s.touchMode === 'off'
      ? s.touchMode
      : DEFAULT_SETTINGS.touchMode;
  const quality =
    s.quality === 'low' || s.quality === 'medium' || s.quality === 'high'
      ? s.quality
      : DEFAULT_SETTINGS.quality;

  return {
    sensitivity: finiteClamp(s.sensitivity, DEFAULT_SETTINGS.sensitivity, 0.3, 2.5),
    fov: Math.round(finiteClamp(s.fov, DEFAULT_SETTINGS.fov, 65, 95)),
    aimAssist: finiteClamp(s.aimAssist, DEFAULT_SETTINGS.aimAssist, 0, 1),
    gyroEnabled: typeof s.gyroEnabled === 'boolean' ? s.gyroEnabled : DEFAULT_SETTINGS.gyroEnabled,
    gyroSensitivity: finiteClamp(s.gyroSensitivity, DEFAULT_SETTINGS.gyroSensitivity, 0.2, 2.5),
    hapticsEnabled:
      typeof s.hapticsEnabled === 'boolean' ? s.hapticsEnabled : DEFAULT_SETTINGS.hapticsEnabled,
    muted: typeof s.muted === 'boolean' ? s.muted : DEFAULT_SETTINGS.muted,
    volume: finiteClamp(s.volume, DEFAULT_SETTINGS.volume, 0, 1),
    leftHanded: typeof s.leftHanded === 'boolean' ? s.leftHanded : DEFAULT_SETTINGS.leftHanded,
    buttonScale: finiteClamp(s.buttonScale, DEFAULT_SETTINGS.buttonScale, 0.75, 1.3),
    touchMode,
    quality,
    invertY: typeof s.invertY === 'boolean' ? s.invertY : DEFAULT_SETTINGS.invertY,
  };
}

const VALID_RANKS = new Set(['S', 'A', 'B', 'B-', 'C']);

/** Safely validates untrusted persisted best score JSON. */
export function normalizeBestScore(raw: unknown): BestScoreRecord | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Partial<Record<keyof BestScoreRecord, unknown>>;
  if (typeof r.score !== 'number' || !Number.isFinite(r.score) || r.score < 0) return null;
  if (typeof r.timeSeconds !== 'number' || !Number.isFinite(r.timeSeconds) || r.timeSeconds < 0) {
    return null;
  }
  if (typeof r.accuracy !== 'number' || !Number.isFinite(r.accuracy)) return null;
  if (typeof r.cores !== 'number' || !Number.isFinite(r.cores)) return null;
  if (typeof r.kills !== 'number' || !Number.isFinite(r.kills)) return null;
  const rank = typeof r.rank === 'string' && VALID_RANKS.has(r.rank) ? r.rank : 'C';

  return {
    score: Math.round(r.score),
    timeSeconds: Math.max(0, Math.round(r.timeSeconds)),
    accuracy: Math.round(clamp(r.accuracy, 0, 100)),
    rank,
    cores: Math.round(clamp(r.cores, 0, 3)),
    kills: Math.max(0, Math.round(r.kills)),
  };
}

