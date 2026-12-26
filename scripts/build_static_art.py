#!/usr/bin/env python3
"""Draw the cards that do not change daily: assets/about.svg, aspects.svg and mortar.svg (each with a tall
version for phones, …-phone.svg) and skills.svg.

Run by hand after editing:  python scripts/build_static_art.py

Every picture is computed, not sketched: the orbit moves by Kepler's equation, the ball is a real geodesic
sphere, the knight's tour is searched for and checked, and the shells fly true parabolas in real time order.
Headings are Cinzel (SIL Open Font License) turned into outlines, so they look the same on every device.
Needs fontTools; the font is fetched once into ~/.cache/profile-fonts.
"""
import math
import os
import random
import sys
import urllib.request

from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

from svgkit import C, SANS, card_close, card_open, stars, text

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FONT_URL = "https://raw.githubusercontent.com/google/fonts/main/ofl/cinzel/Cinzel%5Bwght%5D.ttf"
ASPECT = [  # angle, name, what it looks like, colour
    (30, "Semisextile", "next-door neighbours", "#a58aff"), (60, "Sextile", "two hexagons", "#5fb4ff"),
    (90, "Square", "three squares", "#ff7a62"), (120, "Trine", "four triangles", "#3fe8b2"),
    (150, "Quincunx", "one twelve-point star", "#ff7ab6"), (180, "Opposition", "six straight lines", "#ffc55c"),
]


# ---------- small tools ----------
def cinzel(folder=os.path.expanduser("~/.cache/profile-fonts")):
    path = os.path.join(folder, "Cinzel.ttf")
    if not os.path.exists(path):
        os.makedirs(folder, exist_ok=True)
        urllib.request.urlretrieve(FONT_URL, path)
    return instancer.instantiateVariableFont(TTFont(path), {"wght": 700})


def heading(x, y, s, size, fill, anchor="start"):
    glyphs, names, k = FONT.getGlyphSet(), FONT.getBestCmap(), size / FONT["head"].unitsPerEm
    run, at = [], 0
    for ch in s:
        g = glyphs[names[ord(ch)]]
        pen = SVGPathPen(glyphs, lambda v: f"{v:.0f}")
        g.draw(pen)
        if pen.getCommands():
            run.append(f'<path transform="translate({at})" d="{pen.getCommands()}"/>')
        at += g.width
    x -= at * k * {"start": 0, "middle": .5, "end": 1}[anchor]
    return f'<g transform="translate({x:.1f} {y:.1f}) scale({k:.5f} {-k:.5f})" fill="{fill}">{"".join(run)}</g>'


def moving(points, dur, body, begin=0.0):
    """Send `body` through `points`, which are spaced equally in time (not in distance)."""
    walked = [0.0]
    for (x0, y0), (x1, y1) in zip(points, points[1:]):
        walked.append(walked[-1] + math.hypot(x1 - x0, y1 - y0))
    d = "M" + "L".join(f"{x:.1f} {y:.1f}" for x, y in points)
    keys = ";".join(f"{w / walked[-1]:.4f}" for w in walked)
    times = ";".join(f"{i / (len(points) - 1):.4f}" for i in range(len(points)))
    return (f'<g>{body}<animateMotion path="{d}" dur="{dur}s" begin="{begin}s" repeatCount="indefinite" '
            f'calcMode="linear" keyPoints="{keys}" keyTimes="{times}"/></g>')


def lines(x, y, rows, size, fill, lead=1.42, weight=400, family=SANS, anchor="start"):
    return "".join(text(x, y + i * size * lead, r, size, fill, family, weight, anchor) for i, r in enumerate(rows))


# ---------- the four pictures on the about card; each fills a w × h box ----------
def draw_api(w, h):
    """A request goes out, an answer comes back."""
    x0, x1, y = w * .17, w * .83, h * .52
    up, down = h * .26, h * .26
    out = [f'<path d="M{x0} {y}Q{w / 2} {y - 2 * up} {x1} {y}" fill="none" stroke="{C["gold"]}" stroke-width="3" stroke-dasharray="2 9" stroke-linecap="round"/>',
           f'<path d="M{x1} {y}Q{w / 2} {y + 2 * down} {x0} {y}" fill="none" stroke="{C["mint"]}" stroke-width="3" stroke-dasharray="2 9" stroke-linecap="round"/>',
           text(w / 2, y - up - 14, "ask", 22, C["gold"], SANS, 600, "middle"), text(w / 2, y + down + 32, "answer", 22, C["mint"], SANS, 600, "middle")]
    for x, name in ((x0, "app"), (x1, "API")):
        out.append(f'<rect x="{x - 36}" y="{y - 30}" width="72" height="60" rx="14" fill="#101a44" stroke="{C["ink"]}" stroke-opacity=".55" stroke-width="2"/>')
        out.append(text(x, y + 8, name, 22, C["ink"], SANS, 600, "middle"))
    q = lambda t, s: (x0 + (x1 - x0) * t, y - s * 4 * up * t * (1 - t))
    go = [q(i / 16, 1) for i in range(17)] + [q(1 - i / 16, -1) for i in range(1, 17)]
    out.append(moving(go, 3.6, f'<circle r="8" fill="#fffaf0"/>'))
    return "".join(out)


