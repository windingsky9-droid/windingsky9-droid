"""The chess set, made by code. Five pieces are turned like on a lathe; the knight is carved from a distance field.
One square is 1 unit wide. Nothing here is a downloaded model.

    python scripts/render/chessmen.py bake      # carve the knight again and save knight.npz
"""
import math
import os
import sys

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE, os.path.dirname(HERE)]
KNIGHT = os.path.join(HERE, "knight.npz")


# ---------- outlines for the lathe: (radius, height) ----------
def curve(*pts, n=12):
    """A smooth line through the points (Catmull-Rom)."""
    p = [np.array(q, float) for q in pts]
    p = [2 * p[0] - p[1]] + p + [2 * p[-1] - p[-2]]
    out = []
    for a, b, c, d in zip(p, p[1:], p[2:], p[3:]):
        for t in np.linspace(0, 1, n, endpoint=False):
            out.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return [tuple(q) for q in out] + [tuple(p[-2])]


def arc(r, z, rad, a0, a1, n=12):
    return [(r + rad * math.cos(math.radians(a)), z + rad * math.sin(math.radians(a))) for a in np.linspace(a0, a1, n)]


def bead(r, z, rad):
    return arc(r, z, rad, -90, 90)


def foot(R, k=1.0):
    """The base every piece shares, from the floor up to where the stem starts."""
    s = lambda r, z: (R * r, k * z)
    return ([(0, 0)] + arc(R - .022, .022, .022, -90, 0, 6) + arc(R - .026, k * .075 - .026, .026, 0, 90, 8)
            + curve(s(.90, .080), s(.86, .115), s(.76, .140), s(.70, .175)) + [s(.70, .185)]
            + bead(R * .685, k * .205, .02) + [s(.62, .228)])


def king():
    R = .405
    p = foot(R, 1.08) + curve((.245, .25), (.200, .40), (.150, .66), (.132, .84), (.150, .985))
    p += bead(.205, 1.005, .020) + bead(.225, 1.045, .024) + bead(.180, 1.085, .017)
    p += curve((.142, 1.105), (.150, 1.20), (.188, 1.34), (.232, 1.445)) + arc(.222, 1.462, .017, -20, 95, 8)
    p += curve((.205, 1.482), (.150, 1.520), (.075, 1.548), (.052, 1.556)) + bead(.046, 1.572, .016) + [(.0, 1.590)]
    return p


def queen():
    R = .395
    p = foot(R, 1.05) + curve((.238, .243), (.192, .39), (.140, .62), (.122, .78), (.140, .915))
    p += bead(.195, .935, .019) + bead(.214, .972, .022) + bead(.170, 1.010, .016)
    p += curve((.130, 1.03), (.138, 1.12), (.178, 1.245), (.238, 1.330)) + arc(.228, 1.340, .014, -30, 100, 8)
    p += curve((.205, 1.342), (.150, 1.352), (.085, 1.392), (.040, 1.412)) + [(.0, 1.416)]
    return p


def bishop():
    R = .372
    p = foot(R, 1.0) + curve((.222, .232), (.176, .36), (.122, .55), (.106, .67), (.122, .780))
    p += bead(.176, .798, .018) + bead(.192, .832, .020) + bead(.146, .866, .015)
    p += curve((.108, .884), (.134, .930), (.162, 1.000), (.158, 1.075), (.118, 1.150), (.060, 1.210), (.030, 1.232))
    return p + bead(.026, 1.246, .010) + arc(0, 1.288, .042, -65, 90, 12)


def rook():
    R = .378
    p = foot(R, 1.0) + curve((.232, .232), (.212, .34), (.196, .50), (.198, .64), (.214, .700))
    p += bead(.236, .716, .017) + [(.226, .735)] + curve((.226, .738), (.252, .762), (.272, .782)) + [(.276, .800)]
    p += [(.276, .985)] + arc(.264, .985, .012, 0, 90, 5) + arc(.206, .985, .012, 90, 180, 5) + [(.194, .860), (.0, .850)]
    return p


def pawn():
    R = .322
    p = foot(R, .92) + curve((.192, .213), (.150, .31), (.104, .42), (.094, .485), (.104, .530))
    p += bead(.160, .546, .016) + bead(.170, .572, .017) + [(.112, .592)]
    return p + arc(0, .735, .166, -56, 90, 26)


def pedestal():
    return foot(.392, 1.02) + curve((.246, .236), (.262, .262), (.268, .290)) + arc(.250, .296, .018, 0, 90, 6) + [(0, .314)]


