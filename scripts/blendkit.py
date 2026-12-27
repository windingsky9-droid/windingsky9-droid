"""Small Blender toolkit shared by hero_scene.py and math_code.py: numpy arrays in, path-traced pictures out.

Works both as `blender -b -P script.py -- args` and with the `bpy` module (`python script.py args`).
"""
import math
import re
import sys

import bpy
import numpy as np
from mathutils import Matrix, Vector

TAU = 2 * math.pi


def args():
    return sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else sys.argv[1:]


# ---------- colour ----------
def lin(c):
    """sRGB (0-1, scalar or array) to the linear light Blender works in."""
    c = np.asarray(c, float)
    return np.where(c <= 0.04045, c / 12.92, ((np.maximum(c, 0) + 0.055) / 1.055) ** 2.4)


def hexc(h):
    h = h.lstrip("#")
    return tuple(float(lin(int(h[i:i + 2], 16) / 255)) for i in (0, 2, 4))


def ramp(stops, x):
    """Colours for an array of x in 0..1, read off a list of hex stops."""
    s = np.array([hexc(c) for c in stops])
    x = np.clip(np.asarray(x, float), 0, 1) * (len(s) - 1)
    i = np.minimum(x.astype(int), len(s) - 2)
    f = (x - i)[..., None]
    return s[i] * (1 - f) + s[i + 1] * f


# ---------- scene ----------
def setup(out, w, h, samples, transparent=False, threads=0, look="AgX - Medium High Contrast"):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.engine, sc.cycles.device, sc.cycles.samples = "CYCLES", "CPU", samples
    sc.cycles.use_adaptive_sampling, sc.cycles.use_denoising = True, True
    sc.cycles.adaptive_threshold = 0.02
    sc.cycles.max_bounces, sc.cycles.transmission_bounces, sc.cycles.transparent_max_bounces = 10, 10, 16
    sc.cycles.sample_clamp_indirect = 8
    sc.render.resolution_x, sc.render.resolution_y, sc.render.resolution_percentage = w, h, 100
    sc.render.film_transparent = transparent
    sc.render.image_settings.file_format = "PNG"
    sc.render.image_settings.color_mode = "RGBA" if transparent else "RGB"
    sc.render.filepath = out
    sc.render.use_persistent_data = True
    if threads:
        sc.render.threads_mode, sc.render.threads = "FIXED", threads
    sc.view_settings.view_transform, sc.view_settings.look = "AgX", look
    return sc


def link(ob, parent=None):
    bpy.context.scene.collection.objects.link(ob)
    if parent is not None:
        ob.parent = parent
    return ob


def empty(name, loc=(0, 0, 0), rot=(0, 0, 0), parent=None):
    ob = link(bpy.data.objects.new(name, None), parent)
    ob.location, ob.rotation_euler = loc, rot
    return ob


def aim(ob, target):
    ob.rotation_euler = (Vector(target) - ob.location).to_track_quat("-Z", "Y").to_euler()


def camera(loc, target, lens=50, fstop=None, focus=None, near=0.05, far=5000):
    cd = bpy.data.cameras.new("Camera")
    cd.lens, cd.clip_start, cd.clip_end = lens, near, far
    ob = link(bpy.data.objects.new("Camera", cd))
    ob.location = loc
    aim(ob, target)
    bpy.context.scene.camera = ob
    if fstop:
        cd.dof.use_dof, cd.dof.aperture_fstop = True, fstop
        cd.dof.focus_distance = (Vector(focus or target) - Vector(loc)).length
    return ob


def area(loc, power, col, size, target=(0, 0, 0), size_y=None):
    d = bpy.data.lights.new("Area", "AREA")
    d.energy, d.color, d.size = power, col, size
    if size_y:
        d.shape, d.size_y = "RECTANGLE", size_y
    ob = link(bpy.data.objects.new("Area", d))
    ob.location = loc
    aim(ob, target)
    return ob


