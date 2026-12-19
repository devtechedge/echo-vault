'use client';

import React, { useEffect, useState, useSyncExternalStore } from 'react';
import { RotateCcw, Smartphone, WifiOff, X } from 'lucide-react';
import { BestScoreRecord, GameSettings, HudSnapshot, QualityProfile } from '@/lib/game/types';

export const PauseModal: React.FC<{
  onResume: () => void;
  onRestart: () => void;
  onOpenSettings: () => void;
  onTitle: () => void;
}> = ({ onResume, onRestart, onOpenSettings, onTitle }) => (
  <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#080d12]/78 p-4">
    <div className="w-full max-w-sm border border-[#31414f] bg-[#10171e] p-6 text-[#e6edf3]">
      <h2 className="font-display text-2xl font-bold tracking-[0.08em] uppercase text-[#f1f5f9]">
        Paused
      </h2>
      <p className="mt-1 text-xs text-[#8ea2b3]">Simulation halted · Echo Vault Facility</p>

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

export const OutcomeModal: React.FC<{
  outcome: NonNullable<HudSnapshot['outcome']>;
  bestScore: BestScoreRecord | null;
  onRestart: () => void;
  onTitle: () => void;
}> = ({ outcome, bestScore, onRestart, onTitle }) => {
  const mins = Math.floor(outcome.timeSeconds / 60);
  const secs = String(Math.floor(outcome.timeSeconds % 60)).padStart(2, '0');
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#080d12]/84 p-4">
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
            <h2 className="mt-1 font-display text-3xl font-bold uppercase tracking-[0.06em] text-[#f2f6fa]">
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
            {outcome.isNewBest && (
              <div className="text-[10px] text-[#6ee7b7]">New Best</div>
            )}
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
            onClick={onTitle}
            className="border border-[#3a4a59] bg-[#17212a] px-5 py-2.5 font-display text-sm font-semibold uppercase tracking-[0.1em] text-[#e6edf3] hover:border-[#22d3ee] cursor-pointer"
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
}) => (
  <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#080d12]/84 p-4">
    <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto border border-[#31414f] bg-[#10171e] p-6 text-[#e6edf3]">
      <div className="flex items-center justify-between">
        <h2 className="font-display text-2xl font-bold uppercase tracking-[0.06em]">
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

export const SettingsModal: React.FC<{
  settings: GameSettings;
  onUpdate: (patch: Partial<GameSettings>) => void;
  onReset: () => void;
  onCalibrateGyro: () => void;
  onClose: () => void;
}> = ({ settings, onUpdate, onReset, onCalibrateGyro, onClose }) => {
  const [gyroNote, setGyroNote] = useState<string | null>(null);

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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#080d12]/84 p-4">
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto border border-[#31414f] bg-[#10171e] p-6 text-[#e6edf3]">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-2xl font-bold uppercase tracking-[0.06em]">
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

export const RotateOverlay: React.FC<{ active: boolean }> = ({ active }) => {
  const [portraitNarrow, setPortraitNarrow] = useState(false);

  useEffect(() => {
    const check = () => {
      setPortraitNarrow(window.innerWidth < 640 && window.innerHeight > window.innerWidth);
    };
    check();
    window.addEventListener('resize', check);
    window.addEventListener('orientationchange', check);
    return () => {
      window.removeEventListener('resize', check);
      window.removeEventListener('orientationchange', check);
    };
  }, []);

  if (!active || !portraitNarrow) return null;

  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#0b1117]/94 p-6 text-center text-[#e6edf3]">
      <Smartphone className="h-12 w-12 -rotate-90 text-[#f59e0b]" />
      <h2 className="mt-4 font-display text-xl font-bold uppercase tracking-[0.1em]">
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
    <div className="fixed left-4 top-4 z-50 flex items-center gap-2 border border-[#f59e0b] bg-[#1a1610]/95 px-3 py-1.5 font-mono text-xs text-[#fde68a]">
      <WifiOff className="h-3.5 w-3.5" />
      Offline Mode · Cached Mission Active
    </div>
  );
};
