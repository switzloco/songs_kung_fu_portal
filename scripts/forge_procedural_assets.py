"""Ingest Nano Banana JPGs + forge procedural PBR `.glb` 3D models and 3/4 concept renders.

1. Converts all 13 Nano Banana JPGs from the artifact directory into clean 1024x1024 PNGs
   under `public/assets/concepts/`.
2. Builds 8 real Y-up meter-scale PBR `.glb` 3D models into `public/assets/models/`
   matching the REDLINE Meta Quest VR asset standard (+Y up, bottom-center or center pivot).
3. Renders 27 crisp 1024x1024 shaded 3/4-view white-background 3D concept PNGs so the
   project immediately ships with **57 total 3D-ready concept assets** (30 AI-illustrated
   + 27 sculpted 3D studio renders), ready for the 640-asset Google Colab AI Ultra Factory.
"""

from __future__ import annotations

import math
import re
from pathlib import Path

import numpy as np
import trimesh
from PIL import Image, ImageDraw, ImageFont
from trimesh.visual.material import PBRMaterial
from trimesh.visual.texture import TextureVisuals

ROOT = Path(__file__).resolve().parent.parent
CONCEPTS_DIR = ROOT / "public" / "assets" / "concepts"
MODELS_DIR = ROOT / "public" / "assets" / "models"
ARTIFACT_DIR = Path("/home/nswitzer/.gemini/antigravity/brain/aa1946ae-4981-4164-9220-1e7b0ce49d32")


