"""A gothic night in Blender: the zodiac rose window, carved stone, open arches on the sky, candles and real roses.

    python scripts/gothic_glass.py GLASS_DIR 3000
    python scripts/gothic_scene.py --shot wide --layer back --glass GLASS_DIR --font PirataOne.ttf --out back.png

Shots: wide, phone, avatar, window, cat. Layer "front" renders only the roses that go in front of the portrait.
Shot "sprites" (layer front) is a sheet for gothic_motion.py: rose bunches on top, a tumbling petal in 24 poses below.
Shot "title" (layer front) sets --text in the lettering of the header with a rose garland on both sides, on a clear background.
Lettering: Pirata One by Rodrigo Fuenzalida and Nicolas Massi (SIL Open Font License).
"""
import argparse
import math
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).parent))
import bpy  # noqa: E402
import blendkit as bk  # noqa: E402
from blendkit import TAU, hexc  # noqa: E402

ap = argparse.ArgumentParser()
ap.add_argument("--shot", default="wide")
ap.add_argument("--layer", default="back")
ap.add_argument("--glass", required=True)
ap.add_argument("--font")
ap.add_argument("--text", default="WindingSky")
ap.add_argument("--out", required=True)
ap.add_argument("--width", type=int, default=1600)
ap.add_argument("--samples", type=int, default=64)
A = ap.parse_args(bk.args())
RNG = np.random.default_rng(11)
# what each camera frames: (centre x, centre z, width, height), in units of the scene
VIEW = {"wide": (0, 0, 26, 12.4), "phone": (0, 1.1, 13.2, 17.6), "avatar": (0, -.85, 9.0, 9.0), "window": (0, 0, 14.4, 14.4), "cat": (-9.9, 2.75, 8.4, 8.4), "sprites": (0, 0, 12, 8), "title": (0, 0, 19, 2.9)}[A.shot]
cx, cz, vw, vh = VIEW
sc = bk.setup(A.out, A.width, round(A.width * vh / vw), A.samples, transparent=A.layer == "front", look="AgX - Punchy")
sc.cycles.max_bounces, sc.cycles.transmission_bounces, sc.cycles.adaptive_threshold = 5, 3, .035


# ---------- materials ----------
def picture(name, strength, coat=True):
    """Glass lit from behind: the painting glows, the lead stays dark and raised, the front still catches light."""
    m, b, g = bk.principled(name, (0, 0, 0), Roughness=.18)
    t = g("TexImage")
    t.image = bpy.data.images.load(str(Path(A.glass) / f"{name}.png"))
    m.node_tree.links.new(t.outputs[0], b.inputs["Emission Color"])
    b.inputs["Emission Strength"].default_value = strength
    if coat:
        k = g("TexImage")
        k.image = bpy.data.images.load(str(Path(A.glass) / f"{name}_lead.png"))
        k.image.colorspace_settings.name = "Non-Color"
        n = g("TexNoise", g("TexCoord").outputs["Object"])
        n.inputs["Scale"].default_value = 2.2
        h = g("Math", g("Math", k.outputs[0], .6, op="MULTIPLY"), g("Math", n.outputs[0], .5, op="MULTIPLY"), op="ADD")
        m.node_tree.links.new(g("Bump", .5, .05, None, h).outputs[0], b.inputs["Normal"])
        b.inputs["Specular IOR Level"].default_value = .35
    return m


