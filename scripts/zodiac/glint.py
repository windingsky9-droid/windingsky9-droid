"""A light that walks across the twelve medals: small looping pictures for a page that cannot run code.

    python glint.py <folder of 640 px medals> <folder of live-light files> <out folder> [size]

The medal is the path-traced render. The moving light is worked out from the relief's real slopes (the same files the
live page uses), so it catches every bead and feather the way a lamp carried past them would. Each sign starts a little
later than the one before, so on the page one light seems to travel along the row.
"""
import sys
from multiprocessing import get_context
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

art, maps, out = map(Path, sys.argv[1:4])
SIZE = int(sys.argv[4]) if len(sys.argv) > 4 else 288
KEYS = "aries taurus gemini cancer leo virgo libra scorpio sagittarius capricorn aquarius pisces".split()
FRAMES, STEP, REST, LAG = 15, 60, 3600, 150          # frames in a sweep, ms each, ms of rest, ms between neighbours


def flare(w, h, x, y, size, power):
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    dx, dy = xx - x, yy - y
    a = np.exp(-np.abs(dy) / (.018 * size)) * np.exp(-np.abs(dx) / (.16 * size)) + np.exp(-np.abs(dx) / (.018 * size)) * np.exp(-np.abs(dy) / (.16 * size))
    return power * (a + .9 * np.exp(-(dx * dx + dy * dy) / (2 * (.035 * size) ** 2)))


def make(i):
    key = KEYS[i]
    base = np.asarray(Image.open(art / f"{key}.png").convert("RGBA"), np.float32) / 255
    sl = np.asarray(Image.open(maps / f"{key}-n.webp").convert("L"), np.float32) / 255
    tint = np.asarray(Image.open(maps / f"{key}-c.webp").convert("RGBA"), np.float32) / 255
    n = sl.shape[0]
    nx, ny, ao = sl[:, :n] * 2 - 1, sl[:, n:2 * n] * 2 - 1, sl[:, 2 * n:]
    nz = np.sqrt(np.clip(1 - nx * nx - ny * ny, .02, 1))
    r = np.stack([2 * nz * nx, 2 * nz * ny, 2 * nz * nz - 1], -1)
    gold = np.clip((np.minimum(tint[..., 0], tint[..., 1]) - .5) / .22, 0, 1)
    lin = base[..., :3] ** 2.2
    metal = np.where(gold[..., None] > .5, np.array([1.0, .74, .36]), np.array([.55, .6, .7]) * .16)
    frames, best = [], []
    for f in range(FRAMES + 1):
        t = f / FRAMES                                                    # 0 and 1 are the still picture
        c = lin.copy()
        if 0 < f < FRAMES:
            d = np.array([-1.5 + 3.0 * t, .55 - .35 * t, .75])
            d /= np.linalg.norm(d)
            s = np.exp(26 * (r @ d - 1)) * ao * np.sin(np.pi * t) ** .6
            c += s[..., None] * metal * 1.7
            hot = np.asarray(Image.fromarray((np.clip(s * gold, 0, 1) * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(5)), np.float32)
            y, x = np.unravel_index(hot.argmax(), hot.shape)
            best.append((hot.max(), f, x, y))
        frames.append(c)
    _, at, fx, fy = max(b for b in best if 4 <= b[1] <= FRAMES - 4)      # one sparkle, where the light is strongest
    pics = []
    for f, c in enumerate(frames):
        k = max(0, 1 - abs(f - at) / 3)
        if k:
            c = c + flare(n, n, fx, fy, n, 1.5 * k)[..., None] * np.array([1.0, .93, .78]) * base[..., 3:4]
        rgba = np.dstack([np.clip(c, 0, 1) ** (1 / 2.2), base[..., 3]])
        pics.append(Image.fromarray((rgba * 255 + .5).astype(np.uint8)).resize((SIZE, SIZE), Image.LANCZOS))
    total = REST + FRAMES * STEP + LAG * 11
    first = 500 + LAG * i
    times = [first] + [STEP] * (FRAMES - 1) + [total - first - STEP * (FRAMES - 1)]
    pics[0].save(out / f"{key}.webp", quality=86, method=6)               # the still, for old browsers and for less motion
    p = out / f"{key}.avif"
    pics[0].save(p, save_all=True, append_images=pics[1:], duration=times, loop=0, quality=58, speed=4)
    return key, p.stat().st_size // 1024


if __name__ == "__main__":
    out.mkdir(parents=True, exist_ok=True)
    with get_context("fork").Pool(3) as pool:
        for k, kb in pool.imap(make, range(12)):
            print(f"{k:12} {kb} KB", flush=True)
