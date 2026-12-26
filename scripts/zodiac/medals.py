"""The twelve signs as cast gold medals over engraved enamel, path-traced in Blender.

    python medals.py key out.png size samples [angle]      a picture, clear background
    python medals.py key folder  size samples maps         what play/zodiac.html needs to light the medal live:
                                                           key-n.webp  slope x | slope y | hollows, side by side
                                                           key-c.webp  colours and outline

Thirty beads run round every rim, because a sign is thirty degrees of the Sun's path. The enamel shows the
sign's element: ruby for fire, emerald for earth, amethyst for air, sapphire for water. The engraving under
it is guilloche, the turned-metal pattern jewellers lay under clear enamel so that it shimmers.
"""
import json
import math
import sys
from pathlib import Path

import bpy
import numpy as np

HERE = Path(__file__).resolve().parent
sys.path[:0] = [str(HERE.parent), str(HERE.parent / "saxon")]
import blendkit as B  # noqa: E402
import shields as S  # noqa: E402

DATA = json.loads((HERE / "signs.json").read_text())
STONE = dict(fire=("#e0202c", "#4a040b"), earth=("#0fa862", "#02361f"), air=("#a14fe0", "#2c0a4d"), water=("#1f74e6", "#04174d"))
SIGNS = {                       # element, how wide the figure is, where it sits
    "aries": ("fire", 1.16, (.02, .06)), "taurus": ("earth", 1.22, (0, .05)), "gemini": ("air", 1.16, (0, .07)),
    "cancer": ("water", 1.30, (0, .04)), "leo": ("fire", 1.22, (.02, .06)), "virgo": ("earth", 1.14, (0, .06)),
    "libra": ("air", 1.20, (0, .07)), "scorpio": ("water", 1.20, (0, .06)), "sagittarius": ("fire", 1.20, (0, .06)),
    "capricorn": ("earth", 1.14, (.03, .06)), "aquarius": ("air", 1.14, (.0, .07)), "pisces": ("water", 1.20, (0, .05)),
}


def loops(paths):
    from svgelements import Path as SVG
    out = []
    for d in paths:
        for sub in SVG(d).as_subpaths():
            p = SVG(sub)
            n = max(24, int(p.length(error=1e-3) / 3))
            out.append(np.array([[c.x, c.y] for c in (p.point(t) for t in np.linspace(0, 1, n, endpoint=False))]) / 512)
    return out


def enamel(bright, deep, waves=96, sway=2.4, rings=20):
    m, b, g = B.principled("Enamel", B.hexc(bright), Metallic=.9, Roughness=.27, Coat_Weight=.10, Coat_Roughness=.20)
    at = g("TexCoord").outputs["Object"]
    xyz, r = g("SeparateXYZ", at), g("VectorMath", at, op="LENGTH").outputs["Value"]
    turn = g("Math", g("Math", xyz.outputs[1], xyz.outputs[0], op="ARCTAN2"), float(waves), op="MULTIPLY")
    wob = g("Math", g("Math", g("Math", r, float(rings), op="MULTIPLY"), op="SINE"), sway, op="MULTIPLY")
    cut = g("Math", g("Math", turn, wob, op="ADD"), op="SINE")
    bump = g("Bump")
    bump.inputs["Strength"].default_value, bump.inputs["Distance"].default_value = .55, .006
    m.node_tree.links.new(cut.outputs[0], bump.inputs["Height"])
    m.node_tree.links.new(bump.outputs[0], b.inputs["Normal"])
    edge = g("MapRange", r)
    for i, v in enumerate((.25, .90, 0, 1), 1):
        edge.inputs[i].default_value = v
    mix = g("Mix", data_type="RGBA")
    m.node_tree.links.new(edge.outputs[0], mix.inputs[0])
    mix.inputs[6].default_value, mix.inputs[7].default_value = (*B.hexc(bright), 1), (*B.hexc(deep), 1)
    m.node_tree.links.new(mix.outputs[2], b.inputs["Base Color"])
    return m


def cast(paths, size, mat, parent, at=(0, 0), z=None):
    """A drawing swollen into metal. It follows the dome of the medal, or lies flat at height z."""
    h, d = S.swell(loops(paths))
    n = len(h)
    keep = d > -.006
    ys, xs = np.nonzero(keep)
    x, y = ((xs + .5) / n - .5) * size + at[0], (.5 - (ys + .5) / n) * size + at[1]
    top = (S.DOME * (1 - x ** 2 - y ** 2) if z is None else z) + h[ys, xs] * size
    idx = -np.ones(keep.shape, int)
    idx[keep] = np.arange(len(ys))
    q = np.stack([idx[1:, :-1], idx[1:, 1:], idx[:-1, 1:], idx[:-1, :-1]], -1).reshape(-1, 4)
    return B.mesh("Figure", np.stack([x, y, top], 1), q[(q >= 0).all(1)], mat, parent)


def salon():
    """Round soft lamps, so the varnish carries a glow and never the hard corner of a studio light."""
    B.sky(B.hexc("#0d0f16"), B.hexc("#27324d"), .7)
    for loc, power, col, size in (((-2.7, 3.1, 4.0), 290, (1.0, .84, .62), 2.6), ((3.6, .6, 2.0), 190, (.52, .70, 1.0), 2.2),
                                  ((.6, -3.6, 3.2), 120, (1.0, .72, .46), 2.4), ((.9, 1.5, 6.4), 46, (1.0, .95, .88), .6)):
        B.area(loc, power, col, size).data.shape = "DISK"


