"""Textures for the room: real code for the monitor, the chess galaxy for the laptop, a zodiac
wheel, the night sky for the window, the three polaroids, a starry rug and a chess board."""
import math, os, random, re
from PIL import Image, ImageDraw, ImageFont, ImageFilter
ME2 = "photos"          # the three filtered looks (not in the repo) and fonts/Caveat.ttf
REPO = __import__("pathlib").Path(__file__).resolve().parents[2]
os.makedirs("tex", exist_ok=True)
MONO = "/usr/share/fonts/truetype/jetbrains-mono/JetBrainsMono-Regular.ttf"
MONOB = "/usr/share/fonts/truetype/jetbrains-mono/JetBrainsMono-Bold.ttf"
DEJ = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"
CAV = ImageFont.truetype("fonts/Caveat.ttf", 64)
try: CAV.set_variation_by_axes([700])
except Exception: pass

# 1. monitor: compute() from scripts/sky_today.py, the code that draws the profile's sky
code = '''def compute(when):
    t = ae.Time.Make(when.year, when.month, when.day, when.hour, when.minute, 0)
    rows = []
    for key, name, body, col in BODIES:
        l0 = lon(body, t)
        speed = signed(lon(body, t.AddDays(0.5)) - lon(body, t.AddDays(-0.5)))
        rows.append({"key": key, "name": name, "lon": l0, "speed": speed,
                     "sign": int(l0 // 30), "retro": speed < 0})
    phase = ae.MoonPhase(t)
    full = ae.SearchMoonPhase(180, t, 40)
    aspects = []
    for i in range(len(rows)):
        for j in range(i + 1, len(rows)):
            sep = abs(signed(rows[i]["lon"] - rows[j]["lon"]))
            for name, ang, orb, word, col in ASPECTS:
                if abs(sep - ang) <= orb:
                    aspects.append({"a": i, "b": j, "name": name})'''
W, H = 1600, 920
im = Image.new("RGB", (W, H), (13, 17, 23)); d = ImageDraw.Draw(im)
d.rectangle([0, 0, W, 54], fill=(22, 27, 34))
for i, c in enumerate([(255, 95, 86), (255, 189, 46), (39, 201, 63)]):
    d.ellipse([22 + i * 30, 18, 40 + i * 30, 36], fill=c)
d.rectangle([140, 8, 420, 54], fill=(13, 17, 23))
d.text((162, 15), "sky_today.py", font=ImageFont.truetype(MONO, 24), fill=(230, 237, 243))
f = ImageFont.truetype(MONO, 27); fb = ImageFont.truetype(MONOB, 27)
KW = r"\b(def|for|in|if|return|range|len|abs|int)\b"
tok = re.compile(r'(?P<str>"[^"]*")|(?P<num>\b\d+(?:\.\d+)?\b)|(?P<kw>' + KW + r')|(?P<cap>\b[A-Z_]{3,}\b)|(?P<name>\w+)|(?P<op>[^\w\s"]+)|(?P<sp>\s+)')
COL = {"str": (165, 214, 167), "num": (255, 184, 108), "kw": (255, 126, 182), "cap": (130, 170, 255), "name": (230, 237, 243), "op": (139, 148, 158), "sp": None}
y = 80
for n, line in enumerate(code.split("\n"), 1):
    d.text((24, y), f"{n:>2}", font=f, fill=(72, 80, 92))
    x = 86
    prev = ""
    for m in tok.finditer(line):
        kind = m.lastgroup; s = m.group()
        col = COL[kind]
        if kind == "name" and prev == "def": col = (130, 210, 255)
        if col: d.text((x, y), s, font=fb if kind == "kw" else f, fill=col)
        x += d.textlength(s, font=f)
        if kind != "sp": prev = s
    y += 44
d.rectangle([86, y + 6, 100, y + 38], fill=(255, 126, 182))          # cursor
im.save("tex/screen_code.png")

