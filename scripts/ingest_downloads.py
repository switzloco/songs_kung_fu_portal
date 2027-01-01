"""Ingest newly downloaded Song's Kung Fu photos/videos from ~/Downloads into raw_media/.

`raw_media/` is gitignored so personal studio photos and student videos NEVER enter
the public repository. Extracts keyframes from any `.mp4`/`.mov` using `ffmpeg` so
you can inspect lighting, mat colors, mirror spacing, and weapon racks locally.
"""

from __future__ import annotations

import argparse
import shutil
import subprocess
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
RAW_DIR = ROOT / "raw_media"
FRAMES_DIR = RAW_DIR / "keyframes"


def extract_zip(zip_path: Path, dest: Path) -> None:
    print(f"Extracting {zip_path.name} -> {dest}")
    with zipfile.ZipFile(zip_path, "r") as zf:
        zf.extractall(dest)


def extract_keyframes(video_path: Path, every_sec: float = 8.0, max_frames: int = 3) -> None:
    out_dir = FRAMES_DIR / video_path.stem
    if out_dir.exists() and any(out_dir.glob("*.jpg")):
        print(f"  {video_path.name}: keyframes already cached")
        return
    out_dir.mkdir(parents=True, exist_ok=True)
    cmd = [
        "ffmpeg", "-y", "-i", str(video_path),
        "-vf", f"fps=1/{every_sec},scale=1280:-1",
        "-frames:v", str(max_frames),
        "-q:v", "3",
        str(out_dir / "frame_%04d.jpg"),
    ]
    subprocess.run(cmd, check=False, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    count = len(list(out_dir.glob("*.jpg")))
    print(f"  {video_path.name}: extracted {count} keyframes")


def main() -> None:
    parser = argparse.ArgumentParser(description="Ingest local studio photos/videos into gitignored raw_media/")
    parser.add_argument("--downloads", type=Path, default=Path.home() / "Downloads")
    parser.add_argument("--every-sec", type=float, default=8.0)
    parser.add_argument("--max-frames", type=int, default=3)
    args = parser.parse_args()

    RAW_DIR.mkdir(parents=True, exist_ok=True)
    FRAMES_DIR.mkdir(parents=True, exist_ok=True)

    found = 0
    for item in sorted(args.downloads.iterdir()) if args.downloads.exists() else []:
        low = item.name.lower()
        if low.endswith((".crdownload", ".part")):
            print(f"Skipping in-progress download: {item.name}")
            continue
        if low.endswith(".zip"):
            dest = RAW_DIR / item.stem
            dest.mkdir(parents=True, exist_ok=True)
            extract_zip(item, dest)
            found += 1
        elif low.endswith((".jpg", ".jpeg", ".png", ".heic", ".mp4", ".mov")):
            dst = RAW_DIR / item.name
            if not dst.exists():
                shutil.copy2(item, dst)
            found += 1

    for vid in sorted(RAW_DIR.rglob("*")):
        if vid.suffix.lower() in {".mp4", ".mov"} and vid.is_file():
            extract_keyframes(vid, every_sec=args.every_sec, max_frames=args.max_frames)

    print(f"Done. Processed {found} item(s) into {RAW_DIR} (gitignored).")


if __name__ == "__main__":
    main()
