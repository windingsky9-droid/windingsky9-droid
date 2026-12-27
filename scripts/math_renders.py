"""Math, path-traced: the Hopf fibration, a Lorenz attractor, a T(3,7) torus knot, a zodiac armillary,
chess on a Mobius strip, a Klein bottle, a complex-function landscape, a Menger sponge and the profile avatar.

Rendered with Blender's Cycles (tested with 4.x and 5.3):
    blender -b -P scripts/math_renders.py -- <scene> <out.png> [width height samples]
or, with the bpy wheel instead of the app:
    python scripts/math_renders.py -- <scene> <out.png> [width height samples]
Scenes: hopf, lorenz, knot, zodiac, mobius, klein, complex, menger, avatar
The zodiac dial with every aspect has its own file, zodiac_dial.py.
"""
import colorsys
import json
import math
import sys

import bpy      # first: the bpy wheel only offers bmesh and mathutils once it is loaded
import bmesh
from mathutils import Matrix, Quaternion, Vector

argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
SCENE = argv[0] if argv else "hopf"
OUT = argv[1] if len(argv) > 1 else f"/tmp/{SCENE}.png"
W = int(argv[2]) if len(argv) > 2 else 1600
H = int(argv[3]) if len(argv) > 3 else 900
SAMPLES = int(argv[4]) if len(argv) > 4 else 128
TAU = 2 * math.pi


# ---------- colour ----------
def lin(c):
    """sRGB channel (0-1) to the linear value Blender's colour sockets expect."""
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def hexc(h):
    h = h.lstrip("#")
    return tuple(lin(int(h[i:i + 2], 16) / 255) for i in (0, 2, 4))


def pastel(hue, sat=0.5, val=1.0):
    return tuple(lin(c) for c in colorsys.hsv_to_rgb(hue % 1.0, sat, val))


def ramp(stops, x):
    """Linear interpolation through a list of colours, x in 0..1."""
    x = min(max(x, 0.0), 1.0) * (len(stops) - 1)
    i = min(int(x), len(stops) - 2)
    f = x - i
    return tuple(a + (b - a) * f for a, b in zip(stops[i], stops[i + 1]))


# ---------- scene ----------
def setup():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    sc.cycles.device = "CPU"
    sc.cycles.samples = SAMPLES
    sc.cycles.use_adaptive_sampling = True
    sc.cycles.use_denoising = True
    sc.cycles.max_bounces = 10
    sc.cycles.transmission_bounces = 10
    sc.render.resolution_x, sc.render.resolution_y = W, H
    sc.render.resolution_percentage = 100
    sc.render.image_settings.file_format = "PNG"
    sc.render.filepath = OUT
    if hasattr(sc.render, "compositor_device"):
        sc.render.compositor_device = "CPU"                   # works on a machine with no graphics card
    sc.view_settings.view_transform = "AgX"
    for look in ("AgX - Medium High Contrast", "Medium High Contrast"):
        try:
            sc.view_settings.look = look
            break
        except TypeError:
            pass
    return sc


def world(bottom, top, stars=1.6, strength=1.0):
    """A dark gradient sky with a sparse star field (Voronoi cells on the view direction)."""
    w = bpy.data.worlds.new("Sky")
    bpy.context.scene.world = w
    w.use_nodes = True
    nt, N, L = w.node_tree, w.node_tree.nodes, w.node_tree.links
    N.clear()
    out, bg = N.new("ShaderNodeOutputWorld"), N.new("ShaderNodeBackground")
    tc, sep = N.new("ShaderNodeTexCoord"), N.new("ShaderNodeSeparateXYZ")
    L.new(tc.outputs["Generated"], sep.inputs[0])
    mr = N.new("ShaderNodeMapRange")
    mr.inputs["From Min"].default_value, mr.inputs["From Max"].default_value = -0.6, 0.9
    L.new(sep.outputs["Z"], mr.inputs["Value"])
    grad = N.new("ShaderNodeValToRGB")
    grad.color_ramp.elements[0].color = (*bottom, 1)
    grad.color_ramp.elements[1].color = (*top, 1)
    L.new(mr.outputs["Result"], grad.inputs["Fac"])
    vor = N.new("ShaderNodeTexVoronoi")
    vor.inputs["Scale"].default_value = 140
    L.new(tc.outputs["Generated"], vor.inputs["Vector"])
    near = N.new("ShaderNodeMath"); near.operation = "LESS_THAN"; near.inputs[1].default_value = 0.06
    L.new(vor.outputs["Distance"], near.inputs[0])
    sepc = N.new("ShaderNodeSeparateColor")
    L.new(vor.outputs["Color"], sepc.inputs[0])
    keep = N.new("ShaderNodeMath"); keep.operation = "GREATER_THAN"; keep.inputs[1].default_value = 0.62
    L.new(sepc.outputs[0], keep.inputs[0])
    star = N.new("ShaderNodeMath"); star.operation = "MULTIPLY"
    L.new(near.outputs[0], star.inputs[0]); L.new(keep.outputs[0], star.inputs[1])
    bright = N.new("ShaderNodeMath"); bright.operation = "MULTIPLY"; bright.inputs[1].default_value = stars
    L.new(star.outputs[0], bright.inputs[0])
    add = N.new("ShaderNodeMix"); add.data_type = "RGBA"; add.blend_type = "ADD"
    add.inputs[0].default_value = 1.0
    L.new(grad.outputs["Color"], add.inputs[6])
    L.new(bright.outputs[0], add.inputs[7])
    L.new(add.outputs[2], bg.inputs["Color"])
    bg.inputs["Strength"].default_value = strength
    L.new(bg.outputs[0], out.inputs[0])


