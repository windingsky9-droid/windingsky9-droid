"""The picture cards on the profile: one frame, one typeface, nine worlds to open.

    python scripts/cards.py <Winding Display .ttf/.woff2> <Barlow SemiBold .ttf/.woff2> [names...]

Writes assets/cards/<name>.webp (600 x 400, title and one line) and <name>-phone.webp (420 x 420, a big title only).
With the word "titles" it draws the gold section headings instead (assets/titles/gold-*.webp).
"""
import io
import math
import sys
from pathlib import Path

import numpy as np
from fontTools.ttLib import TTFont
from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageFont

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "assets" / "cards"
OUT.mkdir(parents=True, exist_ok=True)
AA = 2                                              # drawn at twice the size, then shrunk


def font_file(path):                                # PIL cannot read woff2, fontTools can
    f = TTFont(path)
    f.flavor = None
    b = io.BytesIO()
    f.save(b)
    return b.getvalue()


TITLE, LINE = font_file(sys.argv[1]), font_file(sys.argv[2])
face = lambda data, size: ImageFont.truetype(io.BytesIO(data), size)
pic = lambda p: Image.open(ROOT / p).convert("RGB")


def cover(im, w, h, cx=.5, cy=.5, zoom=1.0):
    """Fill w x h with the picture, looking at (cx, cy)."""
    s = max(w / im.width, h / im.height) * zoom
    cw, ch = w / s, h / s
    x, y = min(max(0, cx * im.width - cw / 2), im.width - cw), min(max(0, cy * im.height - ch / 2), im.height - ch)
    return im.resize((w, h), Image.LANCZOS, box=(x, y, x + cw, y + ch))


def glow(w, h, spots, base):
    """A dark backdrop with soft coloured lights: (x, y, radius, colour, strength)."""
    y, x = np.mgrid[0:h, 0:w].astype(np.float32)
    a = np.empty((h, w, 3), np.float32)
    a[:] = base
    for sx, sy, r, col, k in spots:
        d = np.hypot((x - sx * w) / (r * w), (y - sy * h) / (r * w))
        a += np.exp(-d * d * 2.2)[..., None] * np.array(col, np.float32) * k
    a += np.random.default_rng(3).normal(0, 1.4, (h, w, 1))
    return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))


def tilt(im, quad, size):
    """Lay a square picture into a quad (four corners, clockwise from top left)."""
    w, h = im.size
    A, b = [], []
    for (x, y), (u, v) in zip(quad, ((0, 0), (w, 0), (w, h), (0, h))):
        A += [[x, y, 1, 0, 0, 0, -u * x, -u * y], [0, 0, 0, x, y, 1, -v * x, -v * y]]
        b += [u, v]
    k = np.linalg.solve(np.array(A, float), np.array(b, float))
    return im.convert("RGBA").transform(size, Image.PERSPECTIVE, k, Image.BICUBIC)


def stars(im, n, seed):
    r, d = np.random.default_rng(seed), ImageDraw.Draw(im, "RGBA")
    for _ in range(n):
        x, y, s, a = r.random() * im.width, r.random() * im.height, r.random() ** 4 * 2.6 + .5, int(60 + 190 * r.random() ** 2)
        d.ellipse((x - s, y - s, x + s, y + s), fill=(255, 244, 222, a))
    return im


def chess(w, h):
    bg = glow(w, h, [(.08, .2, .55, (150, 26, 34), .9), (.95, .25, .55, (24, 80, 150), .9), (.5, 1.0, .6, (190, 130, 50), .35)], (9, 9, 14))
    b = pic("assets/cards/src/board.jpg").resize((1600, 1600), Image.LANCZOS)
    fr = Image.new("RGB", (1720, 1720), (58, 33, 16))                                # a walnut frame with a gold line
    d = ImageDraw.Draw(fr)
    d.rectangle((0, 0, 1719, 1719), outline=(120, 74, 34), width=14)
    d.rectangle((46, 46, 1673, 1673), outline=(226, 176, 88), width=8)
    fr.paste(b, (60, 60))
    lx, rx, ty, by, sh = (.13, .87, .06, 1.08, .20) if w > h else (.02, .98, .07, .98, .17)
    q = [((lx + sh * .72) * w, ty * h), ((rx - sh * .72) * w, ty * h), ((rx + .10) * w, by * h), ((lx - .10) * w, by * h)]
    board = tilt(fr, q, (w, h))
    shade = Image.new("L", (w, h), 0)
    ImageDraw.Draw(shade).polygon([(x, y + .03 * h) for x, y in q], fill=230)
    bg.paste((0, 0, 0), (0, 0), shade.filter(ImageFilter.GaussianBlur(.03 * w)))
    a = np.asarray(board.convert("RGB"), np.float32)                                  # light falls from the back
    y = np.linspace(1.12, .70, h)[:, None, None]
    lit = Image.fromarray(np.clip(a * y * np.array([1.02, .96, .90]), 0, 255).astype(np.uint8))
    bg.paste(lit, (0, 0), board.getchannel("A"))
    return bg


