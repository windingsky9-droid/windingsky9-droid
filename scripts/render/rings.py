"""The Hopf fibration as jewellery: 42 rings on three nested doughnuts, every one linked with every other exactly once.

    python scripts/render/rings.py -- out.jpg [width height samples]
"""
import math
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else sys.argv[1:]
OUT = argv[0]
W, H, SAMPLES = (int(v) for v in (argv[1:4] if len(argv) > 3 else (1692, 1000, 56)))
sys.argv = [sys.argv[0]]
sys.path[:0] = [os.path.dirname(HERE)]

import bpy  # noqa: E402
import math_renders as mr  # noqa: E402
import zodiac_dial as zd  # noqa: E402
from math_renders import area, hexc, material, tube  # noqa: E402

mr.W, mr.H, mr.SAMPLES, mr.OUT = W, H, SAMPLES, os.path.splitext(OUT)[0] + "_raw.png"
sc = mr.setup()
mr.world(hexc("#050716"), hexc("#241a5e"), stars=2.2)
zd.studio_light(1.6)
JEWELS = ["#1f5bff", "#00a7e8", "#00b98f", "#3fbf3a", "#ffc21a", "#ff7a1a", "#ff2f45", "#ef2f9b", "#9a3dff", "#5a48ff"]
gold = material(hexc("#ffc052"), rough=.13, coat=.3, metal=1.0)
silver = material(hexc("#e8edff"), rough=.12, coat=.3, metal=1.0)


def jewel(x):
    """Colour under clear lacquer, as on polished enamel, running smoothly round the ten stones."""
    x = (x % 1) * len(JEWELS)
    i, f = int(x), x - int(x)
    a, b = hexc(JEWELS[i]), hexc(JEWELS[(i + 1) % len(JEWELS)])
    m = material(tuple(p + (q - p) * f for p, q in zip(a, b)), rough=.30, coat=1.0, metal=.55, emit=.10)
    return m


rings = []
for height, count, thick, look in ((.62, 8, .040, "silver"), (.10, 14, .062, "jewel"), (-.36, 20, .038, "gold")):
    for k in range(count):
        phi = math.tau * k / count + height
        pts = mr.hopf_fiber(height, phi, 260)
        tube(pts, thick, gold if look == "gold" else silver if look == "silver" else jewel(k / count), closed=True, res=6)
        rings.append((pts, thick))

gap = 9.0                                                         # no two rings may touch
for i in range(len(rings)):
    for j in range(i):
        (p, a), (q, b) = rings[i], rings[j]
        gap = min(gap, min(math.dist(u, v) for u in p[::4] for v in q[::4]) - a - b)
print("RINGS", len(rings), "smallest gap", round(gap, 3))

mr.glow(threshold=1.15, size=7, strength=.35)
try:
    sc.view_settings.view_transform, sc.view_settings.look, sc.view_settings.exposure = "Khronos PBR Neutral", "None", .2
except TypeError:
    mr.punchy()
mr.camera((6.6, -8.0, 6.6), (.10, .02, -.34), lens=47)
area((-6, -7, 8), 2100, hexc("#ffe6c8"), 5)
area((8, 2, 5), 1500, hexc("#bfe2ff"), 5)
area((0, 9, -2), 700, hexc("#d2b8ff"), 5)
bpy.ops.render.render(write_still=True)
from PIL import Image  # noqa: E402

Image.open(mr.OUT).convert("RGB").save(OUT, "JPEG", quality=88, optimize=True, progressive=True)
os.remove(mr.OUT)
print("SAVED", OUT, os.path.getsize(OUT) // 1024, "KB")