def link(ob):
    bpy.context.collection.objects.link(ob)
    return ob


def aim(ob, target):
    ob.rotation_euler = (Vector(target) - ob.location).to_track_quat("-Z", "Y").to_euler()


def camera(loc, target=(0, 0, 0), lens=50, fstop=None):
    cd = bpy.data.cameras.new("Camera")
    cd.lens = lens
    ob = link(bpy.data.objects.new("Camera", cd))
    ob.location = loc
    aim(ob, target)
    bpy.context.scene.camera = ob
    if fstop:
        cd.dof.use_dof = True
        cd.dof.aperture_fstop = fstop
        cd.dof.focus_distance = (Vector(target) - Vector(loc)).length
    return ob


def area(loc, power, rgb, size=4.0, target=(0, 0, 0)):
    ld = bpy.data.lights.new("Area", "AREA")
    ld.energy, ld.color, ld.size = power, rgb, size
    ob = link(bpy.data.objects.new("Area", ld))
    ob.location = loc
    aim(ob, target)
    return ob


def material(rgb, rough=0.3, coat=0.6, emit=0.0, metal=0.0, glass=0.0, ior=1.45):
    m = bpy.data.materials.new("Mat")
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*rgb, 1)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    b.inputs["Coat Weight"].default_value = coat
    b.inputs["Coat Roughness"].default_value = 0.04
    b.inputs["Transmission Weight"].default_value = glass
    b.inputs["IOR"].default_value = ior
    if emit:
        b.inputs["Emission Color"].default_value = (*rgb, 1)
        b.inputs["Emission Strength"].default_value = emit
    return m


def tube(pts, radius, mat, closed=False, res=4):
    """A round tube along a polyline: a bevelled curve."""
    cu = bpy.data.curves.new("Tube", "CURVE")
    cu.dimensions, cu.bevel_depth, cu.bevel_resolution, cu.use_fill_caps = "3D", radius, res, True
    sp = cu.splines.new("POLY")
    sp.points.add(len(pts) - 1)
    for p, co in zip(sp.points, pts):
        p.co = (*co, 1.0)
    sp.use_cyclic_u = closed
    ob = link(bpy.data.objects.new("Tube", cu))
    cu.materials.append(mat)
    return ob


def gradient_tube(pts, radius, colors, chunks, closed=False, **mat_kw):
    """A tube whose colour flows along its length, built from short overlapping pieces."""
    n = len(pts)
    step = n / chunks
    for k in range(chunks):
        a = int(k * step)
        b = int((k + 1) * step) + 1
        seg = pts[a:b] if b <= n else pts[a:] + (pts[: b - n] if closed else [])
        if len(seg) > 1:
            tube(seg, radius, material(ramp(colors, k / max(chunks - 1, 1)), **mat_kw))


def sphere(loc, r, mat, scale=(1, 1, 1), rot=None, seg=48):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r, location=loc, segments=seg, ring_count=seg // 2)
    ob = bpy.context.active_object
    ob.scale = scale
    if rot is not None:
        ob.rotation_mode = "QUATERNION"
        ob.rotation_quaternion = rot
    bpy.ops.object.shade_smooth()
    ob.data.materials.append(mat)
    return ob


PALETTE = [hexc(c) for c in ("#7cf0c8", "#8fd3ff", "#b9a4ff", "#ff9ec7", "#ffcf6e")]
VIVID = [hexc(c) for c in ("#3fe3b4", "#4cb6ff", "#9b7bff", "#ff6db0", "#ffc24f")]  # the same hues, deeper


def punchy():
    """AgX's more saturated look, for the scenes whose colour carries the maths."""
    for look in ("AgX - Punchy", "Punchy"):
        try:
            bpy.context.scene.view_settings.look = look
            return
        except TypeError:
            pass


def glow(threshold=1.2, size=7, strength=1.0):
    """Compositor fog glow, so emissive things bloom a little. `size` is the old 1-9 scale."""
    sc = bpy.context.scene
    if hasattr(sc, "compositing_node_group"):                 # Blender 5: the compositor is a node group
        nt = bpy.data.node_groups.new("Glow", "CompositorNodeTree")
        sc.compositing_node_group = nt
        nt.interface.new_socket("Image", in_out="OUTPUT", socket_type="NodeSocketColor")
        out = nt.nodes.new("NodeGroupOutput")
    else:
        sc.use_nodes = True
        nt = sc.node_tree
        nt.nodes.clear()
        out = nt.nodes.new("CompositorNodeComposite")
    rl, gl = nt.nodes.new("CompositorNodeRLayers"), nt.nodes.new("CompositorNodeGlare")
    if "Type" in gl.inputs:                                   # settings became sockets, and size a 0-1 share
        for name, value in (("Type", "Fog Glow"), ("Quality", "High"), ("Threshold", threshold),
                            ("Size", 2.0 ** (size - 9)), ("Strength", strength)):
            gl.inputs[name].default_value = value
    else:
        gl.glare_type, gl.quality, gl.threshold, gl.size = "FOG_GLOW", "HIGH", threshold, size
    nt.links.new(rl.outputs["Image"], gl.inputs["Image"])
    nt.links.new(gl.outputs["Image"], out.inputs[0])