def medal(key, parent=None):
    element, size, at = SIGNS[key]
    root = B.empty(key, parent=parent)
    gilt = S.metal("#ffcb69", "#4d2507", .17, .03, 24, .2)
    shine = B.principled("Shine", B.hexc("#ffd987"), Metallic=1.0, Roughness=.12)[0]
    rings, segs = 40, 240
    r, a = np.linspace(0, .9, rings), np.arange(segs) / segs * B.TAU
    x, y = np.outer(np.cos(a), r).ravel(), np.outer(np.sin(a), r).ravel()
    B.mesh("Enamel", np.stack([x, y, S.DOME * (1 - x ** 2 - y ** 2)], 1), B.grid_faces(segs, rings, True), enamel(*STONE[element]), root)
    B.lathe([(.855, -.05), (.855, .058), (.864, .074), (.876, .074), (.884, .056), (.968, .056), (.976, .074), (.996, .074), (1.012, .052), (1.012, -.05)], gilt, root, 300, crisp=24)

    v, f = B.ball_template(18)                                       # thirty beads, with a little bar between each two
    ang = math.pi / 2 - (np.arange(30) + .5) / 30 * B.TAU
    def spots(q): return np.stack([.926 * np.cos(q), .926 * np.sin(q), np.full(len(q), .064)], 1)
    B.scatter((v, f), (spots(ang), np.full(30, .0345), np.tile(np.eye(3), (30, 1, 1))), shine, root, "Beads")
    bars = math.pi / 2 - np.arange(30) / 30 * B.TAU
    B.scatter((v * [1, .30, .5], f), (spots(bars), np.full(30, .040), np.stack([np.array(B.spin_z(q + math.pi / 2))[:3, :3] for q in bars])), shine, root, "Bars")

    seal = (0, -.915)                                                # the sign's own mark, on a small seal at the foot
    dark = B.principled("Night", B.hexc("#0a1030"), Roughness=.18, Coat_Weight=1.0, Coat_Roughness=.02)[0]
    plate = B.lathe([(.001, -.04), (.150, -.04), (.150, .088), (.140, .096), (.001, .100)], dark, root, 120, crisp=30)
    plate.location = (*seal, 0)
    for R, w, z in ((.147, .017, .090),):
        B.torus(R, w, gilt, root, 160, 14).location = (*seal, z)
    cast(DATA[key]["glyph"], .205, gilt, root, seal, .098)
    cast(DATA[key]["d"], size, gilt, root, at)
    return root


def glow(what):
    """Swap every material for a plain light that shows one thing: its slope, its hollows or its colour."""
    for m in bpy.data.materials:
        t = m.node_tree
        b = next((n for n in t.nodes if n.type == "BSDF_PRINCIPLED"), None)
        if not b:
            continue
        out = next(n for n in t.nodes if n.type == "OUTPUT_MATERIAL")
        e = t.nodes.new("ShaderNodeEmission")
        if what == "slope":
            nor, half = b.inputs["Normal"], t.nodes.new("ShaderNodeVectorMath")
            half.operation, half.inputs[1].default_value, half.inputs[2].default_value = "MULTIPLY_ADD", (.5, .5, .5), (.5, .5, .5)
            src = nor.links[0].from_socket if nor.is_linked else t.nodes.new("ShaderNodeNewGeometry").outputs["Normal"]
            t.links.new(src, half.inputs[0])
            t.links.new(half.outputs[0], e.inputs[0])
        elif what == "hollow":
            ao = t.nodes.new("ShaderNodeAmbientOcclusion")
            ao.samples, ao.inputs["Distance"].default_value = 8, .35
            t.links.new(ao.outputs["AO"], e.inputs[0])
        else:
            col = b.inputs["Base Color"]
            if col.is_linked:
                t.links.new(col.links[0].from_socket, e.inputs[0])
            else:
                e.inputs[0].default_value = col.default_value
        t.links.new(e.outputs[0], out.inputs[0])


def maps(key, folder, size, samples):
    from PIL import Image
    sc, got = bpy.context.scene, {}
    sc.cycles.use_denoising, sc.view_settings.look, sc.render.dither_intensity = False, "None", 1
    for what, view in (("slope", "Raw"), ("hollow", "Raw"), ("colour", "Standard")):
        sc.view_settings.view_transform = view
        glow(what)
        sc.render.filepath = str(folder / f"{key}-{what}.png")
        bpy.ops.render.render(write_still=True)
        got[what] = Image.open(sc.render.filepath).convert("RGBA")
    (nx, ny, _, _), hollow = got["slope"].split(), got["hollow"].split()[0]
    wide = Image.new("L", (size * 3, size))
    for i, im in enumerate((nx, ny, hollow)):
        wide.paste(im, (i * size, 0))
    wide.save(folder / f"{key}-n.webp", quality=84, method=6)
    got["colour"].save(folder / f"{key}-c.webp", quality=84, method=6)
    for what in got:
        (folder / f"{key}-{what}.png").unlink()


if __name__ == "__main__":
    key, out, size, samples, *rest = sys.argv[1:]
    sc = B.setup("", int(size), int(size), int(samples), transparent=True)
    salon()
    root = medal(key)
    B.camera((0, -.03, 8.2), (0, -.03, 0), 134)
    if rest == ["maps"]:
        maps(key, Path(out).resolve(), int(size), int(samples))
        sys.exit()
    S.pose(root, float(rest[0]) if rest else -14)
    sc.render.filepath = str(Path(out).resolve())
    bpy.ops.render.render(write_still=True)