def sign(w, h):
    bg = stars(glow(w, h, [(.5, .42, .5, (46, 58, 140), .95), (.1, .9, .5, (96, 26, 90), .55), (.95, .1, .4, (18, 90, 110), .5)], (7, 9, 24)), 260, 5)
    ring, d = Image.new("RGBA", (w, h)), None
    d = ImageDraw.Draw(ring)
    cx, cy, R = w * .5, h * .43, min(w, h) * (.62 if w > h else .54)
    for i in range(360):
        a, long = math.radians(i), .055 if i % 30 == 0 else .03 if i % 10 == 0 else .014
        d.line((cx + R * math.cos(a), cy + R * math.sin(a), cx + R * (1 + long) * math.cos(a), cy + R * (1 + long) * math.sin(a)), fill=(255, 215, 130, 235 if i % 30 == 0 else 120), width=3 if i % 30 == 0 else 2)
    d.ellipse((cx - R, cy - R, cx + R, cy + R), outline=(255, 215, 130, 150), width=2)
    bg.paste(ring, (0, 0), ring)

    def medal(key, x, y, size, dim=1.0):
        m = Image.open(ROOT / f"play/zodiac/{key}.webp").convert("RGBA").resize((int(size), int(size)), Image.LANCZOS)
        s = Image.new("L", (w, h), 0)
        s.paste(m.getchannel("A").point(lambda v: int(v * .8)), (int(x - size / 2), int(y - size / 2 + size * .05)))
        bg.paste((0, 0, 4), (0, 0), s.filter(ImageFilter.GaussianBlur(size * .05)))
        if dim < 1:
            m = Image.merge("RGBA", [c.point(lambda v: int(v * dim)) for c in m.split()[:3]] + [m.getchannel("A")])
        bg.paste(m, (int(x - size / 2), int(y - size / 2)), m)
    S = min(w, h)
    if w > h:
        medal("scorpio", cx - .37 * w, cy + .06 * h, S * .52, .72)
        medal("taurus", cx + .37 * w, cy + .06 * h, S * .52, .72)
    medal("leo", cx, cy, S * (.84 if w > h else .80))
    return bg


CARDS = {   # name: (title, one line, picture for w x h)
    "war": ("War Table", "3D chess. Every capture is a fight.", lambda w, h: cover(pic("assets/war-table.jpg"), w, h, .66 if w > h else .70, .40, 1.12)),
    "chess": ("Chess Arena", "Rome against Greece, with war horns.", chess),
    "sign": ("Your Sign", "Twelve gold medals, one birthday sky.", sign),
    "wheel": ("Sky Wheel", "The real sky, any day from 1800 to 2050.", lambda w, h: cover(pic("assets/cards/src/wheel.jpg").point(lambda v: min(255, int(v * 1.5))), w, h, .5, .34, 1.0)),
    "worlds": ("Observatory", "Six worlds going round one sun.", lambda w, h: cover(pic("assets/gallery/observatory-ringed-world.jpg"), w, h, .55, .42, 1.0)),
    "hole": ("Black Hole", "It bends the light behind it.", lambda w, h: cover(pic("assets/gallery/observatory-erebus.jpg"), w, h, .515, .56, 2.0 if w > h else 1.75)),
    "planet": ("Living Planet", "Type a few words and it grows.", lambda w, h: cover(pic("assets/cards/src/planet.jpg"), w, h, .50, .40, 1.0)),
    "stars": ("Two Stars", "My GitHub as a star system.", lambda w, h: cover(pic("assets/github-orrery-pair.jpg"), w, h, .505, .53, 1.42)),
    "room": ("My Room", "Walk round it, sundown to midnight.", None),
}


def room(w, h):
    g = Image.open(ROOT / "assets/sushis-room-loop.gif")
    g.seek(15)
    g = g.convert("RGB")
    keep = Image.new("L", (270, 120), 0)                                              # a clean patch of night over the old label,
    ImageDraw.Draw(keep).polygon([(0, 0), (270, 0), (270, 98), (150, 164), (0, 164)], fill=255)      # but not over the wall
    g.paste(g.crop((690, 10, 960, 130)), (25, 10), keep)
    return cover(g.filter(ImageFilter.GaussianBlur(.5)), w, h, .5, .44, 1.12 if w > h else 1.0)


CARDS["room"] = (*CARDS["room"][:2], room)


def gold(size, mask):
    """Letters in polished gold: light above, dark below, a bright line where they meet."""
    w, h = size
    y = np.linspace(0, 1, h)[:, None]
    stops = np.array([[255, 246, 210], [255, 214, 122], [226, 160, 62], [255, 226, 150], [196, 128, 44]], float)
    t = np.array([0, .42, .56, .62, 1])
    col = np.stack([np.interp(y[:, 0], t, stops[:, i]) for i in range(3)], -1)[:, None, :]
    im = Image.fromarray(np.broadcast_to(col, (h, w, 3)).astype(np.uint8))
    im.putalpha(mask)
    return im


