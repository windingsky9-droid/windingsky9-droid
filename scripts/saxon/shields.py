"""Builds the war-band shields in Blender and renders them.

    python shields.py turn   key  out_dir  size samples [from:to of the frames]   (a shield turning in the light)
    python shields.py still  key  out.png  size samples [angle]
    python shields.py flat   key  out.png  size samples

Needs `pip install bpy numpy pillow scipy svgelements` and the paint from paint.py in $SAXON_TEX.
"""
import json
import math
import os
import sys
from pathlib import Path

import bpy
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage
from scipy.sparse import csr_matrix
from scipy.sparse.linalg import spsolve

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))
import blendkit as B  # noqa: E402

TEX = Path(os.environ.get("SAXON_TEX", "tex"))
DOME = .085                                  # how far the boards belly out
TURN = np.linspace(-32, 32, 13)              # the angles a shield turns through


# ---------- emblems: a flat drawing swollen into cast metal ----------
def raster(loops, n):
    """Fill closed loops (0..1 square, y down) by winding number."""
    w = np.zeros((n, n), np.int8)
    for k in loops:
        a = np.sum(k[:, 0] * np.roll(k[:, 1], -1) - np.roll(k[:, 0], -1) * k[:, 1])
        im = Image.new("L", (n, n))
        ImageDraw.Draw(im).polygon([tuple(p) for p in k * n], fill=1)
        w += np.asarray(im, np.int8) * (1 if a > 0 else -1)
    return w != 0


def icon_loops(key):
    from svgelements import Path as SVG
    loops = []
    for d in json.loads((HERE / "emblems.json").read_text())[key]["d"]:
        for sub in SVG(d).as_subpaths():
            p = SVG(sub)
            n = max(24, int(p.length(error=1e-3) / 3))
            q = np.array([[c.x, c.y] for c in (p.point(t) for t in np.linspace(0, 1, n, endpoint=False))]) / 512
            loops.append(q)
    return loops


def sun_loops():
    """A heraldic sun in splendour: eight straight rays and eight wavy ones."""
    out = []
    for i in range(16):
        a, long_ = i / 16 * B.TAU, i % 2 == 0
        s = np.linspace(0, 1, 40)
        r = .20 + s * (.285 if long_ else .235)
        half = (.040 if long_ else .026) * (1 - s) ** (.9 if long_ else .75)
        sway = 0 if long_ else .017 * np.sin(s * 9.5) * s ** .4
        c, d = np.array([math.cos(a), math.sin(a)]), np.array([-math.sin(a), math.cos(a)])
        left = r[:, None] * c + (sway + half)[:, None] * d if not long_ else r[:, None] * c + half[:, None] * d
        right = r[:, None] * c + (sway - half)[:, None] * d if not long_ else r[:, None] * c - half[:, None] * d
        out.append(np.concatenate([left, right[::-1]]) + .5)
    t = np.linspace(0, B.TAU, 200, endpoint=False)
    out.append(np.stack([.5 + .222 * np.cos(t), .5 + .222 * np.sin(t)], 1))
    return out


def swell(loops, n=720):
    """Height of the metal over the square, in shares of its width: a rounded edge plus a soft inflated body."""
    big = raster(loops, n * 3)
    d = (ndimage.distance_transform_edt(big) - ndimage.distance_transform_edt(~big)) / (n * 3)
    d = ndimage.gaussian_filter(d.reshape(n, 3, n, 3).mean((1, 3)), .8)
    m = 300
    inside = ndimage.zoom(d, m / n, order=1) > 0
    idx = -np.ones(inside.shape, int)
    idx[inside] = np.arange(inside.sum())
    ys, xs = np.nonzero(inside)
    rows, cols, vals = [np.arange(len(ys))], [np.arange(len(ys))], [np.full(len(ys), 4.)]
    for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0)):
        yy, xx = np.clip(ys + dy, 0, m - 1), np.clip(xs + dx, 0, m - 1)
        j = idx[yy, xx]
        ok = j >= 0
        rows.append(np.nonzero(ok)[0]); cols.append(j[ok]); vals.append(np.full(ok.sum(), -1.))
    A = csr_matrix((np.concatenate(vals), (np.concatenate(rows), np.concatenate(cols))))
    puff = np.zeros(inside.shape)
    puff[inside] = np.sqrt(np.maximum(spsolve(A, np.full(len(ys), 1 / m ** 2 * 4)), 0))
    puff = ndimage.gaussian_filter(ndimage.zoom(puff, n / m, order=1), 2.0)
    edge = np.clip(d / .013, 0, 1)
    h = .020 * np.sqrt(1 - (1 - edge) ** 2) + .30 * puff * edge
    return np.where(d < 0, d * 1.6, h), d


