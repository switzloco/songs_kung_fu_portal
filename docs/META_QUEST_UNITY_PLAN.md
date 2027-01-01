# Meta Quest 3 / 3S Unity C# Porting Plan (`REDLINE`-Aligned)

This document maps **Song's Kung Fu Portal** (`songs_kung_fu_portal`, PC + WebXR prototype) into a native **Meta Quest 3 / 3S Unity 6 (OpenXR)** build following the exact architecture and asset pipeline used in **`REDLINE`**.

---

## 1. Pure Logic Port (1:1 TypeScript → C#, Zero `UnityEngine` Dependencies)

Keep gameplay rules, lesson pacing, Mandarin SRS, and weapon stats in pure C# classes inside `Unity/Assets/Scripts/Logic/` so every rule stays unit-testable with **NUnit EditMode tests** (just like `bun test` on PC):

| PC Web Prototype (`src/logic/`) | Unity Quest (`Assets/Scripts/Logic/`) | Notes |
| --- | --- | --- |
| `CombatRules.ts` | `CombatRules.cs` | Lane math (`-1 / 0 / +1`), shield-break & stagger damage, dodge/squat outcomes, rank calc |
| `EpisodeCatalog.ts` | `EpisodeCatalog.cs` | Exact 5:00 (`300s`) phase timeline, wave cadence, warmup board break, Boss Xing-Ba |
| `WeaponCatalog.ts` | `WeaponCatalog.cs` | `broadsword` (`刀`, Lvl 1 active), `fan` (`扇`, Lvl 2 locked), `staff` (`棍`, Lvl 3 locked) |
| `MandarinDeck.ts` | `MandarinDeck.cs` | 12 Level-1 words, tone colors, call-and-response scheduler, `QuizQuestion` builder |
| `StudentProfiles.ts` | `StudentProfiles.cs` | Hugo, Alma, and Valentine sash colors, bonuses, and greeting audio IDs |
| `SessionStats.ts` | `SessionStats.cs` | Combo multipliers, kcal estimate, strike/kick/squat telemetry |

---

## 2. Asset Pipeline (Colab AI Ultra → `Resources/Models/`)

Our Colab notebook ([SongsKungFu_Portal_AI_Ultra_1000_Factory.ipynb](../colab/SongsKungFu_Portal_AI_Ultra_1000_Factory.ipynb)) already exports **both** WebXR `.glb` files and `REDLINE`-compatible Meta Quest Unity `.obj` + `_tex.png` pairs via [process_model.py](../tools/process_model.py).

1. **Pull finished Colab exports locally:**
   ```bash
   bun run sync:drive
   ```
   - `concepts_prep/*.png` → `public/assets/concepts/`
   - `web_glb/*.glb` → `public/assets/models/`
   - `unity_models/*.obj` + `*_tex.png` → `imported_pack/unity_models/`
2. **Copy optimized meshes into Unity:**
   - Move `imported_pack/unity_models/*.obj` + `*_tex.png` into `Unity/Assets/Resources/Models/`.
   - Keep `ModelLibrary.cs` loading at runtime by asset ID with safe procedural primitive fallback if any mesh is missing.
3. **Mandarin Voice Clips:**
   - Copy all 36 pre-generated neural `.mp3` clips from `public/assets/voice/` into `Unity/Assets/Resources/Voice/` (zero runtime TTS latency on Quest!).
4. **Budget Targets (Quest 3 / 3S @ 90 Hz):**
   - Weapons: `4k–8k` tris, `1024×1024` albedo.
   - Aliens / Boss: `8k–15k` tris, `1024×1024` albedo.
   - Studio props: `3k–10k` tris, baked static studio lighting + URP Simple Lit shader.

---

## 3. Meta Quest XR Controls, Haptics & Mixed Reality

| Action | PC / Webcam Mode | Meta Quest 3 / 3S (OpenXR) |
| --- | --- | --- |
| **Broadsword Slash (`刀`)** | Click / `J` / side arm swing | Right Touch Plus controller velocity `> 1.9 m/s` (sweep direction drives slash arc) |
| **Wind Wave / Reflect** | Right-Click / Drag / `L` / 2-hand swipe | Fast horizontal cleave `> 3.1 m/s` + grip/trigger modifier |
| **Snap Kick (`踢`)** | `Space` / `K` / low kick zone | Trigger button or optional knee/foot height impulse |
| **Lane Dodge (`L / C / R`)** | `A / D` or body centroid | Physical sidestep across real 2.5 m mat boundary (or thumbstick comfort fallback) |
| **Horse Stance (`马步`)** | Hold `S` or head drop | Real HMD height drop `>= 0.22 m` below calibrated standing eye height |
| **Guard (`挡`)** | Hold `W / Shift` or hands high | Both controllers raised above chin height within `0.35 m` of head |
| **Dragon Qi Wave (`加油`)** | `Q / E` or overhead wave | Raise both hands overhead when `qi == 100%` |

- **Haptics:** Per-action vibration envelopes (`SendHapticImpulse`) — crisp tick on blade slash, heavy double-thump on shield shatter, humming pulse when `qi == 100%`.
- **Spatial Audio:** Position Master Song's coaching voice at his 3D mirror anchor, alien telegraph warnings in each lane, and board-break crack in front of the player.
- **Mixed Reality Passthrough Option:** Toggle `OVRManager.isInsightPassthroughEnabled = true` and render only the **Cracked Mirror Portal**, aliens, weapons, and Master Song over the player's real living room or Song's Kung Fu Studio wall!

---

## 4. Implementation Milestones

1. **M1 — Pure C# Core + EditMode Tests:** Port `src/logic/*.ts` → `Assets/Scripts/Logic/*.cs`, verify 100% green NUnit tests matching `bun test`.
2. **M2 — Studio Scene + `ModelLibrary.cs`:** Wire Song's Kung Fu Studio blockout, numbered mirrors (`1–8`), blue/red mats, weapons rack, and runtime `.obj` + `_tex.png` loader with Master Song voice audio.
3. **M3 — XR Combat Loop + Haptics:** Hook OpenXR controller velocity slashing, HMD `马步` squat detection, plasma orb reflection, floating calligraphy popups, and the 3-question debrief quiz.
4. **M4 — Quest 3/3S Hardware Build & Passthrough QA:** ARM64 IL2CPP APK build, verify steady `90 FPS` (`<= 11.1 ms/frame`), test both full studio VR and Passthrough Mirror Portal mode.
