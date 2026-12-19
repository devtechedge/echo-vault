import { OPERATION_MAP } from './campaignData';
import { getZoneLabel } from './levelData';
import {
  BestScoreRecord,
  DifficultyId,
  ENEMY_SPECS,
  EnemyActor,
  InteractableSpec,
  MissionSnapshot,
  ObjectiveKind,
  OperationId,
  ZoneId,
  normalizeBestScore,
} from './types';

const BEST_SCORE_STORAGE_KEY = 'echo_vault_best_score_v1';

export interface MissionProgressInput {
  operationId?: OperationId;
  zone: ZoneId;
  coresCollected: Set<number>;
  enemies: EnemyActor[];
  interactables?: InteractableSpec[];
  finalWaveActive: boolean;
  playerZ: number;
  waterDrained?: boolean;
  powerRestored?: boolean;
  lasersDisabled?: boolean;
  alarmTriggered?: boolean;
  jammerActiveTimer?: number;
  choirChoice?: 'purge' | 'contain' | null;
}

export function computeMissionSnapshot(input: MissionProgressInput): MissionSnapshot {
  const opId = input.operationId ?? 'op1';
  const opMeta = OPERATION_MAP[opId];
  const {
    zone,
    coresCollected,
    enemies,
    interactables = [],
    finalWaveActive,
    playerZ,
    waterDrained = false,
    powerRestored = false,
    lasersDisabled = opId !== 'op3',
    alarmTriggered = false,
    jammerActiveTimer = 0,
    choirChoice = null,
  } = input;

  const has1 = coresCollected.has(1);
  const has2 = coresCollected.has(2);
  const has3 = coresCollected.has(3);
  const count = coresCollected.size;

  const zone1Enemies = enemies.filter((e) => e.zone === 'intake' || e.zone === 'zone1');
  const intakeCleared = zone1Enemies.every((e) => e.state === 'destroyed');
  const bulwarkDefeated = enemies
    .filter((e) => e.type === 'bulwark' && (e.zone === 'archive' || e.zone === 'zone2'))
    .every((e) => e.state === 'destroyed');

  const finalWaveEnemies = enemies.filter((e) => e.id.startsWith('e_c_w_'));
  const finalWaveRemaining = finalWaveEnemies.filter((e) => e.state !== 'destroyed').length;

  const bossActor = enemies.find((e) => ENEMY_SPECS[e.type].isBoss && e.active);
  const bossDefeated = !bossActor || bossActor.state === 'destroyed';

  const optionalItems = interactables.filter((i) => i.optional);
  const optionalDone = optionalItems.filter((i) => i.completed).length;
  const optionalTotal = optionalItems.length;

  let extractionUnlocked = false;
  if (opId === 'op1' || opId === 'op2') {
    extractionUnlocked = has1 && has2 && has3 && finalWaveActive && finalWaveRemaining === 0;
  } else if (opId === 'op3') {
    extractionUnlocked = has1 && has2 && has3 && bossDefeated;
  } else {
    extractionUnlocked = has1 && has2 && has3 && bossDefeated && choirChoice !== null;
  }

  let stepIndex = 1;
  let objectiveKind: ObjectiveKind = 'investigate';
  let objectiveTitle = 'Enter the Facility';
  let objectiveDetail = 'Advance into the first sector';

  if (opId === 'op1') {
    if (playerZ >= -9 && !has1 && !intakeCleared) {
      stepIndex = 1;
      objectiveKind = 'investigate';
      objectiveTitle = 'Enter the Facility';
      objectiveDetail = 'Advance into Zone A Intake Atrium';
    } else if (!intakeCleared && !has1) {
      stepIndex = 2;
      objectiveKind = 'eliminate';
      objectiveTitle = 'Clear Intake Security';
      objectiveDetail = 'Eliminate patrolling Sentinels and Lurkers';
    } else if (!has1) {
      stepIndex = 3;
      objectiveKind = 'retrieve';
      objectiveTitle = 'Recover Signal Core 01';
      objectiveDetail = 'Collect the mint-lit core at the north podium';
    } else if (zone === 'intake' && !has2) {
      stepIndex = 4;
      objectiveKind = 'investigate';
      objectiveTitle = 'Enter Acoustic Archive';
      objectiveDetail = 'Take the center passage or west stealth duct';
    } else if (!has2) {
      stepIndex = 5;
      objectiveKind = 'retrieve';
      objectiveTitle = 'Recover Signal Core 02';
      objectiveDetail = 'Use an Acoustic Decoy to pull guards off the west bay';
    } else if (!bulwarkDefeated) {
      stepIndex = 6;
      objectiveKind = 'eliminate';
      objectiveTitle = 'Neutralize Bulwark Unit';
      objectiveDetail = 'Flank behind its shield to hit the rear capacitor';
    } else if (zone !== 'reactor' && !has3) {
      stepIndex = 7;
      objectiveKind = 'investigate';
      objectiveTitle = 'Enter Resonance Reactor';
      objectiveDetail = 'Breach Zone C through the north corridor';
    } else if (!has3) {
      stepIndex = 8;
      objectiveKind = 'retrieve';
      objectiveTitle = 'Recover Signal Core 03';
      objectiveDetail = 'Seize the final core beneath the suspended rings';
    } else if (finalWaveRemaining > 0) {
      stepIndex = 9;
      objectiveKind = 'survive';
      objectiveTitle = 'Survive Final Wave';
      objectiveDetail = `${finalWaveRemaining} hostile${finalWaveRemaining === 1 ? '' : 's'} remaining in chamber`;
    } else {
      stepIndex = 10;
      objectiveKind = 'extract';
      objectiveTitle = 'Reach Extraction Elevator';
      objectiveDetail = 'Proceed to the illuminated north lift';
    }
  } else if (opId === 'op2') {
    if (!has1) {
      stepIndex = 1;
      objectiveKind = 'retrieve';
      objectiveTitle = 'Recover Coolant Core 01';
      objectiveDetail = 'Use the electrical junction [F] to shock flooded patrols';
    } else if (!has2) {
      stepIndex = 2;
      objectiveKind = 'retrieve';
      objectiveTitle = 'Recover Coolant Core 02';
      objectiveDetail = 'Drain the sump valve or cross the central dry bridge';
    } else if (!has3) {
      stepIndex = 3;
      objectiveKind = 'retrieve';
      objectiveTitle = 'Recover Turbine Core 03';
      objectiveDetail = 'Breach Turbine Hall and watch for Overseer alerts';
    } else if (finalWaveRemaining > 0) {
      stepIndex = 4;
      objectiveKind = 'survive';
      objectiveTitle = 'Clear Turbine Counterattack';
      objectiveDetail = `${finalWaveRemaining} hostile${finalWaveRemaining === 1 ? '' : 's'} remaining`;
    } else {
      stepIndex = 5;
      objectiveKind = 'extract';
      objectiveTitle = 'Reach Extraction Lift';
      objectiveDetail = 'Evacuate through the north turbine bulkhead';
    }
  } else if (opId === 'op3') {
    if (!has1) {
      stepIndex = 1;
      objectiveKind = 'retrieve';
      objectiveTitle = 'Recover Cipher Core 01';
      objectiveDetail = 'Scan to expose Wraith camo & ignore hologram decoys';
    } else if (!has2) {
      stepIndex = 2;
      objectiveKind = 'retrieve';
      objectiveTitle = 'Recover Mirror Core 02';
      objectiveDetail = 'Prioritize Screamers to stop telemetry disruption';
    } else if (!lasersDisabled) {
      stepIndex = 3;
      objectiveKind = 'disable';
      objectiveTitle = 'Disable Laser Security Gate';
      objectiveDetail = 'Operate the east Mirror Gallery terminal [F]';
    } else if (!has3) {
      stepIndex = 4;
      objectiveKind = 'retrieve';
      objectiveTitle = 'Recover Vault Core 03';
      objectiveDetail = 'Advance into the Command Vault arena';
    } else if (!bossDefeated) {
      stepIndex = 5;
      objectiveKind = 'defeat_boss';
      objectiveTitle = 'Defeat WARDEN-09';
      objectiveDetail = 'Flank rear core or disrupt shielding with EMP';
    } else {
      stepIndex = 6;
      objectiveKind = 'extract';
      objectiveTitle = 'Extract from Black Glass';
      objectiveDetail = 'Proceed to the north Command Vault lift';
    }
  } else {
    if (!has1) {
      stepIndex = 1;
      objectiveKind = 'retrieve';
      objectiveTitle = 'Recover Harmonic Core 01';
      objectiveDetail = 'Advance down the Choir Nave';
    } else if (!has2) {
      stepIndex = 2;
      objectiveKind = 'retrieve';
      objectiveTitle = 'Recover Choir Core 02';
      objectiveDetail = 'Deploy a Signal Jammer to mute Overseer comms';
    } else if (!has3) {
      stepIndex = 3;
      objectiveKind = 'retrieve';
      objectiveTitle = 'Recover Sanctum Core 03';
      objectiveDetail = 'Enter the Core Sanctum beneath the spire';
    } else if (!bossDefeated) {
      stepIndex = 4;
      objectiveKind = 'defeat_boss';
      objectiveTitle = 'Defeat Resonance Guardian';
      objectiveDetail = 'Endure all three harmonic phases & strike its core';
    } else if (!choirChoice) {
      stepIndex = 5;
      objectiveKind = 'activate';
      objectiveTitle = 'Choose CHOIR Fate';
      objectiveDetail = 'Select PURGE (left) or CONTAIN (right) terminal [F]';
    } else {
      stepIndex = 6;
      objectiveKind = 'extract';
      objectiveTitle = 'Complete Campaign Extraction';
      objectiveDetail = `Decision locked: ${choirChoice.toUpperCase()} — board north lift`;
    }
  }

  return {
    operationId: opId,
    operationCode: opMeta.code,
    operationName: opMeta.name,
    stepIndex,
    objectiveKind,
    objectiveTitle,
    objectiveDetail,
    optionalTitle: optionalTotal > 0 ? `Optional Intel & Systems (${optionalDone}/${optionalTotal})` : null,
    optionalDone,
    optionalTotal,
    zone,
    zoneName: getZoneLabel(zone, opId),
    coresCollected: count,
    totalCores: 3,
    extractionUnlocked,
    finalWaveActive,
    finalWaveRemaining,
    bulwarkDefeated,
    initialWaveCleared: intakeCleared,
    waterDrained,
    powerRestored,
    lasersDisabled,
    alarmTriggered,
    jammerActiveTimer,
    bossName:
      bossActor &&
      bossActor.state !== 'destroyed' &&
      (zone === 'reactor' ||
        zone === 'zone3' ||
        Math.abs(playerZ - bossActor.z) < 56 ||
        bossActor.alertness > 0.25 ||
        bossActor.hp < bossActor.maxHp)
        ? ENEMY_SPECS[bossActor.type].name
        : null,
    bossHp: bossActor && bossActor.state !== 'destroyed' ? bossActor.hp : 0,
    bossMaxHp: bossActor ? bossActor.maxHp : 0,
    bossPhase: bossActor ? bossActor.bossPhase : 1,
  };
}

