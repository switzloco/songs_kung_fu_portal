"""Turn a downloaded AI 3D model (GLB) into a Quest-friendly OBJ + texture for REDLINE.

Usage: python3 process_model.py in.glb out_dir name --mode box|strut --faces N --tex SIZE --yaw DEG

box:   centered, faces +Z, +Y up, longest side = 1
strut: longest axis along Y from -1 to 1, widest cross-section = 1 (matches Unity's cylinder, so the
       game can stretch it between two points the same way it stretches a cylinder)
Also writes <name>_preview.png (front/side/top views) to check orientation.
"""
import argparse, json, os, sys
import numpy as np
import trimesh
from PIL import Image, ImageDraw


def load(path):
    scene = trimesh.load(path, force="scene")
    meshes = [g for g in scene.dump(concatenate=False) if isinstance(g, trimesh.Trimesh)]
    if not meshes:
        sys.exit("no meshes")
    meshes.sort(key=lambda m: -len(m.faces))
    if len(meshes) > 1:
        print("note: %d meshes in file, using the largest textured one" % len(meshes))
    return meshes[0]


def base_texture(mesh):
    mat = getattr(mesh.visual, "material", None)
    img = None
    if mat is not None:
        img = getattr(mat, "baseColorTexture", None) or getattr(mat, "image", None)
    if img is None:
        sys.exit("no base color texture found")
    return img.convert("RGB")


def decimate(mesh, uv, target):
    if len(mesh.faces) <= target:
        return mesh.vertices, mesh.faces, uv
    import pymeshlab, tempfile
    tmp = tempfile.mkdtemp()
    Image.new("RGB", (4, 4)).save(os.path.join(tmp, "t.png"))
    with open(os.path.join(tmp, "m.mtl"), "w") as f:
        f.write("newmtl mat\nmap_Kd t.png\n")
    V, F = np.asarray(mesh.vertices), np.asarray(mesh.faces)
    # AI models come with every UV island as its own disconnected shell (vertices duplicated along the
    # seams). Reducing that directly tears the seams open and shreds thin parts. So weld the positions
    # first and keep the UVs per face corner: the reducer then sees one continuous surface.
    span = float((V.max(0) - V.min(0)).max())
    key = np.round(V / (span * 1e-5)).astype(np.int64)
    _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True)
    inv = inv.reshape(-1)
    Vw = V[first]; Fw = inv[F]
    ok = (Fw[:, 0] != Fw[:, 1]) & (Fw[:, 1] != Fw[:, 2]) & (Fw[:, 0] != Fw[:, 2])
    Fw = Fw[ok]; Ft = F[ok]
    print("welded verts: %d -> %d" % (len(V), len(Vw)))
    with open(os.path.join(tmp, "m.obj"), "w") as f:
        f.write("mtllib m.mtl\n")
        for v in Vw: f.write("v %.7f %.7f %.7f\n" % tuple(v))
        for t in uv: f.write("vt %.6f %.6f\n" % tuple(t))
        f.write("usemtl mat\n")
        for (a, b, c), (ta, tb, tc) in zip(Fw + 1, Ft + 1): f.write("f %d/%d %d/%d %d/%d\n" % (a, ta, b, tb, c, tc))
    ms = pymeshlab.MeshSet()
    ms.load_new_mesh(os.path.join(tmp, "m.obj"))
    for _ in range(4):
        if ms.current_mesh().face_number() <= target * 1.05:
            break
        ms.meshing_decimation_quadric_edge_collapse_with_texture(targetfacenum=int(target), qualitythr=0.5,
                                                                 extratcoordw=1.0, preserveboundary=True, boundaryweight=2.0,
                                                                 optimalplacement=True, preservenormal=True, planarquadric=True)
    out = ms.current_mesh()
    V = out.vertex_matrix(); F = out.face_matrix(); W = out.wedge_tex_coord_matrix().reshape(-1, 3, 2)
    # one vertex per unique (position, uv) pair
    V2 = V[F].reshape(-1, 3); UV2 = W.reshape(-1, 2)
    key = np.round(np.hstack([V2, UV2]), 6)
    uniq, idx, inv = np.unique(key, axis=0, return_index=True, return_inverse=True)
    return V2[idx], inv.reshape(-1, 3), UV2[idx]


def normalize(V, mode, yaw):
    V = V.copy()
    if yaw:
        a = np.radians(yaw)
        R = np.array([[np.cos(a), 0, np.sin(a)], [0, 1, 0], [-np.sin(a), 0, np.cos(a)]])
        V = V @ R.T
    lo, hi = V.min(0), V.max(0)
    V -= (lo + hi) / 2
    ext = hi - lo
    if mode == "box":
        V /= ext.max()
    else:
        axis = int(np.argmax(ext))
        if axis != 1:  # rotate longest axis onto Y
            order = [0, 1, 2]
            order[1], order[axis] = order[axis], order[1]
            V = V[:, order]
            ext = ext[order]
        V[:, 1] *= 2.0 / ext[1]
        side = max(ext[0], ext[2])
        V[:, 0] /= side
        V[:, 2] /= side
    return V


