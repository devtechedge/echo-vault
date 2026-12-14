'use client';

import React, { useEffect, useRef } from 'react';
import { Pause, Volume2, VolumeX, X } from 'lucide-react';
import { WEAPON_LIST } from '@/lib/game/campaignData';
import { AABB, GameSettings, HudSnapshot, PlayerProfile, WEAPON_SPECS, WeaponId } from '@/lib/game/types';

interface HudOverlayProps {
  hud: HudSnapshot;
  colliders: AABB[];
  settings: GameSettings;
  profile: PlayerProfile;
  muted: boolean;
  showTouchControls: boolean;
  weaponWheelOpen: boolean;
  onToggleMute: () => void;
  onPause: () => void;
  onSelectWeapon: (weaponId: WeaponId) => void;
  onCloseWeaponWheel: () => void;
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

    ctx.fillStyle = 'rgba(11, 17, 23, 0.88)';
    ctx.fillRect(0, 0, w, h);

    const scale = compact ? 1.8 : 2.05;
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
      if (b.maxZ < pz - 40 || b.minZ > pz + 40 || b.maxX < px - 40 || b.minX > px + 40) continue;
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
          : b.tag === 'door'
            ? 'rgba(167, 139, 250, 0.55)'
            : 'rgba(66, 84, 99, 0.88)';
      ctx.fill();
    }

    // Interactables (terminals, valves, switches, intel)
    for (const it of hud.minimapInteractables) {
      if (it.completed) continue;
      const [ix, iy] = toMap(it.x, it.z);
      ctx.fillStyle =
        it.kind === 'intel_log'
          ? '#a78bfa'
          : it.kind === 'electric_hazard' || it.kind === 'laser_switch'
            ? '#f59e0b'
            : '#38bdf8';
      ctx.fillRect(ix - 2, iy - 2, 4, 4);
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
      ctx.strokeStyle = d.kind === 'jammer' ? '#a78bfa' : d.kind === 'emp_mine' ? '#38bdf8' : '#22d3ee';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(dx, dy, 5.5, 0, Math.PI * 2);
      ctx.stroke();
    }

    for (const e of hud.minimapEnemies) {
      const dist = Math.hypot(e.x - px, e.z - pz);
      if (!e.scanned && e.state === 'patrol' && dist > 16) continue;
      const [mx, my] = toMap(e.x, e.z);
      const isBoss = e.type === 'warden' || e.type === 'guardian';
      ctx.fillStyle = isBoss
        ? '#f43f5e'
        : e.type === 'bulwark'
          ? '#f59e0b'
          : e.scanned
            ? '#6ee7b7'
            : '#ef4444';
      ctx.beginPath();
      ctx.arc(mx, my, isBoss ? 4.8 : e.type === 'bulwark' ? 3.8 : 2.8, 0, Math.PI * 2);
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

  const size = compact ? 74 : 96;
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
  settings,
  profile,
  muted,
  showTouchControls,
  weaponWheelOpen,
  onToggleMute,
  onPause,
  onSelectWeapon,
  onCloseWeaponWheel,
}) => {
  const hpRatio = Math.max(0, Math.min(100, (hud.hp / Math.max(1, hud.maxHp)) * 100));
  const armorRatio = Math.max(0, Math.min(100, (hud.armor / Math.max(1, hud.maxArmor)) * 100));
  const ghostRatio = Math.max(hpRatio, Math.min(100, (hud.damageGhostHp / Math.max(1, hud.maxHp)) * 100));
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
      : hud.hitmarkerKind === 'emp'
        ? '#38bdf8'
        : hud.hitmarkerKind === 'crit'
          ? '#fbbf24'
          : hud.hitmarkerKind === 'shield'
            ? '#67e8f9'
            : '#f8fafc';

  const unlockedWeapons = profile.showcaseUnlockAll ? WEAPON_LIST : profile.unlockedWeapons;

  return (
    <div className="pointer-events-none fixed inset-0 z-10 overflow-hidden">
      {/* Peripheral Damage Vignette */}
      {(hud.damageFlash > 0.02 || lowHp) && (
        <div
          className="pointer-events-none fixed inset-0 transition-opacity duration-100"
          style={{
            background: `radial-gradient(circle at center, transparent 48%, rgba(239,68,68,${Math.min(
              0.55,
              hud.damageFlash * 0.45 + (lowHp ? 0.22 : 0)
            )}) 100%)`,
          }}
        />
      )}

      {/* Screamer Acoustic Disruption Glitch Overlay */}
      {hud.screamerDisrupt > 0.03 && (
        <div
          className="pointer-events-none fixed inset-0"
          style={{
            opacity: Math.min(0.65, hud.screamerDisrupt),
            backgroundImage:
              'repeating-linear-gradient(0deg, rgba(167,139,250,0.18) 0px, rgba(167,139,250,0.18) 2px, transparent 2px, transparent 8px)',
            boxShadow: 'inset 0 0 80px rgba(167,139,250,0.45)',
          }}
        />
      )}

      {/* World-Projected Markers */}
      {hud.markers.map((m) => {
        if (!m.onScreen) return null;
        const left = `${m.screenX * 100}%`;
        const top = `${m.screenY * 100}%`;
        const isEnemy = m.kind === 'enemy' || m.kind === 'boss';
        const isCore = m.kind === 'core' || m.kind === 'extraction';
        const color =
          m.kind === 'boss'
            ? '#fb7185'
            : isEnemy
              ? '#f87171'
              : m.kind === 'decoy'
                ? '#22d3ee'
                : m.kind === 'interactable'
                  ? '#fbbf24'
                  : '#6ee7b7';
        return (
          <div
            key={m.id}
            className="pointer-events-none fixed -translate-x-1/2 -translate-y-[135%] flex flex-col items-center gap-0.5"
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
            <span
              className="bg-[#090e13]/78 px-1.5 py-0.5 font-mono text-[10px] font-medium tracking-wider hud-text-shadow"
              style={{ color }}
            >
              {m.label} · {Math.round(m.distance)}m
            </span>
          </div>
        );
      })}

      {/* Center Dynamic Reticle + Hitmarker */}
      <div className="pointer-events-none fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
        <div
          className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full"
          style={{
            width: hud.ads ? 3 : 2.5,
            height: hud.ads ? 3 : 2.5,
            backgroundColor: hud.ads ? '#6ee7b7' : '#f1f5f9',
          }}
        />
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

        {hud.damageDirAngle !== null && (
          <div
            className="absolute left-1/2 top-1/2 h-24 w-24 -translate-x-1/2 -translate-y-1/2"
            style={{ transform: `translate(-50%, -50%) rotate(${hud.damageDirAngle}rad)` }}
          >
            <div className="mx-auto h-1.5 w-8 bg-[#ef4444]/90" />
          </div>
        )}
      </div>

      {/* Boss Health Bar (Top Center) */}
      {hud.mission.bossName && hud.mission.bossMaxHp > 0 && (
        <div className="pointer-events-none fixed left-1/2 top-3 w-[min(360px,54vw)] -translate-x-1/2 border border-[#f43f5e]/75 bg-[#120a0e]/90 px-3 py-1.5">
          <div className="flex items-baseline justify-between font-mono text-[10px] uppercase tracking-wider">
            <span className="font-bold text-[#fda4af]">{hud.mission.bossName}</span>
            <span className="text-[#fbbf24]">Phase {hud.mission.bossPhase}/3</span>
          </div>
          <div className="mt-1 h-2 w-full bg-[#2a141c]">
            <div
              className="h-full bg-gradient-to-r from-[#f43f5e] to-[#f59e0b] transition-all duration-100"
              style={{ width: `${Math.max(0, Math.min(100, (hud.mission.bossHp / hud.mission.bossMaxHp) * 100))}%` }}
            />
          </div>
        </div>
      )}

      {/* Context Prompt */}
      {hud.interactLabel && (
        <div className="fixed left-1/2 top-[60%] -translate-x-1/2 whitespace-nowrap border border-[#6ee7b7]/65 bg-[#0e151b]/90 px-3 py-1 font-mono text-xs tracking-wider text-[#6ee7b7] uppercase">
          [F] {hud.interactLabel}
        </div>
      )}

      {/* Event Notice Banner */}
      {hud.eventNotice && (
        <div
          className={`fixed left-1/2 -translate-x-1/2 whitespace-nowrap border border-[#2d3e4c] bg-[#0e151b]/88 px-3.5 py-1 text-xs font-medium tracking-wide text-[#e2ecf5] ${
            hud.mission.bossName && hud.mission.bossMaxHp > 0 ? 'top-[72px]' : 'top-14'
          }`}
        >
          {hud.eventNotice}
        </div>
      )}

      {/* Top Perimeter Clusters */}
      <div className="fixed inset-x-0 top-0 flex items-start justify-between safe-top safe-x">
        {/* Top-Left: Mission Objective + Cores + Status Chips */}
        <div className="max-w-[290px] sm:max-w-[330px] border border-[#2a3946] bg-[#0d141a]/82 px-3 py-2">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono text-[10px] tracking-wider uppercase text-[#93a7b8]">
            <span>{hud.mission.operationCode}</span>
            <span aria-hidden="true">·</span>
            <span className="truncate">{hud.mission.zoneName}</span>
            <span aria-hidden="true">·</span>
            <span className={alertColor}>{alertLabel}</span>
          </div>
          <div className="mt-0.5 font-display text-sm font-semibold leading-tight text-[#f1f5f9]">
            {hud.mission.objectiveTitle}
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-2 font-mono text-[11px] tabular-nums text-[#a8bac9]">
            <div className="flex items-center gap-1" aria-label={`Cores ${hud.mission.coresCollected} of ${hud.mission.totalCores}`}>
              {[1, 2, 3].map((idx) => {
                const filled = idx <= hud.mission.coresCollected;
                return (
                  <span
                    key={idx}
                    className={`inline-block h-2.5 w-2.5 rotate-45 border ${
                      filled ? 'border-[#6ee7b7] bg-[#6ee7b7]' : 'border-[#546778] bg-transparent'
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
            {hud.inWater && (
              <span className="border border-[#38bdf8]/60 px-1 text-[9px] uppercase text-[#7dd3fc]">
                Water
              </span>
            )}
            {hud.mission.jammerActiveTimer > 0 && (
              <span className="border border-[#a78bfa]/60 px-1 text-[9px] uppercase text-[#ddd6fe]">
                Jam {hud.mission.jammerActiveTimer.toFixed(0)}s
              </span>
            )}
            {hud.mission.alarmTriggered && (
              <span className="border border-[#f87171]/60 px-1 text-[9px] uppercase text-[#fca5a5]">
                Alarm
              </span>
            )}
          </div>
        </div>

        {/* Top-Right: Utility Controls + Optional Minimap */}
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
          {settings.showMinimap && (
            <MinimapCanvas hud={hud} colliders={colliders} compact={showTouchControls} />
          )}
        </div>
      </div>

      {/* Desktop Bottom Perimeter Clusters */}
      {!showTouchControls ? (
        <div className="pointer-events-none fixed inset-x-0 bottom-0 flex items-end justify-between safe-bottom safe-x">
          {/* Bottom-Left: HP + Armor + Acoustic Emit + Optional Perf */}
          <div className="w-60 border border-[#2a3946] bg-[#0d141a]/82 px-3 py-2">
            <div className="flex items-baseline justify-between">
              <span className="font-mono text-[10px] tracking-[0.18em] uppercase text-[#8ea2b3]">
                HP / Armor
              </span>
              <span className="font-display text-xl font-bold leading-none tabular-nums">
                <span className={lowHp ? 'text-[#f87171]' : 'text-[#f1f5f9]'}>{hud.hp}</span>
                <span className="ml-1.5 text-sm text-[#38bdf8]">{hud.armor}</span>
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
            <div className="mt-1 h-1 w-full bg-[#18222c]">
              <div
                className="h-full bg-[#38bdf8] transition-all duration-100"
                style={{ width: `${armorRatio}%` }}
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
            {settings.showPerfStats && (
              <div className="mt-1.5 border-t border-[#1e2a34] pt-1 font-mono text-[9px] tabular-nums text-[#8ea2b3]">
                {hud.fpsEstimate} FPS · {hud.frameTimeMs.toFixed(1)}ms · DC {hud.drawCalls} · E{' '}
                {hud.activeEnemiesCount} · P {hud.pooledParticlesActive}
              </div>
            )}
          </div>

          {/* Bottom-Right: Scanner, 2 Gadget Slots, Weapon Card */}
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
            {hud.gadgetSlots.map((g, idx) => (
              <div
                key={`${g.id}-${idx}`}
                className="border border-[#2a3946] bg-[#0d141a]/82 px-2.5 py-2 text-center"
              >
                <div className="font-mono text-[10px] text-[#8ea2b3]">
                  [{idx === 0 ? 'G' : 'H'}] {g.label}
                </div>
                <div
                  className={`font-display text-sm font-bold tabular-nums ${
                    g.charges > 0 && g.cooldown <= 0 ? 'text-[#22d3ee]' : 'text-[#7b8e9f]'
                  }`}
                >
                  {g.cooldown > 0 ? `${g.cooldown.toFixed(1)}s` : `${g.charges}/${g.maxCharges}`}
                </div>
              </div>
            ))}
            <div className="min-w-[172px] border border-[#2a3946] bg-[#0d141a]/84 px-3 py-2 text-right">
              <div className="flex items-center justify-end gap-1.5 font-mono text-[10px] uppercase tracking-wider text-[#9db0c1]">
                <span className="border border-[#3a4a59] px-1 text-[9px] text-[#fbbf24]">
                  {hud.weaponFireMode}
                </span>
                <span>{spec.shortName}</span>
                <span aria-hidden="true">·</span>
                <span>[Q]</span>
              </div>
              <div className="mt-0.5 flex items-baseline justify-end gap-1.5">
                <span className="font-display text-3xl font-bold leading-none tabular-nums text-[#f1f5f9]">
                  {hud.ammo}
                </span>
                <span className="font-mono text-xs tabular-nums text-[#8ea2b3]">/ {hud.reserve}</span>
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
        <div className="pointer-events-none fixed bottom-2.5 left-1/2 flex -translate-x-1/2 items-center gap-2.5 border border-[#2a3946] bg-[#0d141a]/88 px-3 py-1 font-mono text-[11px] tabular-nums whitespace-nowrap">
          <span className={lowHp ? 'text-[#f87171]' : 'text-[#6ee7b7]'}>HP {hud.hp}</span>
          <span className="text-[#38bdf8]">AR {hud.armor}</span>
          <span aria-hidden="true" className="text-[#3f5060]">|</span>
          <span className="text-[#f1f5f9]">
            {hud.ammo}/{hud.reserve}
          </span>
          <span aria-hidden="true" className="text-[#3f5060]">|</span>
          <span className="text-[#9fb2c4]">{spec.shortName}</span>
          {hud.reloading && <span className="text-[#fbbf24]">RLD</span>}
        </div>
      )}

      {/* Optional Weapon Wheel Overlay */}
      {weaponWheelOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Weapon Wheel"
          className="pointer-events-auto fixed inset-0 z-30 flex items-center justify-center bg-[#070b10]/70 p-4"
        >
          <div className="w-full max-w-md border border-[#3a4a59] bg-[#0f161d]/96 p-4">
            <div className="mb-3 flex items-center justify-between">
              <span className="font-display text-sm font-bold uppercase tracking-[0.14em] text-[#f2f6fa]">
                Select Weapon
              </span>
              <button
                type="button"
                onClick={onCloseWeaponWheel}
                aria-label="Close weapon wheel"
                className="p-1 text-[#8ea2b3] hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {unlockedWeapons.map((wId) => {
                const w = WEAPON_SPECS[wId];
                const active = hud.weaponId === wId;
                return (
                  <button
                    key={wId}
                    type="button"
                    onClick={() => {
                      onSelectWeapon(wId);
                      onCloseWeaponWheel();
                    }}
                    className={`border p-2.5 text-left cursor-pointer ${
                      active
                        ? 'border-[#f59e0b] bg-[#2a2013] text-[#fbbf24]'
                        : 'border-[#2a3946] bg-[#141d25] text-[#dce6f0] hover:border-[#22d3ee]'
                    }`}
                  >
                    <div className="font-display text-xs font-bold uppercase">{w.shortName}</div>
                    <div className="mt-0.5 font-mono text-[9px] uppercase text-[#8ea2b3]">
                      {w.fireMode} · {w.damage} DMG
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