# 2. laptop: the chess galaxy
g = Image.open(REPO / "assets" / "chess-galaxy.jpg").convert("RGB")
gw, gh = g.size; cw = int(gh * 1.6)
g.crop(((gw - cw) // 2, 0, (gw + cw) // 2, gh)).resize((1280, 800), Image.LANCZOS).save("tex/screen_galaxy.png")

# 3. zodiac wheel poster (round, transparent outside)
S = 1024; z = Image.new("RGBA", (S, S), (0, 0, 0, 0)); d = ImageDraw.Draw(z)
d.ellipse([8, 8, S - 8, S - 8], fill=(16, 24, 64, 255), outline=(232, 196, 120, 255), width=14)
d.ellipse([200, 200, S - 200, S - 200], outline=(232, 196, 120, 255), width=6)
rng = random.Random(5)
for _ in range(160):
    x, y = rng.uniform(80, S - 80), rng.uniform(80, S - 80)
    if math.hypot(x - S / 2, y - S / 2) < 470:
        r = rng.choice([1.2, 1.8, 2.6]); d.ellipse([x - r, y - r, x + r, y + r], fill=(255, 255, 255, 200))
gf = ImageFont.truetype(DEJ, 82)
for k, gl in enumerate("♈♉♊♋♌♍♎♏♐♑♒♓"):
    a = math.radians(90 - k * 30 - 15)
    d.line([S / 2 + 312 * math.cos(math.radians(90 - k * 30)), S / 2 - 312 * math.sin(math.radians(90 - k * 30)),
            S / 2 + 496 * math.cos(math.radians(90 - k * 30)), S / 2 - 496 * math.sin(math.radians(90 - k * 30))], fill=(232, 196, 120, 255), width=5)
    d.text((S / 2 + 404 * math.cos(a), S / 2 - 404 * math.sin(a)), gl, font=gf, fill=(255, 226, 160, 255), anchor="mm")
d.ellipse([S / 2 - 70, S / 2 - 70, S / 2 + 70, S / 2 + 70], fill=(255, 214, 140, 255))
z.save("tex/zodiac.png")

# 4. window: night sky with a crescent moon
sky = Image.new("RGB", (1024, 820)); d = ImageDraw.Draw(sky)
for yy in range(820):
    t = yy / 819
    d.line([0, yy, 1024, yy], fill=(int(12 + 30 * t), int(20 + 18 * t), int(66 + 40 * t)))
for _ in range(220):
    x, y = rng.uniform(0, 1024), rng.uniform(0, 820)
    r = rng.choice([1.0, 1.4, 2.0, 2.8]); d.ellipse([x - r, y - r, x + r, y + r], fill=(255, 255, 255))
d.ellipse([700, 120, 860, 280], fill=(255, 228, 165)); d.ellipse([740, 92, 900, 252], fill=(14, 22, 72))
sky.save("tex/window_sky.png")

# 5. the three polaroids
for name, cap in [("strawberry", "strawberry milk"), ("lavender", "lavender haze"), ("starry", "starry night")]:
    p = Image.new("RGB", (512, 610), (250, 247, 240)); d = ImageDraw.Draw(p)
    p.paste(Image.open(f"{ME2}/look_{name}.png").convert("RGB").resize((464, 464), Image.LANCZOS), (24, 24))
    d.text((256, 548), cap, font=CAV, fill=(60, 48, 82), anchor="mm")
    p.save(f"tex/polaroid_{name}.png")

# 6. rug: lavender circle with gold stars
S = 1024; r_ = Image.new("RGBA", (S, S), (0, 0, 0, 0)); d = ImageDraw.Draw(r_)
d.ellipse([4, 4, S - 4, S - 4], fill=(184, 166, 240, 255)); d.ellipse([60, 60, S - 60, S - 60], outline=(250, 236, 255, 255), width=10)
def star(cx, cy, rr, col):
    pts = [(cx + (rr if k % 2 == 0 else rr * 0.42) * math.cos(-math.pi / 2 + k * math.pi / 5), cy + (rr if k % 2 == 0 else rr * 0.42) * math.sin(-math.pi / 2 + k * math.pi / 5)) for k in range(10)]
    d.polygon(pts, fill=col)
for _ in range(26):
    x, y = rng.uniform(130, S - 130), rng.uniform(130, S - 130)
    if math.hypot(x - S / 2, y - S / 2) < 380: star(x, y, rng.uniform(18, 40), (255, 222, 150, 255))
r_.save("tex/rug.png")

# 7. chess board, in the community board's colours
b = Image.new("RGB", (800, 800)); d = ImageDraw.Draw(b)
for i in range(8):
    for j in range(8):
        d.rectangle([i * 100, j * 100, i * 100 + 99, j * 100 + 99], fill=(239, 232, 218) if (i + j) % 2 == 0 else (113, 137, 173))
b.save("tex/chessboard.png")
print("textures ok")
