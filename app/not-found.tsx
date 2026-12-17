import Link from 'next/link';

export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-[#0e1419] px-6 text-center text-[#e6edf3]">
      <div className="w-full max-w-md border border-[#2f404f] bg-[#10171e] p-8">
        <div className="font-mono text-xs uppercase tracking-[0.26em] text-[#f59e0b]">
          Signal 404 · Sector Offline
        </div>
        <h1 className="mt-2 font-display text-3xl font-bold uppercase tracking-[0.06em] text-[#f2f6fa]">
          Chamber Not Found
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-[#9fb2c4]">
          The corridor you requested does not exist in Echo Vault. Return to the Intake Atrium to
          resume the mission.
        </p>
        <Link
          href="/"
          className="mt-6 inline-block border border-[#fbbf24] bg-[#f59e0b] px-6 py-2.5 font-display text-sm font-bold uppercase tracking-[0.12em] text-[#0e1419] transition-colors hover:bg-[#fbbf24]"
        >
          Return to Vault
        </Link>
      </div>
    </main>
  );
}
