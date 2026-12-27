"""A war table: an original arena in miniature, carved in stone on an oak board, lit by candles.

    python table.py out.png width height samples

Next to the picture it writes out.json, the camera as a 3 x 4 matrix, so a web page can place
moving pieces on the table: (u, v, w) = M (x, y, z, 1), then x = u / w and y = v / w in shares of the picture.
"""
import json
import math
import sys
from pathlib import Path

import bpy
import numpy as np
from mathutils import Matrix

import shields as S
import wall as W
from shields import B


def stone(col, bump=.5, scale=5.0):
    m, b, g = B.principled("Stone", B.hexc(col), Roughness=.82)
    co = g("TexCoord").outputs["Object"]
    n = g("TexNoise", co)
    n.inputs["Scale"].default_value, n.inputs["Detail"].default_value = scale, 12
    r = g("ValToRGB", n)
    c = np.array(B.hexc(col))
    r.color_ramp.elements[0].position, r.color_ramp.elements[1].position = .30, .72
    r.color_ramp.elements[0].color, r.color_ramp.elements[1].color = (*(c * .52), 1), (*np.minimum(c * 1.22, 1), 1)
    m.node_tree.links.new(r.outputs[0], b.inputs["Base Color"])
    k = g("Bump", bump, .06)
    m.node_tree.links.new(n.outputs[0], k.inputs["Height"])
    m.node_tree.links.new(k.outputs[0], b.inputs["Normal"])
    return m


def wallrun(a, b, h, mat, cap, thick=.55, teeth=True):
    """A straight stretch of battlement from a to b."""
    a, b = np.array(a, float), np.array(b, float)
    d = b - a
    n, turn = np.linalg.norm(d), math.atan2(d[1], d[0])
    mid = (a + b) / 2
    ob = W.box((n, thick, h), (*mid, h / 2), mat, .05)
    ob.rotation_euler.z = turn
    if teeth:
        k = max(2, int(n / .62))
        for i in range(k):
            p = a + d * ((i + .5) / k)
            t = W.box((.32, thick, .24), (*p, h + .10), mat, .03)
            t.rotation_euler.z = turn


def candle(x, y, h, wax, fire):
    s = np.linspace(0, math.pi / 2, 8)
    B.lathe([(.001, 0), (.34, 0), (.34, h - .05)] + [(.29 + .05 * math.cos(i), h - .05 + .05 * math.sin(i)) for i in s] + [(.20, h - .06), (.001, h - .10)], wax, None, 60).location = (x, y, 0)
    z = np.linspace(0, 1, 26)
    prof = [(1e-3 + .105 * math.sin(math.pi * v ** .72) ** 1.1 * (1 - v * .35), h + .04 + v * .62) for v in z]
    B.lathe(prof + [(1e-4, h + .30)], fire, None, 24, crisp=0).location = (x, y, 0)
    d = bpy.data.lights.new("Flame", "POINT")
    d.energy, d.color, d.shadow_soft_size = 520, (1.0, .55, .24), .16
    B.link(bpy.data.objects.new("Flame", d)).location = (x, y, h + .75)


def flag(x, y, h, col, gilt):
    ash = B.principled("Pole", B.hexc("#5b3d22"), Roughness=.6)[0]
    B.tube([(x, y, 0), (x, y, h)], .055, ash, sides=12)
    B.ball((x, y, h + .06), .10, gilt, None, 20)
    u, v = np.meshgrid(np.linspace(0, 1, 40), np.linspace(0, 1, 20), indexing="ij")
    px, pz = x + .05 + u * 1.75, h - .10 - v * (1.0 - .12 * u) - .10 * u
    py = y + .16 * np.sin(u * 7.5 + v * .8) * u
    cloth, b, _ = B.principled("Cloth", B.hexc(col), Roughness=.8, Sheen_Weight=.4)
    ob = B.mesh("Flag", np.stack([px, py, pz], -1).reshape(-1, 3), B.grid_faces(40, 20), cloth)
    ob.modifiers.new("Thick", "SOLIDIFY").thickness = .025


