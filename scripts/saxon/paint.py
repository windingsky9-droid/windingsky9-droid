"""Paints the seven war-band shields: colour, roughness and height maps for each one.

    python paint.py out_dir [size]

Every rim carries a real Old English word in Anglo-Saxon runes. S is drawn as the book-hand rune
found on the Seax of Beagnoth, and X is spelled C+S, so nothing here can be mistaken for a modern badge.
"""
import math
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

BAND = (0.775, 0.915)          # the cream ring the runes sit on, as a share of the radius

SHIELDS = {
    "sun":   dict(word="SUSHIR-SACSON", field="rays", a="#2a63c9", b="#17387f", seed=3),
    "boar":  dict(word="EOFOR", field="wedges", a="#b5301f", b="#6e1712", seed=11),
    "wyrm":  dict(word="WVRM", field="swirl", a="#262223", b="#a83c12", seed=23),
    "wolf":  dict(word="WULF", field="bend", a="#2f7049", b="#14352a", seed=31),
    "horse": dict(word="HORS", field="swirl", a="#c98a22", b="#7a3f16", seed=47),
    "ship":  dict(word="SCIP", field="waves", a="#1f8389", b="#0f454d", seed=59),
    "raven": dict(word="HRYFN", field="halves", a="#5a3a99", b="#b9b6cb", seed=71),
    "foe":   dict(word="", field="halves", a="#26262a", b="#3b3438", seed=13),                 # the other side, on the war table
}
# In the words above Y stands in for ash (the ae of hraefn) and V for yr (the y of wyrm).

RUNE = {
    "S": [[(.32, 0), (.32, 1)], [(.32, .52), (.78, .14)]],
    "U": [[(.24, 1), (.24, 0), (.76, .32), (.76, 1)]],
    "H": [[(.22, 0), (.22, 1)], [(.78, 0), (.78, 1)], [(.22, .28), (.78, .5)], [(.22, .5), (.78, .72)]],
    "I": [[(.5, 0), (.5, 1)]],
    "R": [[(.26, 1), (.26, 0), (.74, .22), (.26, .46), (.76, 1)]],
    "A": [[(.3, 1), (.3, 0)], [(.3, .02), (.62, .24), (.84, .06)], [(.3, .34), (.78, .64)]],
    "O": [[(.3, 1), (.3, 0)], [(.3, .02), (.62, .24), (.84, .06)], [(.3, .34), (.62, .56), (.84, .38)]],
    "Y": [[(.3, 1), (.3, 0)], [(.3, .02), (.78, .32)], [(.3, .34), (.78, .64)]],
    "V": [[(.24, 1), (.24, 0), (.76, .32), (.76, 1)], [(.5, .5), (.5, 1)]],
    "M": [[(.2, 1), (.2, 0), (.8, .42)], [(.8, 1), (.8, 0), (.2, .42)]],
    "N": [[(.5, 0), (.5, 1)], [(.22, .34), (.78, .6)]],
    "C": [[(.34, 0), (.34, 1)], [(.34, .36), (.76, .66), (.76, 1)]],
    "F": [[(.28, 1), (.28, 0)], [(.28, .34), (.8, .02)], [(.28, .62), (.8, .3)]],
    "E": [[(.2, 1), (.2, 0), (.5, .3), (.8, 0), (.8, 1)]],
    "W": [[(.3, 1), (.3, 0), (.74, .22), (.3, .46)]],
    "L": [[(.36, 1), (.36, 0), (.78, .3)]],
    "G": [[(.14, 0), (.86, 1)], [(.86, 0), (.14, 1)]],
    "P": [[(.8, 0), (.52, .22), (.24, 0), (.24, 1), (.52, .78), (.8, 1)]],
}


def rgb(h):
    h = h.lstrip("#")
    return np.array([int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)])


def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


class Canvas:
    def __init__(self, n, seed):
        self.n, self.rng = n, np.random.default_rng(seed)
        y, x = np.mgrid[0:n, 0:n]
        self.x, self.y = (x + .5) / n * 2 - 1, 1 - (y + .5) / n * 2
        self.r, self.t = np.hypot(self.x, self.y), np.arctan2(self.y, self.x)

    def noise(self, cx, cy):
        """Soft random blobs, cx by cy of them across the shield, 0 to 1."""
        a = Image.fromarray((self.rng.random((cy + 3, cx + 3)) * 255).astype(np.uint8))
        a = np.asarray(a.resize((self.n, self.n), Image.BICUBIC), float) / 255
        return a

    def lines(self, strokes, closed=False):
        im = Image.new("L", (self.n, self.n), 0)
        d = ImageDraw.Draw(im)
        for pts, w in strokes:
            q = [((px + 1) / 2 * self.n, (1 - py) / 2 * self.n) for px, py in pts]
            d.line(q, fill=255, width=max(1, round(w * self.n)), joint="curve")
            k = w * self.n / 2
            for px, py in (q[0], q[-1]):
                d.ellipse((px - k, py - k, px + k, py + k), fill=255)
        return np.asarray(im.filter(ImageFilter.GaussianBlur(.8)), float) / 255


