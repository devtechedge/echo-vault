import {
  ATTACHMENT_MAP,
  DEFAULT_WEAPON_CONFIG,
  GADGET_MAP,
  INTEL_MAP,
  OPERATION_MAP,
  SKILL_NODES,
  WEAPON_LIST,
} from './campaignData';
import {
  AttachmentId,
  BestScoreRecord,
  DifficultyId,
  GadgetId,
  OperationId,
  OperationRecord,
  PLAYER_CONSTANTS,
  PlayerProfile,
  SkillLevels,
  WEAPON_SPECS,
  WeaponId,
  WeaponLoadoutConfig,
  clamp,
  normalizeBestScore,
} from './types';

export const PROFILE_STORAGE_KEY = 'echo_vault_profile_v2';
const LEGACY_BEST_SCORE_KEY = 'echo_vault_best_score_v1';

export const DEFAULT_SKILLS: SkillLevels = {
  combat_handling: 0,
  combat_precision: 0,
  combat_reserve: 0,
  survival_hull: 0,
  survival_mobility: 0,
  survival_regen: 0,
  tactical_scanner: 0,
  tactical_stealth: 0,
  tactical_gadgets: 0,
};

function makeDefaultWeaponConfigs(): Record<WeaponId, WeaponLoadoutConfig> {
  return {
    kestrel: { ...DEFAULT_WEAPON_CONFIG },
    arc9: { ...DEFAULT_WEAPON_CONFIG },
    morrow12: { ...DEFAULT_WEAPON_CONFIG },
    vesper: { ...DEFAULT_WEAPON_CONFIG },
    hush: { ...DEFAULT_WEAPON_CONFIG },
    bastion: { ...DEFAULT_WEAPON_CONFIG },
  };
}

export function createDefaultProfile(): PlayerProfile {
  return {
    version: 2,
    salvage: 60,
    credits: 45,
    xp: 0,
    level: 1,
    unlockedWeapons: ['kestrel', 'arc9'],
    unlockedAttachments: ['none'],
    unlockedGadgets: ['decoy', 'emp_mine'],
    unlockedOps: ['op1'],
    showcaseUnlockAll: false,
    primaryWeapon: 'kestrel',
    secondaryWeapon: 'arc9',
    equippedGadgets: ['decoy', 'emp_mine'],
    weaponConfigs: makeDefaultWeaponConfigs(),
    skills: { ...DEFAULT_SKILLS },
    opRecords: {},
    intelIds: [],
    difficulty: 'standard',
    choirChoice: null,
    legacyBestScore: null,
  };
}

const VALID_OPS = new Set<OperationId>(['op1', 'op2', 'op3', 'op4']);
const VALID_WEAPONS = new Set<WeaponId>(WEAPON_LIST);
const VALID_GADGETS = new Set<GadgetId>(['decoy', 'emp_mine', 'jammer', 'resonance_charge']);
const VALID_DIFFS = new Set<DifficultyId>(['recon', 'standard', 'veteran', 'nightmare']);

