"""The polaroid board for the README, and a round pfp to upload to GitHub."""
import math, random
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont, ImageChops

CAV = "fonts/Caveat.ttf"
MONO = "/usr/share/fonts/truetype/jetbrains-mono/JetBrainsMono-Regular.ttf"
def caveat(size, wght=700):
    f = ImageFont.truetype(CAV, size)
    try: f.set_variation_by_axes([wght])
    except Exception: pass
    return f

W, H = 1800, 1000
rng = random.Random(11)

def sparkle(d, cx, cy, r, col):
    pts = []
    for k in range(8):
        a = -math.pi / 2 + k * math.pi / 4
        rr = r if k % 2 == 0 else r * 0.2
        pts.append((cx + rr * math.cos(a), cy + rr * math.sin(a)))
    d.polygon(pts, fill=col)
def heart(d, cx, cy, s, col):
    d.polygon([(cx + 16 * math.sin(t) ** 3 * s / 16, cy - (13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t)) * s / 16)
               for t in [2 * math.pi * k / 90 for k in range(90)]], fill=col)

# --- background: the profile's night sky with two soft pastel glows -----------------------------
y = np.linspace(0, 1, H)[:, None, None]
bg = (np.array([10, 18, 48]) * (1 - y) + np.array([30, 20, 66]) * y) / 255
bg = np.repeat(bg, W, 1)
yy, xx = np.mgrid[0:H, 0:W]
for (cx, cy, r, col, k) in [(0.12, 0.85, 0.55, (255, 140, 190), 0.22), (0.88, 0.25, 0.5, (170, 150, 255), 0.22), (0.5, 0.6, 0.6, (90, 110, 220), 0.12)]:
    g = np.clip(1 - np.hypot((xx / W - cx) * 1.8, yy / H - cy) / r, 0, 1)[..., None] ** 2
    bg = bg + (np.array(col) / 255 - bg) * g * k
board = Image.fromarray((np.clip(bg, 0, 1) * 255).astype(np.uint8)).convert("RGBA")
stars = Image.new("RGBA", (W, H), (0, 0, 0, 0)); sd = ImageDraw.Draw(stars, "RGBA")
for _ in range(520):
    x, y0, r = rng.uniform(0, W), rng.uniform(0, H), rng.choice([0.6, 0.8, 1.0, 1.3, 1.7])
    sd.ellipse([x - r, y0 - r, x + r, y0 + r], fill=(255, 255, 255, rng.randint(90, 230)))
for (x, y0, r) in [(1690, 70, 16), (1600, 930, 12), (70, 560, 11), (960, 60, 9), (1250, 110, 13)]:
    sparkle(sd, x, y0, r, (255, 226, 150, 240))
board = Image.alpha_composite(board, stars.filter(ImageFilter.GaussianBlur(3)))
board = Image.alpha_composite(board, stars)

# --- title ---------------------------------------------------------------------------------------
d = ImageDraw.Draw(board, "RGBA")
d.text((84, 34), "hi, it's me", font=caveat(124), fill=(255, 226, 160, 255))
tw = d.textlength("hi, it's me", font=caveat(124))
sparkle(d, 84 + tw + 46, 112, 26, (255, 226, 160, 255))
d.text((90, 186), "same selfie · three moods · lightly filtered · still 100% me", font=ImageFont.truetype(MONO, 26), fill=(160, 178, 220, 255))

# --- polaroids -----------------------------------------------------------------------------------
PW, PH, PHOTO, M = 520, 640, 470, 25
TAPES = [(255, 172, 204), (196, 180, 255), (255, 214, 140)]
LOOKS = [("look_strawberry.png", "strawberry milk", "heart"), ("look_lavender.png", "lavender haze", "sparkle"), ("look_starry.png", "starry night", "moon")]
PLACES = [(330, 610, -6.0), (900, 588, 3.0), (1470, 612, -3.5)]

