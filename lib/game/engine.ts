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
          const heal = Math.round(p.spec.amount * pStats.pickupMult);
          this.hp = Math.min(this.maxHp, this.hp + heal);
          this.pushNotice(`+${heal} hull integrity`, 1.8);
          taken = true;
        } else if (p.spec.kind === 'armor' && this.armor < this.maxArmor) {
          const gain = Math.round(p.spec.amount * pStats.pickupMult);
          this.armor = Math.min(this.maxArmor, this.armor + gain);
          this.pushNotice(`+${gain} ballistic armor`, 1.8);
          taken = true;
        } else if (p.spec.kind === 'decoy') {
          const dSlot = this.gadgetSlots.find((gs) => gs.charges < gs.maxCharges);
          if (dSlot) {
            dSlot.charges = Math.min(dSlot.maxCharges, dSlot.charges + p.spec.amount);
            this.pushNotice(`+${p.spec.amount} ${GADGET_MAP[dSlot.id].name}`, 1.8);
            taken = true;
          }
        }
        if (taken) {
          p.collected = true;
          p.mesh.visible = false;
          this.audio.playDecoyPing();
        }
      }
    }

    // Update deployed gadgets
    for (let i = this.deployedGadgets.length - 1; i >= 0; i--) {
      const g = this.deployedGadgets[i];
      const spec = GADGET_MAP[g.kind];
      g.life -= dt;
      if (!g.landed) {
        const move = moveActorWithCollisions(g.x, g.y, g.z, g.vx, g.vy, g.vz, 0.16, 0.16, dt, 18, 0.1, this.level.colliders);
        g.x = move.x;
        g.y = move.y;
        g.z = move.z;
        g.vy = move.vy;
        if (move.hitWall) {
          g.vx *= -0.35;
          g.vz *= -0.35;
        }
        if (move.grounded) {
          g.landed = true;
          g.vx = 0;
          g.vy = 0;
          g.vz = 0;
        }
      }
      g.pulseTimer -= dt;

      if (g.kind === 'decoy' && g.pulseTimer <= 0) {
        g.pulseTimer = 1.35;
        emitSoundEvent(this.soundBus, g.x, g.y, g.z, spec.radius, 1.15, 'decoy', this.simTime);
        this.spawnBurst(g.x, g.y + 0.15, g.z, '#22d3ee', 6, 2.2);
        this.audio.playDecoyPing();
      } else if (g.kind === 'emp_mine' && g.landed && !g.triggered) {
        const enemyNear = this.enemies.some(
          (e) => e.active && e.state !== 'destroyed' && Math.hypot(e.x - g.x, e.z - g.z) < spec.radius * 0.72
        );
        if (enemyNear || g.life < 0.2) {
          g.triggered = true;
          g.life = 0;
          this.audio.playElectricShock();
          this.spawnBurst(g.x, g.y + 0.4, g.z, '#38bdf8', 24, 5.8);
          for (const e of this.enemies) {
            if (!e.active || e.state === 'destroyed') continue;
            if (Math.hypot(e.x - g.x, e.z - g.z) <= spec.radius) {
              const r = applyDamageToEnemy(e, 65, this.simTime, { x: g.x, y: g.y, z: g.z }, spec.duration);
              if (r.phaseChanged) {
                this.audio.playBossPhase();
                this.pushNotice(`${ENEMY_SPECS[e.type].name} — PHASE ${e.bossPhase}!`, 2.8);
              }
              if (r.killed) {
                this.kills++;
                this.score += ENEMY_SPECS[e.type].scoreValue;
                this.pushNotice(`${ENEMY_SPECS[e.type].name} neutralized (EMP) +${ENEMY_SPECS[e.type].scoreValue}`, 2.0);
              }
            }
          }
          emitSoundEvent(this.soundBus, g.x, g.y, g.z, 24, 1.0, 'emp_mine', this.simTime, 'emp', 1.2);
        }
      } else if (g.kind === 'resonance_charge' && g.life <= 0 && !g.triggered) {
        g.triggered = true;
        this.audio.playElectricShock();
        this.trauma = Math.min(1, this.trauma + 0.35);
        this.spawnBurst(g.x, g.y + 0.6, g.z, '#fbbf24', 32, 7.2);
        for (const e of this.enemies) {
          if (!e.active || e.state === 'destroyed') continue;
          const d = Math.hypot(e.x - g.x, e.z - g.z);
          if (d <= spec.radius) {
            const dmg = Math.round(210 * (1 - d / (spec.radius + 3)));
            const r = applyDamageToEnemy(e, dmg, this.simTime, { x: g.x, y: g.y, z: g.z }, 1.2);
            if (r.killed) {
              this.kills++;
              this.score += ENEMY_SPECS[e.type].scoreValue;
            }
          }
        }
        emitSoundEvent(this.soundBus, g.x, g.y, g.z, 38, 1.35, 'resonance_charge', this.simTime, 'low', 1.2);
      } else if (g.kind === 'jammer' && g.pulseTimer <= 0) {
        g.pulseTimer = 2.0;
        this.spawnBurst(g.x, g.y + 0.25, g.z, '#a78bfa', 5, 2.0);
      }

      const mesh = this.gadgetMeshes.get(g.id);
      if (mesh) {
        mesh.position.set(g.x, g.y + 0.05, g.z);
        mesh.rotation.y += dt * 3.5;
      }
      if (g.life <= 0) {
        if (mesh) {
          this.scene.remove(mesh);
          this.disposeObjectGeometries(mesh);
          this.gadgetMeshes.delete(g.id);
        }
        this.deployedGadgets.splice(i, 1);
      }
    }

    // Step enemy AI
    const diff = DIFFICULTY_MAP[this.profile.difficulty];
    const stepRes = stepEnemies(
      this.enemies,
      { x: this.px, y: this.py, z: this.pz },
      this.crouching,
      this.level.colliders,
      this.level.waypointMap,
      this.soundBus,
      this.simTime,
      dt,
      {
        difficulty: diff,
        waterVolumes: this.level.waterVolumes,
        jammerActive: this.jammerActiveTimer > 0,
      }
    );

    if (stepRes.screamerPulse > 0) {
      this.screamerDisrupt = Math.min(1, Math.max(this.screamerDisrupt, stepRes.screamerPulse));
      this.audio.playScreamerPulse();
      this.pushNotice('Acoustic disruption pulse detected!', 2.0);
    }

    if (stepRes.reinforceTriggered) {
      let spawned = 0;
      for (const e of this.enemies) {
        if (!e.active && e.id.startsWith('e_rf_')) {
          e.active = true;
          e.state = 'pursue';
          e.lastSeenPos = { x: this.px, y: this.py, z: this.pz };
          e.lastSeenTime = this.simTime;
          const rig = this.enemyRigs.get(e.id);
          if (rig) rig.group.visible = true;
          spawned++;
        }
      }
      if (spawned > 0) this.pushNotice('Reinforcements dispatched! Deploy a Jammer!', 3.2);
    }

    for (const atk of stepRes.attacks) {
      const dx = atk.from.x - this.px;
      const dz = atk.from.z - this.pz;
      const rightX = Math.cos(this.yaw);
      const rightZ = -Math.sin(this.yaw);
      const pan = clamp((dx * rightX + dz * rightZ) / 22, -1, 1);
      this.audio.playEnemyShoot(atk.enemyType, pan);
      this.spawnTracer(
        _vA.set(atk.from.x, atk.from.y, atk.from.z),
        _vB.set(atk.to.x, atk.to.y, atk.to.z),
        atk.enemyType === 'guardian' ? '#fbbf24' : atk.enemyType === 'warden' ? '#a78bfa' : '#f59e0b'
      );
      if (atk.hitPlayer && this.phase === 'playing') {
        this.applyPlayerDamage(atk.damage, atk.from);
        if (this.hp <= 0) return;
      }
    }

    // Sync enemy 3D rigs
    for (const e of this.enemies) {
      const rig = this.enemyRigs.get(e.id);
      if (!rig) continue;
      rig.group.visible = e.active && e.destroyTimer < 1;
      if (!rig.group.visible) continue;

      rig.group.position.set(e.x, e.y, e.z);
      rig.group.rotation.y = e.yaw;

      if (e.state === 'destroyed') {
        rig.body.rotation.x = e.destroyTimer * 1.15;
        rig.body.position.y = -e.destroyTimer * 0.45;
        const s = Math.max(0.05, 1 - e.destroyTimer * 0.85);
        rig.group.scale.set(s, s, s);
      } else {
        rig.group.scale.set(1, 1, 1);
        rig.body.rotation.x = e.state === 'stagger' || e.state === 'stunned' ? -0.22 : 0;
        const moving = Math.hypot(e.vx, e.vz) > 0.25;
        const swing = moving ? Math.sin(e.bobPhase) * 0.42 : 0;
        rig.leftLeg.rotation.x = swing;
        rig.rightLeg.rotation.x = -swing;
        rig.body.position.y = moving ? Math.abs(Math.sin(e.bobPhase)) * 0.06 : 0;
      }

      if (ENEMY_SPECS[e.type].isBoss && e.bossPhase > this.lastBossPhase) {
        this.lastBossPhase = e.bossPhase;
      }

      if (e.empTimer > 0) {
        rig.opticMat.emissive.copy(_empCol);
        rig.opticMat.emissiveIntensity = 3.2;
      } else if (e.windupTimer > 0) {
        rig.opticMat.emissive.set('#ef4444');
        rig.opticMat.emissiveIntensity = 4.2 + Math.sin(this.simTime * 40) * 1.8;
      } else if (e.state === 'investigate' || e.state === 'search') {
        rig.opticMat.emissive.set('#22d3ee');
        rig.opticMat.emissiveIntensity = 2.6;
      } else {
        rig.opticMat.emissive.set(
          e.type === 'lurker' || e.type === 'warden'
            ? '#ef4444'
            : e.type === 'wraith'
              ? '#a78bfa'
              : e.type === 'screamer'
                ? '#38bdf8'
                : e.type === 'overseer'
                  ? '#6ee7b7'
                  : e.type === 'guardian'
                    ? '#fbbf24'
                    : '#f59e0b'
        );
        rig.opticMat.emissiveIntensity = 2.4;
      }

      for (let k = 0; k < rig.flashMaterials.length; k++) {
        const m = rig.flashMaterials[k];
        if (ENEMY_SPECS[e.type].camo) {
          m.opacity = m === rig.opticMat ? Math.max(0.35, e.camoAlpha) : e.camoAlpha;
        }
        if (e.hitFlashTimer > 0) {
          m.emissive.copy(_flashCol);
          m.emissiveIntensity = 2.2;
        } else if (m !== rig.opticMat) {
          m.emissive.copy(rig.baseEmissive[k]);
          m.emissiveIntensity = e.empTimer > 0 ? 0.5 : 0;
        }
      }

      if (rig.shieldMat) {
        rig.shieldMat.opacity = e.empTimer > 0 ? 0.08 : e.shieldFlashTimer > 0 ? 0.85 : 0.36;
        rig.shieldMat.emissive.copy(
          e.shieldFlashTimer > 0 ? _shieldHitCol : e.empTimer > 0 ? _empCol : new THREE.Color('#0891b2')
        );
      }

      rig.scanRing.visible = e.scannedTimer > 0 && e.state !== 'destroyed';
      if (rig.scanRing.visible) {
        const pulse = 1 + Math.sin(this.simTime * 8) * 0.1;
        rig.scanRing.scale.set(pulse, pulse, 1);
      }
    }

    // Extraction check
    const missionSnap = computeMissionSnapshot({
      operationId: this.operationId,
      zone: getZoneAt(this.pz, this.operationId),
      coresCollected: this.coresCollected,
      enemies: this.enemies,
      interactables: this.interactables,
      finalWaveActive: this.finalWaveActive,
      playerZ: this.pz,
      waterDrained: this.waterDrained,
      powerRestored: this.powerRestored,
      lasersDisabled: this.lasersDisabled,
      alarmTriggered: this.alarmTriggered,
      jammerActiveTimer: this.jammerActiveTimer,
      choirChoice: this.choirChoice,
    });
    if (missionSnap.extractionUnlocked) {
      this.builtLevel.extractionDoorMat.emissive.set('#6ee7b7');
      this.builtLevel.extractionLight.color.set('#6ee7b7');
      const dEx = Math.hypot(this.px - this.level.extraction.x, this.pz - this.level.extraction.z);
      if (dEx < this.level.extraction.radius) {
        this.finishMission(true);
        return;
      }
    }

    // Camera & Weapon kinematics
    const targetEye = this.crouching ? PLAYER_CONSTANTS.eyeCrouch : PLAYER_CONSTANTS.eyeStand;
    this.eyeOffsetY = THREE.MathUtils.damp(this.eyeOffsetY, targetEye, 12, dt);
    this.adsBlend = THREE.MathUtils.damp(this.adsBlend, this.ads ? 1 : 0, 14, dt);
    this.recoilPitchOffset = THREE.MathUtils.damp(this.recoilPitchOffset, 0, 11, dt);
    this.recoilKickZ = THREE.MathUtils.damp(this.recoilKickZ, 0, 13, dt);

    const shake = this.trauma * this.trauma;
    const shakeX = (Math.random() - 0.5) * 0.045 * shake;
    const shakeY = (Math.random() - 0.5) * 0.045 * shake;

    const targetFov = this.settings.fov + effWeapon.adsFovDelta * this.adsBlend + (sprinting ? 4.5 : 0);
    if (Math.abs(this.camera.fov - targetFov) > 0.1) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 10, dt);
      this.camera.updateProjectionMatrix();
    }

    const headBobY = this.grounded && moveMag > 0.1 ? Math.sin(this.walkDist * 2.4) * (sprinting ? 0.055 : 0.032) : 0;
    this.camera.position.set(this.px, this.py + this.eyeOffsetY + headBobY, this.pz);
    this.camera.rotation.set(this.pitch + this.recoilPitchOffset + shakeY, this.yaw + shakeX, 0, 'YXZ');

    const activeRig = this.weaponRigs[this.activeWeapon];
    const hipX = 0.22;
    const hipY = -0.2;
    const hipZ = -0.34;
    const adsX = 0.0;
    const adsOffsets: Record<WeaponId, [number, number]> = {
      arc9: [-0.068, -0.26],
      kestrel: [-0.095, -0.23],
      morrow12: [-0.088, -0.24],
      vesper: [-0.082, -0.2],
      hush: [-0.09, -0.25],
      bastion: [-0.102, -0.22],
    };
    const [adsY, adsZ] = adsOffsets[this.activeWeapon];
    const bobX = Math.cos(this.walkDist * 1.2) * (this.ads ? 0.002 : 0.011);
    const bobY = Math.sin(this.walkDist * 2.4) * (this.ads ? 0.002 : 0.01);
    const reloadDip = this.reloading ? Math.sin((1 - this.reloadTimer / effWeapon.reloadTime) * Math.PI) * -0.18 : 0;
    const switchNorm = Math.min(1, this.weaponSwitchTimer / Math.max(0.01, this.weaponSwitchDuration));
    const switchDip = this.weaponSwitchTimer > 0 ? Math.sin(switchNorm * Math.PI) * -0.24 : 0;

    this.weaponRoot.position.set(
      THREE.MathUtils.lerp(hipX, adsX, this.adsBlend) + bobX,
      THREE.MathUtils.lerp(hipY, adsY, this.adsBlend) + bobY + reloadDip + switchDip,
      THREE.MathUtils.lerp(hipZ, adsZ, this.adsBlend) + this.recoilKickZ
    );
    this.weaponRoot.rotation.set(
      this.recoilPitchOffset * 1.4 + (this.reloading ? -0.32 : 0),
      0,
      sprinting ? 0.16 : 0
    );
    activeRig.bolt.position.z = this.recoilKickZ * 1.25;
    activeRig.chargeStrip.emissiveIntensity = this.reloading
      ? 0.4 + Math.sin(this.simTime * 18) * 0.35
      : 0.6 + (this.weaponAmmo[this.activeWeapon] / effWeapon.magSize) * 1.6;

    if (this.muzzleFlashTimer > 0) {
      this.muzzleFlashTimer -= dt;
      activeRig.muzzleFlash.visible = !effWeapon.suppressed;
      activeRig.muzzleFlash.rotation.z = Math.random() * Math.PI;
      activeRig.muzzleLight.intensity = effWeapon.suppressed ? 0.8 : 3.2;
    } else {
      activeRig.muzzleFlash.visible = false;
      activeRig.muzzleLight.intensity = 0;
    }

    this.updateParticles(dt);

    this.hudEmitTimer += dt;
    if (this.hudEmitTimer >= 0.065) {
      this.hudEmitTimer = 0;
      this.emitHud();
    }
  }

  private applyPlayerDamage(rawDmg: number, fromPos: { x: number; y: number; z: number }) {
    // Armor absorbs 65% of incoming damage while charged
    let hpDmg = rawDmg;
    if (this.armor > 0) {
      const absorbed = Math.min(this.armor, Math.ceil(rawDmg * 0.65));
      this.armor -= absorbed;
      hpDmg = rawDmg - absorbed;
    }
    this.hp = Math.max(0, this.hp - hpDmg);
    this.damageTaken += rawDmg;
    this.damageFlash = 0.85;
    this.trauma = Math.min(1, this.trauma + 0.28);
    const angleWorld = Math.atan2(fromPos.x - this.px, -(fromPos.z - this.pz));
    this.damageDirAngle = normalizeAngle(angleWorld + this.yaw);
    this.damageDirTimer = 0.9;
    this.audio.playPlayerHurt();
    if (this.hp <= 0) {
      this.finishMission(false);
    }
  }

  private updateParticles(dt: number) {
    let dirty = false;
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      dirty = true;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        _dummy.position.set(0, -100, 0);
        _dummy.scale.set(0, 0, 0);
        _dummy.updateMatrix();
        this.particleMesh.setMatrixAt(i, _dummy.matrix);
        continue;
      }
      p.vy -= 12 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      const s = p.scale * (p.life / p.maxLife);
      _dummy.position.set(p.x, p.y, p.z);
      _dummy.scale.set(s, s, s);
      _dummy.rotation.set(p.life * 8, p.life * 5, 0);
      _dummy.updateMatrix();
      this.particleMesh.setMatrixAt(i, _dummy.matrix);
      this.particleMesh.setColorAt(i, p.color);
    }
    if (dirty) {
      this.particleMesh.instanceMatrix.needsUpdate = true;
      if (this.particleMesh.instanceColor) this.particleMesh.instanceColor.needsUpdate = true;
    }

    for (const t of this.tracers) {
      if (t.life > 0) {
        t.life -= dt;
        t.mat.opacity = Math.max(0, t.life / 0.095);
        if (t.life <= 0) t.mesh.visible = false;
      }
    }
  }

  private projectMarker(
    id: string,
    kind: ProjectedMarker['kind'],
    label: string,
    wx: number,
    wy: number,
    wz: number,
    extra?: Partial<ProjectedMarker>
  ): ProjectedMarker | null {
    _vA.set(wx, wy, wz).project(this.camera);
    const onScreen = _vA.z >= -1 && _vA.z <= 1 && Math.abs(_vA.x) <= 0.96 && Math.abs(_vA.y) <= 0.92;
    if (_vA.z > 1) return null;
    const distance = Math.hypot(wx - this.px, wz - this.pz);
    return {
      id,
      kind,
      label,
      screenX: _vA.x * 0.5 + 0.5,
      screenY: -_vA.y * 0.5 + 0.5,
      distance,
      onScreen,
      ...extra,
    };
  }

  private emitHud() {
    const zone = getZoneAt(this.pz, this.operationId);
    const mission = computeMissionSnapshot({
      operationId: this.operationId,
      zone,
      coresCollected: this.coresCollected,
      enemies: this.enemies,
      interactables: this.interactables,
      finalWaveActive: this.finalWaveActive,
      playerZ: this.pz,
      waterDrained: this.waterDrained,
      powerRestored: this.powerRestored,
      lasersDisabled: this.lasersDisabled,
      alarmTriggered: this.alarmTriggered,
      jammerActiveTimer: this.jammerActiveTimer,
      choirChoice: this.choirChoice,
    });
    const eff = this.getEffectiveWeapon(this.activeWeapon);
    const baseSpec = WEAPON_SPECS[this.activeWeapon];
    const pStats = computePlayerStats(this.profile.skills);
    const fwdX = -Math.sin(this.yaw);
    const fwdZ = -Math.cos(this.yaw);
    const vault = this.phase === 'playing' ? findVaultTarget(this.px, this.py, this.pz, fwdX, fwdZ, this.level.colliders) : null;

    let nearCore = false;
    for (const c of this.cores) {
      if (!c.collected && Math.hypot(c.spec.x - this.px, c.spec.z - this.pz) < 3.4) {
        nearCore = true;
        break;
      }
    }
    const nearInter = this.phase === 'playing' ? this.findNearbyInteractable() : null;

    const markers: ProjectedMarker[] = [];
    if (this.phase === 'playing') {
      if (mission.extractionUnlocked) {
        const m = this.projectMarker('extraction', 'extraction', 'EXTRACT', this.level.extraction.x, 3.2, this.level.extraction.z);
        if (m) markers.push(m);
      } else {
        const nextCore = this.cores.find((c) => !c.collected);
        if (nextCore) {
          const m = this.projectMarker(nextCore.spec.id, 'core', `CORE 0${nextCore.spec.index}`, nextCore.spec.x, 3.1, nextCore.spec.z);
          if (m) markers.push(m);
        }
      }
      for (const e of this.enemies) {
        if (!e.active || e.state === 'destroyed') continue;
        const isBoss = ENEMY_SPECS[e.type].isBoss;
        const dist = Math.hypot(e.x - this.px, e.z - this.pz);
        const playerZone = getZoneAt(this.pz, this.operationId);
        const bossRevealed =
          isBoss &&
          (dist < 56 ||
            e.alertness > 0.25 ||
            e.scannedTimer > 0 ||
            playerZone === 'reactor' ||
            playerZone === 'zone3');
        if (!bossRevealed && e.scannedTimer <= 0) continue;
        const m = this.projectMarker(
          e.id,
          isBoss ? 'boss' : 'enemy',
          ENEMY_SPECS[e.type].name.toUpperCase(),
          e.x,
          e.y + ENEMY_SPECS[e.type].height + 0.45,
          e.z,
          { enemyType: e.type, enemyState: e.state, hpRatio: e.hp / e.maxHp }
        );
        if (m) markers.push(m);
      }
      for (const g of this.deployedGadgets) {
        const m = this.projectMarker(`g_${g.id}`, 'decoy', GADGET_MAP[g.kind].shortLabel, g.x, g.y + 0.65, g.z);
        if (m) markers.push(m);
      }
    }

    const activeParticles = this.particles.reduce((acc, p) => (p.active ? acc + 1 : acc), 0);

    this.callbacks.onHudUpdate({
      phase: this.phase,
      hp: Math.round(this.hp),
      maxHp: this.maxHp,
      armor: Math.round(this.armor),
      maxArmor: this.maxArmor,
      damageGhostHp: Math.round(this.damageGhostHp),
      weaponId: this.activeWeapon,
      weaponFireMode: baseSpec.fireMode,
      primaryWeapon: this.profile.primaryWeapon,
      secondaryWeapon: this.profile.secondaryWeapon,
      ammo: this.weaponAmmo[this.activeWeapon],
      magSize: eff.magSize,
      reserve: this.weaponReserve[this.activeWeapon],
      reloading: this.reloading,
      reloadProgress: this.reloading ? clamp(1 - this.reloadTimer / eff.reloadTime, 0, 1) : 0,
      ads: this.ads,
      crouching: this.crouching,
      sprinting: (this.keys.has('ShiftLeft') || this.touchSprint) && !this.crouching && !this.ads,
      inWater: this.inWater,
      screamerDisrupt: this.screamerDisrupt,
      canInteract: nearCore || nearInter !== null,
      interactLabel: nearCore ? 'Recover Core' : nearInter ? nearInter.label : vault ? 'Vault' : '',
      canVault: vault !== null,
      spreadPx: Math.round(
        (this.ads ? 6 : 14) +
          this.recoilKickZ * 180 +
          (this.isMoveKeyHeld() || Math.hypot(this.touchMoveX, this.touchMoveY) > 0.2 ? 6 : 0)
      ),
      hitmarkerKind: this.hitmarkerKind,
      hitmarkerRegion: this.hitmarkerRegion,
      hitmarkerSeq: this.hitmarkerSeq,
      damageFlash: this.damageFlash,
      damageDirAngle: this.damageDirAngle,
      scannerCooldown: this.scannerCooldown,
      scannerMaxCooldown: pStats.scannerCooldown,
      scannerActive: this.scannerActiveTimer,
      gadgetSlots: this.gadgetSlots.map((gs) => ({
        id: gs.id,
        label: GADGET_MAP[gs.id].shortLabel,
        charges: gs.charges,
        maxCharges: gs.maxCharges,
        cooldown: gs.cooldown,
      })),
      decoys: this.gadgetSlots[0].charges,
      maxDecoys: this.gadgetSlots[0].maxCharges,
      decoyCooldown: this.gadgetSlots[0].cooldown,
      decoyActiveCount: this.deployedGadgets.length,
      noiseLevel: this.noiseLevel,
      highestAlert: getHighestAlert(this.enemies),
      mission,
      elapsedSeconds: this.elapsedSeconds,
      score: this.score,
      kills: this.kills,
      shotsFired: this.shotsFired,
      shotsHit: this.shotsHit,
      damageTaken: Math.round(this.damageTaken),
      eventNotice: this.eventNotice,
      playerX: this.px,
      playerZ: this.pz,
      playerYaw: this.yaw,
      markers,
      pointerLocked: this.pointerLocked,
      minimapEnemies: this.enemies
        .filter((e) => e.active && e.state !== 'destroyed')
        .map((e) => ({ x: e.x, z: e.z, type: e.type, state: e.state, scanned: e.scannedTimer > 0 })),
      minimapCores: this.cores.map((c) => ({ x: c.spec.x, z: c.spec.z, collected: c.collected })),
      minimapDecoys: this.deployedGadgets.map((d) => ({ x: d.x, z: d.z, kind: d.kind })),
      minimapInteractables: this.interactables.map((i) => ({ x: i.x, z: i.z, kind: i.kind, completed: Boolean(i.completed) })),
      extractionPos: { x: this.level.extraction.x, z: this.level.extraction.z },
      fpsEstimate: this.fpsEstimate,
      frameTimeMs: Number(this.lastFrameMs.toFixed(1)),
      drawCalls: this.renderer.info.render.calls,
      activeEnemiesCount: this.enemies.filter((e) => e.active && e.state !== 'destroyed').length,
      pooledParticlesActive: activeParticles,
      outcome: this.outcome,
    });
  }

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private startLoop() {
    this.lastTimestamp = performance.now();
    const tick = () => {
      if (this.disposed) return;
      const now = performance.now();
      const rawDt = Math.max(0.001, (now - this.lastTimestamp) / 1000);
      this.lastTimestamp = now;
      this.lastFrameMs = rawDt * 1000;

      this.fpsSamples.push(1 / rawDt);
      if (this.fpsSamples.length > 24) this.fpsSamples.shift();
      this.fpsEstimate = Math.round(
        this.fpsSamples.reduce((a, b) => a + b, 0) / this.fpsSamples.length
      );

      if (!this.isSoftwareGl && this.fpsSamples.length >= 24) {
        if (this.fpsEstimate < 34 && this.dynamicScale > 0.78) {
          this.dynamicScale = Math.max(0.75, this.dynamicScale - 0.08);
          this.applyPixelRatio();
        } else if (this.fpsEstimate > 55 && this.dynamicScale < 1.0) {
          this.dynamicScale = Math.min(1.0, this.dynamicScale + 0.05);
          this.applyPixelRatio();
        }
      }

      if (!this.contextLost) {
        this.stepSimulation(rawDt);
        this.renderer.render(this.scene, this.camera);
      }

      if (this.isSoftwareGl) {
        this.afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };
    this.frameId = this.isSoftwareGl ? window.setTimeout(tick, 16) : requestAnimationFrame(tick);
  }

  private onKeyDown = (e: KeyboardEvent) => {
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    if (this.modalOpen) return;

    if (this.phase === 'title') {
      if (e.code === 'Enter' || e.code === 'Space') {
        if (tag === 'BUTTON' || tag === 'A') return;
        e.preventDefault();
        this.startMission();
      }
      return;
    }
    if (e.code === 'Escape' || e.code === 'KeyP') {
      if (this.phase === 'playing') this.pause();
      else if (this.phase === 'paused') this.resume();
      return;
    }
    if (e.code === 'KeyM') {
      this.updateSettings({ ...this.settings, muted: !this.settings.muted });
      return;
    }
    if (this.phase !== 'playing') return;

    this.keys.add(e.code);
    if (e.code === 'Space') {
      e.preventDefault();
      this.triggerJump();
    } else if (e.code === 'KeyR') {
      this.triggerReload();
    } else if (e.code === 'KeyC' || e.code === 'ControlLeft') {
      this.toggleCrouch();
    } else if (e.code === 'KeyQ') {
      this.triggerWeaponSwitch();
    } else if (e.code === 'Digit1') {
      this.triggerWeaponSwitch(this.profile.primaryWeapon);
    } else if (e.code === 'Digit2') {
      this.triggerWeaponSwitch(this.profile.secondaryWeapon);
    } else if (e.code === 'KeyE') {
      this.triggerScanner();
    } else if (e.code === 'KeyG') {
      this.triggerGadget(0);
    } else if (e.code === 'KeyH') {
      this.triggerGadget(1);
    } else if (e.code === 'KeyF' || e.code === 'KeyV') {
      this.triggerInteractOrVault();
    }
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
  };

  private onMouseMove = (e: MouseEvent) => {
    if (this.phase !== 'playing' || this.modalOpen) return;
    if (this.pointerLocked || (e.buttons & 3) !== 0) {
      this.addLookDelta(e.movementX, e.movementY, false);
    }
  };

  private onMouseDown = (e: MouseEvent) => {
    if (this.phase !== 'playing' || this.modalOpen) return;
    const target = e.target as HTMLElement | null;
    if (target && target !== this.renderer.domElement) return;
    this.audio.unlock();
    if (e.button === 0) {
      this.mouseDown = true;
      if (!this.pointerLocked && window.innerWidth >= 900) {
        this.requestPointerLock();
      }
    } else if (e.button === 2) {
      this.ads = true;
    }
  };

  private onMouseUp = (e: MouseEvent) => {
    if (e.button === 0) {
      this.mouseDown = false;
      this.triggerPulledThisPress = false;
    } else if (e.button === 2) {
      this.ads = this.touchAds;
    }
  };

  private onContextMenu = (e: MouseEvent) => {
    if (this.phase === 'playing') e.preventDefault();
  };

  private onPointerLockChange = () => {
    this.pointerLocked = document.pointerLockElement === this.renderer.domElement;
    this.emitHud();
  };

  private onDeviceOrientation = (e: DeviceOrientationEvent) => {
    if (!this.settings.gyroEnabled || this.phase !== 'playing' || this.modalOpen) return;
    if (e.alpha === null || e.beta === null) return;
    if (!this.gyroActive) {
      this.gyroActive = true;
      this.gyroLastAlpha = e.alpha;
      this.gyroLastBeta = e.beta;
      return;
    }
    const rawDeltaAlpha = wrapAngleDegrees(e.alpha - (this.gyroLastAlpha ?? e.alpha));
    const rawDeltaBeta = wrapAngleDegrees(e.beta - (this.gyroLastBeta ?? e.beta));
    const da = rawDeltaAlpha * this.settings.gyroSensitivity * 0.015;
    const db = rawDeltaBeta * this.settings.gyroSensitivity * 0.012;
    this.gyroLastAlpha = e.alpha;
    this.gyroLastBeta = e.beta;
    if (Math.abs(da) < 0.25 && Math.abs(db) < 0.25) {
      this.yaw += da;
      this.pitch = clamp(this.pitch + db, -1.32, 1.32);
    }
  };

  private onBlur = () => {
    this.clearActiveInputs();
  };

  private onVisibilityChange = () => {
    if (document.hidden) {
      this.clearActiveInputs();
      if (this.phase === 'playing') this.pause();
    }
  };

  private onContextLost = (e: Event) => {
    e.preventDefault();
    this.contextLost = true;
    this.callbacks.onContextLostChange?.(true);
  };

  private onContextRestored = () => {
    this.contextLost = false;
    this.callbacks.onContextLostChange?.(false);
  };

  private bindEvents() {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('mousemove', this.onMouseMove);
    window.addEventListener('mouseup', this.onMouseUp);
    window.addEventListener('blur', this.onBlur);
    window.addEventListener('deviceorientation', this.onDeviceOrientation);
    document.addEventListener('pointerlockchange', this.onPointerLockChange);
    document.addEventListener('visibilitychange', this.onVisibilityChange);

    const canvas = this.renderer.domElement;
    canvas.addEventListener('mousedown', this.onMouseDown);
    canvas.addEventListener('contextmenu', this.onContextMenu);
    canvas.addEventListener('webglcontextlost', this.onContextLost);
    canvas.addEventListener('webglcontextrestored', this.onContextRestored);

    this.resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(1, Math.floor(entry.contentRect.width));
        const h = Math.max(1, Math.floor(entry.contentRect.height));
        this.camera.aspect = w / h;
        this.camera.updateProjectionMatrix();
        this.renderer.setSize(w, h, false);
        if (!this.contextLost) {
          this.renderer.render(this.scene, this.camera);
        }
      }
    });
    this.resizeObserver.observe(this.container);
  }

  public getLevelColliders() {
    return this.level.colliders;
  }

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('mousemove', this.onMouseMove);
    window.removeEventListener('mouseup', this.onMouseUp);
    window.removeEventListener('blur', this.onBlur);
    window.removeEventListener('deviceorientation', this.onDeviceOrientation);
    document.removeEventListener('pointerlockchange', this.onPointerLockChange);
    document.removeEventListener('visibilitychange', this.onVisibilityChange);

    const canvas = this.renderer.domElement;
    canvas.removeEventListener('mousedown', this.onMouseDown);
    canvas.removeEventListener('contextmenu', this.onContextMenu);
    canvas.removeEventListener('webglcontextlost', this.onContextLost);
    canvas.removeEventListener('webglcontextrestored', this.onContextRestored);

    this.resizeObserver?.disconnect();
    this.disposeObjectGeometries(this.weaponRoot);
    this.enemyRigs.forEach((rig) => this.disposeObjectGeometries(rig.group));
    this.cores.forEach((c) => this.disposeObjectGeometries(c.group));
    this.pickups.forEach((p) => this.disposeObjectGeometries(p.mesh));
    this.gadgetMeshes.forEach((m) => this.disposeObjectGeometries(m));
    if (this.scene.environment) {
      this.scene.environment.dispose();
      this.scene.environment = null;
    }
    this.builtLevel.dispose();
    this.mats.dispose();
    this.audio.dispose();
    this.particleMesh.geometry.dispose();
    (this.particleMesh.material as THREE.Material).dispose();
    this.scannerWaveMesh.geometry.dispose();
    this.scannerWaveMat.dispose();
    this.tracers.forEach((t) => {
      t.mesh.geometry.dispose();
      t.mat.dispose();
    });
    this.renderer.dispose();
    if (canvas.parentElement === this.container) {
      this.container.removeChild(canvas);
    }
  }

  private disposeObjectGeometries(root: THREE.Object3D) {
    root.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
      }
    });
  }
}
