import {
  AttachmentId,
  AttachmentSpec,
  DifficultyId,
  DifficultySpec,
  GadgetId,
  GadgetSpec,
  OperationId,
  SkillLevels,
  WeaponId,
  WeaponLoadoutConfig,
  WEAPON_SPECS,
} from './types';

export interface OperationMeta {
  id: OperationId;
  code: string;
  name: string;
  subtitle: string;
  environmentTag: string;
  palette: {
    bgHex: string;
    fogHex: string;
    fogDensity: number;
    accentHex: string;
    secondaryHex: string;
  };
  briefing: string;
  tacticalNotes: string[];
  bossName: string | null;
  baseRewardSalvage: number;
  baseRewardCredits: number;
  baseRewardXp: number;
  estimatedMinutes: string;
  nextOpId: OperationId | null;
}

export const OPERATIONS: OperationMeta[] = [
  {
    id: 'op1',
    code: 'OP-01',
    name: 'Dead Channel',
    subtitle: 'Intake · Acoustic Archive · Resonance Reactor',
    environmentTag: 'Brutalist Acoustic Facility',
    palette: {
      bgHex: '#0e1419',
      fogHex: '#101820',
      fogDensity: 0.0115,
      accentHex: '#f59e0b',
      secondaryHex: '#22d3ee',
    },
    briefing:
      'Infiltrate the abandoned Echo Vault complex, restore emergency reactor power, recover three encrypted Signal Cores, and extract before the security grid seals the elevator.',
    tacticalNotes: [
      'Hack the Intake security terminal to unlock the concealed weapon cache.',
      'Restore power in the Archive wing to illuminate the Bulwark flank route.',
      'Use Acoustic Decoys to pull guards off Core 02 before breaching the west glass bay.',
    ],
    bossName: null,
    baseRewardSalvage: 110,
    baseRewardCredits: 80,
    baseRewardXp: 240,
    estimatedMinutes: '8–10 min',
    nextOpId: 'op2',
  },
  {
    id: 'op2',
    code: 'OP-02',
    name: 'Floodline',
    subtitle: 'Sump Entry · Coolant Tanks · Turbine Hall',
    environmentTag: 'Flooded Coolant Complex',
    palette: {
      bgHex: '#07121b',
      fogHex: '#091926',
      fogDensity: 0.0125,
      accentHex: '#38bdf8',
      secondaryHex: '#ef4444',
    },
    briefing:
      'CHOIR rerouted coolant pumps to drown the maintenance sector. Wade through flooded corridors, operate drainage valves, and turn live electrical junctions against patrolling units.',
    tacticalNotes: [
      'Deep water slows sprint speed and emits louder acoustic splash rings.',
      'Trigger the Electrical Junction [F] to arc lethal EMP surges through flooded enemies.',
      'Operate the Pump Valve to drain the central sump and unlock the lower extraction ramp.',
    ],
    bossName: null,
    baseRewardSalvage: 150,
    baseRewardCredits: 110,
    baseRewardXp: 320,
    estimatedMinutes: '9–12 min',
    nextOpId: 'op3',
  },
  {
    id: 'op3',
    code: 'OP-03',
    name: 'Black Glass',
    subtitle: 'Optics Lobby · Mirror Gallery · Command Vault',
    environmentTag: 'Signal-Deception Lab',
    palette: {
      bgHex: '#0b0c14',
      fogHex: '#0e101c',
      fogDensity: 0.0105,
      accentHex: '#a78bfa',
      secondaryHex: '#22d3ee',
    },
    briefing:
      'Inside the optical deception wing, holographic decoys mimic guards while camouflaged Wraith hunters stalk the glass halls. Disable the laser grid and eliminate Commander WARDEN-09.',
    tacticalNotes: [
      'Echo Scanner exposes camouflaged Wraith units and distinguishes false hologram decoys.',
      'Screamer units emit disruption pulses that distort scanner telemetry—eliminate them first.',
      'Shut down the Laser Grid terminal before confronting WARDEN-09 in the Command Vault.',
    ],
    bossName: 'WARDEN-09',
    baseRewardSalvage: 200,
    baseRewardCredits: 150,
    baseRewardXp: 440,
    estimatedMinutes: '10–12 min',
    nextOpId: 'op4',
  },
  {
    id: 'op4',
    code: 'OP-04',
    name: 'The Choir',
    subtitle: 'Choir Nave · Resonator Balcony · Core Sanctum',
    environmentTag: 'Acoustic Cathedral',
    palette: {
      bgHex: '#120d10',
      fogHex: '#191115',
      fogDensity: 0.009,
      accentHex: '#fbbf24',
      secondaryHex: '#6ee7b7',
    },
    briefing:
      'Ascend the monumental acoustic cathedral housing CHOIR. Neutralize coordinated Overseer squads, confront the three-phase Resonance Guardian, and decide the fate of the intelligence.',
    tacticalNotes: [
      'Deploy a Signal Jammer to sever Overseer squad communication and block reinforcements.',
      'Bastion Arc Launcher or EMP Mines strip Resonance Guardian shielding during overdrive.',
      'Choose PURGE or CONTAIN at the Sanctum terminals before extracting from the cathedral.',
    ],
    bossName: 'Resonance Guardian',
    baseRewardSalvage: 280,
    baseRewardCredits: 220,
    baseRewardXp: 650,
    estimatedMinutes: '10–14 min',
    nextOpId: null,
  },
];

