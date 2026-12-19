import { create } from 'zustand';
import { clearBestScoreStorage, loadBestScore } from './mission';
import {
  BestScoreRecord,
  DEFAULT_SETTINGS,
  GameSettings,
  HudSnapshot,
  sanitizeSettings,
} from './types';

const SETTINGS_STORAGE_KEY = 'echo_vault_settings_v1';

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
  damageGhostHp: 100,
  weaponId: 'kestrel',
  ammo: 28,
  magSize: 28,
  reserve: 140,
  reloading: false,
  reloadProgress: 0,
  ads: false,
  crouching: false,
  sprinting: false,
  canInteract: false,
  interactLabel: '',
  canVault: false,
  spreadPx: 14,
  hitmarkerKind: 'none',
  hitmarkerSeq: 0,
  damageFlash: 0,
  damageDirAngle: null,
  scannerCooldown: 0,
  scannerMaxCooldown: 9,
  scannerActive: 0,
  decoys: 2,
  maxDecoys: 3,
  decoyCooldown: 0,
  decoyActiveCount: 0,
  noiseLevel: 0,
  highestAlert: 'clear',
  mission: {
    stepIndex: 1,
    objectiveTitle: 'Enter the Facility',
    objectiveDetail: 'Advance into Zone A Intake Atrium',
    zone: 'intake',
    zoneName: 'Zone A · Intake Atrium',
    coresCollected: 0,
    totalCores: 3,
    extractionUnlocked: false,
    finalWaveActive: false,
    finalWaveRemaining: 0,
    bulwarkDefeated: false,
    initialWaveCleared: false,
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
  extractionPos: { x: 0, z: -136.5 },
  fpsEstimate: 60,
  outcome: null,
};

interface GameStore {
  hud: HudSnapshot;
  settings: GameSettings;
  bestScore: BestScoreRecord | null;
  settingsOpen: boolean;
  briefingOpen: boolean;
  ready: boolean;
  setHud: (snap: HudSnapshot) => void;
  updateSettings: (patch: Partial<GameSettings>) => void;
  resetSettings: () => void;
  setBestScore: (rec: BestScoreRecord | null) => void;
  clearBestScore: () => void;
  setSettingsOpen: (open: boolean) => void;
  setBriefingOpen: (open: boolean) => void;
  setReady: (ready: boolean) => void;
  hydrateClient: () => void;
}

export const useGameStore = create<GameStore>((set) => ({
  hud: INITIAL_HUD,
  settings: DEFAULT_SETTINGS,
  bestScore: null,
  settingsOpen: false,
  briefingOpen: false,
  ready: false,
  setHud: (hud) => set({ hud }),
  updateSettings: (patch) =>
    set((state) => {
      const next = sanitizeSettings({ ...state.settings, ...patch });
      if (typeof window !== 'undefined') {
        try {
          window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(next));
        } catch {
          // ignore storage quota errors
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
  setReady: (ready) => set({ ready }),
  hydrateClient: () =>
    set({
      settings: loadSavedSettings(),
      bestScore: loadBestScore(),
    }),
}));
