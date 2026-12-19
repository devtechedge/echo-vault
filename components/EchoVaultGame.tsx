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
  const setReady = useGameStore((s) => s.setReady);
  const updateSettings = useGameStore((s) => s.updateSettings);
  const resetSettings = useGameStore((s) => s.resetSettings);
  const setSettingsOpen = useGameStore((s) => s.setSettingsOpen);
  const setBriefingOpen = useGameStore((s) => s.setBriefingOpen);
  const hydrateClient = useGameStore((s) => s.hydrateClient);

  const showTouchControls =
    settings.touchMode === 'always' ||
    (settings.touchMode === 'auto' && isTouchCapable);

  useEffect(() => {
    hydrateClient();

    // Register offline service worker cleanly
    if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => undefined);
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

      <OfflineIndicator />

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
          <RotateOverlay active={hud.phase === 'playing'} />
        </>
      )}

      {hud.phase === 'paused' && !settingsOpen && (
        <PauseModal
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
          onUpdate={updateSettings}
          onReset={resetSettings}
          onCalibrateGyro={() => engineRef.current?.calibrateGyro()}
          onClose={() => setSettingsOpen(false)}
        />
      )}
    </main>
  );
};
