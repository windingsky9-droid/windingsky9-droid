"""Night-sky backdrop, a title and hand-written callouts for the room render."""
import json, math, random
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

room = Image.open("room.png").convert("RGBA")
A = json.load(open("room_anchors.json"))
W, H = room.size
CAV = "fonts/Caveat.ttf"
MONO = "/usr/share/fonts/truetype/jetbrains-mono/JetBrainsMono-Regular.ttf"
def cav(size, w=700):
    f = ImageFont.truetype(CAV, size)
    try: f.set_variation_by_axes([w])
    except Exception: pass
    return f
rng = random.Random(3)

y = np.linspace(0, 1, H)[:, None, None]
bg = np.repeat((np.array([9, 15, 42]) * (1 - y) + np.array([24, 17, 56]) * y) / 255, W, 1)
yy, xx = np.mgrid[0:H, 0:W]
for (cx, cy, r, col, k) in [(0.5, 0.55, 0.5, (150, 120, 255), 0.18), (0.25, 0.4, 0.35, (255, 140, 200), 0.12), (0.78, 0.5, 0.35, (120, 150, 255), 0.12)]:
    g = np.clip(1 - np.hypot((xx / W - cx) * 1.5, yy / H - cy) / r, 0, 1)[..., None] ** 2
    bg = bg + (np.array(col) / 255 - bg) * g * k
canvas = Image.fromarray((np.clip(bg, 0, 1) * 255).astype(np.uint8)).convert("RGBA")
st = Image.new("RGBA", (W, H), (0, 0, 0, 0)); sd = ImageDraw.Draw(st)
for _ in range(420):
    x, y0, r = rng.uniform(0, W), rng.uniform(0, H), rng.choice([0.6, 0.8, 1.0, 1.3, 1.7])
    sd.ellipse([x - r, y0 - r, x + r, y0 + r], fill=(255, 255, 255, rng.randint(80, 220)))
canvas = Image.alpha_composite(canvas, st)
shadow = Image.new("RGBA", (W, H), (0, 0, 0, 0))
shadow.putalpha(room.getchannel("A").point(lambda v: int(v * 0.6)))
canvas.alpha_composite(shadow.filter(ImageFilter.GaussianBlur(26)), (0, 22))
canvas.alpha_composite(room)

d = ImageDraw.Draw(canvas, "RGBA")
GOLD, INK, LINE = (255, 222, 150, 255), (238, 241, 255, 255), (255, 222, 150, 190)
def sparkle(cx, cy, r, col):
    d.polygon([(cx + (r if k % 2 == 0 else r * 0.2) * math.cos(-math.pi / 2 + k * math.pi / 4),
                cy + (r if k % 2 == 0 else r * 0.2) * math.sin(-math.pi / 2 + k * math.pi / 4)) for k in range(8)], fill=col)

d.text((58, 30), "sushi's room", font=cav(112), fill=GOLD)
sparkle(58 + d.textlength("sushi's room", font=cav(112)) + 40, 100, 24, GOLD)
mono = ImageFont.truetype(MONO, 22)
d.text((64, 168), "path-traced in Blender,", font=mono, fill=(165, 180, 222, 255))
d.text((64, 198), "built from code, all of it true", font=mono, fill=(165, 180, 222, 255))

def callout(key, lines, tx, ty, align, via=None):
    ax, ay = A[key]
    f = cav(46); lh = 46
    widths = [d.textlength(s, font=f) for s in lines]
    if align == "right": ex, ey = tx + 14, ty + lh * len(lines) / 2 + 4
    elif align == "left": ex, ey = tx - 14, ty + lh * len(lines) / 2 + 4
    else: ex, ey = tx, ty + lh * len(lines) + 10
    pts = [(ex, ey)] + ([via] if via else []) + [(ax, ay)]
    d.line(pts, fill=LINE, width=3, joint="curve")
    d.ellipse([ax - 8, ay - 8, ax + 8, ay + 8], fill=(20, 22, 48, 230)); d.ellipse([ax - 5, ay - 5, ax + 5, ay + 5], fill=GOLD)
    for i, (s, w) in enumerate(zip(lines, widths)):
        x = tx - w if align == "right" else (tx if align == "left" else tx - w / 2)
        d.text((x, ty + i * lh), s, font=f, fill=INK)

callout("polaroids", ["me, three moods", "(lightly filtered)"], 318, 318, "right", via=(420, 362))
callout("monitor", ["my real code:", "it draws today's sky"], 318, 476, "right", via=(420, 522))
callout("laptop", ["2,122 chess games,", "one galaxy"], 318, 640, "right", via=(420, 686))
callout("flask", ["Flask. literally."], 640, 26, "top", via=(700, 300))
callout("zodiac", ["12 signs, 30° each"], 1190, 118, "left", via=(1120, 146))
callout("python", ["Python.", "also literally."], 1500, 560, "left", via=(1400, 606))
callout("saturn", ["planet lamp", "(obviously)"], 1500, 760, "left", via=(1440, 806))
callout("chess", ["the board anyone can", "play on my profile"], 1120, 1068, "left", via=(1050, 1114))
d.text((64, 1150), "Blender 4.2 · Cycles · 128 samples · 1800×1200 · scripts/room/scene.py", font=ImageFont.truetype(MONO, 19), fill=(120, 134, 176, 255))
out = canvas.convert("RGB")
out.save("sushis-room.png"); out.save("sushis-room.jpg", quality=90, optimize=True, progressive=True)
print("ok")
