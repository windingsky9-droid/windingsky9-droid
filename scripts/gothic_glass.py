"""Paints the stained glass for the gothic pictures: one round zodiac window and two tall lancets.

Plain numpy, no drawing program: every pane is a rule about distance and angle. Writes PNG textures that gothic_scene.py
hangs behind the carved stone.   python scripts/gothic_glass.py OUT_DIR [size]
"""
import json
import math
import re
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

TAU = 2 * math.pi
SIGNS = "aries taurus gemini cancer leo virgo libra scorpio sagittarius capricorn aquarius pisces".split()
# fire, earth, air, water: a light glass, a deep glass, and the glass behind them
ELEMENT = [("#ff4a66", "#c0103a", "#7a1b6e"), ("#4fd6a4", "#0f7f63", "#6a1c5c"), ("#ffa6d4", "#e0559f", "#5b2a9a"), ("#6f96ff", "#2d3fcb", "#8a1f63")]


def rgb(h):
    return np.array([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)], np.float32)


def noise(n, cell, seed):
    r = np.random.default_rng(seed).random((n // cell + 3, n // cell + 3)).astype(np.float32)
    return np.asarray(Image.fromarray(r).resize((n + 2 * cell, n + 2 * cell), Image.BICUBIC))[cell:cell + n, cell:cell + n]


class Pane:
    """An RGB picture plus a lead map; later paint covers earlier paint, and every border between paints becomes lead."""

    def __init__(self, n):
        self.c, self.lead, self.n = np.zeros((n, n, 3), np.float32), np.zeros((n, n), np.float32), n

    def fill(self, mask, col, vary=None, amount=0.0):
        col = rgb(col) if isinstance(col, str) else col
        v = 1 if vary is None else (1 - amount + 2 * amount * vary)[..., None]
        self.c = np.where(mask[..., None], col * v, self.c)

    def line(self, dist, width):
        """Lead where |dist| is small; dist is in window units."""
        self.lead = np.maximum(self.lead, np.clip(1.5 - np.abs(dist) / width, 0, 1))

    def finish(self, seed):
        n = self.n
        streak = noise(n, max(4, n // 40), seed) * .55 + noise(n, max(3, n // 150), seed + 1) * .45
        seeds = np.clip((noise(n, 6, seed + 2) - .93) * 14, 0, 1)
        c = self.c * (.62 + .76 * streak[..., None]) + seeds[..., None] * .10
        lead = np.asarray(Image.fromarray((self.lead * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(n / 2600)), np.float32) / 255
        out = c * (1 - lead[..., None]) + np.array([.012, .008, .016], np.float32) * lead[..., None]
        return Image.fromarray((np.clip(out, 0, 1) * 255).astype(np.uint8)), Image.fromarray((lead * 255).astype(np.uint8))


def glyph_mask(d, n, cx, cy, size, ang=0.0):
    """One zodiac sign as a soft mask, upright, centred at (cx, cy) in pixels."""
    loops, cur = [], None
    for cmd, body in re.findall(r"([MLHVQTZ])([^MLHVQTZ]*)", d):
        v = [float(x) for x in re.findall(r"-?\d+\.?\d*", body)]
        if cmd == "M":
            cur, q = [tuple(v[:2])], None
            loops.append(cur)
        elif cmd == "L":
            cur += list(zip(v[::2], v[1::2]))
        elif cmd == "H":
            cur += [(x, cur[-1][1]) for x in v]
        elif cmd == "V":
            cur += [(cur[-1][0], y) for y in v]
        elif cmd in "QT":
            for x in (zip(*[iter(v)] * 4) if cmd == "Q" else zip(*[iter(v)] * 2)):
                p = cur[-1]
                c = x[:2] if cmd == "Q" else (p if q is None else (2 * p[0] - q[0], 2 * p[1] - q[1]))
                e = x[-2:]
                for i in range(1, 9):
                    s = i / 8
                    cur.append(tuple((1 - s) ** 2 * p[k] + 2 * s * (1 - s) * c[k] + s * s * e[k] for k in (0, 1)))
                q = c
        if cmd not in "QT":
            q = None
    pts = np.concatenate([np.array(k) for k in loops])
    lo, hi = pts.min(0), pts.max(0)
    s, mid = size / max(hi - lo), (lo + hi) / 2
    m = Image.new("1", (n, n))
    for k in loops:  # even-odd fill: each loop flips what is inside it
        one = Image.new("1", (n, n))
        a = (np.array(k) - mid) * s
        a = np.stack([a[:, 0] * math.cos(ang) - a[:, 1] * math.sin(ang), a[:, 0] * math.sin(ang) + a[:, 1] * math.cos(ang)], 1)
        ImageDraw.Draw(one).polygon([(cx + x, cy - y) for x, y in a], fill=1)
        m = Image.fromarray(np.asarray(m) ^ np.asarray(one))
    return np.asarray(m.convert("L"), np.float32) / 255


def wheel(n, glyphs):
    """The big window, 5 units from middle to rim: twelve lights with a sign each, twelve hearts, one rose."""
    half = 5.05
    x, y = np.meshgrid((np.arange(n) + .5) / n * 2 * half - half, half - (np.arange(n) + .5) / n * 2 * half)
    x, y = x.astype(np.float32), y.astype(np.float32)
    r, a, P = np.hypot(x, y), np.arctan2(y, x), Pane(n)
    v = noise(n, n // 26, 5)
    P.fill(r < 6, "#3a0f3f", v, .4)
    for i, name in enumerate(SIGNS):
        light, deep, back = ELEMENT[i % 4]
        th = TAU / 4 - i * TAU / 12
        p, t = x * math.cos(th) + y * math.sin(th), -x * math.sin(th) + y * math.cos(th)
        h = np.where(p < 3.62, p * math.tan(TAU / 24) - .10, np.sqrt(np.maximum(0, .88 ** 2 - (p - 3.62) ** 2)))
        e = (h - np.abs(t)) * .97
        lamp = (p > 1.66) & (e > 0)
        vi = noise(n, n // 60, 20 + i)
        bead = ((np.floor(p * 5.2) + (t > 0)) % 2) == 0
        P.fill(lamp, "#ffe3b0", vi, .15)
        P.fill(lamp & bead, light, vi, .2)
        inner = lamp & (e > .11)
        u, w = (t + p * .55) * 3.3, (t - p * .55) * 3.3
        P.fill(inner, back, vi, .35)
        P.fill(inner & (((np.floor(u) + np.floor(w)) % 2) == 0), deep, vi, .35)
        flower = np.hypot(u - np.floor(u) - .5, w - np.floor(w) - .5) < .17
        P.fill(inner & flower, "#ffd0e2", vi, .2)
        for q, on in ((u, inner), (w, inner)):
            P.line(np.where(on, (q - np.round(q)) / 3.6, 9), .011)
        P.line(np.where(lamp, e - .11, 9), .016)
        for pc, rad, big in ((3.50, .60, True), (2.36, .27, False)):
            d = np.hypot(p - pc, t)
            P.lead = np.where(d < rad + .05, 0, P.lead)
            P.fill(d < rad + .05, "#ffe9c4", vi, .12)
            P.fill(d < rad, light, vi, .22)
            P.line(d - rad - .055, .020)
            P.line(d - rad + .004, .013)
            gx, gy = (pc * math.cos(th) + half) / (2 * half) * n, (half - pc * math.sin(th)) / (2 * half) * n
            if big:
                P.fill(d < rad - .09, deep, vi, .25)
                P.line(d - rad + .09, .010)
                m = glyph_mask(glyphs[name], n, gx, gy, .74 / (2 * half) * n)
                P.c = P.c * (1 - m[..., None]) + np.array([1.0, .93, .72], np.float32) * m[..., None]
            else:
                st = (np.arctan2(t, p - pc) * 5 / TAU) % 1
                star = d < .10 + .13 * (1 - 2 * np.abs(st - .5)) ** 1.4
                P.fill(star, "#fff4d6")
                P.line(np.where(d < rad, np.hypot(p - pc, t) - (.10 + .13 * (1 - 2 * np.abs(st - .5)) ** 1.4), 9), .009)
        # a heart in the corner between two lights
        th2 = th - TAU / 24
        px, tx = x * math.cos(th2) + y * math.sin(th2), -x * math.sin(th2) + y * math.cos(th2)
        d = np.hypot(px - 4.56, tx)
        P.lead = np.where(d < .40, 0, P.lead)
        P.fill(d < .40, "#ffd9ea", v, .15)
        P.fill(d < .33, "#4a1470", v, .3)
        P.line(d - .33, .013)
        hx, hy = (x - 4.56 * math.cos(th2)) / .23, (y - 4.545 * math.sin(th2)) / .23
        heart = (hx * hx + hy * hy - .62) ** 3 - hx * hx * hy ** 3 * 1.35 < 0
        P.fill(heart, "#ff2f63", v, .15)
    # the middle: a rose seen from above, ring inside ring
    P.lead = np.where(r < 1.62, 0, P.lead)
    for k, (rad, wob, m, c1, c2) in enumerate(((1.58, 0, 1, "#ffe3b0", "#ffe3b0"), (1.42, .13, 8, "#ff86b4", "#f0508f"), (1.10, .12, 7, "#f5447c", "#d61f58"),
                                               (.80, .10, 6, "#ff6f9d", "#c1124a"), (.52, .07, 5, "#ff9fbf", "#d61f58"), (.27, .04, 3, "#ffe0ea", "#ff86b4"))):
        s = (a * m / TAU + k * .37) % 1
        edge = rad - wob + wob * np.abs(np.sin(s * math.pi)) ** .6 * 1.3
        P.lead = np.where(r < edge, 0, P.lead)
        P.fill(r < edge, c1, v, .18)
        P.fill((r < edge) & (np.floor(a * m / TAU + k * .37) % 2 == 0), c2, v, .18)
        P.line(r - edge, .017)
        if m > 1:
            P.line(np.where((r < edge) & (r > edge - .36), (np.minimum(s, 1 - s)) * r * TAU / m, 9), .010)
    return P.finish(9)


def lancet(n, seed, sign):
    """A tall pointed window, 1 wide and 3 high in its own units, with a moon or a rose at the top."""
    w = n // 3
    x, y = np.meshgrid((np.arange(n) + .5) / n * 3 - 1.5, 3 - (np.arange(n) + .5) / n * 3)
    x, y = x.astype(np.float32), y.astype(np.float32)
    P = Pane(n)
    v = noise(n, n // 30, seed)
    P.fill(y < 9, "#4a1a6e", v, .4)
    u, q = (x + y * .5) * 6, (x - y * .5) * 6
    P.fill(((np.floor(u) + np.floor(q)) % 2) == 0, "#8a1f63", v, .4)
    P.fill(np.hypot(u - np.floor(u) - .5, q - np.floor(q) - .5) < .16, "#ffb3d6", v, .2)
    P.line((u - np.round(u)) / 6.7, .008)
    P.line((q - np.round(q)) / 6.7, .008)
    for k, cy in enumerate((2.18, 1.38, .58)):
        d = np.hypot(x, y - cy)
        light, deep, _ = ELEMENT[(k + seed) % 4]
        P.lead = np.where(d < .37, 0, P.lead)
        P.fill(d < .37, "#ffe3b0", v, .15)
        P.fill(d < .32, deep, v, .3)
        P.line(d - .37, .014)
        P.line(d - .32, .010)
        ang = np.arctan2(y - cy, x)
        if k == 0 and sign == "moon":
            P.fill((d < .23) & (np.hypot(x - .10, y - cy - .05) > .19), "#fff1cf", v, .1)
        elif k == 1:
            P.fill((np.hypot(x / .2, (y - cy) / .2) ** 2 - .62) ** 3 - (x / .2) ** 2 * ((y - cy) / .2) ** 3 * 1.35 < 0, "#ff4a7d", v, .15)
        else:
            for j, rad in enumerate((.25, .17, .09)):
                e = rad * (.82 + .18 * np.abs(np.sin(ang * 2.5 + j)))
                P.fill(d < e, (light, "#ffd0e2", light)[j], v, .15)
                P.line(d - e, .008)
    P.line(np.abs(x) - .43, .010)
    P.fill(np.abs(x) > .43, "#ffe3b0", v, .15)
    P.fill((np.abs(x) > .43) & (np.floor(y * 7) % 2 == 0), "#ff4a7d", v, .2)
    c, lead = P.finish(seed + 40)
    return c.crop((n // 2 - w // 2, 0, n // 2 + w // 2, n)), lead.crop((n // 2 - w // 2, 0, n // 2 + w // 2, n))


def bat(d, x, y, s, flap):
    """A little bat, wings up or down."""
    f = flap
    pts = [(0, -.28), (.12, -.52), (.2, -.26), (.62, -.55 * f - .1), (1.5, -.62 * f), (1.22, -.05), (.98, .12), (.72, .02), (.5, .3), (.24, .16), (0, .5)]
    d.polygon([(x + a * s, y + b * s) for a, b in pts] + [(x - a * s, y + b * s) for a, b in pts[::-1]], fill=(10, 4, 16))


def night(n, moon, seed):
    """The sky through an open arch: rose clouds, stars, a crescent or a full moon behind bats. 3 wide, 4 high."""
    w = n * 3 // 4
    y, x = np.mgrid[0:n, 0:w].astype(np.float32) / n
    c = rgb("#0b0620") * (1 - y[..., None]) ** 1.2 + rgb("#7a2f86") * y[..., None] ** 1.5
    cloud = sum(noise(n, max(4, n // k), seed + k)[:, :w] * a for k, a in ((4, .5), (9, .27), (22, .15), (50, .08)))
    band = np.clip((cloud - .47) * 3.4, 0, 1) * np.clip(y * 1.5 - .1, 0, 1)
    c = c * (1 - band[..., None] * .75) + rgb("#f07fb4") * band[..., None] * .62
    rng = np.random.default_rng(seed)
    im = np.zeros((n, w, 3), np.float32)
    for _ in range(260):
        sx, sy, b = rng.random() * w, rng.random() ** 1.4 * n, rng.random() ** 5
        r = (.0011 + .0028 * b) * n
        x0, x1, y0, y1 = int(max(0, sx - 6 * r)), int(min(w, sx + 6 * r)), int(max(0, sy - 6 * r)), int(min(n, sy + 6 * r))
        gy, gx = np.mgrid[y0:y1, x0:x1]
        dx, dy = np.abs(gx - sx) / r, np.abs(gy - sy) / r
        im[y0:y1, x0:x1] += (np.exp(-(dx * dx + dy * dy)) + b * np.exp(-dx * .55 - dy * 5) + b * np.exp(-dy * .55 - dx * 5))[..., None] * np.array([1, .9, .97]) * (.35 + b)
    c = c + im * (1 - band[..., None])
    mx, my, mr = (.36, .30, .135) if moon == "crescent" else (.40, .33, .15)
    d = np.hypot(x - mx, y - my) / mr
    c = c + rgb("#ffb7dc") * (np.exp(-np.maximum(0, d - 1) * 1.3) * .62)[..., None]
    spots = noise(n, n // 24, seed + 77)[:, :w] * .6 + noise(n, n // 60, seed + 78)[:, :w] * .4
    face = rgb("#fff0dc") * (1.18 - .55 * np.clip(spots, .25, .9))[..., None] * (1 - .25 * np.clip(d, 0, 1) ** 4)[..., None]
    k = np.clip((1 - d) * mr * n, 0, 1)
    if moon == "crescent":
        k = k * np.clip((np.hypot(x - mx - .062, y - my + .028) / (mr * .90) - 1) * mr * n, 0, 1)
    c = c * (1 - k[..., None]) + face * k[..., None]
    p = Image.fromarray((np.clip(c, 0, 1) * 255).astype(np.uint8)).resize((w * 2, n * 2), Image.LANCZOS)
    dr = ImageDraw.Draw(p)
    for bx, by, bs, f in (((.52, .24, .046, .9), (.60, .46, .034, .3), (.17, .50, .028, 1), (.46, .60, .022, .6)) if moon != "crescent" else ((.60, .52, .030, .8), (.14, .12, .022, .3))):
        bat(dr, bx * n * 2, by * n * 2, bs * n * 2, f)
    return p.resize((w, n), Image.LANCZOS)


if __name__ == "__main__":
    out, n = Path(sys.argv[1]), int(sys.argv[2]) if len(sys.argv) > 2 else 3000
    out.mkdir(parents=True, exist_ok=True)
    raw = json.loads((Path(__file__).parent / "glyphs.json").read_text())["glyphs"]
    g = {k.lower(): (v if isinstance(v, str) else v.get("d") or v.get("path")) for k, v in raw.items()}
    for name, (c, lead) in (("wheel", wheel(n, g)), ("lancet_moon", lancet(n // 2, 1, "moon")), ("lancet_rose", lancet(n // 2, 2, "rose"))):
        c.save(out / f"{name}.png")
        lead.save(out / f"{name}_lead.png")
    night(n // 2, "crescent", 3).save(out / "sky_moon.png")
    night(n // 2, "full", 8).save(out / "sky_bats.png")