def sky(low, high, strength=1.0):
    """A plain vertical gradient, enough to give metal something to reflect."""
    w = bpy.data.worlds.new("Sky")
    bpy.context.scene.world = w
    w.use_nodes = True
    g = Graph(w.node_tree)
    z = g("SeparateXYZ", g("TexCoord").outputs["Generated"]).outputs[2]
    fac = g("MapRange", z)
    fac.inputs[1].default_value, fac.inputs[2].default_value = -1, 1
    cr = g("ValToRGB", fac.outputs[0])
    cr.color_ramp.elements[0].color, cr.color_ramp.elements[1].color = (*low, 1), (*high, 1)
    bg = w.node_tree.nodes["Background"]
    bg.inputs[1].default_value = strength
    w.node_tree.links.new(cr.outputs[0], bg.inputs[0])


# ---------- materials ----------
class Graph:
    """g("Math", a, b, op="SINE") adds a node and wires or sets its inputs in order."""

    def __init__(self, tree):
        self.tree = tree

    def __call__(self, kind, *inputs, **props):
        n = self.tree.nodes.new("ShaderNode" + kind)
        for k, v in props.items():
            setattr(n, "operation" if k == "op" else k, v)
        for sock, v in zip(n.inputs, inputs):
            if v is None:
                continue
            if isinstance(v, bpy.types.Node):
                v = v.outputs[0]
            if isinstance(v, bpy.types.NodeSocket):
                self.tree.links.new(v, sock)
            else:
                sock.default_value = v
        return n


def principled(name, col, **kw):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*col, 1)
    for k, v in kw.items():
        b.inputs[k.replace("_", " ")].default_value = v
    return m, b, Graph(m.node_tree)


def vertex_colour(name="Col", **kw):
    m, b, g = principled("Painted", (1, 1, 1), **kw)
    m.node_tree.links.new(g("VertexColor", layer_name=name).outputs[0], b.inputs["Base Color"])
    return m


def gold(tint="#f0b95c", rough=0.17, hammer=0.0, scale=3.0):
    m, b, g = principled("Gold", hexc(tint), Metallic=1.0, Roughness=rough)
    n = g("TexNoise", g("TexCoord").outputs["Object"])
    n.inputs["Scale"].default_value, n.inputs["Detail"].default_value = 9.0, 6.0
    r = g("MapRange", n.outputs[0])
    r.inputs[1].default_value, r.inputs[2].default_value = 0.3, 0.7
    r.inputs[3].default_value, r.inputs[4].default_value = rough * 0.7, rough * 1.5
    m.node_tree.links.new(r.outputs[0], b.inputs["Roughness"])
    if hammer:
        v = g("TexVoronoi", g("TexCoord").outputs["Object"], feature="SMOOTH_F1")
        v.inputs["Scale"].default_value = scale
        bump = g("Bump", hammer, 0.05, None, v.outputs[0])
        m.node_tree.links.new(bump.outputs[0], b.inputs["Normal"])
    return m


# ---------- geometry ----------
def mesh(name, verts, faces, mat, parent=None, smooth=True, colours=None):
    """Build a mesh from an (n, 3) array and an (m, 3 or 4) index array."""
    verts, faces = np.asarray(verts, np.float32), np.asarray(faces, np.int32)
    k = faces.shape[1]
    me = bpy.data.meshes.new(name)
    me.vertices.add(len(verts))
    me.vertices.foreach_set("co", verts.ravel())
    me.loops.add(faces.size)
    me.loops.foreach_set("vertex_index", faces.ravel())
    me.polygons.add(len(faces))
    me.polygons.foreach_set("loop_start", np.arange(0, faces.size, k, dtype=np.int32))
    me.polygons.foreach_set("loop_total", np.full(len(faces), k, np.int32))
    if smooth:
        me.polygons.foreach_set("use_smooth", np.ones(len(faces), bool))
    me.update(calc_edges=True)
    if colours is not None:
        a = me.color_attributes.new("Col", "FLOAT_COLOR", "POINT")
        rgba = np.ones((len(verts), 4), np.float32)
        rgba[:, :3] = colours
        a.data.foreach_set("color", rgba.ravel())
    if mat:
        me.materials.append(mat)
    return link(bpy.data.objects.new(name, me), parent)