def draw_orbit(w, h):
    """Twelve wedges of equal area on a stretched orbit; the planet spends the same time in each."""
    e, a = .6, w * .43
    b = a * math.sqrt(1 - e * e)
    k = min(1, h * .44 / b)
    a, b = a * k, b * k
    cx, cy, sx = w / 2, h / 2, w / 2 + a * e

    def at(share):
        m = 2 * math.pi * share
        big = m + e * math.sin(m)
        for _ in range(30):
            big -= (big - e * math.sin(big) - m) / (1 - e * math.cos(big))
        return cx + a * math.cos(big), cy - b * math.sin(big)
    out, n = [], 12
    for i in range(n):
        arc = [at((i + j / 10) / n) for j in range(11)]
        out.append(f'<path d="M{sx:.1f} {cy:.1f}L' + "L".join(f"{x:.1f} {y:.1f}" for x, y in arc)
                   + f'Z" fill="{C["sky"]}" fill-opacity="{.30 if i % 2 else .08}"/>')
    out.append(f'<ellipse cx="{cx}" cy="{cy}" rx="{a:.1f}" ry="{b:.1f}" fill="none" stroke="{C["sky"]}" stroke-width="2.5"/>')
    out.append(f'<circle cx="{sx:.1f}" cy="{cy}" r="26" fill="{C["gold"]}" fill-opacity=".22"/><circle cx="{sx:.1f}" cy="{cy}" r="13" fill="{C["gold"]}"/>')
    out.append(moving([at(i / 72) for i in range(73)], 9, '<circle r="8" fill="#fffaf0"/>'))
    return "".join(out)


def draw_ball(w, h):
    """An icosahedron split twice: 320 flat triangles. Left half as wire, right half lit."""
    g = (1 + 5 ** .5) / 2
    pts = [(s * 1, t * g, 0) for s in (-1, 1) for t in (-1, 1)] + [(0, s * 1, t * g) for s in (-1, 1) for t in (-1, 1)] + [(t * g, 0, s * 1) for s in (-1, 1) for t in (-1, 1)]
    unit = lambda v: tuple(c / math.sqrt(sum(k * k for k in v)) for c in v)
    pts = [unit(p) for p in pts]
    d2 = lambda p, q: sum((i - j) ** 2 for i, j in zip(p, q))
    edge = min(d2(pts[0], q) for q in pts[1:]) * 1.01
    tri = [(p, q, r) for i, p in enumerate(pts) for j, q in enumerate(pts[i + 1:], i + 1) for r in pts[j + 1:]
           if d2(p, q) < edge and d2(q, r) < edge and d2(p, r) < edge]
    for _ in range(2):
        half = lambda p, q: unit(tuple((i + j) / 2 for i, j in zip(p, q)))
        tri = [t for p, q, r in tri for t in ((p, half(p, q), half(p, r)), (q, half(q, r), half(p, q)), (r, half(p, r), half(q, r)), (half(p, q), half(q, r), half(p, r)))]
    assert len(tri) == 320
    ca, sa, cb, sb = math.cos(.41), math.sin(.41), math.cos(.35), math.sin(.35)      # tilt 23.4 degrees, then nod
    turn = lambda v: (lambda x, y, z: (x, y * cb - z * sb, y * sb + z * cb))(v[0] * ca - v[1] * sa, v[0] * sa + v[1] * ca, v[2])
    R, cx, cy, light = min(w, h) * .44, w / 2, h / 2, unit((.55, .62, .62))
    out = [f'<circle cx="{cx}" cy="{cy}" r="{R * 1.12:.1f}" fill="{C["mint"]}" fill-opacity=".06"/>']
    for t in tri:
        p = [turn(v) for v in t]
        n = unit(tuple(sum(v[i] for v in p) for i in range(3)))
        if n[2] <= 0:
            continue
        d = "M" + "L".join(f"{cx + v[0] * R:.1f} {cy - v[1] * R:.1f}" for v in p) + "Z"
        if n[0] < 0:
            out.append(f'<path d="{d}" fill="none" stroke="{C["mint"]}" stroke-opacity=".6" stroke-width="1.4" stroke-linejoin="round"/>')
        else:
            lit = max(0, sum(i * j for i, j in zip(n, light)))
            shine = lit ** 14 * .55
            mix = [min(255, int(c * (.13 + .87 * lit) + 255 * shine)) for c in (94, 240, 200)]
            col = "#%02x%02x%02x" % tuple(mix)
            out.append(f'<path d="{d}" fill="{col}" stroke="{col}" stroke-width=".6"/>')
    return "".join(out)