def emblem(key, size, mat, parent, offset=(0, 0), mirror=False, swollen={}):
    if key not in swollen:
        swollen[key] = swell(sun_loops() if key == "sun" else icon_loops(key))
    h, d = swollen[key]
    n = len(h)
    keep = d > -.006
    ys, xs = np.nonzero(keep)
    x, y = ((xs + .5) / n - .5) * size, (.5 - (ys + .5) / n) * size
    if mirror:
        x = -x
    x, y = x + offset[0], y + offset[1]
    z = DOME * (1 - x ** 2 - y ** 2) + h[ys, xs] * size
    idx = -np.ones(keep.shape, int)
    idx[keep] = np.arange(len(ys))
    q = np.stack([idx[1:, :-1], idx[1:, 1:], idx[:-1, 1:], idx[:-1, :-1]], -1).reshape(-1, 4)
    q = q[(q >= 0).all(1)]
    return B.mesh("Emblem", np.stack([x, y, z], 1), q[:, ::-1] if mirror else q, mat, parent)


# ---------- materials ----------
def boards(key):
    m, b, g = B.principled("Boards", (1, 1, 1), Coat_Weight=.05, Coat_Roughness=.35)
    b.inputs["Specular IOR Level"].default_value = .22
    uv = g("TexCoord").outputs["UV"]
    im = {}
    for tag in ("color", "rough", "height"):
        im[tag] = g("TexImage", uv, interpolation="Cubic", image=bpy.data.images.load(str((TEX / f"{key}-{tag}.png").resolve())))
        if tag != "color":
            im[tag].image.colorspace_settings.name = "Non-Color"
    deep = g("Gamma", im["color"], 1.22)
    m.node_tree.links.new(deep.outputs[0], b.inputs["Base Color"])
    m.node_tree.links.new(im["rough"].outputs[0], b.inputs["Roughness"])
    bump = g("Bump")
    bump.inputs["Strength"].default_value, bump.inputs["Distance"].default_value = .9, .022
    m.node_tree.links.new(im["height"].outputs[0], bump.inputs["Height"])
    m.node_tree.links.new(bump.outputs[0], b.inputs["Normal"])
    return m


def metal(col, dark, rough, hammer=.10, scale=26, wear=.5):
    """Old worked metal: hammer marks, and grime left in every hollow."""
    m, b, g = B.principled("Metal", B.hexc(col), Metallic=1.0, Roughness=rough)
    obj = g("TexCoord").outputs["Object"]
    vor = g("TexVoronoi", obj, feature="SMOOTH_F1")
    vor.inputs["Scale"].default_value = scale
    fine = g("TexNoise", obj)
    fine.inputs["Scale"].default_value, fine.inputs["Detail"].default_value = 60, 4
    b1 = g("Bump")
    b1.inputs["Strength"].default_value, b1.inputs["Distance"].default_value = hammer, .05
    m.node_tree.links.new(vor.outputs[0], b1.inputs["Height"])
    b2 = g("Bump")
    b2.inputs["Strength"].default_value, b2.inputs["Distance"].default_value = .10, .01
    m.node_tree.links.new(fine.outputs[0], b2.inputs["Height"])
    m.node_tree.links.new(b1.outputs[0], b2.inputs["Normal"])
    m.node_tree.links.new(b2.outputs[0], b.inputs["Normal"])
    point = g("MapRange", g("NewGeometry").outputs["Pointiness"])
    for i, v in enumerate((.44, .515, 0, 1), 1):
        point.inputs[i].default_value = v
    mottled = g("MapRange", fine.outputs[0])
    for i, v in enumerate((.35, .65, 1 - wear * .5, 1), 1):
        mottled.inputs[i].default_value = v
    mix = g("Mix", data_type="RGBA")
    m.node_tree.links.new(g("Math", point.outputs[0], mottled.outputs[0], op="MULTIPLY").outputs[0], mix.inputs[0])
    mix.inputs[6].default_value, mix.inputs[7].default_value = (*B.hexc(dark), 1), (*B.hexc(col), 1)
    m.node_tree.links.new(mix.outputs[2], b.inputs["Base Color"])
    r = g("MapRange", point.outputs[0])
    for i, v in enumerate((0, 1, min(1, rough + .32), rough), 1):
        r.inputs[i].default_value = v
    m.node_tree.links.new(r.outputs[0], b.inputs["Roughness"])
    return m


def garnet():
    return B.principled("Garnet", B.hexc("#a1061a"), Roughness=.05, Transmission_Weight=.55, IOR=1.76, Coat_Weight=1.0)[0]