export interface ScoreParams {
  won: boolean;
  timeSeconds: number;
  shotsFired: number;
  shotsHit: number;
  coresCollected: number;
  kills: number;
  damageTaken: number;
  killScore: number;
  optionalDone?: number;
  difficultyScoreMult?: number;
}

export function calculateFinalScore(params: ScoreParams): {
  score: number;
  accuracy: number;
  rank: string;
} {
  const accuracy = params.shotsFired > 0 ? Math.min(1, params.shotsHit / params.shotsFired) : 0;
  const coreBonus = params.coresCollected * 1000;
  const accuracyBonus = Math.round(accuracy * 1500);
  const victoryBonus = params.won ? 2000 : 0;
  const optionalBonus = (params.optionalDone ?? 0) * 350;
  const timeBonus = params.won ? Math.max(0, Math.round((600 - params.timeSeconds) * 4)) : 0;
  const damagePenalty = Math.round(params.damageTaken * 5);

  const rawScore = Math.max(
    0,
    params.killScore + coreBonus + accuracyBonus + victoryBonus + optionalBonus + timeBonus - damagePenalty
  );
  const score = Math.round(rawScore * (params.difficultyScoreMult ?? 1.0));

  let rank = 'C';
  if (!params.won) {
    rank = params.coresCollected >= 2 ? 'B-' : 'C';
  } else if (score >= 9600) {
    rank = 'S';
  } else if (score >= 7800) {
    rank = 'A';
  } else if (score >= 5900) {
    rank = 'B';
  }

  return {
    score,
    accuracy: Math.round(accuracy * 100),
    rank,
  };
}

