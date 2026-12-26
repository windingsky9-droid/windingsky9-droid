"""Every chess game WindingSkyy has played on chess.com, as one star in a spiral galaxy.

Two steps:
    python3 scripts/chess_galaxy.py fetch games.json        # download every finished game
    blender -b -P scripts/chess_galaxy.py -- games.json out.png [width] [samples]

The oldest game (September 2021) sits at the core and the newest at the rim.
Gold = win, blue = loss, pearl = draw. Bigger gold stars are wins over
higher-rated opponents. The bright star on the rim is the latest game.
"""
import json, math, random, sys, time, urllib.request

PLAYER = "windingskyy"
DRAWS = ("agreed", "repetition", "stalemate", "insufficient", "50move", "timevsinsufficient")


def fetch(out_path, player=PLAYER):
    """Download every finished game from the public chess.com API."""
    ua = {"User-Agent": "windingsky9-droid profile (chess galaxy render)"}

    def get(url):
        for attempt in range(3):
            try:
                with urllib.request.urlopen(urllib.request.Request(url, headers=ua), timeout=30) as r:
                    return json.load(r)
            except Exception:
                time.sleep(2 + attempt * 2)
        return None

    games = []
    for url in get(f"https://api.chess.com/pub/player/{player}/games/archives")["archives"]:
        month = get(url) or {}
        time.sleep(0.3)
        for g in month.get("games", []):
            me = "white" if g["white"]["username"].lower() == player else "black"
            op = "black" if me == "white" else "white"
            res = g[me]["result"]
            out = "W" if res == "win" else ("D" if res in DRAWS else "L")
            games.append(dict(end=g.get("end_time"), tc=g.get("time_class"), me=me[0], out=out,
                              r=g[me].get("rating"), ro=g[op].get("rating"), rules=g.get("rules")))
    games.sort(key=lambda x: x["end"] or 0)
    json.dump(games, open(out_path, "w"))
    print(len(games), "games saved to", out_path)


try:
    import bpy, bmesh
    from mathutils import Vector
except ImportError:
    bpy = None

if bpy is None:
    if len(sys.argv) >= 3 and sys.argv[1] == "fetch":
        fetch(sys.argv[2])
    else:
        print(__doc__)
    sys.exit(0)

# ---------- everything below runs inside Blender

argv = sys.argv[sys.argv.index('--') + 1:]
GAMES, OUT = argv[0], argv[1]
W = int(argv[2]) if len(argv) > 2 else 1920
SAMPLES = int(argv[3]) if len(argv) > 3 else 200

G = json.load(open(GAMES))
G = [g for g in G if g.get('end')]
N = len(G)
t0, t1 = G[0]['end'], G[-1]['end']
rng = random.Random(7)

# ---------- scene reset
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.render.engine = 'CYCLES'
sc.cycles.device = 'CPU'
sc.cycles.samples = SAMPLES
sc.cycles.use_denoising = True
sc.render.resolution_x = W
sc.render.resolution_y = int(W * 9 / 16)
sc.render.film_transparent = False
sc.view_settings.view_transform = 'AgX'
sc.view_settings.look = 'AgX - Medium High Contrast'
world = bpy.data.worlds.new('w'); sc.world = world
world.use_nodes = True
bg = world.node_tree.nodes['Background']
bg.inputs[0].default_value = (0.004, 0.008, 0.02, 1)
bg.inputs[1].default_value = 1.0

def emissive(name, strength=1.0, attr=None, color=(1, 1, 1)):
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputMaterial')
    em = nt.nodes.new('ShaderNodeEmission')
    em.inputs['Strength'].default_value = strength
    if attr:
        a = nt.nodes.new('ShaderNodeAttribute'); a.attribute_name = attr
        nt.links.new(a.outputs['Color'], em.inputs['Color'])
    else:
        em.inputs['Color'].default_value = (*color, 1)
    nt.links.new(em.outputs[0], out.inputs[0])
    return m