# ---------- one shield, unit radius, facing +z ----------
def shield(key, parent=None):
    root = B.empty(key, parent=parent)
    rings, segs = 40, 220
    r = np.linspace(0, 1, rings) ** .8
    a = np.arange(segs) / segs * B.TAU
    x, y = np.outer(np.cos(a), r).ravel(), np.outer(np.sin(a), r).ravel()
    ob = B.mesh("Boards", np.stack([x, y, DOME * (1 - x ** 2 - y ** 2)], 1), B.grid_faces(segs, rings, True), boards(key), root)
    uv = ob.data.uv_layers.new(name="UVMap")
    vi = np.empty(len(ob.data.loops), np.int32)
    ob.data.loops.foreach_get("vertex_index", vi)
    uv.data.foreach_set("uv", np.stack([(x[vi] + 1) / 2, (y[vi] + 1) / 2], 1).astype(np.float32).ravel())
    back = B.principled("Back", B.hexc("#4a3220"), Roughness=.8)[0]
    B.lathe([(.001, -.05), (1, -.05), (1, .0), (.001, .02)], back, root, 160)

    iron = metal("#8b8780", "#1c1512", .34, .22, 34)
    gilt = metal("#f3b74e", "#3a1c06", .20, .07, 24, .35)
    t = np.linspace(0, math.pi, 14)
    band = [(.978 + .046 * math.cos(q), .020 + .034 * math.sin(q)) for q in t]
    B.lathe(band + [(.932, -.055), (1.024, -.055)][::1], iron, root, 300, crisp=50)
    for R, w in ((.7725, .0085), (.9225, .0065)):
        ring = B.torus(R, w, gilt, root, 300, 12)
        ring.location.z = DOME * (1 - R * R) + .002
    v, f = B.ball_template(14)
    k = 26
    ang = (np.arange(k) + .5) / k * B.TAU
    pos = np.stack([.978 * np.cos(ang), .978 * np.sin(ang), np.full(k, .052)], 1)
    B.scatter((v * [1, 1, .62], f), (pos, np.full(k, .0215), np.tile(np.eye(3), (k, 1, 1))), gilt, root, "Rivets")

    if key == "raven":
        emblem(key, .86, gilt, root, (-.315, .0), mirror=True)
        emblem(key, .86, gilt, root, (.315, .0))
    elif key == "foe":                        # a plain iron boss on dark boards
        q = np.linspace(0, math.pi / 2, 20)
        B.lathe([(.001, .02), (.36, .02), (.36, DOME + .02), (.27, DOME + .05)] + [(.26 * math.cos(i) + 1e-4, DOME + .05 + .20 * math.sin(i)) for i in q], iron, root, 160, crisp=50)
    else:
        size = dict(sun=1.44, boar=1.30, wyrm=1.30, wolf=1.18, horse=1.20, ship=1.24)[key]
        emblem(key, size, gilt, root, dict(boar=(0, .03), wolf=(-.02, 0)).get(key, (0, 0)))
    if key == "sun":                          # the boss is the sun's face, ringed with garnets
        z0 = DOME + .055
        q = np.linspace(0, math.pi / 2, 24)
        dome = [(.205 * math.cos(i) + 1e-4, z0 + .150 * math.sin(i)) for i in q]
        B.lathe([(.001, z0 - .05), (.205, z0 - .05)] + dome, gilt, root, 200, crisp=0)
        B.torus(.232, .017, gilt, root, 200, 14).location.z = z0 - .008
        g = garnet()
        for i in range(24):
            c = i / 24 * B.TAU
            B.ball((.264 * math.cos(c), .264 * math.sin(c), z0 - .004), .0185, g, root, 20)
        B.torus(.297, .010, gilt, root, 200, 12).location.z = z0 - .012
    return root


# ---------- light and camera for a portrait ----------
def studio():
    B.sky(B.hexc("#0a0c12"), B.hexc("#1d2740"), .55)
    B.area((-2.9, 2.6, 3.0), 225, (1.0, .74, .46), 1.5)              # firelight, high on the left
    B.area((3.4, .8, 1.3), 150, (.42, .62, 1.0), 1.1, size_y=3.0)    # cold light raking in from the right
    B.area((-.6, -3.4, 2.0), 38, (1.0, .52, .24), 2.4, size_y=.8)    # embers from below
    B.area((.7, 1.4, 6.0), 60, (1.0, .93, .84), .55)                 # a small hard sparkle for the gold


def portrait(key, size, samples, threads=0):
    sc = B.setup("", size, size, samples, transparent=True, threads=threads)
    studio()
    root = shield(key)
    B.camera((0, 0, 8.2), (0, 0, 0), 136)
    return sc, root


def pose(root, deg, nod=-7):
    root.rotation_euler = (math.radians(nod), math.radians(deg), 0)


if __name__ == "__main__":
    mode, key, out, size, samples, *rest = sys.argv[1:]
    sc, root = portrait(key, int(size), int(samples))
    if mode in ("still", "flat"):
        pose(root, *((0, 0) if mode == "flat" else (float(rest[0]) if rest else -16,)))
        sc.render.filepath = str(Path(out).resolve())
        bpy.ops.render.render(write_still=True)
    else:
        Path(out).mkdir(parents=True, exist_ok=True)
        lo, hi = map(int, rest[0].split(":")) if rest else (0, len(TURN))
        for i in range(lo, hi):
            f = Path(out).resolve() / f"{key}-{i:02d}.png"
            if f.exists():
                continue
            pose(root, float(TURN[i]))
            sc.render.filepath = str(f)
            bpy.ops.render.render(write_still=True)
