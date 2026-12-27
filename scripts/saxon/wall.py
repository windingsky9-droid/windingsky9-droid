"""The whole war-band standing as a shield wall, with the name in gold on an oak beam.

    python wall.py out.png width height samples [wide|tall] [light 0..1]
    python wall.py out.exr width height samples wide left|right|moon      one lamp group on its own, for flicker.py

The last number moves the firelight from left to right, which is how the looping version is made.
Set $SAXON_FONT to a .woff2 or .ttf for the lettering and $SAXON_TEX to the folder paint.py wrote.
"""
import math
import os
import sys
from pathlib import Path

import bpy
import numpy as np
from PIL import Image

import shields as S
from shields import B

R = math.radians
WIDE = [  # shield, x, y (depth), z, roll, yaw, head turn, cloak
    ("raven", -5.02, .62, 1.36, 5, 7, 12, "#33244f"), ("ship", -3.36, .30, 1.30, -4, 5, 6, "#0f3a3f"),
    ("boar", -1.70, .02, 1.38, 3, 3, -8, "#5a1512"), ("sun", 0, -.34, 1.34, 0, 0, 0, "#1c3a7a"),
    ("wyrm", 1.70, .02, 1.30, -3, -3, 9, "#3a1a10"), ("wolf", 3.36, .30, 1.37, 4, -5, -6, "#17402b"),
    ("horse", 5.02, .62, 1.32, -5, -7, -13, "#5e3a12")]
TALL = [
    ("raven", -2.62, 1.70, 3.02, 5, 6, 8, "#33244f"), ("ship", -.90, 1.38, 3.10, -4, 3, 5, "#0f3a3f"),
    ("wolf", .90, 1.38, 3.04, 4, -3, -6, "#17402b"), ("horse", 2.62, 1.70, 3.10, -5, -6, -9, "#5e3a12"),
    ("boar", -1.78, .02, 1.36, 3, 4, -6, "#5a1512"), ("sun", 0, -.34, 1.32, 0, 0, 0, "#1c3a7a"),
    ("wyrm", 1.78, .02, 1.36, -3, -4, 7, "#3a1a10")]


# ---------- the sky, painted with noise ----------
def fractal(rng, h, w, octaves=6, base=3):
    out, amp = np.zeros((h, w)), 1.
    for o in range(octaves):
        n = base * 2 ** o
        a = rng.random((n + 2, n * 2 + 2))
        out += amp * np.asarray(Image.fromarray((a * 255).astype(np.uint8)).resize((w, h), Image.BICUBIC), float) / 255
        amp *= .55
    return (out - out.min()) / (out.max() - out.min())


def sky_image(path, w=1600, h=900):
    rng = np.random.default_rng(1066)
    y, x = np.mgrid[0:h, 0:w]
    v, u = 1 - y / h, x / w * 2 - 1
    smoke = fractal(rng, h, w)
    top, mid, low = (np.array(B.hexc(c)) for c in ("#050b16", "#17415c", "#ff6a18"))
    t = np.clip(v * 2.1, 0, 1)[..., None]
    col = (mid * (1 - t) + top * t) * (.10 + 1.25 * smoke[..., None] ** 1.7)
    glow = np.exp(-((u + .34) / .40) ** 2) * np.exp(-np.maximum(v - .10, 0) / .125)
    col += low * (glow * (.18 + 2.6 * smoke ** 1.8))[..., None] * 2.1
    r2 = ((u - .285) * w / (2 * h)) ** 2 + (v - .385) ** 2
    moon, halo = np.clip((.026 - np.sqrt(r2)) / .0022, 0, 1), np.exp(-r2 / .017)
    crater = .74 + .34 * fractal(np.random.default_rng(7), h, w, 5, 14)
    col += np.array([.80, .90, 1.])[None, None] * (moon * crater * 1.25 + halo * .16 * (.4 + smoke))[..., None]
    col = 1 - np.exp(-col * 1.15)            # keep the fire orange where it is brightest
    srgb = np.where(col <= .0031308, col * 12.92, 1.055 * np.maximum(col, 1e-6) ** (1 / 2.4) - .055)
    Image.fromarray((np.clip(srgb, 0, 1) * 255).astype(np.uint8)).save(path)


