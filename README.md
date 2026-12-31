# Song's Kung Fu Portal — 宋氏功夫镜门

A 3D martial-arts, light-exercise, and light-Mandarin-learning action game set inside **Song's Kung Fu Studio**! Play as **Hugo (`雨果`)**, **Alma (`艾玛`)**, or **Valentine (`瓦伦丁`)** as **Master Song (`师父`)** coaches you through **Level 1: Crack in Mirror Eight (`八号镜裂痕`, 5:00)** using bare fists, kicks, bo staff (`棍`), battle fan (`扇`), twin daggers (`匕首`), and oxtail broadsword (`刀`) to send portal aliens back through Mirror 8.

Built PC-first with **Bun + Vite + TypeScript + Three.js + WebXR**, sharing the same pure-logic / runtime architecture and 3D asset pipeline as **REDLINE** so it transitions seamlessly to **Meta Quest 3 / 3S** (both via live WebXR in the Quest Browser and Unity `.obj` + `_tex.png` export).

---

## Quick Play

- **Live HTTPS (PC + Mobile + Meta Quest 3/3S Browser):** `https://switzloco.github.io/songs_kung_fu_portal/`
- **Local Dev Server:**
  ```bash
  bun install
  bun run dev
  # Open http://localhost:5173
  ```
- **Run Unit Tests & Build:**
  ```bash
  bun test
  bun run build
  ```

---

## Controls

| Action | PC Keyboard / Mouse | Meta Quest 3 / 3S (WebXR) |
| --- | --- | --- |
| Punch / Weapon Slash (`拳`) | **Left-Click** or **J** | Swing Left/Right Controller (`>1.35 m/s`) |
| Heavy / Fan Wind Wave | **Right-Click** or **L** | Trigger (Fan equipped) |
| Snap Kick — Breaks Shields (`踢`) | **Space** or **K** | Trigger |
| Dodge Left / Center / Right Lane | **A / D** or **← / →** | Physical sidestep / stick |
| Horse Stance Squat — Dodges High Beam & Charges Qi (`马步`) | **Hold S** or **↓** | Physical squat (`<78%` head height) |
| Guard / Block (`挡`) | **Hold W / ↑ / Shift** | Raise arms |
| Switch Weapons (`1`–`5`) | **1–5** or **Mouse Wheel** | Grip button cycles |
| Golden Dragon Qi Wave (`加油!`) | **Q** or **E** (at 100% Qi) | — |
| Toggle 1st-Person / 3rd-Person Cam | **V** | Always 1st-person 6DoF |
| Skip to Next Level Phase | **]** or **Next Phase ⏭** | — |
| Pause / Resume | **Esc** or **P** | Menu button |

---

## Level 1: Crack in Mirror Eight (5:00)

1. **0:00–0:40 Warmup & Board Break (`热身打木板`):** Bow to Master Song (`师父`) and split pine breaking boards (`明白!`).
2. **0:40–1:35 Portal Breach — Scouts (`镜门开启`):** Emerald Saucer Scouts leap out of Mirror 8!
3. **1:35–2:30 Staff (`棍`) & Battle Fan (`扇`):** Sweep multiple lanes, reflect plasma orbs, and hit flying Nebula Hover-Imps with jade wind waves.
4. **2:30–3:35 Shield Bruisers & Twin Daggers (`匕首`):** Shatter amber shields with Kick (`踢`), then deal 2× crit bursts.
5. **3:35–4:40 Boss: Commander Xing-Ba & Broadsword (`刀`):** Squat (`马步`) under high beams, reflect orbs, and cleave with dragon flame.
6. **4:40–5:00 Seal Mirror & Salute (`谢谢师父!`):** Workout calories breakdown + interactive 12-word Mandarin Scroll.

---

## 3D Assets & Google Colab AI Ultra Factory (640 Assets)

- Ships immediately with **57 3D-ready concept images** in `public/assets/concepts/` (**30 AI-illustrated** + **27 sculpted 3D studio renders**), **8 procedural PBR `.glb` models** in `public/assets/models/`, and **36 neural Mandarin & coaching audio clips** in `public/assets/voice/`.
- Open the in-game **"3D ASSET & COLAB FORGE (57)"** viewer to browse concepts and spin live 3D models.
- Scale up to **640 textured `.glb` + Meta Quest Unity `.obj` models** on **Google Colab AI Ultra** (`H100` / `A100` / `L4` / `T4`):
  - [![Open In Colab](https://colab.research.google.com/assets/colab-badge.svg)](https://colab.research.google.com/github/switzloco/songs_kung_fu_portal/blob/main/colab/SongsKungFu_Portal_AI_Ultra_1000_Factory.ipynb)
  - Full catalog spec: `colab/songs_kungfu_catalog_1000.json`
  - Import downloaded Colab bundles with:
    ```bash
    uv run python3 tools/import_colab_pack.py ~/Downloads/SongsKungFu_Portal_Pack.zip
    ```

## Importing Local Studio Photos & Videos (Privacy-Safe)

Place any personal studio photos/videos or Google Photos `.zip` archives into `~/Downloads`, then run:

```bash
uv run python3 scripts/ingest_downloads.py
```

All extracted media and `ffmpeg` keyframes go into `raw_media/`, which is strictly **gitignored** so personal photos/videos never enter this public repository.

---

## Architecture (REDLINE-aligned)

```
src/logic/     Pure testable TypeScript rules (episodes, Mandarin deck, weapons, combat, stats)
src/runtime/   Three.js 3D studio, Master Song, StudentRig, Aliens, FX, Web Audio, WebXR, Gallery
tests/         Bun unit tests covering rules and progression
colab/         640-asset catalog JSON + Google Colab AI Ultra batch notebook (TRELLIS MIT / Hunyuan3D-2.1)
tools/         REDLINE seam-welding mesh decimator (process_model.py) & Colab pack importer
scripts/       Asset forge, concept manifest builder, voice pack generator, local media ingestor
public/assets/ 57 concept PNGs, 8 PBR GLB models, 36 Mandarin & coaching voice clips
```
