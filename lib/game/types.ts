export type GamePhase = 'title' | 'hub' | 'playing' | 'paused' | 'victory' | 'defeat' | 'campaign_complete';

export type QualityProfile = 'high' | 'medium' | 'low';

export type OperationId = 'op1' | 'op2' | 'op3' | 'op4';

export type DifficultyId = 'recon' | 'standard' | 'veteran' | 'nightmare';

export type WeaponId = 'kestrel' | 'arc9' | 'morrow12' | 'vesper' | 'hush' | 'bastion';

export type AttachmentSlot = 'muzzle' | 'mag' | 'optic' | 'core';

export type AttachmentId =
  | 'none'
  | 'suppressor'
  | 'compensator'
  | 'ext_mag'
  | 'fast_mag'
  | 'reflex_optic'
  | 'precision_optic'
  | 'overcharge_core'
  | 'cryo_core';

export type GadgetId = 'decoy' | 'emp_mine' | 'jammer' | 'resonance_charge';

export type EnemyType =
  | 'sentinel'
  | 'lurker'
  | 'bulwark'
  | 'wraith'
  | 'screamer'
  | 'overseer'
  | 'warden'
  | 'guardian';

export type EnemyState =
  | 'patrol'
  | 'investigate'
  | 'search'
  | 'detect'
  | 'pursue'
  | 'engage'
  | 'reposition'
  | 'retreat'
  | 'stagger'
  | 'stunned'
  | 'destroyed';

export type ZoneId = 'intake' | 'archive' | 'reactor' | 'zone1' | 'zone2' | 'zone3';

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
  | 'pillar'
  | 'water_wall'
  | 'obsidian'
  | 'cathedral'
  | 'door';

export type SoundFrequency = 'low' | 'mid' | 'high' | 'emp';

export type SoundSource =
  | 'player_fire'
  | 'player_step'
  | 'player_sprint'
  | 'player_vault'
  | 'player_splash'
  | 'decoy'
  | 'emp_mine'
  | 'jammer'
  | 'resonance_charge'
  | 'impact'
  | 'door'
  | 'enemy_down'
  | 'screamer'
  | 'alarm'
  | 'hazard';

export type HitRegion = 'torso' | 'head' | 'rear_capacitor' | 'shoulder_armor' | 'shield' | 'boss_core';

export type ObjectiveKind =
  | 'eliminate'
  | 'retrieve'
  | 'defend'
  | 'disable'
  | 'activate'
  | 'investigate'
  | 'survive'
  | 'extract'
  | 'defeat_boss';

export type InteractableKind =
  | 'core'
  | 'terminal'
  | 'power_generator'
  | 'water_valve'
  | 'electric_hazard'
  | 'laser_switch'
  | 'weapon_cache'
  | 'intel_log'
  | 'choice_purge'
  | 'choice_contain';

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
  doorId?: string;
}

export interface WaterVolume {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  surfaceY: number;
  depth: number;
  drainable?: boolean;
  electrifiable?: boolean;
}

export interface LaserGateSpec {
  id: string;
  x1: number;
  x2: number;
  z: number;
  yMin: number;
  yMax: number;
  switchId: string;
  active: boolean;
}

export interface HologramDecoySpec {
  id: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
}

export interface InteractableSpec {
  id: string;
  kind: InteractableKind;
  label: string;
  x: number;
  y: number;
  z: number;
  zone: ZoneId;
  optional?: boolean;
  intelId?: string;
  targetDoorId?: string;
  rewardCredits?: number;
  rewardSalvage?: number;
  completed?: boolean;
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
  kind: 'amber' | 'cyan' | 'red' | 'mint' | 'overhead' | 'blue' | 'violet';
  range?: number;
  isPointLight?: boolean;
  hasShaft?: boolean;
}

export interface PickupSpec {
  id: string;
  kind: 'ammo' | 'health' | 'armor' | 'decoy';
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
  wave?: 'initial' | 'final' | 'reinforce';
}