# ---------- star positions
WIN = (1.00, 0.56, 0.14)
LOSS = (0.22, 0.52, 1.00)
DRAW = (1.00, 0.95, 0.88)
stars = []
R0, R1 = 0.30, 4.6
pitch = 1 / math.tan(math.radians(14))
for i, g in enumerate(G):
    u = (g['end'] - t0) / max(1, t1 - t0)
    v = i / max(1, N - 1)
    s = 0.55 * u + 0.45 * v                       # time -> radius
    r = R0 + (R1 - R0) * s ** 0.85
    arm = 0 if rng.random() < 0.5 else 1
    theta = arm * math.pi + pitch * math.log(r / R0 + 1e-6) + 0.6
    spread = 0.16 + 0.10 * r
    d = rng.gauss(0, spread)
    theta += rng.gauss(0, 0.12)
    if rng.random() < 0.16:
        theta += rng.uniform(0.6, 2.5)       # disc stars between the arms
    x = r * math.cos(theta) + d * -math.sin(theta)
    y = r * math.sin(theta) + d * math.cos(theta)
    z = rng.gauss(0, 0.035 + 0.11 * (1 - s) ** 2)
    out = g['out']
    if out == 'W':
        up = max(0.0, min(2.2, ((g.get('ro') or 0) - (g.get('r') or 0)) / 120.0))
        size, col, k = 0.017 * (1 + 0.6 * up), WIN, 3.2 + 1.6 * up
    elif out == 'D':
        size, col, k = 0.022, DRAW, 4.5
    else:
        size, col, k = 0.0145, LOSS, 3.0
    stars.append((Vector((x, y, z)), size, tuple(c * k for c in col)))

# the newest game: a brighter marker at the rim
last = stars[-1]
stars[-1] = (last[0], last[1] * 2.6, tuple(c * 3 for c in last[2]))

# ---------- one mesh, a small icosphere per star, colour per vertex
me = bpy.data.meshes.new('stars'); bm = bmesh.new()
tmp = bmesh.new(); bmesh.ops.create_icosphere(tmp, subdivisions=2, radius=1.0)
base = [v.co.copy() for v in tmp.verts]
faces = [[v.index for v in f.verts] for f in tmp.faces]
tmp.free()
cols = []
for p, sz, col in stars:
    vs = [bm.verts.new(p + c * sz) for c in base]
    for f in faces:
        bm.faces.new([vs[j] for j in f])
    cols.extend([col] * len(base))
bm.to_mesh(me); bm.free()
ca = me.color_attributes.new(name='col', type='FLOAT_COLOR', domain='POINT')
for i, c in enumerate(cols):
    ca.data[i].color = (*c, 1.0)
ob = bpy.data.objects.new('stars', me); sc.collection.objects.link(ob)
ob.data.materials.append(emissive('stars', 1.0, attr='col'))
for poly in me.polygons:
    poly.use_smooth = True

# ---------- glowing core (camera-facing card with a soft falloff)
def glow_card(name, size, color, strength, loc=(0, 0, 0)):
    bpy.ops.mesh.primitive_plane_add(size=size, location=loc)
    card = bpy.context.object; card.name = name
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; nt.nodes.clear()
    o = nt.nodes.new('ShaderNodeOutputMaterial')
    tc = nt.nodes.new('ShaderNodeTexCoord')
    mp = nt.nodes.new('ShaderNodeMapping'); mp.inputs['Location'].default_value = (-1, -1, 0)
    mp.inputs['Scale'].default_value = (2, 2, 2)
    gr = nt.nodes.new('ShaderNodeTexGradient'); gr.gradient_type = 'SPHERICAL'
    pw = nt.nodes.new('ShaderNodeMath'); pw.operation = 'POWER'; pw.inputs[1].default_value = 2.6
    em = nt.nodes.new('ShaderNodeEmission'); em.inputs['Color'].default_value = (*color, 1)
    tr = nt.nodes.new('ShaderNodeBsdfTransparent')
    mix = nt.nodes.new('ShaderNodeMixShader')
    mul = nt.nodes.new('ShaderNodeMath'); mul.operation = 'MULTIPLY'; mul.inputs[1].default_value = strength
    L = nt.links.new
    L(tc.outputs['UV'], mp.inputs['Vector']); L(mp.outputs[0], gr.inputs['Vector'])
    L(gr.outputs['Fac'], pw.inputs[0]); L(pw.outputs[0], mul.inputs[0]); L(mul.outputs[0], em.inputs['Strength'])
    L(pw.outputs[0], mix.inputs['Fac']); L(tr.outputs[0], mix.inputs[1]); L(em.outputs[0], mix.inputs[2])
    L(mix.outputs[0], o.inputs[0])
    m.blend_method = 'BLEND'
    card.data.materials.append(m)
    return card

# ---------- camera
cam_d = bpy.data.cameras.new('cam'); cam = bpy.data.objects.new('cam', cam_d); sc.collection.objects.link(cam)
cam.location = (0.3, -9.1, 12.1)
target = bpy.data.objects.new('target', None); target.location = (0.1, -0.5, 0); sc.collection.objects.link(target)
tt = cam.constraints.new('TRACK_TO'); tt.target = target; tt.track_axis = 'TRACK_NEGATIVE_Z'; tt.up_axis = 'UP_Y'
cam_d.lens = 33
cam_d.dof.use_dof = True
cam_d.dof.focus_object = target
cam_d.dof.aperture_fstop = 4.0
sc.camera = cam