# ---------- the Hopf fibration ----------
def hopf_fiber(c, phi, n=220):
    """The circle in S^3 over the point of S^2 at height c and longitude phi, stereographically projected to R^3."""
    a, b = math.sqrt((1 + c) / 2), math.sqrt((1 - c) / 2)
    pts = []
    for i in range(n):
        t = TAU * i / n
        x1, x2 = a * math.cos(t + phi), a * math.sin(t + phi)
        x3, x4 = b * math.cos(t), b * math.sin(t)
        d = 1 - x4
        pts.append((x1 / d, x2 / d, x3 / d))
    return pts


def scene_hopf():
    world(hexc("#05060f"), hexc("#16103a"))
    # (height on S^2, circles, share of the latitude drawn, tube radius, hue shift): sparse rings, so the inner tori show through
    layers = [(0.6, 9, 1.0, 0.032, 0.00), (0.2, 13, 1.0, 0.04, 0.3), (-0.2, 18, 1.0, 0.05, 0.62)]
    circles = 0
    for c, count, share, rad, shift in layers:
        for k in range(count):
            phi = TAU * share * k / count
            rgb = pastel(share * k / count + shift, sat=0.58)
            tube(hopf_fiber(c, phi), rad, material(rgb, rough=0.22, coat=0.8, emit=0.18), closed=True, res=3)
            circles += 1
    camera((8.1, -9.1, 5.9), (0, 0, -0.35), lens=50, fstop=6.3)
    area((-6, -7, 8), 1400, hexc("#ffd9ef"), 6)
    area((8, 3, 5), 900, hexc("#a9e8ff"), 5)
    area((0, 9, -3), 500, hexc("#c9b8ff"), 6)
    return {"circles": circles, "tori": len(layers)}


# ---------- the Lorenz attractor ----------
def lorenz(p, t_end, dt=0.002, s=10.0, r=28.0, b=8.0 / 3.0):
    """Fourth-order Runge-Kutta on the Lorenz system."""
    def f(x, y, z):
        return s * (y - x), x * (r - z) - y, x * y - b * z
    x, y, z = p
    out = [(x, y, z)]
    for _ in range(int(t_end / dt)):
        k1 = f(x, y, z)
        k2 = f(x + dt / 2 * k1[0], y + dt / 2 * k1[1], z + dt / 2 * k1[2])
        k3 = f(x + dt / 2 * k2[0], y + dt / 2 * k2[1], z + dt / 2 * k2[2])
        k4 = f(x + dt * k3[0], y + dt * k3[1], z + dt * k3[2])
        x += dt / 6 * (k1[0] + 2 * k2[0] + 2 * k3[0] + k4[0])
        y += dt / 6 * (k1[1] + 2 * k2[1] + 2 * k3[1] + k4[1])
        z += dt / 6 * (k1[2] + 2 * k2[2] + 2 * k3[2] + k4[2])
        out.append((x, y, z))
    return out


def scene_lorenz():
    world(hexc("#05060f"), hexc("#140f33"))
    dt, t_end = 0.002, 60.0
    A = lorenz((1.0, 1.0, 1.0), t_end, dt)
    B = lorenz((1.0 + 1e-9, 1.0, 1.0), t_end, dt)
    split = next(i for i, (a, b) in enumerate(zip(A, B)) if math.dist(a, b) > 1.0)
    stop = min(len(A), split + int(9.0 / dt))
    k = 0.135
    place = lambda p: ((p[0]) * k, (p[1]) * k, (p[2] - 24.0) * k)
    A_pts = [place(p) for p in A[int(0.7 / dt):stop:3]]
    B_pts = [place(p) for p in B[split - int(2.0 / dt):stop:3]]
    gradient_tube(A_pts, 0.032, PALETTE, 150, rough=0.24, coat=0.8, emit=0.12)
    tube(B_pts, 0.026, material(hexc("#f4f1ff"), rough=0.15, coat=1.0, emit=0.55), res=4)
    sphere(place(A[split]), 0.15, material(hexc("#ffcf6e"), rough=0.2, emit=6.0))
    camera((6.3, -12.2, 2.9), (0, 0, 0.1), lens=50, fstop=6.3)
    area((-6, -6, 7), 1300, hexc("#ffd9ef"), 6)
    area((7, -2, 4), 800, hexc("#a9e8ff"), 5)
    area((0, 8, 2), 500, hexc("#c9b8ff"), 6)
    sep_dist = math.dist(A[stop - 1], B[stop - 1])
    return {"t_split": round(split * dt, 2), "start_gap": 1e-9, "dt": dt, "steps": stop, "end_gap": round(sep_dist, 1)}


# ---------- the T(3,7) torus knot ----------
def torus_knot(p, q, R, r, n=2400):
    return [((R + r * math.cos(q * t)) * math.cos(p * t), (R + r * math.cos(q * t)) * math.sin(p * t), r * math.sin(q * t))
            for t in (TAU * i / n for i in range(n))]


def scene_knot():
    world(hexc("#05060f"), hexc("#160f36"))
    p, q, R, r = 3, 7, 2.0, 0.82
    gradient_tube(torus_knot(p, q, R, r), 0.12, PALETTE + [PALETTE[0]], 180, closed=True, rough=0.2, coat=0.9, emit=0.1)
    camera((3.8, -7.2, 9.6), (0, 0, -0.1), lens=50, fstop=7.1)
    area((-5, -6, 7), 1300, hexc("#ffd9ef"), 5)
    area((7, 2, 4), 900, hexc("#a9e8ff"), 5)
    area((0, 7, -4), 600, hexc("#c9b8ff"), 6)
    return {"p": p, "q": q, "crossings": min(p * (q - 1), q * (p - 1))}