# ---------- people, spears, wood ----------
def rough_cloth(col):
    m, b, g = B.principled("Wool", B.hexc(col), Roughness=.95, Sheen_Weight=.35)
    n = g("TexNoise", g("TexCoord").outputs["Object"])
    n.inputs["Scale"].default_value, n.inputs["Detail"].default_value = 34, 8
    k = g("Bump", .55, .06)
    m.node_tree.links.new(n.outputs[0], k.inputs["Height"])
    m.node_tree.links.new(k.outputs[0], b.inputs["Normal"])
    return m


def chain():
    m, b, g = B.principled("Mail", B.hexc("#6d6f74"), Metallic=1.0, Roughness=.36)
    v = g("TexVoronoi", g("TexCoord").outputs["Object"])
    v.inputs["Scale"].default_value = 27
    k = g("Bump", 1.0, .05, invert=True)
    m.node_tree.links.new(v.outputs[0], k.inputs["Height"])
    m.node_tree.links.new(k.outputs[0], b.inputs["Normal"])
    return m


def visor():
    m, b, g = B.principled("Visor", B.hexc("#ff9a1f"), Metallic=1.0, Roughness=.07, Coat_Weight=1.0)
    b.inputs["Emission Color"].default_value = (*B.hexc("#ff7a10"), 1)
    b.inputs["Emission Strength"].default_value = .22
    return m


class Kit:
    """Materials shared by all seven warriors."""

    def __init__(self):
        self.iron = S.metal("#a3a4a6", "#15110f", .27, .16, 20)
        self.gilt = S.metal("#f3b74e", "#3a1c06", .20, .07, 24, .35)
        self.blade = B.principled("Blade", B.hexc("#c9ced6"), Metallic=.45, Roughness=.38)[0]
        self.name = B.gold("#ffc860", .13)
        self.mail, self.visor = chain(), visor()
        self.dark = B.principled("Shadow", (.004, .004, .005), Roughness=1.0)[0]


def helm(k, loc, turn, cloak, parent=None):
    root = B.empty("Warrior", loc, (R(4), 0, R(turn)), parent)
    outer = [(.302, -.01), (.306, .07), (.294, .17), (.258, .285), (.190, .395), (.105, .475), (.040, .515), (.001, .525)]
    t = np.linspace(0, 1, len(outer))
    s = np.linspace(0, 1, 40)
    prof = np.stack([np.interp(s, t, [p[i] for p in outer]) for i in (0, 1)], 1)
    prof = np.stack([np.convolve(np.pad(prof[:, i], 3, "edge"), np.ones(7) / 7, "valid") for i in (0, 1)], 1)
    B.lathe(np.concatenate([prof, prof[::-1] * [.95, .97]]), k.iron, root, 120, crisp=0)
    B.lathe([(.300, -.022), (.328, -.018), (.330, .050), (.302, .056)], k.gilt, root, 120)
    for i in range(4):
        a = i * math.pi / 2
        p = np.stack([prof[:, 0] * math.sin(a) * 1.02, -prof[:, 0] * math.cos(a) * 1.02, prof[:, 1] + .006], 1)
        B.tube(p, .019, k.gilt, root, sides=10)
    B.ball((0, 0, .535), .034, k.gilt, root, 20)
    a = (np.arange(22) + .5) / 22 * B.TAU
    B.scatter(B.ball_template(10), (np.stack([.331 * np.cos(a), .331 * np.sin(a), np.full(22, .016)], 1), np.full(22, .0125), np.tile(np.eye(3), (22, 1, 1))), k.iron, root)
    # spectacle guard and nose piece
    for side in (-1, 1):
        q = np.linspace(0, math.pi, 30)
        x = side * (.128 + .104 * np.cos(q))
        z = -.012 - .150 * np.sin(q) ** .8
        B.tube(np.stack([x, -np.sqrt(np.maximum(.334 ** 2 - x ** 2, 0)) - .004, z], 1), .0165, k.gilt, root, sides=10)
    nose = B.relief([np.array([[-.030, .16], [.030, .16], [.026, .02], [.044, -.13], [0, -.17], [-.044, -.13], [-.026, .02]])], .34, .010, .008, k.gilt, root)
    nose.rotation_euler, nose.location = (R(90), 0, 0), (0, -.345, -.115)
    # a Spartan's gold visor behind the guard
    f, z = np.linspace(R(-62), R(62), 60), np.linspace(-.185, .01, 14)
    F, Z = np.meshgrid(f, z, indexing="ij")
    rad = .300 - .10 * ((Z + .09) / .10) ** 2 * .25
    B.mesh("Visor", np.stack([rad * np.sin(F), -rad * np.cos(F), Z], -1).reshape(-1, 3), B.grid_faces(60, 14), k.visor, root)
    B.ball((0, .03, -.10), .272, k.dark, root, 32)
    # mail: open at the eyes, falling to the shoulders
    n, zs = 160, np.array([0, -.06, -.12, -.175, -.20, -.28, -.38, -.50, -.62, -.74])
    rs = np.array([.308, .310, .312, .314, .318, .335, .385, .50, .66, .80])
    a = np.arange(n) / n * B.TAU
    v = np.stack([np.outer(np.sin(a), rs), -np.outer(np.cos(a), rs), np.tile(zs, (n, 1))], -1)
    v[..., 1] *= np.interp(zs, [-.74, -.30], [.55, 1])
    v[..., 2] -= (.012 * np.sin(a * 9)[:, None]) * np.linspace(0, 1, len(zs))
    q = B.grid_faces(n, len(zs), True)
    ang = np.abs((np.repeat(a, len(zs) - 1) + math.pi) % B.TAU - math.pi)
    B.mesh("Mail", v.reshape(-1, 3), q[~((ang < R(60)) & (np.tile(np.arange(len(zs) - 1), n) < 3))], k.mail, root)
    body = B.ball((0, .12, -1.12), 1, rough_cloth(cloak), root, 48)
    body.scale = (.98, .56, .62)
    return root