def build(out, w, h, samples):
    sc = B.setup(str(Path(out).resolve()), w, h, samples)
    B.sky(B.hexc("#06080d"), B.hexc("#1a2233"), .42)
    gilt, iron = S.metal("#f3b74e", "#3a1c06", .20, .07, 9, .35), S.metal("#8f8d8a", "#17120f", .34, .2, 8)
    pale, slate = stone("#b7aa93"), stone("#4b535c", .35, 1.6)
    deck = W.oak("#8a5a30")
    # the board
    W.box((29, 27.5, 1.2), (0, 0, -1.02), W.oak("#5a361b"), .16)
    W.box((24.6, 24.6, .5), (0, 0, -.25), slate, .10)
    for s in (-1, 1):
        W.box((25.2, .16, .30), (0, s * 12.42, -.16), gilt, .05)
        W.box((.16, 25.0, .30), (s * 12.42, 0, -.16), gilt, .05)
        for q in (-1, 1):
            W.box((1.9, 1.9, .16), (s * 13.55, q * 12.8, -.38), iron, .05)
            B.ball((s * 13.55, q * 12.8, -.28), .26, gilt, None, 24)
    # paving lines
    groove = B.principled("Groove", B.hexc("#20252b"), Roughness=1.0)[0]
    for i in range(-5, 6):
        W.box((24.2, .035, .02), (0, i * 2.2, .003), groove, .002)
        W.box((.035, 24.2, .02), (i * 2.2, 0, .003), groove, .002)
    # two forts, mirrored: ours is the near one
    for s in (-1, 1):
        wallrun((-3.6, s * 11.5), (3.6, s * 11.5), 1.25, pale, deck)
        for x in (-3.6, 3.6):
            wallrun((x, s * 11.5), (x, s * 9.4), 1.05, pale, deck)
        B.lathe([(.001, 0), (.95, 0), (.95, .10), (.82, .16), (.001, .16)], gilt, None, 80).location = (0, s * 10.1, 0)
        # perches: a deck on posts with a ramp up from the fort
        for x in (-4.6, 4.6):
            W.box((2.3, 2.0, .22), (x, s * 6.4, 1.25), deck, .05)
            for dx in (-.95, .95):
                for dy in (-.8, .8):
                    W.box((.22, .22, 1.2), (x + dx, s * 6.4 + dy, .6), deck, .03)
            for dy in (-1, 1):
                W.box((2.3, .10, .34), (x, s * 6.4 + dy * .95, 1.52), pale, .03)
            r = W.box((1.1, 2.4, .14), (x * 1.0, s * 8.35, .66), deck, .03)
            r.rotation_euler.x = s * math.atan2(1.22, 2.3)
        for x in (-7.6, 7.6):
            wallrun((x, s * 4.9), (x, s * 2.5), .95, pale, deck)
        for x in (-1, 1):
            a = np.array([x * 2.2, s * 5.0]); b = np.array([x * 4.0, s * 3.7])
            wallrun(a, b, .85, pale, deck, teeth=False)
    # the keep in the middle
    W.box((4.4, 4.4, .95), (0, 0, .475), pale, .10)
    W.box((3.7, 3.7, .10), (0, 0, .985), deck, .03)
    for x in (-1, 1):
        for y in (-1, 1):
            B.lathe([(.001, 0), (.62, 0), (.56, 1.75), (.70, 1.85), (.70, 2.15), (.50, 2.15), (.48, 1.95), (.001, 1.95)], pale, None, 40).location = (x * 2.2, y * 2.2, 0)
        r = W.box((1.5, 2.3, .16), (0, x * 3.15, .47), deck, .03)
        r.rotation_euler.x = -x * math.atan2(.98, 2.1)
    # power weapon pad on the east lane
    B.lathe([(.001, 0), (1.05, 0), (1.05, .22), (.85, .32), (.001, .32)], iron, None, 80).location = (10.1, 0, 0)
    B.lathe([(.62, .30), (.74, .30), (.74, .40), (.62, .40)], gilt, None, 80).location = (10.1, 0, 0)
    # odds and ends of cover
    rng = np.random.default_rng(5)
    for x, y in ((-10.4, -6.6), (-10.2, 1.4), (-10.6, 6.9), (10.4, -6.8), (10.2, 6.6), (-5.9, 0.2), (6.1, -.3)):
        for _ in range(3):
            d = rng.uniform(.45, .85)
            q = W.box((d, d, d), (x + rng.uniform(-.5, .5), y + rng.uniform(-.5, .5), d / 2), pale, .07)
            q.rotation_euler.z = rng.uniform(0, 1.5)
    flag(0, -10.1, 2.5, "#1f4fae", gilt)
    flag(0, 10.1, 2.5, "#a32418", gilt)
    # candles, a dagger-sharp moon through the shutters, and the camera
    wax = B.principled("Wax", B.hexc("#ead9b4"), Roughness=.5, Subsurface_Weight=.4, Subsurface_Scale=.3)[0]
    fire = bpy.data.materials.new("Fire")
    fire.use_nodes = True
    g = B.Graph(fire.node_tree)
    fire.node_tree.links.new(g("Emission", (*B.hexc("#ffb04a"), 1), 22.0).outputs[0], fire.node_tree.nodes["Material Output"].inputs[0])
    for x, y, z in ((-13.4, 10.0, 2.6), (-13.7, 8.6, 1.7), (13.5, 10.4, 2.1), (-13.5, -9.6, 1.5)):
        candle(x, y, z, wax, fire)
    B.area((-10, 4, 17), 6800, (1.0, .80, .58), 5.0, (0, 0, 0))
    B.area((14, 10, 12), 2100, (.50, .68, 1.0), 4.0, (0, 0, 0))
    B.area((0, -20, 13), 1700, (1.0, .93, .85), 9.0, (0, 0, 0))
    cam = B.camera((0, -28.5, 33), (0, -.55, 0), 43, fstop=1.4, focus=(0, -1, 0), far=200)
    cam.data.shift_y = -.05
    bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get()
    P = cam.calc_matrix_camera(dg, x=w, y=h) @ cam.matrix_world.inverted()
    M = np.array(P)
    ndc = np.array([[.5, 0, 0, .5], [0, -.5, 0, .5], [0, 0, 0, 1]])
    Path(out).with_suffix(".json").write_text(json.dumps(np.round(ndc @ M[[0, 1, 2, 3]], 6).tolist()))
    return sc


if __name__ == "__main__":
    out, w, h, samples = sys.argv[1:]
    build(out, int(w), int(h), int(samples))
    bpy.ops.render.render(write_still=True)
