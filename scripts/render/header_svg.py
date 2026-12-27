"""Puts the path-traced header parts together as one moving picture that stays small and sharp.

    python scripts/render/header_svg.py <folder with the parts>      # -> assets/sushir.svg, assets/sushir-phone.svg

The folder holds wheel, back, front, name and worlds (from header.py), sky_wide and sky_tall (the galaxy from the chess game)
and cut (the portrait on a clear background). The wheel turns, four planets go round on the gold rings, passing in front and
behind. Everything stands still for people who ask their computer for less motion.
"""
import base64
import io
import math
import random
import sys
from pathlib import Path

import numpy as np
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont
from PIL import Image, ImageFilter

HERE = Path(__file__).resolve().parent
SRC, OUT = Path(sys.argv[1]), HERE.parents[1] / "assets"
RINGS = [(3.92, (50, 0, 22)), (4.12, (55, 0, -50)), (4.02, (52, 0, 86))]          # the same rings as in header.py
VIEW, HOLE = 8.6, 1.80
FONTS = {k: TTFont(HERE / "fonts" / f"Inter-{k}.ttf") for k in ("ExtraBold", "SemiBold")}


def pack(im, quality=86, kind="WEBP"):
    b = io.BytesIO()
    im.save(b, kind, quality=quality, **({"method": 6, "alpha_quality": 90} if kind == "WEBP" else {"optimize": True, "progressive": True}))
    return f"data:image/{kind.lower()};base64," + base64.b64encode(b.getvalue()).decode()


def words(s, x, y, size, fill, font="ExtraBold", anchor="start"):
    """Text as outlines, so it looks the same on every machine. Returns the drawing and its width."""
    f = FONTS[font]
    cmap, glyphs, hmtx, k = f.getBestCmap(), f.getGlyphSet(), f["hmtx"], size / f["head"].unitsPerEm
    width = sum(hmtx[cmap[ord(c)]][0] for c in s) * k
    pen, at = SVGPathPen(glyphs, ntos=lambda v: f"{v:.1f}".rstrip("0").rstrip(".")), x - (width / 2 if anchor == "middle" else 0)
    for c in s:
        g = cmap[ord(c)]
        glyphs[g].draw(TransformPen(pen, (k, 0, 0, -k, at, y)))
        at += hmtx[g][0] * k
    return f'<path d="{pen.getCommands()}" fill="{fill}"/>', width


def ring_point(i, t):
    R, tilt = RINGS[i]
    x, y, z = (math.radians(a) for a in tilt)
    p = np.array([R * math.cos(t), R * math.sin(t), 0])
    rx = np.array([[1, 0, 0], [0, math.cos(x), -math.sin(x)], [0, math.sin(x), math.cos(x)]])
    rz = np.array([[math.cos(z), -math.sin(z), 0], [math.sin(z), math.cos(z), 0], [0, 0, 1]])
    return rz @ rx @ p


def sheen(px=640):
    """Two soft wedges of light that stay still while the wheel turns under them, as they would on real metal."""
    y, x = np.mgrid[0:px, 0:px] / px * 2 - 1
    r, a = np.hypot(x, y), np.arctan2(-y, x)
    lobe = lambda at, w: np.exp(-(np.abs(np.angle(np.exp(1j * (a - math.radians(at))))) / math.radians(w)) ** 2)
    k = .34 * lobe(128, 20) + .22 * lobe(-46, 24) + .10 * lobe(20, 12)
    k = k * np.clip((r - .52) / .02, 0, 1) * np.clip((.985 - r) / .02, 0, 1)
    im = np.dstack([np.full_like(k, 255), np.full_like(k, 246), np.full_like(k, 226), k * 255]).astype(np.uint8)
    return Image.fromarray(im, "RGBA")


