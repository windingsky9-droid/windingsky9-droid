"""What I know, as eight cut stones set in black marble, each with its name in big gold letters.

    python scripts/render/gems.py -- out.jpg [width height samples]
"""
import math
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else sys.argv[1:]
OUT = argv[0]
W, H, SAMPLES = (int(v) for v in (argv[1:4] if len(argv) > 3 else (1692, 930, 96)))
sys.argv = [sys.argv[0]]
sys.path[:0] = [HERE, os.path.dirname(HERE)]

import bpy  # noqa: E402
import blendkit as bk  # noqa: E402
import chessboard as cb  # noqa: E402
from blendkit import hexc  # noqa: E402

FONT = os.path.join(HERE, "fonts", "Inter-ExtraBold.ttf")                       # plain, wide letters: the easiest to read
#        name          shape     colour     light behind it
GEMS = [("PYTHON", "round", "#1f6bff", 1.77), ("FLASK API", "emerald", "#10c274", 1.60), ("JAVASCRIPT", "cushion", "#fff03c", 1.63), ("THREE.JS", "round", "#e9f4ff", 2.10),
        ("BLENDER", "hexagon", "#ffa53a", 1.77), ("TESTING", "oval", "#a53dff", 1.56), ("AUTOMATION", "emerald", "#ff2340", 1.77), ("SKY MATHS", "pear", "#28d7ff", 1.63)]


def girdle(shape, n):
    """The outline of the stone, radius 1, as n points."""
    pts = []
    for i in range(n):
        a = math.tau * (i + .5) / n
        c, s = math.cos(a), math.sin(a)
        if shape == "oval":
            pts.append((1.12 * c, .84 * s))
        elif shape == "pear":
            t = .5 + .5 * s
            pts.append((.90 * c * (1 - .62 * t ** 2.2), 1.10 * s - .06))
        elif shape == "cushion":
            k = 1 / (abs(c) ** 3.2 + abs(s) ** 3.2) ** (1 / 3.2)
            pts.append((.92 * k * c, .92 * k * s))
        else:
            pts.append((c, s))
    return pts


def stone(shape, colour, ior):
    """A cut gem: table on top, crown, a thin girdle, pavilion down to a point or a keel."""
    if shape in ("emerald", "hexagon"):
        if shape == "emerald":
            a, b, k = 1.02, .78, .30
            base = [(a - k, b), (-a + k, b), (-a, b - k), (-a, -b + k), (-a + k, -b), (a - k, -b), (a, -b + k), (a, b - k)][::-1]
        else:
            base = [(math.cos(math.tau * i / 6), math.sin(math.tau * i / 6)) for i in range(6)]
        rings = [(.56, .30), (.80, .20), (1.0, .02), (1.0, -.03), (.74, -.32), (.44, -.56), (.10, -.72)]
        v = [(x * k, y * k, z) for k, z in rings for x, y in base]
        n = len(base)
        f = [tuple(range(n))] + [(r * n + i, (r + 1) * n + i, (r + 1) * n + (i + 1) % n, r * n + (i + 1) % n) for r in range(len(rings) - 1) for i in range(n)] + [tuple(reversed(range((len(rings) - 1) * n, len(rings) * n)))]
    else:
        n = 16
        g = girdle(shape, n)
        top = [(g[2 * i][0] * .56, g[2 * i][1] * .56, .33) for i in range(8)]                              # the table, eight sides
        star = [((g[2 * i + 1][0]) * .79, (g[2 * i + 1][1]) * .79, .205) for i in range(8)]                 # where the crown facets meet
        up, low = [(x, y, .02) for x, y in g], [(x, y, -.03) for x, y in g]
        mid = [(g[2 * i][0] * .50, g[2 * i][1] * .50, -.45) for i in range(8)]
        v = top + star + up + low + mid + [(0, 0, -.86)]
        T, S, U, L, M, C = 0, 8, 16, 32, 48, 56
        f = [tuple(range(8))]
        for i in range(8):
            j, a, b, c = (i + 1) % 8, 2 * i, 2 * i + 1, (2 * i + 2) % 16
            f += [(T + i, S + i, T + j), (T + i, U + a, S + i), (T + j, S + i, U + c), (S + i, U + a, U + b), (S + i, U + b, U + c)]
            f += [(U + a, L + a, L + b, U + b), (U + b, L + b, L + c, U + c)]
            f += [(L + a, M + i, L + b), (L + b, M + i, M + j), (L + b, M + j, L + c), (M + i, C, M + j)]
    m, b, g2 = bk.principled("Gem", hexc(colour), Roughness=0.0, IOR=ior, Transmission_Weight=1.0, Coat_Weight=0)
    me = bpy.data.meshes.new("Gem")
    me.from_pydata(v, [], f)
    me.materials.append(m)
    me.validate()
    ob = bk.link(bpy.data.objects.new("Gem", me))
    bpy.context.view_layer.objects.active = ob
    ob.select_set(True)
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.mesh.normals_make_consistent(inside=False)
    bpy.ops.object.mode_set(mode="OBJECT")
    ob.select_set(False)
    return ob