def stone(a="#7b6689", d="#4d3d5c", blocks=False, bump=.35):
    m, b, g = bk.principled("Stone", hexc(a), Roughness=.82)
    co = g("TexCoord").outputs["Object"]
    big, fine = g("TexNoise", co), g("TexNoise", co)
    big.inputs["Scale"].default_value, big.inputs["Detail"].default_value = .55, 5
    fine.inputs["Scale"].default_value, fine.inputs["Detail"].default_value, fine.inputs["Roughness"].default_value = 5.5, 9, .68
    mix = g("MixRGB", big.outputs[0], (*hexc(d), 1), (*hexc(a), 1))
    col, height = mix.outputs[0], fine.outputs[0]
    if blocks:
        s = g("SeparateXYZ", co)
        v = g("CombineXYZ", s.outputs[0], s.outputs[2], 0.0)
        br = g("TexBrick", v.outputs[0], (*hexc(a), 1), (*hexc(d), 1), (*hexc("#1c1326"), 1), 1.0)
        br.inputs["Mortar Size"].default_value, br.inputs["Mortar Smooth"].default_value = .022, .6
        br.inputs["Brick Width"].default_value, br.inputs["Row Height"].default_value = 1.75, .78
        col = g("MixRGB", .45, br.outputs[0], mix.outputs[0]).outputs[0]
        height = g("Math", g("Math", br.outputs[1], -1.6, op="MULTIPLY"), fine.outputs[0], op="ADD").outputs[0]
    m.node_tree.links.new(col, b.inputs["Base Color"])
    m.node_tree.links.new(g("Bump", bump, .12, None, height).outputs[0], b.inputs["Normal"])
    return m


def petal(deep, light, rough=.46):
    m, b, g = bk.principled("Petal", hexc(light), Roughness=rough, Sheen_Weight=.55, Sheen_Roughness=.35, Subsurface_Weight=.10)
    b.inputs["Subsurface Radius"].default_value = (.12, .04, .05)
    f = g("SeparateColor", g("VertexColor", layer_name="Col").outputs[0])
    mix = g("MixRGB", f.outputs[0], (*hexc(deep), 1), (*hexc(light), 1))
    n = g("TexNoise", g("TexCoord").outputs["Object"])
    n.inputs["Scale"].default_value, n.inputs["Detail"].default_value = 18, 3
    m.node_tree.links.new(mix.outputs[0], b.inputs["Base Color"])
    m.node_tree.links.new(g("Bump", .12, .03, None, n.outputs[0]).outputs[0], b.inputs["Normal"])
    return m


def glow(col, strength):
    m, b, _ = bk.principled("Glow", (0, 0, 0))
    b.inputs["Emission Color"].default_value, b.inputs["Emission Strength"].default_value = (*hexc(col), 1), strength
    return m


# ---------- roses ----------
def rose_shape(seed, count=30, nu=15, nv=11):
    """One open rose as a stack of petals, each a curled patch around the stem axis (z up, about 1 across)."""
    r, V, F, C = np.random.default_rng(seed), [], [], []
    s, t = np.linspace(-1, 1, nu), np.linspace(0, 1, nv)
    S, T = np.meshgrid(s, t, indexing="ij")
    for k in range(count):
        o = (k + .5) / count
        az = k * 2.39996 + r.normal(0, .10)
        T1 = T * (1 - .10 * S ** 2 - .07 * o * np.exp(-(S / .17) ** 2))
        length = .40 + .24 * o + r.normal(0, .012)
        lean = .05 + 1.12 * o ** 1.25 + r.normal(0, .04)
        fine = np.linspace(0, 1, 60)
        curl = np.clip((fine - .66) / .34, 0, 1)
        phi = lean * (.30 + .70 * fine) + (1.25 * o + .15) * curl ** 2
        R0 = .02 + .13 * o + np.concatenate([[0], np.cumsum(np.sin(phi[1:]) * length / 59)])
        Z0 = -.13 * o + np.concatenate([[0], np.cumsum(np.cos(phi[1:]) * length / 59)])
        rr, zz = np.interp(T1, fine, R0), np.interp(T1, fine, Z0)
        half = (.20 + .30 * o) * np.sin(math.pi * (.13 + .72 * T1)) ** .75
        al = np.clip(S * half / (rr + .12), -1.7, 1.7)
        rr = rr * (1 - .10 * S ** 2 * (1 - o)) + .015 * np.sin(4 * S + seed + k) * o * T1 ** 2
        zz = zz + .022 * np.sin(5.5 * S + k) * o * T1 ** 3 + .03 * S ** 2 * (1 - o)
        base = sum(len(v) for v in V)
        V.append(np.stack([rr * np.cos(az + al), rr * np.sin(az + al), zz], -1).reshape(-1, 3))
        F.append(bk.grid_faces(nu, nv) + base)
        c = np.clip(.10 + .62 * T1 ** 1.3 + .28 * o - .18 * S ** 2 * (1 - T1), 0, 1)
        C.append(np.repeat(c.reshape(-1, 1), 3, 1))
    return np.concatenate(V), np.concatenate(F), np.concatenate(C)