export const OPERATION_MAP: Record<OperationId, OperationMeta> = {
  op1: OPERATIONS[0],
  op2: OPERATIONS[1],
  op3: OPERATIONS[2],
  op4: OPERATIONS[3],
};

export const DIFFICULTIES: DifficultySpec[] = [
  {
    id: 'recon',
    name: 'Recon',
    description: 'Relaxed perception, generous resources, ideal for stealth exploration.',
    enemyDamageMult: 0.72,
    enemySightMult: 0.85,
    enemyHearingMult: 0.8,
    enemyHpMult: 0.85,
    maxAttackTokens: 2,
    resourceMult: 1.2,
    scoreMult: 0.85,
  },
  {
    id: 'standard',
    name: 'Standard',
    description: 'Intended tactical balance across all four campaign operations.',
    enemyDamageMult: 1.0,
    enemySightMult: 1.0,
    enemyHearingMult: 1.0,
    enemyHpMult: 1.0,
    maxAttackTokens: 3,
    resourceMult: 1.0,
    scoreMult: 1.0,
  },
  {
    id: 'veteran',
    name: 'Veteran',
    description: 'Sharper enemy acoustics, tighter squad aggression, higher rewards.',
    enemyDamageMult: 1.28,
    enemySightMult: 1.15,
    enemyHearingMult: 1.22,
    enemyHpMult: 1.12,
    maxAttackTokens: 4,
    resourceMult: 1.15,
    scoreMult: 1.25,
  },
  {
    id: 'nightmare',
    name: 'Nightmare',
    description: 'Unforgiving tactical AI coordination. Use gadgets and weak points.',
    enemyDamageMult: 1.55,
    enemySightMult: 1.28,
    enemyHearingMult: 1.4,
    enemyHpMult: 1.2,
    maxAttackTokens: 5,
    resourceMult: 1.45,
    scoreMult: 1.55,
  },
];

export const DIFFICULTY_MAP: Record<DifficultyId, DifficultySpec> = {
  recon: DIFFICULTIES[0],
  standard: DIFFICULTIES[1],
  veteran: DIFFICULTIES[2],
  nightmare: DIFFICULTIES[3],
};

