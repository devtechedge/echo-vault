'use client';

import React, { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { EchoVaultEngine } from '@/lib/game/engine';
import { useGameStore } from '@/lib/game/store';
import { AABB, OperationId } from '@/lib/game/types';
import { HudOverlay } from './HudOverlay';
import {
  BriefingModal,
  CampaignCompleteModal,
  OfflineIndicator,
  OutcomeModal,
  PauseModal,
  RotateOverlay,
  SettingsModal,
} from './Modals';
import { OperationsHub } from './OperationsHub';
import { TitleOverlay } from './TitleOverlay';
import { TouchControls } from './TouchControls';

const subscribeViewport = (cb: () => void) => {
  window.addEventListener('resize', cb);
  return () => window.removeEventListener('resize', cb);
};

const VALID_OPS = new Set<OperationId>(['op1', 'op2', 'op3', 'op4']);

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
  const profile = useGameStore((s) => s.profile);
  const selectedOpId = useGameStore((s) => s.selectedOpId);
  const bestScore = useGameStore((s) => s.bestScore);
  const settingsOpen = useGameStore((s) => s.settingsOpen);
  const briefingOpen = useGameStore((s) => s.briefingOpen);
  const hubOpen = useGameStore((s) => s.hubOpen);
  const hubTab = useGameStore((s) => s.hubTab);
  const weaponWheelOpen = useGameStore((s) => s.weaponWheelOpen);
  const ready = useGameStore((s) => s.ready);

  const setHud = useGameStore((s) => s.setHud);
  const setBestScore = useGameStore((s) => s.setBestScore);
  const clearBestScore = useGameStore((s) => s.clearBestScore);
  const setReady = useGameStore((s) => s.setReady);
  const updateSettings = useGameStore((s) => s.updateSettings);
  const resetSettings = useGameStore((s) => s.resetSettings);
  const setSettingsOpen = useGameStore((s) => s.setSettingsOpen);
  const setBriefingOpen = useGameStore((s) => s.setBriefingOpen);
  const setHubOpen = useGameStore((s) => s.setHubOpen);
  const setHubTab = useGameStore((s) => s.setHubTab);
  const setWeaponWheelOpen = useGameStore((s) => s.setWeaponWheelOpen);
  const hydrateClient = useGameStore((s) => s.hydrateClient);
  const selectOperation = useGameStore((s) => s.selectOperation);
  const setDifficulty = useGameStore((s) => s.setDifficulty);
  const toggleShowcaseUnlock = useGameStore((s) => s.toggleShowcaseUnlock);
  const unlockWeapon = useGameStore((s) => s.unlockWeapon);
  const equipWeaponSlot = useGameStore((s) => s.equipWeaponSlot);
  const unlockAttachment = useGameStore((s) => s.unlockAttachment);
  const equipAttachment = useGameStore((s) => s.equipAttachment);
  const unlockGadget = useGameStore((s) => s.unlockGadget);
  const equipGadgetSlot = useGameStore((s) => s.equipGadgetSlot);
  const upgradeSkill = useGameStore((s) => s.upgradeSkill);
  const recordMissionOutcome = useGameStore((s) => s.recordMissionOutcome);
  const resetProfile = useGameStore((s) => s.resetProfile);

  const showTouchControls =
    settings.touchMode === 'always' || (settings.touchMode === 'auto' && isTouchCapable);

  const launchMission = useCallback(
    (opId?: OperationId) => {
      const targetOp = opId ?? useGameStore.getState().selectedOpId;
      selectOperation(targetOp);
      setHubOpen(false);
      setBriefingOpen(false);
      setSettingsOpen(false);
      setWeaponWheelOpen(false);
      const currentProfile = useGameStore.getState().profile;
      engineRef.current?.startMission(targetOp, currentProfile);
      if (engineRef.current) {
        setColliders(engineRef.current.getLevelColliders());
      }
    },
    [selectOperation, setHubOpen, setBriefingOpen, setSettingsOpen, setWeaponWheelOpen]
  );

  useEffect(() => {
    hydrateClient();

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

    const params = new URLSearchParams(window.location.search);
    const opParam = params.get('op');
    const initialOp: OperationId =
      opParam && VALID_OPS.has(opParam as OperationId)
        ? (opParam as OperationId)
        : useGameStore.getState().selectedOpId;
    if (initialOp !== useGameStore.getState().selectedOpId) {
      useGameStore.getState().selectOperation(initialOp);
    }

    const initialSettings = useGameStore.getState().settings;
    const initialProfile = useGameStore.getState().profile;

    const engine = new EchoVaultEngine(
      container,
      initialSettings,
      {
        onHudUpdate: (snap) => setHud(snap),
        onBestScoreUpdate: (rec) => setBestScore(rec),
        onMissionOutcome: (outcome) => recordMissionOutcome(outcome),
        onReady: () => setReady(true),
        onContextLostChange: (lost) => setWebglLost(lost),
      },
      initialProfile,
      initialOp
    );
    engineRef.current = engine;
    setColliders(engine.getLevelColliders());

    if (params.get('autostart') === '1') {
      engine.startMission(initialOp, useGameStore.getState().profile);
      setColliders(engine.getLevelColliders());
    }

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Push settings and profile updates into running engine without re-mounting WebGL
  useEffect(() => {
    engineRef.current?.updateSettings(settings);
  }, [settings]);

  useEffect(() => {
    engineRef.current?.setProfile(profile);
  }, [profile]);

  // Gate engine listeners while React modals/hub/wheel are open
  useEffect(() => {
    engineRef.current?.setModalOpen(settingsOpen || briefingOpen || hubOpen || weaponWheelOpen);
  }, [settingsOpen, briefingOpen, hubOpen, weaponWheelOpen]);

  // Toggle Weapon Wheel with Tab key during active gameplay
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Tab') return;
      if (hud.phase !== 'playing' || settingsOpen || briefingOpen || hubOpen) return;
      e.preventDefault();
      setWeaponWheelOpen(!useGameStore.getState().weaponWheelOpen);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [hud.phase, settingsOpen, briefingOpen, hubOpen, setWeaponWheelOpen]);

  const applyUpdate = () => {
    if (!waitingWorker) return;
    waitingWorker.postMessage({ type: 'SKIP_WAITING' });
    setWaitingWorker(null);
    window.location.reload();
  };

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-[#0e1419]">
      <div
        ref={mountRef}
        data-testid="game-canvas-mount"
        className="fixed inset-0 h-full w-full"
      />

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

      {waitingWorker && hud.phase === 'title' && !hubOpen && (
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

      {ready && hud.phase === 'title' && !hubOpen && (
        <TitleOverlay
          bestScore={bestScore}
          profile={profile}
          selectedOpId={selectedOpId}
          onStart={() => launchMission(selectedOpId)}
          onOpenHub={() => setHubOpen(true, 'operations')}
          onOpenBriefing={() => setBriefingOpen(true)}
          onOpenSettings={() => setSettingsOpen(true)}
        />
      )}

      {ready && hud.phase === 'playing' && (
        <>
          <HudOverlay
            hud={hud}
            colliders={colliders}
            settings={settings}
            profile={profile}
            muted={settings.muted}
            showTouchControls={showTouchControls}
            weaponWheelOpen={weaponWheelOpen}
            onToggleMute={() => updateSettings({ muted: !settings.muted })}
            onPause={() => {
              setWeaponWheelOpen(false);
              engineRef.current?.pause();
            }}
            onSelectWeapon={(wId) => engineRef.current?.selectWeapon(wId)}
            onCloseWeaponWheel={() => setWeaponWheelOpen(false)}
          />
          {showTouchControls && !weaponWheelOpen && (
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
              onToggleWheel={() => setWeaponWheelOpen(!weaponWheelOpen)}
              onScanner={() => engineRef.current?.triggerScanner()}
              onGadget={(slotIdx) => engineRef.current?.triggerGadget(slotIdx)}
              onVault={() => engineRef.current?.triggerInteractOrVault()}
            />
          )}
          <RotateOverlay active={hud.phase === 'playing' && showTouchControls} />
        </>
      )}

      {hud.phase === 'paused' && !settingsOpen && !hubOpen && (
        <PauseModal
          hud={hud}
          muted={settings.muted}
          onToggleMute={() => updateSettings({ muted: !settings.muted })}
          onResume={() => engineRef.current?.resume()}
          onRestart={() => launchMission(hud.mission.operationId)}
          onOpenSettings={() => setSettingsOpen(true)}
          onOpenHub={() => setHubOpen(true, 'operations')}
          onTitle={() => engineRef.current?.returnToTitle()}
        />
      )}

      {(hud.phase === 'victory' || hud.phase === 'defeat') && hud.outcome && !hubOpen && (
        <OutcomeModal
          outcome={hud.outcome}
          bestScore={bestScore}
          onRestart={() => launchMission(hud.outcome!.operationId)}
          onNextOp={(nextOpId) => launchMission(nextOpId)}
          onOpenHub={() => setHubOpen(true, 'operations')}
          onTitle={() => engineRef.current?.returnToTitle()}
        />
      )}

      {hud.phase === 'campaign_complete' && hud.outcome && !hubOpen && (
        <CampaignCompleteModal
          outcome={hud.outcome}
          onOpenHub={() => setHubOpen(true, 'operations')}
          onReplay={() => launchMission('op4')}
          onTitle={() => engineRef.current?.returnToTitle()}
        />
      )}

      {hubOpen && (
        <OperationsHub
          profile={profile}
          selectedOpId={selectedOpId}
          activeTab={hubTab}
          onTabChange={setHubTab}
          onSelectOp={selectOperation}
          onDeploy={(opId) => launchMission(opId)}
          onSetDifficulty={setDifficulty}
          onToggleShowcase={toggleShowcaseUnlock}
          onUnlockWeapon={unlockWeapon}
          onEquipWeapon={equipWeaponSlot}
          onUnlockAttachment={unlockAttachment}
          onEquipAttachment={equipAttachment}
          onUnlockGadget={unlockGadget}
          onEquipGadget={equipGadgetSlot}
          onUpgradeSkill={upgradeSkill}
          onClose={() => setHubOpen(false)}
        />
      )}

      {briefingOpen && (
        <BriefingModal
          opId={selectedOpId}
          onClose={() => setBriefingOpen(false)}
          onStart={() => launchMission(selectedOpId)}
        />
      )}

      {settingsOpen && (
        <SettingsModal
          settings={settings}
          bestScore={bestScore}
          onUpdate={updateSettings}
          onReset={resetSettings}
          onClearBestScore={clearBestScore}
          onResetProfile={resetProfile}
          onCalibrateGyro={() => engineRef.current?.calibrateGyro()}
          onClose={() => setSettingsOpen(false)}
        />
      )}
    </main>
  );
};
