"""Packs numbered frames into a moving picture for the README: animated AVIF and WebP, and a sharp still.

    python scripts/encode_header.py FRAMES_DIR assets/hero --ms 70 --webp 1440 --still 0
"""
import argparse
import os
from pathlib import Path

from PIL import Image

ap = argparse.ArgumentParser()
ap.add_argument("frames")
ap.add_argument("out")
ap.add_argument("--ms", type=int, default=70)
ap.add_argument("--quality", type=int, default=62)
ap.add_argument("--webp", type=int, default=1440, help="width of the WebP for older browsers")
ap.add_argument("--webp-quality", type=int, default=64)
ap.add_argument("--subsampling", default="4:4:4", help="4:2:0 makes a film with much movement a third smaller")
ap.add_argument("--still", type=int, default=0, help="which frame people see when they ask for less motion")
ap.add_argument("--part", choices=("avif", "webp", "jpg"), action="append")
A = ap.parse_args()
files = sorted(Path(A.frames).glob("*.png"))
parts = A.part or ("jpg", "avif", "webp")
if "jpg" in parts:
    Image.open(files[A.still]).convert("RGB").save(A.out + ".jpg", quality=92, subsampling=0, optimize=True, progressive=True)
if "avif" in parts:
    ims = [Image.open(f).convert("RGB") for f in files]
    ims[0].save(A.out + ".avif", save_all=True, append_images=ims[1:], duration=A.ms, loop=0, quality=A.quality, speed=5, subsampling=A.subsampling)
if "webp" in parts:
    ims = [Image.open(f).convert("RGB") for f in files[::2]]
    size = (A.webp, round(A.webp * ims[0].height / ims[0].width))
    ims = [i.resize(size, Image.LANCZOS) for i in ims]
    ims[0].save(A.out + ".webp", save_all=True, append_images=ims[1:], duration=A.ms * 2, loop=0, quality=A.webp_quality, method=4, minimize_size=False)
for e in parts:
    print(f"{A.out}.{e} {os.path.getsize(A.out + '.' + e) / 1e6:.2f} MB")
