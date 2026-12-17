"""Sushi's room: an isometric diorama, path-traced in Blender Cycles.

Three steps, run from a working folder:
    python3 textures.py                              # monitor code, chess galaxy, zodiac, sky, rug, board, polaroids
    blender -b -P scene.py -- room.png 1800 128      # build the room in code and render it (about 4 minutes on 4 cores)
    python3 label.py                                 # night-sky backdrop, title and the hand-written callouts

Needs the Caveat font (Google Fonts, OFL) in fonts/, and the three filtered photo looks from
scripts/polaroids/ in photos/ for the polaroids on the wall (the photos stay out of the repo).
The monitor shows compute() from scripts/sky_today.py, the code that draws the profile's sky.
"""
import bpy, bmesh, math, json, sys, os
from math import radians, sin, cos, pi
from mathutils import Vector, Matrix
from bpy_extras.object_utils import world_to_camera_view

argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
OUT = os.path.abspath(argv[0] if argv else "room.png")
WIDTH = int(argv[1]) if len(argv) > 1 else 800
SAMPLES = int(argv[2]) if len(argv) > 2 else 32
TEX = os.path.abspath("tex")
CAVEAT = os.path.abspath("fonts/Caveat.ttf")

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
ANCHORS = {}

def link(ob):
    scene.collection.objects.link(ob); return ob

def mesh_obj(name, bm, mat=None, smooth=False):
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    for p in me.polygons: p.use_smooth = smooth
    ob = link(bpy.data.objects.new(name, me))
    if mat: ob.data.materials.append(mat)
    return ob

def box(name, size, loc, mat, bevel=0.012):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts: v.co = Vector((v.co.x * size[0], v.co.y * size[1], v.co.z * size[2])) + Vector(loc)
    ob = mesh_obj(name, bm, mat, smooth=bool(bevel))
    if bevel:
        m = ob.modifiers.new("bev", "BEVEL"); m.width = bevel; m.segments = 3
        m.limit_method = 'ANGLE'; m.harden_normals = True
    return ob

def cyl(name, r, h, loc, mat, r2=None, segs=48):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=segs, radius1=r, radius2=r if r2 is None else r2,
                          depth=h, matrix=Matrix.Translation(Vector(loc)))
    return mesh_obj(name, bm, mat, smooth=True)

def sphere(name, r, loc, mat, scale=(1, 1, 1)):
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=40, v_segments=20, radius=r)
    for v in bm.verts: v.co = Vector((v.co.x * scale[0], v.co.y * scale[1], v.co.z * scale[2])) + Vector(loc)
    return mesh_obj(name, bm, mat, smooth=True)

def quad(name, pts, mat):
    bm = bmesh.new(); vs = [bm.verts.new(p) for p in pts]; f = bm.faces.new(vs)
    uv = bm.loops.layers.uv.new("UVMap")
    for loop in f.loops:
        loop[uv].uv = [(0, 0), (1, 0), (1, 1), (0, 1)][vs.index(loop.vert)]
    return mesh_obj(name, bm, mat)

def wall_x(name, x, yc, zc, w, h, mat, rot=0.0):       # on the wall x = const, facing +x
    c, s = cos(radians(rot)), sin(radians(rot))
    pts = [(x, yc + dy * c - dz * s, zc + dy * s + dz * c) for dy, dz in [(-w / 2, -h / 2), (w / 2, -h / 2), (w / 2, h / 2), (-w / 2, h / 2)]]
    return quad(name, pts, mat)

def wall_y(name, y, xc, zc, w, h, mat):                 # on the wall y = const, facing -y
    return quad(name, [(xc - w / 2, y, zc - h / 2), (xc + w / 2, y, zc - h / 2), (xc + w / 2, y, zc + h / 2), (xc - w / 2, y, zc + h / 2)], mat)