export function sanitizeProfile(raw: unknown, legacyBest?: BestScoreRecord | null): PlayerProfile {
  const base = createDefaultProfile();
  if (legacyBest) base.legacyBestScore = legacyBest;
  if (!raw || typeof raw !== 'object') return base;

  const p = raw as Partial<Record<keyof PlayerProfile, unknown>>;
  const num = (v: unknown, fb: number, min = 0, max = 999999) =>
    typeof v === 'number' && Number.isFinite(v) ? clamp(Math.round(v), min, max) : fb;

  const unlockedWeapons = Array.isArray(p.unlockedWeapons)
    ? Array.from(
        new Set<WeaponId>([
          'kestrel',
          'arc9',
          ...p.unlockedWeapons.filter((w): w is WeaponId => typeof w === 'string' && VALID_WEAPONS.has(w as WeaponId)),
        ])
      )
    : base.unlockedWeapons;

  const unlockedAttachments = Array.isArray(p.unlockedAttachments)
    ? Array.from(
        new Set<AttachmentId>([
          'none',
          ...p.unlockedAttachments.filter(
            (a): a is AttachmentId => typeof a === 'string' && a in ATTACHMENT_MAP
          ),
        ])
      )
    : base.unlockedAttachments;

  const unlockedGadgets = Array.isArray(p.unlockedGadgets)
    ? Array.from(
        new Set<GadgetId>([
          'decoy',
          ...p.unlockedGadgets.filter(
            (g): g is GadgetId => typeof g === 'string' && VALID_GADGETS.has(g as GadgetId)
          ),
        ])
      )
    : base.unlockedGadgets;

  const unlockedOps = Array.isArray(p.unlockedOps)
    ? Array.from(
        new Set<OperationId>([
          'op1',
          ...p.unlockedOps.filter(
            (o): o is OperationId => typeof o === 'string' && VALID_OPS.has(o as OperationId)
          ),
        ])
      )
    : base.unlockedOps;

  const skills = { ...DEFAULT_SKILLS };
  if (p.skills && typeof p.skills === 'object') {
    const sk = p.skills as Partial<Record<keyof SkillLevels, unknown>>;
    for (const node of SKILL_NODES) {
      skills[node.id] = num(sk[node.id], 0, 0, node.maxRank);
    }
  }

  const weaponConfigs = makeDefaultWeaponConfigs();
  if (p.weaponConfigs && typeof p.weaponConfigs === 'object') {
    const wc = p.weaponConfigs as Partial<Record<WeaponId, Partial<WeaponLoadoutConfig>>>;
    for (const w of WEAPON_LIST) {
      const entry = wc[w];
      if (!entry || typeof entry !== 'object') continue;
      weaponConfigs[w] = {
        muzzle:
          entry.muzzle && entry.muzzle in ATTACHMENT_MAP && unlockedAttachments.includes(entry.muzzle)
            ? entry.muzzle
            : 'none',
        mag:
          entry.mag && entry.mag in ATTACHMENT_MAP && unlockedAttachments.includes(entry.mag)
            ? entry.mag
            : 'none',
        optic:
          entry.optic && entry.optic in ATTACHMENT_MAP && unlockedAttachments.includes(entry.optic)
            ? entry.optic
            : 'none',
        core:
          entry.core && entry.core in ATTACHMENT_MAP && unlockedAttachments.includes(entry.core)
            ? entry.core
            : 'none',
      };
    }
  }

  const opRecords: Partial<Record<OperationId, OperationRecord>> = {};
  if (p.opRecords && typeof p.opRecords === 'object') {
    const rawRecs = p.opRecords as Partial<Record<OperationId, Partial<OperationRecord>>>;
    for (const opId of VALID_OPS) {
      const rec = rawRecs[opId];
      if (!rec || typeof rec !== 'object') continue;
      opRecords[opId] = {
        completed: rec.completed === true,
        bestScore: num(rec.bestScore, 0),
        bestRank: typeof rec.bestRank === 'string' ? rec.bestRank : 'C',
        bestTimeSeconds: num(rec.bestTimeSeconds, 0),
        bestAccuracy: num(rec.bestAccuracy, 0, 0, 100),
        optionalDone: num(rec.optionalDone, 0, 0, 10),
        intelFound: num(rec.intelFound, 0, 0, 10),
        difficulty:
          typeof rec.difficulty === 'string' && VALID_DIFFS.has(rec.difficulty as DifficultyId)
            ? (rec.difficulty as DifficultyId)
            : 'standard',
      };
    }
  }

  const primaryWeapon: WeaponId =
    typeof p.primaryWeapon === 'string' && unlockedWeapons.includes(p.primaryWeapon as WeaponId)
      ? (p.primaryWeapon as WeaponId)
      : 'kestrel';
  const secondaryWeapon: WeaponId =
    typeof p.secondaryWeapon === 'string' &&
    unlockedWeapons.includes(p.secondaryWeapon as WeaponId) &&
    p.secondaryWeapon !== primaryWeapon
      ? (p.secondaryWeapon as WeaponId)
      : primaryWeapon === 'arc9'
        ? 'kestrel'
        : 'arc9';

  const g0 =
    Array.isArray(p.equippedGadgets) &&
    typeof p.equippedGadgets[0] === 'string' &&
    unlockedGadgets.includes(p.equippedGadgets[0] as GadgetId)
      ? (p.equippedGadgets[0] as GadgetId)
      : 'decoy';
  const g1Candidate =
    Array.isArray(p.equippedGadgets) &&
    typeof p.equippedGadgets[1] === 'string' &&
    unlockedGadgets.includes(p.equippedGadgets[1] as GadgetId)
      ? (p.equippedGadgets[1] as GadgetId)
      : unlockedGadgets.find((g) => g !== g0) ?? 'decoy';

  const xp = num(p.xp, 0, 0, 9999999);
  const level = Math.max(1, 1 + Math.floor(xp / 350));

  return {
    version: 2,
    salvage: num(p.salvage, base.salvage, 0, 999999),
    credits: num(p.credits, base.credits, 0, 999999),
    xp,
    level,
    unlockedWeapons,
    unlockedAttachments,
    unlockedGadgets,
    unlockedOps,
    showcaseUnlockAll: p.showcaseUnlockAll === true,
    primaryWeapon,
    secondaryWeapon,
    equippedGadgets: [g0, g1Candidate],
    weaponConfigs,
    skills,
    opRecords,
    intelIds: Array.isArray(p.intelIds)
      ? Array.from(new Set(p.intelIds.filter((id): id is string => typeof id === 'string' && id in INTEL_MAP)))
      : [],
    difficulty:
      typeof p.difficulty === 'string' && VALID_DIFFS.has(p.difficulty as DifficultyId)
        ? (p.difficulty as DifficultyId)
        : 'standard',
    choirChoice: p.choirChoice === 'purge' || p.choirChoice === 'contain' ? p.choirChoice : null,
    legacyBestScore: normalizeBestScore(p.legacyBestScore) ?? legacyBest ?? null,
  };
}

