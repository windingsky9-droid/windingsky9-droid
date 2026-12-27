"""The parts of the profile header, path-traced one by one so that the page can move them itself (small file, always sharp).

    python scripts/render/header.py -- wheel  out.png [px samples]     # the zodiac wheel, seen from the front
    python scripts/render/header.py -- back   out.png [px samples]     # the halves of the big rings that pass behind it
    python scripts/render/header.py -- front  out.png [px samples]     # the halves that pass in front
    python scripts/render/header.py -- name   out.png [px samples]     # the name, cast in gold
    python scripts/render/header.py -- worlds out.png [px samples]     # four small planets in a row

scripts/render/header_svg.py puts them together.
"""
import json
import math
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else sys.argv[1:]
PART, OUT = argv[0], argv[1]
PX, SAMPLES = int(argv[2]) if len(argv) > 2 else 1000, int(argv[3]) if len(argv) > 3 else 64
SIZE = {"name": (PX, round(PX * .30)), "worlds": (PX, PX // 4)}.get(PART, (PX, PX))
sys.argv = [sys.argv[0], "--", PART, OUT, str(SIZE[0]), str(SIZE[1]), str(SAMPLES)]
sys.path[:0] = [os.path.dirname(HERE)]

import bpy  # noqa: E402
from mathutils import Euler, Vector  # noqa: E402

import math_renders as mr  # noqa: E402
import zodiac_dial as zd  # noqa: E402
from math_renders import area, hexc, link, material, ring, sphere  # noqa: E402

VIEW = 8.6                                                        # how much of the scene the square pictures show
HOLE, RIM = 1.80, 3.42                                            # the opening for the portrait, the edge of the wheel
RINGS = [(3.92, (50, 0, 22), .056), (4.12, (55, 0, -50), .050), (4.02, (52, 0, 86), .044)]   # radius, tilt in degrees, thickness


def sky_light():
    """A dark studio with soft windows, warm from the left and blue from the right, that only the metal sees."""
    w = bpy.data.worlds.new("Studio")
    bpy.context.scene.world = w
    w.use_nodes = True
    nt = w.node_tree
    N, L = nt.nodes, nt.links
    N.clear()
    out, bg, tc, sep = (N.new("ShaderNode" + n) for n in ("OutputWorld", "Background", "TexCoord", "SeparateXYZ"))
    L.new(tc.outputs["Generated"], sep.inputs[0])
    M = lambda op, a, b=None, c=None: zd.math_node(N, L, op, a, b, c)
    az = M("ARCTAN2", sep.outputs["Y"], sep.outputs["X"])
    bands = M("MULTIPLY_ADD", M("SINE", M("MULTIPLY_ADD", az, 2.0, .9)), .5, .5)            # two bright windows round the horizon
    up = M("MULTIPLY_ADD", sep.outputs["Z"], .5, .5)
    cr = N.new("ShaderNodeValToRGB")
    L.new(up, cr.inputs["Fac"])
    e = cr.color_ramp.elements
    e[0].position, e[0].color = 0.0, (.01, .01, .03, 1)
    e[1].position, e[1].color = 1.0, (.42, .34, .27, 1)
    for pos, col in ((.45, (.02, .02, .06)), (.55, (.75, .42, .18)), (.64, (.06, .05, .10)), (.78, (.30, .34, .60)), (.90, (.12, .10, .14)), (.965, (.95, .80, .62))):
        e.new(pos).color = (*col, 1)
    L.new(cr.outputs[0], bg.inputs["Color"])
    L.new(M("MULTIPLY_ADD", bands, 1.5, .55), bg.inputs["Strength"])
    L.new(bg.outputs[0], out.inputs[0])


def eye(scale=VIEW, up=20.0):
    cd = bpy.data.cameras.new("Eye")
    cd.type, cd.ortho_scale = "ORTHO", scale
    ob = link(bpy.data.objects.new("Eye", cd))
    ob.location = (0, 0, up)
    bpy.context.scene.camera = ob


def lamps(k=1.0):
    area((-7, 5, 8), 1500 * k, hexc("#ffe2bd"), 5)
    area((8, 3, 6), 1100 * k, hexc("#cfe2ff"), 5)
    area((-3, -8, 5), 800 * k, hexc("#e6d3ff"), 4)
    area((5, -7, 9), 700 * k, hexc("#fff0dc"), 4)


def wheel():
    font = bpy.data.fonts.load(zd.FONT)
    gold = material(hexc("#f7b54a"), rough=.15, coat=.3, metal=1.0)
    bright = material(hexc("#ffd57e"), rough=.18, coat=.4, metal=1.0, emit=.30)
    ink = material(hexc("#120d08"), rough=.35, coat=.4)
    r0, r1, z, gap = 1.92, 2.56, .05, math.radians(.55)
    glaze = {k: zd.guilloche(hexc(c)) for k, c in zd.ENAMEL.items()}
    for k in range(12):
        a = zd.sign_angle(k)
        zd.sector(a + gap, a + math.radians(30) - gap, r0, r1, z - .14, z, glaze[zd.ELEMENTS[k % 4]])
        zd.raised(mr.GLYPHS[k], font, .60, zd.on_wheel(k, (r0 + r1) / 2, z + .04), bright, .034, .010).rotation_euler = (0, 0, zd.sign_angle(k) + math.radians(15 - 90))
    zd.annulus(r0 - .02, r1 + .02, z - .16, z - .03, gold)
    ring(r0 - .06, .070, gold).location.z = z
    ring(r1 + .04, .040, gold).location.z = z - .01
    pearl = material(hexc("#fff1dc"), rough=.12, coat=1.0, emit=.25)
    for i in range(72):                                           # a string of beads round the opening
        a = math.tau * i / 72
        sphere((1.795 * math.cos(a), 1.795 * math.sin(a), z), .030, gold, seg=16)
    for k in range(12):
        zd.gem(k, r1 + .04, z + .03, pearl)
    c0, c1 = r1 + .08, r1 + .57
    zd.annulus(c0, c1, z - .14, z - .01, zd.lapis())
    dot, wire = material(hexc("#ffe9b8"), rough=.2, emit=3.0), material(hexc("#ffcf74"), rough=.2, metal=1.0, emit=.6)
    for k in range(12):
        zd.star_figure(k, (c0 + c1) / 2, .200, z + .002, dot, wire)
    zd.marks([(zd.sign_angle(k), c0, c1, .018) for k in range(12)], z - .012, .012, gold)
    ring(c1 + .02, .030, gold).location.z = z - .01
    b0, b1 = c1 + .04, c1 + .20
    zd.annulus(b0, b1, z - .14, z - .01, zd.brushed_gold())
    zd.marks([(math.radians(d), b0 + .02, b0 + (.135 if d % 10 == 0 else .095 if d % 5 == 0 else .06), .013 if d % 5 == 0 else .007) for d in range(360)], z - .012, .005, ink)
    ring(b1 + .03, .058, gold).location.z = z - .02
    lamps()


def half(front):
    """The big rings, cut where they pass through the wheel's plane."""
    gold = material(hexc("#ffc765"), rough=.14, coat=.4, metal=1.0, emit=.28)
    n = 720
    for R, tilt, thick in RINGS:
        turn = Euler([math.radians(t) for t in tilt], "XYZ").to_matrix()
        pts = [turn @ Vector((R * math.cos(math.tau * i / n), R * math.sin(math.tau * i / n), 0)) for i in range(n)]
        keep = [(p.z >= 0) == front for p in pts]
        start = next(i for i in range(n) if keep[i] and not keep[i - 1])
        run = []
        for i in range(n + 1):
            j = (start + i) % n
            if not keep[j]:
                break
            run.append(tuple(pts[j]))
        mr.tube(run, thick, gold, res=8)
    lamps(2.2)


def name():
    """Cast letters: soft round edges, and a face that goes from cream at the top to deep gold at the foot."""
    font = bpy.data.fonts.load(os.path.join(HERE, "fonts", "Cinzel-Black.ttf"))
    gold = material(hexc("#ffc558"), rough=.16, coat=.5, metal=1.0)
    N, L, b = zd.nodes_of(gold)
    tc, sep, cr = N.new("ShaderNodeTexCoord"), N.new("ShaderNodeSeparateXYZ"), N.new("ShaderNodeValToRGB")
    L.new(tc.outputs["Object"], sep.inputs[0])
    L.new(zd.math_node(N, L, "MULTIPLY_ADD", sep.outputs["Y"], 1.35, .5), cr.inputs["Fac"])
    e = cr.color_ramp.elements
    e[0].position, e[0].color, e[1].position, e[1].color = .06, (*hexc("#d87a10"), 1), .94, (*hexc("#ffe9ae"), 1)
    e.new(.46).color = (*hexc("#ffb938"), 1)
    L.new(cr.outputs[0], b.inputs["Base Color"])
    L.new(cr.outputs[0], b.inputs["Emission Color"])
    b.inputs["Emission Strength"].default_value = .22
    cu = bpy.data.curves.new("Name", "FONT")
    cu.body, cu.font, cu.size, cu.space_character = "Sushir", font, 1.0, 1.05
    cu.extrude, cu.bevel_depth, cu.bevel_resolution, cu.offset = .10, .030, 8, -.018
    cu.align_x, cu.align_y = "CENTER", "CENTER"
    cu.materials.append(gold)
    ob = link(bpy.data.objects.new("Name", cu))
    ob.rotation_euler = (math.radians(90), 0, 0)
    bpy.context.view_layer.update()
    w, h = ob.dimensions.x, ob.dimensions.y
    cam = mr.camera((.0, -9.0, -1.15), (0, 0, 0), lens=36 * 9.05 / (w * 1.035))
    cam.data.sensor_width = 36
    area((-4.5, -5, 4.5), 700, hexc("#fff0d4"), 3)
    area((5, -5, 2.5), 480, hexc("#ffd9a6"), 2.5)
    area((0, -4, -4), 260, hexc("#9db8ff"), 3)
    area((0, 3, 4), 700, hexc("#ffb765"), 3)
    area((0, -9.6, 1.2), 250, hexc("#ffe7c0"), 5)
    return {"letters": [round(w, 3), round(h, 3)]}


def worlds():
    """Four stones cut as planets: moon pearl, red jasper, sea glass with a gold belt, and a ringed amber."""
    import blendkit as bk  # noqa: F401
    eye(4.0)
    kinds = [("#f4efe6", "#b9b2a6", 5.0, .30), ("#d8492a", "#6d160b", 3.0, .22), ("#1fd6b8", "#0b4f77", 2.2, .12), ("#ffc36a", "#a5561b", 1.6, .22)]
    for i, (hi, lo, freq, rough) in enumerate(kinds):
        m = material(hexc(hi), rough=rough, coat=.8)
        N, L, b = zd.nodes_of(m)
        tc, noise, cr = N.new("ShaderNodeTexCoord"), N.new("ShaderNodeTexNoise"), N.new("ShaderNodeValToRGB")
        mp = N.new("ShaderNodeMapping")
        mp.inputs["Scale"].default_value = (1, 1, 1) if i < 3 else (.25, 5.0, .25)
        L.new(tc.outputs["Object"], mp.inputs[0])
        L.new(mp.outputs[0], noise.inputs["Vector"])
        noise.inputs["Scale"].default_value, noise.inputs["Detail"].default_value, noise.inputs["Distortion"].default_value = freq, 7.0, .8 if i < 3 else .2
        cr.color_ramp.elements[0].position, cr.color_ramp.elements[0].color = .36, (*hexc(lo), 1)
        cr.color_ramp.elements[1].position, cr.color_ramp.elements[1].color = .62, (*hexc(hi), 1)
        L.new(noise.outputs[0], cr.inputs["Fac"])
        L.new(cr.outputs[0], b.inputs["Base Color"])
        if i < 2:
            L.new(zd.bump(N, L, noise.outputs[0], .5, .04), b.inputs["Normal"])
        x = i - 1.5
        sphere((x, 0, 0), .40 if i < 3 else .27, m, seg=64)
        if i == 2:
            ring(.44, .020, material(hexc("#ffc55e"), rough=.15, metal=1.0), rot=(math.radians(68), math.radians(18), 0)).location.x = x
        if i == 3:
            for r, t, c in ((.36, .020, "#ffe0a6"), (.41, .024, "#d9a052"), (.455, .012, "#fff0cf")):
                o = ring(r, t, material(hexc(c), rough=.25, metal=.8), rot=(math.radians(66), math.radians(-20), 0))
                o.location.x = x
    lamps(.8)


if __name__ == "__main__":
    sc = mr.setup()
    sc.render.film_transparent = True
    sc.render.image_settings.color_mode = "RGBA"
    sky_light()
    if PART not in ("worlds", "name"):
        eye()
    facts = {"wheel": wheel, "back": lambda: half(False), "front": lambda: half(True), "name": name, "worlds": worlds}[PART]()
    try:                                                          # keeps gold golden where it is bright
        sc.view_settings.view_transform, sc.view_settings.look = "Khronos PBR Neutral", "None"
        sc.view_settings.exposure = {"name": .10, "wheel": .25}.get(PART, .15)
    except TypeError:
        mr.punchy()
    print("PART", PART, json.dumps(facts or {}))
    bpy.ops.render.render(write_still=True)