ROSES, LEAF = [], None


def turn(ob, face, spin):
    from mathutils import Vector
    q = Vector(face).to_track_quat("Z", "Y")
    ob.rotation_mode = "QUATERNION"
    ob.rotation_quaternion = q @ __import__("mathutils").Quaternion((0, 0, 1), spin)


def shared(name, ob0, mat, loc, face, size, spin=None):
    ob = bk.link(bpy.data.objects.new(name, ob0.data))
    ob.location, ob.scale = loc, (size,) * 3
    turn(ob, face, RNG.random() * TAU if spin is None else spin)
    ob.material_slots[0].link = "OBJECT"
    ob.material_slots[0].material = mat
    return ob


def garden():
    global LEAF
    for k in range(4):
        v, f, c = rose_shape(k + 1, count=(30, 26, 34, 18)[k])
        ob = bk.mesh(f"Rose{k}", v, f, None, colours=c)
        ob.data.materials.append(None)
        ob.hide_render = True
        ob.location = (0, 60, 0)
        ROSES.append(ob)
    s, t = np.meshgrid(np.linspace(-1, 1, 9), np.linspace(0, 1, 12), indexing="ij")
    w = .30 * np.sin(math.pi * np.clip(t * .97 + .015, 0, 1)) ** .8 * (1 + .10 * np.sin(t * 46))
    v = np.stack([s * w, t, np.abs(s) * w * .5 - .30 * t ** 2 + .02 * np.sin(t * 30) * np.abs(s)], -1)
    LEAF = bk.mesh("Leaf", v.reshape(-1, 3), bk.grid_faces(9, 12), None)
    LEAF.data.materials.append(None)
    LEAF.hide_render, LEAF.location = True, (0, 60, 0)


def bunch(spots, mats, leafs, size=(.55, 1.0), leaves=2.2, face=(0, -1, .25), wild=.55):
    """Roses at the given points, looking at the camera more or less, with leaves tucked behind them."""
    for p in spots:
        k = RNG.integers(0, 4)
        s = RNG.uniform(*size)
        f = np.array(face) + RNG.normal(0, wild, 3) * (1, .3, 1)
        shared("R", ROSES[k], mats[RNG.integers(0, len(mats))], p, f, s)
        for _ in range(RNG.poisson(leaves)):
            a = RNG.random() * TAU
            q = np.array(p) + np.array([math.cos(a) * s * .32, .12 + .2 * RNG.random(), math.sin(a) * s * .32])
            shared("L", LEAF, leafs[RNG.integers(0, len(leafs))], q, (RNG.normal(0, .5), -1, RNG.normal(.2, .5)), s * RNG.uniform(.55, .95), math.atan2(math.cos(a), -math.sin(a)) + RNG.normal(0, .5))


# ---------- stone work ----------
def arch_line(w, spring, foot, sharp=1.0, n=40):
    """A pointed arch outline, half width w, from the left foot over the point to the right foot."""
    R = w * (1 + sharp)
    top = math.acos((R - w) / R)
    a = np.linspace(0, top, n)
    right = np.stack([R * np.cos(a) - (R - w), spring + R * np.sin(a)], 1)
    left = right[::-1] * (-1, 1)
    return np.concatenate([[(w, foot)], right, left[1:], [(-w, foot)]])[::-1]


def sweep(pts2, y, r, mat, at=(0, 0), closed=False, sides=12):
    p = np.asarray(pts2, float)
    return bk.tube(np.stack([p[:, 0] + at[0], np.full(len(p), y), p[:, 1] + at[1]], 1), r, mat, closed=closed, sides=sides)


def ring(R, r, y, mat, at=(0, 0), segs=240, sides=16):
    a = np.arange(segs) / segs * TAU
    return sweep(np.stack([R * np.cos(a), R * np.sin(a)], 1), y, r, mat, at, True, sides)


