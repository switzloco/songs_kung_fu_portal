"""Build and validate `colab/SongsKungFu_Portal_AI_Ultra_1000_Factory.ipynb`.

Creates a clean, valid nbformat v4 Google Colab notebook tuned for Google AI Ultra
GPUs (H100 / A100 80GB / A100 40GB / L4 / T4) that can:
  - Stage 1: Batch-draw 50 to 640+ crisp 1024x1024 3D-ready concept PNGs via
    ungated SDXL-Lightning / Juggernaut-XL (or optional Gemini Imagen / Nano Banana
    via Colab Secrets `GEMINI_API_KEY`) with automatic RGBA cutout via `rembg`.
  - Stage 2: Convert selected concepts into textured 3D `.glb` meshes using either
    Microsoft TRELLIS (MIT commercial-safe) OR Tencent Hunyuan3D-2.1 (Split-VRAM
    Phase 2A Shape -> clear VRAM -> Phase 2B PBR Paint).
  - Stage 3: Optimize with REDLINE's seam-welded quadric decimation into both
    Three.js `.glb` (web/WebXR) and Meta Quest Unity `.obj` + `_tex.png`, plus
    3-view orthographic QA sheets (`front -Z | side -X | top -Y`).
"""

from __future__ import annotations

import ast
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent
NB_PATH = ROOT / "SongsKungFu_Portal_AI_Ultra_1000_Factory.ipynb"


def md_cell(cell_id: str, text: str) -> dict:
    return {
        "cell_type": "markdown",
        "id": cell_id,
        "metadata": {},
        "source": text.splitlines(keepends=True),
    }


def code_cell(cell_id: str, code: str) -> dict:
    return {
        "cell_type": "code",
        "id": cell_id,
        "execution_count": None,
        "metadata": {},
        "outputs": [],
        "source": code.splitlines(keepends=True),
    }


