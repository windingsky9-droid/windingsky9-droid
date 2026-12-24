"""The twelve doors on my profile: a picture in a gothic arch, its light from the zodiac window, a rose and its name.

    python scripts/door_cards.py --window back.png --sprites sprites.png --font PirataOne.ttf --out assets/doors

--window is the chapel picture from gothic_scene.py (--shot wide, without the lettering): the lights are cut out of the render.
Lettering: Pirata One (SIL Open Font License).
"""
import argparse
import math
import os

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont, ImageOps

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ap = argparse.ArgumentParser()
for k in ("window", "sprites", "font", "out"):
    ap.add_argument("--" + k, required=True)
A = ap.parse_args()
DOORS = [  # in the order of the signs: file, name on the door, picture, which part of it (left, top, right, bottom, 0..1)
    ("battle", "Watch a battle", "play/hub/battle.webp", (0, 0, .86, 1)), ("sky-wheel", "Sky Wheel", "assets/gallery/sky-wheel-today.jpg", (.09, .10, .62, .84)),
    ("arena", "Chess Arena", "play/hub/arena.webp", (.09, 0, .67, 1)), ("room", "My room", "assets/sushis-room.jpg", (.17, .06, .82, .98)),
    ("studio", "3D Studio", "assets/gallery/studio-portfolio.jpg", (.49, .16, .97, .92)), ("lab", "Systems Lab", "play/hub/lab.webp", (0, .06, .82, .86)),
    ("market", "Market", "assets/gallery/market-observatory.jpg", (.49, .16, .97, .92)), ("erebus", "Erebus", "assets/gallery/observatory-erebus.jpg", (.2, .08, .82, 1)),
    ("halo", "Halo tactics", "assets/gallery/halo-v12-director.jpg", (.18, .18, .72, 1)), ("orrery", "GitHub orrery", "assets/github-orrery.jpg", (.16, .04, .84, 1)),
    ("observatory", "Observatory", "assets/gallery/observatory-solar-system.jpg", (.12, .02, .88, 1)), ("winding-sky", "Winding Sky", "play/hub/planet.webp", (.30, 0, 1, .98))]
W, H, Q = 640, 640, 2                                             # drawn twice as big, then made smaller
TOP, SPRING, FOOT, L, R = 62, 408, 566, 44, 596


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
for i, (slug, name, pic, keep) in enumerate(DOORS):
    card = Image.new("RGBA", (W * Q, H * Q))
    card.paste((24, 8, 24, 255), (0, 0), mask(19))
    card.paste(gold, (0, 0), mask(15))
    card.paste((36, 12, 32, 255), (0, 0), mask(2.5))
    box = ((R - L) * Q, (FOOT - TOP) * Q)
    src = Image.open(os.path.join(ROOT, pic)).convert("RGB")
    src = src.crop([round(v * (src.width, src.height)[k % 2]) for k, v in enumerate(keep)])
    im = ImageOps.fit(src, box, Image.LANCZOS).filter(ImageFilter.UnsharpMask(1.4, 60, 2)).convert("RGBA")
    y = np.linspace(0, 1, box[1], dtype=np.float32)[:, None]
    shade = np.clip((y - .60) / .24, 0, 1) ** 1.2 * .93 + np.clip(.22 - y, 0, 1) * 1.6
    dark = Image.fromarray((np.repeat(np.clip(shade, 0, 1), box[0], 1) * 255).astype(np.uint8))
    im.paste((30, 8, 28), (0, 0), dark)
    full = Image.new("RGBA", card.size)
    full.paste(im, (L * Q, TOP * Q))
    card.paste(full, (0, 0), mask(0))
    # the name
    d, size = ImageDraw.Draw(card), 78 * Q
    while (f := ImageFont.truetype(A.font, size)).getlength(name) > (R - L - 96) * Q:
        size -= 2
    at = (W * Q / 2, (FOOT - 46) * Q)
    glow = Image.new("L", card.size)
    ImageDraw.Draw(glow).text(at, name, 255, f, anchor="mm")
    for r, c, k in ((16 * Q, (255, 60, 140), 1.5), (4 * Q, (255, 90, 160), 1.1)):
        g = glow.filter(ImageFilter.GaussianBlur(r / 2)).point(lambda v, k=k: min(255, int(v * k)))
        card.paste(c, (0, 0), Image.fromarray(np.minimum(np.asarray(g), np.asarray(mask(0)))))
    d.text(at, name, (255, 246, 240), f, anchor="mm")
    # its light, cut out of the render
    a = math.tau / 4 - i * math.tau / 12
    x, z, rr = 3.5 * math.cos(a), 3.5 * math.sin(a), .70
    c = win.crop([round(v) for v in ((13 + x - rr) * u, (6.2 - z - rr) * u, (13 + x + rr) * u, (6.2 - z + rr) * u)])
    s = 124 * Q
    c = light(c.resize((s, s), Image.LANCZOS).filter(ImageFilter.UnsharpMask(2, 70, 2)), 1.12)
    cx, cy = W * Q // 2, 70 * Q
    for r, fill in ((67, (24, 8, 24)), (64, None)):
        ring = Image.new("L", card.size)
        ImageDraw.Draw(ring).ellipse((cx - r * Q, cy - r * Q, cx + r * Q, cy + r * Q), fill=255)
        card.paste(gold if fill is None else fill, (0, 0), ring)
    ring = Image.new("L", (s, s))
    ImageDraw.Draw(ring).ellipse((5 * Q, 5 * Q, s - 5 * Q, s - 5 * Q), fill=255)
    card.paste(c, (cx - s // 2, cy - s // 2), ring)
    # roses at the foot
    for pic_, px, py, sz, spin in ((red, 52, 566, 104, 30 * i), (rose, 112, 590, 76, 47 * i + 20), (rose, 588, 568, 98, 64 * i + 100), (red, 532, 592, 72, 25 * i + 200)):
        r = light(pic_.rotate(spin, Image.BICUBIC).resize((sz * Q,) * 2, Image.LANCZOS), 1.45)
        sh = Image.new("RGBA", r.size, (20, 4, 16, 0))
        sh.putalpha(r.getchannel("A").filter(ImageFilter.GaussianBlur(5 * Q)).point(lambda v: v // 2))
        card.alpha_composite(sh, (px * Q - r.width // 2, (py + 4) * Q - r.height // 2))
        card.alpha_composite(r, (px * Q - r.width // 2, py * Q - r.height // 2))
    card = card.resize((W, H), Image.LANCZOS)
    card.save(f"{A.out}/{slug}.webp", quality=84, method=6)
print("wrote", len(DOORS), "doors,", sum(os.path.getsize(f"{A.out}/{d[0]}.webp") for d in DOORS) // 1024, "KB")
