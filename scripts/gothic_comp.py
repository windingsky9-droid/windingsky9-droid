"""Puts a portrait between the two layers gothic_scene.py renders, and finishes the picture like a photograph.

    python scripts/gothic_comp.py --back back.png --front front.png --person cut.png --place X Y HEIGHT --out hero.png

--place is where the portrait goes: centre x and top y as a share of the picture, and its height as a share of the picture's
height. Only light and colour of the portrait change, never its shape.
"""
import argparse

import numpy as np
from PIL import Image, ImageFilter

ap = argparse.ArgumentParser()
for k in ("back", "front", "person", "out"):
    ap.add_argument("--" + k)
ap.add_argument("--place", type=float, nargs=3, default=(.5, .1, 1.1))
ap.add_argument("--anchor", type=float, default=.5, help="which point across the portrait sits on X")
ap.add_argument("--crop", type=float, default=1.0, help="keep this much of the portrait, from the top")
ap.add_argument("--rays", type=float, default=.30)
ap.add_argument("--eye", type=float, nargs=2, default=(.5, .5), help="middle of the window")
A = ap.parse_args()


def arr(im):
    return np.asarray(im, np.float32) / 255


def blur(a, r):
    """Gaussian blur of a float picture, done small when the radius is large."""
    h, w = a.shape[:2]
    k = max(1, int(r / 6))
    im = Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8)).resize((max(8, w // k), max(8, h // k)), Image.BOX)
    return arr(im.filter(ImageFilter.GaussianBlur(r / k)).resize((w, h), Image.BICUBIC))


def screen(a, b):
    return 1 - (1 - np.clip(a, 0, 1)) * (1 - np.clip(b, 0, 1))


back = arr(Image.open(A.back).convert("RGB"))
H, W = back.shape[:2]
bright = np.clip(back - .42, 0, 1) * 1.7
if A.rays:  # light shafts: the bright glass smeared away from the middle of the window
    k = max(1, W // 700)
    small = Image.fromarray((np.clip(bright, 0, 1) * 255).astype(np.uint8)).resize((W // k, H // k), Image.BOX)
    w, h = small.size
    ex, ey, acc, src = A.eye[0] * w, A.eye[1] * h, np.zeros((h, w, 3), np.float32), small
    for i in range(40):
        z = 1 + i * .030
        acc += arr(small.transform((w, h), Image.AFFINE, (1 / z, 0, ex - ex / z, 0, 1 / z, ey - ey / z), Image.BILINEAR)) * (1 - i / 40) ** 1.5
    back = screen(back, np.asarray(Image.fromarray((np.clip(acc / 16, 0, 1) * 255).astype(np.uint8)).resize((W, H), Image.BICUBIC), np.float32) / 255 * A.rays)
out = screen(back, blur(bright, W / 90) * .30 + blur(bright, W / 28) * .20)

if A.person:
    p = Image.open(A.person).convert("RGBA")
    p = p.crop((0, 0, p.width, int(p.height * A.crop)))
    ph = A.place[2] * H
    s = ph / p.height
    p = p.resize((round(p.width * s), round(ph)), Image.LANCZOS)
    layer = Image.new("RGBA", (W, H))
    layer.paste(p, (round(A.place[0] * W - A.anchor * p.width), round(A.place[1] * H)))
    a = arr(layer)
    al, c = a[..., 3:], a[..., :3]
    l = (c @ np.array([.3, .59, .11], np.float32))[..., None]
    shade = 1 - np.clip(l * 1.5, 0, 1)
    c = c * (1 - .16 * shade) + np.array([.24, .05, .24], np.float32) * .20 * shade * l ** .5     # plum in the shadows
    c = np.clip(c, 0, 1) ** 1.05 * np.array([1.0, .955, 1.0], np.float32)
    yy = np.linspace(0, 1, H, dtype=np.float32)[:, None, None]
    c = c * (1 - .42 * np.clip((yy - .62) / .38, 0, 1) ** 1.4)
    wide = blur(back, W / 40)                                                                     # the window's light wraps round the edge
    soft = blur(np.repeat(al, 3, 2), W / 170)[..., :1]
    edge = np.clip(al * (1 - soft) * 1.7, 0, 1) ** 1.5
    c = screen(c, wide * np.array([1.25, .85, 1.15], np.float32) * edge * .95)
    shadow = blur(np.repeat(al, 3, 2), W / 45)[..., :1] * (1 - al)
    out = out * (1 - shadow * .30)
    out = out * (1 - al) + c * al

if A.front:
    f = arr(Image.open(A.front).convert("RGBA").resize((W, H), Image.LANCZOS))
    fa = f[..., 3:]
    under = blur(np.repeat(fa, 3, 2), W / 110)[..., :1] * (1 - fa)
    out = out * (1 - under * .55)
    out = out * (1 - fa) + f[..., :3] * fa

y, x = np.mgrid[0:H, 0:W].astype(np.float32)
v = np.hypot((x / W - .5) * 1.05, (y / H - .48) * 1.12)
out = out * (1 - .50 * np.clip((v - .36) / .42, 0, 1) ** 2)[..., None]
glint = np.clip(out - .74, 0, 1) * 2.2
out = screen(out, blur(glint, W / 220) * .5 + blur(glint, W / 60) * .32)
g = np.random.default_rng(4).normal(0, 1, (H, W, 1)).astype(np.float32)
out = np.clip(out + g * .010, 0, 1)
Image.fromarray((out * 255).astype(np.uint8)).save(A.out)
print("wrote", A.out, W, H)
