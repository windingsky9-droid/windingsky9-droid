"""A silly-but-true RPG character sheet for the README (assets/character-sheet.svg).

Every number on it is real: the chess numbers come from the chess.com archive behind the
chess galaxy (2,122 finished games, December 2026) and from the Stockfish 16 review in the
README; the sky accuracy is the RMS error against PyEphem. The code panel types out the real
spiral from scripts/chess_galaxy.py.

    python3 scripts/character_sheet.py
"""
from pathlib import Path
from svgkit import C, MONO, SANS, SERIF, card_close, card_open, esc, label, stars, text

W, H = 1280, 760
OUT = Path(__file__).resolve().parent.parent / "assets" / "character-sheet.svg"

STATS = [                      # (name, value, how full the bar is, colour)
    ("Chess games played", "2,122", 1.00, C["gold"]),
    ("Wins · losses · draws", "1,014 · 1,041 · 67", 0.48, C["sky"]),
    ("Average accuracy", "76%", 0.76, C["mint"]),
    ("Winning positions converted", "64%", 0.64, C["lav"]),
    ("Lost positions saved", "27%", 0.27, C["rose"]),
    ("Moon position error", "0.028°", 0.97, C["coral"]),
]
MOVES = [
    ("Retrograde Check", "speed < 0: the planet appears to move backwards"),
    ("Aspect Hunt", "every planet pair, checked against every orb"),
    ("Community Gambit", "anyone can move a piece on my profile"),
    ("Path Trace", "math and galaxies, rendered in Blender Cycles"),
]
INVENTORY = ["1 Python plush (blue, coiled)", "1 Flask (glowing, pink)", "1 planet lamp", "2,122 stars, one per game",
             "12 signs, 30° each", "1 community chess board", "3 polaroids, three moods"]
SKILLS = [("Python", C["gold"]), ("Flask", C["gold"]), ("REST/JSON", C["gold"]), ("pytest", C["gold"]),
          ("three.js", C["sky"]), ("WebGL2", C["sky"]), ("GLSL", C["sky"]), ("Blender Cycles", C["sky"]),
          ("GitHub Actions", C["mint"]), ("Playwright", C["mint"]), ("python-chess", C["mint"]), ("ephemeris math", C["lav"])]
CODE = [                       # the spiral from scripts/chess_galaxy.py, trimmed to fit
    ("pitch = 1 / math.tan(math.radians(14))", "  # 14° arms"),
    ("for i, g in enumerate(games):", ""),
    ("    s = 0.55 * u + 0.45 * v", "  # older = closer in"),
    ("    r = R0 + (R1 - R0) * s ** 0.85", ""),
    ("    theta = arm * math.pi + pitch * math.log(r / R0)", ""),
    ("    x, y = r * math.cos(theta), r * math.sin(theta)", ""),
    ("    gold if g['out'] == 'W' else blue", "  # one star per game"),
]

CSS = """
.xp{animation:xp 2.4s cubic-bezier(.2,.8,.2,1) .4s both}
@keyframes xp{from{transform:scaleX(0)}to{transform:scaleX(1)}}
.shine{animation:sh 3.2s linear 2.8s infinite}
@keyframes sh{from{transform:translateX(-140px)}to{transform:translateX(420px)}}
.blink{animation:bl 1.1s steps(1) infinite}@keyframes bl{50%{opacity:0}}
.bar{animation:xp 1.6s cubic-bezier(.2,.8,.2,1) both}
"""


def rows():
    out = [label(48, 178, "Stats · all real", 15)]
    for i, (name, val, frac, col) in enumerate(STATS):
        y = 214 + i * 38
        out.append(text(48, y, name, 17, C["muted"], SANS))
        out.append(text(452, y, val, 17, C["ink"], MONO, 600, "end"))
        out.append(f'<rect x="48" y="{y + 9}" width="404" height="5" rx="2.5" fill="rgba(255,255,255,0.08)"/>')
        out.append(f'<rect class="bar" style="transform-origin:48px 0;animation-delay:{0.3 + i * 0.15:.2f}s" x="48" y="{y + 9}" '
                   f'width="{404 * frac:.1f}" height="5" rx="2.5" fill="{col}"/>')
    return "\n".join(out)


