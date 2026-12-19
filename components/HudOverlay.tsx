'use client';

import React, { useEffect, useRef } from 'react';
import { Pause, Volume2, VolumeX } from 'lucide-react';
import { AABB, HudSnapshot, WEAPON_SPECS } from '@/lib/game/types';

interface HudOverlayProps {
  hud: HudSnapshot;
  colliders: AABB[];
  muted: boolean;
  showTouchControls: boolean;
  onToggleMute: () => void;
  onPause: () => void;
}

const MinimapCanvas: React.FC<{ hud: HudSnapshot; colliders: AABB[]; compact?: boolean }> = ({
  hud,
  colliders,
  compact = false,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    // Subtle dark backing
    ctx.fillStyle = 'rgba(11, 17, 23, 0.88)';
    ctx.fillRect(0, 0, w, h);

    const scale = compact ? 1.85 : 2.05; // pixels per meter
    const cx = w / 2;
    const cy = h / 2;
    const px = hud.playerX;
    const pz = hud.playerZ;
    const yaw = hud.playerYaw;
    const cosY = Math.cos(-yaw);
    const sinY = Math.sin(-yaw);

    const toMap = (wx: number, wz: number): [number, number] => {
      const rx = wx - px;
      const rz = wz - pz;
      const lx = rx * cosY - rz * sinY;
      const lz = rx * sinY + rz * cosY;
      return [cx + lx * scale, cy + lz * scale];
    };

    ctx.save();
    ctx.beginPath();
    ctx.rect(1, 1, w - 2, h - 2);
    ctx.clip();

    for (let i = 0; i < colliders.length; i++) {
      const b = colliders[i];
      if (!b.solid) continue;
      if (b.maxZ < pz - 38 || b.minZ > pz + 38 || b.maxX < px - 38 || b.minX > px + 38) continue;
      const corners = [
        toMap(b.minX, b.minZ),
        toMap(b.maxX, b.minZ),
        toMap(b.maxX, b.maxZ),
        toMap(b.minX, b.maxZ),
      ];
      ctx.beginPath();
      ctx.moveTo(corners[0][0], corners[0][1]);
      for (let c = 1; c < 4; c++) ctx.lineTo(corners[c][0], corners[c][1]);
      ctx.closePath();
      ctx.fillStyle = b.vaultable
        ? 'rgba(245, 158, 11, 0.4)'
        : b.tag === 'glass'
          ? 'rgba(34, 211, 238, 0.28)'
          : 'rgba(66, 84, 99, 0.88)';
      ctx.fill();
    }

    for (const c of hud.minimapCores) {
      if (c.collected) continue;
      const [mx, my] = toMap(c.x, c.z);
      ctx.fillStyle = '#6ee7b7';
      ctx.beginPath();
      ctx.moveTo(mx, my - 4);
      ctx.lineTo(mx + 4, my);
      ctx.lineTo(mx, my + 4);
      ctx.lineTo(mx - 4, my);
      ctx.closePath();
      ctx.fill();
    }

    const [ex, ey] = toMap(hud.extractionPos.x, hud.extractionPos.z);
    ctx.strokeStyle = hud.mission.extractionUnlocked ? '#6ee7b7' : '#ef4444';
    ctx.lineWidth = 2;
    ctx.strokeRect(ex - 4, ey - 4, 8, 8);

    for (const d of hud.minimapDecoys) {
      const [dx, dy] = toMap(d.x, d.z);
      ctx.strokeStyle = '#22d3ee';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(dx, dy, 5.5, 0, Math.PI * 2);
      ctx.stroke();
    }

    for (const e of hud.minimapEnemies) {
      const dist = Math.hypot(e.x - px, e.z - pz);
      if (!e.scanned && e.state === 'patrol' && dist > 16) continue;
      const [mx, my] = toMap(e.x, e.z);
      ctx.fillStyle = e.type === 'bulwark' ? '#f59e0b' : e.scanned ? '#6ee7b7' : '#ef4444';
      ctx.beginPath();
      ctx.arc(mx, my, e.type === 'bulwark' ? 3.8 : 2.8, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = '#f2f6fa';
    ctx.beginPath();
    ctx.moveTo(cx, cy - 5);
    ctx.lineTo(cx + 3.8, cy + 3.8);
    ctx.lineTo(cx, cy + 1.8);
    ctx.lineTo(cx - 3.8, cy + 3.8);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }, [hud, colliders, compact]);

  const size = compact ? 76 : 96;
  return (
    <canvas
      ref={canvasRef}
      width={size}
      height={size}
      style={{ width: size, height: size }}
      className="border border-[#2f404f]"
      aria-label="Facility minimap"
    />
  );
};

export const HudOverlay: React.FC<HudOverlayProps> = ({
  hud,
  colliders,
  muted,
  showTouchControls,
  onToggleMute,
  onPause,
}) => {
  const hpRatio = Math.max(0, Math.min(100, (hud.hp / hud.maxHp) * 100));
  const ghostRatio = Math.max(hpRatio, Math.min(100, (hud.damageGhostHp / hud.maxHp) * 100));
  const lowHp = hud.hp <= 30;
  const spec = WEAPON_SPECS[hud.weaponId];
  const alertColor =
    hud.highestAlert === 'combat'
      ? 'text-[#f87171]'
      : hud.highestAlert === 'investigate'
        ? 'text-[#fbbf24]'
        : 'text-[#6ee7b7]';
  const alertLabel =
    hud.highestAlert === 'combat'
      ? 'Engaged'
      : hud.highestAlert === 'investigate'
        ? 'Investigating'
        : 'Clear';

  const hitmarkerColor =
    hud.hitmarkerKind === 'kill'
      ? '#f97316'
      : hud.hitmarkerKind === 'crit'
        ? '#fbbf24'
        : hud.hitmarkerKind === 'shield'
          ? '#67e8f9'
          : '#f8fafc';

  return (
    <div className="pointer-events-none fixed inset-0 z-10 overflow-hidden">
      {/* Peripheral Damage Vignette */}
      {(hud.damageFlash > 0.02 || lowHp) && (
        <div
          className="fixed inset-0 pointer-events-none transition-opacity duration-100"
          style={{
            background: `radial-gradient(circle at center, transparent 48%, rgba(239,68,68,${Math.min(
              0.55,
              hud.damageFlash * 0.45 + (lowHp ? 0.22 : 0)
            )}) 100%)`,
          }}
        />
      )}

      {/* World-Projected Markers (Objective Cores, Extraction, Scanned Hostiles, Decoys) */}
      {hud.markers.map((m) => {
        if (!m.onScreen) return null;
        const left = `${m.screenX * 100}%`;
        const top = `${m.screenY * 100}%`;
        const isEnemy = m.kind === 'enemy';
        const isCore = m.kind === 'core' || m.kind === 'extraction';
        const color = isEnemy ? '#f87171' : m.kind === 'decoy' ? '#22d3ee' : '#6ee7b7';
        return (
          <div
            key={m.id}
            className="fixed -translate-x-1/2 -translate-y-[135%] flex flex-col items-center gap-0.5 pointer-events-none"
            style={{ left, top }}
          >
            <div
              className="h-2.5 w-2.5 rotate-45 border"
              style={{
                borderColor: color,
                backgroundColor: isCore ? 'rgba(110,231,183,0.28)' : 'rgba(15,23,30,0.45)',
              }}
            />
            {isEnemy && typeof m.hpRatio === 'number' && (
              <div className="h-[3px] w-8 bg-[#0c1218]/90">
                <div className="h-full bg-[#ef4444]" style={{ width: `${Math.max(0, m.hpRatio * 100)}%` }} />
              </div>
            )}
            <span className="font-mono text-[10px] font-medium tracking-wider hud-text-shadow" style={{ color }}>
              {m.label} · {Math.round(m.distance)}m
            </span>
          </div>
        );
      })}

      {/* Center Dynamic Reticle + Hitmarker */}
      <div className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none">
        {/* Center pip */}
        <div
          className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full"
          style={{
            width: hud.ads ? 3 : 2.5,
            height: hud.ads ? 3 : 2.5,
            backgroundColor: hud.ads ? '#6ee7b7' : '#f1f5f9',
          }}
        />
        {/* 4 dynamic crosshair ticks */}
        <div
          className="absolute left-1/2 top-1/2 h-[2px] w-2.5 bg-[#f1f5f9]/90"
          style={{ transform: `translate(calc(-100% - ${hud.spreadPx}px), -50%)` }}
        />
        <div
          className="absolute left-1/2 top-1/2 h-[2px] w-2.5 bg-[#f1f5f9]/90"
          style={{ transform: `translate(${hud.spreadPx}px, -50%)` }}
        />
        <div
          className="absolute left-1/2 top-1/2 h-2.5 w-[2px] bg-[#f1f5f9]/90"
          style={{ transform: `translate(-50%, calc(-100% - ${hud.spreadPx}px))` }}
        />
        <div
          className="absolute left-1/2 top-1/2 h-2.5 w-[2px] bg-[#f1f5f9]/90"
          style={{ transform: `translate(-50%, ${hud.spreadPx}px)` }}
        />

        {/* Hitmarker burst */}
        {hud.hitmarkerSeq > 0 && hud.hitmarkerKind !== 'none' && (
          <svg
            key={hud.hitmarkerSeq}
            viewBox="0 0 32 32"
            className="hitmarker-pop absolute left-1/2 top-1/2 h-7 w-7"
          >
            <path
              d="M6 6 L12 12 M26 6 L20 12 M6 26 L12 20 M26 26 L20 20"
              stroke={hitmarkerColor}
              strokeWidth={hud.hitmarkerKind === 'kill' ? '3' : '2.2'}
              strokeLinecap="square"
            />
          </svg>
        )}

        {/* Directional damage arc */}
        {hud.damageDirAngle !== null && (
          <div
            className="absolute left-1/2 top-1/2 h-24 w-24 -translate-x-1/2 -translate-y-1/2"
            style={{ transform: `translate(-50%, -50%) rotate(${hud.damageDirAngle}rad)` }}
          >
            <div className="mx-auto h-1.5 w-8 bg-[#ef4444]/90" />
          </div>
        )}
      </div>

      {/* Context Prompt (Vault / Recover Core) */}
      {hud.interactLabel && (
        <div className="fixed left-1/2 top-[60%] -translate-x-1/2 border border-[#6ee7b7]/65 bg-[#0e151b]/90 px-3 py-1 font-mono text-xs tracking-wider text-[#6ee7b7] uppercase">
          [F] {hud.interactLabel}
        </div>
      )}

      {/* Event Notice Banner (below top center, brief & quiet) */}
      {hud.eventNotice && (
        <div className="fixed left-1/2 top-14 -translate-x-1/2 border border-[#2d3e4c] bg-[#0e151b]/88 px-3.5 py-1 text-xs font-medium tracking-wide text-[#e2ecf5] whitespace-nowrap">
          {hud.eventNotice}
        </div>
      )}

      {/* Top Perimeter Clusters */}
      <div className="fixed inset-x-0 top-0 flex items-start justify-between safe-top safe-x">
        {/* Top-Left: Mission Objective + Cores + Alert */}
        <div className="max-w-[330px] bg-[#0d141a]/82 px-3 py-2 border border-[#2a3946]">
          <div className="flex items-center gap-2 whitespace-nowrap font-mono text-[10px] tracking-wider uppercase text-[#93a7b8]">
            <span>{hud.mission.zoneName}</span>
            <span aria-hidden="true">·</span>
            <span className={alertColor}>{alertLabel}</span>
          </div>
          <div className="mt-0.5 font-display text-sm font-semibold leading-tight text-[#f1f5f9]">
            {hud.mission.objectiveTitle}
          </div>
          <div className="mt-1 flex items-center gap-3 font-mono text-[11px] tabular-nums text-[#a8bac9]">
            <div className="flex items-center gap-1" aria-label={`Cores ${hud.mission.coresCollected} of ${hud.mission.totalCores}`}>
              {[1, 2, 3].map((idx) => {
                const filled = idx <= hud.mission.coresCollected;
                return (
                  <span
                    key={idx}
                    className={`inline-block h-2.5 w-2.5 rotate-45 border ${
                      filled
                        ? 'border-[#6ee7b7] bg-[#6ee7b7]'
                        : 'border-[#546778] bg-transparent'
                    }`}
                  />
                );
              })}
              <span className="ml-1 text-[#d1fae5]">
                {hud.mission.coresCollected}/{hud.mission.totalCores}
              </span>
            </div>
            <span aria-hidden="true">·</span>
            <span>{hud.score} PTS</span>
          </div>
        </div>

        {/* Top-Right: Minimap + Utility Controls */}
        <div className="flex items-start gap-2">
          <div className="pointer-events-auto flex items-center gap-1.5">
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleMute();
              }}
              aria-label={muted ? 'Unmute audio' : 'Mute audio'}
              className="flex h-9 w-9 items-center justify-center border border-[#2f404f] bg-[#0e151b]/88 text-[#cbd8e3] transition-colors hover:border-[#22d3ee] hover:text-white cursor-pointer"
            >
              {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            </button>
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onPause();
              }}
              aria-label="Pause mission"
              className="flex h-9 w-9 items-center justify-center border border-[#2f404f] bg-[#0e151b]/88 text-[#cbd8e3] transition-colors hover:border-[#f59e0b] hover:text-white cursor-pointer"
            >
              <Pause className="h-4 w-4" />
            </button>
          </div>
          <MinimapCanvas hud={hud} colliders={colliders} compact={showTouchControls} />
        </div>
      </div>

      {/* Desktop Bottom Perimeter Clusters (hidden when touch controls are active) */}
      {!showTouchControls ? (
        <div className="pointer-events-none fixed inset-x-0 bottom-0 flex items-end justify-between safe-bottom safe-x">
          {/* Bottom-Left: Hull Integrity & Acoustic Signature */}
          <div className="w-56 border border-[#2a3946] bg-[#0d141a]/82 px-3 py-2">
            <div className="flex items-baseline justify-between">
              <span className="font-mono text-[10px] tracking-[0.18em] uppercase text-[#8ea2b3]">
                Integrity
              </span>
              <span
                className={`font-display text-2xl font-bold leading-none tabular-nums ${
                  lowHp ? 'text-[#f87171]' : 'text-[#f1f5f9]'
                }`}
              >
                {hud.hp}
              </span>
            </div>
            <div className="relative mt-1.5 h-2 w-full bg-[#1a242e]">
              <div
                className="absolute inset-y-0 left-0 bg-[#f59e0b]/70 transition-all duration-150"
                style={{ width: `${ghostRatio}%` }}
              />
              <div
                className="absolute inset-y-0 left-0 transition-all duration-75"
                style={{
                  width: `${hpRatio}%`,
                  backgroundColor: lowHp ? '#ef4444' : '#6ee7b7',
                }}
              />
            </div>
            <div className="mt-2 flex items-center justify-between font-mono text-[10px] uppercase text-[#8ea2b3]">
              <span>Acoustic Emit</span>
              <div className="flex items-center gap-0.5">
                {[0.15, 0.35, 0.55, 0.75, 0.92].map((th, i) => (
                  <span
                    key={i}
                    className="inline-block h-2 w-2"
                    style={{
                      backgroundColor:
                        hud.noiseLevel >= th
                          ? th > 0.7
                            ? '#f59e0b'
                            : '#22d3ee'
                          : '#212d38',
                    }}
                  />
                ))}
              </div>
            </div>
          </div>

          {/* Bottom-Right: Weapon, Ammo, Scanner & Decoy Slots */}
          <div className="flex items-end gap-2">
            <div className="border border-[#2a3946] bg-[#0d141a]/82 px-2.5 py-2 text-center">
              <div className="font-mono text-[10px] text-[#8ea2b3]">[E] Scan</div>
              <div
                className={`font-display text-sm font-bold tabular-nums ${
                  hud.scannerCooldown > 0 ? 'text-[#7b8e9f]' : 'text-[#6ee7b7]'
                }`}
              >
                {hud.scannerCooldown > 0 ? `${hud.scannerCooldown.toFixed(1)}s` : 'READY'}
              </div>
            </div>
            <div className="border border-[#2a3946] bg-[#0d141a]/82 px-2.5 py-2 text-center">
              <div className="font-mono text-[10px] text-[#8ea2b3]">[G] Decoy</div>
              <div
                className={`font-display text-sm font-bold tabular-nums ${
                  hud.decoys > 0 && hud.decoyCooldown <= 0 ? 'text-[#22d3ee]' : 'text-[#7b8e9f]'
                }`}
              >
                {hud.decoys}/{hud.maxDecoys}
              </div>
            </div>
            <div className="min-w-[158px] border border-[#2a3946] bg-[#0d141a]/84 px-3 py-2 text-right">
              <div className="font-mono text-[10px] uppercase tracking-wider text-[#9db0c1]">
                {spec.name} · [Q]
              </div>
              <div className="mt-0.5 flex items-baseline justify-end gap-1.5">
                <span className="font-display text-3xl font-bold leading-none tabular-nums text-[#f1f5f9]">
                  {hud.ammo}
                </span>
                <span className="font-mono text-xs tabular-nums text-[#8ea2b3]">
                  / {hud.reserve}
                </span>
              </div>
              {hud.reloading && (
                <div className="mt-1 h-1 w-full bg-[#1e2933]">
                  <div className="h-full bg-[#f59e0b]" style={{ width: `${hud.reloadProgress * 100}%` }} />
                </div>
              )}
            </div>
          </div>
        </div>
      ) : (
        <div className="pointer-events-none fixed bottom-2.5 left-1/2 flex -translate-x-1/2 items-center gap-3 border border-[#2a3946] bg-[#0d141a]/88 px-3.5 py-1.5 font-mono text-xs tabular-nums">
          <span className={lowHp ? 'text-[#f87171]' : 'text-[#6ee7b7]'}>HP {hud.hp}</span>
          <span aria-hidden="true" className="text-[#3f5060]">|</span>
          <span className="text-[#f1f5f9]">
            {hud.ammo}/{hud.reserve}
          </span>
          <span aria-hidden="true" className="text-[#3f5060]">|</span>
          <span className="text-[#9fb2c4]">{hud.weaponId === 'kestrel' ? 'KESTREL' : 'ARC-9'}</span>
          {hud.reloading && <span className="text-[#fbbf24]">RLD</span>}
        </div>
      )}
    </div>
  );
};
