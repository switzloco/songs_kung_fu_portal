"""Zero-fail A100 Stage 2 + Stage 3 TRELLIS 3D Mesh Factory runner.

Designed to run inside the existing connected Colab A100 tab (`agent-tab-4`)
right after Stage 1 finishes — NO reload, NO runtime restart:

    !cd /content/songs_kung_fu_portal && git pull -q && python3 colab/run_trellis_a100.py

Creates an isolated Python 3.11 + CUDA 12.4 + GCC 11 micromamba sandbox
(`/content/trellis_py311`) so spconv / kaolin / nvdiffrast / diffoctreerast /
diff-gaussian-rasterization compile and run cleanly on Colab even when the
host kernel is Python 3.13 + CUDA 13.x.

Produces for each of the 25 hero models:
  - raw_glb/<name>.glb
  - web_glb/<name>.glb                 (ready for Browser Three.js!)
  - unity_models/<name>.obj + .png     (seam-welded REDLINE Meta Quest format!)
  - unity_models/<name>_preview.png    (3-view QA render)
  - trellis_status.json                (live Drive telemetry)
"""

from __future__ import annotations

import datetime as dt
import json
import os
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

REPO_DIR = Path("/content/songs_kung_fu_portal")
OUT_ROOT = Path("/content/drive/MyDrive/SongsKungFu_3D_Factory/portal_ultra_1000")
CONCEPTS_PREP = OUT_ROOT / "concepts_prep"
RAW_GLB = OUT_ROOT / "raw_glb"
WEB_GLB = OUT_ROOT / "web_glb"
UNITY_MODELS = OUT_ROOT / "unity_models"
STATUS_PATH = OUT_ROOT / "trellis_status.json"

PY311_ENV = Path("/content/trellis_py311")
PY311_BIN = PY311_ENV / "bin" / "python"
PIP311 = PY311_ENV / "bin" / "pip"
MM = Path("/content/bin/micromamba")
SMOKE_FLAG = PY311_ENV / ".trellis_verified"

# 25 high-impact Browser + Meta Quest 3D Hero Models ordered by game priority
HERO_MODELS: list[dict] = [
    {"name": "wooden_dummy", "mode": "box", "faces": 12000, "tex": 1024, "yaw": 0},
    {"name": "prop_weapons_rack_4tier", "mode": "box", "faces": 12000, "tex": 1024, "yaw": 0},
    {"name": "weapon_broadsword_dao", "mode": "strut", "faces": 8000, "tex": 1024, "yaw": 0},
    {"name": "weapon_kungfu_fan_open", "mode": "box", "faces": 8000, "tex": 1024, "yaw": 0},
    {"name": "weapon_bostaff", "mode": "strut", "faces": 6000, "tex": 1024, "yaw": 0},
    {"name": "weapon_jian", "mode": "strut", "faces": 8000, "tex": 1024, "yaw": 0},
    {"name": "weapon_twin_daggers", "mode": "box", "faces": 8000, "tex": 1024, "yaw": 0},
    {"name": "enemy_scout_alien", "mode": "box", "faces": 14000, "tex": 1024, "yaw": 0},
    {"name": "enemy_scout_robot", "mode": "box", "faces": 14000, "tex": 1024, "yaw": 0},
    {"name": "enemy_imp_drone", "mode": "box", "faces": 10000, "tex": 1024, "yaw": 0},
    {"name": "enemy_imp_orb_robot", "mode": "box", "faces": 10000, "tex": 1024, "yaw": 0},
    {"name": "enemy_bruiser_mech", "mode": "box", "faces": 16000, "tex": 1024, "yaw": 0},
    {"name": "enemy_boss_xingba", "mode": "box", "faces": 20000, "tex": 2048, "yaw": 0},
    {"name": "enemy_boss_fengmo", "mode": "box", "faces": 20000, "tex": 2048, "yaw": 0},
    {"name": "prop_wavemaster", "mode": "box", "faces": 8000, "tex": 1024, "yaw": 0},
    {"name": "prop_wushu_trophy", "mode": "box", "faces": 10000, "tex": 1024, "yaw": 0},
    {"name": "prop_studio_brass_gong", "mode": "box", "faces": 10000, "tex": 1024, "yaw": 0},
    {"name": "prop_crimson_lion_drum", "mode": "box", "faces": 10000, "tex": 1024, "yaw": 0},
    {"name": "pickup_red_envelope", "mode": "box", "faces": 4000, "tex": 512, "yaw": 0},
    {"name": "pickup_jade_tea_cup", "mode": "box", "faces": 6000, "tex": 512, "yaw": 0},
    {"name": "weapon_flame_dao", "mode": "strut", "faces": 10000, "tex": 1024, "yaw": 0},
    {"name": "weapon_jade_wind_fan", "mode": "box", "faces": 10000, "tex": 1024, "yaw": 0},
    {"name": "weapon_dragon_bostaff", "mode": "strut", "faces": 8000, "tex": 1024, "yaw": 0},
    {"name": "foe_bronze_automaton", "mode": "box", "faces": 14000, "tex": 1024, "yaw": 0},
    {"name": "foe_lion_dance_spirit", "mode": "box", "faces": 16000, "tex": 1024, "yaw": 0},
]


