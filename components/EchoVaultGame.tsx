'use client';

import React, { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { EchoVaultEngine } from '@/lib/game/engine';
import { useGameStore } from '@/lib/game/store';
import { AABB } from '@/lib/game/types';
import { HudOverlay } from './HudOverlay';
import {
  BriefingModal,
  OfflineIndicator,
  OutcomeModal,
  PauseModal,
  RotateOverlay,
  SettingsModal,
} from './Modals';
import { TitleOverlay } from './TitleOverlay';
import { TouchControls } from './TouchControls';

const subscribeViewport = (cb: () => void) => {
  window.addEventListener('resize', cb);
  return () => window.removeEventListener('resize', cb);
};

export const EchoVaultGame: React.FC = () => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<EchoVaultEngine | null>(null);
  const [colliders, setColliders] = useState<AABB[]>([]);
  const [webglLost, setWebglLost] = useState(false);
  const [waitingWorker, setWaitingWorker] = useState<ServiceWorker | null>(null);

  const isTouchCapable = useSyncExternalStore(
    subscribeViewport,
    () =>
      window.matchMedia('(pointer: coarse)').matches ||
      navigator.maxTouchPoints > 0 ||
      window.innerWidth <= 900,
    () => false
  );

  const hud = useGameStore((s) => s.hud);
  const settings = useGameStore((s) => s.settings);
  const bestScore = useGameStore((s) => s.bestScore);
  const settingsOpen = useGameStore((s) => s.settingsOpen);
  const briefingOpen = useGameStore((s) => s.briefingOpen);
  const ready = useGameStore((s) => s.ready);

  const setHud = useGameStore((s) => s.setHud);
  const setBestScore = useGameStore((s) => s.setBestScore);
  const clearBestScore = useGameStore((s) => s.clearBestScore);
  const setReady = useGameStore((s) => s.setReady);
  const updateSettings = useGameStore((s) => s.updateSettings);
  const resetSettings = useGameStore((s) => s.resetSettings);
  const setSettingsOpen = useGameStore((s) => s.setSettingsOpen);
  const setBriefingOpen = useGameStore((s) => s.setBriefingOpen);
  const hydrateClient = useGameStore((s) => s.hydrateClient);

  const showTouchControls =
    settings.touchMode === 'always' || (settings.touchMode === 'auto' && isTouchCapable);

  useEffect(() => {
    hydrateClient();

    // Register offline service worker cleanly and surface waiting updates
    if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
      navigator.serviceWorker
        .register('/sw.js')
        .then((reg) => {
          if (reg.waiting) setWaitingWorker(reg.waiting);
          reg.addEventListener('updatefound', () => {
            const newWorker = reg.installing;
            if (!newWorker) return;
            newWorker.addEventListener('statechange', () => {
              if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
                setWaitingWorker(newWorker);
              }
            });
          });
        })
        .catch(() => undefined);
    }
  }, [hydrateClient]);

  // Mount Three.js engine once inside isolated sibling container
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const initialSettings = useGameStore.getState().settings;
    const engine = new EchoVaultEngine(container, initialSettings, {
      onHudUpdate: (snap) => setHud(snap),
      onBestScoreUpdate: (rec) => setBestScore(rec),
      onReady: () => setReady(true),
      onContextLostChange: (lost) => setWebglLost(lost),
    });
    engineRef.current = engine;
    setColliders(engine.getLevelColliders());

    // Support ?autostart=1 for automated testing and quick launch
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      engine.startMission();
    }

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Push settings updates into running engine without re-mounting WebGL
  useEffect(() => {
    engineRef.current?.updateSettings(settings);
  }, [settings]);

  // Gate engine keyboard/mouse/gyro listeners while React modals are open
  useEffect(() => {
    engineRef.current?.setModalOpen(settingsOpen || briefingOpen);
  }, [settingsOpen, briefingOpen]);

  const applyUpdate = () => {
    if (!waitingWorker) return;
    waitingWorker.postMessage({ type: 'SKIP_WAITING' });
    setWaitingWorker(null);
    window.location.reload();
  };

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-[#0e1419]">
      {/* Isolated WebGL canvas mount container (never re-created on React HUD updates) */}
      <div
        ref={mountRef}
        data-testid="game-canvas-mount"
        className="fixed inset-0 h-full w-full"
      />

      {/* Styled loading backdrop while WebGL initializes */}
      {!ready && (
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#0e1419] text-[#e6edf3]">
          <div className="font-display text-2xl font-bold tracking-[0.2em] uppercase">
            Echo Vault
          </div>
          <div className="mt-2 font-mono text-xs tracking-widest text-[#8ea2b3] uppercase">
            Initializing acoustic chamber
          </div>
        </div>
      )}

      {/* WebGL Context Lost Recovery Notice */}
      {webglLost && (
        <div
          role="alert"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0b1117]/92 p-6 text-center text-[#e6edf3]"
        >
          <div className="w-full max-w-sm border border-[#f59e0b] bg-[#121920] p-6">
            <h2 className="font-display text-lg font-bold uppercase tracking-wider text-[#fbbf24]">
              Graphics Context Interrupted
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-[#a8bac9]">
              Your device temporarily reclaimed GPU memory. Wait a moment for automatic recovery or
              reload the chamber.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-4 border border-[#fbbf24] bg-[#f59e0b] px-5 py-2 font-display text-xs font-bold uppercase tracking-wider text-[#0e1419] cursor-pointer"
            >
              Reload Chamber
            </button>
          </div>
        </div>
      )}

      <OfflineIndicator />

      {waitingWorker && hud.phase === 'title' && (
        <div className="fixed bottom-4 right-4 z-40 flex items-center gap-3 border border-[#22d3ee]/70 bg-[#0e1c24]/95 px-3.5 py-2 font-mono text-xs text-[#cffafe]">
          <span>New version cached</span>
          <button
            type="button"
            onClick={applyUpdate}
            className="border border-[#22d3ee] bg-[#164e63] px-2.5 py-1 text-[10px] font-bold uppercase text-white cursor-pointer"
          >
            Reload
          </button>
        </div>
      )}

      {ready && hud.phase === 'title' && (
        <TitleOverlay
          bestScore={bestScore}
          onStart={() => engineRef.current?.startMission()}
          onOpenBriefing={() => setBriefingOpen(true)}
          onOpenSettings={() => setSettingsOpen(true)}
        />
      )}

      {ready && hud.phase === 'playing' && (
        <>
          <HudOverlay
            hud={hud}
            colliders={colliders}
            muted={settings.muted}
            showTouchControls={showTouchControls}
            onToggleMute={() => updateSettings({ muted: !settings.muted })}
            onPause={() => engineRef.current?.pause()}
          />
          {showTouchControls && (
            <TouchControls
              hud={hud}
              settings={settings}
              onMove={(x, y, s) => engineRef.current?.setTouchMove(x, y, s)}
              onLook={(dx, dy) => engineRef.current?.addLookDelta(dx, dy, true)}
              onFire={(f) => engineRef.current?.setTouchFire(f)}
              onAds={() => engineRef.current?.toggleAds()}
              onReload={() => engineRef.current?.triggerReload()}
              onJump={() => engineRef.current?.triggerJump()}
              onCrouch={() => engineRef.current?.toggleCrouch()}
              onSwitch={() => engineRef.current?.triggerWeaponSwitch()}
              onScanner={() => engineRef.current?.triggerScanner()}
              onDecoy={() => engineRef.current?.triggerDecoy()}
              onVault={() => engineRef.current?.triggerInteractOrVault()}
            />
          )}
          <RotateOverlay active={hud.phase === 'playing' && showTouchControls} />
        </>
      )}

      {hud.phase === 'paused' && !settingsOpen && (
        <PauseModal
          hud={hud}
          muted={settings.muted}
          onToggleMute={() => updateSettings({ muted: !settings.muted })}
          onResume={() => engineRef.current?.resume()}
          onRestart={() => engineRef.current?.startMission()}
          onOpenSettings={() => setSettingsOpen(true)}
          onTitle={() => engineRef.current?.returnToTitle()}
        />
      )}

      {(hud.phase === 'victory' || hud.phase === 'defeat') && hud.outcome && (
        <OutcomeModal
          outcome={hud.outcome}
          bestScore={bestScore}
          onRestart={() => engineRef.current?.startMission()}
          onTitle={() => engineRef.current?.returnToTitle()}
        />
      )}

      {briefingOpen && (
        <BriefingModal
          onClose={() => setBriefingOpen(false)}
          onStart={() => engineRef.current?.startMission()}
        />
      )}

      {settingsOpen && (
        <SettingsModal
          settings={settings}
          bestScore={bestScore}
          onUpdate={updateSettings}
          onReset={resetSettings}
          onClearBestScore={clearBestScore}
          onCalibrateGyro={() => engineRef.current?.calibrateGyro()}
          onClose={() => setSettingsOpen(false)}
        />
      )}
    </main>
  );
};