def knights_tour(n=8):
    """A closed tour: 64 squares, each once, ending a knight's move from the start. Walk to the square with the
    fewest exits until stuck, then flip the tail of the path until its two ends meet."""
    squares = [(x, y) for x in range(n) for y in range(n)]
    near = {c: [q for q in squares if {abs(c[0] - q[0]), abs(c[1] - q[1])} == {1, 2}] for c in squares}
    for seed in range(200):
        rnd, path = random.Random(seed), [(0, 0)]
        while True:
            left = [q for q in near[path[-1]] if q not in path]
            if not left:
                break
            path.append(min(left, key=lambda q: (sum(k not in path for k in near[q]), rnd.random())))
        for _ in range(4000 if len(path) == n * n else 0):
            if path[0] in near[path[-1]]:
                return path
            i = path.index(rnd.choice(near[path[-1]]))
            path[i + 1:] = path[:i:-1]
    raise RuntimeError("no closed tour found")


def draw_knight(w, h):
    s = min(w, h) * .92 / 8
    x0, y0 = w / 2 - 4 * s, h / 2 - 4 * s
    out = [f'<rect x="{x0 + (i % 8) * s:.1f}" y="{y0 + (i // 8) * s:.1f}" width="{s:.1f}" height="{s:.1f}" fill="{"#1d2a62" if (i + i // 8) % 2 else "#101a44"}"/>' for i in range(64)]
    tour = knights_tour()
    assert len(set(tour)) == 64
    at = [(x0 + (x + .5) * s, y0 + (y + .5) * s) for x, y in tour + tour[:1]]
    out.append('<path d="M' + "L".join(f"{x:.1f} {y:.1f}" for x, y in at) + f'" fill="none" stroke="{C["coral"]}" stroke-width="2.4" stroke-linejoin="round" stroke-opacity=".9"/>')
    out.append(moving(at, 26, '<circle r="8" fill="#fffaf0"/>'))
    return "".join(out)


ABOUT = [  # title, plain lines for the wide card, the same for the phone card, facts, colour, picture
    ("I fix APIs", ["An API is how two programs", "talk. When they stop talking,", "I find out why."], ["An API is how two programs talk.", "When they stop talking, I find", "out why."],
     ["Python, Flask, REST, pytest"], C["gold"], draw_api),
    ("I place planets", ["Planets speed up near the", "Sun: equal slices, equal time.", "Solve that, find Saturn."], ["Planets speed up near the Sun:", "equal slices, equal time. Solve", "that and you can find Saturn."],
     ["Sun to 0.006°, Moon to 0.028°"], C["sky"], draw_orbit),
    ("I draw in 3D", ["This ball is 320 flat triangles.", "Everything else you see on it", "is light."], ["This ball is 320 flat triangles.", "Everything else you see on it", "is light."],
     ["three.js, WebGL2, GLSL"], C["mint"], draw_ball),
    ("I play chess", ["A knight can visit all 64", "squares once and get home.", "Mine usually gets taken."], ["A knight can visit all 64 squares", "once and get home. Mine usually", "gets taken."],
     ["2,000+ games, 76% accuracy"], C["coral"], draw_knight),
]


