"""Today's real sky as a table of gold and enamel: Earth in the middle, the seven lights you can see without a telescope each
on its own circle, standing at the sign it is in right now.

    python scripts/render/sky3d.py                     # assets/sky-3d.webp and the words under it in README.md
    python scripts/render/sky3d.py --words             # only the words
    python scripts/render/sky3d.py --out x.png --when 2026-12-26T12:00 --size 846x500 --samples 24
"""
import argparse
import datetime as dt
import json
import math
import os
import re
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
p = argparse.ArgumentParser()
p.add_argument("--out", default=str(ROOT / "assets" / "sky-3d.webp"))
p.add_argument("--when")
p.add_argument("--size", default="1692x1010")
p.add_argument("--samples", type=int, default=48)
p.add_argument("--words", action="store_true")
A = p.parse_args(sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else sys.argv[1:])
sys.argv = [sys.argv[0]]
sys.path[:0] = [str(HERE.parent)]

import sky_today as st  # noqa: E402
from svgkit import SIGN_NAMES  # noqa: E402

WHEN = dt.datetime.fromisoformat(A.when) if A.when else dt.datetime.now(dt.timezone.utc).replace(tzinfo=None)
SKY = st.compute(WHEN)
ROWS = {r["key"]: r for r in SKY["rows"]}