def portrait():
    """The cut-out with its stray corners cleaned. Nothing about the face changes."""
    im = Image.open(SRC / "cut.png").convert("RGBA")
    a = np.array(im).astype(np.float32)
    yy, xx = np.mgrid[0:a.shape[0], 0:a.shape[1]]
    edge = np.interp(yy[:, 0], [0, 235, 262, 300, 335, 352, 375, 398, 412, 430, 455, 540], [470, 470, 452, 424, 396, 384, 384, 404, 432, 466, 484, 488])
    keep = np.clip((edge[:, None] - xx) / 3 + .5, 0, 1)
    keep *= 1 - ((yy < 353) & (yy > 318) & (xx < 256))
    a[..., 3] *= keep
    return Image.fromarray(a.astype(np.uint8), "RGBA").crop((30, 30, 500, 540))                     # its corner sits at (30, 30)


def build(name, W, H, cx, cy, u, sky, text_block, scrim, seed):
    wheel = Image.open(SRC / "wheel.png").convert("RGBA").resize((900, 900), Image.LANCZOS)
    back, front = (Image.open(SRC / f"{n}.png").convert("RGBA").resize((900, 900), Image.LANCZOS) for n in ("back", "front"))
    worlds, man = Image.open(SRC / "worlds.png").convert("RGBA"), portrait()
    S, q = VIEW * u, worlds.height
    place = f'x="{cx - S / 2:.1f}" y="{cy - S / 2:.1f}" width="{S:.1f}" height="{S:.1f}"'
    hole, k = HOLE * u, HOLE * u / 174 * .80
    px, py = cx - 350 * k + 30 * k, cy + hole + 4 - 540 * k + 30 * k
    pw, ph = man.width * k, man.height * k
    shade = Image.new("RGBA", man.size, (4, 5, 20, 0))
    shade.putalpha(man.getchannel("A").filter(ImageFilter.GaussianBlur(11)))

    css, front_p, back_p = [], [], []
    N = 48
    for i, (ring, size, sec, start) in enumerate([(0, 62, 38, .16), (1, 54, 46, .62), (2, 66, 54, .30), (1, 84, 46, .10)]):
        zero = next(t for t in np.linspace(0, math.tau, 2881) if ring_point(ring, t)[2] >= 0 and ring_point(ring, t - .003)[2] < 0)
        at = [ring_point(ring, zero + math.tau * j / N) for j in range(N + 1)]
        steps = "".join(f"{100 * j / N:.2f}%{{transform:translate({cx + u * p[0]:.1f}px,{cy - u * p[1]:.1f}px)}}" for j, p in enumerate(at))
        css.append(f"@keyframes o{i}{{{steps}}}.o{i}{{animation:o{i} {sec}s linear -{sec * start:.1f}s infinite;transform:translate({cx + u * at[int(N * start)][0]:.1f}px,{cy - u * at[int(N * start)][1]:.1f}px)}}")
        css.append(f".f{i}{{animation:near {sec}s step-end -{sec * start:.1f}s infinite;opacity:{int(start < .5)}}}.b{i}{{animation:far {sec}s step-end -{sec * start:.1f}s infinite;opacity:{int(start >= .5)}}}")
        spr = f'<image href="#" width="{size}" height="{size}" x="{-size / 2}" y="{-size / 2}"/>'.replace('"#"', f'"{pack(worlds.crop((i * q, 0, (i + 1) * q, q)).resize((size * 2, size * 2), Image.LANCZOS), 88)}"')
        css.append("")
        front_p.append((i, spr))
        back_p.append(i)
    defs = "".join(f'<g id="w{i}">{s}</g>' for i, s in front_p)
    rnd = random.Random(seed)
    twinkle = []
    for j in range(14):
        x, y = rnd.uniform(30, W - 30), rnd.uniform(24, H - 24)
        if math.hypot(x - cx, y - cy) < 4.3 * u or (x > 850 and 80 < y < 720) or (W < 1000 and y > 780):
            continue
        r = rnd.uniform(5, 11)
        twinkle.append(f'<path d="M0-{r:.1f}Q.9-.9 {r:.1f} 0 .9.9 0 {r:.1f}-.9.9-{r:.1f} 0-.9-.9 0-{r:.1f}Z" transform="translate({x:.0f} {y:.0f})" fill="#fff6dd" style="animation:tw {rnd.uniform(6, 11):.1f}s ease-in-out -{rnd.uniform(0, 9):.1f}s infinite"/>')
    svg = f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}" role="img" aria-label="{ALT}">