bpy.ops.mesh.primitive_uv_sphere_add(radius=0.11, location=(0, 0, 0.02), segments=48, ring_count=24)
core = bpy.context.object
core.data.materials.append(emissive('core', 38.0, color=(1.0, 0.86, 0.62)))
bpy.ops.object.shade_smooth()

# ---------- faint nebula disc in the galaxy plane
bpy.ops.mesh.primitive_plane_add(size=13, location=(0, 0, -0.03))
neb = bpy.context.object
m = bpy.data.materials.new('neb'); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear()
o = nt.nodes.new('ShaderNodeOutputMaterial'); tc = nt.nodes.new('ShaderNodeTexCoord')
noise = nt.nodes.new('ShaderNodeTexNoise'); noise.inputs['Scale'].default_value = 1.6; noise.inputs['Detail'].default_value = 8
ramp = nt.nodes.new('ShaderNodeValToRGB')
ramp.color_ramp.elements[0].color = (0.10, 0.18, 0.55, 1); ramp.color_ramp.elements[1].color = (0.85, 0.30, 0.55, 1)
mp = nt.nodes.new('ShaderNodeMapping'); mp.inputs['Location'].default_value = (-1, -1, 0); mp.inputs['Scale'].default_value = (2, 2, 2)
gr = nt.nodes.new('ShaderNodeTexGradient'); gr.gradient_type = 'SPHERICAL'
pw = nt.nodes.new('ShaderNodeMath'); pw.operation = 'POWER'; pw.inputs[1].default_value = 1.7
mul = nt.nodes.new('ShaderNodeMath'); mul.operation = 'MULTIPLY'; mul.inputs[1].default_value = 0.30
em = nt.nodes.new('ShaderNodeEmission'); tr = nt.nodes.new('ShaderNodeBsdfTransparent'); mix = nt.nodes.new('ShaderNodeMixShader')
L = nt.links.new
L(tc.outputs['Object'], noise.inputs['Vector']); L(noise.outputs['Fac'], ramp.inputs['Fac']); L(ramp.outputs['Color'], em.inputs['Color'])
L(tc.outputs['UV'], mp.inputs['Vector']); L(mp.outputs[0], gr.inputs['Vector']); L(gr.outputs['Fac'], pw.inputs[0])
L(pw.outputs[0], mul.inputs[0]); L(mul.outputs[0], em.inputs['Strength'])
L(pw.outputs[0], mix.inputs['Fac']); L(tr.outputs[0], mix.inputs[1]); L(em.outputs[0], mix.inputs[2]); L(mix.outputs[0], o.inputs[0])
m.blend_method = 'BLEND'; neb.data.materials.append(m)

# ---------- distant background stars
me2 = bpy.data.meshes.new('bg'); bm = bmesh.new()
tmp = bmesh.new(); bmesh.ops.create_icosphere(tmp, subdivisions=1, radius=1.0)
b2 = [v.co.copy() for v in tmp.verts]; f2 = [[v.index for v in f.verts] for f in tmp.faces]; tmp.free()
rr = random.Random(3)
for _ in range(700):
    d = Vector((rr.gauss(0, 1), rr.gauss(0, 1), rr.gauss(0, 1))).normalized()
    if d.y < -0.2:         # keep them behind the galaxy, away from the camera
        d.y = -d.y
    p = d * 55; sz = rr.uniform(0.03, 0.075)
    vs = [bm.verts.new(p + c * sz) for c in b2]
    for f in f2:
        bm.faces.new([vs[j] for j in f])
bm.to_mesh(me2); bm.free()
bgo = bpy.data.objects.new('bgstars', me2); sc.collection.objects.link(bgo)
bgo.data.materials.append(emissive('bgstars', 0.9, color=(0.80, 0.86, 1.0)))

# ---------- bloom
sc.use_nodes = True
ct = sc.node_tree; ct.nodes.clear()
rl = ct.nodes.new('CompositorNodeRLayers')
gl = ct.nodes.new('CompositorNodeGlare'); gl.glare_type = 'FOG_GLOW'; gl.quality = 'HIGH'; gl.threshold = 0.65; gl.size = 7; gl.mix = 0.0
comp = ct.nodes.new('CompositorNodeComposite')
ct.links.new(rl.outputs['Image'], gl.inputs['Image']); ct.links.new(gl.outputs['Image'], comp.inputs['Image'])

sc.render.filepath = OUT
sc.render.image_settings.file_format = 'PNG'
bpy.ops.render.render(write_still=True)
print('STARS', N, 'saved', OUT)
