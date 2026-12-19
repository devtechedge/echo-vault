import { getZoneLabel } from './levelData';
import { BestScoreRecord, EnemyActor, MissionSnapshot, ZoneId, normalizeBestScore } from './types';

const BEST_SCORE_STORAGE_KEY = 'echo_vault_best_score_v1';

export interface MissionProgressInput {
  zone: ZoneId;
  coresCollected: Set<number>;
  enemies: EnemyActor[];
  finalWaveActive: boolean;
  playerZ: number;
}

export function computeMissionSnapshot(input: MissionProgressInput): MissionSnapshot {
  const { zone, coresCollected, enemies, finalWaveActive, playerZ } = input;
  const intakeCleared = enemies
    .filter((e) => e.zone === 'intake')
    .every((e) => e.state === 'destroyed');
  const bulwarkDefeated = enemies
    .filter((e) => e.type === 'bulwark' && e.zone === 'archive')
    .every((e) => e.state === 'destroyed');
  const finalWaveEnemies = enemies.filter((e) => e.id.startsWith('e_c_w_'));
  const finalWaveRemaining = finalWaveEnemies.filter((e) => e.state !== 'destroyed').length;

  const has1 = coresCollected.has(1);
  const has2 = coresCollected.has(2);
  const has3 = coresCollected.has(3);
  const count = coresCollected.size;
  const extractionUnlocked = has1 && has2 && has3 && finalWaveActive && finalWaveRemaining === 0;

  let stepIndex = 1;
  let objectiveTitle = 'Enter the Facility';
  let objectiveDetail = 'Advance into Zone A Intake Atrium';

  if (playerZ >= -9 && !has1 && !intakeCleared) {
    stepIndex = 1;
    objectiveTitle = 'Enter the Facility';
    objectiveDetail = 'Advance into Zone A Intake Atrium';
  } else if (!intakeCleared && !has1) {
    stepIndex = 2;
    objectiveTitle = 'Clear Intake Security';
    objectiveDetail = 'Eliminate patrolling Sentinels and Lurkers';
  } else if (!has1) {
    stepIndex = 3;
    objectiveTitle = 'Recover Signal Core 01';
    objectiveDetail = 'Collect the mint-lit core at the north podium';
  } else if (zone === 'intake' && !has2) {
    stepIndex = 4;
    objectiveTitle = 'Enter Acoustic Archive';
    objectiveDetail = 'Take the blast doorway or west stealth duct';
  } else if (!has2) {
    stepIndex = 5;
    objectiveTitle = 'Recover Signal Core 02';
    objectiveDetail = 'Use an Acoustic Decoy to pull guards off the west bay';
  } else if (!bulwarkDefeated) {
    stepIndex = 6;
    objectiveTitle = 'Neutralize Bulwark Unit';
    objectiveDetail = 'Flank behind its shield to hit the rear capacitor';
  } else if (zone !== 'reactor' && !has3) {
    stepIndex = 7;
    objectiveTitle = 'Enter Resonance Reactor';
    objectiveDetail = 'Breach Zone C through the north corridor';
  } else if (!has3) {
    stepIndex = 8;
    objectiveTitle = 'Recover Signal Core 03';
    objectiveDetail = 'Seize the final core beneath the suspended rings';
  } else if (finalWaveRemaining > 0) {
    stepIndex = 9;
    objectiveTitle = 'Survive Final Wave';
    objectiveDetail = `${finalWaveRemaining} hostile${finalWaveRemaining === 1 ? '' : 's'} remaining in chamber`;
  } else {
    stepIndex = 10;
    objectiveTitle = 'Reach Extraction Elevator';
    objectiveDetail = 'Proceed to the illuminated north lift';
  }

  return {
    stepIndex,
    objectiveTitle,
    objectiveDetail,
    zone,
    zoneName: getZoneLabel(zone),
    coresCollected: count,
    totalCores: 3,
    extractionUnlocked,
    finalWaveActive,
    finalWaveRemaining,
    bulwarkDefeated,
    initialWaveCleared: intakeCleared,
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
  // Target mission time ~6-10 min (reward speed up to 600s)
  const timeBonus = params.won ? Math.max(0, Math.round((600 - params.timeSeconds) * 4)) : 0;
  const damagePenalty = Math.round(params.damageTaken * 5);

  const score = Math.max(
    0,
    params.killScore + coreBonus + accuracyBonus + victoryBonus + timeBonus - damagePenalty
  );

  let rank = 'C';
  if (!params.won) {
    rank = params.coresCollected >= 2 ? 'B-' : 'C';
  } else if (score >= 9200) {
    rank = 'S';
  } else if (score >= 7600) {
    rank = 'A';
  } else if (score >= 5800) {
    rank = 'B';
  }

  return {
    score,
    accuracy: Math.round(accuracy * 100),
    rank,
  };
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
    // ignore storage access errors
  }
}
