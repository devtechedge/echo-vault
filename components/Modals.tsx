'use client';

import React, { useEffect, useState, useSyncExternalStore } from 'react';
import { Check, RotateCcw, Share2, Smartphone, Trash2, Volume2, VolumeX, WifiOff, X } from 'lucide-react';
import { BestScoreRecord, GameSettings, HudSnapshot, QualityProfile } from '@/lib/game/types';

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
  onTitle: () => void;
}> = ({ hud, muted, onToggleMute, onResume, onRestart, onOpenSettings, onTitle }) => {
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
            <p className="mt-0.5 text-xs text-[#8ea2b3]">{hud.mission.zoneName}</p>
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
            <div className="text-[9px] uppercase text-[#7f94a6]">HP</div>
            <div className={hud.hp <= 30 ? 'text-[#f87171]' : 'text-[#6ee7b7]'}>{hud.hp}</div>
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

        <div className="mt-5 flex flex-col gap-2.5">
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
            Restart Mission
          </button>
          <button
            type="button"
            onClick={onTitle}
            className="w-full border border-transparent py-2 text-xs font-medium uppercase tracking-[0.12em] text-[#8ea2b3] hover:text-white cursor-pointer"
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
  onTitle: () => void;
}> = ({ outcome, bestScore, onRestart, onTitle }) => {
  const [copied, setCopied] = useState(false);
  const mins = Math.floor(outcome.timeSeconds / 60);
  const secs = String(Math.floor(outcome.timeSeconds % 60)).padStart(2, '0');

  const handleShare = async () => {
    const summary = `Echo Vault: Dead Channel — ${outcome.won ? 'EXTRACTED' : 'SIGNAL LOST'} | Rank ${outcome.rank} | ${outcome.score} PTS | ${outcome.coresCollected}/3 Cores | ${outcome.accuracy}% Acc | ${mins}:${secs} | ${outcome.kills} Kills`;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(summary);
        setCopied(true);
        window.setTimeout(() => setCopied(false), 2000);
      }
    } catch {
      // Clipboard blocked in restricted browser contexts; silently ignore
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="outcome-modal-title"
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#080d12]/84 p-4"
    >
      <div className="w-full max-w-md border border-[#31414f] bg-[#10171e] p-6 text-[#e6edf3]">
        <div className="flex items-start justify-between">
          <div>
            <div
              className={`font-mono text-xs uppercase tracking-[0.2em] ${
                outcome.won ? 'text-[#6ee7b7]' : 'text-[#f87171]'
              }`}
            >
              {outcome.won ? 'Extraction Complete' : 'Signal Lost'}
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

        <div className="mt-5 grid grid-cols-3 gap-2 border-y border-[#23303c] py-4 font-mono tabular-nums">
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

        {bestScore && !outcome.isNewBest && (
          <div className="mt-3 font-mono text-xs text-[#8ea2b3] tabular-nums">
            Personal Best: {bestScore.score} · Rank {bestScore.rank}
          </div>
        )}

        <div className="mt-5 flex gap-2.5">
          <button
            type="button"
            data-start="true"
            onClick={onRestart}
            className="flex-1 border border-[#fbbf24] bg-[#f59e0b] py-2.5 font-display text-sm font-bold uppercase tracking-[0.12em] text-[#0e1419] hover:bg-[#fbbf24] cursor-pointer"
          >
            {outcome.won ? 'Play Again' : 'Try Again'}
          </button>
          <button
            type="button"
            onClick={() => void handleShare()}
            aria-label="Copy run summary"
            className="inline-flex items-center gap-1.5 border border-[#3a4a59] bg-[#17212a] px-3.5 py-2.5 font-mono text-xs uppercase text-[#dce6f0] hover:border-[#6ee7b7] cursor-pointer"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-[#6ee7b7]" /> : <Share2 className="h-3.5 w-3.5" />}
            {copied ? 'Copied' : 'Share'}
          </button>
          <button
            type="button"
            onClick={onTitle}
            className="border border-[#3a4a59] bg-[#17212a] px-4 py-2.5 font-display text-sm font-semibold uppercase tracking-[0.1em] text-[#e6edf3] hover:border-[#22d3ee] cursor-pointer"
          >
            Title
          </button>
        </div>
      </div>
    </div>
  );
};

