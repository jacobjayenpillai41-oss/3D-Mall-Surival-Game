<div align="center">

<img src="public/og-preview.png" alt="Atrium 7 — 3D Tactical Mall Survival Game" width="100%" />

# ATRIUM 7 — 3D Tactical Mall Survival

**Survive 7 Days · 3 Open-Atrium Floors · 30 Escalating Stores · 7 Squad Archetypes · Autonomous Quad AI**

[![React 19](https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react&logoColor=black)](https://react.dev/)
[![Three.js / R3F](https://img.shields.io/badge/Three.js%20%2F%20R3F-v9-000000?style=flat-square&logo=threedotjs&logoColor=white)](https://r3f.docs.pmnd.rs/)
[![TypeScript](https://img.shields.io/badge/TypeScript-Strict-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![License: MIT](https://img.shields.io/badge/License-MIT-F59E0B?style=flat-square)](./LICENSE)

<br />

**[▶ Play Live on Google AI Studio](https://atrium-7-3d-mall-survival.ai.studio)** &nbsp;·&nbsp; **[🌐 Play on GitHub Pages](https://jacobjayenpillai41-oss.github.io/3D-Mall-Surival-Game/)**

**Creator:** **[YouTube @jacobpillai](https://www.youtube.com/@jacobpillai)** &nbsp;·&nbsp; **[GitHub Repository](https://github.com/jacobjayenpillai41-oss/3D-Mall-Surival-Game)**

</div>

---

## 1. Executive Overview & Core Design Philosophy

**Atrium 7** is a free, zero-install 3D browser tactical survival game built with React, Three.js / React Three Fiber, Zustand, and Web Audio synthesis. Inspired by 7-day survival challenges, you command a 4-member **Quad** trapped inside a towering three-story shopping mall across a **7-day survival and extraction cycle**. Scavenge 30 uniquely stocked stores, manage hunger, noise, weight, and field crafting, recruit roaming survivors into your squad, and hold the **Floor 1 Central Atrium Extraction Zone** on Day 7 to escape.

### Core Design Pillars

1. **Predictable Speed, Escalating Lethality (The 10-Hit to 3-Hit Ladder):**
   Every single Store Guardian across all 30 stores moves at the **exact same slow walk speed (`2.65 m/s`)**. High-tier guardians never feel cheaply fast or jittery; instead, difficulty scales strictly through **physical scale (`0.6x` → `2.6x`), HP (`45` → `380`), lethality (`10` → `34` damage per hit, shrinking player survivability from 10 hits down to 3 hits), slower turn inertia, and telegraphed AoE slam attacks (Tier 3–4)**. This rewards disciplined kiting, door framing, noisemaker lures, and coordinated Quad crossfire.
2. **Vertical Open-Atrium Sightlines & Kiting:**
   The 90m × 54m mall wraps three stacked walkways around a soaring 24.5m open skylight atrium connected by four parallel, non-overlapping walkable escalators (West & East ends). Players can spot threats across balconies, reposition vertically between floors to break pressure, clear Bed Stores for safe overnight rest, and plan routes to Floor 1's Day 7 Extraction Zone.
3. **100+ FPS Browser-First Architecture:**
   Built from the ground up to sustain smooth desktop frame rates even inside browser iframes without external texture downloads, using procedural baked lighting, shared module-level geometry/materials, floor-based AI sleep culling, and zero-blur live gameplay HUD overlays.

---

## Screenshots

| Archetype Select & Start Screen | 3-Floor Open Atrium & Tactical Radar |
| :---: | :---: |
| <img src="public/screenshots/Intro_game.jpg" alt="Atrium 7 Start Screen" width="100%" /> | <img src="public/screenshots/map_location.jpg" alt="Central Atrium Gameplay" width="100%" /> |

| 3-Column Inventory & Field Crafting | Nighttime Emergency Lighting & Escalators |
| :---: | :---: |
| <img src="public/screenshots/inventory_screen.jpg" alt="Inventory and Field Crafting Modal" width="100%" /> | <img src="public/screenshots/nighttime.jpg" alt="Nighttime Mezzanine Walkway" width="100%" /> |

---

## 2. Game Systems Breakdown

### 3-Floor / 30-Store Architecture

Each floor spans 10 color-coded stores (5 North, 5 South) connected by parallel walkable escalator lanes (`F1 ↔ F2` North lane, `F2 ↔ F3` South lane) so upper and lower traffic never clips or blocks.

| Floor | Elevation | Store Count | Notable Stores & Tier Escalation | Bed Rest Store | Medical / Revive Kit Vault |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Floor 1** | `y = 0.0m` | 10 Stores | Clothing, Toy, Bookstore, Electronics, Hardware → Sporting Goods, Security Office, Food Court (`Tier 1–4`, 10–34 dmg) | **Mattress Store** (F1 South) | **Pharmacy** (F1 South, Tier 4, 350 HP — drops Revive Kit) |
| **Floor 2** | `y = 7.5m` | 10 Stores | Arcade, Bakery & Cafe, Optical, Home Goods → Outdoor & Camping, Tech Lab, Tailor & Gear, Bistro Food Deck (`Tier 1–4`, 11–28 dmg) | **Furniture Showroom** (F2 North) | **Urgent Care Clinic** (F2 South, Tier 4, 305 HP — drops Revive Kit) |
| **Floor 3** | `y = 15.0m` | 10 Stores | Gift Gallery, Vinyl & Media, Coffee Roastery, Hardware Depot → Gym & Supplements, Security Command, Mega Food Hall, Tactical Surplus (`Tier 1–4`, 12–34 dmg) | **Lounge Furniture** (F3 North) | **Main Pharmacy Vault** (F3 South, Tier 4, 380 HP — drops **2 Revive Kits**) |

- **Safe Overnight Rest:** Clear the guardian inside any floor's Bed Store (`Mattress Store`, `Furniture Showroom`, or `Lounge Furniture`) to unlock overnight sleep after sunset (`[E]`). End-of-Day transitions automatically distribute available Food to hungry squadmates and Bandages to injured squadmates.
- **Pharmacy-Exclusive Revive Kits:** Downed Core Quad members require a **Revive Kit** looted from medical vaults to revive (`[E]`), creating high-stakes raids whenever your team takes heavy losses.

### 7 Squad Archetypes & Team Synergy

Pick 1 of 7 distinct archetypes on the Start Screen. Three autonomous AI Core teammates automatically deploy alongside you with unpicked roles (**always guaranteeing a Medic** if you did not pick Medic), all starting with Crowbars.

| Archetype | Bot Name | Role Tag | Max HP | Pack Slots | Revive Time | Signature Perks & Team Synergy |
| :--- | :--- | :--- | :---: | :---: | :---: | :--- |
| **Runner / Bait** | Dash | Mobility & Aggro | 100 | 12 | 4.0s | `+25%` sprint speed & stamina regen · `2x` gunfire aggro · **`[X]` Taunt Shout** pulls nearby brutes away from cover |
| **Heavy** | Tank | Bruiser & Hauler | 150 | 12 | 4.0s | `+50%` Max HP · `+35%` melee & AK Rifle damage · Halves heavy-melee weight penalties · **`0%` slowdown while dragging downed allies** |
| **Medic** | Sam | Field Support | 100 | 12 | 2.0s | Starts with `+3` Bandages · **2s Pharmacy Revives restoring 100% HP** · Passive HP regen aura (`2.8 HP/s`) for nearby healthy allies |
| **Scavenger** | Kip | Loot & Stealth | 100 | **36** | 4.0s | **36-slot Backpack (3x default capacity)** · `+50%` ammo & food per shelf · `+25%` Suppressed Scoped AR damage |
| **Marksman** | Vex | Precision & Recon | 100 | 12 | 4.0s | `+35%` ranged damage · `+30%` faster reloads · `-20%` weapon noise radius · Reveals floating Guardian HP/threat intel |
| **Quartermaster** | Jude | Logistics & Ammo | 110 | 16 | 4.0s | `25%` chance to save ammo on shots · **`-25%` team-wide hunger drain** · `+30%` bonus ammo from Guardian supply drops |
| **Diplomat** | Sora | Recruiter & Leader | 100 | 12 | 4.0s | **`100%` pacification chance** on hostile/wary survivors · Only **1 gift** needed to recruit · Recruits gain `+40` Max HP & `+30%` damage |

### Autonomous Quad AI, Waypoint Routing & Recruitable Survivors

- **Two AI Intelligence Modes (`DUMB` vs `SMART`):** Switchable anytime in `[P]` Settings. In `SMART` mode, bots proactively loot unsearched shelves, flank threats, execute autonomous drag-to-cover and Pharmacy revives when a teammate or player goes down, and route cleanly across the floor.
- **Per-Floor Waypoint Navigation Graph (`mallNavGraph.ts`):** Procedural 2D graph per floor (~35–40 nodes: walkway loops, escalator landings, store doorway thresholds, and clear interior aisles) routed via lightweight BFS/A* so squadmates, recruits, and fleeing thieves walk cleanly through doorways instead of hugging walls.
- **Live Squad Orders (`[4–7]`):** Instantly command the Quad and Recruits between **`[4] FOLLOW`**, **`[5] FOCUS`**, **`[6] LOOT`**, and **`[7] HOLD / RESCUE`**.
- **Unlimited Recruitable Atrium Survivors (`[T]`):** Encounter Friendly, Wary, Thief, and Hostile roamers. Gift supplies or pacify hostile/wary survivors (`80%` base chance, `100%` with Diplomat; cornered fleeing thieves have a `75%` fight-back check). Recruits join permanently with **permadeath** and roll 1 of 4 support perks:
  - **Forager:** Periodically scavenges `+1 Food` or `+8` loose ammo.
  - **Brawler:** `+35` Max HP and heavy melee knockback.
  - **Spotter:** `+10%` ranged damage aura for nearby teammates.
  - **Field Nurse:** Periodically tosses bandages to heal injured squadmates.
- **Downed, Drag & Revive Loop:** Core squadmates and the player enter a bleed-out Downed state rather than dying instantly. Press **`[G]`** to drag a downed ally behind cover (zero movement penalty for Heavy) and **`[E]`** to channel a Pharmacy Revive Kit.

### Combat, Weight, Aggro, Field Crafting & Day 7 Extraction

- **Arsenal & Weight Penalties:** Melee weapons (`Crowbar`, `Baseball Bat`, `Fire Axe`, `Sledgehammer`) and firearms (`Toy Blaster`, `9mm Pistol`, `.45 Tactical`, `AK Rifle`, `Suppressed Scoped AR`). Heavy melee weapons trade swing speed and movement speed for devastating stagger/damage; automatic Crowbar fallback keeps ammo-dry bots fighting.
- **Noise & Damage Aggro:** Unsuppressed gunfire radiates noise rings that alert nearby roamers and wake adjacent store guardians. Suppressed AR shots and Marksman's `-20%` noise perk let squads clear rooms quietly.
- **Field Crafting (`[Tab]` / `[I]`):** Shelves and defeated mall enemies drop stackable **Cloth** and **Scrap** (stored cleanly without consuming weapon slots) used across 4 instant recipes:
  - **Field Bandage** (`2 Cloth`) → `+1 Bandage`
  - **Trauma Medkit** (`3 Cloth + 2 Scrap`) → `+1 Medkit` (`+75 HP`; `[Q]` smart-heal auto-uses a Medkit under 45 HP or when out of bandages)
  - **Noisemaker Lure** (`2 Scrap + 1 Cloth`) → `+1 Lure` (**`[C]`** throws a blinking acoustic decoy that beeps for 6 seconds, pulling nearby guardians and roamers away from your Quad)
  - **Reinforced Melee `[MK-II]`** (`4 Scrap`) → Permanently upgrades the currently equipped melee weapon by `+25%` damage (once per weapon)
- **Day 7 Floor 1 Extraction:** At dawn on Day 7, the **Main Entrance Extraction Zone** activates at the center of Floor 1 (`(0, 0)`, 5.5m emerald beacon perimeter). Entering initiates a **15-second extraction hold** that alerts nearby Floor 1 roamers to converge. Stepping outside pauses and slowly decays progress (`-2.5s/s`) until you re-enter; reaching 15s triggers **Extraction Complete**.

---

## 3. Complete Controls Reference

| Keybind | Action |
| :--- | :--- |
| **`W` `A` `S` `D`** | Move across atrium walkways, stores, and parallel escalators |
| **`Shift`** | Sprint (drains stamina; boosted +25% on Runner / Bait) |
| **`Space`** | Jump |
| **`Left Click (LMB)`** | Primary Melee Swing / Fire Weapon |
| **`Right Click (RMB)`** | Aim Down Sights (ADS) / Free-Look Camera Drag when cursor unlocked |
| **`1` `2` `3`** | Switch Hotbar Weapon Slots (or Mouse Wheel) |
| **`4` `5` `6` `7`** | Squad Orders: `[4]` Follow · `[5]` Focus · `[6]` Loot · `[7]` Hold / Rescue |
| **`E`** | Loot Shelf / Pick Up Drop / Rest at Bed Store / Channel Pharmacy Revive |
| **`R`** | Reload Current Firearm |
| **`F`** | Eat Food Ration (restores Hunger & minor HP) |
| **`Q`** | Smart Heal (uses Bandage; auto-uses Trauma Medkit under 45 HP or when out of bandages) |
| **`G`** | Drag / Release Downed Core Squadmate to Cover |
| **`T`** | Open Ally Gear Sharing or Survivor Diplomacy / Recruitment Menu |
| **`X`** | Runner Archetype Taunt Shout (pulls nearby brutes) |
| **`C`** | Throw Crafted Noisemaker Lure along aim vector (6s distraction decoy) |
| **`V`** | Toggle First-Person (1ST) / Third-Person (3RD) Camera |
| **`Tab` or `I`** | Open 3-Column Tactical Inventory & Field Crafting Modal |
| **`M`** | Open Full-Screen Interactive Tactical Mall Map (Floor 1 / 2 / 3 switcher) |
| **`H`** | Toggle Controls Help Reference |
| **`P` or `~`** | Open Pause & Tactical Settings Menu (Graphics, Audio, Sensitivity, AI, Sandbox toggle) |
| **`Esc`** | Release Pointer Lock / Close Active Modal |

---

## 4. Technical Architecture & Performance Engineering

### Tech Stack

| Layer | Technology | Purpose |
| :--- | :--- | :--- |
| **UI & Rendering** | React 19 + Vite 8 + TypeScript | Fast SPA shell, modular HUD overlays, strict type safety |
| **3D Engine** | Three.js + React Three Fiber v9 + Drei v10 | WebGL scene graph, custom procedural low-poly rigs, camera rigs |
| **State Management** | Zustand v5 | Decoupled gameplay state, inventory/crafting, persisted settings |
| **Styling** | Tailwind CSS v4 | Tactical Dark Glass design system (`Barlow Condensed`, `Plus Jakarta Sans`, `JetBrains Mono`) |
| **Audio** | Native Web Audio API (`src/audio/sfx.ts`) | Zero-asset procedural synthesis (gunshots, melee swings, footsteps, lures, sirens, extraction pulses) |

### Project Structure

```text
src/
├── audio/
│   └── sfx.ts                    # Procedural Web Audio synthesizer + master gain/mute control
├── components/
│   ├── AllyGearModal.tsx         # Quad weapon/ammo transfer & loadout inspection
│   ├── DebriefModal.tsx          # End-of-Day, Day 7 Victory & Overrun debrief summary
│   ├── FloorMinimap.tsx          # Zero-blur 15 FPS top-right tactical radar canvas
│   ├── GameHUD.tsx               # Live HUD, Stage 2 prompts, off-screen ally arrows & escalator tags
│   ├── GameModals.tsx            # Start Screen archetype selector & creator footer
│   ├── InventoryModal.tsx        # 3-Column frosted glass backpack, Quick-Give & Field Crafting
│   ├── SettingsPauseModal.tsx    # Pause/Settings modal (Graphics, Audio, Controls, Sandbox toggle)
│   ├── SurvivorDialogModal.tsx   # Roamer diplomacy, gifting, pacification & recruitment
│   ├── TacticalMapModal.tsx      # Full-screen [M] architectural floor blueprint overlay
│   └── radarRenderer.ts          # Shared high-DPI 2D canvas renderer for minimap & [M] map
├── data/
│   ├── archetypes.ts             # 7 Squad Archetypes & 4 Recruit Perks definitions
│   ├── mallLayout.ts             # 3-floor / 30-store coordinates, escalators, shelves & AABBs
│   ├── mallNavGraph.ts           # Per-floor procedural 2D waypoint graph & BFS/A* router
│   └── weapons.ts                # Weapon stats, weight modifiers & [MK-II] upgrade helpers
├── meshes/
│   ├── EnemyMesh.tsx             # Tier 1–4 Store Guardian rigs & telegraphed slam rings
│   ├── FirstPersonViewmodel.tsx  # Animated 1st-person weapon viewmodel
│   ├── PlayerMesh.tsx            # Articulated 3rd-person player rig
│   ├── RoamerMesh.tsx            # Survivor, Thief, Zombie & Rat character meshes
│   ├── SquadmateMesh.tsx         # Core Quad & Recruit rigs with role colors & downed poses
│   ├── WeaponMesh.tsx            # Modular low-poly melee & firearm geometry
│   ├── bakedLighting.ts          # Procedural non-realtime AO & static shadow decal textures
│   └── sharedAssets.ts           # Cached module-level geometries & materials
├── scene/
│   ├── MallEnvironment.tsx       # 3-floor mall architecture, skylights, storefronts & beacons
│   ├── MallWorld.tsx             # Core useFrame simulation loop, combat, AI, lures & extraction
│   ├── softwareGl.ts             # WebGL capability detection & safe fallback handling
│   └── worldTelemetry.ts         # Zero-allocation mutable ref bridge (3D loop -> 2D radar/HUD)
└── store/
    └── useGameStore.ts           # Zustand global game state, crafting, debriefs & localStorage settings
```

### Performance Engineering Highlights

- **Shared Module-Level Geometries & Materials (`sharedAssets.ts`):** Weapons, limbs, crates, and architectural segments reuse cached `BufferGeometry` and `MeshStandardMaterial` instances to minimize GPU draw-call overhead and GC pauses.
- **Procedural Baked Lighting (`bakedLighting.ts`) & Static Shadow Decals:** Real-time shadow maps are disabled (`shadows={false}`) in favor of procedural contact shadow decals and directional ambient fill, eliminating expensive per-frame shadow-pass redraws.
- **Static Antialiased WebGL Context:** The `<Canvas>` `gl` configuration stays immutable (`antialias: true, powerPreference: 'high-performance'`), allowing instant live switching between `POTATO`, `BALANCED`, and `NORMAL` DPR/FX presets with zero WebGL context loss.
- **Floor-Based AI Sleep Culling & Staggered Scans:** Store guardians and roamers on inactive floors enter lightweight sleep intervals, while active-floor AI staggers target/loot rescans across frames and caches short waypoint paths (`0.4s` cadence).
- **Zero-DOM-Churn Live HUD & 15 FPS Radar:** Mutable `WORLD_TELEMETRY` refs feed the 15 FPS HTML5 `<canvas>` radar and 20 Hz projected edge overlays without triggering React reconciliation inside `useFrame`. No nested React DOM roots are mounted inside `<Canvas>`, and live HUD panels omit `backdrop-filter: blur()` so 3D frame rate remains locked above 100 FPS.

---

## 5. Local Setup, Development & Roadmap

### Running Locally

```bash
# 1. Clone the repository
git clone https://github.com/jacobjayenpillai41-oss/3D-Mall-Surival-Game.git
cd 3D-Mall-Surival-Game

# 2. Install dependencies
npm install

# 3. Start the Vite development server (http://localhost:3000)
npm run dev
```

### Type Checking & Production Build

```bash
# Run strict TypeScript type checks
npm run lint

# Build production bundle to dist/ (compatible with relative hosting & GitHub Pages)
npm run build
```

### Roadmap

- **Codebase Modularization:** Split `MallWorld.tsx` simulation subsystems (combat, AI brain, extraction, loot/lure physics) into dedicated pure TypeScript modules for easier community modding.
- **Custom `.glb` Asset Pipeline:** Add optional glTF/GLB drop-in support for custom character rigs, store props, and weapon models while preserving the instant-load procedural fallback.
- **4-Player Online Quads Multiplayer:** Introduce WebSocket / WebRTC co-op lobbies so four friends can drop into the 3-floor mall together as a real human Quad.

---

## 6. Credits & License

**Created by [jacobpillai](https://www.youtube.com/@jacobpillai)** — follow development logs and showcases on **[YouTube @jacobpillai](https://www.youtube.com/@jacobpillai)** and **[GitHub](https://github.com/jacobjayenpillai41-oss/3D-Mall-Surival-Game)**.

Released under the **[MIT License](./LICENSE)** (`Copyright (c) 2026 jacobpillai`). You are welcome to fork, modify, learn from, and build upon Atrium 7 freely with attribution preserved.