def flat(name, x0, x1, z0, z1, y, mat, mask=None):
    """An upright picture; mask cuts it to an outline."""
    if mask is None:
        v, uv = np.array([(x0, y, z0), (x1, y, z0), (x1, y, z1), (x0, y, z1)]), None
        ob = bk.mesh(name, v, [(0, 1, 2, 3)], mat, smooth=False)
        v2 = v
    else:
        m = np.asarray(mask)
        c = np.array([(x0 + x1) / 2, (z0 + z1) / 2])
        v2 = np.concatenate([[(c[0], y, c[1])], np.stack([m[:, 0], np.full(len(m), y), m[:, 1]], 1)])
        n = len(m)
        ob = bk.mesh(name, v2, [(0, 1 + i, 1 + (i + 1) % n) for i in range(n)], mat, smooth=False)
    layer = ob.data.uv_layers.new(name="UV")
    idx = np.empty(len(ob.data.loops), np.int32)
    ob.data.loops.foreach_get("vertex_index", idx)
    uv = np.stack([(v2[:, 0] - x0) / (x1 - x0), (v2[:, 2] - z0) / (z1 - z0)], 1)[idx]
    layer.data.foreach_set("uv", uv.astype(np.float32).ravel())
    return ob


def window(st, trim):
    a = np.arange(200) / 200 * TAU
    flat("Wheel", -5.05, 5.05, -5.05, 5.05, -.10, picture("wheel", 3.0), np.stack([5.02 * np.cos(a), 5.02 * np.sin(a)], 1))
    ring(1.62, .125, -.30, trim)
    ring(1.80, .05, -.34, trim)
    for i in range(12):
        th = TAU / 4 - (i + .5) * TAU / 12
        d, side = np.array([math.cos(th), math.sin(th)]), np.array([-math.sin(th), math.cos(th)])
        p = np.linspace(1.72, 3.46, 30)
        x = (p - 1.72) / 1.74
        prof = .088 + .055 * np.exp(-((x - .03) / .035) ** 2) + .035 * np.exp(-((x - .10) / .02) ** 2) + .075 * np.exp(-((x - .98) / .05) ** 2) + .03 * np.exp(-((x - .88) / .015) ** 2)
        sweep(p[:, None] * d, -.32, prof, trim)
        ring(.40, .062, -.30, trim, 4.56 * d, 48, 10)
        ring(.30, .025, -.27, trim, 4.56 * d, 48, 8)
        th0 = th + TAU / 24
        d0, s0 = np.array([math.cos(th0), math.sin(th0)]), np.array([-math.sin(th0), math.cos(th0)])
        b = np.linspace(-math.pi / 2, math.pi / 2, 40)
        for R, r, y in ((.925, .092, -.32), (.80, .036, -.26)):
            sweep(3.60 * d0 + (R * np.cos(b))[:, None] * d0 + (R * np.sin(b))[:, None] * s0, y, r, trim)
        for sgn in (-1, 1):  # little points that make each light a trefoil
            c = 3.60 * d0 + sgn * s0 * .80 + d0 * .16
            sweep(np.stack([c, c - sgn * s0 * .17 - d0 * .02, c - sgn * s0 * .23 - d0 * .06]), -.27, np.array([.05, .032, .006]), trim, sides=8)
    for R, r, y in ((5.10, .13, -.22), (5.30, .07, -.40), (5.86, .10, -.66), (6.05, .17, -.74), (6.27, .07, -.68)):
        ring(R, r, y, st if r > .1 else trim)
    p = np.array([(5.16, -.12), (5.34, -.42), (5.84, -.62), (5.98, -.10)])  # the hollow between them
    a = np.arange(240) / 240 * TAU
    v = np.stack([np.outer(np.cos(a), p[:, 0]), np.tile(p[:, 1], (240, 1)), np.outer(np.sin(a), p[:, 0])], -1)
    bk.mesh("Hollow", v.reshape(-1, 3), bk.grid_faces(240, 4, True), st)
    for i in range(36):  # carved roses in the hollow
        t = (i + .5) / 36 * TAU
        shared("Carved", ROSES[3 if i % 2 else 1], trim, (5.58 * math.cos(t), -.56, 5.58 * math.sin(t)), (0, -1, 0), .50 if i % 2 else .42)


