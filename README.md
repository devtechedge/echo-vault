# Echo Vault: Dead Channel

A flagship mobile-first 3D first-person shooter built with **Next.js 15**, **React 19**, **Strict TypeScript**, **Three.js (WebGL2)**, **Zustand**, and the **Web Audio API**.

Built as a single-player portfolio showcase for `github.com/devtechedge`.

## Concept & Core Mechanics

You infiltrate **Echo Vault**, a brutalist underground acoustic research facility overrun by hostile security machines. Recover three encrypted **Signal Cores** and reach the north extraction elevator.

- **Sound-Reactive Enemy AI**: Gunfire, sprinting, and vaulting emit spatial sound events. Enemies patrol, investigate noises, search, detect, pursue, engage, reposition, stagger, and disintegrate.
- **Echo Scanner (`E`)**: Rechargeable 38m scan wave that tags patrolling machines and highlights Signal Cores through facility walls.
- **Acoustic Decoy (`G`)**: Throwable emitter puck that pings artificial sound events to lure nearby units away from checkpoints or draw the shielded Bulwark off-angle.
- **Three Distinct Enemy Classes**:
  - **Sentinel**: Mid-range security unit firing controlled bursts with telegraph windups and lateral repositioning.
  - **Lurker**: Fast close-range flanker weaving around cover.
  - **Bulwark**: Heavily armored unit with a curved frontal energy shield that deflects direct fire—flank to hit its glowing mint rear capacitor for critical damage.

## Weapons

- **Kestrel Pulse Carbine**: Automatic energy-assisted carbine with holographic reflex sight, ADS zoom, controlled recoil, and moving bolt.
- **Arc-9 Sidearm**: Faster-handling secondary sidearm with higher weak-point multiplier and crisp reciprocating slide.

## Controls

### Mobile / Touch (Recommended: Landscape)
- **Left thumb**: Dynamic virtual joystick (push past 86% upward for sprint lock).
- **Right thumb**: Drag anywhere on the open screen to aim.
- **Dedicated buttons**: Continuous Fire, ADS toggle, Reload, Jump, Crouch, Vault/Core interact, Weapon Switch, Echo Scanner, Acoustic Decoy.
- Supports **Left-Handed layout**, **button scaling**, **aim assist tuning**, optional **gyroscope aiming** with compass wrap-around correction, and **haptic vibration** in Settings.

### Desktop Fallback
- **WASD / Arrow Keys**: Move
- **Shift**: Sprint · **C / Ctrl**: Crouch · **Space**: Jump
- **Mouse**: Aim · **Left Click**: Fire · **Right Click**: Aim Down Sights
- **R**: Reload · **Q / 1 / 2**: Switch Weapon
- **E**: Echo Scanner · **G**: Acoustic Decoy · **F / V**: Vault / Interact
- **M**: Mute · **P / Esc**: Pause

## Architecture & Trade-Offs

Pure simulation logic is decoupled from React and Three.js rendering:

- `lib/game/types.ts` — Shared specs, constants, angle helpers (`wrapAngleDegrees`), and settings/score sanitizers (`sanitizeSettings`, `normalizeBestScore`).
- `lib/game/levelData.ts` — Single-source-of-truth 3-zone level layout (Zone A Intake, Zone B Acoustic Archive, Zone C Resonance Reactor), colliders, waypoints, cores, pickups, and lighting.
- `lib/game/physics.ts` — Deterministic AABB/capsule movement, wall sliding, step-up, coyote time, jump buffering, vault detection, raycasting, and line-of-sight checks. Uses a custom deterministic physics engine instead of Rapier WASM to eliminate WASM bundling overhead and guarantee instant offline PWA startup.
- `lib/game/ai.ts` — Sound-event bus, 9-state enemy FSM, Bulwark shield/weak-point evaluator, and crowd attack token pool.
- `lib/game/mission.ts` — 10-step mission progression state machine, scoring/rank calculator, and validated `localStorage` best score persistence.
- `lib/game/textures.ts`, `models.ts`, `levelBuilder.ts` — 100% procedural PBR `CanvasTexture` materials, composite multi-part weapon/enemy rigs, instanced gantries, light shafts, and animated Resonance Reactor centerpiece.
- `lib/game/audio.ts` — Procedural Web Audio synthesizer gated on active `AudioContext` state + safe haptics wrapper.
- `lib/game/engine.ts` — Isolated WebGL2 loop with `RoomEnvironment` PMREM, software-WebGL pacing (`afterDraw`), dynamic resolution scaling, pooled particles/tracers, hitstop, context-loss callbacks, and full GPU disposal.

## Local Setup & Verification

```bash
npm install
npm run verify   # runs typecheck, eslint, unit tests, and production build
npm run start
```

Individual commands:

```bash
npm run typecheck
npm run lint
npm test
npm run build
```

## GitHub & Vercel Deployment Checklist

This repository ships with `.github/workflows/ci.yml`, `.github/ISSUE_TEMPLATE/bug_report.md`, `.github/pull_request_template.md`, `vercel.json`, `LICENSE`, `CONTRIBUTING.md`, `SECURITY.md`, `app/robots.ts`, `app/sitemap.ts`, `app/not-found.tsx`, `app/error.tsx`, `app/global-error.tsx`, and `public/og-image.png`.

Before pushing to a standalone public GitHub repository (`devtechedge/echo-vault-fps`) and connecting Vercel:

1. **Initialize Git & push**:
   ```bash
   git init
   git add .
   git commit -m "feat: Echo Vault Dead Channel v1.0.0"
   git branch -M main
   git remote add origin https://github.com/devtechedge/echo-vault-fps.git
   git push -u origin main
   ```
2. **Pre-publish cleanup**:
   - Remove `/public/assets/aistudio/` if present so no internal prompt brief is served publicly on Vercel.
   - Optionally prune unused starter packages from `package.json` (`@google/genai`, `@hookform/resolvers`, `class-variance-authority`, `firebase-tools`, `motion`, `@tailwindcss/typography`, `tw-animate-css`) to shrink install time and lockfile size.
3. **Vercel setup**:
   - Import the repo in Vercel (`Framework Preset: Next.js`).
   - Optionally set `APP_URL` to your canonical production domain (otherwise `VERCEL_PROJECT_PRODUCTION_URL` is used automatically for `metadataBase`, `robots.txt`, `sitemap.xml`, and JSON-LD).
   - Enable branch previews and protect `main` with the `CI` workflow check.
4. **Device testing**:
   - Benchmark on physical Android/iOS hardware for thermal throttling, touch ergonomics, gyroscope calibration, and offline PWA installation—automated container checks only cover headless Chromium.

## PWA Installation

Echo Vault includes a web app manifest (`app/manifest.ts`), landscape orientation preference, offline service worker (`public/sw.js`, versioned `echo-vault-v2` with safe cache guards and update activation), and compliant PNG icons (`192x192`, `512x512`, `512x512` maskable, `180x180` Apple touch icon, `1200x630` OG share card). Zero external runtime network requests are made during gameplay.

- **Android / Chrome / Edge**: Tap **Install App** on the title screen.
- **iOS / iPadOS Safari**: Tap **Install on iOS** for Add to Home Screen instructions.

## Assets & Licensing

Released under the [MIT License](LICENSE). All 3D geometry, PBR surface textures, SVG emblems, icons, and Web Audio sound effects are procedurally generated original code with zero third-party asset downloads.
