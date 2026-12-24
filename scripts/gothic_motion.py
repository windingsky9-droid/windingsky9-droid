"""The moving header: the zodiac lights run round the window, candles flicker, petals fall, bats fly and the cat blinks.

    python scripts/gothic_motion.py --shot wide --back back.png --front front.png --sprites sprites.png --person cut.png \\
        --place .5 .15 .88 --crop .88 --anchor .525 --width 1920 --frames 72 --out frames_dir

Nothing is rendered again: every movement is light and small pictures added to the two still layers. The loop closes exactly.
"""
import argparse
import math
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont
from scipy import ndimage as nd

from gothic_comp import Portrait, arr, blur, compose, load, screen, tuck

TAU = 2 * math.pi
VIEW = {"wide": (0, 0, 26, 12.4), "phone": (0, 1.1, 13.2, 17.6)}
ap = argparse.ArgumentParser()
for k in ("shot", "back", "front", "person", "sprites", "out"):
    ap.add_argument("--" + k)
ap.add_argument("--place", type=float, nargs=3)
ap.add_argument("--anchor", type=float, default=.5)
ap.add_argument("--crop", type=float, default=1.0)
ap.add_argument("--rays", type=float, default=.24)
ap.add_argument("--width", type=int, default=1920)
ap.add_argument("--frames", type=int, default=72)
ap.add_argument("--tuck", type=float, nargs="*", default=(), help="x y size turn, for each extra rose")
ap.add_argument("--font")
ap.add_argument("--say", nargs=4, action="append", default=[], metavar=("X", "Y", "SIZE", "TEXT"), help="a line of lettering: share of width, of height, of width")
ap.add_argument("--only", type=int, nargs="*", help="just these frames, for a look")
A = ap.parse_args()
cx, cz, vw, vh = VIEW[A.shot]
W, H, N = A.width, round(A.width * vh / vw / 2) * 2, A.frames
U = W / vw                                                    # pixels to one unit of the scene
RNG = np.random.default_rng(5)


def px(x, z, y=0.0):
    """Where a point of the scene lands in the picture (y < 0 is nearer than the wall)."""
    s = 34 / (34 + y)
    return (x - cx) * s * U + W / 2, H / 2 - (z - cz) * s * U


back, front = load(A.back, (W, H)), load(A.front, (W, H), True)
if len(A.tuck):
    front = tuck(front, A.sprites, np.reshape(A.tuck, (-1, 4)))
who = Portrait(A.person, W, H, A.place, A.anchor, A.crop)
eye = px(0, 0)
kw = dict(rays=A.rays, eye=(eye[0] / W, eye[1] / H), grain=0)
base = compose(back, who, front, **kw)
Y, X = np.mgrid[0:H, 0:W].astype(np.float32)
cover = (1 - who.al) * (1 - front[..., 3:])                   # what of the wall can be seen

# ---------- the twelve lights ----------
rx, rz = (X - eye[0]) / U, (eye[1] - Y) / U
rad, ang = np.hypot(rx, rz), np.arctan2(rz, rx)
lights = []
for i in range(12):
    d = np.abs((ang - (TAU / 4 - i * TAU / 12) + math.pi) % TAU - math.pi)
    m = np.clip((.262 - d) / .03, 0, 1) * np.clip((rad - 1.72) / .12, 0, 1) * np.clip((4.55 - rad) / .12, 0, 1)
    pure = (back / np.maximum(back.max(-1, keepdims=True), 1e-3)) ** 2.4                         # pale glass gets more of its own colour, not white
    lit = back * (1 + .85 * m[..., None] * pure)
    lights.append((compose(lit, who, front, **kw) - base).astype(np.float16))


def bump(f, c, w):
    d = (f - c + N / 2) % N - N / 2
    return math.exp(-.5 * (d / w) ** 2)


