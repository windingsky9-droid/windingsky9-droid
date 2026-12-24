#!/usr/bin/env python3
"""Put the profile header together: stars, my photo, the path-traced wheel and the text.

    python scripts/header_wheel.py -- /tmp/header          # Blender: the wheel, frame by frame
    python scripts/build_header.py /tmp/header             # this file: the finished header

Writes assets/hero.avif (animated), assets/hero.webp (animated, for older browsers), assets/hero.jpg (still)
and the same three for phones, assets/hero-phone.*. The photo is only cropped to a circle and set in
perspective. By default it comes from the header this one replaced; --photo takes another square picture.

Fonts: Cinzel and Inter (SIL Open Font License), fetched once from the Google Fonts repository.
"""
import argparse
import glob
import io
import json
import math
import os
import random
import subprocess
import urllib.request

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FONT_URL = "https://raw.githubusercontent.com/google/fonts/main/ofl/"
FONTS = {"Cinzel": "cinzel/Cinzel%5Bwght%5D.ttf", "Inter": "inter/Inter%5Bopsz%2Cwght%5D.ttf"}
OLD_HEADER = "ea9a895:assets/hero.jpg"          # where the photo sits in the previous header:
PHOTO_BOX = (516.8, 384.6, 129.0)               # centre x, centre y, radius

GOLD, INK, MUTED, MINT = "#ffd88a", "#f3f5ff", "#b4bddc", "#5ef0c8"
NAMES = [  # in the order header_wheel.py lights them: angle, name, what it looks like, colour
    (30, "semisextile", "next-door neighbours", "#a58aff"), (60, "sextile", "two hexagons", "#5fb4ff"),
    (90, "square", "three squares", "#ff7a62"), (120, "trine", "four triangles", "#3fe8b2"),
    (150, "quincunx", "one twelve-point star", "#ff7ab6"), (180, "opposition", "straight across", "#ffc55c")]

LAYOUTS = {
    "hero": {"size": (1920, 900), "wheel": (474, 412, 800), "text": (1000, 0), "caption": (474, 858),
             "quiet": (970, 150, 1780, 745)},
    "hero-phone": {"size": (1080, 1320), "wheel": (540, 420, 800), "text": (72, 640), "caption": (540, 872),
                   "quiet": (40, 830, 1040, 1290)},
}


def font(name, size, weight, cache):
    path = os.path.join(cache, f"{name}.ttf")
    if not os.path.exists(path):
        os.makedirs(cache, exist_ok=True)
        urllib.request.urlretrieve(FONT_URL + FONTS[name], path)
    f = ImageFont.truetype(path, size)
    f.set_variation_by_axes([min(max(size, 14), 32), weight] if name == "Inter" else [weight])
    return f


def sky(w, h, quiet, seed=7):
    """Deep blue space, a little lighter behind the wheel, with a few hundred round stars. None inside `quiet`:
    a star beside a word reads as punctuation."""
    y, x = np.mgrid[0:h, 0:w].astype(np.float32)
    top, low = np.array([20, 32, 78], np.float32), np.array([4, 6, 17], np.float32)
    d = np.clip(np.hypot((x - w * 0.25) / (w * 0.62), (y - h * 0.45) / (h * 1.05)), 0, 1)[..., None]
    img = top * (1 - d) ** 1.5 + low * (1 - (1 - d) ** 1.5)
    rnd = random.Random(seed)
    for _ in range(int(w * h / 4200)):
        sx, sy, m = rnd.uniform(0, w), rnd.uniform(0, h), rnd.random() ** 5
        if quiet[0] < sx < quiet[2] and quiet[1] < sy < quiet[3]:
            continue
        s, peak = 0.55 + 1.15 * m, 70 + 185 * m
        tint = np.array(rnd.choice([(255, 255, 255)] * 5 + [(255, 226, 180), (196, 220, 255)]), np.float32) / 255
        x0, x1, y0, y1 = int(max(sx - 6, 0)), int(min(sx + 7, w)), int(max(sy - 6, 0)), int(min(sy + 7, h))
        g = np.exp(-((x[y0:y1, x0:x1] - sx) ** 2 + (y[y0:y1, x0:x1] - sy) ** 2) / (2 * s * s))
        img[y0:y1, x0:x1] += (peak * g)[..., None] * tint
    img += np.random.default_rng(1).uniform(-0.5, 0.5, img.shape[:2])[..., None]          # hides banding in the dark
    return np.clip(img, 0, 255)