def moves():
    out = [label(500, 178, "Special moves", 15)]
    for i, (name, desc) in enumerate(MOVES):
        y = 214 + i * 57
        out.append(f'<path d="M500 {y - 6} l7 -7 l7 7 l-7 7 z" fill="{C["gold"]}"/>')
        out.append(text(522, y, name, 18, C["ink"], SANS, 700))
        out.append(text(522, y + 24, desc, 14.5, C["muted"], SANS))
    return "\n".join(out)


def inventory():
    out = [label(900, 178, "Inventory", 15)]
    for i, item in enumerate(INVENTORY):
        y = 214 + i * 31
        out.append(f'<circle cx="905" cy="{y - 5}" r="3" fill="{C["rose"]}"/>')
        out.append(text(918, y, item, 16, C["ink"], SANS))
    return "\n".join(out)


def code_panel():
    x0, y0, w, h = 48, 452, 720, 268
    out = [f'<rect x="{x0}" y="{y0}" width="{w}" height="{h}" rx="16" fill="rgba(2,6,20,0.72)" stroke="{C["line"]}"/>',
           f'<rect x="{x0}" y="{y0}" width="{w}" height="40" rx="16" fill="rgba(255,255,255,0.05)"/>',
           f'<rect x="{x0}" y="{y0 + 24}" width="{w}" height="16" fill="rgba(255,255,255,0.05)"/>']
    for i, c in enumerate(["#ff5f56", "#ffbd2e", "#27c93f"]):
        out.append(f'<circle cx="{x0 + 22 + i * 20}" cy="{y0 + 20}" r="6" fill="{c}"/>')
    out.append(text(x0 + 92, y0 + 26, "signature move: the chess galaxy · scripts/chess_galaxy.py", 14, C["muted"], MONO))
    cw, size, t = 8.42, 14, 0.8                                  # mono advance at 14px, start time
    for i, (code, comment) in enumerate(CODE):
        y = y0 + 74 + i * 27
        n = len(code) + len(comment)
        dur = max(0.2, n * 0.014)
        widths = ";".join(f"{k * cw:.1f}" for k in range(n + 1))
        out.append(f'<clipPath id="ln{i}"><rect x="{x0 + 46}" y="{y - 18}" height="26" width="0">'
                   f'<animate attributeName="width" values="{widths}" calcMode="discrete" dur="{dur:.2f}s" begin="{t:.2f}s" fill="freeze"/>'
                   f'</rect></clipPath>')
        out.append(text(x0 + 18, y, f"{i + 1}", size, C["dim"], MONO))
        out.append(f'<text x="{x0 + 46}" y="{y}" font-family="{MONO}" font-size="{size}" clip-path="url(#ln{i})" xml:space="preserve">'
                   f'{highlight(code)}<tspan fill="{C["dim"]}">{esc(comment)}</tspan></text>')
        t += dur + 0.08
    last = y0 + 74 + (len(CODE) - 1) * 27
    out.append(f'<rect class="blink" x="{x0 + 46}" y="{last + 12}" width="9" height="17" fill="{C["rose"]}" opacity="0">'
               f'<set attributeName="opacity" to="1" begin="{t:.2f}s"/></rect>')
    return "\n".join(out)


def highlight(code):
    import re
    kw = {"for", "in", "if", "else", "def", "return"}
    out = []
    for m in re.finditer(r"('[^']*')|(\d+(?:\.\d+)?)|([A-Za-z_]\w*)|(\s+)|(.)", code):
        s = m.group(0)
        if m.group(1): col = C["mint"]
        elif m.group(2): col = C["coral"]
        elif m.group(3) and s in kw: col = C["rose"]
        elif m.group(3) and s in ("math", "enumerate"): col = C["sky"]
        elif m.group(3) and s.isupper() or s in ("R0", "R1"): col = C["lav"]
        elif m.group(3): col = C["ink"]
        else: col = C["muted"]
        out.append(f'<tspan fill="{col}">{esc(s)}</tspan>')
    return "".join(out)


