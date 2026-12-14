import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  applyDamageToEnemy,
  createEnemyFromSpawn,
  createSoundBus,
  emitSoundEvent,
  evaluateEnemyHit,
  getHighestAlert,
  stepEnemies,
} from './ai';
import { GameAudio } from './audio';
import {
  DIFFICULTY_MAP,
  GADGET_MAP,
  OPERATION_MAP,
  WEAPON_LIST,
  computeEffectiveWeaponStats,
} from './campaignData';
import { buildLevelGeometry, BuiltLevel } from './levelBuilder';
import { buildLevelData, getZoneAt, LevelDefinition } from './levelData';
import {
  calculateFinalScore,
  calculateMissionRewards,
  computeMissionSnapshot,
  saveBestScore,
} from './mission';
import {
  buildCorePedestal,
  buildDecoyMesh,
  buildEnemyRig,
  buildPickupMesh,
  buildWeaponRig,
  EnemyRig,
  WeaponRig,
} from './models';
import {
  canStandUpAt,
  findVaultTarget,
  getGroundHeightAt,
  moveActorWithCollisions,
  raycastWorld,
  rayIntersectsCylinder,
} from './physics';
import { computePlayerStats, createDefaultProfile } from './progression';
import { createMaterialLibrary, MaterialLibrary } from './textures';
import {
  BestScoreRecord,
  DeployedGadgetEntity,
  ENEMY_SPECS,
  EnemyActor,
  GadgetId,
  GamePhase,
  GameSettings,
  HudSnapshot,
  InteractableSpec,
  OperationId,
  PLAYER_CONSTANTS,
  PlayerProfile,
  ProjectedMarker,
  WEAPON_SPECS,
  WeaponId,
  clamp,
  normalizeAngle,
  wrapAngleDegrees,
} from './types';

interface ParticleSlot {
  active: boolean;
  life: number;
  maxLife: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  scale: number;
  color: THREE.Color;
}

interface TracerSlot {
  mesh: THREE.Line;
  mat: THREE.LineBasicMaterial;
  life: number;
}

interface CoreRuntime {
  spec: LevelDefinition['cores'][number];
  collected: boolean;
  group: THREE.Group;
  coreVisual: THREE.Group;
  rings: THREE.Mesh[];
}

interface PickupRuntime {
  spec: LevelDefinition['pickups'][number];
  collected: boolean;
  mesh: THREE.Group;
}

interface GadgetSlotRuntime {
  id: GadgetId;
  charges: number;
  maxCharges: number;
  cooldown: number;
}

export interface EngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onBestScoreUpdate: (record: BestScoreRecord) => void;
  onMissionOutcome?: (outcome: NonNullable<HudSnapshot['outcome']>) => {
    leveledUp: boolean;
    isNewBest: boolean;
    nextOpId: OperationId | null;
  };
  onReady: () => void;
  onContextLostChange?: (lost: boolean) => void;
}

