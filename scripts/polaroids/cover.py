"""'Cover star' versions of the portrait: neon rim light, the name in giant letters behind the head.
Same cutout and light retouch as the polaroids; the face is never reshaped."""
import math, random
import numpy as np, cv2
from PIL import Image, ImageDraw, ImageFilter, ImageFont

fg = np.load("fg.npy"); a = np.load("alpha.npy"); skin = np.load("skin.npy"); face = np.load("face.npy")
blur = lambda x, s: cv2.GaussianBlur(x, (0, 0), s)
u8 = (np.clip(fg, 0, 1) * 255).astype(np.uint8)
smooth = cv2.bilateralFilter(u8, 0, 28, 7).astype(np.float32) / 255
m = np.clip(blur(skin, 3), 0, 1)[..., None] * 0.4
ret = fg * (1 - m) + (smooth + (fg - blur(fg, 1.0)) * 0.55) * m
ret = 1 - (1 - ret) ** (1 + 0.18 * np.clip(blur(face, 25), 0, 1)[..., None])

# cool grade: open up the light, cool the shadows, keep skin natural
x = np.clip(ret * 2 ** 0.3, 0, 1); x = 1 - (1 - x) ** 1.22
lum = (x * [0.2126, 0.7152, 0.0722]).sum(-1, keepdims=True)
x = lum + (x - lum) * 0.92
x = x + (np.array([0.16, 0.2, 0.42]) - x) * 0.22 * (1 - lum) ** 2
x = np.clip((x - 0.5) * 1.08 + 0.5, 0, 1)
# neon rim light: magenta from the left, cyan from the right
k = 7
rimL = np.clip(blur(np.clip(a - np.roll(a, k, 1), 0, 1), 2.2) * 2.2, 0, 1) * a
rimR = np.clip(blur(np.clip(a - np.roll(a, -k, 1), 0, 1), 2.2) * 2.2, 0, 1) * a
PINK, CYAN = np.array([1.0, 0.32, 0.78]), np.array([0.36, 0.86, 1.0])
subj = 1 - (1 - x) * (1 - rimL[..., None] * PINK * 0.85) * (1 - rimR[..., None] * CYAN * 0.85)
glowL = blur(rimL, 9)[..., None] * PINK; glowR = blur(rimR, 9)[..., None] * CYAN
SRC = np.dstack([subj, a]).astype(np.float32)          # premultiply later
GLOW = (glowL + glowR).astype(np.float32)

FR = "fonts/Fraunces.ttf"; MONO = "/usr/share/fonts/truetype/jetbrains-mono/JetBrainsMono-Regular.ttf"
MONOB = "/usr/share/fonts/truetype/jetbrains-mono/JetBrainsMono-Bold.ttf"
def fraunces(size):
    f = ImageFont.truetype(FR, size); f.set_variation_by_axes([144, 900, 60, 1]); return f

