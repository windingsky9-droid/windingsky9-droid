"""The chess pictures GitHub makes by itself, path-traced in 3D.

    python scripts/render/pictures.py live       # the game visitors are playing      -> assets/live-board.webp
    python scripts/render/pictures.py puzzle     # today's puzzle from my own games   -> assets/puzzle-3d.webp + words in README.md
    python scripts/render/pictures.py puzzle --words   # only the words
"""
import datetime as dt
import json
import os
import re
import subprocess
import sys
import tempfile
from pathlib import Path

import chess

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
README = ROOT / "README.md"
SAMPLES = os.environ.get("SAMPLES", "56")
WIDTH = int(os.environ.get("WIDTH", "1400"))


def shoot(fen, out, last=None, flip=False):
    """Render, cut away the empty border, save as a see-through WebP that sits well on a light or a dark page."""
    from PIL import Image
    with tempfile.TemporaryDirectory() as tmp:
        png = Path(tmp) / "board.png"
        cmd = [sys.executable, str(HERE / "chessboard.py"), "--", "--fen", fen, "--out", str(png), "--size", f"{WIDTH}x{int(WIDTH * .90)}", "--samples", SAMPLES, "--elev", "61"]
        subprocess.run(cmd + (["--last", last] if last else []) + (["--flip"] if flip else []), check=True, stdout=subprocess.DEVNULL)
        im = Image.open(png).convert("RGBA")
        im = im.crop(im.getchannel("A").point(lambda a: 255 if a > 8 else 0).getbbox())
        im.save(out, "WEBP", quality=88, method=6, alpha_quality=95)
    print(out, im.size, Path(out).stat().st_size // 1024, "KB")


def live():
    game = json.loads((ROOT / "chess" / "game.json").read_text())
    board = chess.Board()
    for m in game["moves"]:
        board.push_uci(m["uci"] if isinstance(m, dict) else m)
    shoot(board.fen(), ROOT / "assets" / "live-board.webp", board.peek().uci()[:4] if board.move_stack else None)


def today():
    puzzles = json.loads((ROOT / "play" / "chess3d" / "puzzles.json").read_text())
    days = dt.datetime.now(dt.timezone.utc).date().toordinal() - dt.date(1970, 1, 1).toordinal()        # counted like the game page counts them
    return puzzles[days % len(puzzles)]


def spoken(board, move):
    names = {1: "pawn", 2: "knight", 3: "bishop", 4: "rook", 5: "queen", 6: "king"}
    if board.is_castling(move):
        return "castle " + ("king side" if board.is_kingside_castling(move) else "queen side")
    took = " and takes the " + names[board.piece_type_at(move.to_square) or 1] if board.is_capture(move) else ""
    return f"{names[board.piece_type_at(move.from_square)]} on {chess.square_name(move.from_square)} goes to {chess.square_name(move.to_square)}{took}"


def puzzle(words_only=False):
    p = today()
    board = chess.Board(p["fen"])
    side = "White" if board.turn else "Black"
    goal = f"Find checkmate in {p['n']}" if p["kind"] == "mate" else "Find the winning capture" if p["kind"] == "capture" else "Find the one winning move"
    if not words_only:
        shoot(p["fen"], ROOT / "assets" / "puzzle-3d.webp", flip=not board.turn)
    answer = spoken(board, chess.Move.from_uci(p["best"]))
    text = f"""<!-- PUZZLE:START -->
### {side} to move. {goal}.

<img src="assets/puzzle-3d.webp" width="100%" alt="Today's chess puzzle, seen from {side}'s side. {pieces(board)}">

<details><summary><b>Show me the answer</b></summary>

**The {answer}.** In chess writing: `{p['san']}`. I missed this one in my own game.

</details>
<!-- PUZZLE:END -->"""
    s = README.read_text(encoding="utf-8")
    if "<!-- PUZZLE:START -->" in s:
        README.write_text(re.sub(r"<!-- PUZZLE:START -->.*?<!-- PUZZLE:END -->", lambda _: text, s, flags=re.S), encoding="utf-8")
    print(side, goal, "|", answer)


def pieces(board):
    """Every piece in words, so a screen reader can say the whole position."""
    out = []
    for color, name in ((True, "White"), (False, "Black")):
        parts = []
        for t, word in ((6, "king"), (5, "queen"), (4, "rook"), (3, "bishop"), (2, "knight"), (1, "pawn")):
            sq = [chess.square_name(s) for s in board.pieces(t, color)]
            if sq:
                parts.append(f"{word}{'s' if len(sq) > 1 else ''} {' '.join(sq)}")
        out.append(f"{name}: {', '.join(parts)}.")
    return " ".join(out)


if __name__ == "__main__":
    what = sys.argv[1] if len(sys.argv) > 1 else "puzzle"
    live() if what == "live" else puzzle("--words" in sys.argv)