def main():
    png = os.path.splitext(OUT)[0] + "_raw.png"
    sc = bk.setup(png, W, H, SAMPLES)
    sc.cycles.max_bounces = sc.cycles.transmission_bounces = 16
    sc.cycles.caustics_refractive = sc.cycles.caustics_reflective = False
    cb.room(1.6)
    M = cb.materials()
    slab = cb.stone("Slab", "#050509", "#0b0a15", "#15122a", "#4a3a26", rough=.42, scale=.42, vein_width=.009, coat=0.0)
    slab.node_tree.nodes["Principled BSDF"].inputs["Specular IOR Level"].default_value = .12                    # no glare over the names
    gold = M["gold"]
    ink = bk.principled("Ink", hexc("#fff6e0"), Roughness=.6, Emission_Color=(*hexc("#fff3d6"), 1), Emission_Strength=.90)[0]
    X, Y = 3.55, 3.70
    cb.box(-7.6, 7.6, -4.35, 4.15, -1.4, 0, slab, .06)
    for x0, x1, y0, y1 in ((-7.72, 7.72, -4.47, -4.35), (-7.72, 7.72, 4.15, 4.27), (-7.72, -7.6, -4.35, 4.15), (7.6, 7.72, -4.35, 4.15)):
        cb.box(x0, x1, y0, y1, -1.4, .05, gold, .02)
    for i, (label, shape, colour, ior) in enumerate(GEMS):
        x, y = (i % 4 - 1.5) * X, (.5 - i // 4) * Y + .62
        cup = bk.principled("Cup", tuple(.10 + .90 * c for c in hexc(colour)), Roughness=.16, Metallic=1.0, Emission_Color=(*hexc(colour), 1), Emission_Strength=.30)[0]      # bright foil under the stone, the old jeweller's trick
        dish = bk.lathe([(0, .012), (.95, .03), (1.10, .10), (1.16, .16)], cup, segs=96)
        dish.location = (x, y, 0)
        rim = bk.torus(1.21, .085, gold)
        rim.location = (x, y, .13)
        for k in range(40):
            a = math.tau * k / 40
            bk.ball((x + 1.36 * math.cos(a), y + 1.36 * math.sin(a), .035), .040, gold, seg=16)
        for k in range(4):                                                                                 # claws
            a = math.radians(45 + 90 * k)
            c = bk.ball((x + 1.13 * math.cos(a) * (1.0 if shape != "emerald" else .98), y + 1.13 * math.sin(a) * (1.0 if shape != "emerald" else .84), .58), .085, gold, seg=24)
            c.scale = (1, 1, 1.3)
        g = stone(shape, colour, ior)
        g.location, g.scale = (x, y, .60), (1.12, 1.12, .68)
        cb.letters(label, (x, y - 1.90, .02), .47, ink, font=FONT, extrude=.004, bevel=0)
    for spot, power, col, size in (((-7, -7, 10), 1900, "#fff0dc", 3.0), ((8, -5, 9), 1500, "#dbe8ff", 2.4), ((-4, 9, 8), 1500, "#ffe2c0", 2.0), ((6, 8, 7), 1300, "#cfe0ff", 1.6), ((0, -2, 13), 900, "#ffffff", 1.2)):
        lamp = bk.area(spot, power, hexc(col), size)
        lamp.visible_camera = False
    bk.camera((0, -5.6, 19.4), (0, -.16, 0), lens=47.5)
    try:
        sc.view_settings.view_transform, sc.view_settings.look, sc.view_settings.exposure = "Khronos PBR Neutral", "None", .15
    except TypeError:
        pass
    if os.environ.get("ROWS"):                                                                           # only these rows, to change the names without the slow glass
        r = sc.render
        r.use_border, r.use_crop_to_border, (r.border_max_y, r.border_min_y) = True, False, (1 - float(v) / H for v in os.environ["ROWS"].split(","))
        r.filepath = OUT
        bpy.ops.render.render(write_still=True)
        return
    bpy.ops.render.render(write_still=True)
    from PIL import Image
    Image.open(png).convert("RGB").crop((0, 0, W, round(H * .946))).save(OUT, "JPEG", quality=88, optimize=True, progressive=True)
    os.remove(png)
    print("SAVED", OUT, os.path.getsize(OUT) // 1024, "KB")


main()