# ---------- the avatar: a happy little ringed planet ----------
def on_planet(direction, r=1.0):
    d = Vector(direction).normalized()
    return d * r, d.to_track_quat("Y", "Z")


def scene_avatar():
    world(hexc("#120b2e"), hexc("#3a1d6e"), stars=2.2)
    planet = material(hexc("#c7b6ff"), rough=0.45, coat=0.5)
    nodes, links = planet.node_tree.nodes, planet.node_tree.links
    wave = nodes.new("ShaderNodeTexWave")
    wave.wave_type, wave.bands_direction = "BANDS", "Z"
    wave.inputs["Scale"].default_value, wave.inputs["Distortion"].default_value = 1.6, 2.5
    band = nodes.new("ShaderNodeValToRGB")
    band.color_ramp.elements[0].color = (*hexc("#b4a2ff"), 1)
    band.color_ramp.elements[1].color = (*hexc("#ffc2e0"), 1)
    links.new(wave.outputs["Fac"], band.inputs["Fac"])
    links.new(band.outputs["Color"], nodes["Principled BSDF"].inputs["Base Color"])
    sphere((0, 0, 0), 1.0, planet, seg=96)

    black = material(hexc("#1b1430"), rough=0.12, coat=1.0)
    shine = material(hexc("#ffffff"), rough=0.1, emit=3.0)
    blush = material(hexc("#ff7fb0"), rough=0.5, coat=0.2, emit=0.4)
    for s in (-1, 1):
        loc, rot = on_planet((0.30 * s, -1, 0.10), 0.975)
        sphere(loc, 0.12, black, scale=(0.72, 0.36, 1.0), rot=rot)
        hl, _ = on_planet((0.30 * s - 0.035, -1, 0.17), 1.035)
        sphere(hl, 0.028, shine)
        loc, rot = on_planet((0.52 * s, -1, -0.10), 0.99)
        sphere(loc, 0.1, blush, scale=(1.25, 0.25, 0.7), rot=rot)
    smile = []
    for i in range(41):
        u = -1 + 2 * i / 40
        smile.append(tuple(on_planet((0.12 * u, -1, -0.07 - 0.06 * (1 - u * u)), 1.012)[0]))
    tube(smile, 0.016, black, res=4)

    bpy.ops.mesh.primitive_torus_add(major_radius=1.62, minor_radius=0.2, major_segments=192, minor_segments=32)
    ring = bpy.context.active_object
    ring.scale = (1, 1, 0.12)
    ring.rotation_euler = (math.radians(21), math.radians(-14), 0)
    bpy.ops.object.shade_smooth()
    rm = material(hexc("#ffd58a"), rough=0.25, coat=0.8, emit=0.25)
    rn, rl = rm.node_tree.nodes, rm.node_tree.links
    tcn, grad = rn.new("ShaderNodeTexCoord"), rn.new("ShaderNodeTexGradient")
    grad.gradient_type = "SPHERICAL"
    mp = rn.new("ShaderNodeMapping")
    mp.inputs["Scale"].default_value = (0.55, 0.55, 0.55)
    rl.new(tcn.outputs["Object"], mp.inputs["Vector"])
    rl.new(mp.outputs["Vector"], grad.inputs["Vector"])
    cr = rn.new("ShaderNodeValToRGB")
    els = cr.color_ramp.elements
    els[0].position, els[0].color = 0.05, (*hexc("#ffcf6e"), 1)
    els[1].position, els[1].color = 0.2, (*hexc("#7cf0c8"), 1)
    mid = els.new(0.12)
    mid.color = (*hexc("#ff9ec7"), 1)
    rl.new(grad.outputs["Fac"], cr.inputs["Fac"])
    rl.new(cr.outputs["Color"], rn["Principled BSDF"].inputs["Base Color"])
    rl.new(cr.outputs["Color"], rn["Principled BSDF"].inputs["Emission Color"])
    ring.data.materials.append(rm)

    sphere((1.42, -0.2, 1.05), 0.2, material(hexc("#7cf0c8"), rough=0.3, coat=0.7, emit=0.3))
    for loc, r, col in (((-1.5, -0.6, 1.15), 0.05, "#ffffff"), ((-1.25, -1.1, -1.25), 0.035, "#ffcf6e"),
                        ((1.6, -0.9, -0.95), 0.04, "#8fd3ff"), ((-1.75, 0.2, -0.2), 0.03, "#ff9ec7"),
                        ((0.85, -1.0, 1.55), 0.03, "#ffffff")):
        sphere(loc, r, material(hexc(col), emit=8.0))
    camera((0, -7.4, 0.55), (0, 0, -0.02), lens=58, fstop=4.0)
    area((-4, -5, 5), 700, hexc("#ffe2f1"), 4)
    area((5, -3, 2), 500, hexc("#b8ecff"), 4)
    area((0, 4, 3), 400, hexc("#d2c4ff"), 5)
    return {}


# ---------- shared builders for the second set ----------
def mesh_object(name, verts, faces, mats=(), mat_index=None, smooth=True):
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    if mat_index is not None:
        me.polygons.foreach_set("material_index", mat_index)
    me.update()
    for m in mats:
        me.materials.append(m)
    ob = link(bpy.data.objects.new(name, me))
    if smooth:
        me.polygons.foreach_set("use_smooth", [True] * len(me.polygons))
        me.update()
    return ob