export interface WeaponSpec {
  id: WeaponId;
  name: string;
  shortName: string;
  role: string;
  fireMode: 'AUTO' | 'SEMI' | 'BURST' | 'EMP';
  damage: number;
  pellets: number;
  weakPointMultiplier: number;
  armorPiercing: number; // 0..1 fraction bypassing armor reduction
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
  switchTime: number;
  moveSpeedMult: number;
  soundRadius: number;
  soundIntensity: number;
  range: number;
  automatic: boolean;
  empDuration: number; // seconds of mechanical disruption on hit
  muzzleColor: string;
  unlockCostSalvage: number;
  unlockCostCredits: number;
  description: string;
}

export interface AttachmentSpec {
  id: AttachmentId;
  slot: AttachmentSlot;
  name: string;
  description: string;
  costSalvage: number;
  damageMult?: number;
  spreadMult?: number;
  adsSpreadMult?: number;
  recoilMult?: number;
  reloadMult?: number;
  magMult?: number;
  soundRadiusMult?: number;
  soundIntensityMult?: number;
  adsFovBonus?: number;
  empBonus?: number;
}

export interface GadgetSpec {
  id: GadgetId;
  name: string;
  shortLabel: string;
  description: string;
  startCharges: number;
  maxCharges: number;
  cooldown: number;
  radius: number;
  duration: number;
  costSalvage: number;
}

export interface EnemySpec {
  type: EnemyType;
  name: string;
  maxHp: number;
  armor: number; // 0..0.6 flat mitigation on torso hits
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
  salvageValue: number;
  hasFrontalShield: boolean;
  shieldArcCos: number;
  isBoss?: boolean;
  camo?: boolean;
  disruptor?: boolean;
  support?: boolean;
}

export interface DifficultySpec {
  id: DifficultyId;
  name: string;
  description: string;
  enemyDamageMult: number;
  enemySightMult: number;
  enemyHearingMult: number;
  enemyHpMult: number;
  maxAttackTokens: number;
  resourceMult: number;
  scoreMult: number;
}

export interface SoundEvent {
  id: number;
  x: number;
  y: number;
  z: number;
  radius: number;
  intensity: number; // 0..2
  frequency: SoundFrequency;
  source: SoundSource;
  duration: number;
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
  confidence: number; // 0..1 how sure enemy is of player origin
  lastSeenPos: Vec3 | null;
  lastSeenTime: number;
  attackCooldown: number;
  windupTimer: number;
  burstRemaining: number;
  burstTimer: number;
  hitFlashTimer: number;
  shieldFlashTimer: number;
  staggerAccum: number;
  empTimer: number;
  destroyTimer: number;
  scannedTimer: number;
  camoAlpha: number; // 0.15..1 for Wraith
  bossPhase: 1 | 2 | 3;
  specialCooldown: number;
  reinforceCalled: boolean;
  hasAttackToken: boolean;
  active: boolean;
  strafeDir: number;
  repositionTimer: number;
  bobPhase: number;
  lastSoundId: number;
}

export interface DeployedGadgetEntity {
  id: number;
  kind: GadgetId;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  landed: boolean;
  life: number;
  maxLife: number;
  pulseTimer: number;
  triggered: boolean;
}

export type DecoyEntity = DeployedGadgetEntity;

export interface GameSettings {
  sensitivity: number; // 0.3..2.5 (horizontal)
  verticalSensitivity: number; // 0.3..2.5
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
  showMinimap: boolean;
  showPerfStats: boolean;
}

export interface BestScoreRecord {
  score: number;
  timeSeconds: number;
  accuracy: number;
  rank: string;
  cores: number;
  kills: number;
}

export interface OperationRecord {
  completed: boolean;
  bestScore: number;
  bestRank: string;
  bestTimeSeconds: number;
  bestAccuracy: number;
  optionalDone: number;
  intelFound: number;
  difficulty: DifficultyId;
}

export interface SkillLevels {
  combat_handling: number; // 0..3 recoil & reload
  combat_precision: number; // 0..3 weakpoint & damage
  combat_reserve: number; // 0..3 mag/reserve
  survival_hull: number; // 0..3 max HP & armor
  survival_mobility: number; // 0..3 sprint/water speed
  survival_regen: number; // 0..3 armor recharge / pickup value
  tactical_scanner: number; // 0..3 radius & cooldown
  tactical_stealth: number; // 0..3 reduced step/fire noise
  tactical_gadgets: number; // 0..3 extra charges & faster cooldown
}