def grid_faces(nu, nv, wrap_u=False, wrap_v=False):
    """Quads of an nu x nv vertex grid, stitched shut where asked."""
    u, v = np.meshgrid(np.arange(nu if wrap_u else nu - 1), np.arange(nv if wrap_v else nv - 1), indexing="ij")
    u, v, u1, v1 = u.ravel(), v.ravel(), (u.ravel() + 1) % nu, (v.ravel() + 1) % nv
    return np.stack([u * nv + v, u1 * nv + v, u1 * nv + v1, u * nv + v1], 1)


def lathe(profile, mat, parent=None, segs=360, crisp=32):
    """Spin a closed (r, z) outline about the z axis."""
    p = np.asarray(profile, float)
    a = np.arange(segs) / segs * TAU
    v = np.stack([np.outer(np.cos(a), p[:, 0]), np.outer(np.sin(a), p[:, 0]), np.tile(p[:, 1], (segs, 1))], -1)
    ob = mesh("Lathe", v.reshape(-1, 3), grid_faces(segs, len(p), True, True), mat, parent)
    if crisp:
        e = ob.modifiers.new("Crisp", "EDGE_SPLIT")
        e.split_angle = math.radians(crisp)
    return ob


def torus(R, r, mat, parent=None, segs=360, sides=24, rot=(0, 0, 0)):
    b = np.arange(sides) / sides * TAU
    ob = lathe(np.stack([R + r * np.cos(b), r * np.sin(b)], 1), mat, parent, segs, crisp=0)
    ob.rotation_euler = rot
    return ob


def tube(pts, radius, mat, parent=None, closed=False, sides=12, colours=None):
    """Sweep a circle along a polyline with a rotation-minimising frame, so the tube never twists or pinches."""
    p = np.asarray(pts, float)
    n = len(p)
    t = (np.roll(p, -1, 0) - np.roll(p, 1, 0)) if closed else np.gradient(p, axis=0)
    t /= np.linalg.norm(t, axis=1, keepdims=True) + 1e-12
    nrm = np.empty_like(p)
    ref = np.cross(t[0], (0, 0, 1.0) if abs(t[0][2]) < 0.9 else (1.0, 0, 0))
    nrm[0] = ref / np.linalg.norm(ref)
    for i in range(1, n):
        q = nrm[i - 1] - t[i] * (nrm[i - 1] @ t[i])
        nrm[i] = q / (np.linalg.norm(q) + 1e-12)
    bi = np.cross(t, nrm)
    if closed:  # spread the leftover twist along the whole loop
        q = nrm[-1] - t[0] * (nrm[-1] @ t[0])
        twist = math.atan2(q @ bi[0], q @ nrm[0])
        a = -twist * np.arange(n) / n
        nrm, bi = (nrm * np.cos(a)[:, None] + bi * np.sin(a)[:, None],
                   bi * np.cos(a)[:, None] - nrm * np.sin(a)[:, None])
    r = np.broadcast_to(np.asarray(radius, float), (n,))[:, None, None]
    a = np.arange(sides) / sides * TAU
    v = p[:, None] + r * (np.cos(a)[None, :, None] * nrm[:, None] + np.sin(a)[None, :, None] * bi[:, None])
    c = None if colours is None else np.repeat(np.asarray(colours)[:, None], sides, 1).reshape(-1, 3)
    return mesh("Tube", v.reshape(-1, 3), grid_faces(n, sides, closed, True), mat, parent, colours=c)


