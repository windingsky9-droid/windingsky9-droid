"""Compile bulb.c, run it, and set the planet in front of a sky.

    python scripts/render/bulb.py sky.png out.jpg [width height samples]
"""
import os
import subprocess
import sys
import tempfile

import cv2
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sky, out = sys.argv[1:3]
W, H, S = (int(v) for v in (sys.argv[3:6] if len(sys.argv) > 5 else (1692, 1000, 3)))
with tempfile.TemporaryDirectory() as tmp:
    exe, raw = os.path.join(tmp, "bulb"), os.path.join(tmp, "out.rgba")
    subprocess.run(["gcc", "-O3", "-march=native", "-ffast-math", "-fopenmp", os.path.join(HERE, "bulb.c"), "-lm", "-o", exe], check=True)
    subprocess.run([exe, str(W), str(H), str(S), raw, *sys.argv[6:9]], check=True)
    a = np.fromfile(raw, np.float32).reshape(H, W, 4)
b = cv2.resize(cv2.imread(sky), (W, max(H, round(W * .532))), interpolation=cv2.INTER_AREA)[:H].astype(np.float32) / 255
lit = a[..., 2::-1]
top = np.maximum(lit.max(2, keepdims=True), 1e-4)
lit = lit / top * (1 - np.exp(-1.15 * top))                                              # roll the brightness off without washing out the colour
lit = np.clip(lit, 0, 1) ** (1 / 2.0)
al = a[..., 3:]
im = lit * al + (1 - (1 - b * .85) * (1 - np.clip(a[..., 2::-1], 0, 1) ** .8)) * (1 - al)
hot = np.clip(im - .74, 0, 1)
im = 1 - (1 - im) * (1 - np.clip(cv2.GaussianBlur(hot, (0, 0), W / 130) * .9, 0, 1))
cv2.imwrite(out, (np.clip(im, 0, 1) * 255).astype(np.uint8), [cv2.IMWRITE_JPEG_QUALITY, 88, cv2.IMWRITE_JPEG_PROGRESSIVE, 1])
print("SAVED", out, os.path.getsize(out) // 1024, "KB")