export interface WeaponLoadoutConfig {
  muzzle: AttachmentId;
  mag: AttachmentId;
  optic: AttachmentId;
  core: AttachmentId;
}

export interface PlayerProfile {
  version: number;
  salvage: number;
  credits: number;
  xp: number;
  level: number;
  unlockedWeapons: WeaponId[];
  unlockedAttachments: AttachmentId[];
  unlockedGadgets: GadgetId[];
  unlockedOps: OperationId[];
  showcaseUnlockAll: boolean;
  primaryWeapon: WeaponId;
  secondaryWeapon: WeaponId;
  equippedGadgets: [GadgetId, GadgetId];
  weaponConfigs: Record<WeaponId, WeaponLoadoutConfig>;
  skills: SkillLevels;
  opRecords: Partial<Record<OperationId, OperationRecord>>;
  intelIds: string[];
  difficulty: DifficultyId;
  choirChoice: 'purge' | 'contain' | null;
  legacyBestScore: BestScoreRecord | null;
}

export interface ProjectedMarker {
  id: string;
  kind: 'objective' | 'core' | 'enemy' | 'extraction' | 'decoy' | 'interactable' | 'boss';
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
  operationId: OperationId;
  operationCode: string;
  operationName: string;
  stepIndex: number;
  objectiveKind: ObjectiveKind;
  objectiveTitle: string;
  objectiveDetail: string;
  optionalTitle: string | null;
  optionalDone: number;
  optionalTotal: number;
  zone: ZoneId;
  zoneName: string;
  coresCollected: number;
  totalCores: number;
  extractionUnlocked: boolean;
  finalWaveActive: boolean;
  finalWaveRemaining: number;
  bulwarkDefeated: boolean;
  initialWaveCleared: boolean;
  waterDrained: boolean;
  powerRestored: boolean;
  lasersDisabled: boolean;
  alarmTriggered: boolean;
  jammerActiveTimer: number;
  bossName: string | null;
  bossHp: number;
  bossMaxHp: number;
  bossPhase: 1 | 2 | 3;
}

export interface HudSnapshot {
  phase: GamePhase;
  hp: number;
  maxHp: number;
  armor: number;
  maxArmor: number;
  damageGhostHp: number;
  weaponId: WeaponId;
  weaponFireMode: string;
  primaryWeapon: WeaponId;
  secondaryWeapon: WeaponId;
  ammo: number;
  magSize: number;
  reserve: number;
  reloading: boolean;
  reloadProgress: number;
  ads: boolean;
  crouching: boolean;
  sprinting: boolean;
  inWater: boolean;
  screamerDisrupt: number; // 0..1 HUD distortion
  canInteract: boolean;
  interactLabel: string;
  canVault: boolean;
  spreadPx: number;
  hitmarkerKind: 'none' | 'hit' | 'crit' | 'kill' | 'shield' | 'emp';
  hitmarkerRegion: HitRegion | null;
  hitmarkerSeq: number;
  damageFlash: number;
  damageDirAngle: number | null;
  scannerCooldown: number;
  scannerMaxCooldown: number;
  scannerActive: number;
  gadgetSlots: Array<{
    id: GadgetId;
    label: string;
    charges: number;
    maxCharges: number;
    cooldown: number;
  }>;
  decoys: number;
  maxDecoys: number;
  decoyCooldown: number;
  decoyActiveCount: number;
  noiseLevel: number;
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
  minimapDecoys: Array<{ x: number; z: number; kind: GadgetId }>;
  minimapInteractables: Array<{ x: number; z: number; kind: InteractableKind; completed: boolean }>;
  extractionPos: { x: number; z: number };
  fpsEstimate: number;
  frameTimeMs: number;
  drawCalls: number;
  activeEnemiesCount: number;
  pooledParticlesActive: number;
  outcome: {
    won: boolean;
    operationId: OperationId;
    operationName: string;
    difficulty: DifficultyId;
    score: number;
    timeSeconds: number;
    accuracy: number;
    coresCollected: number;
    kills: number;
    damageTaken: number;
    rank: string;
    isNewBest: boolean;
    salvageEarned: number;
    creditsEarned: number;
    xpEarned: number;
    leveledUp: boolean;
    intelUnlocked: string[];
    optionalDone: number;
    nextOpId: OperationId | null;
    choirChoice: 'purge' | 'contain' | null;
  } | null;
}