def crisp(ob, angle=30):
    """Keep hard edges hard on a smooth-shaded object (after any solidify)."""
    es = ob.modifiers.new("Crisp", "EDGE_SPLIT")
    es.split_angle = math.radians(angle)
    return ob


def basis(x, y, z):
    """Euler rotation whose local X, Y, Z axes point along the given world vectors."""
    return Matrix((x, y, z)).transposed().to_euler()


def ring(radius, thick, mat, rot=(0, 0, 0), parent=None):
    bpy.ops.mesh.primitive_torus_add(major_radius=radius, minor_radius=thick, major_segments=256,
                                     minor_segments=18, rotation=rot)
    ob = bpy.context.active_object
    bpy.ops.object.shade_smooth()
    ob.data.materials.append(mat)
    ob.parent = parent
    return ob


# ---------- the zodiac astrolabe ----------
GLYPHS = "♈♉♊♋♌♍♎♏♐♑♒♓"
OBLIQUITY = 23.44


def scene_zodiac():
    world(hexc("#05060f"), hexc("#1d1446"), stars=2.0)
    font = bpy.data.fonts.load("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf")
    gold = material(hexc("#f3c76f"), rough=0.18, coat=0.3, metal=1.0)
    pale = material(hexc("#ffe2a6"), rough=0.28, coat=0.3, metal=1.0)
    lapis = material(hexc("#1b2766"), rough=0.3, coat=1.0)
    glyph_glow = material(hexc("#ffcf6e"), rough=0.3, emit=2.2)

    root = link(bpy.data.objects.new("Armillary", None))
    root.rotation_euler = (math.radians(-10), math.radians(-23), 0)
    ring(2.0, 0.034, gold, parent=root)                                   # celestial equator
    ring(2.5, 0.03, pale, rot=(math.pi / 2, 0, 0), parent=root)           # solstitial colure
    ring(2.5, 0.03, pale, rot=(math.pi / 2, 0, math.pi / 2), parent=root) # equinoctial colure
    tube([(0, 0, -2.85), (0, 0, 2.85)], 0.024, gold).parent = root        # polar axis
    for s in (-1, 1):
        sphere((0, 0, 2.9 * s), 0.075, gold).parent = root
    for k in range(24):                                                    # an hour mark every 15 degrees
        a = TAU * k / 24
        tube([(1.93 * math.cos(a), 1.93 * math.sin(a), 0), (2.07 * math.cos(a), 2.07 * math.sin(a), 0)],
             0.011 if k % 6 else 0.019, pale).parent = root

    ecl = link(bpy.data.objects.new("Ecliptic", None))
    ecl.parent = root
    ecl.rotation_euler = (math.radians(OBLIQUITY), 0, 0)
    rb, hb = 2.22, 0.46
    bpy.ops.mesh.primitive_cylinder_add(radius=rb, depth=hb, vertices=256, end_fill_type="NOTHING")
    belt = bpy.context.active_object
    bpy.ops.object.shade_smooth()
    sol = belt.modifiers.new("Solid", "SOLIDIFY")
    sol.thickness, sol.offset = 0.04, 0
    crisp(belt)
    belt.data.materials.append(lapis)
    belt.parent = ecl
    for s in (-1, 1):
        ring(rb, 0.022, gold, parent=ecl).location = (0, 0, s * hb / 2)
    up = Vector((0, 0, 1))
    for k, ch in enumerate(GLYPHS):
        a = math.radians(30 * k)
        tube([(rb * 1.012 * math.cos(a), rb * 1.012 * math.sin(a), z) for z in (-hb / 2, hb / 2)], 0.008, gold).parent = ecl
        th = math.radians(30 * k + 15)                                     # the middle of the sign
        radial = Vector((math.cos(th), math.sin(th), 0))
        cu = bpy.data.curves.new("Glyph", "FONT")
        cu.body, cu.font, cu.size = ch, font, 0.43
        cu.extrude, cu.bevel_depth = 0.012, 0.003
        cu.align_x, cu.align_y = "CENTER", "CENTER"
        cu.materials.append(glyph_glow)
        g = link(bpy.data.objects.new("Glyph", cu))
        g.location = radial * (rb + 0.034)
        g.rotation_euler = basis(up.cross(radial), up, radial)
        g.parent = ecl

    sphere((0, 0, 0), 0.36, material(hexc("#ffb54d"), emit=6.0), seg=64)  # the sun at the centre
    glow(threshold=1.4, size=8)
    camera((3.1, -13.2, 3.1), (0, 0, -0.08), lens=46, fstop=8.0)
    area((-6, -7, 6), 2400, hexc("#ffe0c2"), 7)
    area((7, -4, 1), 1400, hexc("#b8e6ff"), 5)
    area((0, 6, 6), 900, hexc("#d7c4ff"), 6)
    return {"signs": len(GLYPHS), "degrees_each": 360 // len(GLYPHS), "obliquity_deg": OBLIQUITY}


# ---------- chess on a Mobius strip ----------
def mobius_point(u, v, R):
    c = math.cos(u / 2)
    return Vector(((R + v * c) * math.cos(u), (R + v * c) * math.sin(u), v * math.sin(u / 2)))


def mobius_frame(u, v, R, e=1e-4):
    p = mobius_point(u, v, R)
    pu = (mobius_point(u + e, v, R) - mobius_point(u - e, v, R)) / (2 * e)
    pv = (mobius_point(u, v + e, R) - mobius_point(u, v - e, R)) / (2 * e)
    n = pu.cross(pv).normalized()
    t = pu.normalized()
    return p, t, n.cross(t), n


def lathe(profile, mat, segs=72):
    n = len(profile)
    verts = [(r * math.cos(TAU * k / segs), r * math.sin(TAU * k / segs), z) for k in range(segs) for r, z in profile]
    faces = [(k * n + i, (k + 1) % segs * n + i, (k + 1) % segs * n + i + 1, k * n + i + 1)
             for k in range(segs) for i in range(n - 1)]
    bm = bmesh.new()
    vs = [bm.verts.new(v) for v in verts]
    for f in faces:
        try:
            bm.faces.new([vs[i] for i in f])
        except ValueError:
            pass
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-7)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new("Lathe")
    bm.to_mesh(me)
    bm.free()
    me.materials.append(mat)
    me.polygons.foreach_set("use_smooth", [True] * len(me.polygons))
    return crisp(link(bpy.data.objects.new("Lathe", me)), 40)


