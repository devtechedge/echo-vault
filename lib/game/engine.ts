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
    }
    const suffix = disrupted ? ' (signal disrupted)' : '';
    this.pushNotice(
      found > 0 ? `Echo scan: ${found} hostile${found === 1 ? '' : 's'} tagged${suffix}` : `Echo scan: sector clear${suffix}`,
      2.2
    );
  }

  public triggerGadget(slotIdx: 0 | 1) {
    if (this.phase !== 'playing') return;
    const slot = this.gadgetSlots[slotIdx];
    if (!slot || slot.cooldown > 0 || slot.charges <= 0) return;
    const spec = GADGET_MAP[slot.id];
    const pStats = computePlayerStats(this.profile.skills);

    slot.charges--;
    slot.cooldown = spec.cooldown * pStats.gadgetCooldownMult;
    this.audio.playGadget(slot.id);

    const fwdX = -Math.sin(this.yaw);
    const fwdZ = -Math.cos(this.yaw);
    const cosP = Math.cos(this.pitch);
    const id = this.nextGadgetId++;
    const entity: DeployedGadgetEntity = {
      id,
      kind: slot.id,
      x: this.px + fwdX * 0.7,
      y: this.py + 1.35,
      z: this.pz + fwdZ * 0.7,
      vx: fwdX * cosP * 11.2,
      vy: Math.sin(this.pitch) * 7.6 + 3.0,
      vz: fwdZ * cosP * 11.2,
      landed: false,
      life: spec.duration,
      maxLife: spec.duration,
      pulseTimer: 0.25,
      triggered: false,
    };
    this.deployedGadgets.push(entity);

    const color =
      slot.id === 'emp_mine'
        ? 'blue'
        : slot.id === 'jammer'
          ? 'violet'
          : slot.id === 'resonance_charge'
            ? 'amber'
            : 'cyan';
    const mesh = buildDecoyMesh(this.mats, color);
    mesh.position.set(entity.x, entity.y, entity.z);
    this.scene.add(mesh);
    this.gadgetMeshes.set(id, mesh);

    if (slot.id === 'jammer') {
      this.jammerActiveTimer = Math.max(this.jammerActiveTimer, spec.duration);
    }
    this.pushNotice(`${spec.name} deployed`, 2.0);
  }

  public triggerDecoy() {
    const idx = this.gadgetSlots.findIndex((g) => g.id === 'decoy');
    this.triggerGadget(idx >= 0 ? (idx as 0 | 1) : 0);
  }

  private findNearbyInteractable(): InteractableSpec | null {
    let best: InteractableSpec | null = null;
    let bestDist = 3.2;
    for (const inter of this.interactables) {
      if (inter.completed) continue;
      const d = Math.hypot(inter.x - this.px, inter.z - this.pz);
      if (d < bestDist) {
        bestDist = d;
        best = inter;
      }
    }
    return best;
  }

  public triggerInteractOrVault() {
    if (this.phase !== 'playing') return;
    const fwdX = -Math.sin(this.yaw);
    const fwdZ = -Math.cos(this.yaw);
    const vault = findVaultTarget(this.px, this.py, this.pz, fwdX, fwdZ, this.level.colliders);
    if (vault && !this.vaulting) {
      this.vaulting = true;
      this.vaultTimer = 0;
      this.vaultStart.set(this.px, this.py, this.pz);
      this.vaultEnd.set(vault.targetX, vault.targetY, vault.targetZ);
      this.grounded = false;
      const noiseMult = computePlayerStats(this.profile.skills).noiseMult;
      this.noiseLevel = Math.max(this.noiseLevel, 0.55);
      emitSoundEvent(this.soundBus, this.px, this.py, this.pz, 14 * noiseMult, 0.55, 'player_vault', this.simTime);
      this.audio.playFootstep(true, this.inWater);
      return;
    }

    for (const c of this.cores) {
      if (!c.collected && Math.hypot(c.spec.x - this.px, c.spec.z - this.pz) < 3.4) {
        this.collectCore(c);
        return;
      }
    }

    const inter = this.findNearbyInteractable();
    if (inter) {
      this.activateInteractable(inter);
    }
  }

  private activateInteractable(inter: InteractableSpec) {
    if (inter.completed) return;
    inter.completed = true;
    this.audio.playInteract();
    const mesh = this.builtLevel.interactableMeshes.get(inter.id);
    if (mesh) mesh.scale.set(0.95, 0.88, 0.95);

    if (inter.rewardSalvage) this.bonusSalvage += inter.rewardSalvage;
    if (inter.rewardCredits) this.bonusCredits += inter.rewardCredits;

    if (inter.kind === 'terminal' && inter.targetDoorId) {
      for (const b of this.level.colliders) {
        if (b.doorId === inter.targetDoorId) b.solid = false;
      }
      const dm = this.builtLevel.doorMeshes.get(inter.targetDoorId);
      if (dm) dm.position.y = 5.4;
      emitSoundEvent(this.soundBus, inter.x, inter.y, inter.z, 18, 0.65, 'door', this.simTime);
      this.pushNotice('Security door unlocked!', 2.6);
    } else if (inter.kind === 'weapon_cache') {
      this.armor = this.maxArmor;
      for (const w of WEAPON_LIST) {
        this.weaponReserve[w] = this.getEffectiveWeapon(w).maxReserve;
      }
      this.pushNotice('Cache looted: Armor & Ammo full + Salvage!', 2.8);
    } else if (inter.kind === 'power_generator') {
      this.powerRestored = true;
      for (const pl of this.builtLevel.pointLights) {
        pl.light.intensity = pl.baseIntensity * 1.55;
      }
      this.pushNotice('Emergency power restored — Facility lights boosted', 2.8);
    } else if (inter.kind === 'water_valve') {
      this.waterDrained = true;
      for (const w of this.builtLevel.waterMeshes) {
        w.mesh.position.y = -0.3;
      }
      for (const wv of this.level.waterVolumes) {
        wv.depth = 0;
      }
      this.pushNotice('Coolant sump drained — Movement restored', 3.0);
    } else if (inter.kind === 'electric_hazard') {
      this.audio.playElectricShock();
      const flooded = this.level.waterVolumes.some((w) => w.depth > 0.05);
      const shockDmg = flooded ? 145 : 85;
      const shockEmp = flooded ? 4.5 : 2.5;
      const shockRadius = flooded ? 22 : 10;
      let shocked = 0;
      for (const e of this.enemies) {
        if (!e.active || e.state === 'destroyed') continue;
        const inFlood = this.level.waterVolumes.some(
          (w) => w.depth > 0.05 && e.x >= w.minX && e.x <= w.maxX && e.z >= w.minZ && e.z <= w.maxZ
        );
        if (inFlood || Math.hypot(e.x - inter.x, e.z - inter.z) < shockRadius) {
          const r = applyDamageToEnemy(e, shockDmg, this.simTime, { x: inter.x, y: inter.y, z: inter.z }, shockEmp);
          this.spawnBurst(e.x, e.y + 1.0, e.z, '#38bdf8', flooded ? 16 : 10, 5.2);
          shocked++;
          if (r.killed) {
            this.kills++;
            this.score += ENEMY_SPECS[e.type].scoreValue;
          }
        }
      }
      emitSoundEvent(this.soundBus, inter.x, inter.y, inter.z, flooded ? 32 : 20, flooded ? 1.3 : 0.85, 'hazard', this.simTime, 'emp', 1.4);
      this.pushNotice(
        shocked > 0
          ? `${flooded ? 'Flooded surge' : 'Localized arc'} shocked ${shocked} hostile${shocked === 1 ? '' : 's'}!`
          : flooded
            ? 'Coolant grid surged!'
            : 'Dry junction sparked — drain limited chain',
        3.2
      );
    } else if (inter.kind === 'laser_switch') {
      this.lasersDisabled = true;
      for (const lg of this.level.laserGates) {
        if (lg.switchId === inter.id) lg.active = false;
      }
      for (const lm of this.builtLevel.laserMeshes) {
        lm.group.visible = false;
      }
      this.pushNotice('Laser security grid disabled', 2.8);
    } else if (inter.kind === 'intel_log' && inter.intelId) {
      if (!this.intelUnlockedThisRun.includes(inter.intelId)) {
        this.intelUnlockedThisRun.push(inter.intelId);
      }
      this.pushNotice(`Intel decrypted: ${inter.label}`, 2.8);
    } else if (inter.kind === 'choice_purge' || inter.kind === 'choice_contain') {
      this.choirChoice = inter.kind === 'choice_purge' ? 'purge' : 'contain';
      // Disable the opposite choice terminal
      for (const other of this.interactables) {
        if (other.kind === 'choice_purge' || other.kind === 'choice_contain') {
          other.completed = true;
        }
      }
      if (this.choirChoice === 'purge') {
        this.builtLevel.reactorCoreMat.emissive.set('#ef4444');
        this.builtLevel.reactorCoreMat.emissiveIntensity = 3.6;
        this.trauma = Math.min(1, this.trauma + 0.35);
      } else {
        this.builtLevel.reactorCoreMat.emissive.set('#6ee7b7');
        this.builtLevel.reactorCoreMat.emissiveIntensity = 2.6;
      }
      this.audio.playBossPhase();
      this.pushNotice(`CHOIR directive locked: ${this.choirChoice.toUpperCase()} — Board lift!`, 4.0);
    }
  }

  public calibrateGyro() {
    this.gyroActive = false;
    this.gyroLastAlpha = null;
    this.gyroLastBeta = null;
  }

  private pushNotice(text: string, duration = 2.6) {
    this.eventNotice = text;
    this.eventNoticeTimer = duration;
  }

  private collectCore(c: CoreRuntime) {
    if (c.collected) return;
    c.collected = true;
    c.coreVisual.visible = false;
    this.coresCollected.add(c.spec.index);
    this.score += 500;
    this.audio.playCorePickup();
    this.spawnBurst(c.spec.x, 1.65, c.spec.z, '#6ee7b7', 16, 4.2);

    if (c.spec.index === 3 && !this.finalWaveActive) {
      this.finalWaveActive = true;
      for (const e of this.enemies) {
        if (e.id.startsWith('e_c_w_')) {
          e.active = true;
          e.state = 'pursue';
          e.lastSeenPos = { x: this.px, y: this.py, z: this.pz };
          e.lastSeenTime = this.simTime;
          const rig = this.enemyRigs.get(e.id);
          if (rig) rig.group.visible = true;
          emitSoundEvent(this.soundBus, e.x, e.y, e.z, 25, 0.9, 'door', this.simTime);
        }
      }
      const hasBoss = this.enemies.some((e) => ENEMY_SPECS[e.type].isBoss && e.active && e.state !== 'destroyed');
      this.pushNotice(
        hasBoss
          ? `${c.spec.label} recovered — Boss engaging!`
          : `${c.spec.label} recovered — Final Wave inbound!`,
        4.0
      );
      this.trauma = Math.min(1, this.trauma + 0.45);
    } else {
      this.pushNotice(`Recovered ${c.spec.label}`, 3.0);
    }
  }

  private spawnBurst(x: number, y: number, z: number, colorHex: string, count: number, speed: number) {
    _colTmp.set(colorHex);
    for (let i = 0; i < count; i++) {
      const slot = this.particles[this.particleCursor];
      this.particleCursor = (this.particleCursor + 1) % this.particles.length;
      slot.active = true;
      slot.life = 0.25 + Math.random() * 0.35;
      slot.maxLife = slot.life;
      slot.x = x;
      slot.y = y;
      slot.z = z;
      slot.vx = (Math.random() - 0.5) * 2 * speed;
      slot.vy = Math.random() * speed * 0.9 + 0.6;
      slot.vz = (Math.random() - 0.5) * 2 * speed;
      slot.scale = 0.7 + Math.random() * 0.9;
      slot.color.copy(_colTmp);
    }
  }

  private spawnTracer(from: THREE.Vector3, to: THREE.Vector3, colorHex: string) {
    const slot = this.tracers.find((t) => t.life <= 0) ?? this.tracers[0];
    slot.life = 0.095;
    slot.mat.color.set(colorHex);
    slot.mat.opacity = 0.9;
    slot.mesh.visible = true;
    const posAttr = slot.mesh.geometry.getAttribute('position') as THREE.BufferAttribute;
    posAttr.setXYZ(0, from.x, from.y, from.z);
    posAttr.setXYZ(1, to.x, to.y, to.z);
    posAttr.needsUpdate = true;
  }

  private fireActiveWeapon() {
    const baseSpec = WEAPON_SPECS[this.activeWeapon];
    const eff = this.getEffectiveWeapon(this.activeWeapon);
    if (this.reloading || this.weaponSwitchTimer > 0 || this.fireCooldown > 0) return;
    if (this.weaponAmmo[this.activeWeapon] <= 0) {
      this.triggerReload();
      return;
    }

    this.weaponAmmo[this.activeWeapon]--;
    this.fireCooldown = eff.fireInterval;
    this.shotsFired++;
    this.muzzleFlashTimer = eff.suppressed ? 0.025 : 0.05;
    this.recoilKickZ = Math.min(0.12, this.recoilKickZ + eff.recoilKickZ);
    this.recoilPitchOffset = Math.min(0.1, this.recoilPitchOffset + eff.recoilPitch);
    this.yaw += (Math.random() - 0.5) * eff.recoilYaw;
    this.trauma = Math.min(1, this.trauma + (this.activeWeapon === 'morrow12' || this.activeWeapon === 'bastion' ? 0.18 : 0.09));
    this.noiseLevel = eff.suppressed ? 0.45 : 1.0;

    emitSoundEvent(
      this.soundBus,
      this.px,
      this.py + 1.2,
      this.pz,
      eff.soundRadius,
      eff.soundIntensity,
      'player_fire',
      this.simTime,
      eff.empDuration > 0 ? 'emp' : 'high',
      0.55
    );
    this.audio.playShoot(this.activeWeapon, eff.suppressed);

    const eyeY = this.py + this.eyeOffsetY;
    const camPos = { x: this.px, y: eyeY, z: this.pz };
    const baseDir = _dir.set(0, 0, -1).applyQuaternion(this.camera.quaternion).normalize().clone();

    if (this.settings.aimAssist > 0) {
      let bestAngle = 0.065 * (0.5 + this.settings.aimAssist * 0.7);
      let assistTarget: THREE.Vector3 | null = null;
      for (const e of this.enemies) {
        if (!e.active || e.state === 'destroyed') continue;
        const cfg = ENEMY_SPECS[e.type];
        _vA.set(e.x - this.px, e.y + cfg.height * 0.58 - eyeY, e.z - this.pz);
        const dist = _vA.length();
        if (dist < 1.2 || dist > eff.range) continue;
        _vA.divideScalar(dist);
        const angle = Math.acos(clamp(_vA.dot(baseDir), -1, 1));
        if (angle < bestAngle) {
          bestAngle = angle;
          assistTarget = _vA.clone();
        }
      }
      if (assistTarget) {
        baseDir.lerp(assistTarget, 0.35 * this.settings.aimAssist).normalize();
      }
    }

    const speedNorm = Math.hypot(this.touchMoveX, this.touchMoveY) > 0.1 || this.isMoveKeyHeld() ? 1 : 0;
    const spread = (this.ads ? eff.adsSpread : eff.baseSpread) + speedNorm * eff.moveSpreadBonus;
    const rig = this.weaponRigs[this.activeWeapon];
    rig.muzzleFlash.getWorldPosition(_vA);

    let anyEnemyHit = false;
    for (let pellet = 0; pellet < eff.pellets; pellet++) {
      const pDir = baseDir.clone();
      pDir.x += (Math.random() - 0.5) * spread * 2;
      pDir.y += (Math.random() - 0.5) * spread * 2;
      pDir.z += (Math.random() - 0.5) * spread * 2;
      pDir.normalize();

      const wallHit = raycastWorld(camPos, { x: pDir.x, y: pDir.y, z: pDir.z }, this.level.colliders, eff.range);
      const maxDist = wallHit ? wallHit.t : eff.range;

      // Check hologram decoy hit
      let hitHolo = false;
      for (const h of this.builtLevel.hologramMeshes) {
        if (!h.group.visible) continue;
        const ht = rayIntersectsCylinder(
          camPos.x,
          camPos.y,
          camPos.z,
          pDir.x,
          pDir.y,
          pDir.z,
          h.group.position.x,
          h.group.position.y,
          h.group.position.z,
          0.55,
          1.9,
          maxDist
        );
        if (ht !== null) {
          h.group.visible = false;
          this.hologramsRevealed.add(h.id);
          this.spawnBurst(h.group.position.x, 1.2, h.group.position.z, '#a78bfa', 10, 3.6);
          this.pushNotice('Hologram decoy disrupted!', 1.8);
          hitHolo = true;
          break;
        }
      }
      if (hitHolo) continue;

      let hitEnemy: EnemyActor | null = null;
      let hitEnemyT = maxDist;
      for (const e of this.enemies) {
        if (!e.active || e.state === 'destroyed') continue;
        const cfg = ENEMY_SPECS[e.type];
        const t = rayIntersectsCylinder(
          camPos.x,
          camPos.y,
          camPos.z,
          pDir.x,
          pDir.y,
          pDir.z,
          e.x,
          e.y,
          e.z,
          cfg.radius * 1.15,
          cfg.height,
          hitEnemyT
        );
        if (t !== null && t < hitEnemyT) {
          hitEnemyT = t;
          hitEnemy = e;
        }
      }

      if (hitEnemy) {
        anyEnemyHit = true;
        const hx = camPos.x + pDir.x * hitEnemyT;
        const hy = camPos.y + pDir.y * hitEnemyT;
        const hz = camPos.z + pDir.z * hitEnemyT;
        const evalHit = evaluateEnemyHit(
          hitEnemy,
          pDir.x,
          pDir.z,
          hy,
          eff.damage,
          eff.weakPointMultiplier,
          eff.armorPiercing,
          eff.empDuration
        );
        const dmgRes = applyDamageToEnemy(hitEnemy, evalHit.damage, this.simTime, camPos, eff.empDuration);

        if (dmgRes.phaseChanged) {
          this.audio.playBossPhase();
          this.pushNotice(`${ENEMY_SPECS[hitEnemy.type].name} — PHASE ${hitEnemy.bossPhase}!`, 2.8);
        }

        // Bastion Arc Launcher chains shock across flooded water!
        if (eff.empDuration > 0) {
          const hitInWater = this.level.waterVolumes.some(
            (w) => w.depth > 0.05 && hitEnemy!.x >= w.minX && hitEnemy!.x <= w.maxX && hitEnemy!.z >= w.minZ && hitEnemy!.z <= w.maxZ
          );
          if (hitInWater) {
            this.audio.playElectricShock();
            for (const other of this.enemies) {
              if (other === hitEnemy || !other.active || other.state === 'destroyed') continue;
              if (Math.hypot(other.x - hitEnemy.x, other.z - hitEnemy.z) < 12) {
                const cr = applyDamageToEnemy(other, 32, this.simTime, camPos, 2.5);
                this.spawnBurst(other.x, other.y + 1.0, other.z, '#38bdf8', 8, 3.8);
                if (cr.phaseChanged) {
                  this.audio.playBossPhase();
                  this.pushNotice(`${ENEMY_SPECS[other.type].name} — PHASE ${other.bossPhase}!`, 2.8);
                }
                if (cr.killed) {
                  this.kills++;
                  this.score += ENEMY_SPECS[other.type].scoreValue;
                  this.pushNotice(`${ENEMY_SPECS[other.type].name} neutralized (chain) +${ENEMY_SPECS[other.type].scoreValue}`, 2.0);
                }
              }
            }
          }
        }

        if (evalHit.kind === 'shield') {
          hitEnemy.shieldFlashTimer = 0.14;
          this.spawnBurst(hx, hy, hz, '#67e8f9', 6, 3.6);
        } else if (evalHit.kind === 'emp') {
          this.spawnBurst(hx, hy, hz, '#38bdf8', 12, 4.8);
        } else if (evalHit.kind === 'crit') {
          this.spawnBurst(hx, hy, hz, '#f59e0b', 10, 4.4);
        } else {
          this.spawnBurst(hx, hy, hz, '#22d3ee', 5, 3.2);
        }

        this.hitmarkerRegion = evalHit.region;
        if (dmgRes.killed) {
          this.kills++;
          this.score += ENEMY_SPECS[hitEnemy.type].scoreValue;
          this.hitstopTimer = 0.045;
          this.trauma = Math.min(1, this.trauma + 0.25);
          this.spawnBurst(hitEnemy.x, hitEnemy.y + 1.0, hitEnemy.z, '#f59e0b', 18, 6.0);
          this.hitmarkerKind = 'kill';
          this.audio.playHit('kill');
          this.pushNotice(`${ENEMY_SPECS[hitEnemy.type].name} neutralized +${ENEMY_SPECS[hitEnemy.type].scoreValue}`, 2.0);
        } else {
          this.hitmarkerKind = evalHit.kind;
          this.audio.playHit(evalHit.kind);
        }
        this.hitmarkerSeq++;
        _vB.set(hx, hy, hz);
        this.spawnTracer(_vA, _vB, evalHit.kind === 'shield' ? '#67e8f9' : baseSpec.muzzleColor);
      } else if (wallHit) {
        _vB.set(wallHit.point.x, wallHit.point.y, wallHit.point.z);
        this.spawnBurst(wallHit.point.x, wallHit.point.y, wallHit.point.z, '#d9ecff', 4, 2.6);
        this.spawnTracer(_vA, _vB, baseSpec.muzzleColor);
      } else {
        _vB.set(camPos.x + pDir.x * maxDist, camPos.y + pDir.y * maxDist, camPos.z + pDir.z * maxDist);
        this.spawnTracer(_vA, _vB, baseSpec.muzzleColor);
      }
    }

    if (anyEnemyHit) this.shotsHit++;

    if (this.weaponAmmo[this.activeWeapon] === 0 && this.weaponReserve[this.activeWeapon] > 0) {
      this.triggerReload();
    }
  }

  private isMoveKeyHeld(): boolean {
    return (
      this.keys.has('KeyW') ||
      this.keys.has('KeyS') ||
      this.keys.has('KeyA') ||
      this.keys.has('KeyD') ||
      this.keys.has('ArrowUp') ||
      this.keys.has('ArrowDown') ||
      this.keys.has('ArrowLeft') ||
      this.keys.has('ArrowRight')
    );
  }

  private finishMission(won: boolean) {
    if (this.phase === 'victory' || this.phase === 'defeat' || this.phase === 'campaign_complete') return;
    const diff = DIFFICULTY_MAP[this.profile.difficulty];
    const optionalDone = this.interactables.filter((i) => i.optional && i.completed).length;

    const calc = calculateFinalScore({
      won,
      timeSeconds: this.elapsedSeconds,
      shotsFired: this.shotsFired,
      shotsHit: this.shotsHit,
      coresCollected: this.coresCollected.size,
      kills: this.kills,
      damageTaken: this.damageTaken,
      killScore: this.score,
      optionalDone,
      difficultyScoreMult: diff.scoreMult,
    });
    const rewards = calculateMissionRewards({
      operationId: this.operationId,
      won,
      difficulty: this.profile.difficulty,
      kills: this.kills,
      optionalDone,
      intelCount: this.intelUnlockedThisRun.length,
      resourceMult: diff.resourceMult,
    });
    const totalSalvage = rewards.salvageEarned + this.bonusSalvage;
    const totalCredits = rewards.creditsEarned + this.bonusCredits;

    const record: BestScoreRecord = {
      score: calc.score,
      timeSeconds: Math.round(this.elapsedSeconds),
      accuracy: calc.accuracy,
      rank: calc.rank,
      cores: this.coresCollected.size,
      kills: this.kills,
    };
    const isNewBestLegacy = won ? saveBestScore(record) : false;
    if (isNewBestLegacy) this.callbacks.onBestScoreUpdate(record);

    const baseOutcome: NonNullable<HudSnapshot['outcome']> = {
      won,
      operationId: this.operationId,
      operationName: OPERATION_MAP[this.operationId].name,
      difficulty: this.profile.difficulty,
      score: calc.score,
      timeSeconds: this.elapsedSeconds,
      accuracy: calc.accuracy,
      coresCollected: this.coresCollected.size,
      kills: this.kills,
      damageTaken: Math.round(this.damageTaken),
      rank: calc.rank,
      isNewBest: isNewBestLegacy,
      salvageEarned: totalSalvage,
      creditsEarned: totalCredits,
      xpEarned: rewards.xpEarned,
      leveledUp: false,
      intelUnlocked: [...this.intelUnlockedThisRun],
      optionalDone,
      nextOpId: OPERATION_MAP[this.operationId].nextOpId,
      choirChoice: this.choirChoice,
    };

    if (this.callbacks.onMissionOutcome) {
      const res = this.callbacks.onMissionOutcome(baseOutcome);
      baseOutcome.leveledUp = res.leveledUp;
      baseOutcome.isNewBest = res.isNewBest || isNewBestLegacy;
      baseOutcome.nextOpId = res.nextOpId;
    }

    this.outcome = baseOutcome;
    this.phase = won && this.operationId === 'op4' ? 'campaign_complete' : won ? 'victory' : 'defeat';
    this.audio.playOutcome(won);
    this.audio.setAmbientPaused(true);
    this.exitPointerLock();
    this.setBodyState(this.phase);
    this.emitHud();
  }

  private stepSimulation(rawDt: number) {
    const dt = Math.min(rawDt, 0.05);
    this.simTime += dt;

    // Animated landmark rings & water surface ripple
    this.builtLevel.reactorRings[0].rotation.x += dt * 0.45;
    this.builtLevel.reactorRings[0].rotation.y += dt * 0.25;
    this.builtLevel.reactorRings[1].rotation.y -= dt * 0.35;
    this.builtLevel.reactorRings[1].rotation.z += dt * 0.18;
    this.builtLevel.reactorRings[2].rotation.x -= dt * 0.22;
    this.builtLevel.dustPoints.rotation.y += dt * 0.015;

    if (!this.waterDrained) {
      for (const w of this.builtLevel.waterMeshes) {
        w.mesh.position.y = w.baseY + Math.sin(this.simTime * 1.8) * 0.02;
      }
    }
    if (!this.lasersDisabled && this.builtLevel.laserMeshes.length > 0) {
      this.mats.laser.opacity = 0.62 + Math.sin(this.simTime * 14) * 0.24;
    }
    if (this.choirChoice === 'purge') {
      this.builtLevel.reactorCoreMat.emissiveIntensity = 3.0 + Math.sin(this.simTime * 10) * 1.1;
    }

    for (const c of this.cores) {
      if (c.collected) continue;
      c.coreVisual.position.y = 1.65 + Math.sin(this.simTime * 2.4 + c.spec.index) * 0.12;
      c.rings[0].rotation.x += dt * 1.1;
      c.rings[0].rotation.y += dt * 0.8;
      c.rings[1].rotation.y -= dt * 1.3;
      c.rings[1].rotation.z += dt * 0.6;
    }
    for (const p of this.pickups) {
      if (p.collected) continue;
      p.mesh.rotation.y += dt * 1.1;
    }

    if (this.phase === 'title' || this.phase === 'hub') {
      this.titleTourTime += dt;
      const swayX = Math.sin(this.titleTourTime * 0.24) * 5.2;
      const tourZ = -4.2 - (Math.sin(this.titleTourTime * 0.16) * 0.5 + 0.5) * 14.0;
      const tourY = 3.2 + Math.sin(this.titleTourTime * 0.31) * 0.45;
      this.camera.position.set(swayX, tourY, tourZ);
      this.camera.lookAt(0, 1.8, -30.5);
      return;
    }

    if (this.phase !== 'playing') return;

    this.trauma = Math.max(0, this.trauma - dt * 1.8);
    this.damageFlash = Math.max(0, this.damageFlash - dt * 2.4);
    this.screamerDisrupt = Math.max(0, this.screamerDisrupt - dt * 0.38);
    if (this.damageDirTimer > 0) {
      this.damageDirTimer -= dt;
      if (this.damageDirTimer <= 0) this.damageDirAngle = null;
    }
    if (this.eventNoticeTimer > 0) {
      this.eventNoticeTimer -= dt;
      if (this.eventNoticeTimer <= 0) this.eventNotice = null;
    }
    this.damageGhostHp = THREE.MathUtils.damp(this.damageGhostHp, this.hp, 3.2, dt);

    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      this.updateParticles(dt);
      return;
    }

    this.elapsedSeconds += dt;

    if (this.fireCooldown > 0) this.fireCooldown -= dt;
    if (this.scannerCooldown > 0) this.scannerCooldown = Math.max(0, this.scannerCooldown - dt);
    if (this.scannerActiveTimer > 0) this.scannerActiveTimer = Math.max(0, this.scannerActiveTimer - dt);
    if (this.jammerActiveTimer > 0) this.jammerActiveTimer = Math.max(0, this.jammerActiveTimer - dt);
    for (const gs of this.gadgetSlots) {
      if (gs.cooldown > 0) gs.cooldown = Math.max(0, gs.cooldown - dt);
    }
    this.noiseLevel = Math.max(0, this.noiseLevel - dt * 1.6);

    const effWeapon = this.getEffectiveWeapon(this.activeWeapon);
    if (this.reloading) {
      this.reloadTimer -= dt;
      if (this.reloadTimer <= 0) {
        const needed = effWeapon.magSize - this.weaponAmmo[this.activeWeapon];
        const take = Math.min(needed, this.weaponReserve[this.activeWeapon]);
        this.weaponAmmo[this.activeWeapon] += take;
        this.weaponReserve[this.activeWeapon] -= take;
        this.reloading = false;
      }
    }

    if (this.weaponSwitchTimer > 0) {
      this.weaponSwitchTimer = Math.max(0, this.weaponSwitchTimer - dt);
      if (this.targetSwitchWeapon && this.weaponSwitchTimer <= this.weaponSwitchDuration * 0.5) {
        this.weaponRigs[this.activeWeapon].group.visible = false;
        this.activeWeapon = this.targetSwitchWeapon;
        this.weaponRigs[this.activeWeapon].group.visible = true;
        this.targetSwitchWeapon = null;
      }
    }

    const pStats = computePlayerStats(this.profile.skills);
    if (this.scannerWaveActive) {
      this.scannerWaveRadius += dt * 42;
      this.scannerWaveMesh.scale.set(this.scannerWaveRadius, this.scannerWaveRadius, 1);
      const t = this.scannerWaveRadius / pStats.scannerRadius;
      this.scannerWaveMat.opacity = Math.max(0, (1 - t) * 0.72);
      if (this.scannerWaveRadius >= pStats.scannerRadius) {
        this.scannerWaveActive = false;
        this.scannerWaveMesh.visible = false;
      }
    }

    // Water depth detection
    this.inWater =
      !this.waterDrained &&
      this.py < 0.35 &&
      this.level.waterVolumes.some(
        (w) => w.depth > 0.05 && this.px >= w.minX && this.px <= w.maxX && this.pz >= w.minZ && this.pz <= w.maxZ
      );

    let moveRight = this.touchMoveX;
    let moveFwd = -this.touchMoveY;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) moveRight += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) moveRight -= 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) moveFwd += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) moveFwd -= 1;
    const moveMag = Math.hypot(moveRight, moveFwd);
    if (moveMag > 1) {
      moveRight /= moveMag;
      moveFwd /= moveMag;
    }

    const sprinting =
      (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.touchSprint) &&
      moveFwd > 0.25 &&
      !this.crouching &&
      !this.ads;
    const baseSpeed = this.crouching
      ? PLAYER_CONSTANTS.crouchSpeed
      : sprinting
        ? PLAYER_CONSTANTS.sprintSpeed
        : PLAYER_CONSTANTS.walkSpeed;
    const speed =
      baseSpeed *
      pStats.speedMult *
      effWeapon.moveSpeedMult *
      (this.inWater ? pStats.waterDragMult : 1.0);

    if (this.vaulting) {
      this.vaultTimer += dt;
      const t = clamp(this.vaultTimer / this.vaultDuration, 0, 1);
      this.px = THREE.MathUtils.lerp(this.vaultStart.x, this.vaultEnd.x, t);
      this.pz = THREE.MathUtils.lerp(this.vaultStart.z, this.vaultEnd.z, t);
      const arc = Math.sin(t * Math.PI) * 1.15;
      this.py = THREE.MathUtils.lerp(this.vaultStart.y, this.vaultEnd.y, t) + arc;
      if (t >= 1) {
        this.vaulting = false;
        this.py = getGroundHeightAt(this.px, this.pz, this.py, PLAYER_CONSTANTS.radius, this.level.colliders, PLAYER_CONSTANTS.stepHeight);
        this.vy = 0;
        this.grounded = true;
      }
    } else {
      const fwdX = -Math.sin(this.yaw);
      const fwdZ = -Math.cos(this.yaw);
      const rightX = Math.cos(this.yaw);
      const rightZ = -Math.sin(this.yaw);
      const vx = (fwdX * moveFwd + rightX * moveRight) * speed;
      const vz = (fwdZ * moveFwd + rightZ * moveRight) * speed;

      if (this.grounded) this.coyoteTimer = PLAYER_CONSTANTS.coyoteTime;
      else this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);
      if (this.jumpBufferTimer > 0) this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - dt);

      if (this.jumpBufferTimer > 0 && this.coyoteTimer > 0) {
        this.vy = PLAYER_CONSTANTS.jumpVelocity;
        this.grounded = false;
        this.coyoteTimer = 0;
        this.jumpBufferTimer = 0;
        this.crouching = false;
      }

      const pHeight = this.crouching ? PLAYER_CONSTANTS.crouchHeight : PLAYER_CONSTANTS.standHeight;
      const res = moveActorWithCollisions(
        this.px,
        this.py,
        this.pz,
        vx,
        this.vy,
        vz,
        PLAYER_CONSTANTS.radius,
        pHeight,
        dt,
        PLAYER_CONSTANTS.gravity,
        PLAYER_CONSTANTS.stepHeight,
        this.level.colliders
      );
      const distStep = Math.hypot(res.x - this.px, res.z - this.pz);
      this.px = res.x;
      this.py = res.y;
      this.pz = res.z;
      this.vy = res.vy;
      this.grounded = res.grounded;

      if (this.grounded && distStep > 0.005) {
        this.walkDist += distStep;
        this.footstepDist += distStep;
        const stepThreshold = sprinting ? 2.1 : this.crouching ? 1.8 : 2.3;
        if (this.footstepDist >= stepThreshold) {
          this.footstepDist = 0;
          this.audio.playFootstep(sprinting, this.inWater);
          if (!this.crouching) {
            const baseNoise = this.inWater ? (sprinting ? 24 : 13) : sprinting ? 18 : 8;
            this.noiseLevel = Math.max(this.noiseLevel, this.inWater ? 0.85 : sprinting ? 0.7 : 0.28);
            emitSoundEvent(
              this.soundBus,
              this.px,
              this.py,
              this.pz,
              baseNoise * pStats.noiseMult,
              this.inWater ? 0.85 : sprinting ? 0.7 : 0.32,
              this.inWater ? 'player_splash' : sprinting ? 'player_sprint' : 'player_step',
              this.simTime
            );
          }
        }
      }
    }

    // Laser gate breach check
    for (const lg of this.level.laserGates) {
      if (!lg.active) continue;
      if (this.px >= lg.x1 && this.px <= lg.x2 && Math.abs(this.pz - lg.z) < 0.75) {
        if (!this.alarmTriggered) {
          this.alarmTriggered = true;
          this.audio.playElectricShock();
          emitSoundEvent(this.soundBus, this.px, this.py, this.pz, 45, 1.4, 'alarm', this.simTime, 'high', 2.0);
          let dispatched = 0;
          for (const e of this.enemies) {
            if (!e.active && e.id.startsWith('e_rf_')) {
              e.active = true;
              e.state = 'pursue';
              e.lastSeenPos = { x: this.px, y: this.py, z: this.pz };
              e.lastSeenTime = this.simTime;
              const rig = this.enemyRigs.get(e.id);
              if (rig) rig.group.visible = true;
              dispatched++;
            }
          }
          this.pushNotice(
            dispatched > 0
              ? `LASER BREACH! Alarm tripped — ${dispatched} reinforcements inbound!`
              : 'LASER BREACH! Security alarm triggered!',
            3.2
          );
          this.applyPlayerDamage(12, { x: this.px, y: this.py + 1, z: lg.z });
        }
      }
    }

    // Firing input
    const wantFire = this.mouseDown || this.touchFire;
    if (wantFire) {
      if (effWeapon.automatic || !this.triggerPulledThisPress) {
        this.fireActiveWeapon();
        this.triggerPulledThisPress = true;
      }
    } else {
      this.triggerPulledThisPress = false;
    }

    // Core & Pickup proximity
    for (const c of this.cores) {
      if (!c.collected && Math.hypot(c.spec.x - this.px, c.spec.z - this.pz) < 2.25) {
        this.collectCore(c);
      }
    }
    for (const p of this.pickups) {
      if (p.collected) continue;
      if (Math.hypot(p.spec.x - this.px, p.spec.z - this.pz) < 1.85) {
        let taken = false;
        if (p.spec.kind === 'ammo') {
          for (const w of WEAPON_LIST) {
            const effW = this.getEffectiveWeapon(w);
            this.weaponReserve[w] = Math.min(effW.maxReserve, this.weaponReserve[w] + Math.round(p.spec.amount * (w === 'bastion' || w === 'morrow12' ? 0.25 : 1)));
          }
          this.pushNotice(`+${p.spec.amount} ammunition`, 1.8);
          taken = true;
        } else if (p.spec.kind === 'health' && this.hp < this.maxHp) {