def about(phone):
    W, H = (720, 1330) if phone else (1280, 560)
    desc = " ".join(f"{t}: {' '.join(b)} {f[0]}." for t, _, b, f, _, _ in ABOUT)
    s = [card_open(W, H, "What I do, in four pictures", desc, radius=24)]
    s.append(stars(W, H, 110, 5, 1.2, (lambda x, y: x > 270 or y > 1240) if phone else (lambda x, y: y > 286)))
    for i, (title, wide, tall, facts, col, pic) in enumerate(ABOUT):
        if phone:
            x, y, w, h = 34, 34 + i * 312, 232, 250
            s.append(f'<g transform="translate({x} {y})">{pic(w, h)}</g>')
            s.append(heading(292, y + 48, title, 38, col))
            s.append(lines(292, y + 98, tall, 26, C["ink"], 1.34))
            s.append(lines(292, y + 98 + 26 * 1.34 * 3 + 12, facts, 24, C["muted"]))
            if i:
                s.append(f'<line x1="34" x2="{W - 34}" y1="{y - 32}" y2="{y - 32}" stroke="{C["line"]}"/>')
        else:
            x, w, h = 44 + i * 304, 280, 240
            s.append(f'<g transform="translate({x} 34)">{pic(w, h)}</g>')
            s.append(heading(x + 4, 334, title, 32, col))
            s.append(lines(x + 4, 374, wide, 20.5, C["ink"], 1.45))
            s.append(lines(x + 4, 374 + 20.5 * 1.45 * 3 + 8, facts, 19, C["muted"]))
    if not phone:
        s.append(f'<line x1="44" x2="{W - 44}" y1="502" y2="502" stroke="{C["line"]}"/>')
        s.append(text(48, 537, "Open to junior, contract and project work.", 20.5, C["ink"]))
        s.append(text(W - 48, 537, "Small Flask or API fixes from $40, scope agreed first.", 20.5, C["mint"], SANS, 600, "end"))
    else:
        s.append(f'<line x1="34" x2="{W - 34}" y1="1254" y2="1254" stroke="{C["line"]}"/>')
        s.append(text(W / 2, 1298, "Open to junior, contract and project work. Fixes from $40.", 23, C["mint"], SANS, 600, "middle"))
    s.append(card_close(W, H, 24))
    return "\n".join(s)


# ---------- the six aspects ----------
def wheel(cx, cy, r, step, col):
    P = [(cx - r * math.cos(math.radians(30 * i)), cy + r * math.sin(math.radians(30 * i))) for i in range(12)]
    pairs = {tuple(sorted((i, (i + step) % 12))) for i in range(12)}
    out = [f'<circle cx="{cx}" cy="{cy}" r="{r}" fill="none" stroke="{C["ink"]}" stroke-opacity=".22" stroke-width="1.5"/>']
    for i, j in sorted(pairs):
        out.append(f'<line x1="{P[i][0]:.1f}" y1="{P[i][1]:.1f}" x2="{P[j][0]:.1f}" y2="{P[j][1]:.1f}" stroke="{col}" stroke-width="2.6" stroke-linecap="round"/>')
    out += [f'<circle cx="{x:.1f}" cy="{y:.1f}" r="5.2" fill="#fffaf0"/>' for x, y in P]
    return "".join(out), len(pairs)


