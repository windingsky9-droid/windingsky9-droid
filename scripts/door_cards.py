"""The twelve doors on my profile: a picture in a tall gothic arch, its light from the zodiac window, roses and its name.

    python scripts/door_cards.py --window back.png --sprites sprites.png --font PirataOne.ttf --fresh DIR --out assets/doors

--window is the chapel picture from gothic_scene.py (--shot wide): the lights are cut out of the render.
--fresh is a folder with new screenshots (battle.png, arena.png, lab.png, planet.png); the other pictures are in assets/.
Lettering: Pirata One (SIL Open Font License).
"""
import argparse
import math
import os

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont, ImageOps

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ap = argparse.ArgumentParser()
for k in ("window", "sprites", "font", "fresh", "out"):
    ap.add_argument("--" + k, required=True)
A = ap.parse_args()
G = "assets/gallery/"
DOORS = [  # in the order of the signs: file, name on the door, picture, which part of it (left, top, right, bottom; past 0..1 its edge is repeated), brighter by
    ("battle", "Watch/a battle", "battle.png", (.29, 0, .77, 1), 1.15), ("sky-wheel", "Sky/Wheel", G + "sky-wheel-today.jpg", (.09, .02, .63, .98), .97),
    ("arena", "Chess/Arena", "arena.png", (.04, .09, .99, 1), 1.0), ("room", "My/room", "assets/sushis-room.jpg", (.13, -.10, .87, 1.18), 1.12),
    ("studio", "3D/Studio", G + "studio-portfolio.jpg", (.49, .0, .97, .92), 1.5), ("lab", "Systems/Lab", "lab.png", (-.20, .04, 1.0, 1.2), 1.12),
    ("market", "Market/desk", G + "market-observatory.jpg", (.49, .02, .97, .94), 1.7), ("erebus", "Erebus/", G + "observatory-erebus.jpg", (.27, .0, .75, 1), 1.12),
    ("halo", "Halo/tactics", G + "halo-v12-director.jpg", (.20, .02, .66, 1), 1.2), ("orrery", "GitHub/orrery", "assets/github-orrery.jpg", (.33, .0, .81, 1), 1.12),
    ("observatory", "Obser-/vatory", G + "observatory-solar-system.jpg", (.28, 0, .76, 1), 1.0), ("winding-sky", "Winding/Sky", "planet.png", (.26, 0, 1, .78), 1.08)]
W, H, Q = 640, 800, 2                                             # drawn twice as big, then made smaller
TOP, SPRING, FOOT, L, R = 74, 452, 726, 44, 596


def arch(grow=0.0):
    """A pointed arch: two arcs that meet at the top."""
    l, r, top, foot = L - grow, R + grow, TOP - grow * 1.25, FOOT + grow
    w, h = (r - l) / 2, SPRING - top
    rad = (w * w + h * h) / (2 * w)
    a = np.linspace(0, math.asin(min(1, h / rad)), 60)
    right = np.stack([r - rad + rad * np.cos(a), SPRING - rad * np.sin(a)], 1)
    pts = np.concatenate([[(r, foot)], right, (right * (-1, 1) + (l + r, 0))[::-1], [(l, foot)]])
    return [tuple(p * Q) for p in pts]


def mask(grow=0.0):
    m = Image.new("L", (W * Q, H * Q))
    ImageDraw.Draw(m).polygon(arch(grow), fill=255)
    return m


def gradient(stops):
    """A brushed rose gold: colours along the diagonal."""
    y, x = np.mgrid[0:H * Q, 0:W * Q].astype(np.float32)
    t = ((x * .55 + y) / (W * Q * .55 + H * Q) * 3.2) % 1
    out = np.stack([np.interp(t, np.linspace(0, 1, len(stops)), [int(s[i:i + 2], 16) for s in stops]) for i in (1, 3, 5)], -1)
    return Image.fromarray(out.astype(np.uint8))


gold = gradient(["#fff0dc", "#f0b98e", "#a85a44", "#e9a684", "#ffe9d2", "#c07a5a", "#fff0dc"])
win = Image.open(A.window).convert("RGB")
u = win.width / 26
sheet = Image.open(A.sprites).convert("RGBA")
su = sheet.width / 12
rose = sheet.crop((round(9.55 * su), round(.42 * su), round(11.35 * su), round(2.22 * su)))
red = sheet.crop((round(.93 * su), round(.25 * su), round(2.53 * su), round(1.85 * su)))


def light(im, k):
    a = np.asarray(im, np.float32).copy()
    a[..., :3] = np.clip(a[..., :3] * k, 0, 255)
    return Image.fromarray(a.astype(np.uint8), im.mode)