export function loadProfile(): PlayerProfile {
  if (typeof window === 'undefined') return createDefaultProfile();
  let legacyBest: BestScoreRecord | null = null;
  try {
    const legacyRaw = window.localStorage.getItem(LEGACY_BEST_SCORE_KEY);
    if (legacyRaw) legacyBest = normalizeBestScore(JSON.parse(legacyRaw));
  } catch {
    legacyBest = null;
  }

  try {
    const raw = window.localStorage.getItem(PROFILE_STORAGE_KEY);
    if (!raw) {
      const migrated = createDefaultProfile();
      migrated.legacyBestScore = legacyBest;
      return migrated;
    }
    return sanitizeProfile(JSON.parse(raw), legacyBest);
  } catch {
    return sanitizeProfile(null, legacyBest);
  }
}

export function saveProfile(profile: PlayerProfile): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // ignore storage quota errors
  }
}

export function clearProfileStorage(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(PROFILE_STORAGE_KEY);
    window.localStorage.removeItem(LEGACY_BEST_SCORE_KEY);
  } catch {
    // ignore
  }
}

export function computePlayerStats(skills: SkillLevels) {
  return {
    maxHp: PLAYER_CONSTANTS.maxHp + skills.survival_hull * 15,
    maxArmor: PLAYER_CONSTANTS.maxArmor + skills.survival_hull * 15,
    speedMult: 1 + skills.survival_mobility * 0.06,
    waterDragMult: Math.max(0.45, 0.7 - skills.survival_mobility * 0.08),
    pickupMult: 1 + skills.survival_regen * 0.2,
    scannerRadius: PLAYER_CONSTANTS.scannerRadius * (1 + skills.tactical_scanner * 0.15),
    scannerCooldown: PLAYER_CONSTANTS.scannerCooldown * Math.max(0.55, 1 - skills.tactical_scanner * 0.12),
    noiseMult: Math.max(0.45, 1 - skills.tactical_stealth * 0.16),
    gadgetBonusCharges: skills.tactical_gadgets,
    gadgetCooldownMult: Math.max(0.55, 1 - skills.tactical_gadgets * 0.12),
  };
}

export function canUnlockWeapon(profile: PlayerProfile, weaponId: WeaponId): boolean {
  const spec = WEAPON_SPECS[weaponId];
  return (
    !profile.unlockedWeapons.includes(weaponId) &&
    profile.salvage >= spec.unlockCostSalvage &&
    profile.credits >= spec.unlockCostCredits
  );
}

