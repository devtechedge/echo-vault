# Changelog

## v2.0.0 - Project Overdrive (Campaign Expansion)

### Added
- **4 Playable Campaign Operations**: `OP-01 Dead Channel`, `OP-02 Floodline` (water drag/splash physics, pump valve drain, electrical junction shock), `OP-03 Black Glass` (holograms, laser gates, Wraith camo, Screamer disruptors, `WARDEN-09` boss), and `OP-04 The Choir` (acoustic cathedral, Overseer comms, `Resonance Guardian` boss, `PURGE` vs `CONTAIN` ending).
- **6 Weapons & 4-Slot Attachments**: Added `Morrow-12 Shotgun`, `Vesper Marksman`, `Hush Compact SMG`, and `Bastion Arc Launcher` alongside `Kestrel Pulse` and `Arc-9 Sidearm`, each supporting `Muzzle`, `Magazine`, `Optic`, and `Core` attachments with trade-offs.
- **Tactical Gadgets**: Added dual equippable gadget slots (`[G]`/`[H]`) supporting `Acoustic Decoy`, `EMP Mine`, `Signal Jammer`, and `Resonance Charge`.
- **Operations Hub**: Added 5-tab overlay (`Operations`, `Armory`, `Loadout`, `Skills`, `Intel`) with 4 difficulty presets, 9-node skill tree, 8 lore intel logs, and a Showcase Unlock toggle.
- **Progression Save v2**: Versioned `echo_vault_profile_v2` `localStorage` persistence with automatic migration from `echo_vault_best_score_v1`.
- **HUD & Controls**: Armor bar, weapon fire mode badge, Boss Health/Phase bar, Screamer distortion overlay, water/jammer/alarm status chips, Weapon Wheel (`[Tab]`), optional minimap toggle, optional dev perf telemetry, split H/V look sensitivity, and expanded mobile TouchControls.
- **Documentation & Tests**: Added `ARCHITECTURE.md`, `CHANGELOG.md`, bumped `public/sw.js` to `echo-vault-v3`, corrected repository references to `github.com/devtechedge/echo-vault`, and expanded `lib/game/simulation.test.ts` to 20 unit tests.
- **Audit Hardening**: Fixed EMP mine and Bastion water-chain kill/score accounting, wired `power_generator` lighting boost, differentiated flooded vs drained electrical hazard surge, dispatched reinforcements on `op3` laser gate breach, added visual spire tinting for `op4` `PURGE`/`CONTAIN` choices, added Screamer disruption impact on Echo Scanner tags, pulsed active laser beam opacity, and corrected per-weapon ADS offsets and switch timing curves.

## v1.0.0 - Dead Channel (Initial Release & Deployment Hardening)

- Single-operation FPS MVP (`op1`), procedural WebGL2 graphics, Web Audio SFX, touch + desktop controls, PWA manifest/icons, service worker (`echo-vault-v2`), CI workflow, `vercel.json`, SEO routes, and error boundaries.
