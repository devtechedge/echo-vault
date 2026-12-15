'use client';

import React from 'react';
import { OPERATION_MAP } from '@/lib/game/campaignData';
import { BestScoreRecord, OperationId, PlayerProfile } from '@/lib/game/types';
import { PWAInstallButton } from './PWAInstallButton';

interface TitleOverlayProps {
  bestScore: BestScoreRecord | null;
  profile: PlayerProfile;
  selectedOpId: OperationId;
  onStart: () => void;
  onOpenHub: () => void;
  onOpenSettings: () => void;
  onOpenBriefing: () => void;
}

export const TitleOverlay: React.FC<TitleOverlayProps> = ({
  bestScore,
  profile,
  selectedOpId,
  onStart,
  onOpenHub,
  onOpenSettings,
  onOpenBriefing,
}) => {
  const op = OPERATION_MAP[selectedOpId];
  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between bg-gradient-to-r from-[#0a0f14]/90 via-[#0a0f14]/48 to-transparent safe-top safe-bottom safe-x">
      {/* Top quiet brand utility bar */}
      <div className="flex items-start justify-between">
        <div className="pointer-events-auto text-xs font-medium tracking-[0.22em] text-[#9fb2c4] uppercase hud-text-shadow">
          <a
            href="https://github.com/devtechedge"
            target="_blank"
            rel="noopener noreferrer"
            className="transition-colors hover:text-[#6ee7b7]"
          >
            devtechedge
          </a>
          <span aria-hidden="true"> · </span>
          Project Overdrive
        </div>
        <div className="pointer-events-auto">
          <PWAInstallButton />
        </div>
      </div>

      {/* Main Left-Third Negative-Space Title Lockup */}
      <div className="my-auto max-w-2xl py-4">
        <div className="flex items-center gap-3.5">
          <svg
            viewBox="0 0 64 64"
            className="h-12 w-12 shrink-0 sm:h-14 sm:w-14"
            aria-hidden="true"
          >
            <polygon
              points="32,4 56,18 56,46 32,60 8,46 8,18"
              fill="#111a22"
              stroke="#f59e0b"
              strokeWidth="3"
            />
            <polygon
              points="32,12 49,22 49,42 32,52 15,42 15,22"
              fill="none"
              stroke="#22d3ee"
              strokeWidth="1.5"
              opacity="0.85"
            />
            <path
              d="M17 32 L23 32 L27 21 L32 43 L37 18 L41 32 L47 32"
              fill="none"
              stroke="#6ee7b7"
              strokeWidth="3"
              strokeLinecap="square"
            />
          </svg>
          <div>
            <h1 className="font-display text-4xl font-bold leading-[0.95] tracking-[0.06em] text-[#f2f6fa] hud-text-shadow sm:text-5xl md:text-6xl">
              ECHO VAULT
            </h1>
            <p className="mt-1 font-display text-sm font-semibold tracking-[0.34em] text-[#f59e0b] hud-text-shadow sm:text-base">
              DEAD CHANNEL
            </p>
          </div>
        </div>

        {/* Quiet Operative Status Line */}
        <div className="mt-4 flex flex-wrap items-center gap-2 font-mono text-xs text-[#b9cad9] tabular-nums hud-text-shadow">
          <span style={{ color: op.palette.accentHex }}>
            {op.code}: {op.name}
          </span>
          <span aria-hidden="true">·</span>
          <span>LVL {profile.level}</span>
          <span aria-hidden="true">·</span>
          <span className="text-[#fbbf24]">{profile.salvage} Salvage</span>
          <span aria-hidden="true">·</span>
          <span className="text-[#6ee7b7]">{profile.credits} Cr</span>
          {bestScore && (
            <>
              <span aria-hidden="true">·</span>
              <span>
                Best {bestScore.score} ({bestScore.rank})
              </span>
            </>
          )}
        </div>

        {/* Primary & Secondary Actions */}
        <div className="pointer-events-auto mt-6 flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            data-start="true"
            onClick={(e) => {
              e.currentTarget.blur();
              onStart();
            }}
            className="shrink-0 whitespace-nowrap border border-[#fbbf24] bg-[#f59e0b] px-6 py-3 font-display text-sm font-bold tracking-[0.14em] text-[#0e1419] uppercase transition-colors hover:bg-[#fbbf24] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6ee7b7] cursor-pointer"
          >
            Start {op.code}
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenHub();
            }}
            className="shrink-0 whitespace-nowrap border border-[#22d3ee]/80 bg-[#0d1d26]/90 px-5 py-3 font-display text-sm font-semibold tracking-[0.1em] text-[#cffafe] uppercase transition-colors hover:border-[#6ee7b7] hover:text-white cursor-pointer"
          >
            Operations Hub
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenBriefing();
            }}
            className="shrink-0 whitespace-nowrap border border-[#3a4a59] bg-[#121a22]/90 px-4 py-3 font-display text-sm font-semibold tracking-[0.1em] text-[#dce6f0] uppercase transition-colors hover:border-[#22d3ee] hover:text-white cursor-pointer"
          >
            Briefing
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenSettings();
            }}
            className="shrink-0 whitespace-nowrap border border-[#3a4a59] bg-[#121a22]/90 px-4 py-3 font-display text-sm font-semibold tracking-[0.1em] text-[#dce6f0] uppercase transition-colors hover:border-[#22d3ee] hover:text-white cursor-pointer"
          >
            Settings
          </button>
        </div>
      </div>

      {/* Bottom borderless inline control hint */}
      <div className="flex items-center justify-between text-xs text-[#95a8ba] hud-text-shadow">
        <span className="hidden sm:inline">
          WASD Move · Click Fire · R Reload · Tab Wheel · E Scan · G/H Gadgets · F Use/Vault · P Pause
        </span>
        <span className="sm:hidden">Dual-Thumb Touch · Landscape Recommended</span>
      </div>
    </div>
  );
};
