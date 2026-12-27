"""The whole zodiac on one dial, path-traced: every sign and every aspect between them.

From the outside in:
    degrees        a brass bezel with 360 marks, 30 to a sign
    constellation  the star figure each sign is named after, gold on lapis
    kind           a pearl on the rim: triangle = cardinal, square = fixed, circle = mutable
    sign           a raised gold glyph on enamel: red fire, amber earth, blue air, green water
    ruler          the planet in charge of the sign, and three marks for its decans
    aspects        all 66 pairs of signs as standing half-circles. The half-circle on any chord of a circle
                   lies on the sphere over that circle, so together they make one dome.

    python scripts/zodiac_dial.py -- <out.png> [width height samples]      (bpy wheel)
    blender -b -P scripts/zodiac_dial.py -- <out.png> [width height samples]

The star figures come from d3-celestial (BSD 3-Clause, see scripts/licenses/d3-celestial.txt).
"""
import json
import math
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
if __name__ == "__main__":                                    # math_renders reads the same arguments, after a scene name
    _args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    sys.argv = [sys.argv[0], "--", "dial"] + _args
sys.path.insert(0, HERE)

import bpy  # noqa: E402
from mathutils import Vector  # noqa: E402

import math_renders as mr  # noqa: E402
from math_renders import hexc, link, material, mesh_object, ring, sphere, tube  # noqa: E402

FONT = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"
SIGNS = ["aries", "taurus", "gemini", "cancer", "leo", "virgo",
         "libra", "scorpio", "sagittarius", "capricorn", "aquarius", "pisces"]
ELEMENTS = ("fire", "earth", "air", "water")
RULERS = "♂♀☿☽☉☿♀♇♃♄♅♆"                                      # Mars, Venus, Mercury, Moon, Sun, Mercury, Venus, Pluto, ...
ENAMEL = {"fire": "#c4221c", "earth": "#c07c12", "air": "#1a62c8", "water": "#0a8f72"}
ASPECTS = {0: ("conjunction", "#fff4e4"), 30: ("semisextile", "#7a4dff"), 60: ("sextile", "#1c86ff"), 90: ("square", "#ff3114"),
           120: ("trine", "#06cf8a"), 150: ("quincunx", "#ff2f8c"), 180: ("opposition", "#ffa410")}
MAJOR = {60, 90, 120, 180}


# ---------- where things go ----------
def sign_angle(k):
    """Aries on the left, the signs running counter-clockwise, as on a birth chart. Degrees 0-30 of sign k start here."""
    return math.radians(180 + 30 * k)


def on_wheel(k, r, z=0.0):
    a = sign_angle(k) + math.radians(15)
    return Vector((r * math.cos(a), r * math.sin(a), z))


