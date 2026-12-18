# Architecture - Echo Vault: Dead Channel

Echo Vault separates pure, deterministic simulation modules from React UI and Three.js WebGL2 rendering so core mechanics stay testable under `node:test` and frame updates never force full React tree re-renders.

## Module Map

| Path | Responsibility |
| --- | --- |
| `lib/game/types.ts` | Shared types, `ENEMY_SPECS` (8 archetypes incl. 2 bosses), `WEAPON_SPECS` (6 weapons), `DEFAULT_SETTINGS`, angle helpers, and JSON sanitizers (`sanitizeSettings`, `normalizeBestScore`). |
| `lib/game/campaignData.ts` | Metadata for 4 operations, 4 difficulties, attachments, gadgets, 9-node skill tree, 8 intel logs, and `computeEffectiveWeaponStats()`. |
| `lib/game/progression.ts` | Versioned `echo_vault_profile_v2` persistence (migrates `echo_vault_best_score_v1`), unlock rules, bounded skill upgrades, and `applyMissionRewards()`. |
| `lib/game/levelData.ts` | Single-source-of-truth geometry builder `buildLevelData(opId)` producing colliders, waypoints, cores, pickups, `interactables`, `waterVolumes`, `laserGates`, and `holograms` for `op1`–`op4`. |
| `lib/game/physics.ts` | Deterministic AABB/capsule movement, wall sliding, step-up, coyote time, jump buffering, vault detection, raycasting, and LOS checks. |
| `lib/game/ai.ts` | Frequency-aware acoustic bus, material/water attenuation (`computeAcousticAttenuation`), hit-region/armor/EMP damage evaluation, squad attack token pool, Wraith camo, Screamer disruption, Overseer reinforcement calls (blocked by Signal Jammer), and 3-phase boss state transitions. |
| `lib/game/mission.ts` | Operation-aware mission progress snapshot, scoring/rank formula, reward calculation, and legacy best-score storage helpers. |
| `lib/game/textures.ts` | Procedural PBR `CanvasTexture` material library (`concrete`, `steel`, `baffle`, `waterWall`, `obsidian`, `cathedral`, `waterSurface`, emissives, laser) with disposal registry. |
| `lib/game/models.ts` | Composite procedural 3D rigs for all 6 weapons (with suppressor toggle), all 8 enemy archetypes, interactables, holograms, pickups, and deployed gadgets. |
| `lib/game/levelBuilder.ts` | Dynamically builds operation geometry, doors, water planes, laser gates, holograms, interactables, and op-specific centerpieces. |
| `lib/game/audio.ts` | Procedural Web Audio synthesizer (`StereoPannerNode` directional cues, water footsteps, suppressed shots, EMP shocks, Screamer pulse, boss phase sting) + safe haptics. |
| `lib/game/engine.ts` | Isolated WebGL2 loop with `RoomEnvironment` PMREM, software-WebGL pacing, dynamic resolution scaling, pooled particles/tracers, context-loss handling, and full GPU disposal. |
| `lib/game/store.ts` | Zustand bridge storing HUD snapshots, settings, profile, Operations Hub state, and Weapon Wheel toggle. |
| `components/*` | Thin React overlays: `TitleOverlay`, `OperationsHub`, `HudOverlay`, `TouchControls`, `Modals`, and `EchoVaultGame`. |
| `public/sw.js` | Offline-first service worker (`echo-vault-v3`) with safe cache guards and update activation. |

## Design Trade-Offs

- **Custom deterministic physics over WASM physics**: avoids multi-megabyte WASM payloads and keeps initial PWA load fast and offline-reliable.
- **Procedural 3D geometry & CanvasTextures**: eliminates external runtime CDN requests while giving each of the 4 operations a distinct palette and material identity.
- **Decoupled canvas container**: `EchoVaultEngine` mounts inside a sibling div and pushes throttled `HudSnapshot` objects into Zustand so React never touches per-frame rendering.