def aspects(phone):
    W, H = (720, 1500) if phone else (1280, 470)
    s = [card_open(W, H, "The six aspects, one wheel each",
                   "; ".join(f"{a} degrees, {n.lower()}: {w}" for a, n, w, _ in ASPECT), radius=24), stars(W, H, 110, 9, 1.1, (lambda x, y: y > H - 90 or y % 462 > 290) if phone else (lambda x, y: y > 230))]
    total = 0
    for i, (a, name, shape, col) in enumerate(ASPECT):
        if phone:
            cx, cy, r = 190 + (i % 2) * 340, 168 + (i // 2) * 462, 118
        else:
            cx, cy, r = 118 + i * 208.8, 142, 88
        pic, n = wheel(cx, cy, r, a // 30, col)
        total += n
        s.append(pic)
        t = 1.36 if phone else 1
        y = cy + r + 46 * t
        s.append(heading(cx, y, f"{a}°", 30 * t, col, "middle"))
        s.append(text(cx, y + 31 * t, name, 21 * (1.24 if phone else 1), C["ink"], SANS, 600, "middle"))
        s.append(text(cx, y + 58 * t, shape, 19 * (1.3 if phone else 1), C["muted"], SANS, 400, "middle"))
        s.append(text(cx, y + 84 * t, f"{n} lines", 19 * (1.3 if phone else 1), C["muted"], SANS, 400, "middle"))
    assert total == 66
    y = H - 34
    if phone:
        s.append(text(W / 2, y, "12 + 12 + 12 + 12 + 12 + 6 = 66 lines", 27, C["gold"], SANS, 600, "middle"))
    else:
        s.append(f'<line x1="44" x2="{W - 44}" y1="{H - 74}" y2="{H - 74}" stroke="{C["line"]}"/>')
        s.append(text(W / 2, y, "12 signs, 30° apart. Join every pair: 12 + 12 + 12 + 12 + 12 + 6 = 66 lines, and only six different lengths.", 21, C["gold"], SANS, 600, "middle"))
    s.append(card_close(W, H, 24))
    return "\n".join(s)


# ---------- a mortar: aim higher, land closer ----------
SHOTS = [(45, C["gold"]), (60, C["mint"]), (75, C["sky"]), (85, C["coral"])]


def mortar(phone):
    W, H = (720, 720) if phone else (1280, 640)
    left, ground, full = (58, 560, 600) if phone else (86, 534, 1040)          # `full` = range at 45 degrees
    F = 1.3 if phone else 1
    s = [card_open(W, H, "Aim higher, land closer",
                   "Four shells leave a mortar at the same speed. At 45 degrees the shell goes farthest. At 60 degrees it covers 87 percent of that, "
                   "at 75 degrees half, at 85 degrees 17 percent. The steeper the shot, the longer it stays in the air.", radius=24), stars(W, H, 130, 21, 1.2, lambda x, y: y > ground - 8 or (y < 190 and x > W * .36))]
    s.append(f'<rect x="0" y="{ground}" width="{W}" height="{H - ground}" fill="#0b1f22"/><line x1="0" x2="{W}" y1="{ground}" y2="{ground}" stroke="{C["mint"]}" stroke-opacity=".5" stroke-width="2"/>')
    longest = 2 * math.sin(math.radians(85))                                   # flight times in units of speed / g
    for a, col in SHOTS:
        th = math.radians(a)
        R, T = math.sin(2 * th), 2 * math.sin(th)
        at = lambda t: (left + full * math.cos(th) * t, ground - full * (math.sin(th) * t - t * t / 2))
        pts = [at(T * i / 40) for i in range(41)]
        s.append('<path d="M' + "L".join(f"{x:.1f} {y:.1f}" for x, y in pts) + f'" fill="none" stroke="{col}" stroke-width="3" stroke-opacity=".85"/>')
        # all four leave together; each waits on the ground until the slowest is down
        n = 60
        s.append(moving([at(min(T, longest * 1.12 * i / n)) for i in range(n + 1)], 6, f'<circle r="9" fill="#fffaf0" stroke="{col}" stroke-width="4"/>'))
        x = left + full * R
        s.append(f'<line x1="{x:.1f}" x2="{x:.1f}" y1="{ground}" y2="{ground + 12}" stroke="{col}" stroke-width="3"/>')
        anchor, dx = ("end", 10) if a == 45 else ("middle", 0)
        if a == 60:
            anchor, dx = "end", -26 if phone else 0
        s.append(heading(x + dx, ground + 40 * F, f"{a}°", 27 * F, col, anchor))
        s.append(text(x + dx, ground + 68 * F, "farthest" if a == 45 and not phone else f"{R * 100:.0f}%", 20 * F, C["ink"], SANS, 500, anchor))
    tx, ty = (W - 34, 56) if phone else (W - 48, 62)
    s.append(heading(tx, ty, "Aim higher, land closer", 34 * (1.08 if phone else 1), C["ink"], "end"))
    s.append(text(tx, ty + 38 * F, "range = speed² × sin(2 × angle) ÷ gravity", 21 * (1.16 if phone else 1), C["gold"], SANS, 500, "end"))
    if not phone:
        s.append(text(tx, ty + 72, "Same shell, same push. Fired together, the closest one lands last.", 20, C["muted"], SANS, 400, "end"))
    s.append(f'<g transform="translate({left} {ground}) rotate(-72)"><rect x="-6" y="-9" width="52" height="18" rx="5" fill="{C["muted"]}"/></g>')
    s.append(card_close(W, H, 24))
    return "\n".join(s)


# ---------- what I know ----------
SKY = [
    ("The Backend", "Python does the boring parts reliably.", C["gold"], (60, 230, 560, 250), [
        ("Python", 11, .08, .45), ("Flask", 9, .32, .18), ("REST / JSON", 8, .58, .40), ("pytest", 7, .80, .14),
        ("Gunicorn", 5, .62, .86), ("Docker", 5, .30, .80)], [(0, 1), (1, 2), (2, 3), (2, 4), (4, 5), (5, 0)]),
    ("The Renderer", "Pixels with physics behind them.", C["mint"], (680, 230, 540, 250), [
        ("three.js", 11, .06, .34), ("WebGL2", 9, .34, .64), ("GLSL", 8, .56, .16), ("JavaScript", 9, .92, .40),
        ("HDR bloom", 6, .62, .92), ("HTML / CSS", 7, .14, .92)], [(0, 1), (1, 2), (2, 3), (1, 4), (4, 3), (1, 5)]),
    ("The Automaton", "Robots that check my work.", C["sky"], (60, 560, 560, 220), [
        ("GitHub Actions", 9, .10, .30), ("Playwright", 8, .42, .14), ("CI checks", 6, .70, .38),
        ("AI / MCP APIs", 8, .40, .78), ("CodeQL", 5, .90, .80)], [(0, 1), (1, 2), (2, 4), (0, 3), (3, 2)]),
    ("The Astrolabe", "Planets to the arcminute.", C["coral"], (680, 560, 540, 220), [
        ("Zodiac math", 11, .10, .62), ("Ephemerides", 9, .30, .12), ("Kepler orbits", 7, .62, .30),
        ("PyEphem checks", 6, .92, .62), ("Real star catalogue", 6, .55, .95)], [(0, 1), (1, 2), (2, 3), (2, 4), (4, 0)]),
]


def skills(phone):
    W, H, up = 1280, 700, 116              # `up`: the boxes in SKY start this much lower than they are drawn
    desc = "; ".join(f"{name}: " + ", ".join(st[0] for st in stars_) for name, _, _, _, stars_, _ in SKY)
    glow = "".join(f'<radialGradient id="g{i}"><stop offset="0" stop-color="{col}" stop-opacity=".75"/>'
                   f'<stop offset="1" stop-color="{col}" stop-opacity="0"/></radialGradient>'
                   for i, (_, _, col, _, _, _) in enumerate(SKY))
    css = ".ln{stroke-dasharray:6 7;animation:dash 14s linear infinite}@keyframes dash{to{stroke-dashoffset:-260}}"
    s = [card_open(W, H, "What I know, drawn as four constellations", desc, glow, css)]
    s.append(stars(W, H, 200, 11, 1.2, lambda x, y: y < 130 or 350 < y < 470))
    s.append(text(W / 2, 46, "Bigger star: I reach for it more. Line: I use the two together.", 21, C["muted"], SANS, 400, "middle"))
    for gi, (name, cap, col, (bx, by, bw, bh), pts, links) in enumerate(SKY):
        by -= up
        P = [(bx + 20 + fx * (bw - 40), by + 30 + fy * (bh - 60)) for _, _, fx, fy in pts]
        s.append(heading(bx, by - 6, name, 29, col))
        s.append(text(bx + bw, by - 8, cap, 19, C["muted"], SANS, 400, "end"))
        for a, b in links:
            s.append(f'<line x1="{P[a][0]:.1f}" y1="{P[a][1]:.1f}" x2="{P[b][0]:.1f}" y2="{P[b][1]:.1f}" stroke="{col}" stroke-opacity=".5" stroke-width="1.6" class="ln"/>')
        for (lab, size, fx, fy), (x, y) in zip(pts, P):
            s.append(f'<circle cx="{x:.1f}" cy="{y:.1f}" r="{size * 3.2:.1f}" fill="url(#g{gi})" class="s s{1 + int(size) % 4}"/>')
            s.append(f'<circle cx="{x:.1f}" cy="{y:.1f}" r="{size * 0.55:.1f}" fill="#fffaf0"/>')
            right = fx < 0.75
            s.append(text(x + (size + 10) * (1 if right else -1), y + 7, lab, 21 if size >= 8 else 19, C["ink"], SANS,
                          600 if size >= 9 else 500, "start" if right else "end",
                          'stroke="#080d26" stroke-width="8" stroke-linejoin="round" paint-order="stroke"'))
    s.append(card_close(W, H))
    return "\n".join(s)


if __name__ == "__main__":
    FONT = cinzel(*sys.argv[1:2])
    for name, draw in (("about", about), ("aspects", aspects), ("mortar", mortar), ("skills", skills)):
        for phone in (False, True)[:1 if name == "skills" else 2]:
            path = os.path.join(ROOT, "assets", f"{name}{'-phone' if phone else ''}.svg")
            with open(path, "w") as f:
                f.write(draw(phone))
            print(os.path.relpath(path, ROOT), f"{os.path.getsize(path) / 1024:.0f} KB")
