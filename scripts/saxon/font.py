"""Metamorphous draws its u like a v. This makes the page font: the same letters, with a u built from its own n.

    python font.py metamorphous-latin-400-normal.woff2 display.woff2
"""
import sys
from fontTools.ttLib import TTFont
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.boundsPen import BoundsPen
src, out = sys.argv[1:3]
f = TTFont(src); gs = f.getGlyphSet(); cmap = f.getBestCmap(); n, u = cmap[ord('n')], cmap[ord('u')]
def box(g): p = BoundsPen(gs); gs[g].draw(p); return p.bounds
b = box(n)
pen = TTGlyphPen(None)                                 # half a turn, standing on the baseline
gs[n].draw(TransformPen(pen, (-1, 0, 0, -1, f['hmtx'][n][0], b[3] + b[1])))
g = pen.glyph(); f['glyf'][u] = g; g.recalcBounds(f['glyf']); f['hmtx'][u] = (f['hmtx'][n][0], g.xMin)
for r in f['name'].names:
    if r.nameID in (1, 3, 4, 6, 16): r.string = {6: 'WindingDisplay-Regular'}.get(r.nameID, 'Winding Display')
f.flavor = 'woff2'; f.save(out); print('saved', out)