def polaroid(path, caption, mark, tape_col, tape_rot):
    pad = 70
    im = Image.new("RGBA", (PW + 2 * pad, PH + 2 * pad), (0, 0, 0, 0))
    paper = np.full((PH, PW, 3), [251, 248, 242], np.float32)
    paper += np.random.default_rng(len(caption)).normal(0, 2.2, (PH, PW, 1))
    im.paste(Image.fromarray(np.clip(paper, 0, 255).astype(np.uint8)), (pad, pad))
    ph = Image.open(path).convert("RGB").resize((PHOTO, PHOTO), Image.LANCZOS).filter(ImageFilter.UnsharpMask(1, 40, 2))
    sheen = Image.new("L", (PHOTO, PHOTO)); sdr = ImageDraw.Draw(sheen)
    sdr.polygon([(0, 0), (PHOTO * 0.55, 0), (0, PHOTO * 0.55)], fill=16)
    ph = Image.composite(Image.new("RGB", ph.size, (255, 255, 255)), ph, sheen.filter(ImageFilter.GaussianBlur(40)))
    im.paste(ph, (pad + M, pad + M))
    d = ImageDraw.Draw(im, "RGBA")
    edge = Image.new("RGBA", im.size, (0, 0, 0, 0))
    ImageDraw.Draw(edge).rectangle([pad + M, pad + M, pad + M + PHOTO - 1, pad + M + PHOTO - 1], outline=(0, 0, 0, 30))
    im.alpha_composite(edge)
    f = caveat(58)
    cw = d.textlength(caption, font=f)
    cx = pad + PW / 2 - (cw + 44) / 2
    cy = pad + M + PHOTO + 34
    d.text((cx, cy), caption, font=f, fill=(58, 46, 80, 255))
    mx, my = cx + cw + 40, cy + 36
    if mark == "heart": heart(d, mx, my, 17, (240, 110, 160, 255))
    elif mark == "sparkle": sparkle(d, mx, my, 18, (150, 120, 230, 255))
    else:
        d.ellipse([mx - 16, my - 16, mx + 16, my + 16], fill=(235, 180, 70, 255))
        d.ellipse([mx - 7, my - 22, mx + 21, my + 6], fill=(251, 248, 242, 255))
    # washi tape over the top edge
    tape = Image.new("RGBA", (190, 54), tape_col + (225,))
    stripes = Image.new("RGBA", (190, 54), (0, 0, 0, 0)); td = ImageDraw.Draw(stripes)
    for x in range(-60, 220, 24):
        td.polygon([(x, 54), (x + 9, 54), (x + 63, 0), (x + 54, 0)], fill=(255, 255, 255, 70))
    tape.alpha_composite(stripes)
    tape = tape.rotate(tape_rot, expand=True, resample=Image.BICUBIC)
    im.alpha_composite(tape, (int(pad + PW / 2 - tape.width / 2), int(pad - tape.height / 2 + 4)))
    return im

for i, ((path, cap, mark), (cx, cy, rot)) in enumerate(zip(LOOKS, PLACES)):
    p = polaroid(path, cap, mark, TAPES[i], [8, -6, 5][i]).rotate(rot, expand=True, resample=Image.BICUBIC)
    sh = Image.new("RGBA", p.size, (0, 0, 0, 0))
    sh.putalpha(p.getchannel("A").point(lambda v: int(v * 0.55)))
    sh = sh.filter(ImageFilter.GaussianBlur(16))
    board.alpha_composite(sh, (int(cx - p.width / 2 + 14), int(cy - p.height / 2 + 20)))
    board.alpha_composite(p, (int(cx - p.width / 2), int(cy - p.height / 2)))

d = ImageDraw.Draw(board, "RGBA")
d.text((1530, 924), "— sushi", font=caveat(52, 600), fill=(255, 226, 160, 235))
out = board.convert("RGB")
out.save("me-polaroids.png"); out.save("me-polaroids.jpg", quality=88, optimize=True, progressive=True)

# --- round pfp from the starry look --------------------------------------------------------------
look = Image.open("look_starry.png").convert("RGB")
crop = look.crop((95, 40, 695, 640)).resize((800, 800), Image.LANCZOS).filter(ImageFilter.UnsharpMask(1.2, 45, 2))
S = 1000
pfp = Image.new("RGBA", (S, S), (0, 0, 0, 0))
ring = np.zeros((S, S, 4), np.uint8)
yy, xx = np.mgrid[0:S, 0:S]
ang = (np.arctan2(yy - S / 2, xx - S / 2) + math.pi) / (2 * math.pi)
cols = np.array([[255, 214, 140], [255, 160, 200], [190, 170, 255], [255, 214, 140]], np.float32)
t = ang * 3; i0 = np.clip(t.astype(int), 0, 2); fr = (t - i0)[..., None]
rc = cols[i0] * (1 - fr) + cols[i0 + 1] * fr
r = np.hypot(xx - S / 2, yy - S / 2)
ring[..., :3] = rc.astype(np.uint8)
ring[..., 3] = (np.clip(S / 2 - 4 - r, 0, 1) * np.clip(r - (S / 2 - 52), 0, 1) * 255).astype(np.uint8)
pfp.alpha_composite(Image.fromarray(ring))
mask = Image.new("L", (800, 800), 0); ImageDraw.Draw(mask).ellipse([0, 0, 799, 799], fill=255)
inner = Image.new("RGBA", (800, 800)); inner.paste(crop, (0, 0)); inner.putalpha(mask.filter(ImageFilter.GaussianBlur(0.8)))
pfp.alpha_composite(inner.resize((S - 100, S - 100), Image.LANCZOS), (50, 50))
pfp.save("pfp-round.png")
print("board", out.size, "pfp", pfp.size)