def field(c, kind):
    """Which of the shield's two paints covers each point, 0 to 1."""
    r, t, x, y = c.r, c.t, c.x, c.y
    e = 2.2 / c.n
    if kind == "rays":
        return smooth(-.05, .05, np.sin(t * 16 + math.pi / 2)) * .55
    if kind == "wedges":
        return smooth(-.05, .05, np.sin(t * 5 + math.pi / 2))
    if kind == "swirl":
        return smooth(-.07, .07, np.sin(t * 7 + r * 3.4))
    if kind == "bend":
        return smooth(-e, e, y - x * .55)
    if kind == "waves":
        s = y + .06 * np.sin(x * 15 + 1)
        return np.where(y < -.02, smooth(-.12, .12, np.sin(s * 34)), 0) * smooth(.02, -.06, y)
    if kind == "halves":
        return smooth(-e, e, x)
    raise ValueError(kind)


def runes(c, word):
    """The word, spelled round the band as often as it fits, as (points, width) strokes."""
    lo, hi = BAND
    h, mid = (hi - lo) * .56, (lo + hi) / 2
    adv = h * .98
    unit = [ch for ch in word + "-"]
    n = max(1, int(2 * math.pi * mid / (adv * len(unit))))
    seq = unit * n
    out = []
    for i, ch in enumerate(seq):
        a = math.pi / 2 - (i + .5) / len(seq) * 2 * math.pi
        rad, tan = np.array([math.cos(a), math.sin(a)]), np.array([math.sin(a), -math.cos(a)])
        if ch == "-":
            p = rad * mid
            out.append(([p + rad * .008, p - rad * .008], .017))
            continue
        for pl in RUNE[ch]:
            out.append(([rad * (mid + h / 2 - v * h) + tan * (u - .5) * h * .62 for u, v in pl], h * .125))
    return out


def paint(key, n=2048):
    s = SHIELDS[key]
    c = Canvas(n, s["seed"])
    rng, r = c.rng, c.r

    # planks and grain
    edges = np.linspace(-1, 1, 9) + rng.uniform(-.02, .02, 9)
    plank = np.digitize(c.x, edges)
    tone = rng.uniform(-1, 1, 12)[plank]
    gap = np.min([np.abs(c.x - e) for e in edges[1:-1]], 0)
    groove = np.exp(-(gap / .0042) ** 2)
    grain = c.noise(90, 5) * .3 + c.noise(260, 9) * .4 + c.noise(620, 20) * .3
    blotch = c.noise(7, 7) * .5 + c.noise(19, 19) * .3 + c.noise(60, 60) * .2

    # the paint itself
    k = field(c, s["field"])[..., None]
    col = rgb(s["a"]) * (1 - k) + rgb(s["b"]) * k
    col = col * (1 + .10 * tone[..., None] + .34 * (grain - .5)[..., None] + .30 * (blotch - .5)[..., None])
    lo, hi = BAND
    ring = smooth(lo - .003, lo + .003, r) * smooth(hi + .003, hi - .003, r)
    cream = rgb("#e9dcc0") * (1 + .30 * (blotch - .5) + .22 * (grain - .5))[..., None]
    col = col * (1 - ring[..., None]) + cream * ring[..., None]
    ink = c.lines(runes(c, s["word"]))
    for q in (lo, hi):
        ink = np.maximum(ink, np.exp(-((r - q) / .0055) ** 2))
    col = col * (1 - ink[..., None] * .985) + rgb("#0c0907") * ink[..., None] * .985

    # battle wear: rubbed edges, scratches, a few real cuts
    cuts = []
    for _ in range(170):
        a, d, ln, w = rng.uniform(0, 6.28), math.sqrt(rng.random()) * .95, rng.uniform(.02, .16), rng.uniform(.0006, .0017)
        px, py, q = math.cos(a) * d, math.sin(a) * d, rng.uniform(0, 3.14)
        cuts.append(([(px, py), (px + math.cos(q) * ln, py + math.sin(q) * ln)], w))
    scratch = c.lines(cuts)
    deep = []
    for _ in range(7):
        a, q, ln = rng.uniform(0, 6.28), rng.uniform(0, 3.14), rng.uniform(.10, .24)
        px, py = math.cos(a) * .82, math.sin(a) * .82
        deep.append(([(px, py), (px + math.cos(q) * ln, py + math.sin(q) * ln)], .0052))
    gouge = c.lines(deep)
    worn = blotch * .62 + grain * .30 + smooth(.55, 1.0, r) * .17 + groove * .10 - ring * .045
    bare = np.clip(smooth(.625, .70, worn) + scratch * .75 + gouge, 0, 1)[..., None]
    wood = (rgb("#a87a4a") * (1 - grain[..., None]) + rgb("#5a3a20") * grain[..., None]) * (1 + .12 * tone[..., None])
    col = col * (1 - bare) + wood * bare
    grime = np.clip(groove * .75 + smooth(.90, 1.0, r) * .42 + smooth(.58, .44, blotch) * .10, 0, 1)[..., None]
    col = col * (1 - grime * .8)

    rough = .44 + .20 * (blotch - .5) + .12 * (grain - .5) + .34 * bare[..., 0] + .22 * grime[..., 0]
    height = .62 + .10 * (grain - .5) - .42 * groove - .16 * bare[..., 0] - .10 * scratch - .45 * gouge + .05 * ink + .03 * ring
    px = lambda a: Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8))
    return px(col), px(rough), px(height)


if __name__ == "__main__":
    out, n = Path(sys.argv[1]), int(sys.argv[2]) if len(sys.argv) > 2 else 2048
    out.mkdir(parents=True, exist_ok=True)
    for key in SHIELDS:
        for im, tag in zip(paint(key, n), ("color", "rough", "height")):
            im.save(out / f"{key}-{tag}.png")
        print(key, "painted")