export function canUnlockAttachment(profile: PlayerProfile, attId: AttachmentId): boolean {
  const spec = ATTACHMENT_MAP[attId];
  return (
    !profile.unlockedAttachments.includes(attId) && profile.salvage >= spec.costSalvage
  );
}

export function canUnlockGadget(profile: PlayerProfile, gadgetId: GadgetId): boolean {
  const spec = GADGET_MAP[gadgetId];
  return (
    !profile.unlockedGadgets.includes(gadgetId) && profile.salvage >= spec.costSalvage
  );
}

export function getSkillUpgradeCost(skillId: keyof SkillLevels, currentRank: number): number {
  const node = SKILL_NODES.find((s) => s.id === skillId);
  if (!node) return 9999;
  return Math.round(node.baseCostCredits * (1 + currentRank * 0.55));
}

export function isOperationUnlocked(profile: PlayerProfile, opId: OperationId): boolean {
  if (profile.showcaseUnlockAll) return true;
  return profile.unlockedOps.includes(opId);
}

export function applyMissionRewards(
  profile: PlayerProfile,
  params: {
    opId: OperationId;
    won: boolean;
    score: number;
    rank: string;
    timeSeconds: number;
    accuracy: number;
    cores: number;
    kills: number;
    optionalDone: number;
    intelUnlocked: string[];
    salvageEarned: number;
    creditsEarned: number;
    xpEarned: number;
    difficulty: DifficultyId;
    choirChoice: 'purge' | 'contain' | null;
  }
): { nextProfile: PlayerProfile; leveledUp: boolean; isNewBest: boolean; nextOpId: OperationId | null } {
  const opMeta = OPERATION_MAP[params.opId];
  const prevRec = profile.opRecords[params.opId];
  const isNewBest = !prevRec || params.score > prevRec.bestScore;

  const newXp = profile.xp + params.xpEarned;
  const newLevel = Math.max(1, 1 + Math.floor(newXp / 350));
  const leveledUp = newLevel > profile.level;

  const unlockedOps = [...profile.unlockedOps];
  let nextOpId: OperationId | null = null;
  if (params.won && opMeta.nextOpId) {
    nextOpId = opMeta.nextOpId;
    if (!unlockedOps.includes(opMeta.nextOpId)) {
      unlockedOps.push(opMeta.nextOpId);
    }
  }

  const opRecords: PlayerProfile['opRecords'] = { ...profile.opRecords };
  opRecords[params.opId] = {
    completed: prevRec?.completed === true || params.won,
    bestScore: Math.max(prevRec?.bestScore ?? 0, params.score),
    bestRank: isNewBest ? params.rank : prevRec?.bestRank ?? params.rank,
    bestTimeSeconds:
      !prevRec || params.won && (prevRec.bestTimeSeconds === 0 || params.timeSeconds < prevRec.bestTimeSeconds)
        ? Math.round(params.timeSeconds)
        : prevRec.bestTimeSeconds,
    bestAccuracy: Math.max(prevRec?.bestAccuracy ?? 0, params.accuracy),
    optionalDone: Math.max(prevRec?.optionalDone ?? 0, params.optionalDone),
    intelFound: Math.max(prevRec?.intelFound ?? 0, params.intelUnlocked.length),
    difficulty: params.difficulty,
  };

  const legacyBestScore =
    !profile.legacyBestScore || params.score > profile.legacyBestScore.score
      ? {
          score: params.score,
          timeSeconds: Math.round(params.timeSeconds),
          accuracy: params.accuracy,
          rank: params.rank,
          cores: params.cores,
          kills: params.kills,
        }
      : profile.legacyBestScore;

  const nextProfile: PlayerProfile = {
    ...profile,
    salvage: profile.salvage + params.salvageEarned,
    credits: profile.credits + params.creditsEarned,
    xp: newXp,
    level: newLevel,
    unlockedOps,
    opRecords,
    intelIds: Array.from(new Set([...profile.intelIds, ...params.intelUnlocked])),
    choirChoice: params.choirChoice ?? profile.choirChoice,
    legacyBestScore,
  };

  return { nextProfile, leveledUp, isNewBest, nextOpId };
}