def mat(name, color=(0.8, 0.8, 0.8), rough=0.5, metal=0.0, emit=None, strength=0.0, coat=0.0, sheen=0.0, transmission=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*color, 1); b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    if coat: b.inputs["Coat Weight"].default_value = coat
    if sheen: b.inputs["Sheen Weight"].default_value = sheen
    if transmission: b.inputs["Transmission Weight"].default_value = transmission; b.inputs["IOR"].default_value = 1.45
    if emit: b.inputs["Emission Color"].default_value = (*emit, 1); b.inputs["Emission Strength"].default_value = strength
    return m

def tex_mat(name, file, emit=0.0, rough=0.45, alpha=False, dark_base=False):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree
    b = nt.nodes["Principled BSDF"]; t = nt.nodes.new("ShaderNodeTexImage")
    t.image = bpy.data.images.load(os.path.join(TEX, file)); t.interpolation = 'Cubic'
    if dark_base: b.inputs["Base Color"].default_value = (0.01, 0.01, 0.012, 1)
    else: nt.links.new(t.outputs["Color"], b.inputs["Base Color"])
    if emit:
        nt.links.new(t.outputs["Color"], b.inputs["Emission Color"]); b.inputs["Emission Strength"].default_value = emit
    if alpha: nt.links.new(t.outputs["Alpha"], b.inputs["Alpha"])
    b.inputs["Roughness"].default_value = rough
    return m

def light(name, kind, loc, energy, color, size=0.2, size_y=None, rot=(0, 0, 0)):
    ld = bpy.data.lights.new(name, kind); ld.energy = energy; ld.color = color
    if kind == 'AREA': ld.shape = 'RECTANGLE'; ld.size = size; ld.size_y = size_y or size
    else: ld.shadow_soft_size = size
    ob = bpy.data.objects.new(name, ld); ob.location = loc; ob.rotation_euler = rot
    return link(ob)

def text(name, body, loc, rot, size, m, font=None, extrude=0.006, bevel=0.0035):
    cu = bpy.data.curves.new(name, 'FONT'); cu.body = body; cu.size = size
    if font: cu.font = bpy.data.fonts.load(font)
    cu.extrude = extrude; cu.bevel_depth = bevel; cu.align_x = 'CENTER'; cu.align_y = 'CENTER'
    ob = bpy.data.objects.new(name, cu); ob.location = loc; ob.rotation_euler = rot
    ob.data.materials.append(m); return link(ob)

