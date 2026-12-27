"""The room from sundown to sunrise, as a looping GIF.

    blender -b -P scene.py -- loop.png 960 48 loop 16      # 16 frames: loop_0001.png ... loop_0016.png
    python3 loop.py                                        # -> sushis-room-loop.gif

Each frame goes on a sky that turns from sunset to night with the window, gets a title and a
small clock, and the frames play forward (sundown to midnight, the lights come on) and then
back (midnight to sunrise, the lights go off), so the loop never jumps.
"""
import glob, math, random, subprocess, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

PREFIX = sys.argv[1] if len(sys.argv) > 1 else "loop_"
OUT = sys.argv[2] if len(sys.argv) > 2 else "sushis-room-loop.gif"
files = sorted(glob.glob(PREFIX + "[0-9][0-9][0-9][0-9].png"))
N = len(files)
assert N >= 2, f"no frames named {PREFIX}0001.png"
rooms = [Image.open(f).convert("RGBA") for f in files]
W, H = rooms[0].size
CAV = "fonts/Caveat.ttf"
MONO = "/usr/share/fonts/truetype/jetbrains-mono/JetBrainsMono-Regular.ttf"
def cav(size, w=700):
    f = ImageFont.truetype(CAV, size)
    try: f.set_variation_by_axes([w])
    except Exception: pass
    return f
def ss(a, b, x): x = min(1.0, max(0.0, (x - a) / (b - a))); return x * x * (3 - 2 * x)

def sky(top, bottom, glows):
    y = np.linspace(0, 1, H)[:, None, None]
    bg = np.repeat((np.array(top) * (1 - y) + np.array(bottom) * y) / 255, W, 1)
    yy, xx = np.mgrid[0:H, 0:W]
    for (cx, cy, r, col, k) in glows:
        g = np.clip(1 - np.hypot((xx / W - cx) * 1.5, yy / H - cy) / r, 0, 1)[..., None] ** 2
        bg = bg + (np.array(col) / 255 - bg) * g * k
    return np.clip(bg, 0, 1)

# the same night sky as label.py, and a sunset version of it
NIGHT = sky((9, 15, 42), (24, 17, 56), [(0.5, 0.55, 0.5, (150, 120, 255), 0.18), (0.25, 0.4, 0.35, (255, 140, 200), 0.12),
                                         (0.78, 0.5, 0.35, (120, 150, 255), 0.12)])
DUSK = sky((58, 40, 112), (246, 158, 128), [(0.5, 0.95, 0.6, (255, 200, 140), 0.5), (0.2, 0.35, 0.4, (255, 140, 190), 0.2),
                                            (0.8, 0.3, 0.4, (170, 130, 255), 0.18)])
rng = random.Random(3)
stars = Image.new("RGBA", (W, H), (0, 0, 0, 0)); sd = ImageDraw.Draw(stars)
for _ in range(240):
    x, y0, r = rng.uniform(0, W), rng.uniform(0, H), rng.choice([0.5, 0.7, 0.9, 1.2, 1.5])
    sd.ellipse([x - r, y0 - r, x + r, y0 + r], fill=(255, 255, 255, rng.randint(80, 220)))

GOLD, SOFT = (255, 222, 150, 255), (190, 200, 236, 255)
title_f, clock_f, foot_f = cav(64), ImageFont.truetype(MONO, 18), ImageFont.truetype(MONO, 12)

def clock(minutes):
    h, m = divmod(int(minutes) % 1440, 60)
    return f"{(h % 12) or 12}:{m:02d} {'am' if h < 12 else 'pm'}"

def frame(i, minutes):
    t = i / (N - 1); n = ss(0.0, 0.85, t)              # the same curve the window sky follows in scene.py
    bg = Image.fromarray((((1 - n) * DUSK + n * NIGHT) * 255).astype(np.uint8)).convert("RGBA")
    st = stars.copy(); st.putalpha(stars.getchannel("A").point(lambda v: int(v * n)))
    bg.alpha_composite(st)
    room = rooms[i]
    shadow = Image.new("RGBA", (W, H), (0, 0, 0, 0)); shadow.putalpha(room.getchannel("A").point(lambda v: int(v * 0.55)))
    bg.alpha_composite(shadow.filter(ImageFilter.GaussianBlur(14)), (0, 12))
    bg.alpha_composite(room)
    d = ImageDraw.Draw(bg, "RGBA")
    d.text((30, 14), "sushi's room", font=title_f, fill=GOLD)
    s = clock(minutes); tw = d.textlength(s, font=clock_f)
    d.rounded_rectangle([32, 96, 32 + 38 + tw + 14, 126], 15, fill=(16, 18, 40, 170), outline=(255, 222, 150, 120))
    cx, cy = 50, 111
    if n < 0.5:                                         # a little sun, then a little moon
        d.ellipse([cx - 7, cy - 7, cx + 7, cy + 7], fill=(255, 196, 110, 255))
    else:
        d.ellipse([cx - 7, cy - 7, cx + 7, cy + 7], fill=(255, 228, 165, 255)); d.ellipse([cx - 3, cy - 10, cx + 10, cy + 4], fill=(16, 18, 40, 255))
    d.text((cx + 16, cy - 11), s, font=clock_f, fill=SOFT)
    foot = tuple(int(a + (b - a) * n) for a, b in zip((104, 58, 92), (150, 160, 200))) + (255,)   # dark on the sunset, light at night
    d.text((34, H - 24), "Blender · Cycles · 16 frames, played forward and back · scripts/room/scene.py", font=foot_f, fill=foot)
    return bg.convert("RGB")

# forward: 6:00 pm to midnight as the lights come on; back: midnight to 6:00 am as they go off
step = 360 / (N - 1)
order = list(range(N)) + list(range(N - 2, 0, -1))
frames = [frame(i, 18 * 60 + k * step) for k, i in enumerate(order)]
delay = [700 if i == 0 else 900 if i == N - 1 else 120 for i in order]

pal = Image.new("RGB", (W, H * 4))                     # one shared palette, so colours don't flicker between frames
for k, i in enumerate([0, N // 3, 2 * N // 3, N - 1]):
    pal.paste(frames[order.index(i)], (0, H * k))
pal = pal.quantize(colors=255, method=Image.Quantize.MEDIANCUT)
q = [f.quantize(palette=pal, dither=Image.Dither.FLOYDSTEINBERG) for f in frames]
q[0].save("_loop_raw.gif", save_all=True, append_images=q[1:], duration=delay, loop=0, disposal=1, optimize=False)
subprocess.run(["gifsicle", "-O3", "--lossy=30", "_loop_raw.gif", "-o", OUT], check=True)
frames[order.index(N - 1)].save(OUT.rsplit(".", 1)[0] + "-midnight.jpg", quality=90)
print(OUT, len(frames), "frames,", sum(delay) / 1000, "s")