def opening(x, foot, w, spring, pic, st, trim, strength=1.0):
    """An open arch with stone tracery: two small lancets and a round eye, the night behind."""
    o = arch_line(w, spring, foot)
    top = o[:, 1].max()
    h = top - foot
    ww = h * .75
    flat("Sky", x - ww / 2, x + ww / 2, foot, top, -.06, picture(pic, strength, False), o + (x, 0))
    for k, (g, r, y) in enumerate(((0, .10, -.18), (.17, .06, -.34), (.36, .13, -.50), (.58, .06, -.46))):
        sweep(arch_line(w + g, spring, foot - .2), y, r, trim if k % 2 else st, (x, 0))
    half = w / 2
    s2 = spring - w * .62
    for sg in (-1, 1):
        sweep(arch_line(half - .05, s2, foot), -.22, .055, trim, (x + sg * half, 0))
    ring(w * .40, .055, -.22, trim, (x, spring + w * .62), 72, 10)
    for i in range(4):
        t = TAU / 8 + i * TAU / 4
        ring(w * .150, .028, -.21, trim, (x + w * .185 * math.cos(t), spring + w * .62 + w * .185 * math.sin(t)), 36, 8)
    bk.mesh("Sill", np.array([(x + a * (w + .75), y, foot - .2 + z) for a in (-1, 1) for y in (-.05, -.8) for z in (0, -.26)]), [(0, 2, 3, 1), (4, 5, 7, 6), (2, 6, 7, 3), (0, 4, 6, 2), (1, 3, 7, 5)], st, smooth=False)


def candle(x, y, z, h, r, wax, fire):
    a = RNG.uniform(.01, .05)
    pr = np.array([(0, 0), (r * 1.02, 0), (r, h * .6), (r * 1.03, h * .93), (r * .98, h), (r * .80, h - a), (r * .3, h - a - .02), (0, h - a - .02)])
    ob = bk.lathe(pr, wax, segs=28, crisp=0)
    ob.location = (x, y, z)
    t = np.linspace(0, 1, 14)
    f = r * .62 * np.sin(math.pi * t ** .62) ** .9
    fl = bk.lathe(np.stack([np.maximum(f, 0), t * r * 3.6], 1), fire, segs=16, crisp=0)
    fl.location, fl.rotation_euler = (x, y, z + h + .015), (0, RNG.normal(0, .06), 0)


def letters(text, x, z, size, y=-.62, align="CENTER"):
    """Lettering in two parts: a rose gold body, and a lit pink face sitting just proud of it."""
    for k, (mat, off, ext, bev, dy) in enumerate(((bk.gold("#ffb09a", .22, .08, 5), .020, .10, .020, 0), (glow("#ff86b8", 2.6), -.004, .012, .004, -.13 * size))):
        cu = bpy.data.curves.new("Letters", "FONT")
        cu.body, cu.font, cu.align_x = text, bpy.data.fonts.load(A.font, check_existing=True), align
        cu.offset, cu.extrude, cu.bevel_depth, cu.bevel_resolution = off, ext, bev, 3
        cu.materials.append(mat)
        ob = bk.link(bpy.data.objects.new("Letters", cu))
        ob.scale, ob.location, ob.rotation_euler = (size,) * 3, (x, y + dy, z), (math.pi / 2, 0, 0)
    bpy.context.view_layer.update()
    return ob.dimensions.x                                     # how wide the line came out