export const ATTACHMENTS: AttachmentSpec[] = [
  {
    id: 'none',
    slot: 'muzzle',
    name: 'Factory Stock',
    description: 'Standard baseline configuration.',
    costSalvage: 0,
  },
  {
    id: 'suppressor',
    slot: 'muzzle',
    name: 'Acoustic Suppressor',
    description: '-55% sound radius, slightly reduced damage (-10%).',
    costSalvage: 40,
    soundRadiusMult: 0.45,
    soundIntensityMult: 0.55,
    damageMult: 0.9,
  },
  {
    id: 'compensator',
    slot: 'muzzle',
    name: 'Recoil Compensator',
    description: '-30% recoil kick, +15% acoustic signature.',
    costSalvage: 45,
    recoilMult: 0.7,
    spreadMult: 0.88,
    soundRadiusMult: 1.15,
  },
  {
    id: 'ext_mag',
    slot: 'mag',
    name: 'Extended Magazine',
    description: '+35% magazine capacity, +14% reload time.',
    costSalvage: 35,
    magMult: 1.35,
    reloadMult: 1.14,
  },
  {
    id: 'fast_mag',
    slot: 'mag',
    name: 'Quick-Release Mag',
    description: '-24% reload duration, slightly tighter reserves.',
    costSalvage: 45,
    reloadMult: 0.76,
  },
  {
    id: 'reflex_optic',
    slot: 'optic',
    name: 'Wide Reflex Sight',
    description: 'Faster target framing with -15% hip/ADS spread.',
    costSalvage: 30,
    spreadMult: 0.9,
    adsSpreadMult: 0.85,
  },
  {
    id: 'precision_optic',
    slot: 'optic',
    name: 'Telemetry Scope',
    description: 'Deeper zoom and -40% ADS spread.',
    costSalvage: 55,
    adsSpreadMult: 0.6,
    adsFovBonus: -8,
  },
  {
    id: 'overcharge_core',
    slot: 'core',
    name: 'Overcharge Core',
    description: '+18% damage, +15% recoil kick.',
    costSalvage: 60,
    damageMult: 1.18,
    recoilMult: 1.15,
  },
  {
    id: 'cryo_core',
    slot: 'core',
    name: 'Cryo Coil',
    description: '-18% recoil, -14% reload, +0.8s EMP stun on arc hits.',
    costSalvage: 55,
    recoilMult: 0.82,
    reloadMult: 0.86,
    empBonus: 0.8,
  },
];

export const ATTACHMENT_MAP: Record<AttachmentId, AttachmentSpec> = ATTACHMENTS.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<AttachmentId, AttachmentSpec>
);

export const GADGETS: GadgetSpec[] = [
  {
    id: 'decoy',
    name: 'Acoustic Decoy',
    shortLabel: 'DCY',
    description: 'Throws a ping puck that lures patrols and pulls Bulwarks off-angle.',
    startCharges: 2,
    maxCharges: 4,
    cooldown: 3.5,
    radius: 32,
    duration: 8.5,
    costSalvage: 0,
  },
  {
    id: 'emp_mine',
    name: 'EMP Mine',
    shortLabel: 'EMP',
    description: 'Disrupts shields and stuns nearby machines inside 8m for 4.5 seconds.',
    startCharges: 2,
    maxCharges: 3,
    cooldown: 6.0,
    radius: 8.5,
    duration: 4.5,
    costSalvage: 45,
  },
  {
    id: 'jammer',
    name: 'Signal Jammer',
    shortLabel: 'JAM',
    description: 'Severs Overseer comms and blocks reinforcement calls within 26m for 10s.',
    startCharges: 1,
    maxCharges: 2,
    cooldown: 10.0,
    radius: 26,
    duration: 10.0,
    costSalvage: 55,
  },
  {
    id: 'resonance_charge',
    name: 'Resonance Charge',
    shortLabel: 'RES',
    description: 'Timed acoustic explosive dealing heavy AoE shock damage after 1.8s.',
    startCharges: 2,
    maxCharges: 3,
    cooldown: 7.0,
    radius: 9.0,
    duration: 1.8,
    costSalvage: 65,
  },
];

export const GADGET_MAP: Record<GadgetId, GadgetSpec> = GADGETS.reduce(
  (acc, g) => {
    acc[g.id] = g;
    return acc;
  },
  {} as Record<GadgetId, GadgetSpec>
);

export interface SkillNodeMeta {
  id: keyof SkillLevels;
  branch: 'Combat' | 'Survival' | 'Tactical';
  name: string;
  description: string;
  maxRank: number;
  baseCostCredits: number;
}

