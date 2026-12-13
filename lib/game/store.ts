import { create } from 'zustand';
import { ATTACHMENT_MAP, GADGET_MAP, SKILL_NODES } from './campaignData';
import { clearBestScoreStorage, loadBestScore } from './mission';
import {
  applyMissionRewards,
  canUnlockAttachment,
  canUnlockGadget,
  canUnlockWeapon,
  clearProfileStorage,
  createDefaultProfile,
  getSkillUpgradeCost,
  loadProfile,
  saveProfile,
} from './progression';
import {
  AttachmentId,
  AttachmentSlot,
  BestScoreRecord,
  DEFAULT_SETTINGS,
  DifficultyId,
  GadgetId,
  GameSettings,
  HudSnapshot,
  OperationId,
  PlayerProfile,
  SkillLevels,
  WEAPON_SPECS,
  WeaponId,
  sanitizeSettings,
} from './types';

const SETTINGS_STORAGE_KEY = 'echo_vault_settings_v1';

export type HubTab = 'operations' | 'armory' | 'loadout' | 'skills' | 'intel';

function loadSavedSettings(): GameSettings {
  if (typeof window === 'undefined') return DEFAULT_SETTINGS;
  try {
    const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    return sanitizeSettings(JSON.parse(raw));
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export const INITIAL_HUD: HudSnapshot = {
  phase: 'title',
  hp: 100,
  maxHp: 100,
  armor: 50,
  maxArmor: 50,
  damageGhostHp: 100,
  weaponId: 'kestrel',
  weaponFireMode: 'AUTO',
  primaryWeapon: 'kestrel',
  secondaryWeapon: 'arc9',
  ammo: 28,
  magSize: 28,
  reserve: 140,
  reloading: false,
  reloadProgress: 0,
  ads: false,
  crouching: false,
  sprinting: false,
  inWater: false,
  screamerDisrupt: 0,
  canInteract: false,
  interactLabel: '',
  canVault: false,
  spreadPx: 14,
  hitmarkerKind: 'none',
  hitmarkerRegion: null,
  hitmarkerSeq: 0,
  damageFlash: 0,
  damageDirAngle: null,
  scannerCooldown: 0,
  scannerMaxCooldown: 9,
  scannerActive: 0,
  gadgetSlots: [
    { id: 'decoy', label: 'DCY', charges: 2, maxCharges: 4, cooldown: 0 },
    { id: 'emp_mine', label: 'EMP', charges: 2, maxCharges: 3, cooldown: 0 },
  ],
  decoys: 2,
  maxDecoys: 4,
  decoyCooldown: 0,
  decoyActiveCount: 0,
  noiseLevel: 0,
  highestAlert: 'clear',
  mission: {
    operationId: 'op1',
    operationCode: 'OP-01',
    operationName: 'Dead Channel',
    stepIndex: 1,
    objectiveKind: 'investigate',
    objectiveTitle: 'Enter the Facility',
    objectiveDetail: 'Advance into Zone A Intake Atrium',
    optionalTitle: null,
    optionalDone: 0,
    optionalTotal: 5,
    zone: 'intake',
    zoneName: 'Zone A · Intake Atrium',
    coresCollected: 0,
    totalCores: 3,
    extractionUnlocked: false,
    finalWaveActive: false,
    finalWaveRemaining: 0,
    bulwarkDefeated: false,
    initialWaveCleared: false,
    waterDrained: false,
    powerRestored: false,
    lasersDisabled: true,
    alarmTriggered: false,
    jammerActiveTimer: 0,
    bossName: null,
    bossHp: 0,
    bossMaxHp: 0,
    bossPhase: 1,
  },
  elapsedSeconds: 0,
  score: 0,
  kills: 0,
  shotsFired: 0,
  shotsHit: 0,
  damageTaken: 0,
  eventNotice: null,
  playerX: 0,
  playerZ: -3.2,
  playerYaw: 0,
  markers: [],
  pointerLocked: false,
  minimapEnemies: [],
  minimapCores: [],
  minimapDecoys: [],
  minimapInteractables: [],
  extractionPos: { x: 0, z: -136.5 },
  fpsEstimate: 60,
  frameTimeMs: 16.6,
  drawCalls: 0,
  activeEnemiesCount: 0,
  pooledParticlesActive: 0,
  outcome: null,
};

interface GameStore {
  hud: HudSnapshot;
  settings: GameSettings;
  profile: PlayerProfile;
  selectedOpId: OperationId;
  bestScore: BestScoreRecord | null;
  settingsOpen: boolean;
  briefingOpen: boolean;
  hubOpen: boolean;
  hubTab: HubTab;
  weaponWheelOpen: boolean;
  ready: boolean;
  setHud: (snap: HudSnapshot) => void;
  updateSettings: (patch: Partial<GameSettings>) => void;
  resetSettings: () => void;
  setBestScore: (rec: BestScoreRecord | null) => void;
  clearBestScore: () => void;
  setSettingsOpen: (open: boolean) => void;
  setBriefingOpen: (open: boolean) => void;
  setHubOpen: (open: boolean, tab?: HubTab) => void;
  setHubTab: (tab: HubTab) => void;
  setWeaponWheelOpen: (open: boolean) => void;
  setReady: (ready: boolean) => void;
  hydrateClient: () => void;
  selectOperation: (opId: OperationId) => void;
  setDifficulty: (diff: DifficultyId) => void;
  toggleShowcaseUnlock: () => void;
  unlockWeapon: (weaponId: WeaponId) => void;
  unlockAttachment: (attId: AttachmentId) => void;
  equipAttachment: (weaponId: WeaponId, slot: AttachmentSlot, attId: AttachmentId) => void;
  equipWeaponSlot: (slot: 'primary' | 'secondary', weaponId: WeaponId) => void;
  unlockGadget: (gadgetId: GadgetId) => void;
  equipGadgetSlot: (slotIdx: 0 | 1, gadgetId: GadgetId) => void;
  upgradeSkill: (skillId: keyof SkillLevels) => void;
  recordMissionOutcome: (outcome: NonNullable<HudSnapshot['outcome']>) => {
    leveledUp: boolean;
    isNewBest: boolean;
    nextOpId: OperationId | null;
  };
  resetProfile: () => void;
}

export const useGameStore = create<GameStore>((set, get) => ({
  hud: INITIAL_HUD,
  settings: DEFAULT_SETTINGS,
  profile: createDefaultProfile(),
  selectedOpId: 'op1',
  bestScore: null,
  settingsOpen: false,
  briefingOpen: false,
  hubOpen: false,
  hubTab: 'operations',
  weaponWheelOpen: false,
  ready: false,
  setHud: (hud) => set({ hud }),
  updateSettings: (patch) =>
    set((state) => {
      const next = sanitizeSettings({ ...state.settings, ...patch });
      if (typeof window !== 'undefined') {
        try {
          window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(next));
        } catch {
          // ignore
        }
      }
      return { settings: next };
    }),
  resetSettings: () => {
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.removeItem(SETTINGS_STORAGE_KEY);
      } catch {
        // ignore
      }
    }
    set({ settings: DEFAULT_SETTINGS });
  },
  setBestScore: (bestScore) => set({ bestScore }),
  clearBestScore: () => {
    clearBestScoreStorage();
    set({ bestScore: null });
  },
  setSettingsOpen: (settingsOpen) => set({ settingsOpen }),
  setBriefingOpen: (briefingOpen) => set({ briefingOpen }),
  setHubOpen: (hubOpen, tab) => set((s) => ({ hubOpen, hubTab: tab ?? s.hubTab })),
  setHubTab: (hubTab) => set({ hubTab }),
  setWeaponWheelOpen: (weaponWheelOpen) => set({ weaponWheelOpen }),
  setReady: (ready) => set({ ready }),
  hydrateClient: () => {
    const profile = loadProfile();
    set({
      settings: loadSavedSettings(),
      bestScore: loadBestScore() ?? profile.legacyBestScore,
      profile,
    });
  },
  selectOperation: (selectedOpId) => set({ selectedOpId }),
  setDifficulty: (difficulty) =>
    set((state) => {
      const profile = { ...state.profile, difficulty };
      saveProfile(profile);
      return { profile };
    }),
  toggleShowcaseUnlock: () =>
    set((state) => {
      const profile = { ...state.profile, showcaseUnlockAll: !state.profile.showcaseUnlockAll };
      saveProfile(profile);
      return { profile };
    }),
  unlockWeapon: (weaponId) =>
    set((state) => {
      if (!canUnlockWeapon(state.profile, weaponId)) return state;
      const spec = WEAPON_SPECS[weaponId];
      const profile: PlayerProfile = {
        ...state.profile,
        salvage: state.profile.salvage - spec.unlockCostSalvage,
        credits: state.profile.credits - spec.unlockCostCredits,
        unlockedWeapons: [...state.profile.unlockedWeapons, weaponId],
      };
      saveProfile(profile);
      return { profile };
    }),
  unlockAttachment: (attId) =>
    set((state) => {
      if (!canUnlockAttachment(state.profile, attId)) return state;
      const spec = ATTACHMENT_MAP[attId];
      const profile: PlayerProfile = {
        ...state.profile,
        salvage: state.profile.salvage - spec.costSalvage,
        unlockedAttachments: [...state.profile.unlockedAttachments, attId],
      };
      saveProfile(profile);
      return { profile };
    }),
  equipAttachment: (weaponId, slot, attId) =>
    set((state) => {
      if (attId !== 'none' && !state.profile.unlockedAttachments.includes(attId) && !state.profile.showcaseUnlockAll) {
        return state;
      }
      const nextConfigs = {
        ...state.profile.weaponConfigs,
        [weaponId]: {
          ...state.profile.weaponConfigs[weaponId],
          [slot]: attId,
        },
      };
      const profile: PlayerProfile = { ...state.profile, weaponConfigs: nextConfigs };
      saveProfile(profile);
      return { profile };
    }),
  equipWeaponSlot: (slot, weaponId) =>
    set((state) => {
      if (!state.profile.unlockedWeapons.includes(weaponId) && !state.profile.showcaseUnlockAll) return state;
      const primaryWeapon = slot === 'primary' ? weaponId : state.profile.primaryWeapon;
      const secondaryWeapon = slot === 'secondary' ? weaponId : state.profile.secondaryWeapon;
      const profile: PlayerProfile = { ...state.profile, primaryWeapon, secondaryWeapon };
      saveProfile(profile);
      return { profile };
    }),
  unlockGadget: (gadgetId) =>
    set((state) => {
      if (!canUnlockGadget(state.profile, gadgetId)) return state;
      const spec = GADGET_MAP[gadgetId];
      const profile: PlayerProfile = {
        ...state.profile,
        salvage: state.profile.salvage - spec.costSalvage,
        unlockedGadgets: [...state.profile.unlockedGadgets, gadgetId],
      };
      saveProfile(profile);
      return { profile };
    }),
  equipGadgetSlot: (slotIdx, gadgetId) =>
    set((state) => {
      if (!state.profile.unlockedGadgets.includes(gadgetId) && !state.profile.showcaseUnlockAll) return state;
      const equippedGadgets: [GadgetId, GadgetId] = [...state.profile.equippedGadgets] as [GadgetId, GadgetId];
      equippedGadgets[slotIdx] = gadgetId;
      const profile: PlayerProfile = { ...state.profile, equippedGadgets };
      saveProfile(profile);
      return { profile };
    }),
  upgradeSkill: (skillId) =>
    set((state) => {
      const node = SKILL_NODES.find((s) => s.id === skillId);
      if (!node) return state;
      const curr = state.profile.skills[skillId];
      if (curr >= node.maxRank) return state;
      const cost = getSkillUpgradeCost(skillId, curr);
      if (state.profile.credits < cost) return state;
      const profile: PlayerProfile = {
        ...state.profile,
        credits: state.profile.credits - cost,
        skills: { ...state.profile.skills, [skillId]: curr + 1 },
      };
      saveProfile(profile);
      return { profile };
    }),
  recordMissionOutcome: (outcome) => {
    const res = applyMissionRewards(get().profile, {
      opId: outcome.operationId,
      won: outcome.won,
      score: outcome.score,
      rank: outcome.rank,
      timeSeconds: outcome.timeSeconds,
      accuracy: outcome.accuracy,
      cores: outcome.coresCollected,
      kills: outcome.kills,
      optionalDone: outcome.optionalDone,
      intelUnlocked: outcome.intelUnlocked,
      salvageEarned: outcome.salvageEarned,
      creditsEarned: outcome.creditsEarned,
      xpEarned: outcome.xpEarned,
      difficulty: outcome.difficulty,
      choirChoice: outcome.choirChoice,
    });
    saveProfile(res.nextProfile);
    set({
      profile: res.nextProfile,
      bestScore: res.nextProfile.legacyBestScore,
    });
    return { leveledUp: res.leveledUp, isNewBest: res.isNewBest, nextOpId: res.nextOpId };
  },
  resetProfile: () => {
    clearProfileStorage();
    const fresh = createDefaultProfile();
    saveProfile(fresh);
    set({ profile: fresh, bestScore: null, selectedOpId: 'op1' });
  },
}));
