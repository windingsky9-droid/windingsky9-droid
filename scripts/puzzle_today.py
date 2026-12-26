"""Today's puzzle: a real position from one of my own games where I had a win and missed it.

The puzzles are the ones Stockfish dug out of my finished games for the WindingSkyy Arena
(play/chess.html keeps them in its wsky-data block), so the arena and this card always agree.
Every morning the profile workflow draws the next one; after the last it starts over.

    python scripts/puzzle_today.py            # -> assets/puzzle-today.svg
    python scripts/puzzle_today.py 2026-12-25 # the puzzle for another day

The answer is printed upside down at the bottom, like the back page of a puzzle book.
"""
from __future__ import annotations

import datetime as dt
import json
import re
import sys
from pathlib import Path

import chess
import chess.svg

sys.path.insert(0, str(Path(__file__).resolve().parent))
from svgkit import C, MONO, SANS, SERIF, card_close, card_open, esc, label, stars, text  # noqa: E402

ROOT = Path(__file__).resolve().parents[1]
ARENA = ROOT / "play" / "chess.html"
OUT = ROOT / "assets" / "puzzle-today.svg"
W, H = 1280, 600
BOARD_COLORS = {"square light": "#efe8da", "square dark": "#7189ad", "margin": "#0a2540", "coord": "#8fd3ff"}


def puzzles() -> list[dict]:
    m = re.search(r'<script[^>]*id="wsky-data"[^>]*>(.*?)</script>', ARENA.read_text(encoding="utf-8"), re.S)
    good = []
    for p in json.loads(m.group(1))["puzzles"]:
        board = chess.Board(p["fen"])
        best = chess.Move.from_uci(p["best"])
        if best in board.legal_moves and board.san(best) == p["best_san"]:   # only puzzles that check out
            good.append(p)
    return good


def score(cp: int, mine: bool = True) -> str:
    """Engine score from my side: +6.0, mate in 2, or a mate against me."""
    if cp >= 90000:
        return f"mate in {100000 - cp}"
    if cp <= -90000:
        return "a mate against me"
    return f"{cp / 100:+.1f}".replace("-", "\u2212")


def headline(p: dict) -> str:
    if p["kind"] == "mate":
        return f"Mate in {100000 - p['before']}. I missed it."
    if p["kind"] == "capture":
        return "A winning capture. I missed it."
    return "One quiet move wins. I missed it."


def draw(day: dt.date) -> str:
    ps = puzzles()
    i = day.toordinal() % len(ps)
    p = ps[i]
    board = chess.Board(p["fen"])
    me = board.turn
    side = "White" if me == chess.WHITE else "Black"
    when = dt.datetime.fromtimestamp(p["end"], dt.timezone.utc).strftime("%B %Y")
    played = p["played"]

    svg = chess.svg.board(board, orientation=me, size=470, coordinates=True, colors=BOARD_COLORS)
    head, rest = svg.strip().split(">", 1)                       # place the board: drop its own size, set ours
    head = re.sub(r'\s(width|height)="[^"]*"', "", head).replace("<svg ", '<svg x="62" y="64" width="470" height="470" ', 1)
    svg = head + ">" + rest
    svg = re.sub(r"<desc>.*?</desc>", "", svg, flags=re.S)

    out = [card_open(W, H, f"Today's puzzle from my own games: {side} to move",
                     f"A real position from one of my chess games, {when}. {headline(p)} "
                     f"I played {played} instead. The answer is printed upside down at the bottom."),
           stars(W, H, 110, seed=day.toordinal(), avoid=lambda x, y: x < 560 or (590 < x < 1250 and 60 < y < 215))]
    out.append('<rect x="50" y="52" width="494" height="494" rx="18" fill="#0a2540" stroke="rgba(255,216,138,0.35)"/>')
    out.append(svg)

    x = 600
    out.append(label(x, 92, "Today's puzzle · from my own games", 17))
    out.append(text(x, 150, headline(p), 38, C["ink"], SERIF, 600))
    out.append(text(x, 196, f"You're me. {side} to move and win.", 24, C["gold"], SANS, 600))
    facts = [
        ("Game", f"{when} on chess.com, me {p['my']} vs {p['opp']}"),
        ("I played", f"{played}. The engine went from {score(p['before'])} to {score(p['after'])}."),
        ("Found by", "Stockfish, grading my finished games"),
    ]
    y = 262
    for k, v in facts:
        out.append(text(x, y, k.upper(), 14, C["dim"], MONO, 500, extra='letter-spacing="3"'))
        out.append(text(x, y + 30, v, 22, C["muted"], SANS, 400))
        y += 74

    # the answer, upside down
    ax, ay = x + 300, 508
    out.append(f'<rect x="{x}" y="{ay - 34}" width="604" height="62" rx="14" fill="rgba(255,255,255,0.045)" '
               f'stroke="rgba(226,233,255,0.14)" stroke-dasharray="6 6"/>')
    out.append(f'<g transform="rotate(180 {ax} {ay - 4})">'
               + text(ax, ay + 4, f"Answer: {p['best_san']}  (not {played})", 26, C["gold"], MONO, 600, "middle")
               + "</g>")
    out.append(text(x, 574, f"Puzzle {i + 1} of {len(ps)} · a new one every morning · scripts/puzzle_today.py",
                    14, C["dim"], MONO, 400))
    out.append(card_close(W, H))
    return "\n".join(out)


def main() -> int:
    day = dt.date.fromisoformat(sys.argv[1]) if len(sys.argv) > 1 else dt.datetime.now(dt.timezone.utc).date()
    OUT.write_text(draw(day), encoding="utf-8")
    print(f"wrote {OUT.relative_to(ROOT)} for {day}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