def build_notebook() -> dict:
    cells = [
        md_cell(
            "ultra-md-0",
            """# Song's Kung Fu Portal — AI Ultra 50–1,000 Asset 3D Model Factory

Built for **Google Colab AI Ultra** (`H100`, `A100-80GB`, `A100-40GB`, `L4`, or `T4`)!

1. **Stage 1 — Mass Concept Drawing (50 to 640+ PNGs):** Generates crisp 3/4-front, white-background, shadowless 3D-ready concept sheets using **RealVisXL V5.0 / Juggernaut-XL / SDXL-Lightning** on GPU (zero API keys!), or automatically uses **Imagen 4 (`imagen-4.0-generate-001`)** (with `GEMINI_API_KEY`) / **4-step SDXL-Lightning CPU fallback** when connected to a **CPU** runtime. Cuts out clean RGBA backgrounds with `rembg` and skips any images already committed in `switzloco/songs_kung_fu_portal`.
2. **Stage 2 — Split-VRAM Image-to-3D:** Converts drawn concepts into textured `.glb` meshes via **Microsoft TRELLIS** *(MIT commercial-safe)* or **Tencent Hunyuan3D-2.1** (Phase 2A shape batch -> clear VRAM -> Phase 2B PBR paint batch).
3. **Stage 3 — Dual Export (Web/WebXR + Meta Quest Unity):** Seam-welded quadric decimation matching **REDLINE**'s pipeline -> exports Three.js `.glb`, Unity `.obj` + `_tex.png`, 3-view QA sheets, rolling contact sheets, and `SongsKungFu_Portal_Pack.zip`.

> **Tip:** To run straight from GitHub, click **Runtime -> Change runtime type -> A100 / H100**, choose your `BATCH_PRESET` & `MAX_IMAGES` in Cell 3, and click **Runtime -> Run all**. Progress saves to Google Drive after every batch so disconnects never lose work!
""",
        ),
        code_cell(
            "ultra-c-1",
            """#@title 1. Auto-Detect Google AI Ultra GPU & Configure Output Storage
import json
import os
import shutil
import subprocess
from pathlib import Path
import torch

USE_GOOGLE_DRIVE = True  #@param {type:"boolean"}
DRIVE_FOLDER_NAME = "SongsKungFu_3D_Factory/portal_ultra_1000"  #@param {type:"string"}

if torch.cuda.is_available():
    DEVICE = "cuda"
    GPU_NAME = torch.cuda.get_device_name(0)
    VRAM_GB = torch.cuda.get_device_properties(0).total_memory / (1024 ** 3)
    torch.backends.cuda.matmul.allow_tf32 = True
    torch.backends.cudnn.allow_tf32 = True
    torch.backends.cudnn.benchmark = True
else:
    DEVICE = "cpu"
    GPU_NAME = "CPU"
    VRAM_GB = 0.0

if VRAM_GB >= 70:
    TIER = "ULTRA_H100_A100_80GB"
    BATCH_SIZE = 8
    DEFAULT_STEPS = 28
    ALLOW_MULTISEED = True
elif VRAM_GB >= 35:
    TIER = "ULTRA_A100_40GB"
    BATCH_SIZE = 6
    DEFAULT_STEPS = 26
    ALLOW_MULTISEED = True
elif VRAM_GB >= 20:
    TIER = "PRO_L4_24GB"
    BATCH_SIZE = 4
    DEFAULT_STEPS = 24
    ALLOW_MULTISEED = False
elif VRAM_GB >= 12:
    TIER = "T4_16GB_SAFE"
    BATCH_SIZE = 1
    DEFAULT_STEPS = 20
    ALLOW_MULTISEED = False
else:
    TIER = "CPU_ONLY"
    BATCH_SIZE = 1
    DEFAULT_STEPS = 4
    ALLOW_MULTISEED = False

print(f"GPU: {GPU_NAME} ({VRAM_GB:.1f} GB VRAM) -> Tier: {TIER} | BATCH_SIZE={BATCH_SIZE} | STEPS={DEFAULT_STEPS}")

OUT_ROOT = Path("/content/portal_ultra_1000")
if USE_GOOGLE_DRIVE:
    try:
        from google.colab import drive
        drive.mount("/content/drive", force_remount=False)
        OUT_ROOT = Path("/content/drive/MyDrive") / DRIVE_FOLDER_NAME
        print("Google Drive mounted ->", OUT_ROOT)
    except Exception as exc:
        print(f"[WARN] Drive mount unavailable ({exc}); saving locally to {OUT_ROOT}")

DIRS = {
    "concepts_raw": OUT_ROOT / "concepts_raw",
    "concepts_prep": OUT_ROOT / "concepts_prep",
    "sheets": OUT_ROOT / "contact_sheets",
    "raw_glb": OUT_ROOT / "raw_glb",
    "intermediate": OUT_ROOT / "intermediate",
    "web_glb": OUT_ROOT / "web_glb",
    "unity_models": OUT_ROOT / "unity_models",
    "qa_sheets": OUT_ROOT / "qa_sheets",
}
for p in DIRS.values():
    p.mkdir(parents=True, exist_ok=True)
print("Ready! Folders created under:", OUT_ROOT)
""",
        ),
        code_cell(
            "ultra-c-2",
            """#@title 2. Install Image, Background-Removal & Mesh Dependencies
import subprocess
import sys

def pip_install(*pkgs):
    subprocess.check_call([sys.executable, "-m", "pip", "install", "-q", *pkgs])

import torch
_has_cuda = torch.cuda.is_available()
_rembg_pkgs = ("onnxruntime-gpu", "rembg[gpu]") if _has_cuda else ("onnxruntime", "rembg[cpu]")

pip_install(
    "diffusers>=0.32.0",
    "transformers>=4.46.0",
    "accelerate>=1.0.0",
    "safetensors",
    "huggingface_hub",
    "google-genai",
    "pillow>=10.4.0",
    "numpy",
    "trimesh",
    "pymeshlab",
    *_rembg_pkgs,
    "imageio",
    "tqdm",
)
print(f"Core AI Ultra image + mesh pipeline packages ready! (CUDA={_has_cuda})")
""",
        ),
        code_cell(
            "ultra-c-3",
            """#@title 3. Clone songs_kung_fu_portal & Select Batch (50 to 640+ Assets)
import json
import shutil
import subprocess
from pathlib import Path

REPO_URL = "https://github.com/switzloco/songs_kung_fu_portal.git"  #@param {type:"string"}
BATCH_PRESET = "all_650"  #@param ["real_studio_landmarks", "core_level1_30", "studio_and_weapons_200", "aliens_200", "heroes_and_pets_120", "pickups_and_realms_120", "all_650", "all_640"]
MAX_IMAGES = 150  #@param {type:"slider", min:10, max:650, step:10}
START_INDEX = 0  #@param {type:"integer"}
SKIP_EXISTING_REPO_CONCEPTS = True  #@param {type:"boolean"}
FORCE_REGEN_IMAGES = False  #@param {type:"boolean"}

REPO_DIR = Path("/content/songs_kung_fu_portal")
if REPO_DIR.exists():
    shutil.rmtree(REPO_DIR)
subprocess.check_call(["git", "clone", "--depth", "1", REPO_URL, str(REPO_DIR)])

CATALOG_PATH = REPO_DIR / "colab" / "songs_kungfu_catalog_1000.json"
CATALOG = json.loads(CATALOG_PATH.read_text(encoding="utf-8"))
BY_NAME = {m["name"]: m for m in CATALOG["models"]}

# Seed Drive concepts_prep with any non-photo concepts already drawn in the repo
repo_concepts = REPO_DIR / "public" / "assets" / "concepts"
existing_names = set()
if repo_concepts.exists():
    for png in repo_concepts.glob("*.png"):
        if png.stem.startswith("key_art_"):
            continue
        existing_names.add(png.stem)
        if SKIP_EXISTING_REPO_CONCEPTS:
            dst = DIRS["concepts_prep"] / png.name
            if not dst.exists():
                shutil.copy2(png, dst)

selected_names = CATALOG["presets"][BATCH_PRESET]
slice_names = selected_names[START_INDEX : START_INDEX + MAX_IMAGES]
SELECTED = [BY_NAME[n] for n in slice_names if n in BY_NAME]

print(f"Catalog total: {CATALOG['total_models']} | Preset '{BATCH_PRESET}' slice: {len(SELECTED)} models")
print(f"Categories in slice:")
counts = {}
for item in SELECTED:
    counts[item["category"]] = counts.get(item["category"], 0) + 1
for k, v in sorted(counts.items()):
    print(f"  - {k:20s}: {v}")
""",
        ),
        code_cell(
            "ultra-c-4",
            """#@title 4. Stage 1 — High-Throughput Concept Drawing (SDXL / Juggernaut-XL / Optional Gemini)
import gc
import math
import os
import time
import numpy as np
import torch
from PIL import Image, ImageDraw
from tqdm.auto import tqdm

IMAGE_BACKEND = "realvisxl_v5"  #@param ["realvisxl_v5", "juggernaut_xl", "sdxl_lightning_4step", "sdxl_base", "gemini_imagen"]
INFERENCE_STEPS = 0  #@param {type:"integer"}  # 0 = auto for GPU tier
GUIDANCE_SCALE = 5.5  #@param {type:"number"}
SEED_BASE = 2026  #@param {type:"integer"}
USE_REMBG = True  #@param {type:"boolean"}
SHEET_EVERY = 25  #@param {type:"integer"}

NEG_PROMPT = (
    "cartoon, anime, pixar, stylized illustration, 2d drawing, cel shaded, plastic toy, "
    "floor shadow, cast shadow, background room, scenery, busy background, text, watermark, "
    "logo, cropped, out of frame, blurry, low quality, extra limbs, fused fingers, gore"
)

def center_subject_rgba(im, out_size=1024, fill_ratio=0.86):
    rgba = im.convert("RGBA")
    arr = np.array(rgba)
    arr[arr[:, :, 3] < 18, 3] = 0
    rgba = Image.fromarray(arr, "RGBA")
    bbox = rgba.getbbox()
    if not bbox:
        return rgba.resize((out_size, out_size), Image.LANCZOS)
    crop = rgba.crop(bbox)
    cw, ch = crop.size
    scale = min((out_size * fill_ratio) / max(1, cw), (out_size * fill_ratio) / max(1, ch))
    nw, nh = max(1, int(cw * scale)), max(1, int(ch * scale))
    resized = crop.resize((nw, nh), Image.LANCZOS)
    canvas = Image.new("RGBA", (out_size, out_size), (0, 0, 0, 0))
    canvas.paste(resized, ((out_size - nw) // 2, (out_size - nh) // 2), resized)
    return canvas

def cut_background(im):
    rgba = im.convert("RGBA")
    if USE_REMBG:
        try:
            from rembg import remove
            return remove(rgba)
        except Exception:
            pass
    arr = np.array(rgba)
    white = (arr[:, :, 0] > 235) & (arr[:, :, 1] > 235) & (arr[:, :, 2] > 235)
    arr[white, 3] = 0
    return Image.fromarray(arr, "RGBA")

def save_contact_sheet(paths, out_path):
    if not paths:
        return
    cols = min(5, len(paths))
    rows = math.ceil(len(paths) / cols)
    tile = 220
    sheet = Image.new("RGB", (cols * tile, rows * (tile + 22)), (26, 31, 44))
    draw = ImageDraw.Draw(sheet)
    for idx, p in enumerate(paths):
        r, c = divmod(idx, cols)
        im = Image.open(p).convert("RGBA").resize((tile - 10, tile - 10), Image.LANCZOS)
        bg = Image.new("RGBA", im.size, (238, 242, 248, 255))
        bg.alpha_composite(im)
        sheet.paste(bg.convert("RGB"), (c * tile + 5, r * (tile + 22) + 20))
        draw.text((c * tile + 8, r * (tile + 22) + 4), p.stem[:26], fill=(255, 224, 96))
    sheet.save(out_path, quality=90)

def _get_gemini_key():
    key = os.environ.get("GEMINI_API_KEY")
    if key:
        return key
    try:
        from google.colab import userdata
        return userdata.get("GEMINI_API_KEY")
    except Exception:
        return None

pending = [
    item for item in SELECTED
    if FORCE_REGEN_IMAGES or not (DIRS["concepts_prep"] / f"{item['name']}.png").exists()
]
print(f"Pending Stage 1 images: {len(pending)} (skipping {len(SELECTED) - len(pending)} already ready)")

ACTIVE_BACKEND = IMAGE_BACKEND
GEMINI_KEY = _get_gemini_key()
if not torch.cuda.is_available() and ACTIVE_BACKEND != "gemini_imagen":
    if GEMINI_KEY:
        ACTIVE_BACKEND = "gemini_imagen"
        print("[CPU AUTO-SWITCH] Detected CPU + GEMINI_API_KEY -> using Imagen 4 (imagen-4.0-generate-001, ~3s/image)!")
    else:
        ACTIVE_BACKEND = "sdxl_lightning_4step"
        print("[CPU AUTO-SWITCH] Detected CPU without GEMINI_API_KEY -> using 4-step SDXL-Lightning CPU mode (float32).")
        print("  Tip: Add GEMINI_API_KEY in Colab Secrets (🔑 icon on left, toggle Notebook access ON) for ~3s/image Imagen 4 speed!")

if pending and ACTIVE_BACKEND == "gemini_imagen":
    import io
    from google import genai
    from google.genai import types
    if not GEMINI_KEY:
        raise RuntimeError("Add GEMINI_API_KEY in Colab Secrets (🔑 icon on left sidebar) and toggle Notebook access ON.")
    client = genai.Client(api_key=GEMINI_KEY)
    recent = []
    t_all = time.time()
    for i, item in enumerate(tqdm(pending, desc="Imagen 4")):
        raw_p = DIRS["concepts_raw"] / f"{item['name']}.png"
        prep_p = DIRS["concepts_prep"] / f"{item['name']}.png"
        resp = client.models.generate_images(
            model="imagen-4.0-generate-001",
            prompt=item["prompt"],
            config=types.GenerateImagesConfig(
                number_of_images=1,
                aspect_ratio="1:1",
                output_mime_type="image/png",
            ),
        )
        img = Image.open(io.BytesIO(resp.generated_images[0].image.image_bytes)).convert("RGB")
        img.save(raw_p)
        center_subject_rgba(cut_background(img), out_size=1024, fill_ratio=0.86).save(prep_p)
        recent.append(prep_p)
        done_n = i + 1
        if len(recent) >= SHEET_EVERY or done_n == len(pending):
            sheet_p = DIRS["sheets"] / f"sheet_{i // SHEET_EVERY:03d}.jpg"
            save_contact_sheet(recent, sheet_p)
            recent = []
    print(f"Stage 1 Imagen 4 complete! ({len(pending)} images in {time.time() - t_all:.1f}s)")

elif pending:
    from diffusers import AutoPipelineForText2Image, DPMSolverMultistepScheduler, EulerDiscreteScheduler
    device = "cuda" if torch.cuda.is_available() else "cpu"
    dtype = torch.float16 if device == "cuda" else torch.float32
    model_map = {
        "realvisxl_v5": "SG161222/RealVisXL_V5.0",
        "juggernaut_xl": "RunDiffusion/Juggernaut-XL-v9",
        "sdxl_base": "stabilityai/stable-diffusion-xl-base-1.0",
        "sdxl_lightning_4step": "ByteDance/SDXL-Lightning",
    }
    if ACTIVE_BACKEND == "sdxl_lightning_4step":
        from diffusers import StableDiffusionXLPipeline, UNet2DConditionModel
        from huggingface_hub import hf_hub_download
        from safetensors.torch import load_file
        base = "stabilityai/stable-diffusion-xl-base-1.0"
        unet = UNet2DConditionModel.from_config(base, subfolder="unet").to(device, dtype)
        ckpt = hf_hub_download("ByteDance/SDXL-Lightning", "sdxl_lightning_4step_unet.safetensors")
        unet.load_state_dict(load_file(ckpt, device=device))
        try:
            pipe = StableDiffusionXLPipeline.from_pretrained(base, unet=unet, torch_dtype=dtype, variant="fp16").to(device)
        except Exception:
            pipe = StableDiffusionXLPipeline.from_pretrained(base, unet=unet, torch_dtype=dtype).to(device)
        pipe.scheduler = EulerDiscreteScheduler.from_config(pipe.scheduler.config, timestep_spacing="trailing")
        steps = 4
        guidance = 0.0
    else:
        mid = model_map[ACTIVE_BACKEND]
        if device == "cuda":
            pipe = AutoPipelineForText2Image.from_pretrained(mid, torch_dtype=dtype, use_safetensors=True, variant="fp16")
        else:
            try:
                pipe = AutoPipelineForText2Image.from_pretrained(mid, torch_dtype=dtype, use_safetensors=True)
            except Exception:
                pipe = AutoPipelineForText2Image.from_pretrained(mid, torch_dtype=dtype, use_safetensors=True, variant="fp16")
        pipe.scheduler = DPMSolverMultistepScheduler.from_config(pipe.scheduler.config, use_karras_sigmas=True)
        if device == "cuda":
            if VRAM_GB >= 20:
                pipe.to("cuda")
            else:
                pipe.enable_model_cpu_offload()
        else:
            pipe.to("cpu")
        steps = INFERENCE_STEPS if INFERENCE_STEPS > 0 else DEFAULT_STEPS
        guidance = GUIDANCE_SCALE

    print(f"Drawing {len(pending)} concepts | backend={ACTIVE_BACKEND} | device={device} | batch={BATCH_SIZE} | steps={steps}")
    recent = []
    t_all = time.time()
    for start in range(0, len(pending), BATCH_SIZE):
        chunk = pending[start : start + BATCH_SIZE]
        prompts = [x["prompt"] for x in chunk]
        neg = [NEG_PROMPT] * len(chunk) if guidance > 0 else None
        gens = [torch.Generator(device).manual_seed(SEED_BASE + start + j) for j in range(len(chunk))]
        images = pipe(
            prompt=prompts,
            negative_prompt=neg,
            num_inference_steps=steps,
            guidance_scale=guidance,
            width=1024,
            height=1024,
            generator=gens,
        ).images
        for item, im in zip(chunk, images):
            raw_p = DIRS["concepts_raw"] / f"{item['name']}.png"
            prep_p = DIRS["concepts_prep"] / f"{item['name']}.png"
            im.save(raw_p)
            clean = center_subject_rgba(cut_background(im), out_size=1024, fill_ratio=0.86)
            clean.save(prep_p)
            recent.append(prep_p)
        done_n = min(start + BATCH_SIZE, len(pending))
        rate = done_n / max(0.1, time.time() - t_all)
        print(f"  [{done_n}/{len(pending)}] {rate:.2f} imgs/sec | last={chunk[-1]['name']}")
        if len(recent) >= SHEET_EVERY or done_n == len(pending):
            sheet_p = DIRS["sheets"] / f"sheet_{start // SHEET_EVERY:03d}.jpg"
            save_contact_sheet(recent, sheet_p)
            recent = []

    del pipe
    gc.collect()
    if torch.cuda.is_available():
        torch.cuda.empty_cache()
    print("Stage 1 complete & memory cleared!")
""",
        ),
        code_cell(
            "ultra-c-5",
            """#@title 5. Stage 2 — Split-VRAM Image-to-3D Mesh Factory (TRELLIS MIT or Hunyuan3D-2.1)
import gc
import os
import sys
import time
import trimesh
import torch
from PIL import Image

RUN_3D_STAGE = False  #@param {type:"boolean"}  # Set True after reviewing Stage 1 contact sheets
MESH_BACKEND = "trellis_mit"  #@param ["trellis_mit", "hunyuan3d_2_1"]
MAX_3D_MODELS = 20  #@param {type:"slider", min:1, max:200, step:1}
FORCE_REGEN_3D = False  #@param {type:"boolean"}

if not RUN_3D_STAGE:
    print("Stage 2 skipped (set RUN_3D_STAGE=True to sculpt textured 3D .glb models).")
elif not torch.cuda.is_available():
    print("Stage 2 (TRELLIS / Hunyuan3D) requires a GPU runtime. Your Stage 1 PNGs are safely saved in Google Drive — connect an L4/T4/A100 later to sculpt 3D .glb meshes!")
else:
    ready = [
        item for item in SELECTED
        if (DIRS["concepts_prep"] / f"{item['name']}.png").exists()
        and (FORCE_REGEN_3D or not (DIRS["raw_glb"] / f"{item['name']}.glb").exists())
    ][:MAX_3D_MODELS]
    print(f"Sculpting {len(ready)} 3D models via {MESH_BACKEND}...")

    if MESH_BACKEND == "trellis_mit":
        os.environ["SPCONV_ALGO"] = "auto" if VRAM_GB >= 20 else "native"
        if not Path("/content/TRELLIS").exists():
            !git clone --recurse-submodules -q https://github.com/microsoft/TRELLIS.git /content/TRELLIS
        sys.path.insert(0, "/content/TRELLIS")
        from trellis.pipelines import TrellisImageTo3DPipeline
        from trellis.utils import postprocessing_utils

        pipe = TrellisImageTo3DPipeline.from_pretrained("microsoft/TRELLIS-image-large")
        pipe.cuda()
        for item in ready:
            name = item["name"]
            t0 = time.time()
            img = Image.open(DIRS["concepts_prep"] / f"{name}.png").convert("RGBA")
            outputs = pipe.run(img, seed=42)
            glb = postprocessing_utils.to_glb(
                outputs["gaussian"][0],
                outputs["mesh"][0],
                simplify=0.90,
                texture_size=item["tex"],
            )
            glb.export(str(DIRS["raw_glb"] / f"{name}.glb"))
            print(f"  [TRELLIS DONE] {name}.glb ({time.time() - t0:.1f}s)")
        del pipe
        gc.collect()
        torch.cuda.empty_cache()

    elif MESH_BACKEND == "hunyuan3d_2_1":
        if not Path("/content/Hunyuan3D-2.1").exists():
            !git clone -q https://github.com/Tencent-Hunyuan/Hunyuan3D-2.1.git /content/Hunyuan3D-2.1
        sys.path.insert(0, "/content/Hunyuan3D-2.1")
        from hy3dgen.shapegen import Hunyuan3DDiTFlowMatchingPipeline
        from hy3dgen.texgen import Hunyuan3DPaintPipeline

        # Phase 2A: All shapes first
        shape_pipe = Hunyuan3DDiTFlowMatchingPipeline.from_pretrained("tencent/Hunyuan3D-2.1")
        for item in ready:
            name = item["name"]
            mesh_obj = DIRS["intermediate"] / f"{name}_white.obj"
            if not mesh_obj.exists() or FORCE_REGEN_3D:
                mesh = shape_pipe(image=str(DIRS["concepts_prep"] / f"{name}.png"))[0]
                mesh.export(str(mesh_obj))
                print(f"  [SHAPE] {name}")
        del shape_pipe
        gc.collect()
        torch.cuda.empty_cache()

        # Phase 2B: PBR Texture painting
        paint_pipe = Hunyuan3DPaintPipeline.from_pretrained("tencent/Hunyuan3D-2.1")
        for item in ready:
            name = item["name"]
            mesh_obj = DIRS["intermediate"] / f"{name}_white.obj"
            if mesh_obj.exists():
                mesh = trimesh.load(str(mesh_obj))
                textured = paint_pipe(mesh, image=str(DIRS["concepts_prep"] / f"{name}.png"))
                textured.export(str(DIRS["raw_glb"] / f"{name}.glb"))
                print(f"  [PAINTED] {name}.glb")
        del paint_pipe
        gc.collect()
        torch.cuda.empty_cache()
""",
        ),
        code_cell(
            "ultra-c-6",
            """#@title 6. Stage 3 — REDLINE Seam-Welded Quest + WebXR Export & Bundle Zip
import shutil
import subprocess
from pathlib import Path

PROC_SCRIPT = Path("/content/songs_kung_fu_portal/tools/process_model.py")
glbs = sorted(DIRS["raw_glb"].glob("*.glb"))
print(f"Optimizing {len(glbs)} raw GLBs into Meta Quest Unity OBJs + textures...")

for glb in glbs:
    name = glb.stem
    item = BY_NAME.get(name, {"mode": "box", "faces": 10000, "tex": 1024, "yaw": 0})
    out_obj = DIRS["unity_models"] / f"{name}.obj"
    if not out_obj.exists() and PROC_SCRIPT.exists():
        subprocess.check_call([
            "python3", str(PROC_SCRIPT),
            str(glb), str(DIRS["unity_models"]), name,
            "--mode", item["mode"],
            "--faces", str(item["faces"]),
            "--tex", str(item["tex"]),
            "--yaw", str(item.get("yaw", 0)),
        ])
        shutil.copy2(glb, DIRS["web_glb"] / f"{name}.glb")

zip_base = "/content/SongsKungFu_Portal_Pack"
shutil.make_archive(zip_base, "zip", str(OUT_ROOT))
print(f"Pack ready: {zip_base}.zip")
print(f"Concepts: {len(list(DIRS['concepts_prep'].glob('*.png')))} | Raw GLBs: {len(glbs)} | Unity OBJs: {len(list(DIRS['unity_models'].glob('*.obj')))}")

AUTO_DOWNLOAD_ZIP = False  #@param {type:"boolean"}
if AUTO_DOWNLOAD_ZIP:
    from google.colab import files
    files.download(f"{zip_base}.zip")
""",
        ),
    ]

    return {
        "nbformat": 4,
        "nbformat_minor": 5,
        "metadata": {
            "accelerator": "GPU",
            "colab": {
                "name": "SongsKungFu_Portal_AI_Ultra_1000_Factory.ipynb",
                "provenance": [],
                "gpuType": "A100",
            },
            "kernelspec": {
                "name": "python3",
                "display_name": "Python 3",
            },
            "language_info": {
                "name": "python",
                "version": "3.11.0",
            },
        },
        "cells": cells,
    }


def main() -> None:
    nb = build_notebook()
    NB_PATH.write_text(json.dumps(nb, indent=2, ensure_ascii=False), encoding="utf-8")
    # Syntax-check every Python cell (stripping Colab !magic lines)
    for cell in nb["cells"]:
        if cell["cell_type"] == "code":
            cleaned = "\n".join(
                (line[: len(line) - len(line.lstrip())] + "pass")
                if line.lstrip().startswith(("!", "%"))
                else line
                for line in "".join(cell["source"]).splitlines()
            )
            ast.parse(cleaned)
    print(f"Validated and wrote {NB_PATH} ({len(nb['cells'])} cells)")


if __name__ == "__main__":
    main()
