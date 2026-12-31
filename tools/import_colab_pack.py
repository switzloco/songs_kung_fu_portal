"""Import a downloaded Colab 3D Pack zip into Song's Kung Fu Portal.

Unpacks:
  - `.glb` models -> `public/assets/models/<name>.glb` (loaded live by ModelLibrary.ts)
  - `concepts_prep/*.png` -> `public/assets/concepts/<name>.png`
  - `unity_models/*.obj` + `*_tex.png` -> `imported_pack/unity_models/` (ready for Quest Unity project!)
Then regenerates `public/assets/concepts/manifest.json`.
"""

from __future__ import annotations

import argparse
import shutil
import subprocess
import sys
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CONCEPTS_OUT = ROOT / "public" / "assets" / "concepts"
MODELS_OUT = ROOT / "public" / "assets" / "models"
IMPORTED_UNITY = ROOT / "imported_pack" / "unity_models"


def main() -> None:
    parser = argparse.ArgumentParser(description="Import SongsKungFu_Portal_Pack.zip from Colab")
    parser.add_argument("bundle_zip", type=Path)
    args = parser.parse_args()

    extract_dir = ROOT / "imported_pack" / "raw_extract"
    if extract_dir.exists():
        shutil.rmtree(extract_dir)
    extract_dir.mkdir(parents=True, exist_ok=True)
    CONCEPTS_OUT.mkdir(parents=True, exist_ok=True)
    MODELS_OUT.mkdir(parents=True, exist_ok=True)
    IMPORTED_UNITY.mkdir(parents=True, exist_ok=True)

    with zipfile.ZipFile(args.bundle_zip, "r") as zf:
        zf.extractall(extract_dir)

    n_glb = 0
    for glb in extract_dir.rglob("*.glb"):
        shutil.copy2(glb, MODELS_OUT / glb.name)
        n_glb += 1

    n_img = 0
    for png in extract_dir.rglob("concepts_prep/*.png"):
        if png.stem.startswith("master_song"):
            continue
        shutil.copy2(png, CONCEPTS_OUT / png.name)
        n_img += 1

    n_obj = 0
    for f in extract_dir.rglob("unity_models/*"):
        if f.is_file():
            shutil.copy2(f, IMPORTED_UNITY / f.name)
            if f.suffix == ".obj":
                n_obj += 1

    print(f"Imported {n_glb} GLB models, {n_img} concept PNGs, {n_obj} Quest Unity OBJs.")
    manifest_script = ROOT / "scripts" / "build_concept_manifest.py"
    if manifest_script.exists():
        subprocess.check_call([sys.executable, str(manifest_script)])


if __name__ == "__main__":
    main()