def card(name, w, h, phone):
    title, line, art = CARDS[name]
    W, H = w * AA, h * AA
    im = art(W, H).convert("RGB")
    a = np.asarray(im, np.float32)                                                    # dark below, for the words
    y, x = np.mgrid[0:H, 0:W].astype(np.float32) / np.array([H, W], np.float32)[:, None, None]
    k = np.clip((y - (.42 if phone else .46)) / .5, 0, 1) ** 1.25
    v = 1 - .35 * np.clip(np.hypot((x - .5) * 1.25, (y - .5) * 1.1) * 1.55 - .55, 0, 1)
    a = (a * (1 - .90 * k[..., None]) + np.array([7, 7, 12]) * (.90 * k[..., None])) * v[..., None]
    im = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))

    size = (int(H * .165) if phone else int(H * .158))
    f = face(TITLE, size)
    while f.getlength(title) > W * (.90 if phone else .88):
        size -= 2
        f = face(TITLE, size)
    ty = H * (.885 if phone else .815)
    m = Image.new("L", (W, H), 0)
    ImageDraw.Draw(m).text((W / 2, ty), title, 255, f, anchor="ms")
    dark = m.filter(ImageFilter.MaxFilter(5)).filter(ImageFilter.GaussianBlur(size * .10))
    im.paste((0, 0, 0), (0, 0), dark.point(lambda q: min(255, int(q * 1.5))))
    top, bot = int(ty - size * .78), int(ty + size * .24)
    strip = gold((W, bot - top), m.crop((0, top, W, bot)))
    im.paste(strip, (0, top), strip)
    if not phone:
        ImageDraw.Draw(im).text((W / 2, H * .918), line, (240, 232, 216), face(LINE, int(H * .068)), anchor="ms")

    r = int(.062 * H)                                                                 # rounded, with a thin gold rim
    shape = Image.new("L", (W, H), 0)
    ImageDraw.Draw(shape).rounded_rectangle((0, 0, W - 1, H - 1), r, 255)
    rim = Image.new("L", (W, H), 0)
    ImageDraw.Draw(rim).rounded_rectangle((3, 3, W - 4, H - 4), r - 3, None, 255, 5)
    im.paste(Image.new("RGB", (W, H), (214, 164, 84)), (0, 0), rim.point(lambda q: int(q * .85)))
    im = im.convert("RGBA")
    im.putalpha(shape)
    out = OUT / f"{name}{'-phone' if phone else ''}.webp"
    im.resize((w, h), Image.LANCZOS).save(out, quality=84, method=6)
    return out


TITLES = {"play": "Come in and play", "sign": "Pick your sign", "move": "Play me at chess", "sky": "The sky today",
          "stars": "Two stars, one system", "math": "Painted with maths", "me": "Who I am", "hood": "Under the hood"}


def heading(name):
    """Gold letters with a dark edge, so they read on a light page and on a dark one."""
    W, H, text = 2000, 260, TITLES[name]
    size = 150
    while face(TITLE, size).getlength(text) > 1480:
        size -= 2
    f = face(TITLE, size)
    m = Image.new("L", (W, H), 0)
    d = ImageDraw.Draw(m)
    d.text((W / 2, 176), text, 255, f, anchor="ms")
    half, y = f.getlength(text) / 2 + 60, 128
    for side in (-1, 1):                                                              # a line that thins out, and a small diamond
        x0, x1 = W / 2 + side * half, W / 2 + side * 960
        d.polygon([(x0, y - 5), (x1, y), (x0, y + 5)], fill=255)
        d.polygon([(x0 + side * 34, y), (x0 + side * 8, y - 22), (x0 - side * 18, y), (x0 + side * 8, y + 22)], fill=255)
    edge = m.filter(ImageFilter.MaxFilter(9)).filter(ImageFilter.GaussianBlur(1.2))
    im = Image.new("RGBA", (W, H), (58, 32, 8, 0))
    im.putalpha(edge)
    strip = gold((W, 208), m.crop((0, 26, W, 234)))
    im.alpha_composite(strip, (0, 26))
    out = ROOT / "assets" / "titles" / f"gold-{name}.webp"
    im.resize((W // 2, H // 2), Image.LANCZOS).save(out, quality=88, method=6)
    return out


if __name__ == "__main__":
    if sys.argv[3:] == ["titles"]:
        for n in TITLES:
            print(heading(n).stat().st_size // 1024, "KB", n)
        sys.exit()
    from multiprocessing import get_context
    jobs = [(n, *size) for n in sys.argv[3:] or CARDS for size in ((600, 400, False), (420, 420, True))]
    with get_context("fork").Pool(3) as pool:
        for p in pool.starmap(card, jobs):
            print(p.name, p.stat().st_size // 1024, "KB")
