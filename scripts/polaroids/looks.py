"""Light retouch + three designed backgrounds. The face is never reshaped: only light, colour,
a little skin softening (texture kept) and a new backdrop, so it still looks like Sushi."""
import math, random
import numpy as np, cv2
from PIL import Image, ImageDraw, ImageFilter

fg = np.load("fg.npy"); a = np.load("alpha.npy")[..., None]
skin = np.load("skin.npy"); face = np.load("face.npy")
H, W = a.shape[:2]
blur = lambda x, s: cv2.GaussianBlur(x, (0, 0), s)

# --- retouch: soften skin (40%), keep pores, lift the face a touch ------------------------
u8 = (np.clip(fg, 0, 1) * 255).astype(np.uint8)
smooth = cv2.bilateralFilter(u8, 0, 28, 7).astype(np.float32) / 255
tex = fg - blur(fg, 1.0)
m = np.clip(blur(skin, 3), 0, 1)[..., None] * 0.4
ret = fg * (1 - m) + (smooth + tex * 0.55) * m
lift = np.clip(blur(face, 25), 0, 1)[..., None]
ret = 1 - (1 - ret) ** (1 + 0.18 * lift)                       # gentle face glow

def grade(x, ev, wb, sat, hi, sh, fade, curve=1.25):
    x = x * (2 ** ev) * np.array(wb, np.float32)
    x = 1 - (1 - np.clip(x, 0, 1)) ** curve                     # open up the dim indoor light
    lum = (x * [0.2126, 0.7152, 0.0722]).sum(-1, keepdims=True)
    x = lum + (x - lum) * sat
    x = x + (np.array(hi[0]) - x) * hi[1] * lum ** 2           # tint the highlights
    x = x + (np.array(sh[0]) - x) * sh[1] * (1 - lum) ** 2     # tint the shadows
    return np.clip(x * (1 - fade) + fade * 0.92, 0, 1)

rng = random.Random(7)
def sparkle(d, cx, cy, r, col):
    pts = []
    for k in range(8):
        ang = -math.pi / 2 + k * math.pi / 4
        rr = r if k % 2 == 0 else r * 0.2
        pts.append((cx + rr * math.cos(ang), cy + rr * math.sin(ang)))
    d.polygon(pts, fill=col)
def heart(d, cx, cy, s, col):
    pts = [(cx + 16 * math.sin(t) ** 3 * s / 16, cy - (13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t)) * s / 16)
           for t in [2 * math.pi * k / 90 for k in range(90)]]
    d.polygon(pts, fill=col)

def gradient(top, bot, glow_col, glow_at=(0.5, 0.34), glow_r=0.55):
    y = np.linspace(0, 1, H)[:, None, None]
    g = np.array(top) / 255 * (1 - y) + np.array(bot) / 255 * y
    g = np.repeat(g, W, 1)
    yy, xx = np.mgrid[0:H, 0:W]
    r = np.hypot(xx / W - glow_at[0], yy / H - glow_at[1]) / glow_r
    k = np.clip(1 - r, 0, 1)[..., None] ** 2
    return np.clip(g * (1 - k) + np.array(glow_col) / 255 * k, 0, 1).astype(np.float32)