function detectSoftwareGl(): boolean {
  if (typeof document === 'undefined') return false;
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

const _vA = new THREE.Vector3();
const _vB = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _dummy = new THREE.Object3D();
const _colTmp = new THREE.Color();
const _flashCol = new THREE.Color(0xffffff);
const _shieldHitCol = new THREE.Color('#67e8f9');
const _empCol = new THREE.Color('#38bdf8');

export class EchoVaultEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;
  private settings: GameSettings;
  private profile: PlayerProfile;
  private operationId: OperationId = 'op1';
  private readonly isSoftwareGl: boolean;

  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private mats: MaterialLibrary;
  private level: LevelDefinition;
  private builtLevel: BuiltLevel;
  private audio = new GameAudio();

  private weaponRoot = new THREE.Group();
  private weaponRigs: Record<WeaponId, WeaponRig>;
  private activeWeapon: WeaponId = 'kestrel';
  private weaponSwitchTimer = 0;
  private weaponSwitchDuration = 0.28;
  private targetSwitchWeapon: WeaponId | null = null;
  private weaponAmmo: Record<WeaponId, number>;
  private weaponReserve: Record<WeaponId, number>;

  private enemies: EnemyActor[] = [];
  private enemyRigs = new Map<string, EnemyRig>();
  private cores: CoreRuntime[] = [];
  private pickups: PickupRuntime[] = [];
  private interactables: InteractableSpec[] = [];
  private hologramsRevealed = new Set<string>();
  private deployedGadgets: DeployedGadgetEntity[] = [];
  private gadgetMeshes = new Map<number, THREE.Group>();
  private nextGadgetId = 1;
  private soundBus = createSoundBus();

  private particleMesh: THREE.InstancedMesh;
  private particles: ParticleSlot[] = [];
  private particleCursor = 0;
  private tracers: TracerSlot[] = [];

  private scannerWaveMesh: THREE.Mesh;
  private scannerWaveMat: THREE.MeshBasicMaterial;
  private scannerWaveRadius = 0;
  private scannerWaveActive = false;

  // Player state
  private phase: GamePhase = 'title';
  private px = 0;
  private py = 0;
  private pz = -3.2;
  private vy = 0;
  private yaw = 0;
  private pitch = 0;
  private grounded = true;
  private coyoteTimer = 0;
  private jumpBufferTimer = 0;
  private crouching = false;
  private inWater = false;
  private eyeOffsetY = PLAYER_CONSTANTS.eyeStand;
  private walkDist = 0;
  private footstepDist = 0;
  private hp = PLAYER_CONSTANTS.maxHp;
  private maxHp = PLAYER_CONSTANTS.maxHp;
  private armor = PLAYER_CONSTANTS.maxArmor;
  private maxArmor = PLAYER_CONSTANTS.maxArmor;
  private damageGhostHp = PLAYER_CONSTANTS.maxHp;
  private damageFlash = 0;
  private damageDirAngle: number | null = null;
  private damageDirTimer = 0;
  private screamerDisrupt = 0;

  // Vault interpolation
  private vaulting = false;
  private vaultTimer = 0;
  private vaultDuration = 0.34;
  private vaultStart = new THREE.Vector3();
  private vaultEnd = new THREE.Vector3();

  // Combat state
  private fireCooldown = 0;
  private recoilKickZ = 0;
  private recoilPitchOffset = 0;
  private muzzleFlashTimer = 0;
  private reloading = false;
  private reloadTimer = 0;
  private ads = false;
  private adsBlend = 0;
  private triggerPulledThisPress = false;
  private hitstopTimer = 0;
  private trauma = 0;
  private hitmarkerKind: HudSnapshot['hitmarkerKind'] = 'none';
  private hitmarkerRegion: HudSnapshot['hitmarkerRegion'] = null;
  private hitmarkerSeq = 0;
  private noiseLevel = 0;

  // Tools
  private scannerCooldown = 0;
  private scannerActiveTimer = 0;
  private gadgetSlots: [GadgetSlotRuntime, GadgetSlotRuntime];
  private jammerActiveTimer = 0;

  // Mission & progression state
  private coresCollected = new Set<number>();
  private intelUnlockedThisRun: string[] = [];
  private bonusSalvage = 0;
  private bonusCredits = 0;
  private finalWaveActive = false;
  private waterDrained = false;
  private powerRestored = false;
  private lasersDisabled = true;
  private alarmTriggered = false;
  private choirChoice: 'purge' | 'contain' | null = null;
  private lastBossPhase = 1;
  private elapsedSeconds = 0;
  private score = 0;
  private kills = 0;
  private shotsFired = 0;
  private shotsHit = 0;
  private damageTaken = 0;
  private eventNotice: string | null = null;
  private eventNoticeTimer = 0;
  private outcome: HudSnapshot['outcome'] = null;
  private simTime = 0;
  private titleTourTime = 0;

  // Input state
  private keys = new Set<string>();
  private mouseDown = false;
  private pointerLocked = false;
  private touchMoveX = 0;
  private touchMoveY = 0;
  private touchSprint = false;
  private touchFire = false;
  private touchAds = false;
  private gyroLastAlpha: number | null = null;
  private gyroLastBeta: number | null = null;
  private gyroActive = false;
  private modalOpen = false;

  // Loop & perf stats
  private frameId = 0;
  private lastTimestamp = 0;
  private disposed = false;
  private hudEmitTimer = 0;
  private fpsSamples: number[] = [];
  private fpsEstimate = 60;
  private lastFrameMs = 16.6;
  private dynamicScale = 1.0;
  private resizeObserver: ResizeObserver | null = null;
  private contextLost = false;

  constructor(
    container: HTMLElement,
    settings: GameSettings,
    callbacks: EngineCallbacks,
    initialProfile?: PlayerProfile,
    initialOpId: OperationId = 'op1'
  ) {
    this.container = container;
    this.settings = { ...settings };
    this.callbacks = callbacks;
    this.profile = initialProfile ?? createDefaultProfile();
    this.operationId = initialOpId;
    this.isSoftwareGl = detectSoftwareGl();

    this.weaponAmmo = {} as Record<WeaponId, number>;
    this.weaponReserve = {} as Record<WeaponId, number>;
    for (const w of WEAPON_LIST) {
      this.weaponAmmo[w] = WEAPON_SPECS[w].magSize;
      this.weaponReserve[w] = WEAPON_SPECS[w].startReserve;
    }

    this.gadgetSlots = [
      { id: 'decoy', charges: 2, maxCharges: 4, cooldown: 0 },
      { id: 'emp_mine', charges: 2, maxCharges: 3, cooldown: 0 },
    ];

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.renderer.shadowMap.enabled = !this.isSoftwareGl && settings.quality === 'high';
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.applyPixelRatio();

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    this.renderer.setSize(width, height);
    container.appendChild(this.renderer.domElement);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';

    this.scene = new THREE.Scene();
    const opPal = OPERATION_MAP[this.operationId].palette;
    this.scene.background = new THREE.Color(opPal.bgHex);
    this.scene.fog = new THREE.FogExp2(opPal.fogHex, opPal.fogDensity);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(settings.fov, width / Math.max(1, height), 0.08, 190);
    this.camera.rotation.order = 'YXZ';
    this.scene.add(this.camera);

    const hemi = new THREE.HemisphereLight('#92b8d4', '#1d2228', 0.96);
    this.scene.add(hemi);

    const keyDir = new THREE.DirectionalLight('#ffe4b8', 1.25);
    keyDir.position.set(16, 26, 8);
    if (!this.isSoftwareGl && settings.quality === 'high') {
      keyDir.castShadow = true;
      keyDir.shadow.mapSize.set(1024, 1024);
      keyDir.shadow.camera.near = 2;
      keyDir.shadow.camera.far = 90;
      keyDir.shadow.camera.left = -28;
      keyDir.shadow.camera.right = 28;
      keyDir.shadow.camera.top = 28;
      keyDir.shadow.camera.bottom = -28;
      keyDir.shadow.bias = -0.0005;
      keyDir.shadow.normalBias = 0.025;
    }
    this.scene.add(keyDir);

    const rimDir = new THREE.DirectionalLight('#4fc3d7', 0.48);
    rimDir.position.set(-18, 14, -45);
    this.scene.add(rimDir);

    this.mats = createMaterialLibrary(this.renderer, this.isSoftwareGl);
    this.level = buildLevelData(this.operationId);
    this.builtLevel = buildLevelGeometry(this.level, this.mats, settings.quality, this.isSoftwareGl);
    this.scene.add(this.builtLevel.group);

    this.weaponRigs = {
      kestrel: buildWeaponRig('kestrel', this.mats),
      arc9: buildWeaponRig('arc9', this.mats),
      morrow12: buildWeaponRig('morrow12', this.mats),
      vesper: buildWeaponRig('vesper', this.mats),
      hush: buildWeaponRig('hush', this.mats),
      bastion: buildWeaponRig('bastion', this.mats),
    };
    for (const w of WEAPON_LIST) {
      this.weaponRigs[w].group.visible = w === 'kestrel';
      this.weaponRoot.add(this.weaponRigs[w].group);
    }
    this.weaponRoot.position.set(0.22, -0.2, -0.34);
    this.weaponRoot.visible = false;
    this.camera.add(this.weaponRoot);

    const maxParticles = 140;
    const pGeo = new THREE.BoxGeometry(0.09, 0.09, 0.09);
    const pMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.particleMesh = new THREE.InstancedMesh(pGeo, pMat, maxParticles);
    this.particleMesh.frustumCulled = false;
    this.scene.add(this.particleMesh);
    for (let i = 0; i < maxParticles; i++) {
      this.particles.push({
        active: false,
        life: 0,
        maxLife: 0.4,
        x: 0,
        y: -100,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        scale: 0,
        color: new THREE.Color('#f59e0b'),
      });
      _dummy.position.set(0, -100, 0);
      _dummy.scale.set(0, 0, 0);
      _dummy.updateMatrix();
      this.particleMesh.setMatrixAt(i, _dummy.matrix);
    }
    this.particleMesh.instanceMatrix.needsUpdate = true;

    for (let i = 0; i < 16; i++) {
      const geo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(),
        new THREE.Vector3(0, 0, -1),
      ]);
      const mat = new THREE.LineBasicMaterial({ color: '#22d3ee', transparent: true, opacity: 0 });
      const line = new THREE.Line(geo, mat);
      line.visible = false;
      this.scene.add(line);
      this.tracers.push({ mesh: line, mat, life: 0 });
    }

    this.scannerWaveMat = new THREE.MeshBasicMaterial({
      color: '#6ee7b7',
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.scannerWaveMesh = new THREE.Mesh(new THREE.RingGeometry(0.92, 1.0, 48), this.scannerWaveMat);
    this.scannerWaveMesh.rotation.x = -Math.PI / 2;
    this.scannerWaveMesh.visible = false;
    this.scene.add(this.scannerWaveMesh);

    this.initEntities();
    this.audio.configure({
      muted: settings.muted,
      volume: settings.volume,
      hapticsEnabled: settings.hapticsEnabled,
    });

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.setBodyState('title');
    this.callbacks.onReady();
    this.emitHud();
    this.startLoop();
  }

  public setProfile(profile: PlayerProfile) {
    this.profile = profile;
  }

  private getEffectiveWeapon(id: WeaponId) {
    return computeEffectiveWeaponStats(id, this.profile.weaponConfigs[id], this.profile.skills);
  }

  private rebuildLevelForOperation(opId: OperationId) {
    if (this.operationId === opId && this.builtLevel) return;
    this.operationId = opId;
    this.scene.remove(this.builtLevel.group);
    this.builtLevel.dispose();

    const opPal = OPERATION_MAP[opId].palette;
    this.scene.background = new THREE.Color(opPal.bgHex);
    this.scene.fog = new THREE.FogExp2(opPal.fogHex, opPal.fogDensity);

    this.level = buildLevelData(opId);
    this.builtLevel = buildLevelGeometry(this.level, this.mats, this.settings.quality, this.isSoftwareGl);
    this.scene.add(this.builtLevel.group);
  }

  private initEntities() {
    for (const rig of this.enemyRigs.values()) {
      this.scene.remove(rig.group);
      this.disposeObjectGeometries(rig.group);
    }
    this.enemyRigs.clear();
    for (const c of this.cores) {
      this.scene.remove(c.group);
      this.disposeObjectGeometries(c.group);
    }
    this.cores = [];
    for (const p of this.pickups) {
      this.scene.remove(p.mesh);
      this.disposeObjectGeometries(p.mesh);
    }
    this.pickups = [];
    for (const m of this.gadgetMeshes.values()) {
      this.scene.remove(m);
      this.disposeObjectGeometries(m);
    }
    this.gadgetMeshes.clear();
    this.deployedGadgets = [];
    this.soundBus = createSoundBus();
    this.hologramsRevealed.clear();

    // Clone interactables so completed flags reset cleanly per run
    this.interactables = this.level.interactables.map((i) => ({ ...i, completed: false }));
    for (const inter of this.interactables) {
      const m = this.builtLevel.interactableMeshes.get(inter.id);
      if (m) m.visible = true;
    }
    for (const h of this.builtLevel.hologramMeshes) {
      h.group.visible = true;
    }
    for (const lg of this.builtLevel.laserMeshes) {
      lg.group.visible = true;
    }
    for (const w of this.builtLevel.waterMeshes) {
      w.mesh.position.y = w.baseY;
    }
    for (const dm of this.builtLevel.doorMeshes.values()) {
      dm.position.y = 1.8;
    }
    // Re-solidify any previously opened doors
    for (const b of this.level.colliders) {
      if (b.doorId) b.solid = true;
    }

    const diff = DIFFICULTY_MAP[this.profile.difficulty];
    this.enemies = this.level.spawns.map((s) => {
      const e = createEnemyFromSpawn(s, diff);
      const rig = buildEnemyRig(e.type, this.mats);
      rig.group.position.set(e.x, e.y, e.z);
      rig.group.rotation.y = e.yaw;
      rig.group.visible = e.active;
      this.scene.add(rig.group);
      this.enemyRigs.set(e.id, rig);
      return e;
    });

    for (const spec of this.level.cores) {
      const built = buildCorePedestal(this.mats);
      built.group.position.set(spec.x, spec.y, spec.z);
      this.scene.add(built.group);
      this.cores.push({ spec, collected: false, ...built });
    }

    for (const spec of this.level.pickups) {
      const mesh = buildPickupMesh(spec.kind, this.mats);
      mesh.position.set(spec.x, spec.y, spec.z);
      this.scene.add(mesh);
      this.pickups.push({ spec, collected: false, mesh });
    }

    for (const pl of this.builtLevel.pointLights) {
      pl.light.intensity = pl.baseIntensity;
    }
    this.builtLevel.reactorCoreMat.emissive.set(this.builtLevel.baseCoreEmissive);
    this.builtLevel.reactorCoreMat.emissiveIntensity = 2.0;
    this.builtLevel.extractionDoorMat.emissive.set('#ef4444');
    this.builtLevel.extractionLight.color.set('#ef4444');
  }

  private applyPixelRatio() {
    if (this.isSoftwareGl) {
      this.renderer.setPixelRatio(1);
      return;
    }
    const maxCap = this.settings.quality === 'low' ? 1.0 : this.settings.quality === 'medium' ? 1.5 : 2.0;
    this.renderer.setPixelRatio(
      Math.max(0.75, Math.min(window.devicePixelRatio || 1, maxCap) * this.dynamicScale)
    );
  }

  private setBodyState(phase: GamePhase) {
    if (typeof document === 'undefined') return;
    document.body.dataset.state =
      phase === 'victory' || phase === 'defeat' || phase === 'campaign_complete' ? 'gameover' : phase;
  }

  public updateSettings(next: GameSettings) {
    this.settings = { ...next };
    this.audio.configure({
      muted: next.muted,
      volume: next.volume,
      hapticsEnabled: next.hapticsEnabled,
    });
    this.camera.fov = next.fov;
    this.camera.updateProjectionMatrix();
    this.applyPixelRatio();
  }

  public startMission(opId?: OperationId, profileOverride?: PlayerProfile) {
    if (profileOverride) this.profile = profileOverride;
    const targetOp = opId ?? this.operationId;
    if (targetOp !== this.operationId) {
      this.rebuildLevelForOperation(targetOp);
    }

    this.audio.unlock();
    this.audio.setAmbientPaused(false);
    this.clearActiveInputs();
    this.noiseLevel = 0;

    const pStats = computePlayerStats(this.profile.skills);
    const sp = this.level.playerSpawn;
    this.px = sp.x;
    this.py = sp.y;
    this.pz = sp.z;
    this.vy = 0;
    this.yaw = sp.yaw;
    this.pitch = 0;
    this.grounded = true;
    this.coyoteTimer = 0;
    this.jumpBufferTimer = 0;
    this.crouching = false;
    this.inWater = false;
    this.eyeOffsetY = PLAYER_CONSTANTS.eyeStand;
    this.vaulting = false;
    this.maxHp = pStats.maxHp;
    this.hp = this.maxHp;
    this.maxArmor = pStats.maxArmor;
    this.armor = this.maxArmor;
    this.damageGhostHp = this.maxHp;
    this.damageFlash = 0;
    this.damageDirAngle = null;
    this.damageDirTimer = 0;
    this.screamerDisrupt = 0;

    // Sync weapon ammo & attachments
    this.activeWeapon = this.profile.primaryWeapon;
    this.weaponSwitchTimer = 0;
    this.targetSwitchWeapon = null;
    for (const w of WEAPON_LIST) {
      const eff = this.getEffectiveWeapon(w);
      this.weaponAmmo[w] = eff.magSize;
      this.weaponReserve[w] = eff.startReserve;
      this.weaponRigs[w].group.visible = w === this.activeWeapon;
      this.weaponRigs[w].suppressorMesh.visible = eff.suppressed;
    }

    this.reloading = false;
    this.reloadTimer = 0;
    this.fireCooldown = 0;
    this.recoilKickZ = 0;
    this.recoilPitchOffset = 0;
    this.ads = false;
    this.adsBlend = 0;
    this.trauma = 0;
    this.hitstopTimer = 0;
    this.hitmarkerKind = 'none';
    this.hitmarkerRegion = null;

    // Setup 2 equipped gadget slots
    const g0Spec = GADGET_MAP[this.profile.equippedGadgets[0]];
    const g1Spec = GADGET_MAP[this.profile.equippedGadgets[1]];
    this.gadgetSlots = [
      {
        id: g0Spec.id,
        charges: Math.min(g0Spec.maxCharges + pStats.gadgetBonusCharges, g0Spec.startCharges + pStats.gadgetBonusCharges),
        maxCharges: g0Spec.maxCharges + pStats.gadgetBonusCharges,
        cooldown: 0,
      },
      {
        id: g1Spec.id,
        charges: Math.min(g1Spec.maxCharges + pStats.gadgetBonusCharges, g1Spec.startCharges + pStats.gadgetBonusCharges),
        maxCharges: g1Spec.maxCharges + pStats.gadgetBonusCharges,
        cooldown: 0,
      },
    ];
    this.jammerActiveTimer = 0;
    this.scannerCooldown = 0;
    this.scannerActiveTimer = 0;
    this.scannerWaveActive = false;
    this.scannerWaveMesh.visible = false;

    this.coresCollected.clear();
    this.intelUnlockedThisRun = [];
    this.bonusSalvage = 0;
    this.bonusCredits = 0;
    this.finalWaveActive = false;
    this.waterDrained = false;
    this.powerRestored = false;
    this.lasersDisabled = targetOp !== 'op3';
    this.alarmTriggered = false;
    this.choirChoice = null;
    this.lastBossPhase = 1;
    this.elapsedSeconds = 0;
    this.score = 0;
    this.kills = 0;
    this.shotsFired = 0;
    this.shotsHit = 0;
    this.damageTaken = 0;
    this.outcome = null;

    const opMeta = OPERATION_MAP[targetOp];
    this.pushNotice(`${opMeta.code}: ${opMeta.name} — Recover 3 Signal Cores`, 3.6);

    this.initEntities();
    this.weaponRoot.visible = true;
    this.phase = 'playing';
    this.setBodyState('playing');
    this.emitHud();
  }

  public setModalOpen(open: boolean) {
    this.modalOpen = open;
    if (open) this.clearActiveInputs();
  }

  private clearActiveInputs() {
    this.keys.clear();
    this.mouseDown = false;
    this.touchFire = false;
    this.touchAds = false;
    this.touchMoveX = 0;
    this.touchMoveY = 0;
    this.touchSprint = false;
    this.ads = false;
    this.triggerPulledThisPress = false;
    this.gyroActive = false;
    this.gyroLastAlpha = null;
    this.gyroLastBeta = null;
  }

  public pause() {
    if (this.phase !== 'playing') return;
    this.phase = 'paused';
    this.clearActiveInputs();
    this.audio.setAmbientPaused(true);
    this.exitPointerLock();
    this.setBodyState('paused');
    this.emitHud();
  }

  public resume() {
    if (this.phase !== 'paused') return;
    this.audio.unlock();
    this.audio.setAmbientPaused(false);
    this.phase = 'playing';
    this.setBodyState('playing');
    this.emitHud();
  }

  public returnToTitle() {
    this.phase = 'title';
    this.weaponRoot.visible = false;
    this.clearActiveInputs();
    this.audio.setAmbientPaused(true);
    this.exitPointerLock();
    this.setBodyState('title');
    this.emitHud();
  }

  public requestPointerLock() {
    if (this.phase !== 'playing') return;
    const canvas = this.renderer.domElement;
    try {
      if (canvas.requestPointerLock && document.pointerLockElement !== canvas) {
        const res = canvas.requestPointerLock() as unknown as Promise<void> | undefined;
        if (res && typeof res.catch === 'function') res.catch(() => undefined);
      }
    } catch {
      // ignore
    }
  }

  private exitPointerLock() {
    try {
      if (document.pointerLockElement) document.exitPointerLock?.();
    } catch {
      // ignore
    }
  }

  public setTouchMove(x: number, y: number, sprinting: boolean) {
    this.touchMoveX = clamp(x, -1, 1);
    this.touchMoveY = clamp(y, -1, 1);
    this.touchSprint = sprinting;
  }

  public addLookDelta(dxPx: number, dyPx: number, isTouch = false) {
    if (this.phase !== 'playing') return;
    const base = isTouch ? 0.0044 : 0.0022;
    const ySign = this.settings.invertY ? 1 : -1;
    this.yaw -= dxPx * base * this.settings.sensitivity;
    this.pitch = clamp(this.pitch + dyPx * base * this.settings.verticalSensitivity * ySign, -1.32, 1.32);
  }

  public setTouchFire(firing: boolean) {
    this.touchFire = firing;
    if (!firing) this.triggerPulledThisPress = false;
    if (firing) this.audio.unlock();
  }

  public toggleAds() {
    if (this.phase !== 'playing') return;
    this.touchAds = !this.touchAds;
    this.ads = this.touchAds;
  }

  public triggerReload() {
    if (this.phase !== 'playing' || this.reloading) return;
    const eff = this.getEffectiveWeapon(this.activeWeapon);
    if (this.weaponAmmo[this.activeWeapon] >= eff.magSize) return;
    if (this.weaponReserve[this.activeWeapon] <= 0) return;
    this.reloading = true;
    this.reloadTimer = eff.reloadTime;
    this.audio.playReload();
  }

  public triggerJump() {
    if (this.phase !== 'playing') return;
    this.jumpBufferTimer = PLAYER_CONSTANTS.jumpBufferTime;
  }

  public toggleCrouch() {
    if (this.phase !== 'playing') return;
    if (this.crouching) {
      if (canStandUpAt(this.px, this.py, this.pz, PLAYER_CONSTANTS.radius, PLAYER_CONSTANTS.standHeight, this.level.colliders)) {
        this.crouching = false;
      }
    } else {
      this.crouching = true;
    }
  }

  public triggerWeaponSwitch(to?: WeaponId) {
    if (this.phase !== 'playing') return;
    const next: WeaponId =
      to ??
      (this.activeWeapon === this.profile.primaryWeapon
        ? this.profile.secondaryWeapon
        : this.profile.primaryWeapon);
    if (next === this.activeWeapon) return;
    this.targetSwitchWeapon = next;
    const sw = this.getEffectiveWeapon(next).switchTime;
    this.weaponSwitchDuration = Math.max(0.1, sw);
    this.weaponSwitchTimer = this.weaponSwitchDuration;
    this.reloading = false;
    this.reloadTimer = 0;
    this.audio.playReload();
  }

  public selectWeapon(weaponId: WeaponId) {
    if (
      !this.profile.unlockedWeapons.includes(weaponId) &&
      !this.profile.showcaseUnlockAll
    ) {
      return;
    }
    this.triggerWeaponSwitch(weaponId);
  }

  public triggerScanner() {
    if (this.phase !== 'playing' || this.scannerCooldown > 0) return;
    const pStats = computePlayerStats(this.profile.skills);
    this.scannerCooldown = pStats.scannerCooldown;
    this.scannerActiveTimer = PLAYER_CONSTANTS.scannerDuration;
    this.scannerWaveRadius = 1.0;
    this.scannerWaveActive = true;
    this.scannerWaveMesh.position.set(this.px, this.py + 0.25, this.pz);
    this.scannerWaveMesh.visible = true;
    this.audio.playScanner();
    this.audio.vibrate([15, 25, 15]);

    const disrupted = this.screamerDisrupt > 0.35;
    const tagDuration = disrupted ? PLAYER_CONSTANTS.scannerDuration * 0.5 : PLAYER_CONSTANTS.scannerDuration;
    let found = 0;
    for (const e of this.enemies) {
      if (!e.active || e.state === 'destroyed') continue;
      if (Math.hypot(e.x - this.px, e.z - this.pz) <= pStats.scannerRadius) {
        e.scannedTimer = tagDuration;
        found++;
      }
    }
    for (const h of this.builtLevel.hologramMeshes) {
      if (Math.hypot(h.group.position.x - this.px, h.group.position.z - this.pz) <= pStats.scannerRadius) {
        h.group.visible = false;
        this.hologramsRevealed.add(h.id);
      }