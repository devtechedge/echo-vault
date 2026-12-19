# Echo Vault: Dead Channel — Project Overdrive

A mobile-first, single-player 3D tactical first-person shooter built with **Next.js 15**, **React 19**, **Strict TypeScript**, **Three.js (WebGL2)**, **Zustand**, and procedural **Web Audio API** — zero external runtime asset downloads during gameplay.

Built for [`github.com/devtechedge/echo-vault`](https://github.com/devtechedge/echo-vault).

## Campaign Operations (4 Playable Missions)

1. **OP-01 · Dead Channel** — Brutalist acoustic facility (`Intake`, `Acoustic Archive`, `Resonance Reactor`). Hack the security terminal to open the weapon cache, restore reactor power, recover 3 Signal Cores, and extract.
2. **OP-02 · Floodline** — Dark industrial flooded coolant complex. Water volumes slow sprint speed and amplify splash acoustics; operate the pump valve to drain water and trigger electrical junctions to shock flooded patrols.
3. **OP-03 · Black Glass** — Obsidian/violet signal-deception lab featuring hologram decoys, laser detection gates with disable switch, camouflaged Wraith hunters, Screamer disruptors, and **Boss 1: `WARDEN-09`**.
4. **OP-04 · The Choir** — Monumental underground acoustic cathedral with Overseer tactical squads, **Boss 2: `Resonance Guardian`**, and a final narrative choice (**PURGE** vs **CONTAIN**).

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

Launch directly into a specific operation via query param: `/?op=op2&autostart=1` (`op1`–`op4`).

## Local Verification

```bash
npm install
npm run typecheck
npm run lint
npm test
npm run build
```

## Documentation

- [`ARCHITECTURE.md`](ARCHITECTURE.md) — Module layout, simulation boundaries, physics/AI/audio design.
- [`CHANGELOG.md`](CHANGELOG.md) — Version history including Project Overdrive expansion.

## GitHub & Vercel Deployment Notes

- Target repository: `https://github.com/devtechedge/echo-vault`
- This workspace includes `.github/workflows/ci.yml`, `vercel.json`, `LICENSE`, `CONTRIBUTING.md`, `SECURITY.md`, `app/robots.ts`, `app/sitemap.ts`, error boundaries, and `public/og-image.png`.
- **Clean static assets**: `/public/assets/aistudio/` reference attachments have been removed so only runtime PWA/SEO assets are served.
- **External actions note**: pushing to GitHub, live Vercel deployment URLs, and physical Android/iOS thermal/FPS benchmarks must be performed outside this sandbox.

## Licensing

Released under the [MIT License](LICENSE). All 3D geometry, procedural PBR textures, SVG graphics, and Web Audio SFX are generated locally in code.