export const BriefingModal: React.FC<{ onClose: () => void; onStart: () => void }> = ({
  onClose,
  onStart,
}) => {
  useEscapeKey(true, onClose);
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="briefing-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#080d12]/84 p-4"
    >
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto border border-[#31414f] bg-[#10171e] p-6 text-[#e6edf3]">
        <div className="flex items-center justify-between">
          <h2
            id="briefing-modal-title"
            className="font-display text-2xl font-bold uppercase tracking-[0.06em]"
          >
            Mission Briefing
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close briefing"
            className="p-1 text-[#8ea2b3] hover:text-white cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <p className="mt-3 text-sm leading-relaxed text-[#bccbd8]">
          Retrieve three encrypted Signal Cores from inside the Echo Vault acoustic facility and
          extract via the north reactor elevator.
        </p>

        <div className="mt-4 space-y-3 border-t border-[#23303c] pt-4 text-sm text-[#bccbd8]">
          <div>
            <strong className="text-[#f1f5f9]">Sound-Reactive AI.</strong> Gunfire, sprinting, and
            vaulting broadcast acoustic events. Autonomous units investigate noise—use crouching for
            quiet approaches.
          </div>
          <div>
            <strong className="text-[#6ee7b7]">Echo Scanner [E].</strong> Pulses a 38m scan wave to
            tag patrolling Sentinels, Lurkers, and Signal Cores.
          </div>
          <div>
            <strong className="text-[#22d3ee]">Acoustic Decoy [G].</strong> Throws an emitter puck
            that lures nearby machines away from checkpoints and pulls the Bulwark off-angle.
          </div>
          <div>
            <strong className="text-[#f59e0b]">Bulwark Shield.</strong> Frontal energy plates
            deflect direct fire. Flank behind its slow turn arc and strike the glowing mint rear
            capacitor.
          </div>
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
            Start Mission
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
  onCalibrateGyro: () => void;
  onClose: () => void;
}> = ({ settings, bestScore, onUpdate, onReset, onClearBestScore, onCalibrateGyro, onClose }) => {
  const [gyroNote, setGyroNote] = useState<string | null>(null);
  const [confirmClearBest, setConfirmClearBest] = useState(false);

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
          {/* Quality Profile */}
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

          {/* Sliders */}
          <label className="block">
            <div className="mb-1 flex justify-between text-[#a9bccd]">
              <span className="uppercase tracking-wider">Look Sensitivity</span>
              <span className="font-mono tabular-nums text-[#f1f5f9]">
                {settings.sensitivity.toFixed(2)}×
              </span>
            </div>
            <input
              type="range"
              aria-label="Look sensitivity"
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

          {/* Touch Mode */}
          <div>
            <div className="mb-1.5 text-[#a9bccd] uppercase tracking-wider">Touch Controls</div>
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

          {/* Toggles */}
          <div className="grid grid-cols-2 gap-2 pt-1">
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

          {/* Compact Keyboard Reference */}
          <div className="border-t border-[#23303c] pt-3 font-mono text-[10px] leading-relaxed text-[#8ea2b3]">
            <div className="mb-1 uppercase tracking-wider text-[#cbd8e3]">Keyboard Bindings</div>
            WASD Move · Shift Sprint · C Crouch · Space Jump · Mouse Aim/Fire/ADS · R Reload ·
            Q/1/2 Switch · E Scan · G Decoy · F Vault · M Mute · P/Esc Pause
          </div>

          {bestScore && (
            <div className="flex items-center justify-between border-t border-[#23303c] pt-3">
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