def ball(loc, r, mat, parent=None, seg=64):
    a, b = np.arange(seg) / seg * TAU, np.linspace(0.0, math.pi, seg // 2 + 1)
    v = np.stack([np.outer(np.cos(a), np.sin(b)), np.outer(np.sin(a), np.sin(b)), np.tile(np.cos(b), (seg, 1))], -1)
    ob = mesh("Ball", v.reshape(-1, 3) * r, grid_faces(seg, len(b), True), mat, parent)
    ob.location = loc
    return ob


def scatter(template, places, mat, parent=None, name="Scatter", colours=None):
    """Many copies of one small (verts, faces) template; places is (n, 3) positions with an (n,) scale, (n, 3, 3) turn."""
    tv, tf = template
    pos, size, turn = places
    v = np.einsum("nij,kj->nki", turn, tv) * np.asarray(size)[:, None, None] + np.asarray(pos)[:, None]
    f = (tf[None] + np.arange(len(pos))[:, None, None] * len(tv)).reshape(-1, tf.shape[1])
    c = None if colours is None else np.repeat(np.asarray(colours)[:, None], len(tv), 1).reshape(-1, 3)
    return mesh(name, v.reshape(-1, 3), f, mat, parent, colours=c)


def ball_template(seg=16):
    a, b = np.arange(seg) / seg * TAU, np.linspace(0.0, math.pi, seg // 2 + 1)
    v = np.stack([np.outer(np.cos(a), np.sin(b)), np.outer(np.sin(a), np.sin(b)), np.tile(np.cos(b), (seg, 1))], -1)
    return v.reshape(-1, 3), grid_faces(seg, len(b), True)


def outline(d, steps=10):
    """An SVG path (M L H V Q T Z, absolute) as a list of closed point loops."""
    loops, cur, p, q = [], [], np.zeros(2), None
    for cmd, body in re.findall(r"([MLHVQTZ])([^MLHVQTZ]*)", d):
        n = [float(x) for x in re.findall(r"-?\d+\.?\d*", body)]
        if cmd == "M":
            cur = [np.array(n[:2])]
            loops.append(cur)
            p = cur[0]
        elif cmd in "LHV":
            for x in (zip(n[::2], n[1::2]) if cmd == "L" else n):
                p = np.array(x) if cmd == "L" else np.array([x, p[1]] if cmd == "H" else [p[0], x])
                cur.append(p)
        elif cmd in "QT":
            for x in (zip(*[iter(n)] * 4) if cmd == "Q" else zip(*[iter(n)] * 2)):
                c = np.array(x[:2]) if cmd == "Q" else (p if q is None else 2 * p - q)
                e = np.array(x[-2:])
                s = np.linspace(0, 1, steps + 1)[1:, None]
                cur.extend((1 - s) ** 2 * p + 2 * s * (1 - s) * c + s ** 2 * e)
                p, q = e, c
        if cmd not in "QT":
            q = None
    return [np.array(k) for k in loops if len(k) > 2]


def relief(loops, height, depth, bevel, mat, parent=None):
    """Flat outlines raised into a bevelled solid, centred on the origin and scaled to the given height."""
    pts = np.concatenate(loops)
    lo, hi = pts.min(0), pts.max(0)
    s, mid = height / max(hi - lo), (lo + hi) / 2
    cu = bpy.data.curves.new("Relief", "CURVE")
    cu.dimensions, cu.fill_mode, cu.extrude, cu.bevel_depth, cu.bevel_resolution = "2D", "BOTH", depth, bevel, 3
    for k in loops:
        k = (k - mid) * s
        if np.allclose(k[0], k[-1]):
            k = k[:-1]
        sp = cu.splines.new("POLY")
        sp.points.add(len(k) - 1)
        sp.points.foreach_set("co", np.column_stack([k, np.zeros(len(k)), np.ones(len(k))]).ravel())
        sp.use_cyclic_u = True
    cu.materials.append(mat)
    return link(bpy.data.objects.new("Relief", cu), parent)


def spin_z(a):
    return Matrix.Rotation(a, 4, "Z")