def spear(k, foot, lean, side, length=4.6):
    root = B.empty("Spear", foot, (R(lean), R(side), 0))
    ash = B.principled("Ash", B.hexc("#6b4a2a"), Roughness=.6)[0]
    B.tube([(0, 0, z) for z in np.linspace(0, length, 8)], .030, ash, root, sides=12)
    s = np.linspace(0, 1, 40)
    w = .115 * np.sin(math.pi * np.clip(s, 0, 1) ** .62) ** .9 * (1 - s) ** .25 + .004
    t = .030 * (1 - s) + .004
    z = length + .16 + s * .86
    pts = np.stack([np.stack([w, 0 * w, z], 1), np.stack([0 * w, t, z], 1), np.stack([-w, 0 * w, z], 1), np.stack([0 * w, -t, z], 1)], 1)
    B.mesh("Blade", pts.reshape(-1, 3), B.grid_faces(40, 4, False, True), k.blade, root, smooth=False)
    B.lathe([(.026, length - .22), (.046, length - .20), (.034, length + .20), (.012, length + .22)], k.iron, root, 32)
    for dz in (-.16, -.06, .04):
        B.torus(.046, .011, k.gilt, root, 40, 8).location.z = length + dz


def oak(name="#6a4526"):
    m, b, g = B.principled("Oak", (1, 1, 1), Roughness=.62)
    b.inputs["Specular IOR Level"].default_value = .3
    co = g("Mapping", g("TexCoord").outputs["Object"])
    co.inputs["Scale"].default_value = (.55, 7, 7)
    n = g("TexNoise", co)
    n.inputs["Scale"].default_value, n.inputs["Detail"].default_value, n.inputs["Distortion"].default_value = 3.2, 10, 1.1
    r = g("ValToRGB", n)
    r.color_ramp.elements[0].position, r.color_ramp.elements[1].position = .32, .72
    r.color_ramp.elements[0].color, r.color_ramp.elements[1].color = (*B.hexc("#1d0f07"), 1), (*B.hexc(name), 1)
    m.node_tree.links.new(r.outputs[0], b.inputs["Base Color"])
    k = g("Bump", .8, .05)
    m.node_tree.links.new(n.outputs[0], k.inputs["Height"])
    m.node_tree.links.new(k.outputs[0], b.inputs["Normal"])
    return m


def box(size, loc, mat, bevel=.03):
    x, y, z = (np.array(size) / 2)
    v = [(i, j, l) for i in (-x, x) for j in (-y, y) for l in (-z, z)]
    ob = B.mesh("Box", v, [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)], mat, smooth=False)
    ob.location = loc
    m = ob.modifiers.new("Bevel", "BEVEL")
    m.width, m.segments = bevel, 3
    return ob


