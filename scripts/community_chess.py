"""Community chess: one game on the profile, and every visitor plays it.

A visitor clicks a move in the README. That opens an issue titled
`chess|move|<uci>|<game>`. The `community-chess` workflow runs this script,
which checks the move, plays it, redraws the board and rewrites the README
section between the COMMUNITY-CHESS markers. When a game ends, it is saved
as PGN under chess/games/ and a new game starts.

    python scripts/community_chess.py move     # needs ISSUE_TITLE, ISSUE_NUMBER, ISSUE_AUTHOR
    python scripts/community_chess.py render   # redraw board + README from chess/game.json
    python scripts/community_chess.py words    # only the README; the 3D picture comes from scripts/render/pictures.py live
"""
from __future__ import annotations

import datetime as dt
import json
import os
import re
import sys
import urllib.parse
from pathlib import Path

import chess
import chess.pgn
import chess.svg

sys.path.insert(0, str(Path(__file__).resolve().parent / "render"))
from pictures import pieces  # noqa: E402  (the whole position in words, for screen readers)

ROOT = Path(__file__).resolve().parent.parent
STATE = ROOT / "chess" / "game.json"
GAMES = ROOT / "chess" / "games"
BOARD = ROOT / "assets" / "live-board.svg"
PICTURE = ROOT / "assets" / "live-board.webp"
ART = ROOT / "play" / "chess"
README = ROOT / "README.md"
REPO = os.environ.get("REPO", "windingsky9-droid/windingsky9-droid")
START, END = "<!-- COMMUNITY-CHESS:START -->", "<!-- COMMUNITY-CHESS:END -->"
TITLE_RE = re.compile(r"^chess\|move\|([a-h][1-8][a-h][1-8][qrbn]?)\|(\d{1,4})$")

COLORS = {
    "square light": "#efe8da",
    "square dark": "#7189ad",
    "square light lastmove": "#f5d590",
    "square dark lastmove": "#d3a554",
    "margin": "#0a2540",
    "coord": "#8fd3ff",
    "inner border": "#c9a45c",
    "outer border": "#0a2540",
}
PIECE = {chess.KING: "♔ King", chess.QUEEN: "♕ Queen", chess.ROOK: "♖ Rook",
         chess.BISHOP: "♗ Bishop", chess.KNIGHT: "♘ Knight", chess.PAWN: "♙ Pawn"}


def now() -> str:
    return dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def load() -> dict:
    if STATE.exists():
        return json.loads(STATE.read_text())
    return {"game": 1, "started": now(), "moves": [], "finished": [], "players": {}}


def save(state: dict) -> None:
    STATE.parent.mkdir(parents=True, exist_ok=True)
    STATE.write_text(json.dumps(state, indent=1) + "\n")


def replay(state: dict) -> chess.Board:
    board = chess.Board()
    for m in state["moves"]:
        board.push_uci(m["uci"])
    return board


def move_link(uci: str, game: int, label: str) -> str:
    title = f"chess|move|{uci}|{game}"
    body = ("Just press the green button. You don't need to write anything.\n\n"
            "The board on the profile updates in about a minute, and your move "
            "and avatar show up next to it.")
    q = urllib.parse.urlencode({"title": title, "body": body})
    return f"[{label}](https://github.com/{REPO}/issues/new?{q})"


def draw_board(board: chess.Board) -> None:
    last = board.peek() if board.move_stack else None
    check = board.king(board.turn) if board.is_check() else None
    svg = chess.svg.board(board, lastmove=last, check=check, size=440,
                          colors=COLORS, coordinates=True)
    BOARD.write_text(svg)