# gold bands: (radius, bottom, top) for flat bands and (radius, height, thickness) for rings
BANDS = {"k": .405, "q": .395, "b": .372, "r": .378, "p": .322, "n": .392}
RINGS = {"k": [(.226, 1.045, .0262)], "q": [(.215, .972, .0242)], "b": [(.193, .832, .0222)], "r": [(.2378, .716, .0192)],
         "p": [(.171, .572, .0190)], "n": [(.2705, .272, .0165)]}
HEIGHT = {"k": 1.80, "q": 1.50, "b": 1.33, "n": 1.24, "r": 1.00, "p": .90}


# ---------- the knight ----------
OUTLINE = [(.262, .300), (.262, .375), (.222, .468), (.152, .548), (.106, .612), (.104, .668), (.150, .706), (.208, .700), (.268, .672),
           (.326, .664), (.374, .684), (.398, .728), (.396, .782), (.362, .832), (.300, .888), (.236, .950), (.186, 1.012), (.146, 1.066),
           (.090, 1.104), (.010, 1.112), (-.082, 1.084), (-.170, 1.020), (-.242, .926), (-.290, .812), (-.312, .690), (-.314, .570),
           (-.300, .450), (-.276, .360), (-.262, .300)]


def carve(step=.0055):
    """Half-thickness as a function of the side view, then a surface where |y| equals it."""
    from scipy import ndimage as nd
    from skimage import draw, measure
    xs, zs = np.arange(-.40, .48, step), np.arange(.27, 1.20, step)
    pts = np.array(curve(*OUTLINE, n=16))
    fine = 4                                                           # draw the outline four times finer, then measure distance
    fx, fz = (pts[:, 0] - xs[0]) / step * fine, (pts[:, 1] - zs[0]) / step * fine
    mask = np.zeros((len(xs) * fine, len(zs) * fine), bool)
    rr, cc = draw.polygon(fx, fz, mask.shape)
    mask[rr, cc] = True
    d = (nd.distance_transform_edt(mask) - nd.distance_transform_edt(~mask)) * step / fine
    d = nd.gaussian_filter(d, fine * .6)[fine // 2::fine, fine // 2::fine][:len(xs), :len(zs)]
    X, Z = np.meshgrid(xs, zs, indexing="ij")
    ss = lambda a, b, v: (lambda t: t * t * (3 - 2 * t))(np.clip((v - a) / (b - a), 0, 1))
    g = lambda x, z, sx, sz=None, rot=0.0: np.exp(-(((X - x) * math.cos(rot) + (Z - z) * math.sin(rot)) / sx) ** 2
                                                  - ((-(X - x) * math.sin(rot) + (Z - z) * math.cos(rot)) / (sz or sx)) ** 2)
    # how fat the body is: a broad chest, a slimmer neck, a head that narrows to the lips
    neck = np.interp(Z, [.27, .40, .55, .70, .85, 1.00, 1.12], [.232, .218, .186, .160, .146, .128, .100])
    along = np.clip(((X - .06) * .82 + (.86 - Z) * .57) / .40, 0, 1)   # 0 at the cheek, 1 at the lips
    head = .148 - .058 * along ** .9
    in_head = ss(.560, .700, Z - .35 * (X - .15)) * ss(-.04, .10, X + .25 * (Z - .8))
    W = neck * (1 - in_head) + head * in_head
    r = .150 * (1 - in_head) + .092 * in_head
    t = np.clip(d / r, 0, 1)
    h = W * np.sqrt(np.clip(1 - (1 - t) ** 2.2, 0, 1))
    # mane: a raised band along the back, cut into locks that sweep down
    back = np.array([q for q in pts if q[0] < .02 or q[1] > 1.10])
    from scipy.spatial import cKDTree
    seg = np.r_[0, np.cumsum(np.hypot(*np.diff(back, axis=0).T))]
    dist, idx = cKDTree(back).query(np.c_[X.ravel(), Z.ravel()])
    dist, s = dist.reshape(X.shape), seg[idx].reshape(X.shape)
    s = nd.gaussian_filter(s, 1.2)
    band = (1 - ss(.112, .150, dist + .018 * np.sin(s * 46 + 1.0))) * ss(.395, .47, Z)
    locks = np.abs(np.sin((s * 1.0 + dist * .95) * 27.0))
    fine_hair = np.sin((s + dist * .95) * 27 * 5.0)
    h = h + band * (.020 * locks ** .55 - .004 + .0018 * fine_hair) * ss(0, .03, d)
    # face
    h += .016 * g(.078, .792, .078, .092) * ss(0, .05, d)                                     # the round cheek
    h -= .012 * (g(.078, .792, .118, .132) - g(.078, .792, .098, .110)).clip(0) * ss(0, .05, d)   # and the line round it
    h += .014 * g(.180, .936, .052, .020, -.75)                                                 # brow
    h -= .021 * g(.170, .900, .034, .021, -.45)                                                 # eye socket
    h += .026 * g(.170, .899, .0185, .0145, -.45)                                               # eyeball
    h -= .010 * g(.262, .842, .070, .020, -.80)                                                 # hollow beside the nose
    h += .010 * g(.352, .772, .036, .030)                                                       # nostril rim
    h -= .030 * g(.362, .772, .0145, .0105, .6)                                                 # nostril
    mouth = np.exp(-((Z - (.722 + .16 * (X - .30) - .9 * (X - .33) ** 2)) / .0068) ** 2) * ss(.235, .275, X)
    h -= .020 * mouth
    h -= .010 * np.exp(-((Z - (.60 + 1.15 * (X - .02))) / .026) ** 2) * ss(-.10, .0, X) * ss(.30, .46, Z) * (1 - in_head)   # neck muscle
    h = nd.gaussian_filter(np.where(d > 0, np.maximum(h, 0), 0), .75)
    ys = np.arange(-.30, .30 + step, step)
    vol = np.abs(ys)[None, :, None] - h[:, None, :]
    vol = np.maximum(vol, -d[:, None, :] * 1.0)
    v, f, _, _ = measure.marching_cubes(vol.astype(np.float32), 0.0, spacing=(step,) * 3)
    v += [xs[0], ys[0], zs[0]]
    v = taubin(v, f, 5)
    return v, f


def taubin(v, f, rounds, a=.5, b=-.53):
    """Smooth without shrinking."""
    from scipy.sparse import coo_matrix
    i, j = np.r_[f[:, 0], f[:, 1], f[:, 2]], np.r_[f[:, 1], f[:, 2], f[:, 0]]
    n = len(v)
    A = coo_matrix((np.ones(2 * len(i)), (np.r_[i, j], np.r_[j, i])), (n, n)).tocsr()
    A.data[:] = 1
    deg = np.asarray(A.sum(1)).ravel()[:, None].clip(1)
    for _ in range(rounds):
        for k in (a, b):
            v = v + k * (A @ v / deg - v)
    return v


def bake():
    v, f = carve()
    np.savez_compressed(KNIGHT, v=np.round(v * 20000).astype(np.int16), f=f.astype(np.int32))
    print("knight", len(v), "points", len(f), "faces", os.path.getsize(KNIGHT) // 1024, "KB")


# ---------- into Blender ----------
def build(kind, body, trim):
    """One piece as a single object standing on z = 0, facing +y."""
    import bpy
    import blendkit as bk
    parts = []
    prof = {"k": king, "q": queen, "b": bishop, "r": rook, "p": pawn, "n": pedestal}[kind]()
    main = bk.lathe(prof, body, segs=128, crisp=38)
    parts.append(main)

    def cut(loc, size, rot=(0, 0, 0)):
        bpy.ops.mesh.primitive_cube_add(size=1, location=loc, rotation=rot)
        c = bpy.context.active_object
        c.scale = size
        m = main.modifiers.new("Cut", "BOOLEAN")
        m.object, m.operation, m.solver = c, "DIFFERENCE", "EXACT"
        return c

    knives = []
    if kind == "r":
        knives = [cut((.24 * math.cos(a), .24 * math.sin(a), .985), (.22, .088, .150), (0, 0, a)) for a in (math.pi * i / 3 for i in range(6))]
    if kind == "b":
        knives = [cut((.125, 0, 1.105), (.20, .40, .030), (0, math.radians(38), 0))]
    if knives:
        bpy.context.view_layer.objects.active = main
        for m in list(main.modifiers):
            bpy.ops.object.modifier_apply(modifier=m.name)
        for k in knives:
            bpy.data.objects.remove(k)
    if kind == "q":                                                      # a coronet: a flared wall cut into nine points, a pearl on each
        parts.append(coronet(body))
        for i in range(9):
            t = math.tau * i / 9
            parts.append(bk.ball((.283 * math.cos(t), .283 * math.sin(t), 1.482), .034, trim, seg=24))
        parts.append(bk.ball((0, 0, 1.462), .062, trim, seg=32))
    if kind == "k":                                                      # the cross
        for a, b, w in (((0, 0, 1.58), (0, 0, 1.80), .030), ((-.082, 0, 1.712), (.082, 0, 1.712), .030)):
            bpy.ops.mesh.primitive_cube_add(size=1, location=tuple((np.array(a) + b) / 2))
            o = bpy.context.active_object
            o.scale = tuple(np.abs(np.array(b) - a) + w * 1.7)
            bpy.ops.object.transform_apply(scale=True)
            bv = o.modifiers.new("Bevel", "BEVEL")
            bv.width, bv.segments = .010, 3
            o.data.materials.append(trim)
            parts.append(o)
    if kind == "n":
        z = np.load(KNIGHT)
        v = z["v"].astype(np.float32) / 20000
        v = np.c_[-v[:, 1], v[:, 0], v[:, 2]]                             # carved facing +x, stands facing +y
        parts.append(bk.mesh("Head", v, z["f"], body, smooth=True))
        for side in (-1, 1):                                             # two ears
            pts = [(side * .060, .076, 1.040), (side * .070, .090, 1.090), (side * .076, .104, 1.140), (side * .072, .118, 1.190)]
            parts.append(ear(pts, body))
    R, k = BANDS[kind], {"k": 1.08, "q": 1.05, "p": .92, "n": 1.02}.get(kind, 1.0)
    parts.append(bk.lathe([(R - .01, .020), (R + .0035, .022), (R + .0035, k * .075 - .024), (R - .01, k * .075 - .022)], trim, segs=128, crisp=30))
    for r, z, t in RINGS[kind]:
        parts.append(bk.torus(r, t, trim, segs=96, sides=16))
        parts[-1].location.z = z
    bpy.context.view_layer.update()
    for o in bpy.context.selected_objects:
        o.select_set(False)
    for o in parts:
        outward(o)
        o.select_set(True)
        bpy.context.view_layer.objects.active = o
        for m in list(o.modifiers):
            bpy.ops.object.modifier_apply(modifier=m.name)
    bpy.context.view_layer.objects.active = main
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    bpy.ops.object.join()
    main.name = "piece_" + kind
    return main


def outward(o):
    """Make every surface face out. Cycles does not mind, a browser does."""
    me = o.data
    me.calc_loop_triangles()
    co, tri = np.empty(len(me.vertices) * 3, np.float32), np.empty(len(me.loop_triangles) * 3, np.int32)
    me.vertices.foreach_get("co", co)
    me.loop_triangles.foreach_get("vertices", tri)
    a, b, c = (co.reshape(-1, 3)[tri.reshape(-1, 3)[:, i]] for i in range(3))
    if np.einsum("ij,ij->i", a, np.cross(b, c)).sum() < 0:
        me.flip_normals()


def coronet(mat, n=9, steps=216):
    """The queen's crown wall: inside and outside surface, the top edge rising and falling n times."""
    import blendkit as bk
    a = np.arange(steps) / steps * math.tau
    top = 1.372 + .088 * (.5 + .5 * np.cos(a * n)) ** 1.35
    rows = []
    for u, r in ((0, .226), (.35, .240), (.7, .258), (1, .276)):                 # up the outside
        rows.append(np.c_[r * np.cos(a), r * np.sin(a), 1.322 + (top - 1.322) * u])
    for u, r in ((1, .254), (.6, .234), (.2, .212), (0, .200)):                  # down the inside
        rows.append(np.c_[r * np.cos(a), r * np.sin(a), 1.322 + (top - 1.322) * u])
    return bk.mesh("Coronet", np.concatenate(rows), bk.grid_faces(len(rows), steps, True, True)[:, ::-1], mat)


def ear(pts, mat):
    import blendkit as bk
    P = np.array(pts, float)
    rows, n = [], 20
    for (c, t, w) in zip(P, np.linspace(0, 1, len(P)), (.044, .050, .036, .004)):
        a = np.linspace(0, math.tau, n, endpoint=False)
        dent = np.where(np.sin(a) > .35, .45, 1.0) if 0 < t < 1 else 1.0
        rows.append(np.c_[c[0] + w * np.cos(a), c[1] + w * 1.05 * np.sin(a) * dent, np.full(n, c[2])])
    fine = []
    for i in range(len(rows) - 1):
        for u in np.linspace(0, 1, 7, endpoint=False):
            fine.append(rows[i] * (1 - u) + rows[i + 1] * u)
    fine.append(rows[-1])
    V = np.concatenate(fine)
    return bk.mesh("Ear", V, bk.grid_faces(len(fine), n, wrap_v=True), mat)


if __name__ == "__main__":
    if sys.argv[-1] == "bake":
        bake()