def lettering(text, height, mat, loc, track=.06):
    """Gilded capitals cut from a font file, standing out from whatever is behind them."""
    from fontTools.pens.recordingPen import DecomposingRecordingPen
    from fontTools.ttLib import TTFont
    font = TTFont(os.environ["SAXON_FONT"])
    gs, cmap, em = font.getGlyphSet(), font.getBestCmap(), font["head"].unitsPerEm
    x, loops = 0., []
    for ch in text:
        g = gs[cmap[ord(ch)]]
        pen = DecomposingRecordingPen(gs)
        g.draw(pen)
        cur = []
        for op, a in pen.value:
            if op == "moveTo":
                cur = [np.array(a[0], float)]
            elif op == "lineTo":
                cur.append(np.array(a[0], float))
            elif op == "curveTo":
                p0, (p1, p2, p3) = cur[-1], [np.array(q, float) for q in a]
                for t in np.linspace(0, 1, 13)[1:]:
                    cur.append((1 - t) ** 3 * p0 + 3 * t * (1 - t) ** 2 * p1 + 3 * t * t * (1 - t) * p2 + t ** 3 * p3)
            elif op == "qCurveTo":
                p = [np.array(q, float) for q in a]
                p0 = cur[-1]
                for i, c in enumerate(p[:-1]):
                    e = p[-1] if i == len(p) - 2 else (c + p[i + 1]) / 2
                    for t in np.linspace(0, 1, 9)[1:]:
                        cur.append((1 - t) ** 2 * p0 + 2 * t * (1 - t) * c + t * t * e)
                    p0 = e
            elif op in ("closePath", "endPath") and len(cur) > 2:
                loops.append(np.array(cur) + [x, 0])
        x += g.width + track * em
    pts = np.concatenate(loops)
    span = pts.max(0) - pts.min(0)
    ob = B.relief(loops, height * span.max() / span[1], .035, .020, mat)
    ob.rotation_euler, ob.location = (R(90), 0, 0), loc
    return ob