export function calculateMissionRewards(params: {
  operationId: OperationId;
  won: boolean;
  difficulty: DifficultyId;
  kills: number;
  optionalDone: number;
  intelCount: number;
  resourceMult: number;
}) {
  const op = OPERATION_MAP[params.operationId];
  const baseSalvage = params.won ? op.baseRewardSalvage : Math.round(op.baseRewardSalvage * 0.3);
  const baseCredits = params.won ? op.baseRewardCredits : Math.round(op.baseRewardCredits * 0.3);
  const baseXp = params.won ? op.baseRewardXp : Math.round(op.baseRewardXp * 0.35);

  const salvageEarned = Math.round(
    (baseSalvage + params.kills * 12 + params.optionalDone * 20) * params.resourceMult
  );
  const creditsEarned = Math.round(
    (baseCredits + params.optionalDone * 18 + params.intelCount * 22) * params.resourceMult
  );
  const xpEarned = Math.round(
    (baseXp + params.kills * 25 + params.optionalDone * 40) * params.resourceMult
  );

  return { salvageEarned, creditsEarned, xpEarned };
}

export function loadBestScore(): BestScoreRecord | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(BEST_SCORE_STORAGE_KEY);
    if (!raw) return null;
    return normalizeBestScore(JSON.parse(raw));
  } catch {
    return null;
  }
}

export function saveBestScore(record: BestScoreRecord): boolean {
  if (typeof window === 'undefined') return false;
  const safe = normalizeBestScore(record);
  if (!safe) return false;
  const current = loadBestScore();
  if (current && current.score >= safe.score) return false;
  try {
    window.localStorage.setItem(BEST_SCORE_STORAGE_KEY, JSON.stringify(safe));
    return true;
  } catch {
    return false;
  }
}

export function clearBestScoreStorage(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(BEST_SCORE_STORAGE_KEY);
  } catch {
    // ignore
  }
}
