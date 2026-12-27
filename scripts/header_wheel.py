"""The wheel in the profile header: the zodiac dial facing you, with every aspect hung behind it like a basket.

Renders a seamless loop of transparent frames with Cycles; scripts/build_header.py adds the photo, the stars
and the text. The six kinds of aspect light up one after another while the wheel sways once.

    python scripts/header_wheel.py -- <out_dir> [size samples frames first last]
"""
import json
import math
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
OUT_DIR = args[0] if args else "/tmp/header"
SIZE, SAMPLES, FRAMES = (int(args[i]) if len(args) > i else d for i, d in ((1, 900), (2, 48), (3, 72)))
FIRST, LAST = (int(args[i]) if len(args) > i else d for i, d in ((4, 0), (5, FRAMES - 1)))
sys.argv = [sys.argv[0], "--", "wheel", os.path.join(OUT_DIR, "x.png"), str(SIZE), str(SIZE), str(SAMPLES)]
sys.path.insert(0, HERE)

import bpy  # noqa: E402
from bpy_extras.object_utils import world_to_camera_view  # noqa: E402
from mathutils import Matrix, Vector  # noqa: E402

import math_renders as mr  # noqa: E402
import zodiac_dial as zd  # noqa: E402

ORDER = [30, 60, 90, 120, 150, 180]           # the order the aspects light up in
R, PHOTO_R = 1.64, 1.05
LIGHT = float(os.environ.get("WHEEL_LIGHT", 3.0))      # how bright the room around the metal is


def lit(deg, t):
    """How bright one kind of aspect is at loop time t (0 to 1): a soft bump, one after another."""
    n = len(ORDER)
    d = (t * n - (ORDER.index(deg) + 0.5) + n / 2) % n - n / 2
    return max(0.0, math.cos(min(abs(d) / 0.95, 1.0) * math.pi / 2)) ** 1.4


def pose(t):
    """The wheel faces the viewer and sways once per loop."""
    yaw = math.radians(-19 + 6.0 * math.sin(math.tau * t))
    pitch = math.radians(-11 + 4.0 * math.cos(math.tau * t))
    return Matrix.Rotation(yaw, 4, "Z") @ Matrix.Rotation(math.pi / 2 + pitch, 4, "X")


def build():
    sc = mr.setup()
    sc.render.film_transparent = True
    sc.render.image_settings.color_mode = "RGBA"
    sc.render.use_persistent_data = True
    mr.world(mr.hexc("#0b0d22"), mr.hexc("#2a1c5c"), stars=0.0)
    zd.studio_light(LIGHT)
    root = mr.link(bpy.data.objects.new("Wheel", None))
    _, _, mats = zd.dome(R, up=-1, thick=1.1)
    outer = zd.dial(r_sign=(1.80, 2.52), full=False, z=0.08, glyph=0.70)
    gold = mr.material(mr.hexc("#f5b651"), rough=0.13, coat=0.2, metal=1.0)
    mr.ring(PHOTO_R + 0.05, 0.055, gold)
    mr.ring(PHOTO_R + 0.15, 0.013, gold)
    bpy.ops.mesh.primitive_circle_add(vertices=128, radius=PHOTO_R + 0.045, fill_type="NGON")
    bpy.context.active_object.is_holdout = True                  # a hole the photo shows through
    for ob in list(bpy.context.scene.objects):
        if ob is not root and ob.parent is None:
            ob.parent = root
    cam = mr.camera((0, -13.0, 0), (0, 0, 0), lens=36 * 13.0 / (2 * outer * 1.06) * 0.985)
    for loc, power, rgb, size in (((-6, -8, 6), 1500, "#ffe0c2", 5), ((7, -8, 3), 1500, "#dcebff", 5), ((2, 6, 6), 900, "#d7c4ff", 6)):
        mr.area(loc, power, mr.hexc(rgb), size).visible_glossy = False          # these light the enamel without glaring in it
    glint = mr.area((5.2, -9.5, 3.4), 260, mr.hexc("#fff3df"), 3.2)              # one slim light that slides across the glaze
    glint.data.shape, glint.data.size_y = "RECTANGLE", 0.35
    mr.punchy()
    return sc, root, cam, mats


def main():
    os.makedirs(OUT_DIR, exist_ok=True)
    sc, root, cam, mats = build()
    where = {}
    for f in range(FIRST, LAST + 1):
        t = f / FRAMES
        root.matrix_world = pose(t)
        for deg, m in mats.items():
            m.node_tree.nodes["Principled BSDF"].inputs["Emission Strength"].default_value = 0.08 + 1.25 * lit(deg, t)
        bpy.context.view_layer.update()
        corners = [root.matrix_world @ Vector((x * PHOTO_R, y * PHOTO_R, 0)) for x, y in ((-1, 1), (1, 1), (1, -1), (-1, -1))]
        where[f] = [[round(c.x * SIZE, 3), round((1 - c.y) * SIZE, 3)] for c in (world_to_camera_view(sc, cam, p) for p in corners)]
        sc.render.filepath = os.path.join(OUT_DIR, f"wheel_{f:03d}.png")
        bpy.ops.render.render(write_still=True)
    with open(os.path.join(OUT_DIR, f"photo_{FIRST:03d}.json"), "w") as fh:
        json.dump({"size": SIZE, "frames": FRAMES, "corners": where}, fh)


if __name__ == "__main__":
    main()