# ---------- candles ----------
hot = (back[..., 0] > .955) & (back[..., 1] > .87) & (back[..., 0] - back[..., 2] > .06) & (back[..., 1] - back[..., 2] > .025)     # nothing else is this white
deep = nd.distance_transform_edt(hot)
seed, n = nd.label(deep > np.maximum(1.2, .55 * nd.maximum_filter(deep, (int(W * .045), int(W * .012)))))      # two flames that touch are still two
near, blob = tuple(nd.distance_transform_edt(seed == 0, return_indices=True)[1]), nd.label(hot)[0]
lab = np.where(hot & (blob[near] == blob), seed[near], 0)
flames = []
for i, s in enumerate(nd.find_objects(lab)):
    h, w = s[0].stop - s[0].start, s[1].stop - s[1].start
    if (lab[s] == i + 1).sum() > (W / 1000) ** 2 * 6 and h > w * .8 and w < W * .022:
        up, side = int(h * .75) + 3, int(w * .9) + 4                                         # room above and beside for it to stretch and lean
        a0, a1, b0, b1 = max(0, s[0].start - up), min(H, s[0].stop + 4), max(0, s[1].start - side), min(W, s[1].stop + side)
        own = nd.binary_dilation(nd.binary_fill_holes(lab[a0:a1, b0:b1] == i + 1))
        deep = nd.distance_transform_edt(own)
        flames.append(dict(box=(a0, a1, b0, b1), x=(s[1].start + s[1].stop) / 2, y0=s[0].start, y1=s[0].stop, h=h, matte=nd.gaussian_filter(own.astype(np.float32), .7),
                           core=nd.gaussian_filter((deep / deep.max()).astype(np.float32), .8),
                           waves=[(int(k), RNG.random() * TAU, a) for k, a in ((RNG.integers(3, 6), .5), (RNG.integers(7, 12), .35), (RNG.integers(13, 19), .25))]))
print("flames", len(flames))
FIRE = np.array([[1.0, .50, .14], [1.0, .80, .40], [1.0, .97, .84], [1.0, 1.0, .97]], np.float32)     # from the edge of a flame to its heart


def candles(out, f):
    """Each flame is drawn again in its own shape: it stretches up from the wick, leans a little and never bends the wall behind it."""
    for c in flames:
        a0, a1, b0, b1 = c["box"]
        x, h, foot = c["x"] - b0, c["h"], c["y1"] - a0
        q = sum(a * math.sin(TAU * k * f / N + p) for k, p, a in c["waves"])                 # -1 .. 1, closes on itself
        yy, xx = np.mgrid[0:a1 - a0, 0:b1 - b0].astype(np.float32)
        up = np.maximum(foot - yy, 0)
        src = [np.where(yy < foot, foot - up / (1.13 + .13 * q), yy), xx - (.055 * q + .02 * math.sin(TAU * 2 * f / N + c["x"])) * up - (up / h) ** 2 * h * .03 * q]
        m, core = (nd.map_coordinates(c[k], src, order=1, mode="constant") for k in ("matte", "core"))
        t = np.clip(core * 1.25 + .30 * np.clip(1 - up / h, 0, 1), 0, 1) * 3                   # hottest low down and in the middle
        lo = np.minimum(t.astype(int), 2)
        fire = FIRE[lo] + (FIRE[lo + 1] - FIRE[lo]) * (t - lo)[..., None]
        see = cover[a0:a1, b0:b1] * m[..., None]
        patch = out[a0:a1, b0:b1]
        patch[:] = patch * (1 - see) + fire * see
        r = int(h * 4.2)
        a0, a1, b0, b1 = max(0, int(c["y0"] - r)), min(H, int(c["y1"] + r)), max(0, int(c["x"] - r)), min(W, int(c["x"] + r))
        g = np.exp(-((X[a0:a1, b0:b1] - c["x"]) ** 2 + (Y[a0:a1, b0:b1] - (c["y0"] + c["y1"]) / 2) ** 2) / (2 * (h * 1.35) ** 2))[..., None]
        out[a0:a1, b0:b1] += g * np.array([1.0, .56, .30], np.float32) * (.05 + .085 * q) * (.35 + .65 * cover[a0:a1, b0:b1])


def vis(x, y):
    return float(cover[min(H - 1, int(y)), min(W - 1, max(0, int(x))), 0])


