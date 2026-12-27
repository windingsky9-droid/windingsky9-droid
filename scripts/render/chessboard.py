"""Any chess position as a path-traced 3D picture, made to be easy to see: white and black pieces at the two ends of the
scale, squares in the middle, gold bands on every piece, big gold letters and numbers round the edge.

    python scripts/render/chessboard.py --fen "<fen>" --out board.png [--last e2e4] [--flip] [--size 1692x1400] [--samples 64]
"""
import argparse
import math
import os
import random
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE, os.path.dirname(HERE)]
import bpy  # noqa: E402
import numpy as np  # noqa: E402
import blendkit as bk  # noqa: E402
import chessmen  # noqa: E402
from blendkit import hexc  # noqa: E402

FONT = os.path.join(HERE, "fonts", "Cinzel-Bold.ttf")
START = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1"


def stone(name, low, mid, high, vein, rough=.16, scale=1.5, vein_width=.035, flecks=None, coat=.6):
    """Polished stone, different on every tile: clouds of three shades and thin veins."""
    m, b, g = bk.principled(name, (1, 1, 1), Roughness=rough, Coat_Weight=coat, Coat_Roughness=.04)
    L = m.node_tree.links
    tc, info = g("TexCoord").outputs["Object"], g("ObjectInfo")
    shift = g("CombineXYZ", g("Math", info.outputs["Random"], 41.0, op="MULTIPLY"), g("Math", info.outputs["Random"], 17.0, op="MULTIPLY"), 0.0)
    p = g("VectorMath", tc, shift, op="ADD").outputs[0]
    clouds = g("TexNoise", p)
    clouds.inputs["Scale"].default_value, clouds.inputs["Detail"].default_value, clouds.inputs["Distortion"].default_value = scale, 8.0, 1.2
    cr = g("ValToRGB", clouds.outputs[0])
    e = cr.color_ramp.elements
    e[0].position, e[0].color, e[1].position, e[1].color = .30, (*hexc(low), 1), .72, (*hexc(high), 1)
    e.new(.52).color = (*hexc(mid), 1)
    v = g("TexNoise", p)
    v.inputs["Scale"].default_value, v.inputs["Detail"].default_value, v.inputs["Distortion"].default_value = scale * .8, 5.0, 2.2
    line = g("MapRange", g("Math", g("Math", v.outputs[0], .5, op="SUBTRACT"), op="ABSOLUTE"))
    line.inputs[1].default_value, line.inputs[2].default_value, line.inputs[3].default_value, line.inputs[4].default_value = 0, vein_width, 1, 0
    mix = g("Mix", data_type="RGBA")
    L.new(g("Math", line.outputs[0], .55, op="MULTIPLY").outputs[0], mix.inputs[0])
    L.new(cr.outputs[0], mix.inputs[6])
    mix.inputs[7].default_value = (*hexc(vein), 1)
    out = mix.outputs[2]
    if flecks:
        vor = g("TexVoronoi", p)
        vor.inputs["Scale"].default_value = 13.0
        pick = g("SeparateColor", vor.outputs["Color"])
        f = g("Math", g("Math", vor.outputs["Distance"], .13, op="LESS_THAN"), g("Math", pick.outputs[0], .72, op="GREATER_THAN"), op="MULTIPLY")
        m2 = g("Mix", data_type="RGBA")
        L.new(f.outputs[0], m2.inputs[0])
        L.new(out, m2.inputs[6])
        m2.inputs[7].default_value = (*hexc(flecks), 1)
        out = m2.outputs[2]
        L.new(f.outputs[0], b.inputs["Metallic"])
    L.new(out, b.inputs["Base Color"])
    return m


def tile(mat, gap=.012, h=.10, bevel=.016):
    bpy.ops.mesh.primitive_cube_add(size=1)
    o = bpy.context.active_object
    o.scale = (1 - gap, 1 - gap, h)
    bpy.ops.object.transform_apply(scale=True)
    b = o.modifiers.new("Bevel", "BEVEL")
    b.width, b.segments = bevel, 3
    bpy.ops.object.modifier_apply(modifier="Bevel")
    o.data.materials.append(mat)
    o.location.z = -h / 2
    return o


