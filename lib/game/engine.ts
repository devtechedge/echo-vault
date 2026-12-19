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
import { buildLevelGeometry, BuiltLevel } from './levelBuilder';
import { buildLevelData, getZoneAt, LevelDefinition } from './levelData';
import { calculateFinalScore, computeMissionSnapshot, saveBestScore } from './mission';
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
import { createMaterialLibrary, MaterialLibrary } from './textures';
import {
  BestScoreRecord,
  DecoyEntity,
  ENEMY_SPECS,
  EnemyActor,
  GamePhase,
  GameSettings,
  HudSnapshot,
  PLAYER_CONSTANTS,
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

export interface EngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onBestScoreUpdate: (record: BestScoreRecord) => void;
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

// Pre-allocated module-scope scratch objects to eliminate GC inside animation loop
const _vA = new THREE.Vector3();
const _vB = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _dummy = new THREE.Object3D();
const _colTmp = new THREE.Color();
const _flashCol = new THREE.Color(0xffffff);
const _shieldHitCol = new THREE.Color('#67e8f9');

export class EchoVaultEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;
  private settings: GameSettings;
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
  private targetSwitchWeapon: WeaponId | null = null;
  private weaponAmmo: Record<WeaponId, number> = {
    kestrel: WEAPON_SPECS.kestrel.magSize,
    arc9: WEAPON_SPECS.arc9.magSize,
  };
  private weaponReserve: Record<WeaponId, number> = {
    kestrel: WEAPON_SPECS.kestrel.startReserve,
    arc9: WEAPON_SPECS.arc9.startReserve,
  };

  private enemies: EnemyActor[] = [];
  private enemyRigs = new Map<string, EnemyRig>();
  private cores: CoreRuntime[] = [];
  private pickups: PickupRuntime[] = [];
  private decoys: DecoyEntity[] = [];
  private decoyMeshes = new Map<number, THREE.Group>();
  private nextDecoyId = 1;
  private soundBus = createSoundBus();

  // Pooled particles (InstancedMesh) & tracers
  private particleMesh: THREE.InstancedMesh;
  private particles: ParticleSlot[] = [];
  private particleCursor = 0;
  private tracers: TracerSlot[] = [];

  // Scanner wave ring effect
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
  private yaw = 0; // 0 looks along -Z
  private pitch = 0;
  private grounded = true;
  private coyoteTimer = 0;
  private jumpBufferTimer = 0;
  private crouching = false;
  private eyeOffsetY = PLAYER_CONSTANTS.eyeStand;
  private walkDist = 0;
  private footstepDist = 0;
  private hp = PLAYER_CONSTANTS.maxHp;
  private damageGhostHp = PLAYER_CONSTANTS.maxHp;
  private damageFlash = 0;
  private damageDirAngle: number | null = null;
  private damageDirTimer = 0;

  // Vault interpolation state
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
  private hitmarkerSeq = 0;
  private noiseLevel = 0;

  // Tools
  private scannerCooldown = 0;
  private scannerActiveTimer = 0;
  private decoyCount = 2;
  private decoyCooldown = 0;

  // Mission & stats
  private coresCollected = new Set<number>();
  private finalWaveActive = false;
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

  // Input state (unified keyboard + mouse + touch + gyro)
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

  // Loop & performance tracking
  private frameId = 0;
  private lastTimestamp = 0;
  private disposed = false;
  private hudEmitTimer = 0;
  private fpsSamples: number[] = [];
  private fpsEstimate = 60;
  private dynamicScale = 1.0;
  private resizeObserver: ResizeObserver | null = null;
  private contextLost = false;

  constructor(container: HTMLElement, settings: GameSettings, callbacks: EngineCallbacks) {
    this.container = container;
    this.settings = { ...settings };
    this.callbacks = callbacks;
    this.isSoftwareGl = detectSoftwareGl();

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
    this.scene.background = new THREE.Color('#0e1419');
    this.scene.fog = new THREE.FogExp2('#0e1419', 0.0155);

    // Mandatory studio environment map for crisp steel/copper/glass PBR reflections
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(settings.fov, width / Math.max(1, height), 0.08, 180);
    this.camera.rotation.order = 'YXZ';
    this.scene.add(this.camera);

    // Warm/cool 3-point lighting rig
    const hemi = new THREE.HemisphereLight('#92b8d4', '#1d2228', 0.92);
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

    // Build level & PBR materials
    this.mats = createMaterialLibrary(this.renderer, this.isSoftwareGl);
    this.level = buildLevelData();
    this.builtLevel = buildLevelGeometry(this.level, this.mats, settings.quality, this.isSoftwareGl);
    this.scene.add(this.builtLevel.group);

    // First-person weapon rigs mounted to camera
    this.weaponRigs = {
      kestrel: buildWeaponRig('kestrel', this.mats),
      arc9: buildWeaponRig('arc9', this.mats),
    };
    this.weaponRoot.add(this.weaponRigs.kestrel.group);
    this.weaponRoot.add(this.weaponRigs.arc9.group);
    this.weaponRigs.arc9.group.visible = false;
    this.weaponRoot.position.set(0.22, -0.2, -0.34);
    this.weaponRoot.visible = false; // Hidden during title tour
    this.camera.add(this.weaponRoot);

    // Pooled spark/fragment particles (InstancedMesh)
    const maxParticles = 120;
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

    // Pooled tracer lines
    for (let i = 0; i < 12; i++) {
      const geo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(0, 0, -1)]);
      const mat = new THREE.LineBasicMaterial({ color: '#22d3ee', transparent: true, opacity: 0 });
      const line = new THREE.Line(geo, mat);
      line.visible = false;
      this.scene.add(line);
      this.tracers.push({ mesh: line, mat, life: 0 });
    }

    // Echo Scanner expanding wave ring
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

  private initEntities() {
    // Clear existing entities if restarting
    for (const rig of this.enemyRigs.values()) this.scene.remove(rig.group);
    this.enemyRigs.clear();
    for (const c of this.cores) this.scene.remove(c.group);
    this.cores = [];
    for (const p of this.pickups) this.scene.remove(p.mesh);
    this.pickups = [];
    for (const m of this.decoyMeshes.values()) this.scene.remove(m);
    this.decoyMeshes.clear();
    this.decoys = [];
    this.soundBus = createSoundBus();

    // Enemies
    this.enemies = this.level.spawns.map((s) => {
      const e = createEnemyFromSpawn(s);
      const rig = buildEnemyRig(e.type, this.mats);
      rig.group.position.set(e.x, e.y, e.z);
      rig.group.rotation.y = e.yaw;
      rig.group.visible = e.active;
      this.scene.add(rig.group);
      this.enemyRigs.set(e.id, rig);
      return e;
    });

    // Signal Cores
    for (const spec of this.level.cores) {
      const built = buildCorePedestal(this.mats);
      built.group.position.set(spec.x, spec.y, spec.z);
      this.scene.add(built.group);
      this.cores.push({ spec, collected: false, ...built });
    }

    // Pickups
    for (const spec of this.level.pickups) {
      const mesh = buildPickupMesh(spec.kind, this.mats);
      mesh.position.set(spec.x, spec.y, spec.z);
      this.scene.add(mesh);
      this.pickups.push({ spec, collected: false, mesh });
    }

    // Reset Extraction door to locked red
    this.builtLevel.extractionDoorMat.emissive.set('#ef4444');
    this.builtLevel.extractionLight.color.set('#ef4444');
  }

  private applyPixelRatio() {
    if (this.isSoftwareGl) {
      this.renderer.setPixelRatio(1);
      return;
    }
    const maxCap = this.settings.quality === 'low' ? 1.0 : this.settings.quality === 'medium' ? 1.5 : 2.0;
    this.renderer.setPixelRatio(Math.max(0.75, Math.min(window.devicePixelRatio || 1, maxCap) * this.dynamicScale));
  }

  private setBodyState(phase: GamePhase) {
    if (typeof document === 'undefined') return;
    document.body.dataset.state =
      phase === 'victory' || phase === 'defeat' ? 'gameover' : phase;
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

  public startMission() {
    this.audio.unlock();
    this.audio.setAmbientPaused(false);
    this.keys.clear();
    this.mouseDown = false;
    this.touchFire = false;
    this.touchAds = false;
    this.touchMoveX = 0;
    this.touchMoveY = 0;
    this.touchSprint = false;
    this.triggerPulledThisPress = false;
    this.gyroActive = false;
    this.gyroLastAlpha = null;
    this.gyroLastBeta = null;
    this.noiseLevel = 0;

    // Reset player & simulation state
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
    this.eyeOffsetY = PLAYER_CONSTANTS.eyeStand;
    this.vaulting = false;
    this.hp = PLAYER_CONSTANTS.maxHp;
    this.damageGhostHp = PLAYER_CONSTANTS.maxHp;
    this.damageFlash = 0;
    this.damageDirAngle = null;
    this.damageDirTimer = 0;

    this.activeWeapon = 'kestrel';
    this.weaponSwitchTimer = 0;
    this.targetSwitchWeapon = null;
    this.weaponRigs.kestrel.group.visible = true;
    this.weaponRigs.arc9.group.visible = false;
    this.weaponAmmo = {
      kestrel: WEAPON_SPECS.kestrel.magSize,
      arc9: WEAPON_SPECS.arc9.magSize,
    };
    this.weaponReserve = {
      kestrel: WEAPON_SPECS.kestrel.startReserve,
      arc9: WEAPON_SPECS.arc9.startReserve,
    };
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

    this.scannerCooldown = 0;
    this.scannerActiveTimer = 0;
    this.scannerWaveActive = false;
    this.scannerWaveMesh.visible = false;
    this.decoyCount = 2;
    this.decoyCooldown = 0;

    this.coresCollected.clear();
    this.finalWaveActive = false;
    this.elapsedSeconds = 0;
    this.score = 0;
    this.kills = 0;
    this.shotsFired = 0;
    this.shotsHit = 0;
    this.damageTaken = 0;
    this.outcome = null;
    this.pushNotice('Mission started — Recover 3 Signal Cores', 3.4);

    this.initEntities();
    this.weaponRoot.visible = true;
    this.phase = 'playing';
    this.setBodyState('playing');
    this.emitHud();

    // Attempt fullscreen / landscape orientation lock gracefully on explicit user gesture
    try {
      const ori = screen.orientation as unknown as { lock?: (o: string) => Promise<void> };
      if (typeof window !== 'undefined' && window.innerWidth <= 960 && ori?.lock) {
        ori.lock('landscape').catch(() => undefined);
      }
    } catch {
      // Orientation lock unsupported — rotate overlay handles gracefully
    }
  }

  public setModalOpen(open: boolean) {
    this.modalOpen = open;
    if (open) {
      this.clearActiveInputs();
    }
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
      // Ignore in sandboxed/mobile browsers
    }
  }

  private exitPointerLock() {
    try {
      if (document.pointerLockElement) document.exitPointerLock?.();
    } catch {
      // ignore
    }
  }

  // Touch & external action hooks
  public setTouchMove(x: number, y: number, sprinting: boolean) {
    this.touchMoveX = clamp(x, -1, 1);
    this.touchMoveY = clamp(y, -1, 1);
    this.touchSprint = sprinting;
  }

  public addLookDelta(dxPx: number, dyPx: number, isTouch = false) {
    if (this.phase !== 'playing') return;
    const sens = (isTouch ? 0.0044 : 0.0022) * this.settings.sensitivity;
    const ySign = this.settings.invertY ? 1 : -1;
    this.yaw -= dxPx * sens;
    this.pitch = clamp(this.pitch + dyPx * sens * ySign, -1.32, 1.32);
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
    const spec = WEAPON_SPECS[this.activeWeapon];
    if (this.weaponAmmo[this.activeWeapon] >= spec.magSize) return;
    if (this.weaponReserve[this.activeWeapon] <= 0) return;
    this.reloading = true;
    this.reloadTimer = spec.reloadTime;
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
    const next: WeaponId = to ?? (this.activeWeapon === 'kestrel' ? 'arc9' : 'kestrel');
    if (next === this.activeWeapon) return;
    this.targetSwitchWeapon = next;
    this.weaponSwitchTimer = 0.28;
    this.reloading = false;
    this.reloadTimer = 0;
    this.audio.playReload();
  }

  public triggerScanner() {
    if (this.phase !== 'playing' || this.scannerCooldown > 0) return;
    this.scannerCooldown = PLAYER_CONSTANTS.scannerCooldown;
    this.scannerActiveTimer = PLAYER_CONSTANTS.scannerDuration;
    this.scannerWaveRadius = 1.0;
    this.scannerWaveActive = true;
    this.scannerWaveMesh.position.set(this.px, this.py + 0.25, this.pz);
    this.scannerWaveMesh.visible = true;
    this.audio.playScanner();
    this.audio.vibrate([15, 25, 15]);

    let found = 0;
    for (const e of this.enemies) {
      if (!e.active || e.state === 'destroyed') continue;
      const d = Math.hypot(e.x - this.px, e.z - this.pz);
      if (d <= PLAYER_CONSTANTS.scannerRadius) {
        e.scannedTimer = PLAYER_CONSTANTS.scannerDuration;
        found++;
      }
    }
    this.pushNotice(found > 0 ? `Echo scan: ${found} hostile${found === 1 ? '' : 's'} tagged` : 'Echo scan: sector clear', 2.2);
  }

  public triggerDecoy() {
    if (this.phase !== 'playing' || this.decoyCooldown > 0 || this.decoyCount <= 0) return;
    this.decoyCount--;
    this.decoyCooldown = PLAYER_CONSTANTS.decoyCooldown;
    this.audio.playDecoyPing();

    const fwdX = -Math.sin(this.yaw);
    const fwdZ = -Math.cos(this.yaw);
    const cosP = Math.cos(this.pitch);
    const id = this.nextDecoyId++;
    const entity: DecoyEntity = {
      id,
      x: this.px + fwdX * 0.7,
      y: this.py + 1.35,
      z: this.pz + fwdZ * 0.7,
      vx: fwdX * cosP * 11.5,
      vy: Math.sin(this.pitch) * 8.0 + 3.2,
      vz: fwdZ * cosP * 11.5,
      landed: false,
      life: PLAYER_CONSTANTS.decoyLife,
      pulseTimer: 0.25,
    };
    this.decoys.push(entity);
    const mesh = buildDecoyMesh(this.mats);
    mesh.position.set(entity.x, entity.y, entity.z);
    this.scene.add(mesh);
    this.decoyMeshes.set(id, mesh);
    this.pushNotice('Acoustic Decoy deployed', 2.0);
  }

  public triggerInteractOrVault() {
    if (this.phase !== 'playing') return;
    // Check vault first
    const fwdX = -Math.sin(this.yaw);
    const fwdZ = -Math.cos(this.yaw);
    const vault = findVaultTarget(this.px, this.py, this.pz, fwdX, fwdZ, this.level.colliders);
    if (vault && !this.vaulting) {
      this.vaulting = true;
      this.vaultTimer = 0;
      this.vaultStart.set(this.px, this.py, this.pz);
      this.vaultEnd.set(vault.targetX, vault.targetY, vault.targetZ);
      this.grounded = false;
      this.noiseLevel = Math.max(this.noiseLevel, 0.55);
      emitSoundEvent(this.soundBus, this.px, this.py, this.pz, 14, 0.55, 'player_vault', this.simTime);
      this.audio.playFootstep(true);
      return;
    }

    // Also allow manual pickup of nearby Signal Core
    for (const c of this.cores) {
      if (c.collected) continue;
      if (Math.hypot(c.spec.x - this.px, c.spec.z - this.pz) < 3.4) {
        this.collectCore(c);
        return;
      }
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
      this.pushNotice('Signal Core 03 recovered — Final Wave inbound!', 4.0);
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
    const spec = WEAPON_SPECS[this.activeWeapon];
    if (this.reloading || this.weaponSwitchTimer > 0 || this.fireCooldown > 0) return;
    if (this.weaponAmmo[this.activeWeapon] <= 0) {
      this.triggerReload();
      return;
    }

    this.weaponAmmo[this.activeWeapon]--;
    this.fireCooldown = spec.fireInterval;
    this.shotsFired++;
    this.muzzleFlashTimer = 0.05;
    this.recoilKickZ = Math.min(0.11, this.recoilKickZ + spec.recoilKickZ);
    this.recoilPitchOffset = Math.min(0.09, this.recoilPitchOffset + spec.recoilPitch);
    this.yaw += (Math.random() - 0.5) * spec.recoilYaw;
    this.trauma = Math.min(1, this.trauma + (this.activeWeapon === 'arc9' ? 0.14 : 0.09));
    this.noiseLevel = 1.0;

    emitSoundEvent(
      this.soundBus,
      this.px,
      this.py + 1.2,
      this.pz,
      spec.soundRadius,
      spec.soundIntensity,
      'player_fire',
      this.simTime
    );
    this.audio.playShoot(this.activeWeapon);

    // Ray origin from camera eye
    const eyeY = this.py + this.eyeOffsetY;
    const camPos = { x: this.px, y: eyeY, z: this.pz };
    _dir.set(0, 0, -1).applyQuaternion(this.camera.quaternion).normalize();

    // Modest aim assist when firing (pulls slightly toward closest enemy inside narrow reticle cone)
    if (this.settings.aimAssist > 0) {
      let bestAngle = 0.065 * (0.5 + this.settings.aimAssist * 0.7);
      let assistTarget: THREE.Vector3 | null = null;
      for (const e of this.enemies) {
        if (!e.active || e.state === 'destroyed') continue;
        const cfg = ENEMY_SPECS[e.type];
        _vA.set(e.x - this.px, e.y + cfg.height * 0.58 - eyeY, e.z - this.pz);
        const dist = _vA.length();
        if (dist < 1.2 || dist > spec.range) continue;
        _vA.divideScalar(dist);
        const angle = Math.acos(clamp(_vA.dot(_dir), -1, 1));
        if (angle < bestAngle) {
          bestAngle = angle;
          assistTarget = _vA.clone();
        }
      }
      if (assistTarget) {
        _dir.lerp(assistTarget, 0.35 * this.settings.aimAssist).normalize();
      }
    }

    // Apply spread
    const speedNorm = Math.hypot(this.touchMoveX, this.touchMoveY) > 0.1 || this.isMoveKeyHeld() ? 1 : 0;
    const spread = (this.ads ? spec.adsSpread : spec.baseSpread) + speedNorm * spec.moveSpreadBonus;
    _dir.x += (Math.random() - 0.5) * spread * 2;
    _dir.y += (Math.random() - 0.5) * spread * 2;
    _dir.z += (Math.random() - 0.5) * spread * 2;
    _dir.normalize();

    // World wall hitscan check
    const wallHit = raycastWorld(camPos, { x: _dir.x, y: _dir.y, z: _dir.z }, this.level.colliders, spec.range);
    let maxDist = wallHit ? wallHit.t : spec.range;

    // Enemy hitscan check
    let hitEnemy: EnemyActor | null = null;
    let hitEnemyT = maxDist;
    for (const e of this.enemies) {
      if (!e.active || e.state === 'destroyed') continue;
      const cfg = ENEMY_SPECS[e.type];
      const t = rayIntersectsCylinder(
        camPos.x,
        camPos.y,
        camPos.z,
        _dir.x,
        _dir.y,
        _dir.z,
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

    // Compute world muzzle position for crisp tracer line
    const rig = this.weaponRigs[this.activeWeapon];
    rig.muzzleFlash.getWorldPosition(_vA);

    if (hitEnemy) {
      this.shotsHit++;
      const hx = camPos.x + _dir.x * hitEnemyT;
      const hy = camPos.y + _dir.y * hitEnemyT;
      const hz = camPos.z + _dir.z * hitEnemyT;
      const evalHit = evaluateEnemyHit(hitEnemy, _dir.x, _dir.z, hy, spec.damage, spec.weakPointMultiplier);
      const dmgRes = applyDamageToEnemy(hitEnemy, evalHit.damage, this.simTime, camPos);

      if (evalHit.kind === 'shield') {
        hitEnemy.shieldFlashTimer = 0.14;
        this.spawnBurst(hx, hy, hz, '#67e8f9', 8, 3.8);
      } else if (evalHit.kind === 'crit') {
        this.spawnBurst(hx, hy, hz, '#f59e0b', 12, 4.6);
      } else {
        this.spawnBurst(hx, hy, hz, '#22d3ee', 7, 3.4);
      }

      if (dmgRes.killed) {
        this.kills++;
        this.score += ENEMY_SPECS[hitEnemy.type].scoreValue;
        this.hitstopTimer = 0.045;
        this.trauma = Math.min(1, this.trauma + 0.25);
        this.spawnBurst(hitEnemy.x, hitEnemy.y + 1.0, hitEnemy.z, '#f59e0b', 20, 6.2);
        this.spawnBurst(hitEnemy.x, hitEnemy.y + 1.1, hitEnemy.z, '#22d3ee', 12, 5.0);
        this.hitmarkerKind = 'kill';
        this.audio.playHit('kill');
        this.pushNotice(`${ENEMY_SPECS[hitEnemy.type].name} neutralized +${ENEMY_SPECS[hitEnemy.type].scoreValue}`, 2.0);
      } else {
        this.hitmarkerKind = evalHit.kind;
        this.audio.playHit(evalHit.kind);
      }
      this.hitmarkerSeq++;
      _vB.set(hx, hy, hz);
      this.spawnTracer(_vA, _vB, evalHit.kind === 'shield' ? '#67e8f9' : spec.muzzleColor);
    } else if (wallHit) {
      _vB.set(wallHit.point.x, wallHit.point.y, wallHit.point.z);
      this.spawnBurst(wallHit.point.x, wallHit.point.y, wallHit.point.z, '#d9ecff', 5, 2.8);
      this.spawnTracer(_vA, _vB, spec.muzzleColor);
    } else {
      _vB.set(camPos.x + _dir.x * maxDist, camPos.y + _dir.y * maxDist, camPos.z + _dir.z * maxDist);
      this.spawnTracer(_vA, _vB, spec.muzzleColor);
    }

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
    if (this.phase === 'victory' || this.phase === 'defeat') return;
    const calc = calculateFinalScore({
      won,
      timeSeconds: this.elapsedSeconds,
      shotsFired: this.shotsFired,
      shotsHit: this.shotsHit,
      coresCollected: this.coresCollected.size,
      kills: this.kills,
      damageTaken: this.damageTaken,
      killScore: this.score,
    });
    const record: BestScoreRecord = {
      score: calc.score,
      timeSeconds: Math.round(this.elapsedSeconds),
      accuracy: calc.accuracy,
      rank: calc.rank,
      cores: this.coresCollected.size,
      kills: this.kills,
    };
    const isNewBest = won ? saveBestScore(record) : false;
    if (isNewBest) this.callbacks.onBestScoreUpdate(record);

    this.outcome = {
      won,
      score: calc.score,
      timeSeconds: this.elapsedSeconds,
      accuracy: calc.accuracy,
      coresCollected: this.coresCollected.size,
      kills: this.kills,
      damageTaken: Math.round(this.damageTaken),
      rank: calc.rank,
      isNewBest,
    };
    this.phase = won ? 'victory' : 'defeat';
    this.audio.playOutcome(won);
    this.audio.setAmbientPaused(true);
    this.exitPointerLock();
    this.setBodyState(this.phase);
    this.emitHud();
  }

  private stepSimulation(rawDt: number) {
    const dt = Math.min(rawDt, 0.05);
    this.simTime += dt;

    // Ambient rotating reactor rings & dust always run gently
    this.builtLevel.reactorRings[0].rotation.x += dt * 0.45;
    this.builtLevel.reactorRings[0].rotation.y += dt * 0.25;
    this.builtLevel.reactorRings[1].rotation.y -= dt * 0.35;
    this.builtLevel.reactorRings[1].rotation.z += dt * 0.18;
    this.builtLevel.reactorRings[2].rotation.x -= dt * 0.22;
    this.builtLevel.dustPoints.rotation.y += dt * 0.015;

    // Rotating Signal Cores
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

    if (this.phase === 'title') {
      this.titleTourTime += dt;
      // Smooth monumental flyover down Zone A Intake Atrium toward Core 01
      const swayX = Math.sin(this.titleTourTime * 0.24) * 5.2;
      const tourZ = -4.2 - (Math.sin(this.titleTourTime * 0.16) * 0.5 + 0.5) * 14.0;
      const tourY = 3.2 + Math.sin(this.titleTourTime * 0.31) * 0.45;
      this.camera.position.set(swayX, tourY, tourZ);
      this.camera.lookAt(0, 1.8, -30.5);
      return;
    }

    if (this.phase !== 'playing') {
      return;
    }

    // Visual decay continues during hitstop
    this.trauma = Math.max(0, this.trauma - dt * 1.8);
    this.damageFlash = Math.max(0, this.damageFlash - dt * 2.4);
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

    // Timers
    if (this.fireCooldown > 0) this.fireCooldown -= dt;
    if (this.scannerCooldown > 0) this.scannerCooldown = Math.max(0, this.scannerCooldown - dt);
    if (this.scannerActiveTimer > 0) this.scannerActiveTimer = Math.max(0, this.scannerActiveTimer - dt);
    if (this.decoyCooldown > 0) this.decoyCooldown = Math.max(0, this.decoyCooldown - dt);
    this.noiseLevel = Math.max(0, this.noiseLevel - dt * 1.6);

    // Reload completion
    if (this.reloading) {
      this.reloadTimer -= dt;
      if (this.reloadTimer <= 0) {
        const spec = WEAPON_SPECS[this.activeWeapon];
        const needed = spec.magSize - this.weaponAmmo[this.activeWeapon];
        const take = Math.min(needed, this.weaponReserve[this.activeWeapon]);
        this.weaponAmmo[this.activeWeapon] += take;
        this.weaponReserve[this.activeWeapon] -= take;
        this.reloading = false;
      }
    }

    // Weapon switch transition
    if (this.weaponSwitchTimer > 0) {
      this.weaponSwitchTimer -= dt;
      if (this.targetSwitchWeapon && this.weaponSwitchTimer <= 0.14) {
        this.weaponRigs[this.activeWeapon].group.visible = false;
        this.activeWeapon = this.targetSwitchWeapon;
        this.weaponRigs[this.activeWeapon].group.visible = true;
        this.targetSwitchWeapon = null;
      }
    }

    // Scanner expanding wave animation
    if (this.scannerWaveActive) {
      this.scannerWaveRadius += dt * 42;
      this.scannerWaveMesh.scale.set(this.scannerWaveRadius, this.scannerWaveRadius, 1);
      const t = this.scannerWaveRadius / PLAYER_CONSTANTS.scannerRadius;
      this.scannerWaveMat.opacity = Math.max(0, (1 - t) * 0.72);
      if (this.scannerWaveRadius >= PLAYER_CONSTANTS.scannerRadius) {
        this.scannerWaveActive = false;
        this.scannerWaveMesh.visible = false;
      }
    }

    // Player movement intent (keyboard + virtual joystick)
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

    const sprinting = (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.touchSprint) && moveFwd > 0.25 && !this.crouching && !this.ads;
    const speed = this.crouching
      ? PLAYER_CONSTANTS.crouchSpeed
      : sprinting
        ? PLAYER_CONSTANTS.sprintSpeed
        : PLAYER_CONSTANTS.walkSpeed;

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

      // Coyote & jump buffering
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
          this.audio.playFootstep(sprinting);
          if (!this.crouching) {
            this.noiseLevel = Math.max(this.noiseLevel, sprinting ? 0.7 : 0.28);
            emitSoundEvent(
              this.soundBus,
              this.px,
              this.py,
              this.pz,
              sprinting ? 18 : 8,
              sprinting ? 0.7 : 0.32,
              sprinting ? 'player_sprint' : 'player_step',
              this.simTime
            );
          }
        }
      }
    }

    // Firing input
    const wantFire = this.mouseDown || this.touchFire;
    const wSpec = WEAPON_SPECS[this.activeWeapon];
    if (wantFire) {
      if (wSpec.automatic || !this.triggerPulledThisPress) {
        this.fireActiveWeapon();
        this.triggerPulledThisPress = true;
      }
    } else {
      this.triggerPulledThisPress = false;
    }

    // Check Signal Core & Pickup proximity
    for (const c of this.cores) {
      if (c.collected) continue;
      if (Math.hypot(c.spec.x - this.px, c.spec.z - this.pz) < 2.25) {
        this.collectCore(c);
      }
    }
    for (const p of this.pickups) {
      if (p.collected) continue;
      if (Math.hypot(p.spec.x - this.px, p.spec.z - this.pz) < 1.85) {
        let taken = false;
        if (p.spec.kind === 'ammo') {
          this.weaponReserve.kestrel = Math.min(WEAPON_SPECS.kestrel.maxReserve, this.weaponReserve.kestrel + p.spec.amount);
          this.weaponReserve.arc9 = Math.min(WEAPON_SPECS.arc9.maxReserve, this.weaponReserve.arc9 + Math.round(p.spec.amount * 0.6));
          this.pushNotice(`+${p.spec.amount} pulse ammo`, 1.8);
          taken = true;
        } else if (p.spec.kind === 'health' && this.hp < PLAYER_CONSTANTS.maxHp) {
          this.hp = Math.min(PLAYER_CONSTANTS.maxHp, this.hp + p.spec.amount);
          this.pushNotice(`+${p.spec.amount} hull integrity`, 1.8);
          taken = true;
        } else if (p.spec.kind === 'decoy' && this.decoyCount < PLAYER_CONSTANTS.maxDecoys) {
          this.decoyCount = Math.min(PLAYER_CONSTANTS.maxDecoys, this.decoyCount + p.spec.amount);
          this.pushNotice(`+${p.spec.amount} Acoustic Decoy`, 1.8);
          taken = true;
        }
        if (taken) {
          p.collected = true;
          p.mesh.visible = false;
          this.audio.playDecoyPing();
        }
      }
    }

    // Update Acoustic Decoys
    for (let i = this.decoys.length - 1; i >= 0; i--) {
      const d = this.decoys[i];
      d.life -= dt;
      if (!d.landed) {
        const move = moveActorWithCollisions(d.x, d.y, d.z, d.vx, d.vy, d.vz, 0.16, 0.16, dt, 18, 0.1, this.level.colliders);
        d.x = move.x;
        d.y = move.y;
        d.z = move.z;
        d.vy = move.vy;
        if (move.hitWall) {
          d.vx *= -0.35;
          d.vz *= -0.35;
        }
        if (move.grounded) {
          d.landed = true;
          d.vx = 0;
          d.vy = 0;
          d.vz = 0;
        }
      }
      d.pulseTimer -= dt;
      if (d.pulseTimer <= 0) {
        d.pulseTimer = 1.35;
        emitSoundEvent(this.soundBus, d.x, d.y, d.z, PLAYER_CONSTANTS.decoyRadius, 1.15, 'decoy', this.simTime);
        this.spawnBurst(d.x, d.y + 0.15, d.z, '#22d3ee', 6, 2.2);
        this.audio.playDecoyPing();
      }
      const mesh = this.decoyMeshes.get(d.id);
      if (mesh) {
        mesh.position.set(d.x, d.y + 0.05, d.z);
        mesh.rotation.y += dt * 3.5;
      }
      if (d.life <= 0) {
        if (mesh) {
          this.scene.remove(mesh);
          this.decoyMeshes.delete(d.id);
        }
        this.decoys.splice(i, 1);
      }
    }

    // Step enemy AI
    const attacks = stepEnemies(
      this.enemies,
      { x: this.px, y: this.py, z: this.pz },
      this.crouching,
      this.level.colliders,
      this.level.waypointMap,
      this.soundBus,
      this.simTime,
      dt,
      3
    );

    for (const atk of attacks) {
      this.audio.playEnemyShoot(atk.enemyType);
      this.spawnTracer(
        _vA.set(atk.from.x, atk.from.y, atk.from.z),
        _vB.set(atk.to.x, atk.to.y, atk.to.z),
        '#f59e0b'
      );
      if (atk.hitPlayer && this.phase === 'playing') {
        this.hp = Math.max(0, this.hp - atk.damage);
        this.damageTaken += atk.damage;
        this.damageFlash = 0.85;
        this.trauma = Math.min(1, this.trauma + 0.28);
        const angleWorld = Math.atan2(atk.from.x - this.px, -(atk.from.z - this.pz));
        this.damageDirAngle = normalizeAngle(angleWorld + this.yaw);
        this.damageDirTimer = 0.9;
        this.audio.playPlayerHurt();
        if (this.hp <= 0) {
          this.finishMission(false);
          return;
        }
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

      // Walk gait & KO topple/dissolve transition
      if (e.state === 'destroyed') {
        rig.body.rotation.x = e.destroyTimer * 1.15;
        rig.body.position.y = -e.destroyTimer * 0.45;
        const s = Math.max(0.05, 1 - e.destroyTimer * 0.85);
        rig.group.scale.set(s, s, s);
      } else {
        rig.group.scale.set(1, 1, 1);
        rig.body.rotation.x = e.state === 'stagger' ? -0.22 : 0;
        const moving = Math.hypot(e.vx, e.vz) > 0.25;
        const swing = moving ? Math.sin(e.bobPhase) * 0.42 : 0;
        rig.leftLeg.rotation.x = swing;
        rig.rightLeg.rotation.x = -swing;
        rig.body.position.y = moving ? Math.abs(Math.sin(e.bobPhase)) * 0.06 : 0;
      }

      // Windup attack telegraph bright red glow!
      if (e.windupTimer > 0) {
        rig.opticMat.emissive.set('#ef4444');
        rig.opticMat.emissiveIntensity = 4.2 + Math.sin(this.simTime * 40) * 1.8;
      } else if (e.state === 'investigate' || e.state === 'search') {
        rig.opticMat.emissive.set('#22d3ee');
        rig.opticMat.emissiveIntensity = 2.6;
      } else {
        rig.opticMat.emissive.set(e.type === 'lurker' ? '#ef4444' : '#f59e0b');
        rig.opticMat.emissiveIntensity = 2.4;
      }

      // Hit flash feedback
      if (e.hitFlashTimer > 0) {
        for (const m of rig.flashMaterials) {
          m.emissive.copy(_flashCol);
          m.emissiveIntensity = 2.2;
        }
      } else {
        for (let k = 0; k < rig.flashMaterials.length; k++) {
          const m = rig.flashMaterials[k];
          if (m === rig.opticMat) continue;
          m.emissive.copy(rig.baseEmissive[k]);
          m.emissiveIntensity = 0.0;
        }
      }

      if (rig.shieldMat) {
        rig.shieldMat.opacity = e.shieldFlashTimer > 0 ? 0.85 : 0.36;
        rig.shieldMat.emissive.copy(e.shieldFlashTimer > 0 ? _shieldHitCol : new THREE.Color('#0891b2'));
      }

      rig.scanRing.visible = e.scannedTimer > 0 && e.state !== 'destroyed';
      if (rig.scanRing.visible) {
        const pulse = 1 + Math.sin(this.simTime * 8) * 0.1;
        rig.scanRing.scale.set(pulse, pulse, 1);
      }
    }

    // Extraction elevator check
    const missionSnap = computeMissionSnapshot({
      zone: getZoneAt(this.pz),
      coresCollected: this.coresCollected,
      enemies: this.enemies,
      finalWaveActive: this.finalWaveActive,
      playerZ: this.pz,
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

    // Smooth camera eye height, ADS FOV, recoil recovery & trauma shake
    const targetEye = this.crouching ? PLAYER_CONSTANTS.eyeCrouch : PLAYER_CONSTANTS.eyeStand;
    this.eyeOffsetY = THREE.MathUtils.damp(this.eyeOffsetY, targetEye, 12, dt);
    this.adsBlend = THREE.MathUtils.damp(this.adsBlend, this.ads ? 1 : 0, 14, dt);
    this.recoilPitchOffset = THREE.MathUtils.damp(this.recoilPitchOffset, 0, 11, dt);
    this.recoilKickZ = THREE.MathUtils.damp(this.recoilKickZ, 0, 13, dt);

    const shake = this.trauma * this.trauma;
    const shakeX = (Math.random() - 0.5) * 0.045 * shake;
    const shakeY = (Math.random() - 0.5) * 0.045 * shake;

    const targetFov = this.settings.fov + wSpec.adsFovDelta * this.adsBlend + (sprinting ? 4.5 : 0);
    if (Math.abs(this.camera.fov - targetFov) > 0.1) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 10, dt);
      this.camera.updateProjectionMatrix();
    }

    const headBobY = this.grounded && moveMag > 0.1 ? Math.sin(this.walkDist * 2.4) * (sprinting ? 0.055 : 0.032) : 0;
    this.camera.position.set(this.px, this.py + this.eyeOffsetY + headBobY, this.pz);
    this.camera.rotation.set(this.pitch + this.recoilPitchOffset + shakeY, this.yaw + shakeX, 0, 'YXZ');

    // First-person weapon kinematics
    const activeRig = this.weaponRigs[this.activeWeapon];
    const hipX = 0.22;
    const hipY = -0.2;
    const hipZ = -0.34;
    const adsX = 0.0;
    const adsY = this.activeWeapon === 'kestrel' ? -0.095 : -0.068;
    const adsZ = this.activeWeapon === 'kestrel' ? -0.23 : -0.26;
    const bobX = Math.cos(this.walkDist * 1.2) * (this.ads ? 0.002 : 0.011);
    const bobY = Math.sin(this.walkDist * 2.4) * (this.ads ? 0.002 : 0.01);
    const reloadDip = this.reloading ? Math.sin((1 - this.reloadTimer / wSpec.reloadTime) * Math.PI) * -0.18 : 0;
    const switchDip = this.weaponSwitchTimer > 0 ? Math.sin((this.weaponSwitchTimer / 0.28) * Math.PI) * -0.24 : 0;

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
      : 0.6 + (this.weaponAmmo[this.activeWeapon] / wSpec.magSize) * 1.6;

    if (this.muzzleFlashTimer > 0) {
      this.muzzleFlashTimer -= dt;
      activeRig.muzzleFlash.visible = true;
      activeRig.muzzleFlash.rotation.z = Math.random() * Math.PI;
      activeRig.muzzleLight.intensity = 3.2;
    } else {
      activeRig.muzzleFlash.visible = false;
      activeRig.muzzleLight.intensity = 0;
    }

    this.updateParticles(dt);

    // Throttled HUD snapshots (~15Hz) keep React blazing fast
    this.hudEmitTimer += dt;
    if (this.hudEmitTimer >= 0.065) {
      this.hudEmitTimer = 0;
      this.emitHud();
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
    // Strict guard against behind-camera inverted markers
    const onScreen = _vA.z >= -1 && _vA.z <= 1 && Math.abs(_vA.x) <= 0.96 && Math.abs(_vA.y) <= 0.92;
    if (_vA.z > 1) return null;
    const distance = Math.hypot(wx - this.px, wz - this.pz);
    return {
      id,
      kind,
      label,
      screenX: (_vA.x * 0.5 + 0.5),
      screenY: (-_vA.y * 0.5 + 0.5),
      distance,
      onScreen,
      ...extra,
    };
  }

  private emitHud() {
    const zone = getZoneAt(this.pz);
    const mission = computeMissionSnapshot({
      zone,
      coresCollected: this.coresCollected,
      enemies: this.enemies,
      finalWaveActive: this.finalWaveActive,
      playerZ: this.pz,
    });
    const spec = WEAPON_SPECS[this.activeWeapon];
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

    const markers: ProjectedMarker[] = [];
    if (this.phase === 'playing') {
      // Objective marker for next uncollected core or extraction
      if (mission.extractionUnlocked) {
        const m = this.projectMarker(
          'extraction',
          'extraction',
          'EXTRACT',
          this.level.extraction.x,
          3.2,
          this.level.extraction.z
        );
        if (m) markers.push(m);
      } else {
        // Only show full label for the next active Signal Core to prevent center-reticle clutter
        const nextCore = this.cores.find((c) => !c.collected);
        if (nextCore) {
          const m = this.projectMarker(
            nextCore.spec.id,
            'core',
            `CORE 0${nextCore.spec.index}`,
            nextCore.spec.x,
            3.1,
            nextCore.spec.z
          );
          if (m) markers.push(m);
        }
      }
      // Scanned enemies show diamond indicator through geometry
      for (const e of this.enemies) {
        if (!e.active || e.state === 'destroyed' || e.scannedTimer <= 0) continue;
        const m = this.projectMarker(
          e.id,
          'enemy',
          ENEMY_SPECS[e.type].name.toUpperCase(),
          e.x,
          e.y + ENEMY_SPECS[e.type].height + 0.4,
          e.z,
          { enemyType: e.type, enemyState: e.state, hpRatio: e.hp / e.maxHp }
        );
        if (m) markers.push(m);
      }
      for (const d of this.decoys) {
        const m = this.projectMarker(`decoy_${d.id}`, 'decoy', 'DECOY', d.x, d.y + 0.65, d.z);
        if (m) markers.push(m);
      }
    }

    this.callbacks.onHudUpdate({
      phase: this.phase,
      hp: Math.round(this.hp),
      maxHp: PLAYER_CONSTANTS.maxHp,
      damageGhostHp: Math.round(this.damageGhostHp),
      weaponId: this.activeWeapon,
      ammo: this.weaponAmmo[this.activeWeapon],
      magSize: spec.magSize,
      reserve: this.weaponReserve[this.activeWeapon],
      reloading: this.reloading,
      reloadProgress: this.reloading ? clamp(1 - this.reloadTimer / spec.reloadTime, 0, 1) : 0,
      ads: this.ads,
      crouching: this.crouching,
      sprinting: (this.keys.has('ShiftLeft') || this.touchSprint) && !this.crouching && !this.ads,
      canInteract: nearCore,
      interactLabel: nearCore ? 'Recover Core' : vault ? 'Vault' : '',
      canVault: vault !== null,
      spreadPx: Math.round((this.ads ? 6 : 14) + this.recoilKickZ * 180 + (this.isMoveKeyHeld() || Math.hypot(this.touchMoveX, this.touchMoveY) > 0.2 ? 6 : 0)),
      hitmarkerKind: this.hitmarkerKind,
      hitmarkerSeq: this.hitmarkerSeq,
      damageFlash: this.damageFlash,
      damageDirAngle: this.damageDirAngle,
      scannerCooldown: this.scannerCooldown,
      scannerMaxCooldown: PLAYER_CONSTANTS.scannerCooldown,
      scannerActive: this.scannerActiveTimer,
      decoys: this.decoyCount,
      maxDecoys: PLAYER_CONSTANTS.maxDecoys,
      decoyCooldown: this.decoyCooldown,
      decoyActiveCount: this.decoys.length,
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
      minimapDecoys: this.decoys.map((d) => ({ x: d.x, z: d.z })),
      extractionPos: { x: this.level.extraction.x, z: this.level.extraction.z },
      fpsEstimate: this.fpsEstimate,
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

      this.fpsSamples.push(1 / rawDt);
      if (this.fpsSamples.length > 24) this.fpsSamples.shift();
      this.fpsEstimate = Math.round(
        this.fpsSamples.reduce((a, b) => a + b, 0) / this.fpsSamples.length
      );

      // Gentle dynamic resolution adjustment on real GPUs if sustained FPS drops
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
      this.triggerWeaponSwitch('kestrel');
    } else if (e.code === 'Digit2') {
      this.triggerWeaponSwitch('arc9');
    } else if (e.code === 'KeyE') {
      this.triggerScanner();
    } else if (e.code === 'KeyG') {
      this.triggerDecoy();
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
      if (this.phase === 'playing') {
        this.pause();
      }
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
    this.decoyMeshes.forEach((m) => this.disposeObjectGeometries(m));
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