def load_photo(path):
    if path:
        im = Image.open(path).convert("RGB")
        s = min(im.size)
        return im.crop(((im.width - s) // 2, (im.height - s) // 2, (im.width + s) // 2, (im.height + s) // 2)).resize((900, 900), Image.LANCZOS)
    raw = subprocess.run(["git", "-C", ROOT, "show", OLD_HEADER], capture_output=True, check=True).stdout
    cx, cy, r = PHOTO_BOX
    return Image.open(io.BytesIO(raw)).convert("RGB").resize((900, 900), Image.LANCZOS, box=(cx - r, cy - r, cx + r, cy + r))


def perspective(src, dst):
    """The eight PIL coefficients that map output pixels back to the source square."""
    rows, rhs = [], []
    for (x, y), (u, v) in zip(dst, src):
        rows += [[x, y, 1, 0, 0, 0, -u * x, -u * y], [0, 0, 0, x, y, 1, -v * x, -v * y]]
        rhs += [u, v]
    return np.linalg.solve(np.array(rows, float), np.array(rhs, float))


def place_photo(photo, corners, size):
    """The round photo, set into the plane of the wheel. Returns RGBA at `size`."""
    s, n = 2, photo.width
    mask = Image.new("L", (n, n), 0)
    ImageDraw.Draw(mask).ellipse([0, 0, n - 1, n - 1], fill=255)
    rgba = photo.copy()
    rgba.putalpha(mask)
    k = perspective([(0, 0), (n, 0), (n, n), (0, n)], [(x * s, y * s) for x, y in corners])
    return rgba.transform((size[0] * s, size[1] * s), Image.PERSPECTIVE, k, Image.BICUBIC).resize(size, Image.LANCZOS)


def over(base, rgba):
    a = rgba[..., 3:4] / 255.0
    return base * (1 - a) + rgba[..., :3] * a


def bloom(img, keep_out):
    """A soft glow around the brightest parts, kept off the photo."""
    lum = img.max(axis=2, keepdims=True)
    hot = np.clip(img * np.clip((lum - 165) / 90, 0, 1), 0, 255).astype(np.uint8)
    im = Image.fromarray(hot)
    out = np.zeros_like(img)
    for radius, gain in ((5, 0.32), (16, 0.30), (44, 0.26)):
        small = im.resize((max(im.width // 2, 1), max(im.height // 2, 1)), Image.BOX).filter(ImageFilter.GaussianBlur(radius / 2))
        out += np.asarray(small.resize(im.size, Image.BILINEAR), np.float32) * gain
    return 255 - (255 - img) * (255 - np.clip(out, 0, 255) * (1 - keep_out)) / 255


def gradient_text(size, xy, s, f, top, bottom):
    """Text filled with a vertical gradient."""
    mask = Image.new("L", size, 0)
    ImageDraw.Draw(mask).text(xy, s, font=f, fill=255, anchor="ls")
    asc = f.getbbox(s, anchor="ls")
    y0, y1 = xy[1] + asc[1], xy[1] + asc[3]
    t = np.clip((np.arange(size[1]) - y0) / max(y1 - y0, 1), 0, 1)[:, None, None]
    col = np.array(top, float) * (1 - t) + np.array(bottom, float) * t
    out = np.broadcast_to(col, (size[1], size[0], 3)).astype(np.uint8)
    im = Image.fromarray(out.copy())
    im.putalpha(mask)
    return im


def runs(draw, x, y, parts):
    """Several pieces of text on one baseline; returns where the line ends."""
    for s, f, fill in parts:
        draw.text((x, y), s, font=f, fill=fill, anchor="ls")
        x += draw.textlength(s, font=f)
    return x


def text_layer(name, cache):
    lay = LAYOUTS[name]
    size, (x, y0) = lay["size"], lay["text"]
    layer = Image.new("RGBA", size, (0, 0, 0, 0))
    phone = name.endswith("phone")
    big = font("Cinzel", 188 if not phone else 150, 600, cache)
    base = 330 if not phone else y0 + 420
    if phone:
        x = 72
    layer.alpha_composite(gradient_text(size, (x - 8, base), "Sushir", big, (255, 243, 214), (240, 178, 84)))
    d = ImageDraw.Draw(layer)
    s1, s2 = (52, 32) if not phone else (47, 34)
    lead, small, smallb = font("Inter", s1, 560, cache), font("Inter", s2, 430, cache), font("Inter", s2, 600, cache)
    y = base + (112 if not phone else 92)
    for line in ("I fix APIs. I also put planets", "where the math says they go."):
        d.text((x, y), line, font=lead, fill=INK, anchor="ls")
        y += int(s1 * 1.36)
    y += 22 if not phone else 4
    if not phone:
        d.text((x, y), "Python and Flask. three.js and WebGL2.", font=small, fill=MUTED, anchor="ls")
        y += int(s2 * 1.62)
        d.text((x, y), "Open to junior, contract and project work.", font=small, fill=MUTED, anchor="ls")
        y += int(s2 * 1.62)
    runs(d, x, y, [("Flask and API fixes from ", small, MUTED), ("$40", smallb, MINT)])
    return layer


def caption_layer(name, i, cache):
    """What is lit right now, in plain words, under the wheel."""
    lay = LAYOUTS[name]
    size, (cx, cy) = lay["size"], lay["caption"]
    deg, word, plain, col = NAMES[i]
    s = 32 if not name.endswith("phone") else 36
    f, b = font("Inter", s, 430, cache), font("Inter", s, 640, cache)
    layer = Image.new("RGBA", size, (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    parts = [(f"{deg}° {word}", b, col), (f"   {plain}", f, INK)]
    w = sum(d.textlength(t, font=ff) for t, ff, _ in parts)
    runs(d, cx - w / 2, cy, parts)
    return layer


def build(name, frames, meta, photo, cache, half=False):
    lay = LAYOUTS[name]
    w, h = lay["size"]
    cx, cy, ws = lay["wheel"]
    x0, y0 = cx - ws // 2, cy - ws // 2
    base = sky(w, h, lay["quiet"])
    text = np.asarray(text_layer(name, cache), np.float32)
    caps = [np.asarray(caption_layer(name, i, cache), np.float32) for i in range(len(NAMES))]
    out, n = [], meta["frames"]
    for f in sorted(frames):
        k = ws / meta["size"]
        img = base.copy()
        corners = [(x0 + x * k, y0 + y * k) for x, y in meta["corners"][str(f)]]
        pic = np.asarray(place_photo(photo, corners, (w, h)), np.float32)
        img = over(img, pic)
        wheel = Image.open(frames[f]).convert("RGBA")
        if wheel.width != ws:
            wheel = wheel.resize((ws, ws), Image.LANCZOS)
        layer = np.zeros((h, w, 4), np.float32)
        ya, yb, xa, xb = max(y0, 0), min(y0 + ws, h), max(x0, 0), min(x0 + ws, w)
        layer[ya:yb, xa:xb] = np.asarray(wheel, np.float32)[ya - y0:yb - y0, xa - x0:xb - x0]
        img = over(img, layer)
        img = bloom(img, pic[..., 3:4] / 255 * (1 - layer[..., 3:4] / 255))
        img = over(img, text)
        pos = f / n * len(NAMES)                            # captions change with the light, with a short cross-fade
        i, frac = int(pos), pos - int(pos)
        fade = min(1.0, frac / 0.12, (1 - frac) / 0.12)
        cap = caps[i].copy()
        cap[..., 3] *= fade
        out.append(Image.fromarray(np.clip(over(img, cap), 0, 255).astype(np.uint8)))
    return out


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("frames", help="the folder header_wheel.py wrote")
    ap.add_argument("--photo", help="a square picture to use instead of the one in the old header")
    ap.add_argument("--fonts", default=os.path.join(os.path.expanduser("~"), ".cache", "header-fonts"))
    ap.add_argument("--out", default=os.path.join(ROOT, "assets"))
    ap.add_argument("--still", type=int, default=None, help="only write the JPG, from this frame")
    ap.add_argument("--only", choices=list(LAYOUTS))
    a = ap.parse_args()
    meta = {"corners": {}}
    for p in sorted(glob.glob(os.path.join(a.frames, "photo_*.json"))):
        m = json.load(open(p))
        meta["corners"].update(m.pop("corners"))
        meta.update(m)
    files = {int(p[-7:-4]): p for p in glob.glob(os.path.join(a.frames, "wheel_*.png")) if str(int(p[-7:-4])) in meta["corners"]}
    photo = load_photo(a.photo)
    for name in ([a.only] if a.only else LAYOUTS):
        still = a.still if a.still is not None else int(meta["frames"] * 3.5 / len(NAMES))        # the trine, fully lit
        pick = {still: files[still]} if a.still is not None else files
        ims = build(name, pick, meta, photo, a.fonts)
        out = os.path.join(a.out, name)
        ims[0 if a.still is not None else sorted(files).index(still)].save(out + ".jpg", quality=92, subsampling=0, optimize=True, progressive=True)
        if a.still is None:
            ms = round(6500 / len(ims))
            ims[0].save(out + ".avif", save_all=True, append_images=ims[1:], duration=ms, loop=0, quality=66, speed=4, subsampling="4:4:4")
            half = [im.resize((im.width * 5 // 6, im.height * 5 // 6), Image.LANCZOS) for im in ims[::2]]
            half[0].save(out + ".webp", save_all=True, append_images=half[1:], duration=ms * 2, loop=0, quality=72, method=5, minimize_size=False)
        print(name, {e: f"{os.path.getsize(out + e) / 1e6:.2f} MB" for e in (".jpg", ".avif", ".webp") if os.path.exists(out + e)})


if __name__ == "__main__":
    main()