def tube(name, pts, radius, m, nurbs=True):
    cu = bpy.data.curves.new(name, 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = radius
    cu.bevel_resolution = 6; cu.use_fill_caps = True
    sp = cu.splines.new('NURBS' if nurbs else 'POLY'); sp.points.add(len(pts) - 1)
    for p, co in zip(sp.points, pts): p.co = (*co, 1)
    if nurbs: sp.order_u = 4; sp.use_endpoint_u = True; sp.resolution_u = 24
    ob = bpy.data.objects.new(name, cu); ob.data.materials.append(m); return link(ob)

# ---------------------------------------------------------------- materials
WALL_L = mat("wall_left", (0.92, 0.62, 0.76), 0.85)
WALL_R = mat("wall_right", (0.66, 0.6, 0.94), 0.85)
BASE = mat("base", (0.20, 0.16, 0.34), 0.6)
WHITE = mat("white", (0.93, 0.92, 0.95), 0.35, coat=0.2)
PINK = mat("pink", (0.98, 0.56, 0.72), 0.55, sheen=0.5)
LAV = mat("lavender", (0.66, 0.58, 0.95), 0.5, sheen=0.4)
DARK = mat("dark", (0.04, 0.045, 0.06), 0.3)
METAL = mat("metal", (0.85, 0.85, 0.9), 0.25, metal=1.0)
GOLD = mat("gold", (1.0, 0.76, 0.42), 0.25, metal=1.0)
GLASS = mat("glass", (0.95, 0.97, 1.0), 0.02, transmission=1.0)
POTION = mat("potion", (0.9, 0.3, 0.8), 0.2, emit=(1.0, 0.35, 0.85), strength=4.0)
SNAKE = mat("snake_blue", (0.16, 0.38, 0.78), 0.55, sheen=1.0)
SNAKE_Y = mat("snake_yellow", (1.0, 0.80, 0.22), 0.55, sheen=1.0)
INK = mat("ink", (0.01, 0.01, 0.015), 0.2)
TONGUE = mat("tongue", (0.95, 0.25, 0.4), 0.4)
SATURN = mat("saturn", (1.0, 0.8, 0.55), 0.4, emit=(1.0, 0.72, 0.42), strength=7.0)
RING = mat("ring", (1.0, 0.85, 0.6), 0.3, emit=(1.0, 0.8, 0.55), strength=3.5)
NEON = mat("neon", (1.0, 0.4, 0.75), 0.3, emit=(1.0, 0.25, 0.68), strength=3.2)
PEARL = mat("pearl", (0.93, 0.91, 0.86), 0.22, coat=0.6)
ONYX = mat("onyx", (0.05, 0.06, 0.11), 0.18, coat=0.6)
LEAF = mat("leaf", (0.25, 0.62, 0.42), 0.6)
POT = mat("pot", (0.98, 0.84, 0.70), 0.5)
WOOD_CLIP = mat("clip", (0.75, 0.55, 0.35), 0.6)
WIRE = mat("wire", (0.1, 0.1, 0.12), 0.5)

def wood():
    m = bpy.data.materials.new("wood"); m.use_nodes = True; nt = m.node_tree
    b = nt.nodes["Principled BSDF"]; tc = nt.nodes.new("ShaderNodeTexCoord"); br = nt.nodes.new("ShaderNodeTexBrick")
    br.inputs["Color1"].default_value = (0.47, 0.29, 0.17, 1); br.inputs["Color2"].default_value = (0.58, 0.37, 0.22, 1)
    br.inputs["Mortar"].default_value = (0.22, 0.13, 0.08, 1); br.inputs["Scale"].default_value = 1.0
    br.inputs["Mortar Size"].default_value = 0.005; br.inputs["Brick Width"].default_value = 1.3
    br.inputs["Row Height"].default_value = 0.2; br.offset = 0.5; br.squash = 1.0
    nt.links.new(tc.outputs["Object"], br.inputs["Vector"]); nt.links.new(br.outputs["Color"], b.inputs["Base Color"])
    b.inputs["Roughness"].default_value = 0.42; b.inputs["Coat Weight"].default_value = 0.35
    return m
WOOD = wood()

# ---------------------------------------------------------------- the room shell
box("slab", (4.15, 4.15, 0.24), (1.925, 2.075, -0.14), BASE, 0.02)
box("floor", (4.0, 4.0, 0.03), (2.0, 2.0, -0.015), WOOD, 0.0)
box("wall_left", (0.15, 4.15, 3.0), (-0.075, 2.075, 1.5), WALL_L, 0.01)
box("wall_right", (4.0, 0.15, 3.0), (2.0, 4.075, 1.5), WALL_R, 0.01)
box("skirting_l", (0.02, 4.0, 0.09), (0.01, 2.0, 0.045), WHITE, 0.004)
box("skirting_r", (4.0, 0.02, 0.09), (2.0, 3.99, 0.045), WHITE, 0.004)
quad("rug", [(1.15, 0.65, 0.004), (3.35, 0.65, 0.004), (3.35, 2.85, 0.004), (1.15, 2.85, 0.004)], tex_mat("rug", "rug.png", rough=0.9, alpha=True))

# ---------------------------------------------------------------- desk, screens, Flask
box("desk_top", (0.75, 1.9, 0.05), (0.375, 1.5, 0.75), WHITE, 0.012)
for (x, y) in [(0.08, 0.62), (0.67, 0.62), (0.08, 2.38), (0.67, 2.38)]:
    cyl("desk_leg", 0.028, 0.725, (x, y, 0.3625), PINK)
box("monitor", (0.05, 1.02, 0.62), (0.15, 1.55, 1.17), DARK, 0.01)
box("monitor_neck", (0.04, 0.08, 0.32), (0.11, 1.55, 0.93), METAL, 0.008)
box("monitor_foot", (0.22, 0.32, 0.02), (0.15, 1.55, 0.785), METAL, 0.006)
wall_x("screen_code", 0.1762, 1.55, 1.17, 0.97, 0.565, tex_mat("code", "screen_code.png", emit=2.2, rough=0.12, dark_base=True))
ANCHORS["monitor"] = (0.18, 1.55, 1.17)
box("keyboard", (0.17, 0.46, 0.02), (0.5, 1.55, 0.785), WHITE, 0.006)
sphere("mouse", 0.035, (0.5, 1.93, 0.79), PINK, (1.0, 0.7, 0.45))
box("laptop_base", (0.27, 0.36, 0.014), (0.43, 0.79, 0.782), METAL, 0.005)
hinge, top = Vector((0.30, 0, 0.79)), Vector((0.30 - 0.25 * sin(radians(14)), 0, 0.79 + 0.25 * cos(radians(14))))
lid = [(hinge.x, 0.615, hinge.z), (hinge.x, 0.965, hinge.z), (top.x, 0.965, top.z), (top.x, 0.615, top.z)]
quad("laptop_lid", [(x - 0.006, y, z) for x, y, z in lid], DARK)
quad("laptop_screen", [(x + 0.0, y + (0.012 if i in (0, 3) else -0.012), z + (0.012 if i < 2 else -0.012)) for i, (x, y, z) in enumerate(lid)],
     tex_mat("galaxy", "screen_galaxy.png", emit=2.0, rough=0.12, dark_base=True))
ANCHORS["laptop"] = (0.26, 0.79, 0.91)
cyl("flask_body", 0.1, 0.17, (0.45, 2.23, 0.86), GLASS, r2=0.034)
cyl("flask_neck", 0.034, 0.09, (0.45, 2.23, 0.99), GLASS)
cyl("potion", 0.088, 0.085, (0.45, 2.23, 0.82), POTION, r2=0.062)
ANCHORS["flask"] = (0.45, 2.23, 1.05)
cyl("mug", 0.045, 0.1, (0.52, 2.0, 0.825), PINK)
cyl("coffee", 0.04, 0.005, (0.52, 2.0, 0.872), mat("coffee", (0.18, 0.09, 0.05), 0.2))

# ---------------------------------------------------------------- chair
cyl("chair_base", 0.27, 0.035, (1.2, 1.55, 0.06), DARK)
cyl("chair_pole", 0.03, 0.38, (1.2, 1.55, 0.27), METAL)
box("chair_seat", (0.5, 0.5, 0.09), (1.2, 1.55, 0.5), LAV, 0.035)
box("chair_back", (0.09, 0.5, 0.62), (1.47, 1.55, 0.86), LAV, 0.035)

# ---------------------------------------------------------------- bed, Python plush, nightstand, Saturn lamp
box("bed_frame", (2.0, 1.3, 0.28), (2.62, 3.34, 0.14), WHITE, 0.02)
box("mattress", (1.96, 1.26, 0.18), (2.62, 3.34, 0.37), mat("sheet", (0.97, 0.96, 0.98), 0.7, sheen=0.6), 0.05)
box("blanket", (1.38, 1.3, 0.07), (2.93, 3.34, 0.49), PINK, 0.03)
box("pillow_a", (0.34, 0.5, 0.12), (1.86, 3.06, 0.52), mat("pillow", (0.98, 0.97, 1.0), 0.7, sheen=0.7), 0.05)
box("pillow_b", (0.34, 0.5, 0.12), (1.86, 3.62, 0.52), LAV, 0.05)
box("headboard", (0.08, 1.3, 0.85), (1.6, 3.34, 0.425), WHITE, 0.02)
cx, cy, zb = 3.0, 3.3, 0.575
pts = []
for i in range(64):
    t = i / 63; a = t * 2.2 * 2 * pi
    r = 0.05 + 0.22 * t
    pts.append((cx + r * cos(a), cy + r * sin(a), zb))
a_end = 2.2 * 2 * pi; dx, dy = -sin(a_end), cos(a_end)
ex, ey = pts[-1][0], pts[-1][1]
for k, (f, up) in enumerate([(0.06, 0.02), (0.11, 0.06), (0.14, 0.11)]):
    pts.append((ex + dx * f, ey + dy * f, zb + up))
tube("python_plush", pts, 0.045, SNAKE)
hx, hy, hz = pts[-1][0] + dx * 0.04, pts[-1][1] + dy * 0.04, zb + 0.14
sphere("python_head", 0.066, (hx, hy, hz), SNAKE_Y, (1.15, 1.0, 0.85))
cam_dir = Vector((0.7071, -0.7071, 0.0))
for side in (-1, 1):
    ed = Matrix.Rotation(radians(28 * side), 3, 'Z') @ cam_dir
    sphere("eye", 0.013, (hx + ed.x * 0.058, hy + ed.y * 0.058, hz + 0.022), INK)
box("tongue", (0.05, 0.012, 0.006), (hx + cam_dir.x * 0.085, hy + cam_dir.y * 0.085, hz - 0.02), TONGUE, 0.0)
ANCHORS["python"] = (hx, hy, hz + 0.05)
box("nightstand", (0.3, 0.42, 0.46), (3.8, 3.72, 0.23), WHITE, 0.015)
sphere("saturn", 0.1, (3.8, 3.72, 0.6), SATURN)
bpy.ops.mesh.primitive_torus_add(major_radius=0.16, minor_radius=0.011, location=(3.8, 3.72, 0.6), rotation=(radians(68), 0, radians(-40)))
ring = bpy.context.active_object; ring.data.materials.append(RING)
for p in ring.data.polygons: p.use_smooth = True
light("saturn_glow", 'POINT', (3.7, 3.5, 0.85), 14, (1.0, 0.72, 0.45), 0.12)
ANCHORS["saturn"] = (3.8, 3.72, 0.72)

# ---------------------------------------------------------------- chess corner: the community board
box("table_top", (0.64, 0.64, 0.04), (3.18, 1.02, 0.34), WHITE, 0.012)
for (x, y) in [(2.92, 0.76), (3.44, 0.76), (2.92, 1.28), (3.44, 1.28)]:
    cyl("table_leg", 0.022, 0.32, (x, y, 0.16), PINK)
quad("board", [(2.93, 0.77, 0.3608), (3.43, 0.77, 0.3608), (3.43, 1.27, 0.3608), (2.93, 1.27, 0.3608)], tex_mat("board", "chessboard.png", rough=0.3))
def sq(f, r): return (2.93 + (f + 0.5) * 0.0625, 0.77 + (r + 0.5) * 0.0625, 0.361)
def pawn(f, r, m):
    x, y, z = sq(f, r)
    cyl("pawn_base", 0.019, 0.012, (x, y, z + 0.006), m); cyl("pawn_body", 0.015, 0.03, (x, y, z + 0.027), m, r2=0.007)
    sphere("pawn_head", 0.012, (x, y, z + 0.047), m)
def royal(f, r, m, king):
    x, y, z = sq(f, r)
    cyl("base", 0.023, 0.014, (x, y, z + 0.007), m); cyl("body", 0.018, 0.07, (x, y, z + 0.049), m, r2=0.01)
    cyl("collar", 0.016, 0.006, (x, y, z + 0.086), m)
    if king:
        box("cross_v", (0.006, 0.006, 0.03), (x, y, z + 0.104), m, 0.0); box("cross_h", (0.006, 0.02, 0.006), (x, y, z + 0.108), m, 0.0)
    else:
        sphere("crown", 0.012, (x, y, z + 0.098), m)
for f in (2, 5): pawn(f, 1, PEARL)
pawn(4, 3, PEARL); pawn(3, 4, ONYX)
for f in (2, 5): pawn(f, 6, ONYX)
royal(4, 0, PEARL, True); royal(3, 0, PEARL, False); royal(4, 7, ONYX, True); royal(3, 7, ONYX, False)
ANCHORS["chess"] = (3.18, 1.02, 0.42)
sphere("pouf", 0.25, (3.2, 0.36, 0.15), LAV, (1.0, 1.0, 0.6))

# ---------------------------------------------------------------- walls: window, zodiac wheel, neon, polaroids, fairy lights
wall_y("window_sky", 3.997, 2.72, 1.76, 1.32, 1.0, tex_mat("sky", "window_sky.png", emit=1.6, rough=0.1, dark_base=True))
for (sz, loc) in [((1.42, 0.06, 0.07), (2.72, 3.965, 2.295)), ((1.5, 0.14, 0.06), (2.72, 3.93, 1.23)),
                  ((0.07, 0.06, 1.08), (2.025, 3.965, 1.76)), ((0.07, 0.06, 1.08), (3.415, 3.965, 1.76)),
                  ((0.035, 0.05, 1.0), (2.72, 3.97, 1.76)), ((1.32, 0.05, 0.035), (2.72, 3.97, 1.76))]:
    box("window_frame", sz, loc, WHITE, 0.008)
light("moonlight", 'AREA', (2.72, 3.9, 1.76), 45, (0.62, 0.72, 1.0), 1.3, 1.0, rot=(radians(-90), 0, 0))
ANCHORS["window"] = (2.72, 3.99, 2.0)
wall_y("zodiac", 3.996, 0.88, 1.95, 0.9, 0.9, tex_mat("zodiac", "zodiac.png", emit=0.35, rough=0.4, alpha=True))
ANCHORS["zodiac"] = (0.88, 3.99, 2.2)
text("neon", "sushi.exe", (0.04, 1.55, 2.66), (radians(90), 0, radians(90)), 0.52, NEON, font=CAVEAT, extrude=0.004, bevel=0.008)
light("neon_glow", 'POINT', (0.45, 1.55, 2.64), 22, (1.0, 0.35, 0.72), 0.4)
ys = [0.93, 1.55, 2.17]; rots = [-5, 3, -4]
def string_z(y): return 2.3 - 0.12 * sin(pi * (y - 0.62) / 1.86)
tube("polaroid_string", [(0.012, 0.62 + 1.86 * k / 20, string_z(0.62 + 1.86 * k / 20)) for k in range(21)], 0.003, WIRE, nurbs=False)
for y, rot, name in zip(ys, rots, ["strawberry", "lavender", "starry"]):
    ztop = string_z(y) - 0.006
    wall_x(f"polaroid_{name}", 0.008, y, ztop - 0.205, 0.34, 0.405, tex_mat(f"p_{name}", f"polaroid_{name}.png", emit=0.25, rough=0.35), rot)
    box("clip", (0.012, 0.02, 0.05), (0.02, y, ztop - 0.005), WOOD_CLIP, 0.003)
ANCHORS["polaroids"] = (0.01, 2.17, 1.98)
fl = []
for k in range(41):
    t = k / 40; x = 0.12 + 3.76 * t
    fl.append((x, 3.975, 2.78 - 0.13 * abs(sin(3 * pi * t))))
tube("fairy_wire", fl, 0.003, WIRE, nurbs=False)
BULBS = [mat("bulb_w", (1, 0.85, 0.6), 0.3, emit=(1.0, 0.78, 0.5), strength=16), mat("bulb_p", (1, 0.6, 0.8), 0.3, emit=(1.0, 0.5, 0.75), strength=16),
         mat("bulb_l", (0.75, 0.7, 1), 0.3, emit=(0.7, 0.62, 1.0), strength=16)]
for k in range(1, 40, 3):
    x, y, z = fl[k]; sphere("bulb", 0.022, (x, y - 0.01, z - 0.03), BULBS[(k // 3) % 3])

# ---------------------------------------------------------------- plant in the corner
cyl("pot", 0.13, 0.24, (0.36, 3.55, 0.12), POT, r2=0.16)
for (dx_, dy_, dz_, r_) in [(0, 0, 0.36, 0.16), (0.08, 0.06, 0.48, 0.12), (-0.07, 0.04, 0.5, 0.11), (0.02, -0.08, 0.46, 0.12), (0.0, 0.0, 0.6, 0.1)]:
    sphere("leaves", r_, (0.36 + dx_, 3.55 + dy_, dz_), LEAF)

# ---------------------------------------------------------------- light, world, camera, render
light("ceiling", 'AREA', (2.2, 1.8, 2.95), 70, (1.0, 0.86, 0.74), 2.6, 2.6)
light("desk_fill", 'AREA', (1.0, 1.4, 2.2), 18, (1.0, 0.86, 0.8), 0.8, 0.8, rot=(radians(-35), radians(-30), 0))
w = bpy.data.worlds.new("world"); scene.world = w; w.use_nodes = True
w.node_tree.nodes["Background"].inputs[0].default_value = (0.05, 0.06, 0.14, 1)
w.node_tree.nodes["Background"].inputs[1].default_value = 0.55
cam_d = bpy.data.cameras.new("cam"); cam_d.type = 'ORTHO'; cam_d.ortho_scale = 9.4; cam_d.clip_end = 200
cam = link(bpy.data.objects.new("cam", cam_d)); scene.camera = cam
fwd = Vector((-0.6124, 0.6124, -0.5)); target = Vector((2.0, 2.0, 1.32))
cam.location = target - fwd * 40; cam.rotation_euler = (radians(60), 0, radians(45))

r = scene.render
r.engine = 'CYCLES'; scene.cycles.device = 'CPU'; scene.cycles.samples = SAMPLES
scene.cycles.use_adaptive_sampling = True; scene.cycles.adaptive_threshold = 0.02
scene.cycles.use_denoising = True; scene.cycles.denoiser = 'OPENIMAGEDENOISE'
scene.cycles.max_bounces = 8; scene.cycles.diffuse_bounces = 3; scene.cycles.glossy_bounces = 3
scene.cycles.transmission_bounces = 8; scene.cycles.transparent_max_bounces = 8
scene.cycles.caustics_reflective = False; scene.cycles.caustics_refractive = False
scene.cycles.sample_clamp_indirect = 6
r.film_transparent = True
r.resolution_x = WIDTH; r.resolution_y = int(WIDTH * 2 / 3); r.resolution_percentage = 100
scene.view_settings.view_transform = 'AgX'; scene.view_settings.look = 'AgX - Medium High Contrast'
r.image_settings.file_format = 'PNG'; r.image_settings.color_mode = 'RGBA'; r.filepath = OUT
scene.use_nodes = True; nt = scene.node_tree; nt.nodes.clear()
rl = nt.nodes.new("CompositorNodeRLayers"); gl = nt.nodes.new("CompositorNodeGlare"); co = nt.nodes.new("CompositorNodeComposite")
gl.glare_type = 'FOG_GLOW'; gl.quality = 'HIGH'; gl.threshold = 1.0; gl.size = 7
nt.links.new(rl.outputs["Image"], gl.inputs["Image"]); nt.links.new(gl.outputs["Image"], co.inputs["Image"])
nt.links.new(rl.outputs["Alpha"], co.inputs["Alpha"])
bpy.context.view_layer.update()
px = {}
for k, p in ANCHORS.items():
    v = world_to_camera_view(scene, cam, Vector(p))
    px[k] = (round(v.x * r.resolution_x, 1), round((1 - v.y) * r.resolution_y, 1))
json.dump(px, open(OUT.rsplit(".", 1)[0] + "_anchors.json", "w"), indent=1)
bpy.ops.render.render(write_still=True)
print("RENDERED", OUT)
