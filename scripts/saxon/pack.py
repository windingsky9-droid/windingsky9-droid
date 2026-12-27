"""Turn the raw Saxon renders into the pictures play/saxon.html loads.

    python pack.py <folder with final/ stills/ flat/ turn/> <play/saxon>

Skips whatever has not been rendered yet, so it can be run again and again.
"""
import json
import pathlib
import re
import sys

import numpy as np
from PIL import Image
from scipy import ndimage as nd

SRC, OUT = pathlib.Path(sys.argv[1]), pathlib.Path(sys.argv[2])
KEYS = ["sun", "boar", "wyrm", "wolf", "horse", "ship", "raven"]


def fbm(n, seed, first=3, octaves=6):
    """Soft cloudy noise, 0..1, n by n."""
    rng, out, amp = np.random.default_rng(seed), np.zeros((n, n)), 1.0
    for k in range(octaves):
        cells = first * 2 ** k + 3
        grid = nd.zoom(rng.random((cells, cells)), n / (cells - 2), order=3)[:n, :n]
        out, amp = out + grid * amp, amp * .55
    return (out - out.min()) / (out.max() - out.min())


def moon(img):
    """Give the plain bright disc in the sky its seas, craters and a round edge."""
    a = np.asarray(img.convert("RGB")).astype(float) / 255
    h, w, _ = a.shape
    sky = (a.min(2) > .70) & (a.max(2) - a.min(2) < .12)
    sky[int(h * .45):] = False
    blobs, count = nd.label(nd.binary_opening(sky, iterations=6))
    if not count:
        return img
    sizes = nd.sum(np.ones_like(blobs), blobs, range(1, count + 1))
    ys, xs = np.where(blobs == 1 + int(np.argmax(sizes)))
    cy, cx = (ys.min() + ys.max()) / 2, (xs.min() + xs.max()) / 2
    r = (ys.max() - ys.min() + xs.max() - xs.min()) / 4 + 1.5
    if not .7 < len(ys) / (np.pi * r * r) < 1.15:                    # not a disc: leave it alone
        return img
    n = int(r * 2) + 8
    seas = np.clip((fbm(n, 11) - .50) * 5.5, 0, 1)
    grain = fbm(n, 4, first=16, octaves=3) - .5
    v, u = np.mgrid[0:n, 0:n]
    u, v = (u - n / 2) / r, (v - n / 2) / r
    face = 1 - .34 * seas + .13 * grain
    rng = np.random.default_rng(8)
    for _ in range(26):                                              # craters: a lit rim and a dark floor
        a0, d0, c = rng.uniform(0, 6.28), .92 * rng.uniform(0, 1) ** .5, rng.uniform(.025, .08)
        d = np.hypot(u - d0 * np.cos(a0), v - d0 * np.sin(a0)) / c
        face += .055 * np.exp(-((d - 1) / .45) ** 2) - .06 * np.exp(-(d / .8) ** 2)
    z = np.sqrt(np.clip(1 - u * u - v * v, 0, 1))
    face *= .62 + .38 * np.clip(z * .72 + u * .42 - v * .30 + .16, 0, 1)
    edge = np.clip((1 - np.hypot(u, v)) * r + .5, 0, 1)
    tone = np.clip(face, 0, 1.1)[..., None] * np.array([1.0, .975, .93])
    y0, x0 = int(round(cy - n / 2)), int(round(cx - n / 2))
    part = a[y0:y0 + n, x0:x0 + n]
    part[:] = part * (1 - edge[..., None]) + np.clip(tone, 0, 1) * edge[..., None]
    return Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8))


def save(img, name, quality):
    img.save(OUT / name, "WEBP", quality=quality, method=6, alpha_quality=90)
    print(f"{name:16} {img.size[0]}x{img.size[1]}  {(OUT / name).stat().st_size / 1024:.0f} KB")


def find(*names):
    return next((SRC / n for n in names if (SRC / n).exists()), None)


OUT.mkdir(parents=True, exist_ok=True)
for name, path in (("wide", find("final/wide.png")), ("tall", find("final/tall2.png"))):
    if path:
        save(moon(Image.open(path)), name + ".webp", 88)
if path := find("final/table.png"):
    save(Image.open(path).convert("RGB"), "table.webp", 88)
for k in KEYS:
    if path := find(f"stills/{k}.png"):
        save(Image.open(path).convert("RGBA"), k + ".webp", 88)
    frames = sorted((SRC / "turn").glob(k + "-*.png"))
    if len(frames) == 13:                                            # 13 frames, 5 across and 3 down
        s = Image.open(frames[0]).size[0]
        sheet = Image.new("RGBA", (s * 5, s * 3))
        for i, f in enumerate(frames):
            sheet.paste(Image.open(f).convert("RGBA"), (i % 5 * s, i // 5 * s))
        save(sheet, f"turn-{k}.webp", 84)
for k in KEYS + ["foe"]:
    if path := find(f"flat/{k}.png"):
        save(Image.open(path).convert("RGBA").resize((240, 240), Image.LANCZOS), f"flat-{k}.webp", 88)
if path := find("final/table.json"):                                 # where the war table's squares sit in the picture
    m = json.loads(path.read_text())
    js = OUT / "saxon.js"
    text = json.dumps([[round(x, 6) for x in row] for row in m])
    js.write_text(re.sub(r"/\*CAMERA\*/.*?/\*END\*/", lambda _: f"/*CAMERA*/{text}/*END*/", js.read_text(), flags=re.S))
    print("camera written into saxon.js")