export const ENEMY_SPECS: Record<EnemyType, EnemySpec> = {
  sentinel: {
    type: 'sentinel',
    name: 'Sentinel',
    maxHp: 95,
    armor: 0.1,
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
    salvageValue: 18,
    hasFrontalShield: false,
    shieldArcCos: 1,
  },
  lurker: {
    type: 'lurker',
    name: 'Lurker',
    maxHp: 72,
    armor: 0,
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
    salvageValue: 22,
    hasFrontalShield: false,
    shieldArcCos: 1,
  },
  bulwark: {
    type: 'bulwark',
    name: 'Bulwark',
    maxHp: 260,
    armor: 0.35,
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
    salvageValue: 55,
    hasFrontalShield: true,
    shieldArcCos: Math.cos(Math.PI * 0.36),
  },
  wraith: {
    type: 'wraith',
    name: 'Wraith',
    maxHp: 110,
    armor: 0.05,
    moveSpeed: 4.5,
    pursueSpeed: 6.2,
    radius: 0.52,
    height: 1.85,
    preferredRangeMin: 6,
    preferredRangeMax: 18,
    sightRange: 34,
    sightFovCos: Math.cos(Math.PI * 0.45),
    hearingMultiplier: 1.35,
    attackDamage: 12,
    attackInterval: 1.75,
    burstCount: 2,
    burstSpacing: 0.14,
    windupTime: 0.46,
    staggerThreshold: 34,
    staggerDuration: 0.65,
    scoreValue: 480,
    salvageValue: 38,
    hasFrontalShield: false,
    shieldArcCos: 1,
    camo: true,
  },
  screamer: {
    type: 'screamer',
    name: 'Screamer',
    maxHp: 90,
    armor: 0.08,
    moveSpeed: 3.1,
    pursueSpeed: 4.1,
    radius: 0.56,
    height: 1.8,
    preferredRangeMin: 8,
    preferredRangeMax: 19,
    sightRange: 32,
    sightFovCos: Math.cos(Math.PI * 0.48),
    hearingMultiplier: 1.5,
    attackDamage: 7,
    attackInterval: 2.8,
    burstCount: 2,
    burstSpacing: 0.22,
    windupTime: 0.55,
    staggerThreshold: 32,
    staggerDuration: 0.7,
    scoreValue: 420,
    salvageValue: 32,
    hasFrontalShield: false,
    shieldArcCos: 1,
    disruptor: true,
  },
  overseer: {
    type: 'overseer',
    name: 'Overseer',
    maxHp: 145,
    armor: 0.2,
    moveSpeed: 2.2,
    pursueSpeed: 3.0,
    radius: 0.62,
    height: 2.3,
    preferredRangeMin: 12,
    preferredRangeMax: 24,
    sightRange: 38,
    sightFovCos: Math.cos(Math.PI * 0.55),
    hearingMultiplier: 1.4,
    attackDamage: 9,
    attackInterval: 2.3,
    burstCount: 2,
    burstSpacing: 0.2,
    windupTime: 0.5,
    staggerThreshold: 48,
    staggerDuration: 0.65,
    scoreValue: 600,
    salvageValue: 45,
    hasFrontalShield: false,
    shieldArcCos: 1,
    support: true,
  },
  warden: {
    type: 'warden',
    name: 'WARDEN-09',
    maxHp: 900,
    armor: 0.3,
    moveSpeed: 2.3,
    pursueSpeed: 3.4,
    radius: 1.15,
    height: 2.95,
    preferredRangeMin: 8,
    preferredRangeMax: 20,
    sightRange: 44,
    sightFovCos: Math.cos(Math.PI * 0.6),
    hearingMultiplier: 1.2,
    attackDamage: 14,
    attackInterval: 2.2,
    burstCount: 4,
    burstSpacing: 0.16,
    windupTime: 0.65,
    staggerThreshold: 140,
    staggerDuration: 1.15,
    scoreValue: 2200,
    salvageValue: 180,
    hasFrontalShield: true,
    shieldArcCos: Math.cos(Math.PI * 0.32),
    isBoss: true,
    support: true,
  },
  guardian: {
    type: 'guardian',
    name: 'Resonance Guardian',
    maxHp: 1350,
    armor: 0.25,
    moveSpeed: 2.0,
    pursueSpeed: 2.8,
    radius: 1.45,
    height: 3.8,
    preferredRangeMin: 10,
    preferredRangeMax: 26,
    sightRange: 52,
    sightFovCos: Math.cos(Math.PI * 0.8),
    hearingMultiplier: 1.5,
    attackDamage: 16,
    attackInterval: 2.0,
    burstCount: 5,
    burstSpacing: 0.14,
    windupTime: 0.72,
    staggerThreshold: 190,
    staggerDuration: 1.35,
    scoreValue: 3800,
    salvageValue: 300,
    hasFrontalShield: true,
    shieldArcCos: Math.cos(Math.PI * 0.28),
    isBoss: true,
    disruptor: true,
    support: true,
  },
};

