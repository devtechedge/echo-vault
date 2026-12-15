'use client';

import React, { useEffect, useState, useSyncExternalStore } from 'react';
import { Check, RotateCcw, Share2, Smartphone, Trash2, Volume2, VolumeX, WifiOff, X } from 'lucide-react';
import { OPERATION_MAP } from '@/lib/game/campaignData';
import {
  BestScoreRecord,
  GameSettings,
  HudSnapshot,
  OperationId,
  QualityProfile,
} from '@/lib/game/types';

function useEscapeKey(active: boolean, onEscape: () => void) {
  useEffect(() => {
    if (!active) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onEscape();
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [active, onEscape]);
}

export const PauseModal: React.FC<{
  hud: HudSnapshot;
  muted: boolean;
  onToggleMute: () => void;
  onResume: () => void;
  onRestart: () => void;
  onOpenSettings: () => void;
  onOpenHub: () => void;
  onTitle: () => void;
}> = ({ hud, muted, onToggleMute, onResume, onRestart, onOpenSettings, onOpenHub, onTitle }) => {
  useEscapeKey(true, onResume);
  const mins = Math.floor(hud.elapsedSeconds / 60);
  const secs = String(Math.floor(hud.elapsedSeconds % 60)).padStart(2, '0');

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="pause-modal-title"
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#080d12]/78 p-4"
    >
      <div className="w-full max-w-sm border border-[#31414f] bg-[#10171e] p-6 text-[#e6edf3]">
        <div className="flex items-start justify-between">
          <div>
            <h2
              id="pause-modal-title"
              className="font-display text-2xl font-bold tracking-[0.08em] uppercase text-[#f1f5f9]"
            >
              Paused
            </h2>
            <p className="mt-0.5 text-xs text-[#8ea2b3]">
              {hud.mission.operationCode} · {hud.mission.zoneName}
            </p>
          </div>
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            className="flex h-8 w-8 items-center justify-center border border-[#2f404f] bg-[#151e26] text-[#cbd8e3] hover:border-[#22d3ee] cursor-pointer"
          >
            {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>
        </div>

        <div className="mt-4 grid grid-cols-4 gap-2 border-y border-[#23303c] py-3 font-mono text-[11px] tabular-nums">
          <div>
            <div className="text-[9px] uppercase text-[#7f94a6]">HP/AR</div>
            <div className={hud.hp <= 30 ? 'text-[#f87171]' : 'text-[#6ee7b7]'}>
              {hud.hp}/{hud.armor}
            </div>
          </div>
          <div>
            <div className="text-[9px] uppercase text-[#7f94a6]">Cores</div>
            <div className="text-[#f1f5f9]">
              {hud.mission.coresCollected}/{hud.mission.totalCores}
            </div>
          </div>
          <div>
            <div className="text-[9px] uppercase text-[#7f94a6]">Score</div>
            <div className="text-[#f1f5f9]">{hud.score}</div>
          </div>
          <div>
            <div className="text-[9px] uppercase text-[#7f94a6]">Time</div>
            <div className="text-[#f1f5f9]">
              {mins}:{secs}
            </div>
          </div>
        </div>

        <div className="mt-5 flex flex-col gap-2">
          <button
            type="button"
            onClick={onResume}
            className="w-full border border-[#fbbf24] bg-[#f59e0b] py-2.5 font-display text-sm font-bold uppercase tracking-[0.12em] text-[#0e1419] hover:bg-[#fbbf24] cursor-pointer"
          >
            Resume
          </button>
          <button
            type="button"
            onClick={onOpenSettings}
            className="w-full border border-[#3a4a59] bg-[#17212a] py-2.5 font-display text-sm font-semibold uppercase tracking-[0.1em] text-[#e6edf3] hover:border-[#22d3ee] cursor-pointer"
          >
            Settings
          </button>
          <button
            type="button"
            onClick={onRestart}
            className="w-full border border-[#3a4a59] bg-[#17212a] py-2.5 font-display text-sm font-semibold uppercase tracking-[0.1em] text-[#e6edf3] hover:border-[#f59e0b] cursor-pointer"
          >
            Restart {hud.mission.operationCode}
          </button>
          <button
            type="button"
            onClick={onOpenHub}
            className="w-full border border-[#2d404e] bg-[#131c24] py-2 font-mono text-xs uppercase tracking-[0.1em] text-[#9fb2c4] hover:border-[#6ee7b7] hover:text-white cursor-pointer"
          >
            Operations Hub
          </button>
          <button
            type="button"
            onClick={onTitle}
            className="w-full border border-transparent py-1.5 text-xs font-medium uppercase tracking-[0.12em] text-[#8ea2b3] hover:text-white cursor-pointer"
          >
            Return to Title
          </button>
        </div>
      </div>
    </div>
  );
};

export const OutcomeModal: React.FC<{
  outcome: NonNullable<HudSnapshot['outcome']>;
  bestScore: BestScoreRecord | null;
  onRestart: () => void;
  onNextOp: (nextOpId: OperationId) => void;
  onOpenHub: () => void;
  onTitle: () => void;
}> = ({ outcome, bestScore, onRestart, onNextOp, onOpenHub, onTitle }) => {
  const [copied, setCopied] = useState(false);
  const mins = Math.floor(outcome.timeSeconds / 60);
  const secs = String(Math.floor(outcome.timeSeconds % 60)).padStart(2, '0');

  const handleShare = async () => {
    const summary = `Echo Vault — ${outcome.operationName} (${outcome.difficulty.toUpperCase()}) | ${
      outcome.won ? 'EXTRACTED' : 'SIGNAL LOST'
    } | Rank ${outcome.rank} | ${outcome.score} PTS | ${outcome.coresCollected}/3 Cores | ${
      outcome.accuracy
    }% Acc | ${mins}:${secs} | ${outcome.kills} Kills`;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(summary);
        setCopied(true);
        window.setTimeout(() => setCopied(false), 2000);
      }
    } catch {
      // Clipboard blocked in restricted browser contexts
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="outcome-modal-title"
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#080d12]/84 p-4"
    >
      <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto border border-[#31414f] bg-[#10171e] p-6 text-[#e6edf3]">
        <div className="flex items-start justify-between">
          <div>
            <div
              className={`font-mono text-xs uppercase tracking-[0.2em] ${
                outcome.won ? 'text-[#6ee7b7]' : 'text-[#f87171]'
              }`}
            >
              {outcome.operationName} · {outcome.difficulty}
            </div>
            <h2
              id="outcome-modal-title"
              className="mt-1 font-display text-3xl font-bold uppercase tracking-[0.06em] text-[#f2f6fa]"
            >
              {outcome.won ? 'Mission Cleared' : 'Operative Down'}
            </h2>
          </div>
          <div className="border border-[#f59e0b]/60 bg-[#1a2229] px-3 py-1.5 text-center">
            <div className="font-mono text-[10px] uppercase text-[#9eb1c2]">Rank</div>
            <div className="font-display text-2xl font-bold text-[#fbbf24]">{outcome.rank}</div>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-3 gap-2 border-y border-[#23303c] py-3.5 font-mono tabular-nums">
          <div>
            <div className="text-[10px] uppercase text-[#8ea2b3]">Score</div>
            <div className="mt-0.5 text-lg font-semibold text-[#f1f5f9]">{outcome.score}</div>
            {outcome.isNewBest && <div className="text-[10px] text-[#6ee7b7]">New Best</div>}
          </div>
          <div>
            <div className="text-[10px] uppercase text-[#8ea2b3]">Time</div>
            <div className="mt-0.5 text-lg font-semibold text-[#f1f5f9]">
              {mins}:{secs}
            </div>
          </div>
          <div>
            <div className="text-[10px] uppercase text-[#8ea2b3]">Accuracy</div>
            <div className="mt-0.5 text-lg font-semibold text-[#f1f5f9]">{outcome.accuracy}%</div>
          </div>
          <div>
            <div className="text-[10px] uppercase text-[#8ea2b3]">Cores</div>
            <div className="mt-0.5 text-base font-semibold text-[#6ee7b7]">
              {outcome.coresCollected}/3
            </div>
          </div>
          <div>
            <div className="text-[10px] uppercase text-[#8ea2b3]">Hostiles</div>
            <div className="mt-0.5 text-base font-semibold text-[#f1f5f9]">{outcome.kills}</div>
          </div>
          <div>
            <div className="text-[10px] uppercase text-[#8ea2b3]">Damage</div>
            <div className="mt-0.5 text-base font-semibold text-[#f87171]">
              {outcome.damageTaken}
            </div>
          </div>
        </div>

        {/* Rewards */}
        <div className="mt-3 flex flex-wrap items-center gap-3 font-mono text-xs tabular-nums">
          <span className="text-[#fbbf24]">+{outcome.salvageEarned} Salvage</span>
          <span className="text-[#6ee7b7]">+{outcome.creditsEarned} Credits</span>
          <span className="text-[#22d3ee]">+{outcome.xpEarned} XP</span>
          {outcome.leveledUp && (
            <span className="border border-[#6ee7b7] bg-[#102624] px-1.5 py-0.5 text-[10px] uppercase text-[#6ee7b7]">
              Level Up
            </span>
          )}
          {outcome.intelUnlocked.length > 0 && (
            <span className="text-[#a78bfa]">+{outcome.intelUnlocked.length} Intel Decrypted</span>
          )}
        </div>

        {bestScore && !outcome.isNewBest && (
          <div className="mt-2 font-mono text-[11px] text-[#8ea2b3] tabular-nums">
            Personal Best: {bestScore.score} · Rank {bestScore.rank}
          </div>
        )}

        <div className="mt-5 flex flex-wrap gap-2">
          {outcome.won && outcome.nextOpId && (
            <button
              type="button"
              onClick={() => onNextOp(outcome.nextOpId!)}
              className="flex-1 border border-[#6ee7b7] bg-[#10b981] py-2.5 font-display text-sm font-bold uppercase tracking-[0.12em] text-[#071510] hover:bg-[#34d399] cursor-pointer"
            >
              Next: {OPERATION_MAP[outcome.nextOpId].code}
            </button>
          )}
          <button
            type="button"
            data-start="true"
            onClick={onRestart}
            className="flex-1 border border-[#fbbf24] bg-[#f59e0b] py-2.5 font-display text-sm font-bold uppercase tracking-[0.12em] text-[#0e1419] hover:bg-[#fbbf24] cursor-pointer"
          >
            {outcome.won ? 'Replay' : 'Try Again'}
          </button>
          <button
            type="button"
            onClick={onOpenHub}
            className="border border-[#22d3ee]/70 bg-[#10232b] px-4 py-2.5 font-mono text-xs uppercase text-[#cffafe] hover:border-[#6ee7b7] cursor-pointer"
          >
            Hub
          </button>
          <button
            type="button"
            onClick={() => void handleShare()}
            aria-label="Copy run summary"
            className="inline-flex items-center gap-1.5 border border-[#3a4a59] bg-[#17212a] px-3 py-2.5 font-mono text-xs uppercase text-[#dce6f0] hover:border-[#6ee7b7] cursor-pointer"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-[#6ee7b7]" /> : <Share2 className="h-3.5 w-3.5" />}
            {copied ? 'Copied' : 'Share'}
          </button>
          <button
            type="button"
            onClick={onTitle}
            className="border border-[#3a4a59] bg-[#17212a] px-3.5 py-2.5 font-mono text-xs uppercase text-[#e6edf3] hover:border-[#22d3ee] cursor-pointer"
          >
            Title
          </button>
        </div>
      </div>
    </div>
  );
};

export const CampaignCompleteModal: React.FC<{
  outcome: NonNullable<HudSnapshot['outcome']>;
  onOpenHub: () => void;
  onReplay: () => void;
  onTitle: () => void;
}> = ({ outcome, onOpenHub, onReplay, onTitle }) => {
  const purged = outcome.choirChoice !== 'contain';
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="campaign-complete-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#06090d]/92 p-4"
    >
      <div className="w-full max-w-lg border border-[#fbbf24]/80 bg-[#101318] p-7 text-[#e6edf3]">
        <div className="font-mono text-xs uppercase tracking-[0.26em] text-[#fbbf24]">
          Campaign Complete · Ending: {purged ? 'PURGE' : 'CONTAIN'}
        </div>
        <h2
          id="campaign-complete-title"
          className="mt-1 font-display text-3xl font-bold uppercase tracking-[0.06em] text-[#f2f6fa]"
        >
          The Choir Silenced
        </h2>
        <p className="mt-3 text-sm leading-relaxed text-[#cbd8e3]">
          {purged
            ? 'You triggered the acoustic core purge. Echo Vault collapses into static, permanently ending CHOIR and freeing every relay channel beneath the surface.'
            : 'You isolated the cathedral resonators inside a sealed containment loop. CHOIR still hums behind thick concrete baffles—waiting for whatever comes next.'}
        </p>

        <div className="mt-5 grid grid-cols-3 gap-2 border-y border-[#2a313a] py-3 font-mono text-xs tabular-nums">
          <div>
            <div className="text-[10px] uppercase text-[#8ea2b3]">Rank</div>
            <div className="mt-0.5 text-xl font-bold text-[#fbbf24]">{outcome.rank}</div>
          </div>
          <div>
            <div className="text-[10px] uppercase text-[#8ea2b3]">Score</div>
            <div className="mt-0.5 text-xl font-bold text-[#f1f5f9]">{outcome.score}</div>
          </div>
          <div>
            <div className="text-[10px] uppercase text-[#8ea2b3]">Rewards</div>
            <div className="mt-0.5 text-sm font-semibold text-[#6ee7b7]">
              +{outcome.salvageEarned}S / +{outcome.creditsEarned}C
            </div>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={onOpenHub}
            className="flex-1 border border-[#fbbf24] bg-[#f59e0b] py-2.5 font-display text-sm font-bold uppercase tracking-[0.12em] text-[#0e1419] hover:bg-[#fbbf24] cursor-pointer"
          >
            Operations Hub
          </button>
          <button
            type="button"
            onClick={onReplay}
            className="border border-[#3a4a59] bg-[#17212a] px-4 py-2.5 font-display text-sm font-semibold uppercase text-[#e6edf3] hover:border-[#22d3ee] cursor-pointer"
          >
            Replay OP-04
          </button>
          <button
            type="button"
            onClick={onTitle}
            className="border border-[#3a4a59] bg-[#17212a] px-4 py-2.5 font-display text-sm font-semibold uppercase text-[#e6edf3] hover:border-[#6ee7b7] cursor-pointer"
          >
            Title
          </button>
        </div>
      </div>
    </div>
  );
};

export const BriefingModal: React.FC<{
  opId: OperationId;
  onClose: () => void;
  onStart: () => void;
}> = ({ opId, onClose, onStart }) => {
  useEscapeKey(true, onClose);
  const op = OPERATION_MAP[opId];
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="briefing-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#080d12]/84 p-4"
    >
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto border border-[#31414f] bg-[#10171e] p-6 text-[#e6edf3]">
        <div className="flex items-center justify-between">
          <div>
            <div
              className="font-mono text-[10px] uppercase tracking-[0.2em]"
              style={{ color: op.palette.accentHex }}
            >
              {op.code} · {op.environmentTag}
            </div>
            <h2
              id="briefing-modal-title"
              className="font-display text-2xl font-bold uppercase tracking-[0.06em]"
            >
              {op.name}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close briefing"
            className="p-1 text-[#8ea2b3] hover:text-white cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <p className="mt-3 text-sm leading-relaxed text-[#bccbd8]">{op.briefing}</p>

        <div className="mt-4 space-y-2.5 border-t border-[#23303c] pt-4 text-sm text-[#bccbd8]">
          {op.tacticalNotes.map((note, idx) => (
            <div key={idx}>
              <strong style={{ color: op.palette.accentHex }}>0{idx + 1}.</strong> {note}
            </div>
          ))}
          {op.bossName && (
            <div className="border border-[#f43f5e]/45 bg-[#1c1015] px-3 py-2 text-xs text-[#fecdd3]">
              <strong className="uppercase text-[#fda4af]">Boss Threat:</strong> {op.bossName}
            </div>
          )}
        </div>

        <div className="mt-6 flex gap-2.5">
          <button
            type="button"
            onClick={() => {
              onClose();
              onStart();
            }}
            className="flex-1 border border-[#fbbf24] bg-[#f59e0b] py-2.5 font-display text-sm font-bold uppercase tracking-[0.12em] text-[#0e1419] hover:bg-[#fbbf24] cursor-pointer"
          >
            Deploy {op.code}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="border border-[#3a4a59] bg-[#17212a] px-5 py-2.5 font-display text-sm font-semibold uppercase tracking-[0.1em] text-[#e6edf3] cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};

export const SettingsModal: React.FC<{
  settings: GameSettings;
  bestScore: BestScoreRecord | null;
  onUpdate: (patch: Partial<GameSettings>) => void;
  onReset: () => void;
  onClearBestScore: () => void;
  onResetProfile: () => void;
  onCalibrateGyro: () => void;
  onClose: () => void;
}> = ({
  settings,
  bestScore,
  onUpdate,
  onReset,
  onClearBestScore,
  onResetProfile,
  onCalibrateGyro,
  onClose,
}) => {
  const [gyroNote, setGyroNote] = useState<string | null>(null);
  const [confirmClearBest, setConfirmClearBest] = useState(false);
  const [confirmResetProfile, setConfirmResetProfile] = useState(false);

  useEscapeKey(true, onClose);

  const toggleGyro = async () => {
    if (settings.gyroEnabled) {
      onUpdate({ gyroEnabled: false });
      setGyroNote(null);
      return;
    }
    const devOri = DeviceOrientationEvent as unknown as {
      requestPermission?: () => Promise<'granted' | 'denied'>;
    };
    if (typeof devOri?.requestPermission === 'function') {
      try {
        const res = await devOri.requestPermission();
        if (res === 'granted') {
          onUpdate({ gyroEnabled: true });
          setGyroNote('Gyroscope active.');
        } else {
          setGyroNote('Motion permission denied.');
        }
      } catch {
        setGyroNote('Gyroscope unavailable.');
      }
    } else {
      onUpdate({ gyroEnabled: true });
      setGyroNote('Gyroscope enabled (device sensor required).');
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#080d12]/84 p-4"
    >
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto border border-[#31414f] bg-[#10171e] p-6 text-[#e6edf3]">
        <div className="flex items-center justify-between">
          <h2
            id="settings-modal-title"
            className="font-display text-2xl font-bold uppercase tracking-[0.06em]"
          >
            Controls & Settings
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="p-1 text-[#8ea2b3] hover:text-white cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 space-y-4 text-xs">
          <div>
            <div className="mb-1.5 flex items-center justify-between text-[#a9bccd]">
              <span className="uppercase tracking-wider">Graphics Quality</span>
              <span className="font-mono uppercase text-[#f1f5f9]">{settings.quality}</span>
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {(['low', 'medium', 'high'] as QualityProfile[]).map((q) => (
                <button
                  key={q}
                  type="button"
                  aria-pressed={settings.quality === q}
                  onClick={() => onUpdate({ quality: q })}
                  className={`border py-1.5 font-mono uppercase cursor-pointer ${
                    settings.quality === q
                      ? 'border-[#f59e0b] bg-[#2a2114] text-[#fbbf24]'
                      : 'border-[#2f3f4d] bg-[#151e26] text-[#9bb0c2]'
                  }`}
                >
                  {q}
                </button>
              ))}
            </div>
          </div>

          <label className="block">
            <div className="mb-1 flex justify-between text-[#a9bccd]">
              <span className="uppercase tracking-wider">Horizontal Sensitivity</span>
              <span className="font-mono tabular-nums text-[#f1f5f9]">
                {settings.sensitivity.toFixed(2)}×
              </span>
            </div>
            <input
              type="range"
              aria-label="Horizontal sensitivity"
              min="0.3"
              max="2.5"
              step="0.05"
              value={settings.sensitivity}
              onChange={(e) => onUpdate({ sensitivity: parseFloat(e.target.value) })}
              className="ev-slider"
            />
          </label>

          <label className="block">
            <div className="mb-1 flex justify-between text-[#a9bccd]">
              <span className="uppercase tracking-wider">Vertical Sensitivity</span>
              <span className="font-mono tabular-nums text-[#f1f5f9]">
                {settings.verticalSensitivity.toFixed(2)}×
              </span>
            </div>
            <input
              type="range"
              aria-label="Vertical sensitivity"
              min="0.3"
              max="2.5"
              step="0.05"
              value={settings.verticalSensitivity}
              onChange={(e) => onUpdate({ verticalSensitivity: parseFloat(e.target.value) })}
              className="ev-slider"
            />
          </label>

          <label className="block">
            <div className="mb-1 flex justify-between text-[#a9bccd]">
              <span className="uppercase tracking-wider">Field of View</span>
              <span className="font-mono tabular-nums text-[#f1f5f9]">{settings.fov}°</span>
            </div>
            <input
              type="range"
              aria-label="Field of view"
              min="65"
              max="95"
              step="1"
              value={settings.fov}
              onChange={(e) => onUpdate({ fov: parseInt(e.target.value, 10) })}
              className="ev-slider"
            />
          </label>

          <label className="block">
            <div className="mb-1 flex justify-between text-[#a9bccd]">
              <span className="uppercase tracking-wider">Aim Assist</span>
              <span className="font-mono tabular-nums text-[#f1f5f9]">
                {Math.round(settings.aimAssist * 100)}%
              </span>
            </div>
            <input
              type="range"
              aria-label="Aim assist strength"
              min="0"
              max="1"
              step="0.05"
              value={settings.aimAssist}
              onChange={(e) => onUpdate({ aimAssist: parseFloat(e.target.value) })}
              className="ev-slider"
            />
          </label>

          <label className="block">
            <div className="mb-1 flex justify-between text-[#a9bccd]">
              <span className="uppercase tracking-wider">Touch Button Size</span>
              <span className="font-mono tabular-nums text-[#f1f5f9]">
                {Math.round(settings.buttonScale * 100)}%
              </span>
            </div>
            <input
              type="range"
              aria-label="Touch button size"
              min="0.75"
              max="1.3"
              step="0.05"
              value={settings.buttonScale}
              onChange={(e) => onUpdate({ buttonScale: parseFloat(e.target.value) })}
              className="ev-slider"
            />
          </label>

          <label className="block">
            <div className="mb-1 flex justify-between text-[#a9bccd]">
              <span className="uppercase tracking-wider">Master Volume</span>
              <span className="font-mono tabular-nums text-[#f1f5f9]">
                {Math.round(settings.volume * 100)}%
              </span>
            </div>
            <input
              type="range"
              aria-label="Master volume"
              min="0"
              max="1"
              step="0.05"
              value={settings.volume}
              onChange={(e) => onUpdate({ volume: parseFloat(e.target.value) })}
              className="ev-slider"
            />
          </label>

          <div>
            <div className="mb-1.5 uppercase tracking-wider text-[#a9bccd]">Touch Controls</div>
            <div className="grid grid-cols-3 gap-1.5">
              {(['auto', 'always', 'off'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  aria-pressed={settings.touchMode === mode}
                  onClick={() => onUpdate({ touchMode: mode })}
                  className={`border py-1.5 font-mono uppercase cursor-pointer ${
                    settings.touchMode === mode
                      ? 'border-[#22d3ee] bg-[#10232b] text-[#22d3ee]'
                      : 'border-[#2f3f4d] bg-[#151e26] text-[#9bb0c2]'
                  }`}
                >
                  {mode}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 pt-1">
            <button
              type="button"
              aria-pressed={settings.showMinimap}
              onClick={() => onUpdate({ showMinimap: !settings.showMinimap })}
              className={`border px-3 py-2 text-left font-mono uppercase cursor-pointer ${
                settings.showMinimap
                  ? 'border-[#6ee7b7] bg-[#102624] text-[#6ee7b7]'
                  : 'border-[#2f3f4d] bg-[#151e26] text-[#a9bccd]'
              }`}
            >
              Minimap: {settings.showMinimap ? 'On' : 'Off'}
            </button>
            <button
              type="button"
              aria-pressed={settings.showPerfStats}
              onClick={() => onUpdate({ showPerfStats: !settings.showPerfStats })}
              className={`border px-3 py-2 text-left font-mono uppercase cursor-pointer ${
                settings.showPerfStats
                  ? 'border-[#22d3ee] bg-[#10232b] text-[#22d3ee]'
                  : 'border-[#2f3f4d] bg-[#151e26] text-[#a9bccd]'
              }`}
            >
              Perf Stats: {settings.showPerfStats ? 'On' : 'Off'}
            </button>
            <button
              type="button"
              aria-pressed={settings.leftHanded}
              onClick={() => onUpdate({ leftHanded: !settings.leftHanded })}
              className={`border px-3 py-2 text-left font-mono uppercase cursor-pointer ${
                settings.leftHanded
                  ? 'border-[#6ee7b7] bg-[#102624] text-[#6ee7b7]'
                  : 'border-[#2f3f4d] bg-[#151e26] text-[#a9bccd]'
              }`}
            >
              Left-Handed: {settings.leftHanded ? 'On' : 'Off'}
            </button>
            <button
              type="button"
              aria-pressed={settings.hapticsEnabled}
              onClick={() => onUpdate({ hapticsEnabled: !settings.hapticsEnabled })}
              className={`border px-3 py-2 text-left font-mono uppercase cursor-pointer ${
                settings.hapticsEnabled
                  ? 'border-[#6ee7b7] bg-[#102624] text-[#6ee7b7]'
                  : 'border-[#2f3f4d] bg-[#151e26] text-[#a9bccd]'
              }`}
            >
              Haptics: {settings.hapticsEnabled ? 'On' : 'Off'}
            </button>
            <button
              type="button"
              aria-pressed={settings.invertY}
              onClick={() => onUpdate({ invertY: !settings.invertY })}
              className={`border px-3 py-2 text-left font-mono uppercase cursor-pointer ${
                settings.invertY
                  ? 'border-[#6ee7b7] bg-[#102624] text-[#6ee7b7]'
                  : 'border-[#2f3f4d] bg-[#151e26] text-[#a9bccd]'
              }`}
            >
              Invert Y: {settings.invertY ? 'On' : 'Off'}
            </button>
            <button
              type="button"
              aria-pressed={settings.gyroEnabled}
              onClick={() => void toggleGyro()}
              className={`border px-3 py-2 text-left font-mono uppercase cursor-pointer ${
                settings.gyroEnabled
                  ? 'border-[#22d3ee] bg-[#10232b] text-[#22d3ee]'
                  : 'border-[#2f3f4d] bg-[#151e26] text-[#a9bccd]'
              }`}
            >
              Gyro Aim: {settings.gyroEnabled ? 'On' : 'Off'}
            </button>
          </div>
          {settings.gyroEnabled && (
            <button
              type="button"
              onClick={onCalibrateGyro}
              className="w-full border border-[#22d3ee]/60 bg-[#10232b] py-1.5 font-mono uppercase text-[#22d3ee] cursor-pointer"
            >
              Calibrate Gyro Baseline
            </button>
          )}
          {gyroNote && <div className="font-mono text-[11px] text-[#9eb1c2]">{gyroNote}</div>}

          <div className="border-t border-[#23303c] pt-3 font-mono text-[10px] leading-relaxed text-[#8ea2b3]">
            <div className="mb-1 uppercase tracking-wider text-[#cbd8e3]">Keyboard Bindings</div>
            WASD Move · Shift Sprint · C Crouch · Space Jump · Mouse Aim/Fire/ADS · R Reload ·
            Q/1/2 Switch · Tab Wheel · E Scan · G/H Gadgets · F Use/Vault · M Mute · P/Esc Pause
          </div>

          <div className="space-y-2 border-t border-[#23303c] pt-3">
            {bestScore && (
              <div className="flex items-center justify-between">
                <span className="font-mono text-[11px] text-[#9eb1c2]">
                  Best: {bestScore.score} PTS ({bestScore.rank})
                </span>
                {confirmClearBest ? (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onClearBestScore();
                        setConfirmClearBest(false);
                      }}
                      className="border border-[#ef4444] bg-[#2a1414] px-2.5 py-1 font-mono text-[10px] uppercase text-[#fca5a5] cursor-pointer"
                    >
                      Confirm Clear
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmClearBest(false)}
                      className="font-mono text-[10px] uppercase text-[#8ea2b3] cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmClearBest(true)}
                    className="inline-flex items-center gap-1 font-mono text-[10px] uppercase text-[#fca5a5]/90 hover:text-[#fca5a5] cursor-pointer"
                  >
                    <Trash2 className="h-3 w-3" />
                    Clear Best
                  </button>
                )}
              </div>
            )}

            <div className="flex items-center justify-between">
              <span className="font-mono text-[11px] text-[#9eb1c2]">Campaign Save (v2)</span>
              {confirmResetProfile ? (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onResetProfile();
                      setConfirmResetProfile(false);
                    }}
                    className="border border-[#ef4444] bg-[#2a1414] px-2.5 py-1 font-mono text-[10px] uppercase text-[#fca5a5] cursor-pointer"
                  >
                    Confirm Wipe
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmResetProfile(false)}
                    className="font-mono text-[10px] uppercase text-[#8ea2b3] cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmResetProfile(true)}
                  className="inline-flex items-center gap-1 font-mono text-[10px] uppercase text-[#fca5a5]/90 hover:text-[#fca5a5] cursor-pointer"
                >
                  <Trash2 className="h-3 w-3" />
                  Reset Profile
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="mt-6 flex items-center justify-between gap-3 border-t border-[#23303c] pt-4">
          <button
            type="button"
            onClick={onReset}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#9eb1c2] hover:text-white cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Defaults
          </button>
          <button
            type="button"
            onClick={onClose}
            className="border border-[#fbbf24] bg-[#f59e0b] px-6 py-2 font-display text-sm font-bold uppercase tracking-[0.1em] text-[#0e1419] cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};

const subscribeOrientation = (cb: () => void) => {
  window.addEventListener('resize', cb);
  window.addEventListener('orientationchange', cb);
  return () => {
    window.removeEventListener('resize', cb);
    window.removeEventListener('orientationchange', cb);
  };
};

export const RotateOverlay: React.FC<{ active: boolean }> = ({ active }) => {
  const portraitNarrow = useSyncExternalStore(
    subscribeOrientation,
    () => window.innerWidth < 640 && window.innerHeight > window.innerWidth,
    () => false
  );

  if (!active || !portraitNarrow) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="rotate-overlay-title"
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#0b1117]/94 p-6 text-center text-[#e6edf3]"
    >
      <Smartphone className="h-12 w-12 -rotate-90 text-[#f59e0b]" />
      <h2
        id="rotate-overlay-title"
        className="mt-4 font-display text-xl font-bold uppercase tracking-[0.1em]"
      >
        Rotate to Landscape
      </h2>
      <p className="mt-2 max-w-xs text-sm text-[#9fb2c4]">
        Echo Vault plays best horizontally for dual-thumb aiming, movement, and full sightlines.
      </p>
    </div>
  );
};

const subscribeOnline = (cb: () => void) => {
  window.addEventListener('online', cb);
  window.addEventListener('offline', cb);
  return () => {
    window.removeEventListener('online', cb);
    window.removeEventListener('offline', cb);
  };
};

export const OfflineIndicator: React.FC = () => {
  const online = useSyncExternalStore(
    subscribeOnline,
    () => navigator.onLine,
    () => true
  );

  if (online) return null;
  return (
    <div
      role="status"
      className="fixed left-4 top-4 z-50 flex items-center gap-2 border border-[#f59e0b] bg-[#1a1610]/95 px-3 py-1.5 font-mono text-xs text-[#fde68a]"
    >
      <WifiOff className="h-3.5 w-3.5" />
      Offline Mode · Cached Mission Active
    </div>
  );
};
