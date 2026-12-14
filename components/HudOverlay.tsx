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