def decor(base, draw_fn, soft=6, soft_fn=None, haze=12):
    im = Image.fromarray((base * 255).astype(np.uint8)).convert("RGBA")
    if soft_fn:
        sl = Image.new("RGBA", (W, H), (0, 0, 0, 0)); soft_fn(ImageDraw.Draw(sl, "RGBA"))
        im = Image.alpha_composite(im, sl.filter(ImageFilter.GaussianBlur(haze)))
    layer = Image.new("RGBA", (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(layer, "RGBA")
    draw_fn(d)
    im = Image.alpha_composite(im, layer.filter(ImageFilter.GaussianBlur(soft)))
    im = Image.alpha_composite(im, layer)
    return np.asarray(im.convert("RGB")).astype(np.float32) / 255

def bokeh(d, cols, n, rmin, rmax, avoid=(390, 300, 200)):
    for _ in range(n):
        x, y, r = rng.uniform(0, W), rng.uniform(0, H * 0.9), rng.uniform(rmin, rmax)
        if math.hypot(x - avoid[0], y - avoid[1]) < avoid[2]: continue
        c = rng.choice(cols); d.ellipse([x - r, y - r, x + r, y + r], fill=c)

def strawberry_bg():
    g = gradient((255, 228, 238), (255, 176, 205), (255, 246, 250))
    def soft(d):
        bokeh(d, [(255, 255, 255, 110), (255, 160, 196, 70), (255, 214, 230, 120)], 22, 16, 46, avoid=(390, 330, 260))
    def f(d):
        for (x, y, s) in [(95, 120, 20), (690, 150, 16), (650, 455, 13), (80, 420, 12)]:
            heart(d, x, y, s, (255, 120, 170, 235))
        for (x, y, r) in [(170, 60, 18), (610, 70, 22), (720, 300, 14), (60, 260, 15), (300, 40, 10)]:
            sparkle(d, x, y, r, (255, 255, 255, 245))
    return decor(g, f, soft_fn=soft, haze=9)

def lavender_bg():
    g = gradient((240, 234, 255), (196, 182, 246), (252, 250, 255))
    def soft(d):
        for (cx, cy, sc) in [(70, 560, 1.15), (690, 600, 1.25), (640, 95, 0.75), (70, 130, 0.7)]:
            for (dx, dy, r) in [(-70, 10, 48), (-25, -18, 62), (30, -8, 56), (78, 12, 44), (0, 22, 58)]:
                x, y, rr = cx + dx * sc, cy + dy * sc, r * sc
                d.ellipse([x - rr, y - rr, x + rr, y + rr], fill=(255, 255, 255, 175))
        bokeh(d, [(255, 255, 255, 90), (205, 185, 255, 80)], 14, 10, 30, avoid=(390, 330, 260))
    def f(d):
        for (x, y, r) in [(120, 70, 20), (660, 120, 24), (700, 360, 14), (70, 330, 16), (430, 40, 11), (250, 150, 9)]:
            sparkle(d, x, y, r, (255, 247, 220, 245))
    return decor(g, f, soft=10, soft_fn=soft, haze=7)

def starry_bg():
    g = gradient((14, 24, 72), (66, 36, 112), (58, 64, 140), glow_r=0.6)
    def f(d):
        for _ in range(260):
            x, y = rng.uniform(0, W), rng.uniform(0, H)
            r = rng.choice([0.6, 0.8, 1.0, 1.2, 1.6])
            d.ellipse([x - r, y - r, x + r, y + r], fill=(255, 255, 255, rng.randint(120, 255)))
        cx, cy = 640, 120                                      # crescent moon
        d.ellipse([cx - 52, cy - 52, cx + 52, cy + 52], fill=(255, 228, 160, 255))
        d.ellipse([cx - 30, cy - 66, cx + 66, cy + 30], fill=(0, 0, 0, 0))
        for (x, y, r) in [(110, 110, 22), (720, 330, 16), (80, 400, 14), (290, 60, 12), (520, 210, 9)]:
            sparkle(d, x, y, r, (255, 226, 150, 250))
    bg = decor(g, f, soft=8)
    # cut the moon's inner disc properly (drawn after the glow)
    yy, xx = np.mgrid[0:H, 0:W]
    inner = (np.hypot(xx - 658, yy - 102) < 48) & (np.hypot(xx - 640, yy - 120) < 53)
    bg[inner] = gradient((14, 24, 72), (66, 36, 112), (58, 64, 140), glow_r=0.6)[inner]
    return bg

LOOKS = {
    "strawberry": (strawberry_bg, dict(ev=0.42, wb=(1.04, 0.98, 1.0), sat=0.94, hi=((1.0, 0.86, 0.9), 0.14), sh=((0.55, 0.38, 0.48), 0.12), fade=0.04), (1.0, 0.8, 0.88)),
    "lavender":   (lavender_bg,   dict(ev=0.40, wb=(1.0, 0.99, 1.04), sat=0.9,  hi=((0.97, 0.93, 1.0), 0.12), sh=((0.42, 0.38, 0.6), 0.14), fade=0.05), (0.85, 0.8, 1.0)),
    "starry":     (starry_bg,     dict(ev=0.30, wb=(1.05, 0.99, 0.97), sat=0.95, hi=((1.0, 0.9, 0.78), 0.12), sh=((0.22, 0.24, 0.5), 0.2), fade=0.02), (0.55, 0.68, 1.0)),
}

def make(name):
    bg_fn, gp, rim_col = LOOKS[name]
    bg = bg_fn()
    subj = grade(ret, **gp)
    sh = blur(np.roll(np.roll(a[..., 0], 14, 1), 8, 0), 18)[..., None]      # soft shadow on the backdrop
    bgs = bg * (1 - 0.22 * sh)
    comp = subj * a + bgs * (1 - a)
    edge = np.clip(blur(1 - a[..., 0], 10), 0, 1)[..., None] * a                # light wrap from the new backdrop
    comp = comp * (1 - 0.38 * edge) + blur(bg, 14) * 0.38 * edge
    rim = np.clip(a[..., 0] - cv2.erode(a[..., 0], np.ones((5, 5), np.uint8)), 0, 1)[..., None]
    comp = comp + rim * np.array(rim_col) * 0.18
    lum = (comp * [0.2126, 0.7152, 0.0722]).sum(-1, keepdims=True)
    comp = comp + blur(np.clip(comp - 0.82, 0, 1) * (lum > 0.82), 12) * 0.6    # soft bloom
    comp = comp + np.random.default_rng(3).normal(0, 0.011, (H, W, 1))         # fine grain
    out = Image.fromarray((np.clip(comp, 0, 1) * 255).astype(np.uint8))
    out.save(f"look_{name}.png")
    return out

ims = [make(n) for n in LOOKS]
row = Image.new("RGB", (W * 3, H)); [row.paste(im, (i * W, 0)) for i, im in enumerate(ims)]
print("done")
