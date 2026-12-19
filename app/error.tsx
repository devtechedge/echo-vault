'use client';

import React, { useEffect } from 'react';
import Link from 'next/link';

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('Echo Vault runtime error:', error);
  }, [error]);

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-[#0e1419] px-6 text-center text-[#e6edf3]">
      <div className="w-full max-w-md border border-[#4a2b2b] bg-[#131317] p-8">
        <div className="font-mono text-xs uppercase tracking-[0.24em] text-[#f87171]">
          Chamber Fault
        </div>
        <h1 className="mt-2 font-display text-2xl font-bold uppercase tracking-[0.06em] text-[#f2f6fa]">
          Simulation Interrupted
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-[#a8b6c3]">
          An unexpected rendering or runtime error occurred. You can restart the chamber without
          losing your saved settings or best score.
        </p>
        {error.digest && (
          <div className="mt-3 font-mono text-[11px] text-[#7c8e9e]">Ref: {error.digest}</div>
        )}
        <div className="mt-6 flex items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => reset()}
            className="border border-[#fbbf24] bg-[#f59e0b] px-5 py-2.5 font-display text-sm font-bold uppercase tracking-[0.12em] text-[#0e1419] cursor-pointer hover:bg-[#fbbf24]"
          >
            Retry Chamber
          </button>
          <Link
            href="/"
            className="border border-[#3a4a59] bg-[#17212a] px-5 py-2.5 font-display text-sm font-semibold uppercase tracking-[0.1em] text-[#dce6f0] hover:border-[#22d3ee]"
          >
            Title
          </Link>
        </div>
      </div>
    </main>
  );
}