def cat(x, y, z, s, look=1):
    """A black cat sitting on a ledge, tail hanging over the edge."""
    fur = bk.principled("Fur", hexc("#0d0911"), Roughness=.62, Sheen_Weight=1.0, Sheen_Roughness=.3)[0]
    root = bk.empty("Cat", (x, y, z))
    root.scale = (s,) * 3
    t = np.linspace(0, 1, 26)
    body = np.interp(t, (0, .08, .35, .62, .80, .92, 1), (0, .34, .40, .30, .20, .15, 0))
    ob = bk.lathe(np.concatenate([np.stack([body, t * 1.12], 1), [(0, 1.12)]]), fur, root, 48, 0)
    ob.scale = (1, .86, 1)
    bk.ball((0, -.10, 1.22), .25, fur, root, 40).scale = (1.12, .95, .92)
    for sg in (-1, 1):
        e = np.array([(sg * .24, -.10, 1.32), (sg * .05, -.12, 1.42), (sg * .15, -.02, 1.40), (sg * .20, -.12, 1.70)])
        bk.mesh("Ear", e, [(0, 1, 3), (1, 2, 3), (2, 0, 3), (0, 2, 1)], fur, root, smooth=False)
        eye = bk.ball((sg * .105, -.315, 1.255), .046, glow("#ffd36b", 5), root, 20)
        eye.scale = (1, .4, 1.1)
        bk.ball((sg * .105, -.335, 1.255), .02, bk.principled("Slit", (0, 0, 0))[0], root, 14).scale = (.5, .5, 1.9)
        bk.ball((sg * .13, -.30, .08), .10, fur, root, 24).scale = (.9, 1.3, .8)
    bk.ball((0, -.345, 1.185), .026, bk.principled("Nose", hexc("#ff8fb0"))[0], root, 14)
    k = np.linspace(0, 1, 40)
    bk.tube(np.stack([look * (.30 + .34 * np.sin(k * 2.0)), -.20 - .22 * np.sin(k * math.pi), .10 - 1.05 * k ** 1.3 + .20 * np.clip(k - .8, 0, 1) * 5 * k], 1), .062 * (1 - .25 * k), fur, root, sides=14)
    bk.torus(.205, .03, bk.principled("Ribbon", hexc("#ff3f86"), Roughness=.4)[0], root, 40, 10).location = (0, -.04, 1.02)


# ---------- the picture ----------
garden()
crimson, pink, blush, wine = petal("#6a001c", "#f0184a"), petal("#b0104f", "#ff4f95"), petal("#e85f97", "#ffc4da"), petal("#1c000b", "#820c35")
leafs = [bk.principled("Leaf", hexc(c), Roughness=.42, Specular_IOR_Level=.6)[0] for c in ("#16301f", "#1f4530", "#2b1c33")]
wax, fire = bk.principled("Wax", hexc("#ffe6dc"), Roughness=.4, Subsurface_Weight=.4)[0], glow("#ffb562", 26)
dist = 34
bk.camera((cx, -dist, cz), (cx, 0, cz), lens=36 * dist / max(vw, vh) if vw >= vh else 36 * dist / vh, fstop=.55 if A.layer == "back" else None, focus=(cx, -1, cz), near=1, far=200)
bk.sky(hexc("#2a1236"), hexc("#56407f"), .34)

