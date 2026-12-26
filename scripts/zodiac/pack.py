"""Medal renders in, page pictures out.

    python pack.py <folder of 640 px medals> <folder of live-light files> <play/zodiac>

Each sign gets a 640 px picture, a 240 px one for the wheel, and its two live-light files.
Anything not rendered yet is skipped, so it can run while Blender is still busy.
"""
import shutil
import sys
from pathlib import Path

from PIL import Image

art, maps, out = map(Path, sys.argv[1:4])
(out / "s").mkdir(parents=True, exist_ok=True)
for key in "aries taurus gemini cancer leo virgo libra scorpio sagittarius capricorn aquarius pisces".split():
    done = []
    if (art / f"{key}.png").exists():
        im = Image.open(art / f"{key}.png").convert("RGBA")
        im.save(out / f"{key}.webp", quality=86, method=6)
        im.resize((240, 240), Image.LANCZOS).save(out / "s" / f"{key}.webp", quality=84, method=6)
        done.append("pictures")
    for part in "nc":
        if (maps / f"{key}-{part}.webp").exists():
            shutil.copy(maps / f"{key}-{part}.webp", out)
            done.append(part)
    print(f"{key:12} {' '.join(done) or 'not rendered yet'}")