def words():
    """The same facts in plain sentences, for everyone and for screen readers."""
    line = lambda k: f"**{ROWS[k]['name']}** in {SIGN_NAMES[ROWS[k]['sign']]}" + (" (moving backwards)" if ROWS[k]["retro"] else "")
    phase = st.PHASES[int((SKY["phase"] + 22.5) % 360 // 45)]
    days = {n: st.days_until(SKY["t"], SKY[n]) for n in ("full", "new")}
    seen = [line(k) for k in ("sun", "moon", "mercury", "venus", "mars", "jupiter", "saturn")]
    far = [line(k) for k in ("uranus", "neptune", "pluto")]
    alt = "Today's real sky as a gold table. Earth is in the middle. " + ". ".join(s.replace("**", "") for s in seen) + "."
    text = f"""<!-- SKY:START -->
<a href="https://raw.githack.com/windingsky9-droid/windingsky9-droid/main/play/sky-wheel.html"><img src="assets/sky-3d.webp" width="100%" alt="{alt}"></a>

{" · ".join(seen)}

Too far to see: {" · ".join(far)}

**Moon:** {phase.lower()}, {round(SKY["illum"] * 100)}% lit. Full moon {days["full"]}, new moon {days["new"]}.
<!-- SKY:END -->"""
    f = ROOT / "README.md"
    s = f.read_text(encoding="utf-8")
    if "<!-- SKY:START -->" in s:
        f.write_text(re.sub(r"<!-- SKY:START -->.*?<!-- SKY:END -->", lambda _: text, s, flags=re.S), encoding="utf-8")
    print(alt)


BALLS = {  # radius of its circle, size, two colours, how rough
    "moon": (.78, .215, "#f4f1ea", "#a9a6a0", .55), "mercury": (1.20, .170, "#c9b49a", "#6f5a48", .5), "venus": (1.64, .220, "#fff0c4", "#d8a24e", .35),
    "sun": (2.22, .335, "#ffae1c", "#ff8a10", .5), "mars": (2.80, .200, "#e8663a", "#7d2410", .5), "jupiter": (3.38, .325, "#f0d2a8", "#a5622f", .35),
    "saturn": (3.90, .250, "#f2d79a", "#b88a45", .35)}


def names(png, spots):
    """Write each planet's name and sign beside it, big and with a dark edge, never on top of each other or of another planet."""
    from PIL import Image, ImageDraw, ImageFilter, ImageFont
    im = Image.open(png).convert("RGB")
    W, H = im.size
    k = W / 1692
    big, small = (ImageFont.truetype(str(HERE / "fonts" / f"Inter-{f}.ttf"), round(n * k)) for f, n in (("ExtraBold", 43), ("SemiBold", 33)))
    boxes = [(x - r * 1.02, y - r * 1.02, x + r * 1.02, y + r * 1.02) for x, y, r, _ in spots.values()]
    keys, threads = list(spots), []
    for x, y, r, end in spots.values():
        threads += [(x + (end[0] - x) * t / 14, y + (end[1] - y) * t / 14) for t in range(15)]
    over = lambda a, b: max(0, min(a[2], b[2]) - max(a[0], b[0])) * max(0, min(a[3], b[3]) - max(a[1], b[1]))
    text = {q: ("Earth", "you are here") if q == "earth" else (ROWS[q]["name"], SIGN_NAMES[ROWS[q]["sign"]]) for q in keys}

    def options(i, key):
        """Every place a name could go, with how bad it is before the other names are looked at."""
        x, y, r, _ = spots[key]
        w, h = max(big.getlength(text[key][0]), small.getlength(text[key][1])) + 8 * k, 86 * k
        for away in (5, 14, 26, 42, 62, 88):
            for step in range(28):
                t = math.tau * step / 28
                cx, cy = x + math.cos(t) * (r + away * k + w / 2), y + math.sin(t) * (r + away * k + h / 2)
                box = (cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2)
                if box[0] < 8 or box[1] < 8 or box[2] > W - 8 or box[3] > H - 8:
                    continue
                cost = away * 6 * k + 30 * k * abs(math.sin(t)) + 14 * sum(over(box, b) for n, b in enumerate(boxes) if n != i) / k + 12 * over(box, boxes[i]) / k
                cost += 240 * k * sum(box[0] - 6 * k < p < box[2] + 6 * k and box[1] - 4 * k < q < box[3] + 4 * k for p, q in threads)
                gap = lambda q: math.hypot(max(box[0] - spots[q][0], 0, spots[q][0] - box[2]), max(box[1] - spots[q][1], 0, spots[q][1] - box[3])) - spots[q][2]
                cost += max(0, gap(key) + 14 * k - min(gap(q) for q in keys if q != key)) * 22                      # nearer to its own planet than to any other
                yield cost, box

    places = {key: sorted(options(i, key))[:90] for i, key in enumerate(keys)}
    pick = {key: places[key][0][1] for key in keys}
    for _ in range(8):                                                                                               # let the names make room for each other
        for key in sorted(keys, key=lambda q: places[q][0][0]):
            pick[key] = min(places[key], key=lambda o: o[0] + 24 * sum(over(o[1], pick[q]) for q in keys if q != key) / k)[1]
    pick = {key: (box, *text[key]) for key, box in pick.items()}
    dark = Image.new("L", im.size, 0)
    pen = ImageDraw.Draw(dark)
    for box, one, two in pick.values():
        cx = (box[0] + box[2]) / 2
        pen.text((cx, box[1] + 23 * k), one, font=big, fill=255, anchor="mm", stroke_width=round(9 * k))
        pen.text((cx, box[1] + 65 * k), two, font=small, fill=255, anchor="mm", stroke_width=round(8 * k))
    im.paste((3, 5, 20), (0, 0), dark.filter(ImageFilter.GaussianBlur(4 * k)))
    pen = ImageDraw.Draw(im)
    for key, (box, one, two) in pick.items():
        cx = (box[0] + box[2]) / 2
        x, y, r, _ = spots[key]
        px, py = min(max(x, box[0]), box[2]), min(max(y, box[1]), box[3])
        d = math.hypot(px - x, py - y)
        if d > r + 20 * k:                                                                                            # a short line when the name had to move away
            pen.line([(x + (px - x) * r / d, y + (py - y) * r / d), (px, py)], fill=(255, 255, 255), width=max(1, round(3 * k)))
        pen.text((cx, box[1] + 23 * k), one, font=big, fill=(255, 255, 255), anchor="mm")
        pen.text((cx, box[1] + 65 * k), two, font=small, fill=(255, 212, 122), anchor="mm")
    return im


def render():
    import bpy
    from bpy_extras.object_utils import world_to_camera_view
    from mathutils import Vector
    import math_renders as mr
    import zodiac_dial as zd
    from math_renders import hexc, link, material, ring, sphere, tube

    w, h = map(int, A.size.split("x"))
    mr.W, mr.H, mr.SAMPLES, mr.OUT = w, h, A.samples, str(Path(A.out).with_suffix(".png"))
    sc = mr.setup()
    mr.world(hexc("#060919"), hexc("#2b1d63"), stars=2.2)
    zd.studio_light(1.5)
    gold = material(hexc("#f7b54a"), rough=.15, coat=.3, metal=1.0)
    bright = material(hexc("#ffd98a"), rough=.18, coat=.4, metal=1.0, emit=.55)
    glyphs = bpy.data.fonts.load(zd.FONT)

    r0, r1, z, gap = 4.34, 5.28, .06, math.radians(.45)                    # the twelve signs
    glaze = {k: zd.guilloche(hexc(c)) for k, c in zd.ENAMEL.items()}
    for k in range(12):
        a = zd.sign_angle(k)
        zd.sector(a + gap, a + math.radians(30) - gap, r0, r1, z - .16, z, glaze[zd.ELEMENTS[k % 4]])
        zd.raised(mr.GLYPHS[k], glyphs, .92, zd.on_wheel(k, (r0 + r1) / 2, z + .05), bright, .045, .014)
    zd.annulus(r0 - .03, r1 + .03, z - .18, z - .03, gold)
    ring(r0 - .06, .055, gold).location.z = z - .01
    ring(r1 + .06, .070, gold).location.z = z - .01
    zd.annulus(r1 + .12, r1 + .34, z - .16, z - .02, zd.brushed_gold())
    ink = material(hexc("#120d08"), rough=.35, coat=.4)
    zd.marks([(math.radians(d), r1 + .14, r1 + (.30 if d % 10 == 0 else .24 if d % 5 == 0 else .20), .016 if d % 5 == 0 else .009) for d in range(360)], z - .022, .006, ink)
    ring(r1 + .37, .060, gold).location.z = z - .03

    bpy.ops.mesh.primitive_cylinder_add(radius=r0 - .05, depth=.08, vertices=256, location=(0, 0, -.05))         # the dark glass they stand on
    bpy.ops.object.shade_smooth()
    mr.crisp(bpy.context.active_object).data.materials.append(material(hexc("#050a22"), rough=.10, coat=0.0, ior=1.16))
    line = material(hexc("#ffcf74"), rough=.3, metal=1.0, emit=.35)
    for R, *_ in BALLS.values():
        ring(R, .011, line).location.z = -.008

    earth = material(hexc("#2f7de0"), rough=.35, coat=.8)
    N, L, b = zd.nodes_of(earth)
    noise, cr = N.new("ShaderNodeTexNoise"), N.new("ShaderNodeValToRGB")
    noise.inputs["Scale"].default_value, noise.inputs["Detail"].default_value = 2.6, 8.0
    cr.color_ramp.interpolation = "CONSTANT"
    cr.color_ramp.elements[0].color = (*hexc("#1a5fc4"), 1)
    cr.color_ramp.elements[1].position, cr.color_ramp.elements[1].color = .54, (*hexc("#3f9a4c"), 1)
    cr.color_ramp.elements.new(.64).color = (*hexc("#f4f8ff"), 1)
    L.new(noise.outputs[0], cr.inputs["Fac"])
    L.new(cr.outputs[0], b.inputs["Base Color"])
    L.new(cr.outputs[0], b.inputs["Emission Color"])
    b.inputs["Emission Strength"].default_value = .25
    sphere((0, 0, .30), .29, earth, seg=64)

    cam = Vector((0, -13.4, 10.6))
    spots = {}
    for key, (R, size, hi, lo, rough) in BALLS.items():
        a = math.radians(180 + ROWS[key]["lon"])
        spots[key] = Vector((R * math.cos(a), R * math.sin(a), size + .16))
    for key, (R, size, hi, lo, rough) in BALLS.items():
        at, a = spots[key], math.radians(180 + ROWS[key]["lon"])
        m = material(hexc(hi), rough=rough, coat=.35)
        if key == "sun":                                                                                           # all glow, no paint, so it stays golden
            b = zd.nodes_of(m)[2]
            b.inputs["Base Color"].default_value, b.inputs["Coat Weight"].default_value = (.02, .01, 0, 1), 0
            b.inputs["Emission Color"].default_value, b.inputs["Emission Strength"].default_value = (*hexc("#ffb21e"), 1), 1.0
        if key != "sun":
            N, L, b = zd.nodes_of(m)
            tc, mp, noise, cr = (N.new("ShaderNode" + n) for n in ("TexCoord", "Mapping", "TexNoise", "ValToRGB"))
            mp.inputs["Scale"].default_value = (.35, .35, 5.5) if key in ("jupiter", "saturn") else (1, 1, 1)
            L.new(tc.outputs["Object"], mp.inputs[0])
            L.new(mp.outputs[0], noise.inputs["Vector"])
            noise.inputs["Scale"].default_value, noise.inputs["Detail"].default_value = (2.2 if key in ("jupiter", "saturn") else 7.0), 7.0
            cr.color_ramp.elements[0].position, cr.color_ramp.elements[0].color = .36, (*hexc(lo), 1)
            cr.color_ramp.elements[1].position, cr.color_ramp.elements[1].color = .62, (*hexc(hi), 1)
            L.new(noise.outputs[0], cr.inputs["Fac"])
            L.new(cr.outputs[0], b.inputs["Base Color"])
            L.new(cr.outputs[0], b.inputs["Emission Color"])
            b.inputs["Emission Strength"].default_value = .10
        sphere(tuple(at), size, m, seg=72)
        tube([(at.x, at.y, -.01), (at.x, at.y, at.z - size + .01)], .018, gold)
        if key == "saturn":
            for r, t, c in ((1.42, .020, "#f6e2b4"), (1.66, .028, "#d9a75a"), (1.92, .016, "#fff0cf")):
                o = ring(size * r, t, material(hexc(c), rough=.3, metal=.6, emit=.15), rot=(math.radians(24), math.radians(12), 0))
                o.location = at
        ray = material(hexc(hi), rough=.4, emit=2.4)                                                              # a thread of light to its sign
        tube([((R + size * .6) * math.cos(a), (R + size * .6) * math.sin(a), .004), ((r0 - .13) * math.cos(a), (r0 - .13) * math.sin(a), .004)], .013, ray)
        sphere(((r0 - .10) * math.cos(a), (r0 - .10) * math.sin(a), .06), .075, ray)
    sun = bpy.data.lights.new("Sun", "POINT")
    sun.energy, sun.color, sun.shadow_soft_size = 160, hexc("#ffd9a0"), .3
    lamp = link(bpy.data.objects.new("Sun", sun))
    lamp.location, lamp.visible_glossy = spots["sun"] + Vector((0, 0, .5)), False
    mr.glow(threshold=1.1, size=7, strength=.40)
    try:
        sc.view_settings.view_transform, sc.view_settings.look, sc.view_settings.exposure = "Khronos PBR Neutral", "None", .1
    except TypeError:
        mr.punchy()
    eye = mr.camera(tuple(cam), (0, -1.32, 0), lens=44.6)
    for spot, power, col, size, shine in (((-8, -4, 7), 1200, "#ffe0c2", 5, 1), ((8.5, -3, 6), 1100, "#dcebff", 5, 1), ((-6, 9, 4), 800, "#d7c4ff", 4, 0), ((6, 9, 6), 800, "#ffe9d2", 5, 0)):
        mr.area(spot, power, hexc(col), size).visible_glossy = bool(shine)                       # the back lights would show as white patches on the glass
    bpy.ops.render.render(write_still=True)
    bpy.context.view_layer.update()
    flat = lambda q: (lambda c: (c.x * w, (1 - c.y) * h))(world_to_camera_view(sc, eye, Vector(q)))
    places = {}
    for key, (R, size, *_) in BALLS.items():
        a = math.radians(180 + ROWS[key]["lon"])
        x, y = flat(spots[key])
        side = flat(spots[key] + eye.matrix_world.to_quaternion() @ Vector((size * (1.95 if key == "saturn" else 1), 0, 0)))
        places[key] = (x, y, side[0] - x, flat(((r0 - .10) * math.cos(a), (r0 - .10) * math.sin(a), .06)))
    x, y = flat((0, 0, .30))
    places["earth"] = (x, y, flat(Vector((0, 0, .30)) + eye.matrix_world.to_quaternion() @ Vector((.29, 0, 0)))[0] - x, (x, y))
    im = names(mr.OUT, places)
    if A.out.endswith(".png"):
        im.save(A.out)
    else:
        im.save(A.out, "WEBP", quality=86, method=6)
        os.remove(mr.OUT)
    print("SAVED", A.out, os.path.getsize(A.out) // 1024, "KB")


if __name__ == "__main__":
    if not A.words:
        render()                      # if this fails, yesterday's picture and yesterday's words stay together
    words()