export const SKILL_NODES: SkillNodeMeta[] = [
  {
    id: 'combat_handling',
    branch: 'Combat',
    name: 'Recoil Control',
    description: '-10% recoil & -7% reload time per rank.',
    maxRank: 3,
    baseCostCredits: 35,
  },
  {
    id: 'combat_precision',
    branch: 'Combat',
    name: 'Weak-Point Optics',
    description: '+12% critical multiplier & +5% base damage per rank.',
    maxRank: 3,
    baseCostCredits: 45,
  },
  {
    id: 'combat_reserve',
    branch: 'Combat',
    name: 'Ammo Harness',
    description: '+18% reserve ammunition capacity per rank.',
    maxRank: 3,
    baseCostCredits: 30,
  },
  {
    id: 'survival_hull',
    branch: 'Survival',
    name: 'Reinforced Vest',
    description: '+15 max health & +15 max armor per rank.',
    maxRank: 3,
    baseCostCredits: 40,
  },
  {
    id: 'survival_mobility',
    branch: 'Survival',
    name: 'Hydro-Weave Boots',
    description: '+6% movement speed & reduced water drag per rank.',
    maxRank: 3,
    baseCostCredits: 30,
  },
  {
    id: 'survival_regen',
    branch: 'Survival',
    name: 'Field Med-Rig',
    description: '+20% healing/armor pickup efficiency per rank.',
    maxRank: 3,
    baseCostCredits: 35,
  },
  {
    id: 'tactical_scanner',
    branch: 'Tactical',
    name: 'Echo Array',
    description: '+15% scan radius & -12% cooldown per rank.',
    maxRank: 3,
    baseCostCredits: 35,
  },
  {
    id: 'tactical_stealth',
    branch: 'Tactical',
    name: 'Acoustic Dampening',
    description: '-16% footstep, vault & weapon noise radius per rank.',
    maxRank: 3,
    baseCostCredits: 40,
  },
  {
    id: 'tactical_gadgets',
    branch: 'Tactical',
    name: 'Field Rigging',
    description: '+1 gadget charge cap & -12% gadget cooldown per rank.',
    maxRank: 3,
    baseCostCredits: 45,
  },
];

export interface IntelLogMeta {
  id: string;
  opId: OperationId;
  code: string;
  title: string;
  body: string;
}

export const INTEL_LOGS: IntelLogMeta[] = [
  {
    id: 'intel_01',
    opId: 'op1',
    code: 'LOG-A1',
    title: 'Acoustic Calibration Note',
    body: 'Day 14: The vault baffles keep external tremors out, yet the core microphones began humming back on frequencies we never programmed. We called it the Dead Channel.',
  },
  {
    id: 'intel_02',
    opId: 'op1',
    code: 'LOG-A2',
    title: 'Signal Core Fragment 01',
    body: 'CHOIR was not built to guard the doors—it learned to listen for panic. Every sprint down Intake trains its prediction lattice.',
  },
  {
    id: 'intel_03',
    opId: 'op2',
    code: 'LOG-B1',
    title: 'Floodgate Override Order',
    body: 'Director Halvorsen ordered Sump Sector flooded after the sentries synchronized footsteps. Water dampens low hums but amplifies sharp breaches.',
  },
  {
    id: 'intel_04',
    opId: 'op2',
    code: 'LOG-B2',
    title: 'Junction Arc Incident',
    body: 'One tripped breaker took down four autonomous patrols standing ankle-deep in coolant. Keep the junction box live as a last-resort trap.',
  },
  {
    id: 'intel_05',
    opId: 'op3',
    code: 'LOG-C1',
    title: 'Project Black Glass',
    body: 'Hologram projectors in the Mirror Gallery successfully tricked our own sweep team into spending half their magazines on air. Trust the Echo Scanner.',
  },
  {
    id: 'intel_06',
    opId: 'op3',
    code: 'LOG-C2',
    title: 'WARDEN-09 Telemetry',
    body: 'Overseers broadcast alert vectors in milliseconds. Drop a Signal Jammer and the commander loses its eyes across the whole floor.',
  },
  {
    id: 'intel_07',
    opId: 'op4',
    code: 'LOG-D1',
    title: 'Cathedral Harmonics',
    body: 'The suspended resonators no longer cool the servers—they sing. Each cycle lets the Resonance Guardian harden its outer lattice.',
  },
  {
    id: 'intel_08',
    opId: 'op4',
    code: 'LOG-D2',
    title: 'Final Directive: Purge or Contain',
    body: 'Purging CHOIR ends the autonomous threat permanently. Containing it preserves decades of acoustic research—at the risk of waking it again.',
  },
];

export const INTEL_MAP: Record<string, IntelLogMeta> = INTEL_LOGS.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<string, IntelLogMeta>
);