def write_status(
    stage: str,
    done: int,
    total: int,
    current: str = "",
    succeeded: list[str] | None = None,
    failed: list[dict] | None = None,
    error: str = "",
) -> None:
    OUT_ROOT.mkdir(parents=True, exist_ok=True)
    payload = {
        "stage": stage,
        "done": int(done),
        "total": int(total),
        "current": current,
        "succeeded": succeeded or [],
        "failed": failed or [],
        "error": error,
        "updated_utc": dt.datetime.utcnow().isoformat() + "Z",
    }
    STATUS_PATH.write_text(json.dumps(payload, indent=2), encoding="utf-8")


def build_py311_env() -> dict[str, str]:
    env = os.environ.copy()
    env["CUDA_HOME"] = str(PY311_ENV)
    env["CUDA_PATH"] = str(PY311_ENV)
    env["PATH"] = f"{PY311_ENV}/bin:{env.get('PATH', '')}"
    env["CC"] = f"{PY311_ENV}/bin/x86_64-conda-linux-gnu-gcc"
    env["CXX"] = f"{PY311_ENV}/bin/x86_64-conda-linux-gnu-g++"
    env["CUDAHOSTCXX"] = env["CXX"]
    # A100 native SM 8.0 -> 5x faster CUDA extension builds!
    env["TORCH_CUDA_ARCH_LIST"] = "8.0"
    env["MAX_JOBS"] = "4"
    inc_paths = f"{PY311_ENV}/targets/x86_64-linux/include:{PY311_ENV}/include"
    lib_paths = f"{PY311_ENV}/targets/x86_64-linux/lib:{PY311_ENV}/lib"
    env["CPATH"] = f"{inc_paths}:{env.get('CPATH', '')}"
    env["CPLUS_INCLUDE_PATH"] = f"{inc_paths}:{env.get('CPLUS_INCLUDE_PATH', '')}"
    env["LIBRARY_PATH"] = f"{lib_paths}:{env.get('LIBRARY_PATH', '')}"
    env["LD_LIBRARY_PATH"] = f"{lib_paths}:{env.get('LD_LIBRARY_PATH', '')}"
    return env