<title>{ALT}</title>
<style>@keyframes spin{{to{{transform:rotate(-360deg)}}}}.spin{{animation:spin 260s linear infinite;transform-origin:{cx}px {cy}px}}
@keyframes near{{0%{{opacity:1}}50%,100%{{opacity:0}}}}@keyframes far{{0%{{opacity:0}}50%,100%{{opacity:1}}}}@keyframes tw{{0%,100%{{opacity:.15}}50%{{opacity:.95}}}}
{"".join(css)}@media (prefers-reduced-motion:reduce){{*{{animation:none!important}}}}</style>
<defs>{defs}<clipPath id="card"><rect width="{W}" height="{H}" rx="28"/></clipPath>
<clipPath id="opening"><path d="M{cx - hole:.1f} 0H{cx + hole:.1f}V{cy}A{hole:.1f} {hole:.1f} 0 0 1 {cx - hole:.1f} {cy}Z"/></clipPath>
<radialGradient id="deep"><stop offset="0" stop-color="#5a4ab8" stop-opacity=".30"/><stop offset=".62" stop-color="#1c1a5c" stop-opacity=".55"/><stop offset="1" stop-color="#050720" stop-opacity=".92"/></radialGradient>
<radialGradient id="under"><stop offset=".74" stop-color="#02030f" stop-opacity=".85"/><stop offset="1" stop-color="#02030f" stop-opacity="0"/></radialGradient>
{scrim}</defs>
<g clip-path="url(#card)"><image href="{pack(sky, 84, "JPEG")}" width="{W}" height="{H}" preserveAspectRatio="xMidYMid slice"/>
<rect width="{W}" height="{H}" fill="url(#scrim)"/>{"".join(twinkle)}
<image href="{pack(back, 82)}" {place}/>{"".join(f'<g class="b{i}"><use href="#w{i}" class="o{i}"/></g>' for i in back_p)}
<circle cx="{cx}" cy="{cy}" r="{3.75 * u:.1f}" fill="url(#under)"/><circle cx="{cx}" cy="{cy}" r="{hole + 3:.1f}" fill="url(#deep)"/>
<g class="spin"><image href="{pack(wheel, 88)}" {place}/></g>
<image href="{pack(sheen(), 80)}" x="{cx - 3.40 * u:.1f}" y="{cy - 3.40 * u:.1f}" width="{6.80 * u:.1f}" height="{6.80 * u:.1f}"/>
<g clip-path="url(#opening)"><image href="{pack(shade, 50)}" x="{px + 5:.1f}" y="{py + 8:.1f}" width="{pw:.1f}" height="{ph:.1f}" opacity=".75"/><image href="{pack(man, 92)}" x="{px:.1f}" y="{py:.1f}" width="{pw:.1f}" height="{ph:.1f}"/></g>
<image href="{pack(front, 86)}" {place}/>{"".join(f'<g class="f{i}"><use href="#w{i}" class="o{i}"/></g>' for i in back_p)}
{text_block}</g><rect x="2" y="2" width="{W - 4}" height="{H - 4}" rx="26" fill="none" stroke="#f0b04a" stroke-width="4"/></svg>'''
    (OUT / name).write_text(svg, encoding="utf-8")
    print(name, len(svg) // 1024, "KB")


ALT = "Sushir. My portrait in the middle of a turning gold wheel with the twelve zodiac signs and their constellations, small planets going round it on gold rings, a galaxy behind. I build APIs that behave and skies that actually move. Open to work."
NAME = Image.open(SRC / "name.png").convert("RGBA")
NAME = NAME.crop(NAME.getchannel("A").point(lambda a: 255 if a > 6 else 0).getbbox())
_a = np.array(NAME).astype(np.float32)
_a[..., :3] = np.clip(_a[..., :3] * (1.03, 1.05, .74), 0, 255)                                      # a yellower gold
NAME = Image.fromarray(_a.astype(np.uint8), "RGBA")
LINES = ("I build APIs that behave", "and skies that actually move.")


def pill(x, y, h, size, anchor="start"):
    p, w = words("Open to work", 0, 0, size, "#04231a")
    side = h * .55
    x0 = x - (w / 2 + side if anchor == "middle" else 0)
    return f'<rect x="{x0:.1f}" y="{y}" width="{w + 2 * side:.1f}" height="{h}" rx="{h / 2}" fill="#3df0a4"/>' + words("Open to work", x0 + side, y + h / 2 + size * .36, size, "#04231a")[0], w + 2 * side


def wide():
    x, w = 884, 748
    nh = NAME.height * w / NAME.width
    size = 46 * w / words(LINES[1], 0, 0, 46, "")[1]
    top, py = 118, 598
    p, pw = pill(x, py, 78, 40)
    block = (f'<image href="{pack(NAME.resize((1496, round(NAME.height * 1496 / NAME.width)), Image.LANCZOS), 90)}" x="{x}" y="{top}" width="{w}" height="{nh:.1f}"/>'
             + words(LINES[0], x, top + nh + 98, size, "#ffffff")[0] + words(LINES[1], x, top + nh + 98 + size * 1.36, size, "#ffffff")[0]
             + words("Python  ·  APIs  ·  real-time 3D  ·  chess", x, top + nh + 98 + size * 1.36 + 78, 35, "#ffd27a", "SemiBold")[0] + p + words("API fixes from $40", x + pw + 28, py + 39 + 13, 36, "#ffffff", "SemiBold")[0])
    scrim = '<linearGradient id="scrim"><stop offset=".44" stop-color="#04061a" stop-opacity="0"/><stop offset=".60" stop-color="#04061a" stop-opacity=".74"/><stop offset="1" stop-color="#04061a" stop-opacity=".66"/></linearGradient>'
    build("sushir.svg", 1692, 820, 470, 410, 96.5, Image.open(SRC / "sky_wide.png").convert("RGB"), block, scrim, 7)


def tall():
    W, H, cx, w = 780, 1330, 390, 690
    nh = NAME.height * w / NAME.width
    y = 806
    p, _ = pill(cx, 1216, 84, 44, "middle")
    three = (LINES[0], "and skies that", "actually move.")
    size = 50 * w / words(LINES[0], 0, 0, 50, "")[1]
    block = (f'<image href="{pack(NAME.resize((1100, round(NAME.height * 1100 / NAME.width)), Image.LANCZOS), 90)}" x="{cx - w / 2}" y="{y}" width="{w}" height="{nh:.1f}"/>'
             + "".join(words(t, cx, y + nh + 82 + i * size * 1.28, size, "#ffffff", anchor="middle")[0] for i, t in enumerate(three)) + p)
    scrim = '<linearGradient id="scrim" x2="0" y2="1"><stop offset=".52" stop-color="#04061a" stop-opacity="0"/><stop offset=".68" stop-color="#04061a" stop-opacity=".78"/><stop offset="1" stop-color="#04061a" stop-opacity=".82"/></linearGradient>'
    build("sushir-phone.svg", W, H, cx, 396, 93.5, Image.open(SRC / "sky_tall.png").convert("RGB").resize((W, round(1350 * W / 1080))), block, scrim, 11)


if __name__ == "__main__":
    wide()
    tall()