def aspect_pairs(n=12):
    """Every pair of signs, sorted by the angle between them."""
    pairs = {}
    for a in range(n):
        for b in range(a + 1, n):
            gap = min(b - a, n - (b - a))
            pairs.setdefault(gap * 360 // n, []).append((a, b))
    return pairs


def arch(a, b, R, up=1, n=72):
    """The half-circle that stands on the line between two signs (up = 1) or hangs below it (up = -1)."""
    A, B = on_wheel(a, R), on_wheel(b, R)
    mid, half = (A + B) / 2, (B - A) / 2
    return [mid + half * math.cos(t) + Vector((0, 0, up * half.length * math.sin(t))) for t in (math.pi * i / n for i in range(n + 1))]


# ---------- materials ----------
def nodes_of(m):
    return m.node_tree.nodes, m.node_tree.links, m.node_tree.nodes["Principled BSDF"]


def math_node(N, L, op, a, b=None, c=None):
    n = N.new("ShaderNodeMath")
    n.operation = op
    for i, v in enumerate((a, b, c)):
        if v is None:
            continue
        if isinstance(v, (int, float)):
            n.inputs[i].default_value = v
        else:
            L.new(v, n.inputs[i])
    return n.outputs[0]


def polar_nodes(N, L):
    """Radius and angle around the dial's axis, for patterns that run round it."""
    tc, sep = N.new("ShaderNodeTexCoord"), N.new("ShaderNodeSeparateXYZ")
    L.new(tc.outputs["Object"], sep.inputs[0])
    x, y = sep.outputs["X"], sep.outputs["Y"]
    r = math_node(N, L, "SQRT", math_node(N, L, "ADD", math_node(N, L, "MULTIPLY", x, x), math_node(N, L, "MULTIPLY", y, y)))
    return tc, r, math_node(N, L, "ARCTAN2", y, x)


def bump(N, L, height, strength, distance):
    b = N.new("ShaderNodeBump")
    b.inputs["Strength"].default_value, b.inputs["Distance"].default_value = strength, distance
    L.new(height, b.inputs["Height"])
    return b.outputs["Normal"]


def guilloche(rgb):
    """Engine-turned enamel: a fine wave cut into metal, seen through a clear coloured glaze."""
    m = material(rgb, rough=0.24, coat=1.0, metal=1.0)
    N, L, bsdf = nodes_of(m)
    _, r, a = polar_nodes(N, L)
    wave = math_node(N, L, "MULTIPLY", math_node(N, L, "SINE", math_node(N, L, "MULTIPLY", r, 26.0)), 2.2)
    h = math_node(N, L, "SINE", math_node(N, L, "ADD", math_node(N, L, "MULTIPLY", a, 288.0), wave))
    L.new(bump(N, L, h, 0.24, 0.012), bsdf.inputs["Normal"])
    bsdf.inputs["Coat Roughness"].default_value = 0.02
    return m


def brushed_gold(rgb="#f0b04a"):
    """Brass turned on a lathe: hair-fine rings around the axis."""
    m = material(hexc(rgb), rough=0.24, coat=0.0, metal=1.0)
    N, L, bsdf = nodes_of(m)
    _, r, a = polar_nodes(N, L)
    comb, noise = N.new("ShaderNodeCombineXYZ"), N.new("ShaderNodeTexNoise")
    L.new(math_node(N, L, "MULTIPLY", r, 90.0), comb.inputs[0])
    L.new(math_node(N, L, "MULTIPLY", a, 1.5), comb.inputs[1])
    L.new(comb.outputs[0], noise.inputs["Vector"])
    noise.inputs["Scale"].default_value = 1.0
    L.new(bump(N, L, noise.outputs[0], 0.25, 0.004), bsdf.inputs["Normal"])
    return m


def lapis():
    """Deep blue stone with paler clouds and flecks of pyrite."""
    m = material(hexc("#122a8c"), rough=0.18, coat=1.0)
    N, L, bsdf = nodes_of(m)
    tc = N.new("ShaderNodeTexCoord")
    clouds, cr = N.new("ShaderNodeTexNoise"), N.new("ShaderNodeValToRGB")
    clouds.inputs["Scale"].default_value, clouds.inputs["Detail"].default_value = 3.2, 7.0
    L.new(tc.outputs["Object"], clouds.inputs["Vector"])
    els = cr.color_ramp.elements
    els[0].position, els[0].color = 0.32, (*hexc("#070d3a"), 1)
    els[1].position, els[1].color = 0.78, (*hexc("#2f55d4"), 1)
    mid = els.new(0.54)
    mid.color = (*hexc("#12237f"), 1)
    L.new(clouds.outputs[0], cr.inputs["Fac"])
    vor, keep = N.new("ShaderNodeTexVoronoi"), N.new("ShaderNodeSeparateColor")
    vor.inputs["Scale"].default_value = 26.0
    L.new(tc.outputs["Object"], vor.inputs["Vector"])
    L.new(vor.outputs["Color"], keep.inputs[0])
    fleck = math_node(N, L, "MULTIPLY", math_node(N, L, "LESS_THAN", vor.outputs["Distance"], 0.10),
                      math_node(N, L, "GREATER_THAN", keep.outputs[0], 0.80))
    mix = N.new("ShaderNodeMix")
    mix.data_type = "RGBA"
    L.new(fleck, mix.inputs[0])
    L.new(cr.outputs["Color"], mix.inputs[6])
    mix.inputs[7].default_value = (*hexc("#e8b45a"), 1)
    L.new(mix.outputs[2], bsdf.inputs["Base Color"])
    L.new(fleck, bsdf.inputs["Metallic"])
    return m


def studio_light(strength=1.0):
    """What the metal sees: broad bands of warm and cool light. The camera still sees only the stars."""
    nt = bpy.context.scene.world.node_tree
    N, L = nt.nodes, nt.links
    out = next(n for n in N if n.type == "OUTPUT_WORLD")
    stars = next(n for n in N if n.type == "BACKGROUND")
    tc, sep = N.new("ShaderNodeTexCoord"), N.new("ShaderNodeSeparateXYZ")
    L.new(tc.outputs["Generated"], sep.inputs[0])
    cr = N.new("ShaderNodeValToRGB")
    h = math_node(N, L, "MULTIPLY_ADD", sep.outputs["Z"], 0.5, 0.5)
    L.new(h, cr.inputs["Fac"])
    els = cr.color_ramp.elements
    els[0].position, els[0].color = 0.0, (0.004, 0.006, 0.02, 1)
    els[1].position, els[1].color = 1.0, (0.05, 0.06, 0.16, 1)
    for pos, col in ((0.44, (0.01, 0.012, 0.04)), (0.53, (0.55, 0.30, 0.12)), (0.60, (0.05, 0.03, 0.05)),
                     (0.74, (0.10, 0.12, 0.30)), (0.82, (0.75, 0.62, 0.48)), (0.88, (0.06, 0.06, 0.14))):
        e = els.new(pos)
        e.color = (*col, 1)
    bg = N.new("ShaderNodeBackground")
    bg.inputs["Strength"].default_value = strength
    L.new(cr.outputs["Color"], bg.inputs["Color"])
    lp, mix = N.new("ShaderNodeLightPath"), N.new("ShaderNodeMixShader")
    L.new(lp.outputs["Is Camera Ray"], mix.inputs[0])
    L.new(bg.outputs[0], mix.inputs[1])
    L.new(stars.outputs[0], mix.inputs[2])
    L.new(mix.outputs[0], out.inputs[0])


# ---------- parts ----------
def sector(a0, a1, r0, r1, z0, z1, mat, bevel=0.014, steps=24):
    """A solid slice of a flat ring."""
    arc = [a0 + (a1 - a0) * i / steps for i in range(steps + 1)]
    edge = [(r1 * math.cos(a), r1 * math.sin(a)) for a in arc] + [(r0 * math.cos(a), r0 * math.sin(a)) for a in reversed(arc)]
    n = len(edge)
    verts = [(x, y, z0) for x, y in edge] + [(x, y, z1) for x, y in edge]
    faces = [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
    for i in range(steps):
        j = n - 1 - i
        faces += [(n + i, n + i + 1, n + j - 1, n + j), (i + 1, i, j, j - 1)]
    ob = mesh_object("Tile", verts, faces, (mat,), smooth=False)
    if bevel:
        bev = ob.modifiers.new("Bevel", "BEVEL")
        bev.width, bev.segments, bev.limit_method = bevel, 3, "ANGLE"
    return ob


def annulus(r0, r1, z0, z1, mat, n=360):
    """A whole flat ring, square in section."""
    verts = [(r * math.cos(math.tau * i / n), r * math.sin(math.tau * i / n), z) for i in range(n) for r, z in ((r0, z0), (r1, z0), (r1, z1), (r0, z1))]
    faces = [(4 * i + k, 4 * ((i + 1) % n) + k, 4 * ((i + 1) % n) + (k + 1) % 4, 4 * i + (k + 1) % 4) for i in range(n) for k in range(4)]
    ob = mesh_object("Ring", verts, faces, (mat,), smooth=False)
    bev = ob.modifiers.new("Bevel", "BEVEL")
    bev.width, bev.segments, bev.limit_method = 0.008, 2, "ANGLE"
    return ob


def marks(items, z, height, mat):
    """Many little radial bars in one mesh. Each item is (angle, inner radius, outer radius, width)."""
    verts, faces = [], []
    for a, r0, r1, w in items:
        c, s = math.cos(a), math.sin(a)
        base = len(verts)
        for zz in (z, z + height):
            verts += [(r * c - o * s, r * s + o * c, zz) for r, o in ((r0, -w / 2), (r1, -w / 2), (r1, w / 2), (r0, w / 2))]
        faces += [tuple(base + i for i in f) for f in ((4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7))]
    return mesh_object("Marks", verts, faces, (mat,), smooth=False)


def raised(ch, font, size, loc, mat, extrude=0.028, bevel=0.008):
    cu = bpy.data.curves.new("Glyph", "FONT")
    cu.body, cu.font, cu.size = ch, font, size
    cu.extrude, cu.bevel_depth, cu.bevel_resolution = extrude, bevel, 3
    cu.align_x, cu.align_y = "CENTER", "CENTER"
    cu.materials.append(mat)
    ob = link(bpy.data.objects.new("Glyph", cu))
    ob.location = loc
    return ob


def gem(k, r, z, mat, size=0.062):
    """Cardinal signs get a triangle, fixed signs a square, mutable signs a circle."""
    sides = (3, 4, 48)[k % 3]
    rad = size * (1.28, 1.16, 0.92)[k % 3]
    bpy.ops.mesh.primitive_cylinder_add(radius=rad, depth=0.05, vertices=sides, location=on_wheel(k, r, z),
                                        rotation=(0, 0, math.radians(90 if sides == 3 else 45)))
    ob = bpy.context.active_object
    bev = ob.modifiers.new("Bevel", "BEVEL")
    bev.width, bev.segments, bev.limit_method = 0.012, 4, "ANGLE"
    bpy.ops.object.shade_smooth()
    mr.crisp(ob, 40)
    ob.data.materials.append(mat)
    return ob


def star_figure(k, r_mid, half_height, z, dot, wire, half_width=0.60):
    """One constellation from its real star positions: longitude runs along the ring, north points to the centre."""
    lines = FIGURES[SIGNS[k]]
    pts = [p for line in lines for p in line]
    lon0 = (min(p[0] for p in pts) + max(p[0] for p in pts)) / 2
    lat0 = (min(p[1] for p in pts) + max(p[1] for p in pts)) / 2
    squeeze = math.cos(math.radians(lat0))
    dx, dy = max(abs(p[0] - lon0) * squeeze for p in pts), max(abs(p[1] - lat0) for p in pts)
    s = min(half_width / dx, half_height / dy)

    def put(p):
        a = sign_angle(k) + math.radians(15) + (p[0] - lon0) * squeeze * s / r_mid
        r = r_mid - (p[1] - lat0) * s
        return (r * math.cos(a), r * math.sin(a), z)

    for line in lines:
        tube([put(p) for p in line], 0.0052, wire, res=2)
    for p in {tuple(p) for p in pts}:
        sphere(put(p), 0.0165, dot, seg=16)


FIGURES = json.load(open(os.path.join(HERE, "zodiac_figures.json")))["figures"]


def dial(r_sign=(1.86, 2.50), full=True, z=0.05, glyph=0.64):
    """The flat part. `full` adds the rings that only read at a large size."""
    font = bpy.data.fonts.load(FONT)
    gold = material(hexc("#f5b651"), rough=0.13, coat=0.2, metal=1.0)
    bright = material(hexc("#ffcb66"), rough=0.16, coat=0.5, metal=1.0, emit=0.42)
    brushed, ink = brushed_gold(), material(hexc("#120d08"), rough=0.35, coat=0.4)
    r0, r1 = r_sign
    gap = math.radians(0.55)
    glaze = {e: guilloche(hexc(c)) for e, c in ENAMEL.items()}
    for k in range(12):
        a = sign_angle(k)
        sector(a + gap, a + math.radians(30) - gap, r0, r1, z - 0.14, z, glaze[ELEMENTS[k % 4]])
        raised(mr.GLYPHS[k], font, glyph, on_wheel(k, (r0 + r1) / 2, z + 0.034), bright)
    annulus(r0 - 0.02, r1 + 0.02, z - 0.16, z - 0.03, gold)                        # the setting under the enamel
    ring(r0 - 0.035, 0.032, gold).location.z = z - 0.02
    ring(r1 + 0.04, 0.036, gold).location.z = z - 0.02
    if full:
        pearl = material(hexc("#fff1dc"), rough=0.12, coat=1.0, emit=0.25)
        for k in range(12):
            gem(k, r1 + 0.04, z + 0.022, pearl)
        c0, c1 = r1 + 0.075, r1 + 0.585                                               # the stars
        annulus(c0, c1, z - 0.14, z - 0.01, lapis())
        dot = material(hexc("#ffe3a3"), rough=0.2, emit=2.4)
        wire = material(hexc("#ffcf74"), rough=0.2, metal=1.0, emit=0.5)
        for k in range(12):
            star_figure(k, (c0 + c1) / 2, 0.205, z + 0.002, dot, wire)
        marks([(sign_angle(k), c0, c1, 0.016) for k in range(12)], z - 0.012, 0.012, gold)
        ring(c1 + 0.025, 0.026, gold).location.z = z - 0.02
        b0, b1 = c1 + 0.05, c1 + 0.25                                                 # the degrees
        i0, i1 = r0 - 0.37, r0 - 0.075                                                # the rulers
        annulus(i0, i1, z - 0.14, z - 0.02, material(hexc("#0a0d22"), rough=0.12, coat=1.0))
        for k in range(12):
            raised(RULERS[k], font, 0.30, on_wheel(k, (i0 + i1) / 2, z + 0.004), bright, 0.018, 0.005)
        marks([(sign_angle(k) + math.radians(10 * d), i0 + (0.0 if d == 0 else 0.19), i1, 0.012 if d else 0.018)
               for k in range(12) for d in range(3)], z - 0.022, 0.010, gold)
        ring(i0 - 0.03, 0.034, gold).location.z = z - 0.03
    else:
        b0, b1 = r1 + 0.075, r1 + 0.26
    annulus(b0, b1, z - 0.14, z - 0.01, brushed)
    marks([(math.radians(d), b0 + 0.02, b0 + (0.165 if d % 10 == 0 else 0.115 if d % 5 == 0 else 0.075), 0.011 if d % 5 == 0 else 0.0065)
           for d in range(360)], z - 0.012, 0.004, ink)
    ring(b1 + 0.03, 0.05, gold).location.z = z - 0.03
    return b1 + 0.08


def dome(R, up=1, emit=0.9, thick=1.0):
    """Every aspect as an arch, a pearl on each sign, and a small sun where the six oppositions meet."""
    pairs, stray, mats = aspect_pairs(), 0.0, {}
    for deg, plist in pairs.items():
        mats[deg] = material(hexc(ASPECTS[deg][1]), rough=0.22, coat=0.8, emit=emit)
        for a, b in plist:
            pts = arch(a, b, R, up)
            stray = max(stray, max(abs(p.length - R) for p in pts))
            tube([tuple(p) for p in pts], (0.0175 if deg in MAJOR else 0.0125) * thick, mats[deg], res=4)
    pearl = material(hexc("#fff1dc"), rough=0.14, coat=1.0, emit=0.3)
    for k in range(12):
        sphere(on_wheel(k, R), 0.055, pearl)
    return pairs, stray, mats


def scene():
    mr.world(hexc("#060919"), hexc("#2b1d63"), stars=2.2)
    studio_light(1.7)
    R = 1.36
    pairs, stray, _ = dome(R, emit=0.7)
    sphere((0, 0, R), 0.075, material(hexc("#ffb54d"), emit=9.0))
    outer = dial()
    bpy.ops.mesh.primitive_cylinder_add(radius=1.48, depth=0.06, vertices=256, location=(0, 0, -0.06))
    bpy.ops.object.shade_smooth()
    floor = mr.crisp(bpy.context.active_object)
    floor.data.materials.append(material(hexc("#03040c"), rough=0.045, coat=1.0))
    mr.glow(threshold=1.2, size=7, strength=0.45)
    mr.punchy()
    mr.camera((1.05, -8.3, 10.3), (0.0, -0.33, 0.0), lens=45.5, fstop=13.0)
    mr.area((-8, -4, 6), 1700, hexc("#ffe0c2"), 5)
    mr.area((8.5, -3, 5.5), 1900, hexc("#cfe6ff"), 5)
    mr.area((-6.5, 8, 3.2), 1300, hexc("#d7c4ff"), 4)
    mr.area((6.5, 8.5, 6.0), 1500, hexc("#ffe9d2"), 5)
    return {"pairs": sum(map(len, pairs.values())), "by_angle": {d: len(p) for d, p in sorted(pairs.items())},
            "off_the_dome": round(stray, 7), "outer_radius": round(outer, 2)}


if __name__ == "__main__":
    sc = mr.setup()
    sc.render.filepath = _args[0] if _args else "/tmp/dial.png"
    print("FACTS", json.dumps({"dial": scene()}))
    bpy.ops.render.render(write_still=True)