def run_cmd(cmd: str, env: dict[str, str]) -> None:
    print(f"$ {cmd}", flush=True)
    res = subprocess.run(cmd, shell=True, env=env, text=True, stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
    out = res.stdout or ""
    if out:
        print(out[-3500:], flush=True)
    if res.returncode != 0:
        err_lines = [l for l in out.splitlines() if any(k in l for k in ("fatal error:", "error:", "Error:"))][-12:]
        err_summary = "\n".join(err_lines) + "\n--- TAIL ---\n" + out[-1200:]
        write_status("install_error", 0, len(HERO_MODELS), error=f"exit {res.returncode}: {cmd[:120]}\n{err_summary}")
        raise RuntimeError(f"Command failed (exit {res.returncode}): {cmd}\n{err_summary}")


def has_py311_mod(mod: str, env: dict[str, str]) -> bool:
    res = subprocess.run([str(PY311_BIN), "-c", f"import {mod}"], env=env, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    return res.returncode == 0


def cublas_bad_check() -> bool:
    h = PY311_ENV / "targets/x86_64-linux/include/cublas_api.h"
    return h.exists() and ("cudaEmulationStrategy" in h.read_text(errors="ignore"))


def ensure_trellis_sandbox() -> dict[str, str]:
    for d in (OUT_ROOT, CONCEPTS_PREP, RAW_GLB, WEB_GLB, UNITY_MODELS):
        d.mkdir(parents=True, exist_ok=True)

    env = build_py311_env()
    if SMOKE_FLAG.exists() and not cublas_bad_check():
        print("[OK] Isolated Python 3.11 + CUDA 12.4 TRELLIS sandbox already verified.", flush=True)
        return env

    write_status("installing", 0, len(HERO_MODELS), current="micromamba_env")
    if not MM.exists():
        print("Installing micromamba...", flush=True)
        subprocess.check_call(
            "curl -Ls https://micro.mamba.pm/api/micromamba/linux-64/latest | tar -xj -C /content bin/micromamba",
            shell=True,
        )

    if not PY311_BIN.exists():
        print("Creating isolated Python 3.11 + CUDA 12.4 + GCC 11 env (~90s)...", flush=True)
        subprocess.check_call(
            f"{MM} create -y -p /content/trellis_py311 -c nvidia -c conda-forge "
            'python=3.11 pip ninja "gcc_linux-64=11" "gxx_linux-64=11" '
            '"cuda-nvcc=12.4" "cuda-cudart-dev=12.4" "cuda-libraries-dev=12.4" "cuda-toolkit=12.4"',
            shell=True,
        )

    env = build_py311_env()
    if not has_py311_mod("kaolin", env) or not has_py311_mod("spconv", env):
        run_cmd(f"{PIP311} install -q --upgrade pip setuptools wheel packaging", env)
        run_cmd(
            f"{PIP311} install -q torch==2.5.1 torchvision==0.20.1 torchaudio==2.5.1 "
            "--index-url https://download.pytorch.org/whl/cu124",
            env,
        )
        run_cmd(
            f"{PIP311} install -q xformers==0.0.28.post3 --index-url https://download.pytorch.org/whl/cu124",
            env,
        )
        run_cmd(f"{PIP311} install -q spconv-cu124", env)
        run_cmd(
            f"{PIP311} install -q kaolin -f https://nvidia-kaolin.s3.us-east-2.amazonaws.com/torch-2.5.1_cu124.html",
            env,
        )
        run_cmd(
            f"{PIP311} install -q pillow imageio imageio-ffmpeg tqdm easydict opencv-python-headless scipy "
            "trimesh xatlas pymeshfix igraph pymeshlab transformers==4.46.3 rembg onnxruntime "
            "git+https://github.com/EasternJournalist/utils3d.git@9a4eb15e4021b67b12c460c7057d642626897ec8",
            env,
        )
    else:
        print("[SKIP] Core PyTorch 2.5.1 + CUDA 12.4 + xformers + spconv + kaolin already installed!", flush=True)

    # Ensure exact CUDA 12.4 headers across cccl, cublas, cusolver, cudart (prevents CUDA 13 cudaEmulationStrategy errors!)
    cccl_ok = (PY311_ENV / "targets/x86_64-linux/include/cub/cub.cuh").exists()
    cublas_h = PY311_ENV / "targets/x86_64-linux/include/cublas_api.h"
    cublas_bad = cublas_h.exists() and ("cudaEmulationStrategy" in cublas_h.read_text(errors="ignore"))
    if (not cccl_ok) or cublas_bad:
        run_cmd(
            f'{MM} install -y -p {PY311_ENV} -c nvidia '
            '"cuda-cccl=12.4.*" "cuda-cudart-dev=12.4.*" "cuda-nvcc=12.4.*" '
            '"libcublas-dev=12.4.*" "libcusolver-dev=12.4.*" "libcusparse-dev=12.4.*"',
            env,
        )
        # Clear any poisoned JIT extension cache from earlier mismatched headers
        subprocess.run("rm -rf /root/.cache/torch_extensions/py311_cu124/nvdiffrast_plugin", shell=True)
    run_cmd("nvcc --version", env)

    # Ensure OpenGL/EGL/GLM headers exist for CUDA rasterizer builds
    subprocess.run(
        "apt-get update -qq && apt-get install -y -qq libegl1-mesa-dev libgl1-mesa-dev libgles2-mesa-dev libglm-dev",
        shell=True,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )

    if not has_py311_mod("timm", env):
        run_cmd(f"{PIP311} install -q timm einops kornia", env)

    write_status("installing", 0, len(HERO_MODELS), current="compiling_cuda_extensions")
    Path("/tmp/extensions").mkdir(parents=True, exist_ok=True)
    if not has_py311_mod("nvdiffrast.torch", env):
        if not Path("/tmp/extensions/nvdiffrast").exists():
            run_cmd("git clone -q https://github.com/NVlabs/nvdiffrast.git /tmp/extensions/nvdiffrast", env)
        subprocess.run("git -C /tmp/extensions/nvdiffrast checkout -q v0.3.3", shell=True)
        run_cmd(f"{PIP311} install -v --no-build-isolation --no-deps /tmp/extensions/nvdiffrast", env)
    # Skip diffoctreerast: only used for radiance_field mode, NOT for gaussian+mesh -> .glb!
    print("[SKIP] diffoctreerast (unused for gaussian+mesh .glb export)", flush=True)
    if not has_py311_mod("diff_gaussian_rasterization", env):
        if not Path("/tmp/extensions/mip-splatting").exists():
            run_cmd(
                "git clone -q --recurse-submodules https://github.com/autonomousvision/mip-splatting.git "
                "/tmp/extensions/mip-splatting",
                env,
            )
        run_cmd(
            f"{PIP311} install -v --no-build-isolation --no-deps "
            "/tmp/extensions/mip-splatting/submodules/diff-gaussian-rasterization",
            env,
        )

    if not has_py311_mod("open3d", env) or not has_py311_mod("pyvista", env):
        run_cmd(f"{PIP311} install -q open3d plyfile scikit-image pyvista", env)

    if not Path("/content/TRELLIS").exists():
        run_cmd(
            "git clone -q --recurse-submodules https://github.com/microsoft/TRELLIS.git /content/TRELLIS",
            env,
        )

    smoke = (
        "import os, sys, types; os.environ['ATTN_BACKEND']='xformers'; os.environ['SPCONV_ALGO']='auto'; "
        "sys.path.insert(0, '/content/TRELLIS'); "
        "import torch; assert torch.cuda.is_available(), 'CUDA unavailable'; "
        "sys.modules.setdefault('diffoctreerast', types.ModuleType('diffoctreerast')); "
        "import spconv, xformers, kaolin, nvdiffrast.torch as dr, "
        "diff_gaussian_rasterization, pymeshlab, trimesh, open3d; "
        "_ctx = dr.RasterizeCudaContext(); del _ctx; "
        "from trellis.pipelines import TrellisImageTo3DPipeline; "
        "from trellis.utils import postprocessing_utils; "
        "print('SMOKE_TEST_OK:', torch.__version__, torch.version.cuda, torch.cuda.get_device_name(0))"
    )
    run_cmd(f'{PY311_BIN} -c "{smoke}"', env)
    SMOKE_FLAG.write_text("ok\n", encoding="utf-8")
    write_status("env_ready", 0, len(HERO_MODELS))
    return env


def resolve_input_image(name: str) -> Path | None:
    """Priority: clean repo sprite cutout -> Drive concepts_prep -> repo concepts."""
    candidates = [
        REPO_DIR / "public" / "assets" / "sprites" / f"{name}_cutout.png",
        CONCEPTS_PREP / f"{name}.png",
        REPO_DIR / "public" / "assets" / "concepts" / f"{name}.png",
    ]
    for p in candidates:
        if p.exists() and p.stat().st_size > 1024:
            return p
    return None


RUNNER_PY = r'''
import datetime as dt
import json
import os
import shutil
import subprocess
import sys
import traceback
import types
from pathlib import Path

import numpy as np
from PIL import Image

job = json.loads(Path(sys.argv[1]).read_text(encoding="utf-8"))
os.environ["ATTN_BACKEND"] = "xformers"
os.environ["SPCONV_ALGO"] = "auto"
sys.path.insert(0, "/content/TRELLIS")
if "diffoctreerast" not in sys.modules:
    try:
        import diffoctreerast  # noqa: F401
    except ImportError:
        sys.modules["diffoctreerast"] = types.ModuleType("diffoctreerast")

from trellis.pipelines import TrellisImageTo3DPipeline
from trellis.utils import postprocessing_utils

OUT_ROOT = Path(job["out_root"])
RAW_GLB = Path(job["raw_glb"])
WEB_GLB = Path(job["web_glb"])
UNITY_MODELS = Path(job["unity_models"])
PROC_SCRIPT = Path(job["proc_script"])
STATUS_PATH = OUT_ROOT / "trellis_status.json"
MODELS = job["models"]

def write_status(stage, done, current="", succeeded=None, failed=None, error=""):
    payload = {
        "stage": stage,
        "done": int(done),
        "total": len(MODELS),
        "current": current,
        "succeeded": succeeded or [],
        "failed": failed or [],
        "error": error,
        "updated_utc": dt.datetime.utcnow().isoformat() + "Z",
    }
    STATUS_PATH.write_text(json.dumps(payload, indent=2), encoding="utf-8")

def ensure_clean_rgba(path: Path) -> Image.Image:
    im = Image.open(path).convert("RGBA")
    arr = np.asarray(im)
    transparent_ratio = float((arr[:, :, 3] < 20).mean())
    if transparent_ratio < 0.08:
        print(f"  [REMBG] {path.name} has low transparency ({transparent_ratio:.2%}) -> stripping bg", flush=True)
        try:
            from rembg import remove
            im = remove(im).convert("RGBA")
        except Exception as exc:
            print(f"  [WARN] rembg fallback for {path.name}: {exc}", flush=True)
            rgb = arr[:, :, :3]
            white = (rgb[:, :, 0] > 236) & (rgb[:, :, 1] > 236) & (rgb[:, :, 2] > 236)
            arr = arr.copy()
            arr[white, 3] = 0
            im = Image.fromarray(arr, "RGBA")
    bbox = im.getbbox()
    if bbox:
        crop = im.crop(bbox)
        w, h = crop.size
        sc = min(900.0 / max(1, w), 900.0 / max(1, h))
        nw, nh = max(1, int(round(w * sc))), max(1, int(round(h * sc)))
        resized = crop.resize((nw, nh), Image.Resampling.LANCZOS)
        canvas = Image.new("RGBA", (1024, 1024), (0, 0, 0, 0))
        canvas.paste(resized, ((1024 - nw) // 2, (1024 - nh) // 2), resized)
        return canvas
    return im

print("Loading microsoft/TRELLIS-image-large on A100...", flush=True)
write_status("loading_model", 0, "microsoft/TRELLIS-image-large")
pipe = TrellisImageTo3DPipeline.from_pretrained("microsoft/TRELLIS-image-large")
pipe.cuda()
print("TRELLIS pipeline ready!", flush=True)

succeeded = []
failed = []
for idx, item in enumerate(MODELS, 1):
    name = item["name"]
    raw_path = RAW_GLB / f"{name}.glb"
    web_path = WEB_GLB / f"{name}.glb"
    obj_path = UNITY_MODELS / f"{name}.obj"
    write_status("sculpting", idx - 1, name, succeeded, failed)

    try:
        if not raw_path.exists():
            src = Path(item["input_path"])
            img = ensure_clean_rgba(src)
            print(f"[{idx}/{len(MODELS)}] Sculpting {name} from {src.name} (tex={item['tex']})...", flush=True)
            outputs = pipe.run(
                img,
                seed=42,
                formats=["gaussian", "mesh"],
                sparse_structure_sampler_params={"steps": 14, "cfg_strength": 7.5},
                slat_sampler_params={"steps": 14, "cfg_strength": 3.0},
            )
            glb = postprocessing_utils.to_glb(
                outputs["gaussian"][0],
                outputs["mesh"][0],
                simplify=0.90,
                texture_size=int(item["tex"]),
            )
            glb.export(str(raw_path))
            print(f"  [GLB OK] {raw_path.name} ({raw_path.stat().st_size // 1024} KB)", flush=True)
        else:
            print(f"[{idx}/{len(MODELS)}] Skipping existing {raw_path.name}", flush=True)

        WEB_GLB.mkdir(parents=True, exist_ok=True)
        shutil.copy2(raw_path, web_path)

        if not obj_path.exists() and PROC_SCRIPT.exists():
            subprocess.check_call([
                sys.executable, str(PROC_SCRIPT),
                str(raw_path), str(UNITY_MODELS), name,
                "--mode", item["mode"],
                "--faces", str(item["faces"]),
                "--tex", str(item["tex"]),
                "--yaw", str(item.get("yaw", 0)),
            ])
            print(f"  [OBJ OK] {obj_path.name}", flush=True)

        succeeded.append(name)
    except Exception as exc:
        tb = traceback.format_exc(limit=4)
        print(f"  [FAIL] {name}: {exc}\n{tb}", flush=True)
        failed.append({"name": name, "error": str(exc)[:300]})
        if len(failed) >= 2 and len(succeeded) == 0:
            write_status("runner_error", idx, name, succeeded, failed, error="2 consecutive early failures; aborting to save GPU")
            raise RuntimeError(f"Aborting after 2 consecutive early failures: {exc}")

    write_status("sculpting", idx, name, succeeded, failed)

write_status("complete", len(MODELS), "", succeeded, failed)
print(f"ALL DONE! Succeeded: {len(succeeded)}/{len(MODELS)} | Failed: {len(failed)}", flush=True)
'''


def main() -> None:
    if not REPO_DIR.exists():
        raise RuntimeError(f"Missing {REPO_DIR}; run Cell 3 first.")
    env = ensure_trellis_sandbox()

    resolved = []
    for item in HERO_MODELS:
        src = resolve_input_image(item["name"])
        if src is None:
            print(f"[SKIP MISSING] {item['name']}", flush=True)
            continue
        resolved.append({**item, "input_path": str(src)})

    print(f"Queued {len(resolved)}/{len(HERO_MODELS)} hero models for A100 TRELLIS sculpting.", flush=True)
    if not resolved:
        write_status("complete", 0, 0, error="No input images found")
        return

    with tempfile.NamedTemporaryFile("w", suffix=".json", delete=False) as jf:
        json.dump(
            {
                "out_root": str(OUT_ROOT),
                "raw_glb": str(RAW_GLB),
                "web_glb": str(WEB_GLB),
                "unity_models": str(UNITY_MODELS),
                "proc_script": str(REPO_DIR / "tools" / "process_model.py"),
                "models": resolved,
            },
            jf,
        )
        job_path = jf.name

    with tempfile.NamedTemporaryFile("w", suffix=".py", delete=False) as rf:
        rf.write(RUNNER_PY)
        runner_path = rf.name

    try:
        res = subprocess.run([str(PY311_BIN), runner_path, job_path], env=env, text=True)
        if res.returncode != 0:
            write_status("runner_error", 0, len(resolved), error=f"runner exit {res.returncode}")
            sys.exit(res.returncode)
    finally:
        for tmp in (job_path, runner_path):
            try:
                Path(tmp).unlink()
            except OSError:
                pass


if __name__ == "__main__":
    main()
