"""Sync finished Colab AI Ultra assets from Google Drive straight into the game.

Uses the bare `gdrive` CLI (`gdrive readonly ls` / `gdrive readonly download`) so
no extra OAuth setup is needed. Skips already-downloaded files unless `--overwrite`
is passed, skips raw/private `master_song` cutouts, and automatically rebuilds
`public/assets/concepts/manifest.json` whenever new concept PNGs arrive.
"""

from __future__ import annotations

import argparse
import json
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DEFAULT_FOLDER_ID = "1lQJwn5h80JsQs5SBLtQlmQAOfn9Pt5MN"  # SongsKungFu_3D_Factory/portal_ultra_1000

FOLDER_TARGETS: dict[str, tuple[Path, tuple[str, ...]]] = {
    "concepts_prep": (ROOT / "public" / "assets" / "concepts", (".png",)),
    "web_glb": (ROOT / "public" / "assets" / "models", (".glb",)),
    "unity_models": (ROOT / "imported_pack" / "unity_models", (".obj", ".mtl", ".png")),
    "contact_sheets": (ROOT / "imported_pack" / "contact_sheets", (".jpg", ".png")),
}


def run_gdrive_ls(folder_id: str, max_items: int) -> list[dict]:
    cmd = ["gdrive", "readonly", "ls", folder_id, "--max", str(max_items), "--json"]
    proc = subprocess.run(cmd, capture_output=True, text=True, check=False)
    if proc.returncode != 0:
        raise RuntimeError(f"gdrive ls failed ({proc.returncode}): {proc.stderr.strip() or proc.stdout.strip()}")
    data = json.loads(proc.stdout or "[]")
    return data if isinstance(data, list) else []


def main() -> None:
    parser = argparse.ArgumentParser(description="Sync Colab Drive outputs into Song's Kung Fu Portal")
    parser.add_argument("--folder-id", default=DEFAULT_FOLDER_ID, help="Google Drive folder ID")
    parser.add_argument("--dry-run", action="store_true", help="List what would download without writing files")
    parser.add_argument("--overwrite", action="store_true", help="Re-download files that already exist locally")
    parser.add_argument("--max-files", type=int, default=500, help="Max files to list per subfolder")
    args = parser.parse_args()

    print(f"Checking Drive folder: {args.folder_id}")
    top_entries = run_gdrive_ls(args.folder_id, 100)
    subfolders = {
        e["name"]: e["id"]
        for e in top_entries
        if e.get("mimeType") == "application/vnd.google-apps.folder"
    }

    total_remote = 0
    total_downloaded = 0
    new_concepts = 0

    for sub_name, (dest_dir, exts) in FOLDER_TARGETS.items():
        sub_id = subfolders.get(sub_name)
        if not sub_id:
            print(f"  [{sub_name}] not present on Drive yet.")
            continue

        entries = run_gdrive_ls(sub_id, args.max_files)
        files = [
            e for e in entries
            if e.get("mimeType") != "application/vnd.google-apps.folder"
            and Path(e.get("name", "")).suffix.lower() in exts
        ]
        total_remote += len(files)
        sub_new = 0
        sub_skipped = 0

        if not args.dry_run:
            dest_dir.mkdir(parents=True, exist_ok=True)

        for f in files:
            name = f["name"]
            stem = Path(name).stem.lower()
            # Privacy guardrail: never pull raw personal photo cutouts into public concepts
            if sub_name == "concepts_prep" and (stem == "master_song" or stem.startswith("master_song_ref")):
                sub_skipped += 1
                continue
            out_path = dest_dir / name
            if out_path.exists() and not args.overwrite:
                sub_skipped += 1
                continue
            if args.dry_run:
                print(f"    [DRY-RUN] would download {sub_name}/{name} -> {out_path.relative_to(ROOT)}")
                sub_new += 1
                continue
            dl = subprocess.run(
                ["gdrive", "readonly", "download", f["id"], "--out", str(out_path)],
                capture_output=True,
                text=True,
                check=False,
            )
            if dl.returncode != 0:
                print(f"    [WARN] failed {name}: {dl.stderr.strip()}")
                continue
            sub_new += 1
            total_downloaded += 1
            if sub_name == "concepts_prep":
                new_concepts += 1

        print(f"  [{sub_name}] remote={len(files)} | {'would_fetch' if args.dry_run else 'downloaded'}={sub_new} | skipped={sub_skipped}")

    print(f"Summary: {total_remote} matching remote files | {'dry-run complete' if args.dry_run else f'{total_downloaded} downloaded'}.")

    if new_concepts > 0 and not args.dry_run:
        manifest_script = ROOT / "scripts" / "build_concept_manifest.py"
        if manifest_script.exists():
            print(f"Refreshing concept manifest ({new_concepts} new PNGs)...")
            uv_bin = shutil.which("uv")
            cmd = (
                [uv_bin, "run", "--with", "pillow", "python", str(manifest_script)]
                if uv_bin
                else [sys.executable, str(manifest_script)]
            )
            subprocess.check_call(cmd)


if __name__ == "__main__":
    main()