export const WEAPON_SPECS: Record<WeaponId, WeaponSpec> = {
  kestrel: {
    id: 'kestrel',
    name: 'Kestrel Pulse',
    shortName: 'KESTREL',
    role: 'Auto Carbine · Mid-Range',
    fireMode: 'AUTO',
    damage: 24,
    pellets: 1,
    weakPointMultiplier: 1.9,
    armorPiercing: 0.2,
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
    switchTime: 0.28,
    moveSpeedMult: 1.0,
    soundRadius: 28,
    soundIntensity: 0.95,
    range: 95,
    automatic: true,
    empDuration: 0,
    muzzleColor: '#22d3ee',
    unlockCostSalvage: 0,
    unlockCostCredits: 0,
    description: 'Balanced automatic energy carbine with holographic reflex sight.',
  },
  arc9: {
    id: 'arc9',
    name: 'Arc-9 Sidearm',
    shortName: 'ARC-9',
    role: 'Sidearm · High Crit',
    fireMode: 'SEMI',
    damage: 34,
    pellets: 1,
    weakPointMultiplier: 2.15,
    armorPiercing: 0.35,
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
    switchTime: 0.18,
    moveSpeedMult: 1.06,
    soundRadius: 20,
    soundIntensity: 0.72,
    range: 75,
    automatic: false,
    empDuration: 0,
    muzzleColor: '#f59e0b',
    unlockCostSalvage: 0,
    unlockCostCredits: 0,
    description: 'Snappy secondary pistol tuned for precise optic and capacitor strikes.',
  },
  morrow12: {
    id: 'morrow12',
    name: 'Morrow-12 Shotgun',
    shortName: 'MORROW-12',
    role: 'Shotgun · Close Quarters',
    fireMode: 'SEMI',
    damage: 16,
    pellets: 6,
    weakPointMultiplier: 1.45,
    armorPiercing: 0.15,
    fireInterval: 0.62,
    magSize: 6,
    startReserve: 30,
    maxReserve: 54,
    reloadTime: 2.05,
    baseSpread: 0.075,
    adsSpread: 0.048,
    moveSpreadBonus: 0.015,
    recoilPitch: 0.048,
    recoilYaw: 0.016,
    recoilKickZ: 0.088,
    adsFovDelta: -10,
    switchTime: 0.34,
    moveSpeedMult: 0.94,
    soundRadius: 38,
    soundIntensity: 1.25,
    range: 28,
    automatic: false,
    empDuration: 0,
    muzzleColor: '#fb923c',
    unlockCostSalvage: 65,
    unlockCostCredits: 40,
    description: 'Six-pellet breach shotgun that shreds Lurkers and staggers heavy armor.',
  },
  vesper: {
    id: 'vesper',
    name: 'Vesper Marksman',
    shortName: 'VESPER',
    role: 'Precision DMR · Long Range',
    fireMode: 'SEMI',
    damage: 58,
    pellets: 1,
    weakPointMultiplier: 2.65,
    armorPiercing: 0.6,
    fireInterval: 0.44,
    magSize: 10,
    startReserve: 50,
    maxReserve: 80,
    reloadTime: 1.75,
    baseSpread: 0.022,
    adsSpread: 0.0012,
    moveSpreadBonus: 0.02,
    recoilPitch: 0.036,
    recoilYaw: 0.004,
    recoilKickZ: 0.068,
    adsFovDelta: -30,
    switchTime: 0.32,
    moveSpeedMult: 0.95,
    soundRadius: 34,
    soundIntensity: 1.1,
    range: 125,
    automatic: false,
    empDuration: 0,
    muzzleColor: '#a5f3fc',
    unlockCostSalvage: 90,
    unlockCostCredits: 60,
    description: 'High-velocity rail marksman rifle built for surgical long-range elimination.',
  },
  hush: {
    id: 'hush',
    name: 'Hush Compact SMG',
    shortName: 'HUSH SMG',
    role: 'SMG · Stealth & Mobility',
    fireMode: 'AUTO',
    damage: 17,
    pellets: 1,
    weakPointMultiplier: 1.75,
    armorPiercing: 0.1,
    fireInterval: 0.072,
    magSize: 36,
    startReserve: 180,
    maxReserve: 288,
    reloadTime: 1.25,
    baseSpread: 0.026,
    adsSpread: 0.011,
    moveSpreadBonus: 0.008,
    recoilPitch: 0.011,
    recoilYaw: 0.009,
    recoilKickZ: 0.034,
    adsFovDelta: -12,
    switchTime: 0.22,
    moveSpeedMult: 1.09,
    soundRadius: 18,
    soundIntensity: 0.65,
    range: 55,
    automatic: true,
    empDuration: 0,
    muzzleColor: '#6ee7b7',
    unlockCostSalvage: 75,
    unlockCostCredits: 50,
    description: 'Ultra-fast flanking SMG with low acoustic signature and crisp handling.',
  },
  bastion: {
    id: 'bastion',
    name: 'Bastion Arc Launcher',
    shortName: 'BASTION',
    role: 'Heavy EMP · Disruptor',
    fireMode: 'EMP',
    damage: 52,
    pellets: 1,
    weakPointMultiplier: 1.4,
    armorPiercing: 0.85,
    fireInterval: 0.92,
    magSize: 4,
    startReserve: 16,
    maxReserve: 28,
    reloadTime: 2.35,
    baseSpread: 0.014,
    adsSpread: 0.005,
    moveSpreadBonus: 0.01,
    recoilPitch: 0.056,
    recoilYaw: 0.008,
    recoilKickZ: 0.1,
    adsFovDelta: -14,
    switchTime: 0.4,
    moveSpeedMult: 0.88,
    soundRadius: 36,
    soundIntensity: 1.15,
    range: 80,
    automatic: false,
    empDuration: 3.4,
    muzzleColor: '#38bdf8',
    unlockCostSalvage: 120,
    unlockCostCredits: 85,
    description: 'Fires arcing EMP bolts that collapse shields and chain through flooded water.',
  },
};

export const DEFAULT_SETTINGS: GameSettings = {
  sensitivity: 1.0,
  verticalSensitivity: 1.0,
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
  showMinimap: true,
  showPerfStats: false,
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
  maxArmor: 50,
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
    verticalSensitivity: finiteClamp(
      s.verticalSensitivity,
      DEFAULT_SETTINGS.verticalSensitivity,
      0.3,
      2.5
    ),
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
    showMinimap: typeof s.showMinimap === 'boolean' ? s.showMinimap : DEFAULT_SETTINGS.showMinimap,
    showPerfStats:
      typeof s.showPerfStats === 'boolean' ? s.showPerfStats : DEFAULT_SETTINGS.showPerfStats,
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