if A.layer == "back":
    st, trim, wall = stone("#93809f", "#625170"), stone("#c3aecd", "#8f799f", bump=.22), stone("#8a7597", "#55446a", True, .6)
    bk.mesh("Wall", [(-22, 0, -16), (22, 0, -16), (22, 0, 16), (-22, 0, 16)], [(0, 1, 2, 3)], wall, smooth=False)
    window(st, trim)
    ropes = (6.75, 7.12, 7.42) if A.shot != "phone" else ()
    for x in ropes:
        for sg in (-1, 1):
            r = .20 if x != 7.12 else .30
            bk.tube([(sg * x, -.45 - (.25 if x == 7.12 else 0), z) for z in np.linspace(-12, 12, 12)], r, trim if x == 7.12 else st, sides=20)
            for z in (-3.3, 3.9):
                bk.torus(r + .05, .06, st, segs=40, sides=10).location = (sg * x, -.45 - (.25 if x == 7.12 else 0), z)
    if A.shot in ("wide", "window", "cat"):
        opening(-10.25, .45, 1.75, 2.35, "sky_moon", st, trim, 1.5)
        opening(10.25, .45, 1.75, 2.35, "sky_bats", st, trim, 1.5)
    if A.font and A.shot == "wide":
        letters("Winding", -10.12, -2.7, 2.06)
        letters("Sky", 10.15, -2.7, 2.06)
    if A.font and A.shot == "phone":
        letters("WindingSky", 0, 7.2, 3.02, y=-1.2)
    if A.shot in ("wide", "cat"):
        cat(-11.55, -.72, .26, 1.02)
    # candles on the ledges and in the air
    if A.shot in ("wide", "phone"):
        for sg in (-1, 1):
            for i in range(9 if A.shot != "phone" else 4):
                x = sg * RNG.uniform(6.6, 12.9) if A.shot != "phone" else sg * RNG.uniform(4.6, 6.4)
                candle(x, -1.6 - RNG.random() * 1.6, -6.4 + RNG.random() * .3, RNG.uniform(.7, 2.0), RNG.uniform(.13, .20), wax, fire)
    if A.shot in ("wide", "phone", "avatar"):
        for i in range(26 if A.shot == "wide" else 14):
            x, z = RNG.uniform(-12.6, 12.6) if A.shot == "wide" else RNG.uniform(-6, 6), RNG.uniform(-3.5, 6)
            if A.shot == "wide" and (abs(abs(x) - 10.2) < 3.4 and z < 6) or math.hypot(x, z) < 4.4:
                continue
            candle(x, -RNG.uniform(2.5, 9), z, RNG.uniform(.45, .9), .10, wax, fire)
    # climbing roses on the wall
    for sg in (-1, 1):
        if A.shot in ("wide", "window", "cat"):
            z = np.linspace(-6.6, 5.6, 60)
            vine = np.stack([sg * (7.15 + .42 * np.sin(z * 1.25 + sg)), -.98 - .10 * np.cos(z * 2.1), z], 1)
            bk.tube(vine, .055, leafs[2], sides=8)
            pick = vine[RNG.choice(60, 24, replace=False)] + RNG.normal(0, .16, (24, 3)) * (1, .4, 1)
            bunch(pick, [crimson, pink, blush, wine], leafs, (.42, .78), 3.0)
    # light: the moon from the upper left, the window's own pink, warm candle light from below
    bk.area((-13, -20, 15), 5200, hexc("#a9b8ff"), 5, (0, 0, 0))
    bk.area((14, -16, 9), 1500, hexc("#ff9fcf"), 6, (3, 0, 0))
    for sg in (-1, 1):
        bk.area((sg * 10, -7, -7.5), 900, hexc("#ffb070"), 4, (sg * 9.5, 0, 0))
