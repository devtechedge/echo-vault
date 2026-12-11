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
