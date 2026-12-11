"""Math, path-traced: the Hopf fibration, a Lorenz attractor, a T(3,7) torus knot and the profile avatar.

Rendered with Blender's Cycles:
    blender -b -P scripts/math_renders.py -- <scene> <out.png> [width height samples]
Scenes: hopf, lorenz, knot, avatar
"""
import colorsys
import json
import math
import sys

import bpy
from mathutils import Vector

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


facts = {"hopf": scene_hopf, "lorenz": scene_lorenz, "knot": scene_knot, "avatar": scene_avatar}
sc = setup()
info = facts[SCENE]()
print("FACTS", json.dumps({SCENE: info}))
bpy.ops.render.render(write_still=True)
