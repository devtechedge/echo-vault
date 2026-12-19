'use client';

import React from 'react';
import { BestScoreRecord } from '@/lib/game/types';
import { PWAInstallButton } from './PWAInstallButton';

interface TitleOverlayProps {
  bestScore: BestScoreRecord | null;
  onStart: () => void;
  onOpenSettings: () => void;
  onOpenBriefing: () => void;
}

export const TitleOverlay: React.FC<TitleOverlayProps> = ({
  bestScore,
  onStart,
  onOpenSettings,
  onOpenBriefing,
}) => {
  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between bg-gradient-to-r from-[#0a0f14]/88 via-[#0a0f14]/42 to-transparent safe-top safe-bottom safe-x">
      {/* Top quiet brand utility bar (single PWA button when available) */}
      <div className="flex items-start justify-between">
        <div className="pointer-events-auto text-xs font-medium tracking-[0.22em] text-[#9fb2c4] uppercase hud-text-shadow">
          <a
            href="https://github.com/devtechedge"
            target="_blank"
            rel="noopener noreferrer"
            className="hover:text-[#6ee7b7] transition-colors"
          >
            devtechedge
          </a>
          <span aria-hidden="true"> · </span>
          Single-Player FPS
        </div>
        <div className="pointer-events-auto">
          <PWAInstallButton />
        </div>
      </div>

      {/* Main Left-Third Negative-Space Title Lockup */}
      <div className="my-auto max-w-xl py-4">
        {/* Bespoke inline SVG acoustic emblem + title lockup */}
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

        {/* Best Run Metadata (clean unboxed typographic separators) */}
        {bestScore && (
          <div className="mt-4 flex flex-wrap items-center gap-2 font-mono text-xs text-[#b9cad9] tabular-nums hud-text-shadow">
            <span>Best {bestScore.score}</span>
            <span aria-hidden="true">·</span>
            <span>Rank {bestScore.rank}</span>
            <span aria-hidden="true">·</span>
            <span>{bestScore.accuracy}% Acc</span>
            <span aria-hidden="true">·</span>
            <span>
              {Math.floor(bestScore.timeSeconds / 60)}:
              {String(bestScore.timeSeconds % 60).padStart(2, '0')}
            </span>
          </div>
        )}

        {/* Primary & Secondary Actions (<= 3 menu actions) */}
        <div className="pointer-events-auto mt-6 flex flex-wrap items-center gap-3">
          <button
            type="button"
            data-start="true"
            onClick={(e) => {
              e.currentTarget.blur();
              onStart();
            }}
            className="border border-[#fbbf24] bg-[#f59e0b] px-7 py-3 font-display text-sm font-bold tracking-[0.14em] text-[#0e1419] uppercase transition-colors hover:bg-[#fbbf24] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6ee7b7] whitespace-nowrap shrink-0 cursor-pointer"
          >
            Start Mission
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenBriefing();
            }}
            className="border border-[#3a4a59] bg-[#121a22]/90 px-5 py-3 font-display text-sm font-semibold tracking-[0.1em] text-[#dce6f0] uppercase transition-colors hover:border-[#22d3ee] hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
          >
            Briefing
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenSettings();
            }}
            className="border border-[#3a4a59] bg-[#121a22]/90 px-5 py-3 font-display text-sm font-semibold tracking-[0.1em] text-[#dce6f0] uppercase transition-colors hover:border-[#22d3ee] hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
          >
            Settings
          </button>
        </div>
      </div>

      {/* Bottom borderless inline control hint */}
      <div className="flex items-center justify-between text-xs text-[#95a8ba] hud-text-shadow">
        <span className="hidden sm:inline">
          WASD Move · Mouse Aim · Click Fire · R Reload · E Scanner · G Decoy · F Vault · P Pause
        </span>
        <span className="sm:hidden">
          Dual-Thumb Touch · Landscape Recommended
        </span>
      </div>
    </div>
  );
};