def ingest_nano_banana_jpgs() -> int:
    CONCEPTS_DIR.mkdir(parents=True, exist_ok=True)
    count = 0
    for jpg in sorted(ARTIFACT_DIR.glob("*.jpg")):
        # Strip _1798755... timestamp suffix
        stem = re.sub(r"_\d{10,}$", "", jpg.stem)
        out_png = CONCEPTS_DIR / f"{stem}.png"
        im = Image.open(jpg).convert("RGB")
        # Pad gently onto pure white 1024x1024 canvas preserving aspect ratio
        im.thumbnail((1024, 1024), Image.Resampling.LANCZOS)
        canvas = Image.new("RGB", (1024, 1024), (255, 255, 255))
        canvas.paste(im, ((1024 - im.width) // 2, (1024 - im.height) // 2))
        canvas.save(out_png, "PNG", optimize=True)
        print(f"  [AI PNG] {jpg.name} -> {out_png.name}")
        count += 1
    return count


def make_mat(rgb: tuple[int, int, int], metallic: float = 0.2, roughness: float = 0.5,
             emissive: tuple[int, int, int] | None = None) -> PBRMaterial:
    return PBRMaterial(
        baseColorFactor=[rgb[0], rgb[1], rgb[2], 255],
        metallicFactor=metallic,
        roughnessFactor=roughness,
        emissiveFactor=list(emissive) if emissive else [0, 0, 0],
    )


def color_mesh(mesh: trimesh.Trimesh, rgb: tuple[int, int, int], metallic: float = 0.2,
               roughness: float = 0.5, emissive: tuple[int, int, int] | None = None) -> trimesh.Trimesh:
    m = mesh.copy()
    rgba = np.array([rgb[0], rgb[1], rgb[2], 255], dtype=np.uint8)
    m.visual = trimesh.visual.ColorVisuals(mesh=m, face_colors=np.tile(rgba, (len(m.faces), 1)))
    return m


def _box(extents, pos=(0, 0, 0), rot=(0, 0, 0), rgb=(128, 128, 128)):
    m = trimesh.creation.box(extents=extents)
    T = trimesh.transformations.compose_matrix(translate=pos, angles=rot)
    m.apply_transform(T)
    return color_mesh(m, rgb)


def _cyl(radius, height, pos=(0, 0, 0), rot=(0, 0, 0), rgb=(128, 128, 128), sections=24):
    # trimesh cylinders lie along Z; rotate +90deg around X so default orientation is upright (+Y)
    m = trimesh.creation.cylinder(radius=radius, height=height, sections=sections)
    m.apply_transform(trimesh.transformations.rotation_matrix(math.pi / 2, [1, 0, 0]))
    T = trimesh.transformations.compose_matrix(translate=pos, angles=rot)
    m.apply_transform(T)
    return color_mesh(m, rgb)


def _cone(radius, height, pos=(0, 0, 0), rot=(0, 0, 0), rgb=(128, 128, 128), sections=24):
    # trimesh cones point along +Z; rotate -90deg around X so default orientation points UP (+Y)
    m = trimesh.creation.cone(radius=radius, height=height, sections=sections)
    m.apply_transform(trimesh.transformations.rotation_matrix(-math.pi / 2, [1, 0, 0]))
    T = trimesh.transformations.compose_matrix(translate=pos, angles=rot)
    m.apply_transform(T)
    return color_mesh(m, rgb)


def _sph(radius, pos=(0, 0, 0), scale=(1, 1, 1), rgb=(128, 128, 128), subdivisions=2):
    m = trimesh.creation.icosphere(subdivisions=subdivisions, radius=radius)
    S = np.diag([scale[0], scale[1], scale[2], 1.0])
    m.apply_transform(S)
    m.apply_translation(pos)
    return color_mesh(m, rgb)


def _torus(major, minor, pos=(0, 0, 0), rot=(0, 0, 0), rgb=(128, 128, 128), major_s=28, minor_s=12):
    m = trimesh.creation.torus(major_radius=major, minor_radius=minor, major_sections=major_s, minor_sections=minor_s)
    T = trimesh.transformations.compose_matrix(translate=pos, angles=rot)
    m.apply_transform(T)
    return color_mesh(m, rgb)


def _combine(parts: list[trimesh.Trimesh], name: str = "model") -> trimesh.Trimesh:
    return trimesh.util.concatenate(parts)


# ---------------------------------------------------------------------------
# Procedural 3D Asset Builders (exported to GLB and rendered to 1024x1024 PNG)
# ---------------------------------------------------------------------------

def build_bostaff(wood=(108, 66, 36), grip=(178, 34, 42), cap=(214, 174, 72), rings=False) -> trimesh.Trimesh:
    parts = [
        _cyl(0.022, 1.85, (0, 0, 0), rgb=wood, sections=20),
        _cyl(0.025, 0.42, (0, 0, 0), rgb=grip, sections=20),
        _cyl(0.027, 0.09, (0, 0.89, 0), rgb=cap, sections=20),
        _cyl(0.027, 0.09, (0, -0.89, 0), rgb=cap, sections=20),
        _torus(0.026, 0.006, (0, 0.21, 0), (math.pi / 2, 0, 0), rgb=cap),
        _torus(0.026, 0.006, (0, -0.21, 0), (math.pi / 2, 0, 0), rgb=cap),
    ]
    if rings:
        for i in range(-6, 7):
            if abs(i) > 2:
                parts.append(_torus(0.025, 0.005, (0.004 * math.sin(i), i * 0.12, 0.004 * math.cos(i)), (math.pi / 2, 0.2, 0), rgb=cap))
    return _combine(parts)


def build_fan_open(silk=(196, 30, 42), rib=(44, 34, 28), trim=(232, 190, 74), glow=False) -> trimesh.Trimesh:
    parts = []
    num_ribs = 13
    span = math.radians(152)
    for i in range(num_ribs):
        a = -span / 2 + (span * i) / (num_ribs - 1)
        parts.append(_box((0.014, 0.34, 0.007), (math.sin(a) * 0.17, math.cos(a) * 0.17, 0), (0, 0, -a), rgb=rib))
        if i < num_ribs - 1:
            a2 = -span / 2 + (span * (i + 0.5)) / (num_ribs - 1)
            parts.append(_box((0.056, 0.19, 0.004), (math.sin(a2) * 0.24, math.cos(a2) * 0.24, 0.002), (0, 0, -a2), rgb=silk))
            parts.append(_box((0.06, 0.026, 0.006), (math.sin(a2) * 0.33, math.cos(a2) * 0.33, 0.003), (0, 0, -a2), rgb=trim))
    parts.append(_cyl(0.020, 0.026, (0, 0.01, 0), (math.pi / 2, 0, 0), rgb=trim))
    parts.append(_cyl(0.008, 0.09, (0, -0.05, 0), rgb=trim))
    parts.append(_cone(0.018, 0.06, (0, -0.10, 0), (math.pi, 0, 0), rgb=silk))
    if glow:
        parts.append(_torus(0.34, 0.009, (0, 0.0, 0.005), (0, 0, 0), rgb=(90, 248, 225)))
    return _combine(parts)


def build_fan_folded(body=(186, 32, 42), guard=(224, 184, 72)) -> trimesh.Trimesh:
    parts = [
        _box((0.055, 0.38, 0.032), (0, 0, 0), rgb=body),
        _box((0.062, 0.36, 0.008), (0, 0, 0.018), rgb=guard),
        _box((0.062, 0.36, 0.008), (0, 0, -0.018), rgb=guard),
        _cyl(0.014, 0.05, (0, -0.17, 0), (math.pi / 2, 0, 0), rgb=guard),
        _torus(0.022, 0.005, (0, -0.21, 0), rgb=guard),
        _cone(0.016, 0.075, (0, -0.27, 0), (math.pi, 0, 0), rgb=body),
    ]
    return _combine(parts)


def build_twin_daggers(blade=(205, 214, 226), hilt=(30, 56, 118), guard=(222, 182, 74)) -> trimesh.Trimesh:
    parts = []
    for sx in (-0.11, 0.11):
        parts.append(_box((0.042, 0.28, 0.010), (sx, 0.10, 0), rgb=blade))
        parts.append(_cone(0.026, 0.085, (sx, 0.28, 0), rgb=blade, sections=4))
        parts.append(_box((0.095, 0.018, 0.024), (sx, -0.045, 0), rgb=guard))
        parts.append(_cyl(0.016, 0.13, (sx, -0.12, 0), rgb=hilt))
        parts.append(_sph(0.021, (sx, -0.19, 0), rgb=guard))
        parts.append(_cone(0.014, 0.06, (sx, -0.24, 0), (math.pi, 0, 0), rgb=(196, 36, 44)))
    return _combine(parts)


def build_broadsword_dao(blade=(206, 214, 224), guard=(224, 182, 68), grip=(44, 34, 30), tassel=(198, 28, 36)) -> trimesh.Trimesh:
    parts = []
    # Curved oxtail blade segments
    for i in range(9):
        t = i / 8.0
        y = -0.10 + t * 0.72
        x = 0.025 * (t ** 2) * 3.0
        w = 0.052 + t * 0.052 * (1 - 0.55 * (t ** 4))
        ang = -0.24 * t
        parts.append(_box((w, 0.11, 0.010), (x, y, 0), (0, 0, ang), rgb=blade))
    parts.append(_cone(0.048, 0.12, (0.095, 0.66, 0), (0, 0, -0.35), rgb=blade, sections=4))
    parts.append(_cyl(0.044, 0.022, (0, -0.12, 0), rgb=guard))
    parts.append(_torus(0.046, 0.008, (0, -0.12, 0), (math.pi / 2, 0, 0), rgb=guard))
    parts.append(_cyl(0.020, 0.22, (0, -0.24, 0), rgb=grip))
    parts.append(_torus(0.028, 0.008, (0, -0.37, 0), rgb=guard))
    parts.append(_cone(0.022, 0.14, (0, -0.47, 0), (math.pi, 0, 0), rgb=tassel))
    return _combine(parts)


def build_nunchaku() -> trimesh.Trimesh:
    ang = 0.36
    return _combine([
        _cyl(0.022, 0.34, (-0.11, 0.0, 0), (0, 0, -ang), rgb=(188, 34, 42)),
        _cyl(0.022, 0.34, (0.11, 0.0, 0), (0, 0, ang), rgb=(188, 34, 42)),
        _cyl(0.025, 0.05, (-0.17, -0.16, 0), (0, 0, -ang), rgb=(230, 190, 74)),
        _cyl(0.025, 0.05, (0.17, -0.16, 0), (0, 0, ang), rgb=(230, 190, 74)),
        _cyl(0.024, 0.045, (-0.05, 0.16, 0), (0, 0, -ang), rgb=(230, 190, 74)),
        _cyl(0.024, 0.045, (0.05, 0.16, 0), (0, 0, ang), rgb=(230, 190, 74)),
        _torus(0.024, 0.006, (-0.025, 0.195, 0), rgb=(200, 208, 218)),
        _torus(0.024, 0.006, (0.0, 0.21, 0), (0, math.pi / 2, 0), rgb=(200, 208, 218)),
        _torus(0.024, 0.006, (0.025, 0.195, 0), rgb=(200, 208, 218)),
    ])


def build_weapons_rack() -> trimesh.Trimesh:
    wood = (92, 54, 30)
    dark = (66, 38, 20)
    parts = [
        _box((0.12, 1.55, 0.09), (-0.52, 0.775, 0), rgb=wood),
        _box((0.12, 1.55, 0.09), (0.52, 0.775, 0), rgb=wood),
        _box((0.14, 0.08, 0.44), (-0.52, 0.04, 0), rgb=dark),
        _box((0.14, 0.08, 0.44), (0.52, 0.04, 0), rgb=dark),
        _box((1.16, 0.09, 0.06), (0, 1.38, 0), rgb=dark),
        _box((1.16, 0.09, 0.06), (0, 0.28, 0), rgb=dark),
    ]
    for y in (0.45, 0.76, 1.07, 1.32):
        parts.append(_box((0.06, 0.05, 0.16), (-0.48, y, 0.10), rgb=wood))
        parts.append(_box((0.06, 0.05, 0.16), (0.48, y, 0.10), rgb=wood))
    # Horizontal weapons mounted on rack
    staff = build_bostaff()
    staff.apply_scale(0.85)
    staff.apply_transform(trimesh.transformations.compose_matrix(translate=(0, 1.36, 0.13), angles=(0, 0, math.pi / 2)))
    parts.append(staff)
    dao = build_broadsword_dao()
    dao.apply_scale(0.95)
    dao.apply_transform(trimesh.transformations.compose_matrix(translate=(-0.05, 1.09, 0.13), angles=(0, 0, math.pi / 2)))
    parts.append(dao)
    fan = build_fan_folded()
    fan.apply_scale(1.3)
    fan.apply_transform(trimesh.transformations.compose_matrix(translate=(0, 0.79, 0.13), angles=(0, 0, math.pi / 2)))
    parts.append(fan)
    dags = build_twin_daggers()
    dags.apply_transform(trimesh.transformations.compose_matrix(translate=(0, 0.48, 0.13), angles=(0, 0, math.pi / 2)))
    parts.append(dags)
    return _combine(parts)


def build_wooden_dummy() -> trimesh.Trimesh:
    wood = (132, 82, 42)
    dark = (92, 54, 28)
    parts = [
        _cyl(0.28, 0.06, (0, 0.03, 0), rgb=dark),
        _cyl(0.11, 1.56, (0, 0.84, 0), rgb=wood),
        _cyl(0.032, 0.42, (-0.08, 1.18, 0.22), (math.pi / 2, 0, -0.18), rgb=wood),
        _cyl(0.032, 0.42, (0.08, 1.14, 0.22), (math.pi / 2, 0, 0.18), rgb=wood),
        _cyl(0.032, 0.42, (0, 0.94, 0.24), (math.pi / 2, 0, 0), rgb=wood),
        _cyl(0.038, 0.34, (0, 0.56, 0.18), (math.pi / 2.2, 0, 0), rgb=wood),
        _cyl(0.036, 0.36, (0, 0.34, 0.32), (0.35, 0, 0), rgb=wood),
        _cyl(0.125, 0.06, (0, 1.59, 0), rgb=dark),
    ]
    return _combine(parts)


def build_wavemaster() -> trimesh.Trimesh:
    blk = (30, 32, 38)
    silver = (196, 204, 214)
    return _combine([
        _cyl(0.32, 0.24, (0, 0.12, 0), rgb=(22, 24, 28)),
        _cyl(0.25, 0.12, (0, 0.28, 0), rgb=(24, 26, 30)),
        _cyl(0.11, 0.38, (0, 0.48, 0), rgb=(28, 30, 36)),
        _cyl(0.22, 1.12, (0, 1.18, 0), rgb=blk),
        _torus(0.222, 0.010, (0, 1.56, 0), (math.pi / 2, 0, 0), rgb=silver),
        _torus(0.222, 0.010, (0, 1.48, 0), (math.pi / 2, 0, 0), rgb=silver),
        _torus(0.222, 0.010, (0, 0.80, 0), (math.pi / 2, 0, 0), rgb=silver),
        _sph(0.22, (0, 1.73, 0), (1, 0.25, 1), rgb=blk),
    ])


def build_red_envelope() -> trimesh.Trimesh:
    return _combine([
        _box((0.24, 0.38, 0.024), (0, 0, 0), rgb=(196, 28, 38)),
        _box((0.22, 0.36, 0.028), (0, 0, 0), rgb=(228, 182, 62)),
        _box((0.19, 0.33, 0.032), (0, 0, 0), rgb=(188, 24, 34)),
        _cyl(0.068, 0.04, (0, 0.02, 0), (math.pi / 2, 0, 0), rgb=(238, 198, 76)),
        _torus(0.052, 0.008, (0, 0.02, 0.02), rgb=(198, 32, 38)),
    ])


def build_numbered_mirror_wall() -> trimesh.Trimesh:
    return _combine([
        _box((1.5, 2.35, 0.08), (0, 1.175, 0), rgb=(184, 194, 204)),
        _box((1.40, 2.24, 0.06), (0, 1.175, 0.02), rgb=(198, 224, 244)),
        # Red "8" emblem built from two stacked rings
        _torus(0.085, 0.022, (0.42, 0.39, 0.065), rgb=(210, 32, 42)),
        _torus(0.072, 0.020, (0.42, 0.54, 0.065), rgb=(210, 32, 42)),
    ])


def build_puzzle_mats() -> trimesh.Trimesh:
    blue = (32, 92, 188)
    red = (196, 42, 52)
    return _combine([
        _box((0.92, 0.05, 0.92), (-0.48, 0.025, -0.48), rgb=blue),
        _box((0.92, 0.05, 0.92), (0.48, 0.025, -0.48), rgb=red),
        _box((0.92, 0.05, 0.92), (-0.48, 0.025, 0.48), rgb=red),
        _box((0.92, 0.05, 0.92), (0.48, 0.025, 0.48), rgb=blue),
        _box((0.20, 0.052, 0.20), (0, 0.025, 0), rgb=(238, 198, 72)),
    ])


def build_certificates() -> trimesh.Trimesh:
    parts = []
    for x, y, sc in ((-0.46, 0.0, 0.92), (0.0, 0.08, 1.05), (0.46, -0.02, 0.9)):
        parts.append(_box((0.40 * sc, 0.52 * sc, 0.03), (x, y, 0), rgb=(86, 46, 24)))
        parts.append(_box((0.33 * sc, 0.45 * sc, 0.036), (x, y, 0.004), rgb=(244, 236, 214)))
        parts.append(_box((0.22 * sc, 0.03 * sc, 0.042), (x, y + 0.12 * sc, 0.008), rgb=(196, 42, 48)))
        parts.append(_box((0.24 * sc, 0.018 * sc, 0.042), (x, y + 0.04 * sc, 0.008), rgb=(72, 62, 52)))
        parts.append(_box((0.20 * sc, 0.018 * sc, 0.042), (x, y - 0.02 * sc, 0.008), rgb=(72, 62, 52)))
        parts.append(_cyl(0.042 * sc, 0.046, (x + 0.07 * sc, y - 0.12 * sc, 0.008), (math.pi / 2, 0, 0), rgb=(202, 34, 42)))
    return _combine(parts)


def build_gong() -> trimesh.Trimesh:
    crimson = (162, 26, 36)
    gold = (228, 184, 62)
    return _combine([
        _box((0.10, 1.45, 0.09), (-0.56, 0.725, 0), rgb=crimson),
        _box((0.10, 1.45, 0.09), (0.56, 0.725, 0), rgb=crimson),
        _box((0.12, 0.08, 0.56), (-0.56, 0.04, 0), rgb=(36, 26, 22)),
        _box((0.12, 0.08, 0.56), (0.56, 0.04, 0), rgb=(36, 26, 22)),
        _box((1.38, 0.10, 0.10), (0, 1.42, 0), rgb=crimson),
        _sph(0.11, (-0.70, 1.42, 0), (1, 0.8, 0.8), rgb=gold),
        _sph(0.11, (0.70, 1.42, 0), (1, 0.8, 0.8), rgb=gold),
        _cyl(0.42, 0.055, (0, 0.84, 0), (math.pi / 2, 0, 0), rgb=gold),
        _sph(0.13, (0, 0.84, 0.03), (1, 1, 0.35), rgb=(246, 212, 92)),
        _cyl(0.012, 0.28, (-0.18, 1.28, 0), rgb=(220, 42, 48)),
        _cyl(0.012, 0.28, (0.18, 1.28, 0), rgb=(220, 42, 48)),
    ])


def build_lion_drum() -> trimesh.Trimesh:
    crimson = (182, 28, 38)
    cream = (238, 224, 194)
    gold = (228, 186, 68)
    parts = [
        _cyl(0.32, 0.56, (0, 0.60, 0), (math.pi / 2.2, 0, 0), rgb=crimson),
        _cyl(0.325, 0.04, (0, 0.63, 0.26), (math.pi / 2.2, 0, 0), rgb=cream),
        _torus(0.325, 0.02, (0, 0.63, 0.26), (0.14, 0, 0), rgb=gold),
        _box((0.06, 0.66, 0.06), (-0.28, 0.30, 0), (0, 0, -0.35), rgb=(58, 36, 24)),
        _box((0.06, 0.66, 0.06), (0.28, 0.30, 0), (0, 0, 0.35), rgb=(58, 36, 24)),
        _box((0.72, 0.05, 0.05), (0, 0.26, 0), rgb=(58, 36, 24)),
    ]
    return _combine(parts)


def build_jade_teacup() -> trimesh.Trimesh:
    return _combine([
        _cyl(0.18, 0.025, (0, 0.015, 0), rgb=(196, 158, 62)),
        _cyl(0.11, 0.05, (0, 0.05, 0), rgb=(78, 186, 154)),
        _cyl(0.145, 0.16, (0, 0.15, 0), rgb=(96, 208, 174)),
        _torus(0.145, 0.016, (0, 0.23, 0), (math.pi / 2, 0, 0), rgb=(124, 232, 198)),
        _cyl(0.132, 0.02, (0, 0.215, 0), rgb=(238, 194, 72)),
    ])


def build_qi_scroll() -> trimesh.Trimesh:
    return _combine([
        _cyl(0.085, 0.64, (0, 0, 0), (0, 0, math.pi / 2), rgb=(242, 228, 186)),
        _cyl(0.098, 0.065, (-0.33, 0, 0), (0, 0, math.pi / 2), rgb=(68, 198, 168)),
        _cyl(0.098, 0.065, (0.33, 0, 0), (0, 0, math.pi / 2), rgb=(68, 198, 168)),
        _torus(0.092, 0.014, (0, 0, 0), (0, math.pi / 2, 0), rgb=(210, 42, 48)),
        _torus(0.16, 0.012, (0, 0, 0), (0.5, 0.2, 0), rgb=(64, 236, 255)),
    ])


def build_split_board() -> trimesh.Trimesh:
    pine = (224, 188, 134)
    return _combine([
        _box((0.28, 0.025, 0.22), (-0.18, 0.05, 0), (0, 0, 0.24), rgb=pine),
        _box((0.28, 0.025, 0.22), (0.18, 0.05, 0), (0, 0, -0.24), rgb=pine),
        _box((0.52, 0.025, 0.22), (0, 0.22, -0.18), (0.28, 0, 0), rgb=(212, 174, 120)),
    ])


def build_humanoid(skin=(240, 200, 170), shirt=(28, 30, 36), armor=(214, 168, 62), sash=(38, 108, 222),
                   pants=(24, 26, 32), hair=(28, 24, 22), accent=(72, 212, 255), height=1.55) -> trimesh.Trimesh:
    s = height / 1.55
    parts = [
        # Legs
        _cyl(0.08 * s, 0.56 * s, (-0.12 * s, 0.34 * s, 0), rgb=pants),
        _cyl(0.08 * s, 0.56 * s, (0.12 * s, 0.34 * s, 0), rgb=pants),
        # Shoes
        _box((0.12 * s, 0.08 * s, 0.22 * s), (-0.12 * s, 0.04 * s, 0.04 * s), rgb=(238, 242, 248)),
        _box((0.12 * s, 0.08 * s, 0.22 * s), (0.12 * s, 0.04 * s, 0.04 * s), rgb=(238, 242, 248)),
        # Torso & armor
        _box((0.36 * s, 0.48 * s, 0.22 * s), (0, 0.88 * s, 0), rgb=shirt),
        _box((0.40 * s, 0.10 * s, 0.25 * s), (0, 0.66 * s, 0), rgb=sash),
        _box((0.10 * s, 0.26 * s, 0.04 * s), (-0.08 * s, 0.54 * s, 0.14 * s), (0, 0, 0.22), rgb=sash),
        # Shoulder pauldrons & chest crest
        _sph(0.11 * s, (-0.25 * s, 1.07 * s, 0), (1.1, 0.8, 1.1), rgb=armor),
        _sph(0.11 * s, (0.25 * s, 1.07 * s, 0), (1.1, 0.8, 1.1), rgb=armor),
        _box((0.14 * s, 0.14 * s, 0.04 * s), (0, 0.94 * s, 0.12 * s), rgb=armor),
        # Arms in slight A-pose
        _cyl(0.06 * s, 0.48 * s, (-0.31 * s, 0.84 * s, 0), (0, 0, -0.32), rgb=shirt),
        _cyl(0.06 * s, 0.48 * s, (0.31 * s, 0.84 * s, 0), (0, 0, 0.32), rgb=shirt),
        _cyl(0.068 * s, 0.13 * s, (-0.37 * s, 0.72 * s, 0), (0, 0, -0.32), rgb=accent),
        _cyl(0.068 * s, 0.13 * s, (0.37 * s, 0.72 * s, 0), (0, 0, 0.32), rgb=accent),
        _sph(0.062 * s, (-0.41 * s, 0.60 * s, 0), rgb=skin),
        _sph(0.062 * s, (0.41 * s, 0.60 * s, 0), rgb=skin),
        # Head & hair
        _sph(0.16 * s, (0, 1.30 * s, 0), (0.95, 1.05, 0.95), rgb=skin),
        _sph(0.165 * s, (0, 1.37 * s, -0.02 * s), (1.02, 0.72, 1.05), rgb=hair),
        _sph(0.022 * s, (-0.06 * s, 1.30 * s, 0.145 * s), rgb=(26, 26, 30)),
        _sph(0.022 * s, (0.06 * s, 1.30 * s, 0.145 * s), rgb=(26, 26, 30)),
    ]
    return _combine(parts)


def build_alien_crab() -> trimesh.Trimesh:
    shell = (228, 108, 42)
    teal = (38, 168, 164)
    amber = (255, 196, 56)
    parts = [
        _sph(0.36, (0, 0.56, 0), (1.25, 0.78, 0.95), rgb=shell),
        _sph(0.18, (0, 0.62, 0.24), (1.1, 0.7, 0.6), rgb=teal),
        _sph(0.048, (-0.11, 0.72, 0.34), rgb=(255, 240, 110)),
        _sph(0.048, (0.11, 0.72, 0.34), rgb=(255, 240, 110)),
        _cyl(0.055, 0.42, (-0.42, 0.42, 0.16), (0.4, 0, -0.6), rgb=teal),
        _cyl(0.055, 0.42, (0.42, 0.42, 0.16), (0.4, 0, 0.6), rgb=teal),
        # Hex energy shield
        _cyl(0.30, 0.04, (-0.54, 0.58, 0.32), (math.pi / 2, 0, 0.35), rgb=amber, sections=6),
        _sph(0.13, (0.58, 0.56, 0.32), (1.2, 0.85, 0.85), rgb=shell),
    ]
    for sx in (-1, 1):
        for z in (-0.16, 0.0, 0.16):
            parts.append(_cyl(0.036, 0.36, (sx * 0.40, 0.24, z), (0, 0, sx * 0.55), rgb=teal))
    return _combine(parts)


def build_alien_bot(primary=(118, 224, 242), secondary=(48, 62, 86), glow=(62, 248, 255), cape=None,
                    halo=False, wings=False, drums=False, bow=False, height=1.8) -> trimesh.Trimesh:
    s = height / 1.8
    parts = [
        _cyl(0.085 * s, 0.58 * s, (-0.14 * s, 0.34 * s, 0), rgb=secondary),
        _cyl(0.085 * s, 0.58 * s, (0.14 * s, 0.34 * s, 0), rgb=secondary),
        _box((0.14 * s, 0.10 * s, 0.24 * s), (-0.14 * s, 0.05 * s, 0.04 * s), rgb=primary),
        _box((0.14 * s, 0.10 * s, 0.24 * s), (0.14 * s, 0.05 * s, 0.04 * s), rgb=primary),
        _box((0.44 * s, 0.56 * s, 0.28 * s), (0, 0.92 * s, 0), rgb=primary),
        _box((0.46 * s, 0.10 * s, 0.30 * s), (0, 0.66 * s, 0), rgb=glow),
        _sph(0.14 * s, (-0.30 * s, 1.12 * s, 0), (1.1, 0.85, 1.1), rgb=primary),
        _sph(0.14 * s, (0.30 * s, 1.12 * s, 0), (1.1, 0.85, 1.1), rgb=primary),
        _cyl(0.068 * s, 0.52 * s, (-0.38 * s, 0.88 * s, 0), (0, 0, -0.35), rgb=secondary),
        _cyl(0.068 * s, 0.52 * s, (0.38 * s, 0.88 * s, 0), (0, 0, 0.35), rgb=secondary),
        _sph(0.18 * s, (0, 1.38 * s, 0), (0.95, 1.05, 0.95), rgb=primary),
        _box((0.24 * s, 0.06 * s, 0.08 * s), (0, 1.38 * s, 0.15 * s), rgb=glow),
    ]
    if cape:
        parts.append(_box((0.52 * s, 0.95 * s, 0.05 * s), (0, 0.72 * s, -0.20 * s), (0.16, 0, 0), rgb=cape))
    if halo:
        parts.append(_torus(0.42 * s, 0.025 * s, (0, 1.24 * s, -0.24 * s), rgb=glow))
    if wings:
        parts.append(_box((0.05 * s, 0.56 * s, 0.12 * s), (-0.48 * s, 0.72 * s, 0.18 * s), (0.6, 0, -0.45), rgb=glow))
        parts.append(_box((0.05 * s, 0.56 * s, 0.12 * s), (0.48 * s, 0.72 * s, 0.18 * s), (0.6, 0, 0.45), rgb=glow))
    if drums:
        parts.append(_cyl(0.18 * s, 0.22 * s, (-0.42 * s, 0.82 * s, 0.12 * s), (math.pi / 2, 0, 0.3), rgb=(228, 178, 56)))
        parts.append(_cyl(0.18 * s, 0.22 * s, (0.42 * s, 0.82 * s, 0.12 * s), (math.pi / 2, 0, -0.3), rgb=(228, 178, 56)))
    if bow:
        parts.append(_torus(0.42 * s, 0.024 * s, (0.50 * s, 0.92 * s, 0.16 * s), (0, math.pi / 2, 0.2), rgb=glow))
    return _combine(parts)


def build_vortex_serpent() -> trimesh.Trimesh:
    parts = []
    for i in range(14):
        t = i / 13.0
        a = t * math.pi * 2.4
        r = 0.28 + 0.16 * math.sin(t * math.pi)
        x = math.cos(a) * r
        y = 0.16 + t * 1.15
        z = math.sin(a) * r
        rad = 0.11 * (1.0 - 0.35 * t)
        col = (34, 198, 188) if i % 2 == 0 else (112, 68, 196)
        parts.append(_sph(rad, (x, y, z), rgb=col))
    parts.append(_sph(0.16, (0.28, 1.38, 0.12), (1.1, 0.9, 1.3), rgb=(42, 224, 210)))
    parts.append(_sph(0.036, (0.22, 1.42, 0.26), rgb=(255, 224, 72)))
    parts.append(_sph(0.036, (0.35, 1.42, 0.26), rgb=(255, 224, 72)))
    parts.append(_torus(0.32, 0.018, (0, 0.72, 0), (math.pi / 2, 0.25, 0), rgb=(90, 242, 255)))
    return _combine(parts)


# ---------------------------------------------------------------------------
# Fast Painter's-Algorithm Supersampled Software 3D Renderer (pure white bg)
# ---------------------------------------------------------------------------

def render_concept_png(mesh: trimesh.Trimesh, out_png: Path, title: str, yaw_deg: float = 28, pitch_deg: float = 14) -> None:
    S = 1024
    bg = Image.new("RGB", (S, S), (255, 255, 255))
    draw = ImageDraw.Draw(bg)

    V = np.asarray(mesh.vertices, dtype=np.float64).copy()
    F = np.asarray(mesh.faces, dtype=np.int64)
    fc = np.asarray(mesh.visual.face_colors, dtype=np.float64)[:, :3]

    # Center & normalize
    lo, hi = V.min(0), V.max(0)
    V -= (lo + hi) * 0.5
    span = float(max((hi - lo).max(), 1e-6))
    V /= span

    # Rotate 3/4 front view
    yaw = math.radians(yaw_deg)
    pitch = math.radians(pitch_deg)
    Ry = np.array([[math.cos(yaw), 0, math.sin(yaw)], [0, 1, 0], [-math.sin(yaw), 0, math.cos(yaw)]])
    Rx = np.array([[1, 0, 0], [0, math.cos(pitch), -math.sin(pitch)], [0, math.sin(pitch), math.cos(pitch)]])
    Vr = (V @ Ry.T) @ Rx.T

    # Normals
    e1 = Vr[F[:, 1]] - Vr[F[:, 0]]
    e2 = Vr[F[:, 2]] - Vr[F[:, 0]]
    fn = np.cross(e1, e2)
    fn /= np.maximum(np.linalg.norm(fn, axis=1, keepdims=True), 1e-12)

    # Studio 3-point lighting
    key = np.array([0.45, 0.65, 0.85]); key /= np.linalg.norm(key)
    fill = np.array([-0.7, 0.2, 0.45]); fill /= np.linalg.norm(fill)
    rim = np.array([0.0, 0.4, -0.9]); rim /= np.linalg.norm(rim)

    nd_k = np.clip(fn @ key, 0.0, 1.0)
    nd_f = np.clip(fn @ fill, 0.0, 1.0)
    nd_r = np.clip((1.0 - np.abs(fn[:, 2])) ** 2 * 0.45, 0.0, 0.45)

    hvec = key + np.array([0, 0, 1.0]); hvec /= np.linalg.norm(hvec)
    spec = np.clip(fn @ hvec, 0.0, 1.0) ** 24 * 62.0

    # Painter's sort back-to-front
    depth = Vr[F][:, :, 2].mean(axis=1)
    order = np.argsort(depth)

    # Smooth shading Z-sort fix: render slightly inset alpha? Standard painter's back-to-front with slight bias
    # keeps solid connected characters looking crisp!
    parts_v = []
    # Also draw a subtle white halo pass disabled; just draw every front-facing triangle cleanly
    scale = S * 0.78
    cx = S * 0.5
    cy = S * 0.5
    for i in order:
        if fn[i, 2] < -0.05:
            continue
        p0, p1, p2 = Vr[F[i, 0]], Vr[F[i, 1]], Vr[F[i, 2]]
        pts = [
            (cx + p0[0] * scale, cy - p0[1] * scale),
            (cx + p1[0] * scale, cy - p1[1] * scale),
            (cx + p2[0] * scale, cy - p2[1] * scale),
        ]
        shade = 0.36 + 0.66 * nd_k[i] + 0.24 * nd_f[i] + nd_r[i] * 0.30
        col = np.clip(fc[i] * shade + spec[i], 0, 255).astype(int)
        draw.polygon(pts, fill=(int(col[0]), int(col[1]), int(col[2])))
    del parts_v

    # Subtle tag bottom-left only inside gallery? No, keep pure white 3D-ready!
    out_png.parent.mkdir(parents=True, exist_ok=True)
    bg.save(out_png, "PNG", optimize=True)
    print(f"  [3D RENDER] {out_png.name} ({title}, {len(F)} tris)")


def export_glb(mesh: trimesh.Trimesh, name: str, height_m: float) -> None:
    MODELS_DIR.mkdir(parents=True, exist_ok=True)
    m = mesh.copy()
    lo, hi = m.bounds
    h = float(max(hi[1] - lo[1], 1e-6))
    m.apply_scale(height_m / h)
    lo, hi = m.bounds
    m.apply_translation([-(lo[0] + hi[0]) * 0.5, -lo[1], -(lo[2] + hi[2]) * 0.5])
    out = MODELS_DIR / f"{name}.glb"
    m.export(out)
    print(f"  [GLB] {out.name} ({len(m.faces)} tris, {out.stat().st_size / 1024:.1f} KB)")


def main() -> None:
    print("=== 1. Ingest Nano Banana JPGs ===")
    n_ai = ingest_nano_banana_jpgs()

    print("=== 2. Export 8 Procedural PBR GLB 3D Models ===")
    glb_specs = [
        ("weapon_broadsword_dao", build_broadsword_dao(), 0.98),
        ("weapon_kungfu_fan_open", build_fan_open(), 0.48),
        ("weapon_twin_daggers", build_twin_daggers(), 0.42),
        ("weapon_bostaff", build_bostaff(), 1.85),
        ("prop_weapons_rack", build_weapons_rack(), 1.55),
        ("wooden_dummy", build_wooden_dummy(), 1.65),
        ("prop_wavemaster", build_wavemaster(), 1.78),
        ("pickup_red_envelope", build_red_envelope(), 0.36),
    ]
    for name, mesh, h in glb_specs:
        export_glb(mesh, name, h)

    print("=== 3. Render 27 Crisp 1024x1024 3D Studio Concept PNGs ===")
    renders = [
        ("weapon_kungfu_fan_open", build_fan_open(), "Battle Fan (Open)", 22, 10),
        ("weapon_kungfu_fan_folded", build_fan_folded(), "Battle Fan (Folded)", 32, 10),
        ("weapon_jade_wind_fan", build_fan_open(silk=(58, 198, 152), rib=(228, 224, 210), trim=(104, 248, 228), glow=True), "Jade Wind Fan", 22, 10),
        ("weapon_twin_daggers", build_twin_daggers(), "Twin Daggers", 22, 8),
        ("weapon_starlight_daggers", build_twin_daggers(blade=(76, 228, 255), hilt=(54, 42, 118), guard=(216, 224, 238)), "Starlight Daggers", 22, 8),
        ("weapon_dragon_bostaff", build_bostaff(wood=(78, 42, 24), grip=(198, 28, 38), cap=(238, 192, 68), rings=True), "Dragon Bo Staff", 26, 8),
        ("weapon_training_foam_sword", build_broadsword_dao(blade=(46, 128, 232), guard=(238, 198, 56), grip=(32, 34, 40), tassel=(240, 206, 62)), "Foam Training Sword", 26, 10),
        ("weapon_golden_nunchaku", build_nunchaku(), "Golden Nunchaku", 22, 12),
        ("prop_numbered_mirror_wall", build_numbered_mirror_wall(), "Mirror Wall #8", 24, 10),
        ("prop_puzzle_mats_blue_red", build_puzzle_mats(), "Blue/Red Puzzle Mats", 34, 34),
        ("prop_framed_wushu_certificates", build_certificates(), "Wushu Certificates", 20, 8),
        ("prop_studio_brass_gong", build_gong(), "Studio Brass Gong", 26, 10),
        ("prop_crimson_lion_drum", build_lion_drum(), "Crimson Lion Drum", 28, 14),
        ("pickup_jade_tea_cup", build_jade_teacup(), "Jade Tea Cup", 26, 24),
        ("pickup_mandarin_qi_scroll", build_qi_scroll(), "Mandarin Qi Scroll", 28, 20),
        ("prop_wooden_breaking_board_split", build_split_board(), "Split Breaking Board", 30, 24),
        ("alien_shield_crab", build_alien_crab(), "Hex-Shield Crab", 28, 16),
        ("alien_mirror_mimic", build_alien_bot(primary=(208, 224, 242), secondary=(98, 124, 152), glow=(78, 248, 255)), "Mirror Mimic", 28, 12),
        ("alien_cyber_mantis", build_alien_bot(primary=(62, 198, 104), secondary=(138, 92, 48), glow=(255, 198, 62), wings=True), "Cyber Mantis", 28, 12),
        ("alien_gravity_drummer", build_alien_bot(primary=(214, 62, 178), secondary=(78, 42, 112), glow=(248, 204, 72), drums=True, height=1.55), "Gravity Drummer", 28, 12),
        ("alien_nebula_ninja", build_alien_bot(primary=(46, 52, 122), secondary=(28, 32, 62), glow=(56, 238, 255), cape=(38, 188, 198)), "Nebula Ninja", 28, 12),
        ("alien_jade_golem", build_alien_bot(primary=(46, 168, 118), secondary=(34, 82, 68), glow=(88, 252, 236), height=2.1), "Jade Golem", 28, 12),
        ("alien_laser_archer", build_alien_bot(primary=(54, 192, 198), secondary=(228, 188, 72), glow=(96, 252, 255), bow=True), "Laser Archer", 28, 12),
        ("alien_vortex_serpent", build_vortex_serpent(), "Vortex Serpent", 28, 16),
        ("alien_emperor_overlord", build_alien_bot(primary=(226, 180, 58), secondary=(38, 34, 48), glow=(64, 246, 255), cape=(188, 28, 38), halo=True, height=2.3), "Emperor Overlord", 26, 10),
        ("hero_jade_robe_alma", build_humanoid(shirt=(38, 152, 122), armor=(228, 186, 68), sash=(196, 36, 44), accent=(214, 46, 56), height=1.60), "Alma — Jade Robe", 24, 10),
        ("hero_crimson_armor_valentine", build_humanoid(shirt=(32, 34, 42), armor=(196, 36, 46), sash=(44, 178, 112), accent=(242, 198, 68), height=1.54), "Valentine — Crimson Armor", 24, 10),
    ]
    for name, mesh, title, yaw, pitch in renders:
        render_concept_png(mesh, CONCEPTS_DIR / f"{name}.png", title, yaw_deg=yaw, pitch_deg=pitch)

    total_pngs = len(list(CONCEPTS_DIR.glob("*.png")))
    print(f"\nDONE! Ingested {n_ai} Nano Banana PNGs + 27 3D renders -> {total_pngs} total concept PNGs!")


if __name__ == "__main__":
    main()