m = Image.new("L", red.size)                                      # one red rose out of its bunch
ImageDraw.Draw(m).ellipse((4, 4, red.width - 4, red.height - 4), fill=255)
red.putalpha(Image.fromarray(np.minimum(np.asarray(red.getchannel("A")), np.asarray(m.filter(ImageFilter.GaussianBlur(3))))))
os.makedirs(A.out, exist_ok=True)
for i, (slug, name, pic, keep, gain) in enumerate(DOORS):
    card = Image.new("RGBA", (W * Q, H * Q))
    card.paste((24, 8, 24, 255), (0, 0), mask(19))
    card.paste(gold, (0, 0), mask(15))
    card.paste((36, 12, 32, 255), (0, 0), mask(2.5))
    box = ((R - L) * Q, (FOOT - TOP) * Q)
    src = Image.open(os.path.join(ROOT if "/" in pic else A.fresh, pic)).convert("RGB")
    cut = [round(v * (src.width, src.height)[k % 2]) for k, v in enumerate(keep)]
    pad = [max(0, -cut[0]), max(0, -cut[1]), max(0, cut[2] - src.width), max(0, cut[3] - src.height)]
    a = np.pad(np.asarray(src), ((pad[1], pad[3]), (pad[0], pad[2]), (0, 0)), mode="edge")
    src = Image.fromarray(a).crop((cut[0] + pad[0], cut[1] + pad[1], cut[2] + pad[0], cut[3] + pad[1]))
    im = light(ImageOps.fit(src, box, Image.LANCZOS).filter(ImageFilter.UnsharpMask(1.6, 70, 2)), gain).convert("RGBA")
    y = np.linspace(0, 1, box[1], dtype=np.float32)[:, None]
    shade = np.clip((y - .50) / .26, 0, 1) ** 1.3 * .90 + np.clip(.16 - y, 0, 1) * 1.2
    dark = Image.fromarray((np.repeat(np.clip(shade, 0, 1), box[0], 1) * 255).astype(np.uint8))
    im.paste((30, 8, 28), (0, 0), dark)
    full = Image.new("RGBA", card.size)
    full.paste(im, (L * Q, TOP * Q))
    card.paste(full, (0, 0), mask(0))
    inner = np.asarray(mask(0).filter(ImageFilter.GaussianBlur(9 * Q)), np.float32) / 255      # the wall is thick: the picture sits a little deeper
    edge = Image.fromarray((np.clip((1 - inner) * 1.5, 0, .8) * np.asarray(mask(0))).astype(np.uint8))
    card.paste((18, 4, 20), (0, 0), edge)
    # the name, on two lines
    d, size, words = ImageDraw.Draw(card), 132 * Q, [w for w in name.split("/") if w]
    while max((f := ImageFont.truetype(A.font, size)).getlength(w) for w in words) > (R - L - 74) * Q:
        size -= 2
    step = size * .80
    spots = [((W * Q / 2, (FOOT - 34) * Q - step * (len(words) - 1 - k)), w) for k, w in enumerate(words)]
    glow = Image.new("L", card.size)
    for at, w in spots:
        ImageDraw.Draw(glow).text(at, w, 255, f, anchor="ms")
    for r, c, k in ((20 * Q, (255, 50, 140), 1.5), (5 * Q, (255, 90, 160), 1.1)):
        g = glow.filter(ImageFilter.GaussianBlur(r / 2)).point(lambda v, k=k: min(255, int(v * k)))
        card.paste(c, (0, 0), Image.fromarray(np.minimum(np.asarray(g), np.asarray(mask(0)))))
    for at, w in spots:
        d.text(at, w, (255, 246, 240), f, anchor="ms")
    # its light, cut out of the render
    a = math.tau / 4 - i * math.tau / 12
    x, z, rr = 3.5 * math.cos(a), 3.5 * math.sin(a), .70
    c = win.crop([round(v) for v in ((13 + x - rr) * u, (6.2 - z - rr) * u, (13 + x + rr) * u, (6.2 - z + rr) * u)])
    s = 138 * Q
    c = light(c.resize((s, s), Image.LANCZOS).filter(ImageFilter.UnsharpMask(2, 70, 2)), 1.12)
    cx, cy = W * Q // 2, 78 * Q
    for r, fill in ((74, (24, 8, 24)), (71, None)):
        ring = Image.new("L", card.size)
        ImageDraw.Draw(ring).ellipse((cx - r * Q, cy - r * Q, cx + r * Q, cy + r * Q), fill=255)
        card.paste(gold if fill is None else fill, (0, 0), ring)
    ring = Image.new("L", (s, s))
    ImageDraw.Draw(ring).ellipse((5 * Q, 5 * Q, s - 5 * Q, s - 5 * Q), fill=255)
    card.paste(c, (cx - s // 2, cy - s // 2), ring)
    # roses at the foot
    for pic_, px, py, sz, spin in ((red, 54, 724, 108, 30 * i), (rose, 118, 748, 82, 47 * i + 20), (rose, 586, 724, 104, 64 * i + 100), (red, 526, 750, 78, 25 * i + 200)):
        r = light(pic_.rotate(spin, Image.BICUBIC).resize((sz * Q,) * 2, Image.LANCZOS), 1.45)
        sh = Image.new("RGBA", r.size, (20, 4, 16, 0))
        sh.putalpha(r.getchannel("A").filter(ImageFilter.GaussianBlur(5 * Q)).point(lambda v: v // 2))
        card.alpha_composite(sh, (px * Q - r.width // 2, (py + 4) * Q - r.height // 2))
        card.alpha_composite(r, (px * Q - r.width // 2, py * Q - r.height // 2))
    card = card.resize((W, H), Image.LANCZOS)
    card.save(f"{A.out}/{slug}.webp", quality=84, method=6)
print("wrote", len(DOORS), "doors,", sum(os.path.getsize(f"{A.out}/{d[0]}.webp") for d in DOORS) // 1024, "KB")