# ---------- the scene ----------
def build(out, w, h, samples, plan="wide", fire=.2, part=""):
    sc = B.setup(str(Path(out).resolve()), w, h, samples, look="AgX - Medium High Contrast")
    B.sky(B.hexc("#05070c"), B.hexc("#101b30"), .5)
    tall = plan == "tall"
    rng = np.random.default_rng(793)
    k = Kit()
    row = TALL if tall else WIDE
    for key, x, y, z, roll, yaw, head, cloak in row:
        hold = B.empty("Hold", (x, y, z), (R(90 - 3), R(roll), R(yaw)))
        hold.scale = (1.07, 1.07, 1.07)
        S.shield(key, hold)
        helm(k, (x + .02 * roll, y + .92, z + 1.33 + rng.uniform(-.05, .05)), head, cloak)
    span = 3.4 if tall else 6.0
    for i, x in enumerate(np.linspace(-span, span, 7 if tall else 12)):
        spear(k, (x + rng.uniform(-.2, .2), (2.9 if tall else 1.75) + rng.uniform(-.2, .4), -.2 + rng.uniform(-.3, .3) + (1.5 if tall else 0)),
              rng.uniform(-3, 4), rng.uniform(-15, 15), rng.uniform(3.7, 4.4))
    # the host behind, lost in smoke
    far, _, g = B.principled("Far", (0, 0, 0), Roughness=1.0)
    for i in range(90):
        x, y = rng.uniform(-13, 13), rng.uniform(7, 12)
        a, b = rng.normal(0, .09), rng.uniform(3.6, 5.4)
        B.tube([(x, y, 0), (x + a * b, y, b)], [.032, .012], far, sides=6)
    # ground, sky
    earth, eb, g = B.principled("Earth", B.hexc("#130d0a"), Roughness=.62)
    n = g("TexNoise", g("TexCoord").outputs["Object"])
    n.inputs["Scale"].default_value, n.inputs["Detail"].default_value = 1.7, 12
    q = g("Bump", 1.0, .35)
    earth.node_tree.links.new(n.outputs[0], q.inputs["Height"])
    earth.node_tree.links.new(q.outputs[0], eb.inputs["Normal"])
    B.mesh("Ground", [(-60, -20, 0), (60, -20, 0), (60, 40, 0), (-60, 40, 0)], [(0, 1, 2, 3)], earth)
    sky = Path(os.environ.get("TMPDIR", "/tmp")) / "saxon-sky.png"
    sky_image(sky)
    m = bpy.data.materials.new("Backdrop")
    m.use_nodes = True
    g = B.Graph(m.node_tree)
    e = g("Emission", g("TexImage", g("TexCoord").outputs["UV"], image=bpy.data.images.load(str(sky))), 1.15)
    m.node_tree.links.new(e.outputs[0], m.node_tree.nodes["Material Output"].inputs[0])
    W, H = 34, 19.1
    back = B.mesh("Backdrop", [(-W / 2, 15, -1.6), (W / 2, 15, -1.6), (W / 2, 15, H - 1.6), (-W / 2, 15, H - 1.6)], [(0, 1, 2, 3)], m)
    uv = back.data.uv_layers.new(name="UVMap")
    uv.data.foreach_set("uv", np.array([0, 0, 1, 0, 1, 1, 0, 1], np.float32))
    # embers
    em = bpy.data.materials.new("Ember")
    em.use_nodes = True
    g = B.Graph(em.node_tree)
    em.node_tree.links.new(g("Emission", (*B.hexc("#ff7a1a"), 1), 26.0).outputs[0], em.node_tree.nodes["Material Output"].inputs[0])
    c = 170
    pos = np.stack([rng.uniform(-7.5, 7.5, c), rng.uniform(-6, 6, c), rng.uniform(.2, 6.4, c) ** 1.0], 1)
    B.scatter(B.ball_template(8), (pos, rng.uniform(.004, .016, c), np.tile(np.eye(3), (c, 1, 1))), em, None, "Embers")
    # the name
    bw = 6.3 if tall else 9.9
    by = -1.62
    box((bw, .34, .94), (0, by, .36), oak("#4a2d17"))
    for sx in (-1, 1):
        for dx in ((.22,) if tall else (.22, .62)):
            box((.13, .40, 1.0), (sx * (bw / 2 - dx), by, .36), k.iron, .02)
            for dz in (.05, .67):
                B.ball((sx * (bw / 2 - dx), by - .205, dz), .036, k.gilt, None, 18)
    lettering("SUSHIR SAXON", .47 if tall else .66, k.name, (0, by - .215, .37), .09 if tall else .13)
    # light: fire in front, moon behind, and one long strip for the blades to catch
    fx = -7 + 14 * {"left": .12, "right": .84}.get(part, fire)
    if part != "moon":
        B.area((fx, -6.0, 1.9), 1500, (1.0, .53, .22), 1.4, (fx * .15, 0, 1.7))
        B.area((-fx * .8, -7.5, 1.0), 170, (1.0, .42, .16), 1.2, (0, 0, 1.4))
    if part in ("left", "right"):                                   # nothing but this fire: no sky, no moon, no embers
        B.sky((0, 0, 0), (0, 0, 0), 0)
        for name in ("Backdrop", "Embers"):
            bpy.data.objects[name].hide_render = True
    elif part == "moon":
        bpy.data.objects["Embers"].hide_render = True
    if part in ("left", "right"):
        B.camera((0, -17.9, 2.05), (0, 0, 2.22), 50, fstop=.55, focus=(0, -.3, 1.4), far=200)
        return sc
    B.area((0, -8.5, 7.8), 430, (1.0, .92, .82), 6.5, (0, 0, 1.3), size_y=1.2)
    B.area((0, -5.0, 9.5), 520, (.72, .84, 1.0), 12, (0, 2, 4.6), size_y=.7)
    B.area((6.5, 7.0, 8.5), 3600, (.46, .68, 1.0), 2.4, (0, .6, 2.2))
    B.area((-7.5, 6.0, 6.5), 1500, (.40, .70, .95), 2.2, (-1, .6, 2.2))
    if tall:
        B.camera((0, -19.5, 3.2), (0, 0, 3.16), 78, fstop=.75, focus=(0, -.4, 1.4), far=200)
    else:
        B.camera((0, -17.9, 2.05), (0, 0, 2.22), 50, fstop=.55, focus=(0, -.3, 1.4), far=200)
    return sc


if __name__ == "__main__":
    out, w, h, samples, *rest = sys.argv[1:]
    part = rest[1] if len(rest) > 1 and rest[1] in ("left", "right", "moon") else ""
    sc = build(out, int(w), int(h), int(samples), rest[0] if rest else "wide", float(rest[1]) if len(rest) > 1 and not part else .2, part)
    if part:
        sc.render.image_settings.file_format, sc.render.image_settings.color_depth = "OPEN_EXR", "16"
    bpy.ops.render.render(write_still=True)