# ---------- the night outside ----------
def arch(w, spring, foot, n=40):
    R = 2 * w
    a = np.linspace(0, math.acos((R - w) / R), n)
    r = np.stack([R * np.cos(a) - (R - w), spring + R * np.sin(a)], 1)
    return np.concatenate([[(w, foot)], r, r[::-1][1:] * (-1, 1), [(-w, foot)]])


def night(x, foot=.45, w=1.75, spring=2.35):
    """The part of an opening where the sky shows, between the stone."""
    im = Image.new("L", (W, H))
    d = ImageDraw.Draw(im)
    d.polygon([px(x + a, b) for a, b in arch(w - .06, spring, foot + .05)], fill=255)

    def line(p, r):
        d.line([px(a, b, -.22) for a, b in p], fill=0, width=max(2, round(r * 2.5 * U)))

    for sg in (-1, 1):
        line(arch(w / 2 - .05, spring - w * .62, foot) + (x + sg * w / 2, 0), .055)
    t = np.linspace(0, TAU, 40)
    line(np.stack([x + w * .40 * np.cos(t), spring + w * .62 + w * .40 * np.sin(t)], 1), .055)
    for i in range(4):
        u = TAU / 8 + i * TAU / 4
        line(np.stack([x + w * (.185 * math.cos(u) + .150 * np.cos(t)), spring + w * (.62 + .185 * math.sin(u) + .150 * np.sin(t))], 1), .028)
    return np.asarray(im, np.float32)[..., None] / 255 * cover


skies = [night(-10.25), night(10.25)] if A.shot == "wide" else []
stars = []
for m in skies:
    ys, xs = np.nonzero((m[..., 0] > .99) & (back.max(-1) < .72))
    for j in RNG.choice(len(xs), 15, replace=False):
        stars.append((xs[j], ys[j], RNG.uniform(.7, 1.5) * W / 1500, int(RNG.integers(1, 4)), RNG.random() * TAU, m))


def twinkle(out, f):
    for x, y, r, k, p, m in stars:
        w = max(0, math.sin(TAU * k * f / N + p)) ** 3
        if w < .02:
            continue
        q = int(r * 9)
        a0, a1, b0, b1 = max(0, y - q), min(H, y + q + 1), max(0, x - q), min(W, x + q + 1)
        dx, dy = np.abs(X[a0:a1, b0:b1] - x), np.abs(Y[a0:a1, b0:b1] - y)
        g = np.exp(-(dx ** 2 + dy ** 2) / (2 * r ** 2)) + .55 * np.exp(-dx / (r * 2.4) - dy / (r * .45)) + .55 * np.exp(-dy / (r * 2.4) - dx / (r * .45))
        out[a0:a1, b0:b1] = screen(out[a0:a1, b0:b1], g[..., None] * w * np.array([1.0, .93, 1.0], np.float32) * m[a0:a1, b0:b1])


