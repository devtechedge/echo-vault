'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowUp,
  Crosshair,
  Grid2x2,
  Radar,
  RefreshCw,
  Repeat2,
} from 'lucide-react';
import { GameSettings, HudSnapshot } from '@/lib/game/types';

interface TouchControlsProps {
  hud: HudSnapshot;
  settings: GameSettings;
  onMove: (x: number, y: number, sprint: boolean) => void;
  onLook: (dx: number, dy: number) => void;
  onFire: (firing: boolean) => void;
  onAds: () => void;
  onReload: () => void;
  onJump: () => void;
  onCrouch: () => void;
  onSwitch: () => void;
  onToggleWheel: () => void;
  onScanner: () => void;
  onGadget: (slotIdx: 0 | 1) => void;
  onVault: () => void;
}

export const TouchControls: React.FC<TouchControlsProps> = ({
  hud,
  settings,
  onMove,
  onLook,
  onFire,
  onAds,
  onReload,
  onJump,
  onCrouch,
  onSwitch,
  onToggleWheel,
  onScanner,
  onGadget,
  onVault,
}) => {
  const [joyActive, setJoyActive] = useState(false);
  const [joySprintLocked, setJoySprintLocked] = useState(false);
  const [joyOrigin, setJoyOrigin] = useState({ x: 96, y: 0 });
  const [joyKnob, setJoyKnob] = useState({ x: 0, y: 0 });

  const movePointerId = useRef<number | null>(null);
  const lookPointerId = useRef<number | null>(null);
  const firePointerId = useRef<number | null>(null);
  const lastLook = useRef({ x: 0, y: 0 });
  const joyStart = useRef({ x: 0, y: 0 });

  const scale = Math.min(
    settings.buttonScale,
    typeof window !== 'undefined' && window.innerHeight <= 400 ? 1.0 : 1.25
  );
  const left = settings.leftHanded;

  const maxJoyRadius = 46 * scale;

  useEffect(() => {
    const resetAll = () => {
      movePointerId.current = null;
      lookPointerId.current = null;
      firePointerId.current = null;
      setJoyActive(false);
      setJoySprintLocked(false);
      setJoyKnob({ x: 0, y: 0 });
      onMove(0, 0, false);
      onFire(false);
    };
    window.addEventListener('blur', resetAll);
    return () => window.removeEventListener('blur', resetAll);
  }, [onMove, onFire]);

  const safeCapture = (el: HTMLElement, id: number) => {
    try {
      el.setPointerCapture(id);
    } catch {
      // ignore unsupported capture
    }
  };

  const safeRelease = (el: HTMLElement, id: number) => {
    try {
      if (el.hasPointerCapture(id)) el.releasePointerCapture(id);
    } catch {
      // ignore release race
    }
  };

  const handleMoveDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (movePointerId.current !== null) return;
    movePointerId.current = e.pointerId;
    safeCapture(e.currentTarget, e.pointerId);
    const rect = e.currentTarget.getBoundingClientRect();
    joyStart.current = { x: e.clientX, y: e.clientY };
    setJoyOrigin({ x: e.clientX - rect.left, y: e.clientY - rect.top });
    setJoyKnob({ x: 0, y: 0 });
    setJoySprintLocked(false);
    setJoyActive(true);
    onMove(0, 0, false);
  };

  const handleMoveMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== movePointerId.current) return;
    const dx = e.clientX - joyStart.current.x;
    const dy = e.clientY - joyStart.current.y;
    const dist = Math.hypot(dx, dy);
    const dead = 6;
    if (dist < dead) {
      setJoyKnob({ x: 0, y: 0 });
      setJoySprintLocked(false);
      onMove(0, 0, false);
      return;
    }
    const clamped = Math.min(dist, maxJoyRadius);
    const nx = dx / dist;
    const ny = dy / dist;
    const normMag = clamped / maxJoyRadius;
    const sprint = normMag > 0.86 && ny < -0.5;
    setJoyKnob({ x: nx * clamped, y: ny * clamped });
    setJoySprintLocked(sprint);
    onMove(nx * normMag, ny * normMag, sprint);
  };

  const handleMoveUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== movePointerId.current) return;
    safeRelease(e.currentTarget, e.pointerId);
    movePointerId.current = null;
    setJoyActive(false);
    setJoySprintLocked(false);
    setJoyKnob({ x: 0, y: 0 });
    onMove(0, 0, false);
  };

  const handleLookDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (lookPointerId.current !== null) return;
    lookPointerId.current = e.pointerId;
    safeCapture(e.currentTarget, e.pointerId);
    lastLook.current = { x: e.clientX, y: e.clientY };
  };

  const handleLookMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== lookPointerId.current) return;
    const dx = e.clientX - lastLook.current.x;
    const dy = e.clientY - lastLook.current.y;
    lastLook.current = { x: e.clientX, y: e.clientY };
    onLook(dx, dy);
  };

  const handleLookUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== lookPointerId.current) return;
    safeRelease(e.currentTarget, e.pointerId);
    lookPointerId.current = null;
  };

  const handleFireDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    firePointerId.current = e.pointerId;
    safeCapture(e.currentTarget, e.pointerId);
    onFire(true);
  };
  const handleFireUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.pointerId !== firePointerId.current) return;
    safeRelease(e.currentTarget, e.pointerId);
    firePointerId.current = null;
    onFire(false);
  };

  const btnSize = Math.round(42 * scale);
  const fireSize = Math.round(72 * scale);
  const g0 = hud.gadgetSlots[0];
  const g1 = hud.gadgetSlots[1];

  return (
    <div className="pointer-events-none fixed inset-0 z-20 touch-none-strict">
      {/* Movement virtual joystick zone */}
      <div
        className={`pointer-events-auto fixed bottom-0 top-14 w-[44%] touch-none-strict ${
          left ? 'right-0' : 'left-0'
        }`}
        onPointerDown={handleMoveDown}
        onPointerMove={handleMoveMove}
        onPointerUp={handleMoveUp}
        onPointerCancel={handleMoveUp}
      >
        {joyActive ? (
          <div
            className={`pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 rounded-full border-2 bg-[#0e151b]/45 ${
              joySprintLocked ? 'border-[#fbbf24]' : 'border-[#6ee7b7]/65'
            }`}
            style={{
              left: joyOrigin.x,
              top: joyOrigin.y,
              width: maxJoyRadius * 2,
              height: maxJoyRadius * 2,
            }}
          >
            {joySprintLocked && (
              <span className="absolute -top-5 left-1/2 -translate-x-1/2 font-mono text-[9px] font-bold tracking-widest text-[#fbbf24]">
                SPRINT
              </span>
            )}
            <div
              className={`absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full border ${
                joySprintLocked
                  ? 'border-[#fde68a] bg-[#f59e0b]/70'
                  : 'border-[#f59e0b] bg-[#f59e0b]/45'
              }`}
              style={{
                width: 34 * scale,
                height: 34 * scale,
                transform: `translate(calc(-50% + ${joyKnob.x}px), calc(-50% + ${joyKnob.y}px))`,
              }}
            />
          </div>
        ) : (
          <div
            className={`pointer-events-none absolute bottom-10 flex h-20 w-20 items-center justify-center rounded-full border border-[#566b7d]/45 bg-[#0e151b]/22 font-mono text-[9px] uppercase tracking-widest text-[#9ab0c2]/70 ${
              left ? 'right-10' : 'left-10'
            }`}
          >
            Move
          </div>
        )}
      </div>

      {/* Drag-to-look zone */}
      <div
        className={`pointer-events-auto fixed bottom-0 top-14 w-[56%] touch-none-strict ${
          left ? 'left-0' : 'right-0'
        }`}
        onPointerDown={handleLookDown}
        onPointerMove={handleLookMove}
        onPointerUp={handleLookUp}
        onPointerCancel={handleLookUp}
      />

      {/* Action Buttons Cluster */}
      <div
        className={`pointer-events-none fixed bottom-4 safe-bottom flex flex-col gap-2 ${
          left ? 'left-3 items-start' : 'right-3 items-end'
        }`}
      >
        {/* Top utility row: Scanner, Gadget 1, Gadget 2, Wheel, Switch */}
        <div className="pointer-events-auto flex items-center gap-1.5">
          <button
            type="button"
            aria-label="Echo Scanner"
            onPointerDown={(e) => {
              e.stopPropagation();
              onScanner();
            }}
            style={{ width: btnSize, height: btnSize }}
            className={`flex flex-col items-center justify-center rounded-full border font-mono text-[8px] ${
              hud.scannerCooldown > 0
                ? 'border-[#33414f] bg-[#0e151b]/75 text-[#6f8293]'
                : 'border-[#6ee7b7] bg-[#0f2422]/85 text-[#6ee7b7]'
            }`}
          >
            <Radar className="h-3.5 w-3.5" />
            <span>{hud.scannerCooldown > 0 ? Math.ceil(hud.scannerCooldown) : 'SCN'}</span>
          </button>

          {g0 && (
            <button
              type="button"
              aria-label={`Gadget 1 ${g0.label}`}
              onPointerDown={(e) => {
                e.stopPropagation();
                onGadget(0);
              }}
              style={{ width: btnSize, height: btnSize }}
              className={`flex flex-col items-center justify-center rounded-full border font-mono text-[8px] ${
                g0.charges > 0 && g0.cooldown <= 0
                  ? 'border-[#22d3ee] bg-[#0e2029]/85 text-[#22d3ee]'
                  : 'border-[#33414f] bg-[#0e151b]/75 text-[#6f8293]'
              }`}
            >
              <span>{g0.label}</span>
              <span>{g0.cooldown > 0 ? Math.ceil(g0.cooldown) : g0.charges}</span>
            </button>
          )}

          {g1 && (
            <button
              type="button"
              aria-label={`Gadget 2 ${g1.label}`}
              onPointerDown={(e) => {
                e.stopPropagation();
                onGadget(1);
              }}
              style={{ width: btnSize, height: btnSize }}
              className={`flex flex-col items-center justify-center rounded-full border font-mono text-[8px] ${
                g1.charges > 0 && g1.cooldown <= 0
                  ? 'border-[#a78bfa] bg-[#1a1529]/85 text-[#ddd6fe]'
                  : 'border-[#33414f] bg-[#0e151b]/75 text-[#6f8293]'
              }`}
            >
              <span>{g1.label}</span>
              <span>{g1.cooldown > 0 ? Math.ceil(g1.cooldown) : g1.charges}</span>
            </button>
          )}

          <button
            type="button"
            aria-label="Weapon Wheel"
            onPointerDown={(e) => {
              e.stopPropagation();
              onToggleWheel();
            }}
            style={{ width: btnSize, height: btnSize }}
            className="flex flex-col items-center justify-center rounded-full border border-[#4a5d6e] bg-[#121a22]/85 text-[#dce6f0]"
          >
            <Grid2x2 className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            aria-label="Switch Weapon"
            onPointerDown={(e) => {
              e.stopPropagation();
              onSwitch();
            }}
            style={{ width: btnSize, height: btnSize }}
            className="flex flex-col items-center justify-center rounded-full border border-[#4a5d6e] bg-[#121a22]/85 text-[#dce6f0]"
          >
            <Repeat2 className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Lower combat row */}
        <div className="pointer-events-auto flex items-end gap-2">
          <div className="flex flex-col gap-2">
            {(hud.canVault || hud.canInteract) && (
              <button
                type="button"
                aria-label={hud.interactLabel || 'Vault'}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  onVault();
                }}
                style={{ width: btnSize, height: btnSize }}
                className="flex items-center justify-center rounded-full border border-[#6ee7b7] bg-[#102624]/90 font-mono text-[9px] text-[#6ee7b7]"
              >
                {hud.canInteract ? 'USE' : 'VLT'}
              </button>
            )}
            <button
              type="button"
              aria-label="Jump"
              onPointerDown={(e) => {
                e.stopPropagation();
                onJump();
              }}
              style={{ width: btnSize, height: btnSize }}
              className="flex items-center justify-center rounded-full border border-[#4a5d6e] bg-[#121a22]/85 text-[#e6edf3]"
            >
              <ArrowUp className="h-4 w-4" />
            </button>
            <button
              type="button"
              aria-label="Crouch"
              aria-pressed={hud.crouching}
              onPointerDown={(e) => {
                e.stopPropagation();
                onCrouch();
              }}
              style={{ width: btnSize, height: btnSize }}
              className={`flex items-center justify-center rounded-full border font-mono text-[9px] ${
                hud.crouching
                  ? 'border-[#f59e0b] bg-[#2a1f10]/85 text-[#fbbf24]'
                  : 'border-[#4a5d6e] bg-[#121a22]/85 text-[#dce6f0]'
              }`}
            >
              CRH
            </button>
          </div>

          <div className="flex flex-col gap-2">
            <button
              type="button"
              aria-label="Reload"
              onPointerDown={(e) => {
                e.stopPropagation();
                onReload();
              }}
              style={{ width: btnSize, height: btnSize }}
              className="flex items-center justify-center rounded-full border border-[#4a5d6e] bg-[#121a22]/85 text-[#dce6f0]"
            >
              <RefreshCw className="h-4 w-4" />
            </button>
            <button
              type="button"
              aria-label="Aim Down Sights"
              aria-pressed={hud.ads}
              onPointerDown={(e) => {
                e.stopPropagation();
                onAds();
              }}
              style={{ width: btnSize + 4, height: btnSize + 4 }}
              className={`flex items-center justify-center rounded-full border ${
                hud.ads
                  ? 'border-[#6ee7b7] bg-[#102826]/90 text-[#6ee7b7]'
                  : 'border-[#4a5d6e] bg-[#121a22]/85 text-[#e6edf3]'
              }`}
            >
              <Crosshair className="h-5 w-5" />
            </button>
          </div>

          <button
            type="button"
            aria-label="Fire Weapon"
            onPointerDown={handleFireDown}
            onPointerUp={handleFireUp}
            onPointerCancel={handleFireUp}
            style={{ width: fireSize, height: fireSize }}
            className="flex items-center justify-center rounded-full border-2 border-[#f59e0b] bg-[#f59e0b]/35 font-display text-xs font-bold tracking-widest text-[#fff3d4] active:bg-[#f59e0b]/65"
          >
            FIRE
          </button>
        </div>
      </div>
    </div>
  );
};
