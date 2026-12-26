"""Living firelight for the shield wall. Light adds up, so three renders are enough for every frame:

    python wall.py left.exr 1920 800 48 wide left      only the left fire
    python wall.py right.exr 1920 800 48 wide right    only the right fire
    python wall.py moon.exr 1920 800 48 wide moon      the moon, the sky and the long strip lights
    python flicker.py <folder with the three> <frames folder> [frames] [part/parts]
    python flicker.py <one finished picture.png> <frames folder> [frames] [part/parts]      a gentler version of the same

Each frame is moon + left x (flame) + right x (another flame), with embers drawn on top in linear light and Blender's
own film response at the end. Every wave has a whole number of turns, so the last frame runs into the first.
"""
import math
import sys
from pathlib import Path

import bpy
import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
import blendkit as B  # noqa: E402

src, out = Path(sys.argv[1]), Path(sys.argv[2])
N = int(sys.argv[3]) if len(sys.argv) > 3 else 60
part, parts = map(int, sys.argv[4].split("/")) if len(sys.argv) > 4 else (0, 1)
out.mkdir(parents=True, exist_ok=True)
sc = B.setup("", 16, 16, 1, look="AgX - Medium High Contrast")
sc.render.image_settings.file_format = "PNG"


def load(name):
    im = bpy.data.images.load(str((src / f"{name}.exr").resolve()))
    w, h = im.size
    a = np.empty(w * h * 4, np.float32)
    im.pixels.foreach_get(a)
    return a.reshape(h, w, 4)[..., :3]              # row 0 is the bottom


if src.is_file():                                   # one finished picture: its warm light is what flickers
    from PIL import Image
    full = (np.asarray(Image.open(src).convert("RGB"), np.float32)[::-1] / 255) ** 2.2
    heat = np.clip((full[..., 0] - full[..., 2]) / (full[..., 0] + 1e-3) * 1.15 - .12, 0, 1)[..., None]
    side = np.linspace(0, 1, full.shape[1])[None, :, None]
    left, right, moon = full * heat * (1 - side) / .74, full * heat * side / .40, full * (1 - heat)
    sc.view_settings.view_transform, sc.view_settings.look = "Standard", "None"
else:
    left, right, moon = map(load, ("left", "right", "moon"))
H, W, _ = moon.shape
TAU = math.tau


def flame(seed):
    """A fire's brightness over the loop: slow breathing, quick licks, and a gutter now and then."""
    r = np.random.default_rng(seed)
    waves = [(k, .30 / k ** .62, r.uniform(0, TAU)) for k in (1, 2, 3, 5, 7, 11, 13)]
    dips = [(r.uniform(0, 1), r.uniform(.10, .22)) for _ in range(3)]

    def f(t):
        v = 1 + sum(a * math.sin(TAU * k * t + p) for k, a, p in waves) * .62
        for at, deep in dips:
            d = (t - at + .5) % 1 - .5
            v -= deep * math.exp(-(d / .018) ** 2)
        return max(.35, v)
    return f


fl, fr = flame(4), flame(29)
warm = np.clip((moon[..., 0] - moon[..., 2]) / (moon[..., 0] + 1e-4), 0, 1)[..., None] * np.linspace(1.0, .0, W)[None, :, None]

rng = np.random.default_rng(11)
C = 150                                             # embers: where they start, how they rise, how near they are
ember = dict(x=rng.uniform(-.05, 1.05, C) * W, y=rng.uniform(-.1, .75, C) * H, up=rng.uniform(.22, .75, C) * H, side=rng.normal(.02, .05, C) * W,
             sway=rng.uniform(4, 24, C) * W / 1920, turns=rng.integers(1, 4, C), phase=rng.uniform(0, 1, C), near=rng.uniform(0, 1, C) ** 2.6, tick=rng.integers(5, 16, C))


def spark(img, x, y, r, power):
    R = int(math.ceil(r * 3.2)) + 1
    x0, y0 = int(x) - R, int(y) - R
    xs, ys = np.arange(max(0, x0), min(W, x0 + 2 * R + 1)), np.arange(max(0, y0), min(H, y0 + 2 * R + 1))
    if len(xs) == 0 or len(ys) == 0:
        return
    d = ((xs - x) ** 2)[None, :] + ((ys - y) ** 2)[:, None]
    g = np.exp(-d / (2 * r * r))[..., None] + .10 * np.exp(-d / (2 * (r * 2.6) ** 2))[..., None]
    img[ys[0]:ys[-1] + 1, xs[0]:xs[-1] + 1] += g * power * np.array([1.0, .33, .055], np.float32)


pic = bpy.data.images.new("Frame", W, H, float_buffer=True, alpha=False)
rgba = np.ones((H, W, 4), np.float32)
for i in range(part, N, parts):
    t = i / N
    a, b = fl(t), fr(t)
    img = moon * (1 + .30 * (a - 1) * warm) + left * (.74 * a) + right * (.40 * b)
    for j in range(C):
        for sub in (0, .11, .22, .33, .44):          # a little streak, as a camera would see it
            life = (t + sub / N + ember["phase"][j]) % 1
            fade = min(1, life * 7) * min(1, (1 - life) * 3)
            x = ember["x"][j] + ember["side"][j] * life + ember["sway"][j] * math.sin(TAU * (ember["turns"][j] * life + ember["phase"][j]))
            y = ember["y"][j] + ember["up"][j] * life
            near = ember["near"][j]
            pulse = .72 + .28 * math.sin(TAU * (ember["tick"][j] * t + ember["phase"][j] * 3))
            spark(img, x, y, (.75 + 2.6 * near) * W / 1920, fade * pulse * (5.2 - 3.2 * near) / 4)
    rgba[..., :3] = img
    pic.pixels.foreach_set(rgba.ravel())
    pic.save_render(str(out / f"{i:03}.png"), scene=sc)
print("frames", part, "of", parts, "done")