def vertex_normals(V, F):
    fn = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])
    vn = np.zeros_like(V)
    for k in range(3):
        np.add.at(vn, F[:, k], fn)
    # smooth across welded positions (unwelded verts share positions)
    key = np.round(V, 5)
    _, inv = np.unique(key, axis=0, return_inverse=True)
    inv = inv.reshape(-1)
    acc = np.zeros((inv.max() + 1, 3))
    np.add.at(acc, inv, vn)
    vn = acc[inv]
    n = np.linalg.norm(vn, axis=1, keepdims=True)
    return vn / np.maximum(n, 1e-12)


def write_obj(path, V, F, UV, N, mtl_name):
    with open(path, "w") as f:
        f.write("# REDLINE model\n")
        for v in V:
            f.write("v %.5f %.5f %.5f\n" % tuple(v))
        for t in UV:
            f.write("vt %.5f %.5f\n" % tuple(t))
        for n in N:
            f.write("vn %.4f %.4f %.4f\n" % tuple(n))
        f.write("g %s\n" % mtl_name)
        for a, b, c in F + 1:
            f.write("f %d/%d/%d %d/%d/%d %d/%d/%d\n" % (a, a, a, b, b, b, c, c, c))


def preview(V, F, UV, tex, path):
    """Painter's-algorithm render of front (+Z toward viewer), side (+X toward viewer) and top views."""
    tw, th = tex.size
    px = np.asarray(tex)
    cuv = UV[F].mean(1)
    cols = px[np.clip(((1 - cuv[:, 1]) * th).astype(int), 0, th - 1), np.clip((cuv[:, 0] * tw).astype(int), 0, tw - 1)]
    fn = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])
    fn /= np.maximum(np.linalg.norm(fn, axis=1, keepdims=True), 1e-12)
    views = [("front (looking -Z)", 0, 1, 2, 1), ("side (looking -X)", 2, 1, 0, -1), ("top (looking -Y)", 0, 2, 1, -1)]
    S = 360
    out = Image.new("RGB", (S * 3, S + 24), (40, 40, 44))
    d0 = ImageDraw.Draw(out)
    lo, hi = V.min(0), V.max(0)
    span = (hi - lo).max()
    for vi, (label, ax, ay, az, flip) in enumerate(views):
        img = Image.new("RGB", (S, S), (60, 60, 66))
        d = ImageDraw.Draw(img)
        depth = V[F][:, :, az].mean(1)
        order = np.argsort(depth)  # far to near (+az toward viewer)
        light = np.clip(fn[:, az] * 0.6 + 0.5, 0.25, 1.0)
        for i in order:
            if fn[i, az] < -0.05:
                continue
            pts = []
            for k in range(3):
                p = V[F[i, k]]
                x = (p[ax] - (lo[ax] + hi[ax]) / 2) / span * flip
                y = (p[ay] - (lo[ay] + hi[ay]) / 2) / span
                if vi == 2:
                    y = -y
                pts.append((S / 2 + x * S * 0.9, S / 2 - y * S * 0.9))
            c = tuple(int(v * light[i]) for v in cols[i])
            d.polygon(pts, fill=c)
        out.paste(img, (vi * S, 24))
        d0.text((vi * S + 8, 6), label, fill=(230, 230, 230))
    out.save(path)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("glb"); ap.add_argument("out"); ap.add_argument("name")
    ap.add_argument("--mode", default="box"); ap.add_argument("--faces", type=int, default=12000)
    ap.add_argument("--tex", type=int, default=1024); ap.add_argument("--yaw", type=float, default=0)
    ap.add_argument("--pitch", type=float, default=0)
    a = ap.parse_args()
    os.makedirs(a.out, exist_ok=True)
    mesh = load(a.glb)
    tex = base_texture(mesh)
    uv = np.asarray(mesh.visual.uv, dtype=np.float64)
    print("input faces:", len(mesh.faces), "verts:", len(mesh.vertices), "texture:", tex.size)
    V, F, UV = decimate(mesh, uv, a.faces)
    if a.pitch:
        p = np.radians(a.pitch)
        R = np.array([[1, 0, 0], [0, np.cos(p), -np.sin(p)], [0, np.sin(p), np.cos(p)]])
        V = V @ R.T
    V = normalize(np.asarray(V, dtype=np.float64), a.mode, a.yaw)
    N = vertex_normals(V, F)
    tex_small = tex.resize((a.tex, a.tex), Image.LANCZOS)
    write_obj(os.path.join(a.out, a.name + ".obj"), V, F, UV, N, a.name)
    tex_small.save(os.path.join(a.out, a.name + "_tex.png"))
    preview(V, F, UV, tex_small, os.path.join(a.out, a.name + "_preview.png"))
    lo, hi = V.min(0), V.max(0)
    info = {"faces": int(len(F)), "verts": int(len(V)), "min": lo.round(3).tolist(), "max": hi.round(3).tolist()}
    print(json.dumps(info))
    json.dump(info, open(os.path.join(a.out, a.name + ".json"), "w"))


if __name__ == "__main__":
    main()