def draw_picture(board: chess.Board) -> bool:
    """The same position with the carved pieces of Chess Arena. Needs Pillow; without it the plain board is shown."""
    files = [ART / "board-colosseum.webp", ART / "legion-marble.webp", ART / "hoplite-obsidian.webp"]
    try:
        from PIL import Image, ImageDraw, ImageFilter, ImageFont
    except ImportError:
        return False
    if not all(f.exists() for f in files):
        return False
    size = 1140
    cell, edge = size * 150 / 1368, size * 84 / 1368        # one square and the frame, as the board was rendered
    img = Image.open(files[0]).convert("RGB").resize((size, size), Image.LANCZOS).convert("RGBA")

    def corner(sq: int) -> tuple[float, float]:
        return edge + chess.square_file(sq) * cell, edge + (7 - chess.square_rank(sq)) * cell

    light = Image.new("RGBA", img.size)
    pen = ImageDraw.Draw(light)
    if board.move_stack:
        for sq in (board.peek().from_square, board.peek().to_square):
            x, y = corner(sq)
            pen.rectangle([x, y, x + cell, y + cell], fill=(255, 196, 64, 120))
    if board.is_check():
        x, y = corner(board.king(board.turn))
        glow = Image.new("L", img.size)
        ImageDraw.Draw(glow).ellipse([x + 4, y + 4, x + cell - 4, y + cell - 4], fill=230)
        light.paste((226, 34, 34, 255), (0, 0), glow.filter(ImageFilter.GaussianBlur(14)))
    img.alpha_composite(light)
    font = ImageFont.load_default(22)
    pen = ImageDraw.Draw(img)
    for i in range(8):
        for sq, text, dx, dy, anchor in ((chess.square(i, 0), "abcdefgh"[i], cell - 7, cell - 5, "rs"),
                                         (chess.square(0, i), str(i + 1), 7, 5, "la")):
            x, y = corner(sq)
            dark = (chess.square_file(sq) + chess.square_rank(sq)) % 2 == 0
            pen.text((x + dx, y + dy), text, font=font, anchor=anchor,
                     fill=(255, 236, 196) if dark else (92, 48, 26), stroke_width=1,
                     stroke_fill=(60, 26, 12) if dark else (255, 246, 226))
    strips = {chess.WHITE: Image.open(files[1]).convert("RGBA"), chess.BLACK: Image.open(files[2]).convert("RGBA")}
    n = round(cell)
    for sq, piece in sorted(board.piece_map().items(), key=lambda kv: -kv[0]):
        k = "pnbrqk".index(chess.piece_symbol(piece.piece_type))
        x, y = corner(sq)
        img.alpha_composite(strips[piece.color].crop((k * 256, 0, k * 256 + 256, 256)).resize((n, n), Image.LANCZOS),
                            (round(x), round(y)))
    img.convert("RGB").save(PICTURE, quality=84, method=6)
    return True


def avatar(login: str, size: int = 28) -> str:
    return (f'<a href="https://github.com/{login}"><img src="https://github.com/{login}.png?size={size * 2}" '
            f'width="{size}" height="{size}" alt="@{login}" title="@{login}"></a>')


def section(state: dict, board: chess.Board, picture: bool = False) -> str:
    game = state["game"]
    n_moves = len(state["moves"])
    turn = "White" if board.turn == chess.WHITE else "Black"
    full = board.fullmove_number
    lines = [START, "", "### Your move: one game, everyone plays", ""]
    src = "live-board.webp" if picture else "live-board.svg"
    last = f" The last move was {state['moves'][-1]['san']}." if state["moves"] else ""
    lines.append(f'<p align="center"><img src="assets/{src}" width="92%" '
                 f'alt="The live chess board, game {game}. {turn} moves next.{last} {pieces(board)}"></p>')
    lines.append("")
    status = f"**Game {game}, move {full}. {turn} to play.**"
    if state["moves"]:
        m = state["moves"][-1]
        status += f" Last move: **{m['san']}** by @{m['by']}."
    else:
        status += " Nobody has moved yet: the first move is yours."
    if board.is_check():
        status += " Check!"
    lines += [status, ""]
    lines += ["<details>", "<summary><b>Make a move</b></summary>", "<br>", ""]
    lines += ["1. Click a move below.", "2. Press the green button on the page that opens. No typing needed.", "",
              "The board changes in about a minute. A few minutes later GitHub renders it again in 3D.", ""]
    groups: dict[int, list[chess.Move]] = {}
    for mv in board.legal_moves:
        groups.setdefault(board.piece_type_at(mv.from_square), []).append(mv)
    lines += ["| Piece | Moves |", "| :-- | :-- |"]
    for pt in (chess.PAWN, chess.KNIGHT, chess.BISHOP, chess.ROOK, chess.QUEEN, chess.KING):
        mvs = sorted(groups.get(pt, []), key=lambda m: board.san(m))
        if mvs:
            links = " · ".join(move_link(m.uci(), game, board.san(m)) for m in mvs)
            lines.append(f"| {PIECE[pt]} | {links} |")
    lines += ["", "</details>", ""]
    if state["moves"]:
        recent = state["moves"][-6:]
        start_ply = n_moves - len(recent)
        parts = []
        for k, m in enumerate(recent):
            ply = start_ply + k
            num = ply // 2 + 1
            parts.append(f"{num}.{'' if ply % 2 == 0 else '..'} {m['san']} @{m['by']}")
        lines += [f"<sub>Last moves: {' · '.join(parts)}</sub>", ""]
    players = sorted(state["players"].items(), key=lambda kv: (-kv[1], kv[0]))[:10]
    if players:
        faces = " ".join(avatar(p) for p, _ in players)
        lines += [f"**Most moves:** {faces}", ""]
    if state["finished"]:
        f = state["finished"][-1]
        who = f" Final move by @{f['last_by']}." if f.get("last_by") else ""
        lines += [f"<sub>Game {f['game']} ended {f['result']} by {f['how']} after {f['plies']} moves.{who} "
                  f"Every finished game is saved in <a href=\"chess/games\">chess/games</a>.</sub>", ""]
    n_players = len(state["players"])
    who = (f"{n_players} player{'s' if n_players != 1 else ''} so far." if n_players
           else "Be the first name on the board.")
    lines += [f"{who} A small robot on GitHub checks every move, moves the piece and renders the board again.", "", END]
    return "\n".join(lines)


