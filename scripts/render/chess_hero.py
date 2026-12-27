"""The big chess picture on the profile: the last position of a real game, seen from the table, under a galaxy.

    python scripts/render/chess_hero.py -- <sky.png> <out.jpg> [width height samples]
"""
import math
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else sys.argv[1:]
SKY, OUT = argv[:2]
W, H, SAMPLES = (int(v) for v in (argv[2:5] if len(argv) > 4 else (1692, 900, 56)))
sys.argv = [sys.argv[0]]
sys.path[:0] = [HERE, os.path.dirname(HERE)]

import bpy  # noqa: E402
import blendkit as bk  # noqa: E402
import chessboard as cb  # noqa: E402
from blendkit import hexc  # noqa: E402

# My cleanest win, October 2025: I had the black pieces and mated on move 15.
import chess  # noqa: E402
import json  # noqa: E402

GAME = json.load(open(os.path.join(HERE, "..", "..", "play", "chess3d", "games.json")))[0]
pos = chess.Board()
for u in GAME["uci"].split():
    pos.push_uci(u)
print("POSITION", pos.fen(), "checkmate" if pos.is_checkmate() else "")

png = os.path.splitext(OUT)[0] + "_raw.png"
sc = bk.setup(png, W, H, SAMPLES, transparent=True)
M = cb.materials()
cb.room(1.15)
cb.board(pos.fen(), pos.peek().uci()[:4], flip=True, M=M)
for spot, power, col, size, shine in (((-6, -9, 7), 1500, "#ffdfb4", 4, 1), ((9, -4, 6), 700, "#8fb4ff", 4, 1), ((3, 10, 5), 1500, "#c58bff", 5, 0),
                                      ((-9, 8, 4), 1100, "#5fd0ff", 3, 0), ((0, 0, 12), 480, "#fff2dc", 6, 0)):
    lamp = bk.area(spot, power, hexc(col), size)
    lamp.visible_camera, lamp.visible_glossy = False, bool(shine)                     # the back lights colour the board without a white glare on it
cam = bk.camera((4.5, -10.9, 4.7), (.02, -.15, .22), lens=44)
cam.data.dof.use_dof, cam.data.dof.aperture_fstop, cam.data.dof.focus_distance = True, 7.0, 11.0
print("RENDER")
bpy.ops.render.render(write_still=True)

import cv2  # noqa: E402
import numpy as np  # noqa: E402

a = cv2.imread(png, cv2.IMREAD_UNCHANGED).astype(np.float32) / 255
s = cv2.imread(SKY).astype(np.float32) / 255
s = cv2.resize(s, (W, round(s.shape[0] * W / s.shape[1])), interpolation=cv2.INTER_AREA)
s = cv2.resize(np.concatenate([s[round(H * .44):], s[:round(H * .44)][::-1]])[:H], (W, H))                       # bring the galaxy's heart up behind the far pieces
s = cv2.GaussianBlur(s, (0, 0), 1.2)
out = a[..., :3] * a[..., 3:] + s * (1 - a[..., 3:])
g = cv2.GaussianBlur(np.clip(out - .72, 0, 1), (0, 0), 14) * 1.3 + cv2.GaussianBlur(np.clip(out - .72, 0, 1), (0, 0), 40) * .9
out = 1 - (1 - out) * (1 - np.clip(g, 0, 1))
yy, xx = np.mgrid[0:H, 0:W]
v = 1 - .38 * np.clip(np.hypot((xx - W / 2) / (W * .62), (yy - H / 2) / (H * .72)) - .55, 0, 1) ** 1.4
cv2.imwrite(OUT, (np.clip(out * v[..., None], 0, 1) * 255).astype(np.uint8), [cv2.IMWRITE_JPEG_QUALITY, 88, cv2.IMWRITE_JPEG_PROGRESSIVE, 1])
os.remove(png)
print("SAVED", OUT, os.path.getsize(OUT) // 1024, "KB")