def backdrop(W, H, seed):
    rng = random.Random(seed)
    yy, xx = np.mgrid[0:H, 0:W]
    y = yy / H
    bg = (np.array([5, 6, 16]) * (1 - y[..., None]) + np.array([14, 9, 34]) * y[..., None]) / 255
    for (cx, cy, r, col, s) in [(0.08, 0.55, 0.75, (255, 60, 170), 0.32), (0.95, 0.32, 0.7, (60, 190, 255), 0.28), (0.5, 0.15, 0.5, (140, 90, 255), 0.18)]:
        g = np.clip(1 - np.hypot((xx / W - cx) * W / H, yy / H - cy) / r, 0, 1)[..., None] ** 2
        bg = bg + (np.array(col) / 255 - bg) * g * s
    im = Image.fromarray((np.clip(bg, 0, 1) * 255).astype(np.uint8)).convert("RGBA")
    st = Image.new("RGBA", (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(st)
    for _ in range(int(W * H / 3500)):
        x_, y_, r = rng.uniform(0, W), rng.uniform(0, H), rng.choice([0.5, 0.7, 0.9, 1.2, 1.6])
        d.ellipse([x_ - r, y_ - r, x_ + r, y_ + r], fill=(255, 255, 255, rng.randint(60, 200)))
    return Image.alpha_composite(im, st)

def neon_text(canvas, xy, s, font, anchor="ma", glow=26):
    W, H = canvas.size
    mask = Image.new("L", (W, H), 0); ImageDraw.Draw(mask).text(xy, s, font=font, fill=255, anchor=anchor)
    yy, xx = np.mgrid[0:H, 0:W]
    t = np.clip(xx / W, 0, 1)[..., None]
    grad = (np.array([255, 110, 200]) * (1 - t) ** 1.2 + np.array([120, 220, 255]) * t ** 1.2 + np.array([190, 160, 255]) * 0.35 * np.sin(np.pi * t)).clip(0, 255)
    fill = Image.fromarray(grad.astype(np.uint8)).convert("RGBA")
    halo = Image.new("RGBA", (W, H), (255, 120, 220, 0)); halo.putalpha(mask.filter(ImageFilter.GaussianBlur(glow)).point(lambda v: int(v * 0.75)))
    canvas.alpha_composite(halo)
    fill.putalpha(mask); canvas.alpha_composite(fill)

def ring(canvas, cx, cy, r, col=(255, 222, 150)):
    d = ImageDraw.Draw(canvas, "RGBA")
    d.ellipse([cx - r, cy - r, cx + r, cy + r], outline=col + (150,), width=3)
    d.ellipse([cx - r + 26, cy - r + 26, cx + r - 26, cy + r - 26], outline=col + (70,), width=2)
    gf = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", int(r * 0.075))
    for i, g in enumerate("♈♉♊♋♌♍♎♏♐♑♒♓"):
        an = math.radians(90 - i * 30)
        d.line([cx + (r - 26) * math.cos(an), cy - (r - 26) * math.sin(an), cx + r * math.cos(an), cy - r * math.sin(an)], fill=col + (150,), width=2)
        a2 = math.radians(90 - i * 30 - 15)
        d.text((cx + (r - 13) * math.cos(a2), cy - (r - 13) * math.sin(a2)), g, font=gf, fill=col + (210,), anchor="mm")

def place_subject(canvas, scale, ox, oy):
    s = int(768 * scale)
    rgb = cv2.resize(SRC[..., :3], (s, s), interpolation=cv2.INTER_LANCZOS4)
    al = cv2.resize(SRC[..., 3], (s, s), interpolation=cv2.INTER_LANCZOS4)
    gl = cv2.resize(GLOW, (s, s), interpolation=cv2.INTER_LINEAR)
    rgb = np.clip(rgb + (rgb - cv2.GaussianBlur(rgb, (0, 0), 1.2)) * 0.6, 0, 1)        # gentle sharpen after upscaling
    W, H = canvas.size
    base = np.asarray(canvas.convert("RGB")).astype(np.float32) / 255
    x0, y0 = max(0, ox), max(0, oy); x1, y1 = min(W, ox + s), min(H, oy + s)
    sl = (slice(y0 - oy, y1 - oy), slice(x0 - ox, x1 - ox))
    reg = base[y0:y1, x0:x1]
    reg = 1 - (1 - reg) * (1 - np.clip(gl[sl] * 0.9, 0, 1))                              # neon spill on the backdrop
    al_ = np.clip(al[sl], 0, 1)[..., None]
    base[y0:y1, x0:x1] = rgb[sl] * al_ + reg * (1 - al_)
    return Image.fromarray((np.clip(base, 0, 1) * 255).astype(np.uint8)).convert("RGBA")

def finish(canvas, seed):
    arr = np.asarray(canvas.convert("RGB")).astype(np.float32) / 255
    H, W = arr.shape[:2]
    yy, xx = np.mgrid[0:H, 0:W]
    v = 1 - 0.35 * np.clip(np.hypot((xx / W - 0.5) * 1.3, yy / H - 0.5) - 0.3, 0, 1)[..., None] ** 1.5
    arr = arr * v + np.random.default_rng(seed).normal(0, 0.012, (H, W, 1))
    out = np.clip(arr, 0, 1)
    out[..., 0] = np.roll(out[..., 0], 1, 1); out[..., 2] = np.roll(out[..., 2], -1, 1)        # a hint of chromatic split
    return Image.fromarray((out * 255).astype(np.uint8))

# ---------- 1080 x 1350 cover (Instagram / TikTok)
W, H = 1080, 1350
cv_ = backdrop(W, H, 1)
scale = 1.42; s = int(768 * scale); ox, oy = (W - s) // 2 - 10, H - s
head = (ox + int(0.515 * s), oy + int(0.36 * s))
ring(cv_, head[0], head[1], 372)
neon_text(cv_, (W // 2, 392), "SUSHIR", fraunces(272))
cv_ = place_subject(cv_, scale, ox, oy)
d = ImageDraw.Draw(cv_, "RGBA")
m22 = ImageFont.truetype(MONO, 25); mb = ImageFont.truetype(MONOB, 27)
d.text((54, 44), "W I N D I N G S K Y 9 - D R O I D", font=m22, fill=(230, 236, 255, 190))
d.text((W - 54, 44), "WindingSkyy", font=m22, fill=(255, 222, 150, 220), anchor="ra")
kx = W - 54 - d.textlength("WindingSkyy", font=m22) - 12
d.text((kx, 40), "♞", font=ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 30), fill=(255, 222, 150, 220), anchor="ra")
shade = Image.new("RGBA", (W, 300), (0, 0, 0, 0)); sd = ImageDraw.Draw(shade)
for i in range(300): sd.line([0, i, W, i], fill=(3, 3, 10, int(200 * (i / 300) ** 1.4)))
cv_.alpha_composite(shade, (0, H - 300))
d = ImageDraw.Draw(cv_, "RGBA")
d.text((W // 2, H - 150), "python · flask · three.js · glsl · blender", font=mb, fill=(240, 244, 255, 235), anchor="ma")
d.text((W // 2, H - 100), "APIs that behave, skies that actually move", font=m22, fill=(190, 205, 240, 220), anchor="ma")
d.text((W // 2, H - 56), "github.com/windingsky9-droid", font=m22, fill=(255, 222, 150, 235), anchor="ma")
finish(cv_, 5).save("cover-1080x1350.png")

# ---------- 1280 x 640 link preview (GitHub social preview, X, LinkedIn)
W, H = 1280, 640
cv_ = backdrop(W, H, 2)
scale = 0.86; s = int(768 * scale); ox, oy = 18, H - s
head = (ox + int(0.515 * s), oy + int(0.36 * s))
ring(cv_, head[0], head[1], 250)
cv_ = place_subject(cv_, scale, ox, oy)
neon_text(cv_, (706, 84), "SUSHIR", fraunces(142), anchor="la", glow=18)
d = ImageDraw.Draw(cv_, "RGBA")
sans = ImageFont.truetype("/usr/share/fonts/opentype/inter/InterDisplay-Medium.otf", 36)
d.text((712, 292), "I build APIs that behave", font=sans, fill=(240, 244, 255, 255))
d.text((712, 338), "and skies that actually move.", font=sans, fill=(240, 244, 255, 255))
x = 712
m20 = ImageFont.truetype(MONO, 22)
for chip, col in [("Python", (255, 222, 150)), ("Flask", (255, 222, 150)), ("three.js", (124, 196, 255)), ("Blender", (185, 166, 255))]:
    w = d.textlength(chip, font=m20) + 30
    chipl = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    ImageDraw.Draw(chipl).rounded_rectangle([x, 412, x + w, 456], 22, outline=col + (210,), width=2, fill=(255, 255, 255, 18))
    cv_.alpha_composite(chipl); d = ImageDraw.Draw(cv_, "RGBA")
    d.text((x + w / 2, 434), chip, font=m20, fill=(236, 240, 255, 255), anchor="mm"); x += w + 12
d.text((712, 497), "♟", font=ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 26), fill=(255, 222, 150, 235))
d.text((744, 500), "live chess game on my profile · your move", font=ImageFont.truetype(MONO, 20), fill=(255, 222, 150, 235))
d.text((712, 560), "github.com/windingsky9-droid", font=m22, fill=(190, 205, 240, 230))
finish(cv_, 6).save("share-card-me.png")
print("ok")
