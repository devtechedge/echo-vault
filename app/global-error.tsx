'use client';

import React from 'react';

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="en">
      <body className="flex min-h-screen items-center justify-center bg-[#0e1419] px-6 text-center text-[#e6edf3] font-sans">
        <div className="w-full max-w-md border border-[#4a2b2b] bg-[#131317] p-8">
          <div className="font-mono text-xs uppercase tracking-[0.24em] text-[#f87171]">
            Critical Fault
          </div>
          <h1 className="mt-2 text-2xl font-bold uppercase tracking-wider text-[#f2f6fa]">
            Echo Vault Unavailable
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-[#a8b6c3]">
            The application encountered a fatal shell error. Reload the session to recover.
          </p>
          <button
            type="button"
            onClick={() => reset()}
            className="mt-6 border border-[#fbbf24] bg-[#f59e0b] px-6 py-2.5 text-sm font-bold uppercase tracking-widest text-[#0e1419] cursor-pointer"
          >
            Reload Session
          </button>
        </div>
      </body>
    </html>
  );
}