elif A.shot == "sprites":
    for sg, spots in ((-4, [(0, 0), (-.95, -.35), (.80, -.55), (-.15, -1.05)]), (0, [(0, 0), (.95, .15), (-.90, .30)]), (4, [(0, -.3)])):
        bunch([(sg + x, -3 + .3 * k, 2 + .6 + z) for k, (x, z) in enumerate(spots)], [crimson, pink, blush, wine], leafs, (1.15, 1.5), 3.2, wild=.25)
    v, f, c = rose_shape(5, 30)
    n, m, k = 15 * 11, 14 * 10, 21
    v, f, c = v[k * n:(k + 1) * n], f[k * m:(k + 1) * m] - k * n, c[k * n:(k + 1) * n]
    v = v - v.mean(0)
    for i in range(24):  # one full tumble, twelve poses to a row
        ob = bk.mesh(f"Petal{i}", v, f, pink, colours=c)
        ob.location, ob.scale, ob.rotation_euler = (-5.28 + .96 * (i % 12), -2, -1.5 - 1.5 * (i // 12)), (1.02,) * 3, (TAU * i / 24, .5 * math.sin(TAU * i / 24), TAU * i / 24 + .6)
    bk.area((-13, -24, 13), 5200, hexc("#c3ccff"), 5, (0, 0, 0))
    bk.area((12, -22, 6), 3200, hexc("#ff9fcf"), 6, (0, 0, 0))
elif A.shot == "title":
    w = letters(A.text, 0, -.62, 2.35) / 2 + .55
    for sg in (-1, 1):
        k = np.linspace(0, 1, 60)
        vine = np.stack([sg * (w + (9.2 - w) * k), np.full(60, -.6), .16 * np.sin(k * 9 + sg) * (1 - .4 * k) - .05], 1)
        bk.tube(vine, .042, leafs[1], sides=8)
        near = RNG.random(max(6, int((9.2 - w) * 4.2))) ** 1.9                       # thick beside the word, thin at the ends
        spots = vine[(near * 59).astype(int)] + RNG.normal(0, 1, (len(near), 3)) * np.stack([np.full(len(near), .12), np.full(len(near), .1), .34 * (1 - near) ** 1.5 + .04], 1)
        for lo, hi, size in ((0, .25, (.62, .92)), (.25, .6, (.44, .66)), (.6, 1.01, (.26, .40))):
            some = spots[(near >= lo) & (near < hi)]
            if len(some):
                bunch(some, [crimson, pink, blush, wine], leafs, size, 2.4)
    bk.area((-13, -24, 13), 5200, hexc("#c3ccff"), 5, (0, 0, 0))
    bk.area((12, -22, 6), 3200, hexc("#ff9fcf"), 6, (0, 0, 0))
    bk.area((0, -14, -9), 1300, hexc("#ffc08a"), 5, (0, 0, 0))
else:
    if A.shot == "avatar":
        ang = np.concatenate([np.linspace(math.radians(-88), math.radians(-14), 30), np.linspace(math.radians(-92), math.radians(-166), 30)])
        R = RNG.uniform(3.98, 4.75, len(ang))
        pts = np.stack([R * np.cos(ang), RNG.uniform(-3.4, -2.4, len(ang)), cz + R * np.sin(ang)], 1)
        pts = pts[(np.abs(pts[:, 0]) > .62) | (pts[:, 2] < cz - 4.25)]
        side = np.array([(3.12, -1.62), (3.62, -1.25), (3.30, -2.35), (3.85, -2.05), (2.95, -2.95), (-3.72, -1.75), (-3.35, -2.45), (-3.95, -1.05), (-2.95, -3.1)])
        pts = np.concatenate([pts, np.stack([side[:, 0], RNG.uniform(-3.6, -2.8, len(side)), side[:, 1]], 1)])
        bunch(pts, [crimson, crimson, pink, blush, wine], leafs, (.85, 1.35), 2.6)
    else:
        half = vw / 2
        n = {"wide": 130, "phone": 80}[A.shot]
        x = RNG.uniform(-half - .3, half + .3, n)
        low = cz - vh / 2
        climb = np.exp(-((np.abs(x) - 4.7) / .95) ** 2) * (2.6 if A.shot == "wide" else 3.4) + (np.abs(x) > half * .8) * (np.abs(x) - half * .8) * .55
        z = low + RNG.random(n) ** 1.15 * (.95 + climb) - .1
        gap = (np.abs(x) < .75) & (z > low + .55)
        k = np.linspace(0, 1, 15)
        wall = [np.stack([sg * (e + .30 * np.sin(k * 9 + sg)), low + .2 + k * top], 1) for sg, e, top in ((1, 3.85, 4.5), (-1, 4.35, 3.4), (1, 4.6, 3.3), (-1, 5.1, 2.3))]
        wall.append(np.array([(3.98, -1.22), (4.36, -1.78), (3.72, -1.98), (4.02, -2.55), (3.80, -3.1), (3.70, -3.75)]))
        x, z = np.concatenate([x[~gap]] + [w[:, 0] for w in wall]), np.concatenate([z[~gap]] + [w[:, 1] for w in wall])
        pts = np.stack([x, RNG.uniform(-6.5, -4.2, len(x)), z], 1)
        bunch(pts, [crimson, crimson, pink, blush, wine], leafs, (.72, 1.22), 2.8)
    bk.area((-13, -24, 13), 5200, hexc("#c3ccff"), 5, (0, -5, -4))
    bk.area((12, -22, 6), 3200, hexc("#ff9fcf"), 6, (0, -5, -4))
    bk.area((0, 6, 3), 2600, hexc("#ff7fc0"), 7, (0, -5, -5))
bpy.ops.render.render(write_still=True)
print("done", A.out)