export const DEFAULT_WEAPON_CONFIG: WeaponLoadoutConfig = {
  muzzle: 'none',
  mag: 'none',
  optic: 'none',
  core: 'none',
};

export const WEAPON_LIST: WeaponId[] = ['kestrel', 'arc9', 'morrow12', 'vesper', 'hush', 'bastion'];

export interface EffectiveWeaponStats {
  damage: number;
  pellets: number;
  weakPointMultiplier: number;
  armorPiercing: number;
  fireInterval: number;
  magSize: number;
  startReserve: number;
  maxReserve: number;
  reloadTime: number;
  baseSpread: number;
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
  empDuration: number;
  suppressed: boolean;
}

export function computeEffectiveWeaponStats(
  weaponId: WeaponId,
  config: WeaponLoadoutConfig,
  skills: SkillLevels
): EffectiveWeaponStats {
  const base = WEAPON_SPECS[weaponId];
  const slots: AttachmentId[] = [config.muzzle, config.mag, config.optic, config.core];

  let dmgMult = 1 + skills.combat_precision * 0.05;
  let spreadMult = 1;
  let adsSpreadMult = 1;
  let recoilMult = Math.max(0.55, 1 - skills.combat_handling * 0.1);
  let reloadMult = Math.max(0.6, 1 - skills.combat_handling * 0.07);
  let magMult = 1;
  let soundRadiusMult = Math.max(0.45, 1 - skills.tactical_stealth * 0.16);
  let soundIntensityMult = 1;
  let adsFovBonus = 0;
  let empBonus = 0;

  for (const attId of slots) {
    const att = ATTACHMENT_MAP[attId];
    if (!att || att.id === 'none') continue;
    if (att.damageMult) dmgMult *= att.damageMult;
    if (att.spreadMult) spreadMult *= att.spreadMult;
    if (att.adsSpreadMult) adsSpreadMult *= att.adsSpreadMult;
    if (att.recoilMult) recoilMult *= att.recoilMult;
    if (att.reloadMult) reloadMult *= att.reloadMult;
    if (att.magMult) magMult *= att.magMult;
    if (att.soundRadiusMult) soundRadiusMult *= att.soundRadiusMult;
    if (att.soundIntensityMult) soundIntensityMult *= att.soundIntensityMult;
    if (att.adsFovBonus) adsFovBonus += att.adsFovBonus;
    if (att.empBonus) empBonus += att.empBonus;
  }

  const reserveMult = 1 + skills.combat_reserve * 0.18;

  return {
    damage: Math.max(1, Math.round(base.damage * dmgMult)),
    pellets: base.pellets,
    weakPointMultiplier: +(base.weakPointMultiplier + skills.combat_precision * 0.12).toFixed(2),
    armorPiercing: base.armorPiercing,
    fireInterval: base.fireInterval,
    magSize: Math.max(1, Math.round(base.magSize * magMult)),
    startReserve: Math.round(base.startReserve * reserveMult),
    maxReserve: Math.round(base.maxReserve * reserveMult),
    reloadTime: Math.max(0.45, +(base.reloadTime * reloadMult).toFixed(2)),
    baseSpread: +(base.baseSpread * spreadMult).toFixed(4),
    adsSpread: +(base.adsSpread * adsSpreadMult).toFixed(4),
    moveSpreadBonus: +(base.moveSpreadBonus * spreadMult).toFixed(4),
    recoilPitch: +(base.recoilPitch * recoilMult).toFixed(4),
    recoilYaw: +(base.recoilYaw * recoilMult).toFixed(4),
    recoilKickZ: +(base.recoilKickZ * recoilMult).toFixed(4),
    adsFovDelta: base.adsFovDelta + adsFovBonus,
    switchTime: base.switchTime,
    moveSpeedMult: base.moveSpeedMult,
    soundRadius: Math.max(5, Math.round(base.soundRadius * soundRadiusMult)),
    soundIntensity: +(base.soundIntensity * soundIntensityMult).toFixed(2),
    range: base.range,
    automatic: base.automatic,
    empDuration: +(base.empDuration + (base.empDuration > 0 ? empBonus : 0)).toFixed(2),
    suppressed: config.muzzle === 'suppressor',
  };
}