def box(x0, x1, y0, y1, z0, z1, mat, bevel=.02):
    bpy.ops.mesh.primitive_cube_add(size=1, location=((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2))
    o = bpy.context.active_object
    o.scale = (x1 - x0, y1 - y0, z1 - z0)
    bpy.ops.object.transform_apply(scale=True)
    if bevel:
        b = o.modifiers.new("Bevel", "BEVEL")
        b.width, b.segments = bevel, 4
    o.data.materials.append(mat)
    return o


def letters(text, loc, size, mat, rot=0.0, font=FONT, extrude=.012, bevel=.006):
    cu = bpy.data.curves.new("Text", "FONT")
    cu.body, cu.font = text, bpy.data.fonts.load(font, check_existing=True)
    cu.size, cu.extrude, cu.bevel_depth, cu.bevel_resolution = size, extrude, bevel, 2
    cu.align_x, cu.align_y = "CENTER", "CENTER"
    cu.materials.append(mat)
    o = bk.link(bpy.data.objects.new("Text", cu))
    o.location, o.rotation_euler = loc, (0, 0, rot)
    return o


def room(strength=1.0, warm=(1.0, .80, .58), cool=(.52, .70, 1.0)):
    """What polished things reflect: dark, with broad soft lights. The camera never sees it."""
    w = bpy.data.worlds.new("Room")
    bpy.context.scene.world = w
    w.use_nodes = True
    g = bk.Graph(w.node_tree)
    sep = g("SeparateXYZ", g("TexCoord").outputs["Generated"])
    up = g("Math", sep.outputs[2], .5, op="MULTIPLY_ADD")
    up.inputs[2].default_value = .5
    cr = g("ValToRGB", up.outputs[0])
    e = cr.color_ramp.elements
    e[0].position, e[0].color, e[1].position, e[1].color = 0, (.004, .005, .012, 1), 1, (.10, .11, .18, 1)
    for pos, c in ((.48, (.010, .012, .03)), (.56, tuple(.42 * v for v in warm)), (.62, (.03, .03, .05)), (.76, tuple(.30 * v for v in cool)), (.86, (.62, .58, .54)), (.92, (.10, .10, .16))):
        e.new(pos).color = (*c, 1)
    bg = w.node_tree.nodes["Background"]
    bg.inputs[1].default_value = strength
    w.node_tree.links.new(cr.outputs[0], bg.inputs[0])


def materials():
    white = stone("White", "#e9e4da", "#f7f4ee", "#fffefb", "#cfc6b6", rough=.20, scale=1.3, vein_width=.018, coat=.9)
    black = stone("Black", "#050507", "#0a0a0f", "#15151d", "#2a2a38", rough=.13, scale=1.6, vein_width=.016, coat=1.0)
    light = stone("Light", "#b5793a", "#cf9650", "#dfae6b", "#8e5a26", rough=.16, scale=1.1)
    dark = stone("Dark", "#0b3f5c", "#14607f", "#2583a0", "#7fd0dc", rough=.12, scale=1.2, vein_width=.02, flecks="#e8b45a")
    gold = bk.gold("#ffc25a", rough=.15)
    silver = bk.gold("#e9eefc", rough=.14)
    frame = stone("Frame", "#0b0a16", "#141128", "#231c44", "#c79a4a", rough=.12, scale=.7, vein_width=.010)
    return dict(white=white, black=black, light=light, dark=dark, gold=gold, silver=silver, frame=frame)


def parse(fen):
    out = []
    for r, row in enumerate(fen.split()[0].split("/")):
        f = 0
        for ch in row:
            if ch.isdigit():
                f += int(ch)
            else:
                out.append((ch, f, 7 - r))
                f += 1
    return out


def board(fen, last=None, flip=False, M=None, seed=5):
    """Squares from (0,0) = a1 to (7,7) = h8, centred on the origin, tops at z = 0."""
    M = M or materials()
    rnd = random.Random(seed)
    turn = -1 if flip else 1
    at = lambda f, r: (turn * (f - 3.5), turn * (r - 3.5))
    lit = bk.principled("Lit", hexc("#ffe04a"), Roughness=.25, Coat_Weight=.8, Emission_Color=(*hexc("#ffd400"), 1), Emission_Strength=.75)[0]
    ink = bk.principled("Letters", hexc("#fff2cf"), Roughness=.35, Emission_Color=(*hexc("#ffe9b8"), 1), Emission_Strength=.85)[0]
    marks = {(ord(s[0]) - 97, int(s[1]) - 1) for s in (last[:2], last[2:4])} if last else set()
    proto = {k: tile(M[k]) for k in ("light", "dark")}
    proto["lit"] = tile(lit)
    for f in range(8):
        for r in range(8):
            k = "lit" if (f, r) in marks else "dark" if (f + r) % 2 == 0 else "light"
            o = bk.link(bpy.data.objects.new("Tile", proto[k].data))
            o.location = (*at(f, r), -.05)
    for o in proto.values():
        bpy.data.objects.remove(o)
    box(-4.03, 4.03, -4.03, 4.03, -.16, -.022, M["gold"], 0)                       # gold shows in the joints
    a, b = 4.10, 4.98                                                              # the frame
    for x0, x1, y0, y1 in ((-b, b, -b, -a), (-b, b, a, b), (-b, -a, -a, a), (a, b, -a, a)):
        box(x0, x1, y0, y1, -.30, .035, M["frame"], .03)
    for r, w, z in ((4.065, .040, .030), (5.02, .060, .040)):                       # gold rails inside and out
        for x0, x1, y0, y1 in ((-r - w, r + w, -r - w, -r + w), (-r - w, r + w, r - w, r + w), (-r - w, -r + w, -r, r), (r - w, r + w, -r, r)):
            box(x0, x1, y0, y1, -.32, z, M["gold"], .018)
    for i in range(8):
        letters("ABCDEFGH"[i], (at(i, 0)[0], -4.54, .040), .70, ink)
        letters(str(i + 1), (-4.54, at(0, i)[1], .040), .70, ink)
        letters("ABCDEFGH"[i], (at(i, 0)[0], 4.54, .040), .52, ink)
        letters(str(i + 1), (4.54, at(0, i)[1], .040), .52, ink)
    men = {}
    for ch, f, r in parse(fen):
        if ch not in men:
            men[ch] = chessmen.build(ch.lower(), M["white" if ch.isupper() else "black"], M["gold"] if ch.isupper() else M["silver"])
            men[ch].location = (0, 0, -50)
        o = bk.link(bpy.data.objects.new("Man", men[ch].data))
        o.location = (*at(f, r), .002)
        side = 0 if ch.isupper() else math.pi
        turned = {"n": rnd.uniform(-.10, .10) + (.62 if f < 4 else -.62) * (1 if ch.isupper() else -1), "b": .5}.get(ch.lower(), rnd.uniform(-.06, .06))
        o.rotation_euler = (0, 0, side + turned + (math.pi if flip else 0))
    return M


def lights(k=1.0):
    for a in (bk.area((-7, -6, 11), 1500 * k, hexc("#fff0dc"), 6), bk.area((9, -3, 8), 620 * k, hexc("#bcd8ff"), 6),
              bk.area((-3, 10, 6), 900 * k, hexc("#cfe0ff"), 7, size_y=2.5), bk.area((6, 9, 5), 520 * k, hexc("#ffd9a8"), 5, size_y=2)):
        a.visible_camera = False


def main():
    p = argparse.ArgumentParser()
    p.add_argument("--fen", default=START)
    p.add_argument("--out", default="board.png")
    p.add_argument("--last")
    p.add_argument("--flip", action="store_true")
    p.add_argument("--size", default="1692x1400")
    p.add_argument("--samples", type=int, default=64)
    p.add_argument("--elev", type=float, default=56)
    a = p.parse_args(bk.args())
    w, h = map(int, a.size.split("x"))
    sc = bk.setup(a.out, w, h, a.samples, transparent=True)
    room(1.0)
    board(a.fen, a.last, a.flip)
    lights()
    e, d = math.radians(a.elev), 21.0
    bk.camera((0, -d * math.cos(e) - .35, d * math.sin(e)), (0, -.35, .15), lens=62)
    bpy.ops.render.render(write_still=True)


if __name__ == "__main__":
    main()
