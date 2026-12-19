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
- **Left thumb**: Dynamic virtual joystick (push past 86% upward to sprint).
- **Right thumb**: Drag anywhere on the open screen to aim.
- **Dedicated buttons**: Continuous Fire, ADS toggle, Reload, Jump, Crouch, Vault/Core interact, Weapon Switch, Echo Scanner, Acoustic Decoy.
- Supports **Left-Handed layout**, **button scaling**, **aim assist tuning**, optional **gyroscope aiming**, and **haptic vibration** in Settings.

### Desktop Fallback
- **WASD / Arrow Keys**: Move
- **Shift**: Sprint · **C / Ctrl**: Crouch · **Space**: Jump
- **Mouse**: Aim · **Left Click**: Fire · **Right Click**: Aim Down Sights
- **R**: Reload · **Q / 1 / 2**: Switch Weapon
- **E**: Echo Scanner · **G**: Acoustic Decoy · **F / V**: Vault / Interact
- **M**: Mute · **P / Esc**: Pause

## Architecture

Pure simulation logic is decoupled from React and Three.js rendering:

- `lib/game/types.ts` — Shared immutable specs, constants, and math utilities.
- `lib/game/levelData.ts` — Single-source-of-truth 3-zone level layout (Zone A Intake, Zone B Acoustic Archive, Zone C Resonance Reactor), colliders, waypoints, cores, pickups, and lighting.
- `lib/game/physics.ts` — Deterministic AABB/capsule movement, wall sliding, step-up, coyote time, jump buffering, vault detection, raycasting, and line-of-sight checks.
- `lib/game/ai.ts` — Sound-event bus, 9-state enemy FSM, Bulwark shield/weak-point evaluator, and crowd attack token pool.
- `lib/game/mission.ts` — 10-step mission progression state machine, scoring/rank calculator, and `localStorage` best score persistence.
- `lib/game/textures.ts` & `lib/game/models.ts` & `lib/game/levelBuilder.ts` — 100% procedural PBR `CanvasTexture` materials, composite multi-part weapon/enemy rigs, instanced gantries, light shafts, and animated Resonance Reactor centerpiece.
- `lib/game/audio.ts` — Procedural Web Audio synthesizer and safe haptics wrapper.
- `lib/game/engine.ts` — Isolated WebGL2 loop with `RoomEnvironment` PMREM, software-WebGL pacing (`afterDraw`), dynamic resolution scaling, pooled particles/tracers, and hitstop.

## Local Setup & Testing

```bash
npm install
npx --yes tsx --test lib/game/simulation.test.ts
npm run build
npm run start
```

## PWA Installation

Echo Vault includes a web app manifest (`app/manifest.ts`), landscape orientation preference, offline service worker (`public/sw.js`), and compliant PNG icons (`192x192`, `512x512`, `512x512` maskable, `180x180` Apple touch icon). Zero external runtime network requests are made during gameplay.

- **Android / Chrome / Edge**: Tap **Install App** on the title screen.
- **iOS Safari**: Tap **Install on iOS** for Add to Home Screen instructions.

## Assets & Licensing

All 3D geometry, PBR surface textures, SVG emblems, icons, and Web Audio sound effects are procedurally generated original code with zero third-party asset downloads.