PAWN = ([(0.0, 0.0), (0.135, 0.0), (0.135, 0.022), (0.122, 0.034), (0.122, 0.046), (0.1, 0.056),
         (0.082, 0.076), (0.066, 0.11), (0.056, 0.15), (0.05, 0.175), (0.079, 0.186), (0.079, 0.2),
         (0.05, 0.208), (0.037, 0.212)]
        + [(0.068 * math.cos(math.radians(a)), 0.27 + 0.068 * math.sin(math.radians(a)))
           for a in range(-55, 91, 10)] + [(0.0, 0.338)])


def scene_mobius():
    world(hexc("#05060f"), hexc("#170f38"), stars=1.8)
    N, ACROSS, SU, SV, R = 33, 4, 4, 2, 2.0     # an odd count around, so the checks still alternate across the seam
    w = ACROSS * (TAU * R / N) / 2              # half-width: squares come out square along the centre line
    nu, nv = N * SU, ACROSS * SV
    verts = [tuple(mobius_point(TAU * i / nu, -w + 2 * w * j / nv, R)) for i in range(nu + 1) for j in range(nv + 1)]
    idx = lambda i, j: i * (nv + 1) + j
    faces, mats = [], []
    for i in range(nu):
        for j in range(nv):
            faces.append((idx(i, j), idx(i + 1, j), idx(i + 1, j + 1), idx(i, j + 1)))
            mats.append((i // SU + j // SV) % 2)
    light = material(hexc("#efe8ff"), rough=0.28, coat=0.8)
    dark = material(hexc("#2b2358"), rough=0.3, coat=0.9)
    gold = material(hexc("#f3c76f"), rough=0.2, coat=0.3, metal=1.0)
    strip = mesh_object("Mobius", verts, faces, (light, dark, gold, gold), mats)
    sol = strip.modifiers.new("Solid", "SOLIDIFY")
    sol.thickness, sol.offset, sol.use_even_offset = 0.06, 0.0, True   # centred, so both ends of the band line up
    sol.material_offset_rim = 2
    crisp(strip)

    pearl = material(hexc("#fff4e4"), rough=0.22, coat=1.0)
    tilt, track = [], 3                          # one file of pawns, every third square of a single track
    for i in range(1, N, 3):
        u = TAU * (i + 0.5) / N
        v = -w + (track + 0.5) * 2 * w / ACROSS
        p, x, y, n = mobius_frame(u, v, R)
        pawn = lathe([(r * 1.2, z * 1.2) for r, z in PAWN], pearl if (i + track) % 2 else gold)
        pawn.location = p + n * 0.03
        pawn.rotation_euler = basis(x, y, n)
        tilt.append(round(n.z, 2))
    camera((8.4, -2.9, 2.7), (0.1, 0.05, 0.2), lens=46, fstop=7.1)
    area((-4, -7, 6), 1700, hexc("#ffe0ef"), 6)
    area((8, 1, -3), 1100, hexc("#b8e6ff"), 6)
    area((0, 7, 5), 800, hexc("#d7c4ff"), 6)
    return {"squares": N * ACROSS, "sides": 1, "edges": 1, "pawns": len(tilt), "pawn_up_z": tilt}


# ---------- a Klein bottle in soap film ----------
def klein(u, v):
    cu, su, cv, sv = math.cos(u), math.sin(u), math.cos(v), math.sin(v)
    x = -2 / 15 * cu * (3 * cv - 30 * su + 90 * cu ** 4 * su - 60 * cu ** 6 * su + 5 * cu * cv * su)
    y = -1 / 15 * su * (3 * cv - 3 * cu ** 2 * cv - 48 * cu ** 4 * cv + 48 * cu ** 6 * cv - 60 * su + 5 * cu * cv * su
                        - 5 * cu ** 3 * cv * su - 80 * cu ** 5 * cv * su + 80 * cu ** 7 * cv * su)
    z = 2 / 15 * (3 + 5 * cu * su) * sv
    return x, y, z


def soap_film():
    """A free-standing film: no refraction (IOR 1), thin-film colour, and a pastel glow at grazing angles."""
    m = material((1, 1, 1), rough=0.0, coat=0.0, glass=1.0, ior=1.0)
    N, L = m.node_tree.nodes, m.node_tree.links
    b = N["Principled BSDF"]
    film = []
    for name, val in (("Thin Film Thickness", 480.0), ("Thin Film IOR", 1.33)):
        if name in b.inputs:
            b.inputs[name].default_value = val
            film.append(name)
    lw = N.new("ShaderNodeLayerWeight")
    lw.inputs["Blend"].default_value = 0.35
    cr = N.new("ShaderNodeValToRGB")
    els = cr.color_ramp.elements
    els[0].position, els[0].color = 0.45, (0, 0, 0, 1)
    els[1].position, els[1].color = 1.0, (*hexc("#7cf0c8"), 1)
    for pos, col in ((0.7, "#ff9ec7"), (0.86, "#b9a4ff")):
        e = els.new(pos)
        e.color = (*hexc(col), 1)
    L.new(lw.outputs["Facing"], cr.inputs["Fac"])
    em = N.new("ShaderNodeEmission")
    em.inputs["Strength"].default_value = 1.6
    L.new(cr.outputs["Color"], em.inputs["Color"])
    add = N.new("ShaderNodeAddShader")
    L.new(b.outputs[0], add.inputs[0])
    L.new(em.outputs[0], add.inputs[1])
    L.new(add.outputs[0], N["Material Output"].inputs["Surface"])
    return m, film


def scene_klein():
    sc = bpy.context.scene
    sc.cycles.max_bounces = sc.cycles.transmission_bounces = 24
    sc.cycles.transparent_max_bounces = 32
    world(hexc("#05060f"), hexc("#1d1446"), stars=2.2)
    nu, nv, k = 260, 96, 0.9
    verts = []
    for i in range(nu + 1):                    # the u = pi row is kept apart from u = 0: the join flips the surface
        for j in range(nv):
            x, y, z = klein(math.pi * i / nu, TAU * j / nv)
            verts.append((x * k, -z * k, (y - 2.1) * k))
    faces = [(i * nv + j, (i + 1) * nv + j, (i + 1) * nv + (j + 1) % nv, i * nv + (j + 1) % nv)
             for i in range(nu) for j in range(nv)]
    film, used = soap_film()
    bottle = mesh_object("Klein", verts, faces, (film,))
    bottle.rotation_euler = (0, 0, math.radians(-28))
    camera((3.2, -10.6, 1.4), (0.2, 0, 0.0), lens=48, fstop=9.0)
    area((-5, -5, 5), 1500, hexc("#ffd9ef"), 8)
    area((6, -3, -2), 1100, hexc("#a9e8ff"), 7)
    area((1, 6, 6), 900, hexc("#c9b8ff"), 8)
    return {"surfaces": 1, "inside": 0, "film": used}


# ---------- the landscape of a complex function ----------
def f_complex(z):
    return (z * z - 1) * (z - (2 + 1j)) ** 2 / (z * z + (2 + 2j))


def scene_complex():
    world(hexc("#05060f"), hexc("#160f36"), stars=1.6)
    n, span, floor = 360, 3.0, -0.95
    cyc = VIVID + [VIVID[0]]
    verts, cols, phases = [], [], []
    for j in range(n + 1):
        for i in range(n + 1):
            x, y = -span + 2 * span * i / n, -span + 2 * span * j / n
            w = f_complex(complex(x, y))
            lm = math.log(abs(w)) if abs(w) > 1e-12 else -40.0
            cap = 1.65 if lm > 0 else 0.8
            h = cap * math.tanh(0.45 * lm / cap)              # poles rise, zeros sink, both softly capped
            ph = (math.atan2(w.imag, w.real) / TAU) % 1.0
            shade = 0.6 + 0.4 * ((lm / math.log(2)) % 1.0)     # a ring each time |f| doubles
            r, g, b = ramp(cyc, ph)
            verts.append((x, y, h))
            cols.append((r * shade, g * shade, b * shade, 1.0))
            phases.append(math.atan2(w.imag, w.real))
    idx = lambda i, j: j * (n + 1) + i
    faces = [(idx(i, j), idx(i + 1, j), idx(i + 1, j + 1), idx(i, j + 1)) for j in range(n) for i in range(n)]
    rim = ([idx(i, 0) for i in range(n)] + [idx(n, j) for j in range(n)]
           + [idx(i, n) for i in range(n, 0, -1)] + [idx(0, j) for j in range(n, 0, -1)])   # counter-clockwise
    base = len(verts)
    for k, a in enumerate(rim):                                 # walls down to a flat floor
        verts.append((verts[a][0], verts[a][1], floor))
        cols.append(tuple(c * 0.55 for c in cols[a][:3]) + (1.0,))
    for k, a in enumerate(rim):
        b = rim[(k + 1) % len(rim)]
        faces.append((a, base + k, base + (k + 1) % len(rim), b))
    faces.append(tuple(base + k for k in range(len(rim) - 1, -1, -1)))
    winding = 0.0
    for k, a in enumerate(rim):
        d = phases[rim[(k + 1) % len(rim)]] - phases[a]
        winding += (d + math.pi) % TAU - math.pi

    m = material((1, 1, 1), rough=0.42, coat=0.25)
    N, L = m.node_tree.nodes, m.node_tree.links
    at = N.new("ShaderNodeAttribute")
    at.attribute_name = "Col"
    bsdf = N["Principled BSDF"]
    L.new(at.outputs["Color"], bsdf.inputs["Base Color"])
    L.new(at.outputs["Color"], bsdf.inputs["Emission Color"])
    bsdf.inputs["Emission Strength"].default_value = 0.08
    slab = mesh_object("Landscape", verts, faces, (m,))
    attr = slab.data.color_attributes.new("Col", "FLOAT_COLOR", "POINT")
    attr.data.foreach_set("color", [c for col in cols for c in col])
    crisp(slab, 50)
    punchy()
    camera((9.6, -11.3, 9.2), (0.2, -0.1, -0.3), lens=44, fstop=11.0)
    area((-5, -6, 7), 1150, hexc("#ffe6f2"), 7)
    area((8, 2, 5), 650, hexc("#b8e6ff"), 6)
    area((-2, 8, 4), 500, hexc("#d7c4ff"), 6)
    return {"zeros": "1, -1, 2+i (double)", "poles": 2, "winding": round(winding / TAU, 3)}


# ---------- a level-3 Menger sponge standing on a corner ----------
def scene_menger(level=3, side=3.0):
    world(hexc("#05060f"), hexc("#1a1240"), stars=1.8)
    cells = [(0, 0, 0)]
    for _ in range(level):
        cells = [(3 * x + dx, 3 * y + dy, 3 * z + dz) for x, y, z in cells
                 for dx in range(3) for dy in range(3) for dz in range(3)
                 if (dx == 1) + (dy == 1) + (dz == 1) < 2]
    filled, g = set(cells), 3 ** level
    s = side / g
    vid, verts, faces = {}, [], []

    def v(x, y, z):
        if (x, y, z) not in vid:
            vid[(x, y, z)] = len(verts)
            verts.append(((x - g / 2) * s, (y - g / 2) * s, (z - g / 2) * s))
        return vid[(x, y, z)]

    sides = (((-1, 0, 0), ((0, 0, 0), (0, 0, 1), (0, 1, 1), (0, 1, 0))), ((1, 0, 0), ((1, 0, 0), (1, 1, 0), (1, 1, 1), (1, 0, 1))),
             ((0, -1, 0), ((0, 0, 0), (1, 0, 0), (1, 0, 1), (0, 0, 1))), ((0, 1, 0), ((0, 1, 0), (0, 1, 1), (1, 1, 1), (1, 1, 0))),
             ((0, 0, -1), ((0, 0, 0), (0, 1, 0), (1, 1, 0), (1, 0, 0))), ((0, 0, 1), ((0, 0, 1), (1, 0, 1), (1, 1, 1), (0, 1, 1))))
    for x, y, z in cells:
        for (dx, dy, dz), quad in sides:
            if (x + dx, y + dy, z + dz) not in filled:          # only faces that can be seen
                faces.append(tuple(v(x + a, y + b, z + c) for a, b, c in quad))
    m = material((1, 1, 1), rough=0.3, coat=0.6)
    N, L = m.node_tree.nodes, m.node_tree.links
    tc, dot = N.new("ShaderNodeTexCoord"), N.new("ShaderNodeVectorMath")
    dot.operation = "DOT_PRODUCT"
    dot.inputs[1].default_value = (1 / 3, 1 / 3, 1 / 3)
    L.new(tc.outputs["Generated"], dot.inputs[0])
    cr = N.new("ShaderNodeValToRGB")
    els = cr.color_ramp.elements
    els[0].position, els[0].color = 0.08, (*VIVID[0], 1)
    els[1].position, els[1].color = 0.92, (*VIVID[4], 1)
    for pos, col in zip((0.3, 0.5, 0.72), VIVID[1:4]):
        e = els.new(pos)
        e.color = (*col, 1)
    L.new(dot.outputs["Value"], cr.inputs["Fac"])
    bsdf = N["Principled BSDF"]
    L.new(cr.outputs["Color"], bsdf.inputs["Base Color"])
    L.new(cr.outputs["Color"], bsdf.inputs["Emission Color"])
    bsdf.inputs["Emission Strength"].default_value = 0.05
    bev = N.new("ShaderNodeBevel")
    bev.inputs["Radius"].default_value = 0.012
    L.new(bev.outputs["Normal"], bsdf.inputs["Normal"])
    sponge = mesh_object("Menger", verts, faces, (m,), smooth=False)
    sponge.rotation_mode = "QUATERNION"
    sponge.rotation_quaternion = (Quaternion((0, 0, 1), math.radians(18))
                                  @ Vector((1, 1, 1)).normalized().rotation_difference(Vector((0, 0, 1))))
    punchy()
    camera((5.2, -10.4, 1.2), (0, 0, 0.05), lens=44, fstop=10.0)
    area((-5, -6, 6), 1900, hexc("#ffe6f2"), 6)
    area((7, -2, 2), 1200, hexc("#b8e6ff"), 6)
    area((0, 7, 5), 900, hexc("#d7c4ff"), 6)
    return {"cubes": len(cells), "removed": g ** 3 - len(cells), "volume_left": round(len(cells) / g ** 3, 4),
            "faces": len(faces), "dimension": round(math.log(20) / math.log(3), 4)}


SCENES = {"hopf": scene_hopf, "lorenz": scene_lorenz, "knot": scene_knot, "avatar": scene_avatar,
          "zodiac": scene_zodiac, "mobius": scene_mobius, "klein": scene_klein, "complex": scene_complex,
          "menger": scene_menger}

if __name__ == "__main__":
    setup()
    info = SCENES[SCENE]()
    print("FACTS", json.dumps({SCENE: info}))
    bpy.ops.render.render(write_still=True)
