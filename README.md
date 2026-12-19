# Echo Vault: Dead Channel

A mobile-first, single-player 3D tactical first-person shooter built with **Next.js 15**, **React 19**, **Strict TypeScript**, **Three.js (WebGL2)**, **Zustand**, and procedural **Web Audio API** - zero external runtime asset downloads during gameplay. Installable as a PWA.

[![Live Demo](https://img.shields.io/badge/Live%20Demo-echo--vault--xi.vercel.app-22c55e?style=flat-square&logo=vercel&logoColor=white)](https://echo-vault-xi.vercel.app)
[![CI](https://img.shields.io/github/actions/workflow/status/devtechedge/echo-vault/ci.yml?branch=main&style=flat-square&label=CI)](https://github.com/devtechedge/echo-vault/actions)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg?style=flat-square)](LICENSE)

## Live Demo

Play it now: **https://echo-vault-xi.vercel.app**

> Status: the game runs fully client-side. Your profile saves to local storage in your browser, so progress stays on your device. Best experienced on a phone in landscape, or on desktop with a mouse and keyboard.

## Screenshots

![Title screen](docs/screenshots/01-title.png)
![Operations Hub](docs/screenshots/02-operations-hub.png)
![Combat](docs/screenshots/03-combat.png)
![Loadout](docs/screenshots/04-loadout.png)

## Campaign Operations (4 Playable Missions)

1. **OP-01 · Dead Channel** - Brutalist acoustic facility (`Intake`, `Acoustic Archive`, `Resonance Reactor`). Hack the security terminal to open the weapon cache, restore reactor power, recover 3 Signal Cores, and extract.
2. **OP-02 · Floodline** - Dark industrial flooded coolant complex. Water volumes slow sprint speed and amplify splash acoustics; operate the pump valve to drain water and trigger electrical junctions to shock flooded patrols.
3. **OP-03 · Black Glass** - Obsidian/violet signal-deception lab featuring hologram decoys, laser detection gates with disable switch, camouflaged Wraith hunters, Screamer disruptors, and **Boss 1: `WARDEN-09`**.
4. **OP-04 · The Choir** - Monumental underground acoustic cathedral with Overseer tactical squads, **Boss 2: `Resonance Guardian`**, and a final narrative choice (**PURGE** vs **CONTAIN**).

## Arsenal, Attachments & Gadgets

- **6 Weapons**:
  - `Kestrel Pulse` (Auto Carbine) · `Arc-9 Sidearm` (High-Crit Semi) · `Morrow-12 Shotgun` (6-Pellet Breach)
  - `Vesper Marksman` (Rail DMR) · `Hush Compact SMG` (Stealth/Mobility) · `Bastion Arc Launcher` (EMP Chain / Shield Strip)
- **4-Slot Attachment Customization**: `Muzzle`, `Magazine`, `Optic`, and `Core` attachments with real stat trade-offs (`computeEffectiveWeaponStats`).
- **Tactical Tools**: Echo Scanner (`[E]`) plus 2 equippable gadget slots (`[G]` / `[H]`) chosen from **Acoustic Decoy**, **EMP Mine**, **Signal Jammer** (blocks Overseer comms/reinforcements), and **Resonance Charge**.

## Progression & Operations Hub

- Persistent versioned `localStorage` save (`echo_vault_profile_v2`, auto-migrating legacy `echo_vault_best_score_v1`).
- **Operations Hub** with 5 tabs: `Operations`, `Armory`, `Loadout`, `Skills` (3-branch, 9-node bounded tree), and `Intel` (8 lore logs).
- **4 Difficulty Presets**: `Recon`, `Standard`, `Veteran`, `Nightmare`.
- **Showcase Unlock Toggle** inside the Hub for instant previewing of all operations, weapons, attachments, and gadgets.

## Controls

### Touch / Mobile (Landscape Recommended)
- **Left thumb**: Dynamic virtual joystick (push upward past 86% to sprint-lock).
- **Right thumb**: Drag anywhere to aim.
- **Action buttons**: Fire, ADS, Reload, Jump, Crouch, `USE`/`VLT` context action, Echo Scanner, Gadget 1 & 2, Weapon Wheel, Weapon Switch.
- Split **horizontal & vertical sensitivity**, left-handed mirror, button scale, optional gyroscope aim, and haptics in Settings.

### Desktop
- **WASD / Arrows**: Move · **Shift**: Sprint · **C**: Crouch · **Space**: Jump
- **Mouse**: Aim · **Left Click**: Fire · **Right Click**: ADS
- **R**: Reload · **Q / 1 / 2**: Switch · **Tab**: Weapon Wheel
- **E**: Echo Scanner · **G / H**: Gadgets 1 & 2 · **F / V**: Interact / Vault
- **M**: Mute · **P / Esc**: Pause

Launch directly into a specific operation via query param: `/?op=op2&autostart=1` (`op1`-`op4`).

## Local Verification

```bash
bun install
bun run typecheck
bun run lint
bun test lib/game/simulation.test.ts
bun run test:e2e
bun run build
```

## Documentation

- [`ARCHITECTURE.md`](ARCHITECTURE.md) - Module layout, simulation boundaries, physics/AI/audio design.
- [`CHANGELOG.md`](CHANGELOG.md) - Version history including Project Overdrive expansion.

## License

Released under the [MIT License](LICENSE). All 3D geometry, procedural PBR textures, SVG graphics, and Web Audio SFX are generated locally in code.
