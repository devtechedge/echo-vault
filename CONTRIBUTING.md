# Contributing to Echo Vault: Dead Channel

Thanks for your interest in improving Echo Vault!

## Development Workflow

1. Install dependencies:
   ```bash
   npm install
   ```
2. Run the development server:
   ```bash
   npm run dev
   ```
3. Before opening a pull request, run the full verification suite:
   ```bash
   npm run verify
   ```
   This runs `tsc --noEmit`, ESLint, the `node:test` simulation suite, and `next build`.

## Architecture Boundaries

- Pure simulation logic belongs in `lib/game/` (`types.ts`, `physics.ts`, `ai.ts`, `mission.ts`, `levelData.ts`) with zero React or DOM imports so it stays unit-testable.
- React UI lives in `components/` and communicates with `EchoVaultEngine` via narrow callbacks and throttled `HudSnapshot` updates.
- Never download third-party runtime assets or call external APIs during gameplay - keep the PWA 100% self-contained and offline-capable.
- Always test both desktop (`1440x900`) and landscape mobile (`844x390`) layouts when changing HUD or touch controls.

## Pull Requests

- Keep changes focused and include unit tests for any simulation, physics, AI, or persistence changes.
- Verify CI passes before requesting review.