def skills():
    out = [label(800, 478, "Equipped", 15)]
    x, y = 800, 500
    for name, col in SKILLS:
        wdt = 22 + len(name) * 8.6
        if x + wdt > 1232: x, y = 800, y + 40
        out.append(f'<rect x="{x}" y="{y}" width="{wdt:.0f}" height="30" rx="15" fill="rgba(255,255,255,0.05)" stroke="{col}" stroke-opacity="0.55"/>')
        out.append(text(x + wdt / 2, y + 20, name, 14.5, C["ink"], SANS, 500, "middle"))
        x += wdt + 9
    y += 62
    out.append(label(800, y, "Weakness", 15, C["coral"]))
    out.append(text(800, y + 30, "hangs the knight. 515 times, says Stockfish.", 17, C["ink"], SANS))
    out.append(text(800, y + 56, "also: the middlegame (11.2 blunders per 100 moves)", 14.5, C["muted"], SANS))
    return "\n".join(out)


def header():
    out = [label(48, 58, "Character sheet · windingsky9-droid", 15),
           text(48, 118, "Sushir", 58, C["gold"], SERIF, 600),
           text(262, 104, "Class: Backend Mage  ·  Subclass: Sky Painter", 19, C["ink"], SANS, 600),
           text(262, 130, "Alignment: chaotic cute  ·  Home base: a lavender room with a Python in it", 15.5, C["muted"], SANS),
           text(1232, 84, "LV 1,014", 44, C["gold"], SERIF, 700, "end"),
           text(1232, 108, "one level per chess win", 14, C["muted"], SANS, 400, "end"),
           '<clipPath id="xpclip"><rect x="882" y="120" width="350" height="12" rx="6"/></clipPath>',
           '<rect x="882" y="120" width="350" height="12" rx="6" fill="rgba(255,255,255,0.08)"/>',
           f'<g clip-path="url(#xpclip)"><rect class="xp" style="transform-origin:882px 0" x="882" y="120" width="346" height="12" fill="url(#xpg)"/>'
           f'<rect class="shine" x="882" y="120" width="60" height="12" fill="url(#shg)"/></g>',
           text(1232, 150, "XP: one win away from level 1,015", 13, C["dim"], MONO, 400, "end"),
           f'<line x1="48" y1="152" x2="860" y2="152" stroke="{C["line"]}"/>']
    return "\n".join(out)


def build():
    defs = (f'<linearGradient id="xpg" x1="0" x2="1"><stop offset="0" stop-color="{C["rose"]}"/><stop offset=".5" stop-color="{C["lav"]}"/>'
            f'<stop offset="1" stop-color="{C["gold"]}"/></linearGradient>'
            '<linearGradient id="shg" x1="0" x2="1"><stop offset="0" stop-color="#fff" stop-opacity="0"/>'
            '<stop offset=".5" stop-color="#fff" stop-opacity=".55"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>')
    desc = ("Sushir's character sheet, every number real. Level 1,014: one level per chess win. Class: Backend Mage, subclass Sky Painter. "
            "Stats: 2,122 chess games; 1,014 wins, 1,041 losses, 67 draws; 76% average accuracy; 64% of winning positions converted; "
            "27% of lost positions saved; Moon position error 0.028 degrees. Special moves: Retrograde Check, Aspect Hunt, Community Gambit, "
            "Path Trace. Inventory: a Python plush, a glowing Flask, a planet lamp, 2,122 stars, 12 signs, a community chess board, 3 polaroids. "
            "Equipped: Python, Flask, REST/JSON, pytest, three.js, WebGL2, GLSL, Blender Cycles, GitHub Actions, Playwright, python-chess, "
            "ephemeris math. Weakness: hangs the knight, 515 times. The code panel types out the spiral that places every game in the chess galaxy.")
    svg = [card_open(W, H, "Sushir: character sheet", desc, defs, CSS),
           stars(W, H, 140, 4, 1.4, lambda x, y: 160 < y < 740 and x < 1240),
           header(), rows(), moves(), inventory(), code_panel(), skills(),
           card_close(W, H)]
    OUT.write_text("\n".join(svg))
    print("wrote", OUT)


if __name__ == "__main__":
    build()