def bat(size, flap):
    """A small bat from above and behind, wings up or down. Drawn four times too big, then made smaller."""
    s = size * 4
    im = Image.new("L", (int(s * 2.6), int(s * 1.8)))
    d, c = ImageDraw.Draw(im), np.array([s * 1.3, s * .9])
    lift = .42 * flap
    for sg in (-1, 1):
        wing = [(0, -.10), (.28, -.20 - lift * .5), (.62, -.24 - lift), (1.18, -.05 - lift * 1.35), (.96, .02 - lift * .9), (.86, .20 - lift * .6), (.66, .05 - lift * .5), (.50, .24 - lift * .3), (.32, .08), (.16, .24), (0, .16)]
        d.polygon([tuple(c + (sg * a * s, b * s)) for a, b in wing], fill=255)
        d.polygon([tuple(c + (sg * a * s, b * s)) for a, b in ((.02, -.18), (.13, -.36), (.15, -.12))], fill=255)
    d.ellipse([*(c + (-.13 * s, -.24 * s)), *(c + (.13 * s, .26 * s))], fill=255)
    return np.asarray(im.resize((im.width // 4, im.height // 4), Image.LANCZOS), np.float32) / 255


def paste(out, a, col, x, y, m=None, rim=None):
    h, w = a.shape[:2]
    x, y = int(round(x - w / 2)), int(round(y - h / 2))
    x0, y0, x1, y1 = max(0, x), max(0, y), min(W, x + w), min(H, y + h)
    if x0 >= x1 or y0 >= y1:
        return
    a = a[y0 - y:y1 - y, x0 - x:x1 - x]
    a = a[..., None] if a.ndim == 2 else a
    col = col[y0 - y:y1 - y, x0 - x:x1 - x] if isinstance(col, np.ndarray) and col.ndim == 3 else np.asarray(col, np.float32)
    if m is not None:
        a = a * m[y0:y1, x0:x1]
    out[y0:y1, x0:x1] = out[y0:y1, x0:x1] * (1 - a) + col * a


FLOCK = [(1, 0, 0, .20, .0), (1, -.055, .42, .15, 1.7), (1, -.10, -.35, .17, 3.1), (0, .45, .1, .13, .8), (0, .40, .55, .11, 2.2)]


def bats(out, f):
    t = f / N
    if skies:
        for side, lag, dz, size, p in FLOCK:                                                 # across the open arches
            u = ((t * (1 if side else -1) + lag) % 1) * 1.6 - .3
            x = (10.25 if side else -10.25) - 2.2 + 4.4 * u
            paste(out, bat(size * U, math.sin(TAU * 12 * t + p)), (.06, .02, .09), *px(x, 2.5 + dz + .35 * math.sin(TAU * (u + p)), -.05), skies[side])
    u = (t * 1.0 + .30) % 1                                                                  # and one that found its way in
    x, z = cx + vw * (.62 - 1.24 * u), cz + vh * (.355 + .045 * math.sin(TAU * 2 * u)) - (0 if A.shot == "wide" else 1.9)
    b = bat((.58 if A.shot == "wide" else .46) * U, math.sin(TAU * 9 * t))
    at = px(x, z, -3)
    paste(out, np.asarray(Image.fromarray(b).resize((b.shape[1], b.shape[0]))), (.05, .015, .075), *at, cover)


# ---------- the cat, the name, the petals ----------
def blink(out, f):
    if A.shot != "wide":
        return
    shut = max(bump(f, N * .42, 1.0), bump(f, N * .42 + 5, .8))
    if shut < .05:
        return
    for sg in (-1, 1):
        x, y = px(-11.55 + sg * .107, .26 + 1.255 * 1.02, -1.05)
        r = .075 * U
        a0, a1, b0, b1 = int(y - 3 * r), int(y + 3 * r), int(x - 3 * r), int(x + 3 * r)
        dx, dy = (X[a0:a1, b0:b1] - x) / r, (Y[a0:a1, b0:b1] - y) / r
        lid = np.clip(1.5 - np.hypot(dx, dy), 0, 1) * (1 - .55 * np.exp(-((dy - .15) / .12) ** 2) * (np.abs(dx) < .7))
        out[a0:a1, b0:b1] = out[a0:a1, b0:b1] * (1 - lid[..., None] * shut) + np.array([.055, .04, .07], np.float32) * lid[..., None] * shut


box = np.zeros((H, W), bool)
for x0, x1, z0, z1 in (((-13, -7.2, -3.6, -.9), (7.2, 13, -3.6, -.9)) if A.shot == "wide" else ((-6.6, 6.6, 6.7, 9.8),)):
    (a, b), (c, d) = px(x0, z1), px(x1, z0)
    box[max(0, int(b)):int(d), max(0, int(a)):int(c)] = True
face = blur(((base[..., 0] > .86) & (base[..., 2] > .52) & (base[..., 1] < base[..., 0] - .05) & box).astype(np.float32)[..., None], W / 1500) * cover


def shimmer(out, f):
    c = (-.12 + 1.24 * f / N) * W
    band = np.exp(-(((X + Y * .5 - H * .33) - c) / (W * .030)) ** 2)[..., None] * face
    out += band * np.array([.34, .46, .40], np.float32) + blur(band, W / 120) * np.array([.55, .22, .40], np.float32)


sheet = arr(Image.open(A.sprites).convert("RGBA"))
su = sheet.shape[1] / 12
poses = []
for i in range(24):
    x, y = (6 - 5.28 + .96 * (i % 12)) * su, (4 + 1.5 + 1.5 * (i // 12)) * su
    s = sheet[int(y - .5 * su):int(y + .5 * su), int(x - .5 * su):int(x + .5 * su)].copy()
    s[..., :3] = np.clip(s[..., :3] * 1.3, 0, 1)
    poses.append(s)
petals = []
for i in range(30 if A.shot == "wide" else 24):
    near = RNG.random() ** 1.5
    x = RNG.random()
    if near > .35 and A.place[0] - .13 < x < A.place[0] + .13:                               # not across the face
        x = x + (.27 if x > A.place[0] else -.27)
    size = (.24 + .52 * near) * U
    fuzz = max(0, near - .72) * 9 * W / 1920
    pics = []
    for p in poses:
        im = np.stack([np.asarray(Image.fromarray(p[..., c] * (p[..., 3] if c < 3 else 1)).resize((round(size * 1.35),) * 2, Image.LANCZOS)) for c in range(4)], -1)
        if fuzz > .3:
            im = nd.gaussian_filter(im, (fuzz, fuzz, 0))
        pics.append(np.clip(im, 0, 1))
    petals.append(dict(x=x, y=RNG.random(), near=near, pics=pics, turn=int(RNG.integers(1, 4)) * (1 if RNG.random() < .5 else -1), p=int(RNG.integers(0, 24)), sway=RNG.uniform(.008, .022), k=int(RNG.integers(1, 3)), a=RNG.random() * TAU))


def fall(out, f, inside):
    t = f / N
    for q in petals:
        if (q["near"] < .35) != inside:
            continue
        s = q["pics"][int(q["p"] + 24 * q["turn"] * t) % 24]
        y = ((q["y"] + t) % 1) * 1.24 - .12
        x = q["x"] + q["sway"] * math.sin(TAU * q["k"] * t + q["a"]) - .03 * (y - .5)
        x, y, h, w = int(x * W), int(y * H), *s.shape[:2]
        x0, y0, x1, y1 = max(0, x), max(0, y), min(W, x + w), min(H, y + h)
        if x0 >= x1 or y0 >= y1:
            continue
        p = s[y0 - y:y1 - y, x0 - x:x1 - x]
        m = cover[y0:y1, x0:x1] if inside else 1.0
        dim = .62 if inside else 1.0
        out[y0:y1, x0:x1] = out[y0:y1, x0:x1] * (1 - p[..., 3:] * m) + p[..., :3] * m * dim


words = np.zeros((H, W, 1), np.float32)
for x, y, size, text in A.say:
    im = Image.new("L", (W * 2, H * 2))
    ImageDraw.Draw(im).text((float(x) * W * 2, float(y) * H * 2), text, 255, ImageFont.truetype(A.font, round(float(size) * W * 2)), anchor="mm")
    words = np.maximum(words, arr(im.resize((W, H), Image.LANCZOS))[..., None])
halo, under = blur(words, W / 160), blur(words, W / 520)


def say(out):
    out *= 1 - .75 * np.clip(under * 2.2, 0, 1)
    out[:] = screen(out, halo * np.array([1.0, .22, .55], np.float32) * .9)
    out[:] = out * (1 - words) + np.array([1.0, .93, .90], np.float32) * words


Path(A.out).mkdir(parents=True, exist_ok=True)
for f in (A.only if A.only is not None else range(N)):
    out = base.copy()
    for i, d in enumerate(lights):
        w = bump(f, (i + .5) * N / 12, N / 30)
        if w > .01:
            out += d * np.float32(w)
    twinkle(out, f)
    bats(out, f)
    candles(out, f)
    blink(out, f)
    fall(out, f, True)
    shimmer(out, f)
    if A.say:
        say(out)
    fall(out, f, False)
    Image.fromarray((np.clip(out, 0, 1) * 255 + .5).astype(np.uint8)).save(f"{A.out}/{f:03d}.png", compress_level=1)
print("wrote", A.out, W, H, N)