def write_readme(state: dict, board: chess.Board, picture: bool = False) -> None:
    text = README.read_text()
    block = section(state, board, picture)
    if START in text and END in text:
        pre, rest = text.split(START, 1)
        _, post = rest.split(END, 1)
        text = pre + block + post
    else:
        raise SystemExit("README is missing the COMMUNITY-CHESS markers")
    README.write_text(text)


def finish(state: dict, board: chess.Board) -> str:
    outcome = board.outcome(claim_draw=True)
    how = outcome.termination.name.replace("_", " ").lower()
    result = outcome.result()
    game = chess.pgn.Game()
    game.headers.update({"Event": "windingsky9-droid community game", "Site": f"https://github.com/{REPO}",
                         "Round": str(state["game"]), "Date": state["started"][:10].replace("-", "."),
                         "White": "Everyone", "Black": "Everyone", "Result": result})
    node = game
    for m in state["moves"]:
        node = node.add_variation(chess.Move.from_uci(m["uci"]))
        node.comment = f"@{m['by']}"
    GAMES.mkdir(parents=True, exist_ok=True)
    (GAMES / f"game-{state['game']:03d}.pgn").write_text(str(game) + "\n")
    state["finished"].append({"game": state["game"], "result": result, "how": how,
                              "plies": len(state["moves"]), "ended": now(),
                              "last_by": state["moves"][-1]["by"] if state["moves"] else None})
    state["game"] += 1
    state["moves"] = []
    state["started"] = now()
    return f"{result} by {how}"


def play() -> int:
    title = os.environ.get("ISSUE_TITLE", "").strip()
    author = os.environ.get("ISSUE_AUTHOR", "").strip()
    number = os.environ.get("ISSUE_NUMBER", "").strip()
    comment = Path(os.environ.get("COMMENT_FILE", "/tmp/chess-comment.md"))
    state = load()
    board = replay(state)
    m = TITLE_RE.match(title)
    if not re.fullmatch(r"[A-Za-z0-9-]{1,39}(\[bot\])?", author):
        comment.write_text("I couldn't read who opened this issue, so no move was played.")
        return 0
    if not m:
        comment.write_text("This doesn't look like a chess move link, so nothing changed. "
                           f"Pick a move from the [profile](https://github.com/{REPO}#your-move-one-game-everyone-plays).")
        return 0
    uci, game_no = m.group(1), int(m.group(2))
    if game_no != state["game"]:
        comment.write_text(f"That link is from game {game_no}, and game {state['game']} is on the board now. "
                           f"Pick a fresh move from the [profile](https://github.com/{REPO}#your-move-one-game-everyone-plays).")
        return 0
    mv = chess.Move.from_uci(uci)
    if mv not in board.legal_moves:
        comment.write_text(f"`{uci}` isn't legal in the current position (someone may have moved first). "
                           f"Pick again from the [profile](https://github.com/{REPO}#your-move-one-game-everyone-plays).")
        return 0
    san = board.san(mv)
    board.push(mv)
    state["moves"].append({"uci": uci, "san": san, "by": author, "at": now(), "issue": int(number or 0)})
    state["players"][author] = state["players"].get(author, 0) + 1
    msg = f"**{san}** is on the board, @{author}. Thanks for playing!"
    if board.is_game_over(claim_draw=True):
        res = finish(state, board)
        msg += f"\n\nThat ended game {state['game'] - 1}: **{res}**. A new game has started."
        board = chess.Board()
    elif board.is_check():
        msg += " Check!"
    msg += (f"\n\nNow it's {'White' if board.turn == chess.WHITE else 'Black'}'s turn. "
            f"Send the [profile](https://github.com/{REPO}#your-move-one-game-everyone-plays) to a friend to answer it.")
    save(state)
    draw_board(board)
    write_readme(state, board, draw_picture(board))
    comment.write_text(msg)
    return 0


def render() -> int:
    state = load()
    board = replay(state)
    save(state)
    draw_board(board)
    write_readme(state, board, draw_picture(board))
    return 0


def words() -> int:
    state = load()
    write_readme(state, replay(state), PICTURE.exists())
    return 0


if __name__ == "__main__":
    cmd = sys.argv[1] if len(sys.argv) > 1 else "render"
    sys.exit({"move": play, "words": words}.get(cmd, render)())
