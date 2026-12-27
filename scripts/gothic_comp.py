"""Puts a portrait between the two layers gothic_scene.py renders, and finishes the picture like a photograph.

    python scripts/gothic_comp.py --back back.png --front front.png --person cut.png --place X Y HEIGHT --out hero.png

--place is where the portrait goes: centre x and top y as a share of the picture, and its height as a share of the picture's
height. Only light and colour of the portrait change, never its shape. gothic_motion.py uses compose() for the moving header.
"""
import argparse

import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter


def arr(im):
    return np.asarray(im, np.float32) / 255


def blur(a, r):
    """Gaussian blur of a float picture (values above 1 stay), done small when the radius is large."""
    h, w = a.shape[:2]
    k = max(1, int(r / 5))
    if k == 1:
        return gaussian_filter(a, (r, r, 0), mode="nearest")
    hh, ww = -(-h // k) * k, -(-w // k) * k
    p = np.pad(a, ((0, hh - h), (0, ww - w), (0, 0)), mode="edge").reshape(hh // k, k, ww // k, k, -1).mean((1, 3))
    p = gaussian_filter(p, (r / k, r / k, 0), mode="nearest")
    out = [np.asarray(Image.fromarray(p[..., c]).resize((ww, hh), Image.BICUBIC)) for c in range(p.shape[2])]
    return np.stack(out, -1)[:h, :w]


def screen(a, b):
    return 1 - (1 - np.clip(a, 0, 1)) * (1 - np.clip(b, 0, 1))


def sharpen(a, r, k):
    return a + (a - gaussian_filter(a, (r, r, 0), mode="nearest")) * k


def shafts(bright, eye, n=40, spread=.030):
    """The bright glass smeared away from the middle of the window: light standing in the air."""
    H, W = bright.shape[:2]
    k = max(1, W // 640)
    hh, ww = H // k * k, W // k * k
    small = bright[:hh, :ww].reshape(hh // k, k, ww // k, k, 3).mean((1, 3))
    h, w = small.shape[:2]
    ex, ey, acc = eye[0] * w, eye[1] * h, np.zeros_like(small)
    ch = [Image.fromarray(small[..., c]) for c in range(3)]
    for i in range(n):
        z, f = 1 + i * spread, (1 - i / n) ** 1.5
        for c in range(3):
            acc[..., c] += np.asarray(ch[c].transform((w, h), Image.AFFINE, (1 / z, 0, ex - ex / z, 0, 1 / z, ey - ey / z), Image.BILINEAR)) * f
    acc *= .4 / n * 6.2
    return np.stack([np.asarray(Image.fromarray(acc[..., c]).resize((W, H), Image.BICUBIC)) for c in range(3)], -1)


class Portrait:
    def __init__(self, path, W, H, place, anchor=.5, crop=1.0, sharp=.55):
        p = Image.open(path).convert("RGBA")
        p = p.crop((0, 0, p.width, int(p.height * crop)))
        s = place[2] * H / p.height
        p = p.resize((round(p.width * s), round(place[2] * H)), Image.LANCZOS)
        layer = Image.new("RGBA", (W, H))
        layer.paste(p, (round(place[0] * W - anchor * p.width), round(place[1] * H)))
        a = arr(layer)
        self.al, c = a[..., 3:], a[..., :3]
        c = np.where(self.al > .02, sharpen(c, 1.0 * W / 1600, sharp), c)
        l = (np.clip(c, 0, 1) @ np.array([.3, .59, .11], np.float32))[..., None]
        shade = 1 - np.clip(l * 1.5, 0, 1)
        c = c * (1 - .14 * shade) + np.array([.24, .05, .24], np.float32) * .17 * shade * l ** .5     # plum in the shadows
        c = np.clip(c, 0, 1) ** 1.06 * np.array([1.0, .955, 1.0], np.float32)
        yy = np.linspace(0, 1, H, dtype=np.float32)[:, None, None]
        self.c = c * (1 - .42 * np.clip((yy - .62) / .38, 0, 1) ** 1.4)
        # where the outline is, and which way it faces: pink light comes from the left, blue violet from the right
        soft = blur(self.al, W / 170)
        self.edge = np.clip(self.al * (1 - soft) * 1.7, 0, 1) ** 1.5
        wide = blur(self.al, W / 110)[..., 0]
        gy, gx = np.gradient(wide)
        n = np.hypot(gx, gy) + 1e-5
        thin = np.clip(self.al * (1 - blur(self.al, W / 420)) * 2.1, 0, 1) ** 1.6
        up = np.clip(.62 - yy, 0, 1) * 1.5
        left, right = (np.clip(s * gx / n - .15 * gy / n, 0, 1)[..., None] for s in (1, -1))
        self.rim = thin * up * (.35 + .65 * np.clip(l * 2.2 + .25, 0, 1)) * (left * np.array([1.0, .42, .78], np.float32) + right * np.array([.52, .50, 1.0], np.float32))
        self.shadow = blur(self.al, W / 45) * (1 - self.al)


def compose(back, person=None, front=None, rays=.24, eye=(.5, .5), grain=.004, punch=1.0, vig=.46):
    """back may be brighter than 1 where a light is turned up; the glow follows."""
    H, W = back.shape[:2]
    bright = np.clip(back - .44, 0, 4) * 1.7
    b = np.clip(back, 0, 1)
    b = sharpen(b, .9 * W / 1600, .55 * punch)
    b = b + (b - blur(b, W / 90)) * .16 * punch                                                       # local contrast in the stone
    if rays:
        b = screen(b, shafts(bright, eye) * rays)
    out = screen(b, blur(bright, W / 110) * .20 + blur(bright, W / 30) * .15)
    if person is not None:
        wide = blur(back, W / 40)
        c = screen(person.c, wide * np.array([1.25, .85, 1.15], np.float32) * person.edge * .70)
        c = screen(c, person.rim * .62 * np.clip(.55 + wide.mean(-1, keepdims=True) * 1.3, 0, 1.6))
        out = out * (1 - person.shadow * .36)
        out = out * (1 - person.al) + c * person.al
    if front is not None:
        fa = front[..., 3:]
        f = sharpen(front[..., :3], .9 * W / 1600, .45 * punch)
        out = out * (1 - blur(fa, W / 110) * (1 - fa) * .55)
        out = out * (1 - fa) + f * fa
    y, x = np.mgrid[0:H, 0:W].astype(np.float32)
    v = np.hypot((x / W - .5) * 1.05, (y / H - .48) * 1.12)
    out = out * (1 - vig * np.clip((v - .38) / .42, 0, 1) ** 2)[..., None]
    glint = np.clip(out - .78, 0, 1) * 2.2
    out = screen(out, blur(glint, W / 260) * .40 + blur(glint, W / 70) * .22)
    if grain:
        out = out + np.random.default_rng(4).normal(0, grain, (H, W, 1)).astype(np.float32)
    return np.clip(out, 0, 1)


def load(path, size=None, alpha=False):
    im = Image.open(path).convert("RGBA" if alpha else "RGB")
    return arr(im.resize(size, Image.LANCZOS) if size and im.size != tuple(size) else im)


def tuck(front, sheet, spots, light=1.35):
    """Puts single roses from the sprite sheet behind the front layer: they hide where the photo ends. spots: x, y, size, turn."""
    H, W = front.shape[:2]
    im = Image.open(sheet).convert("RGBA")
    u = im.width / 12
    rose = im.crop((round(9.55 * u), round(.42 * u), round(11.35 * u), round(2.22 * u)))
    under = Image.new("RGBA", (W, H))
    for x, y, size, spin in spots:
        r = rose.rotate(spin, Image.BICUBIC).resize((round(size * W),) * 2, Image.LANCZOS)
        under.alpha_composite(r, (round(x * W - r.width / 2), round(y * H - r.height / 2)))
    b = arr(under)
    b[..., :3] = np.clip(b[..., :3] * light, 0, 1)
    fa, ba = front[..., 3:], b[..., 3:]
    dark = 1 - blur(fa, W / 90) * .75
    a = fa + ba * (1 - fa)
    return np.concatenate([(front[..., :3] * fa + b[..., :3] * dark * ba * (1 - fa)) / np.maximum(a, 1e-4), a], -1)


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    for k in ("back", "front", "person", "out"):
        ap.add_argument("--" + k)
    ap.add_argument("--place", type=float, nargs=3, default=(.5, .1, 1.1))
    ap.add_argument("--anchor", type=float, default=.5, help="which point across the portrait sits on X")
    ap.add_argument("--crop", type=float, default=1.0, help="keep this much of the portrait, from the top")
    ap.add_argument("--rays", type=float, default=.24)
    ap.add_argument("--eye", type=float, nargs=2, default=(.5, .5), help="middle of the window")
    ap.add_argument("--width", type=int, help="output width; the layers are resized")
    ap.add_argument("--sprites")
    ap.add_argument("--tuck", type=float, nargs="*", default=(), help="x y size turn, for each extra rose")
    A = ap.parse_args()
    w0, h0 = Image.open(A.back).size
    size = (A.width, round(A.width * h0 / w0)) if A.width else (w0, h0)
    back = load(A.back, size)
    who = Portrait(A.person, *size, A.place, A.anchor, A.crop) if A.person else None
    front = load(A.front, size, True) if A.front else None
    if len(A.tuck):
        front = tuck(front, A.sprites, np.reshape(A.tuck, (-1, 4)))
    out = compose(back, who, front, A.rays, A.eye)
    im = Image.fromarray((out * 255 + .5).astype(np.uint8))
    im.save(A.out, **({"quality": 95, "subsampling": 0} if A.out.lower().endswith("jpg") else {}))
    print("wrote", A.out, *size)
