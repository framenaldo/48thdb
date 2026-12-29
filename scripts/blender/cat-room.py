"""The cats' shared room (ห้องรวมแมว): one long room in four parts — living room, window seat, cat towers, garden — seen from the side and a little from
above by a flat camera, so a pixel cat keeps her size wherever she is. 1 unit = 100 px on the page.
  Blender -b --factory-startup --python scripts/blender/cat-room.py -- <out dir> [day|night|both] [scale] [samples]
With 'pixel' in place of day/night it writes the room as pixel art instead (room-px-day.png, room-px-night.png, 672 x 256): the colours, the light and the
edges are taken from the model apart and put together in a few flat tones, so its dots are the cat's own.
A fifth word is the room's look (the owner, 28 Dec 2026: every room its own): home, cafe, japan or sea. The places a cat can be are the same in all of them, to
the dot, since the Worker knows only one list (spots.json); what stands there, the walls, the view and the garden differ.
Writes room-day.png, room-night.png and spots.json: every place a cat can be, in page pixels, by the surface it is on."""
import bpy, math, random, json, sys, os   # cat-rooms.py runs the tools above 'the shell' and everything from 'camera' on for its own rooms
from mathutils import Vector
from bpy_extras.object_utils import world_to_camera_view
A = sys.argv[sys.argv.index('--') + 1:]; OUT = A[0]; WHEN = A[1] if len(A) > 1 else 'both'; SC = float(A[2]) if len(A) > 2 else 2; SPP = int(A[3]) if len(A) > 3 else 96
TH = A[4] if len(A) > 4 else 'home'; PIX = WHEN == 'pixel'; W, H, TILT = 15.6, (15.6 * 256 / 672 if PIX else 5.2), math.radians(20)   # pixel: a picture of 672 x 256, one dot of it one dot of a cat
random.seed(48)
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
def srgb(h):
    h = h.lstrip('#'); c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple((v / 12.92 if v <= .04045 else ((v + .055) / 1.055) ** 2.4) for v in c) + (1,)
MATS = {}
# the first room's colours, and what each is in the others
RE = {'home': {}, 'cafe': {'#f9dbe4': '#f2e2c9', '#f8d5df': '#ecd8b9', '#fff6f2': '#5f8f7b', '#fffaf7': '#6f9f8a', '#e88fae': '#b8643e', '#f0a3be': '#cf8552', '#7cc4ba': '#e3ad48', '#8fd0c6': '#dca548', '#f2c14e': '#7fae86', '#e4457e': '#c8443c',
                           '#6cb7ac': '#a8683f', '#b9794d': '#8a5a3c', '#8f5b38': '#6a4129', '#fbe9da': '#f3dfc0', '#c88d5d': '#8a5a3c', '#f07aa3': '#e07a68', '#d9a878': '#b98055', '#c9995a': '#6a4633'},
      'japan': {'#f9dbe4': '#f3e8cf', '#f8d5df': '#efe2c6', '#fff6f2': '#7a4e35', '#fffaf7': '#8a5a3e', '#e88fae': '#c5473f', '#f0a3be': '#d8705d', '#7cc4ba': '#7d9f5f', '#8fd0c6': '#4a6a9c', '#f2c14e': '#dba640', '#e4457e': '#c5473f',
                '#6cb7ac': '#4a78b4', '#b9794d': '#7a4e35', '#8f5b38': '#5b3827', '#fbe9da': '#f0e3c8', '#c88d5d': '#7a4e35', '#d8b98c': '#b3c678', '#c39f6c': '#96ad5c', '#f07aa3': '#e9b548', '#d9a878': '#8f6042', '#c9995a': '#5b3827'},
      'sea': {'#f9dbe4': '#dceff4', '#f8d5df': '#d0e8ef', '#fff6f2': '#f5fafb', '#fffaf7': '#ffffff', '#e88fae': '#ef8b70', '#f0a3be': '#f6aa90', '#7cc4ba': '#2f7fa8', '#8fd0c6': '#4fa9c9', '#f2c14e': '#f6cf63', '#e4457e': '#e2574c', '#6cb7ac': '#ef8b70',
              '#b9794d': '#e9f1f3', '#8f5b38': '#c4dbe3', '#fbe9da': '#fdf6e8', '#c88d5d': '#c9a877', '#f07aa3': '#ffffff', '#d9a878': '#dfc79d', '#c9995a': '#a98a62', '#fff3ea': '#ffffff', '#fbe3d6': '#bfdfec', '#a87449': '#b8a688'}}[TH]
def mat(col, rough=.75, emit=0, sheen=0, alpha=1, spec=.3):
    k = (col, rough, emit, sheen, alpha)
    if k in MATS: return MATS[k]
    m = bpy.data.materials.new(col); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = srgb(RE.get(col, col)); b.inputs['Roughness'].default_value = rough
    b.inputs['Specular IOR Level'].default_value = spec
    if emit: b.inputs['Emission Color'].default_value = srgb(RE.get(col, col)); b.inputs['Emission Strength'].default_value = emit
    if sheen: b.inputs['Sheen Weight'].default_value = sheen
    if alpha < 1: b.inputs['Alpha'].default_value = alpha
    MATS[k] = m; return m
def fin(o, m, bevel=0, seg=3, smooth=True):
    o.data.materials.clear(); o.data.materials.append(m)
    if bevel: b = o.modifiers.new('b', 'BEVEL'); b.width = bevel; b.segments = seg; b.limit_method = 'ANGLE'
    if smooth:
        for p in o.data.polygons: p.use_smooth = True
        if bevel or len(o.data.polygons) > 6: w = o.modifiers.new('w', 'WEIGHTED_NORMAL'); w.keep_sharp = True
    return o
def box(x0, x1, y0, y1, z0, z1, m, bevel=.02, rot=None):
    bpy.ops.mesh.primitive_cube_add(size=1, location=((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2)); o = bpy.context.object; o.scale = (x1 - x0, y1 - y0, z1 - z0); bpy.ops.object.transform_apply(scale=True)
    if rot: o.rotation_euler = rot
    return fin(o, m, min(bevel, (x1 - x0) * .49, (y1 - y0) * .49, (z1 - z0) * .49), smooth=TH == 'home' or bevel > 0)
def cyl(x, y, z0, z1, r, m, r2=None, seg=40, bevel=.01, rot=None):
    bpy.ops.mesh.primitive_cone_add(vertices=seg, radius1=r, radius2=r if r2 is None else r2, depth=z1 - z0, location=(x, y, (z0 + z1) / 2)); o = bpy.context.object
    if rot: o.rotation_euler = rot
    return fin(o, m, bevel)
def ball(x, y, z, r, m, s=(1, 1, 1), sub=3):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=sub, radius=r, location=(x, y, z)); o = bpy.context.object; o.scale = s; return fin(o, m)
def soft(x0, x1, y0, y1, z0, z1, m, puff=.55, rot=None):
    """a cushion: a box rounded by subdivision"""
    bpy.ops.mesh.primitive_cube_add(size=1, location=((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2)); o = bpy.context.object; o.scale = (x1 - x0, y1 - y0, z1 - z0); bpy.ops.object.transform_apply(scale=True)
    if rot: o.rotation_euler = rot
    b = o.modifiers.new('b', 'BEVEL'); b.width = min(x1 - x0, y1 - y0, z1 - z0) * puff * .8; b.segments = 2; s = o.modifiers.new('s', 'SUBSURF'); s.levels = s.render_levels = 3
    o.data.materials.append(m); [setattr(p, 'use_smooth', True) for p in o.data.polygons]; return o
def tube(pts, r, m, res=8):
    if PIX: r = max(r, .0165)
    c = bpy.data.curves.new('t', 'CURVE'); c.dimensions = '3D'; c.bevel_depth = r; c.bevel_resolution = 4; c.use_fill_caps = True; s = c.splines.new('BEZIER'); s.bezier_points.add(len(pts) - 1)
    for p, q in zip(s.bezier_points, pts): p.co = q; p.handle_left_type = p.handle_right_type = 'AUTO'
    o = bpy.data.objects.new('t', c); sc.collection.objects.link(o); c.materials.append(m); return o
def leaf(x, y, z, a, tilt, l, w, m):
    v = [(0, 0, 0), (w / 2, l * .35, .03), (w * .36, l * .75, .02), (0, l, 0), (-w * .36, l * .75, .02), (-w / 2, l * .35, .03), (0, l * .5, -.01)]
    me = bpy.data.meshes.new('l'); me.from_pydata(v, [], [(0, 1, 6), (1, 2, 6), (2, 3, 6), (3, 4, 6), (4, 5, 6), (5, 0, 6)]); o = bpy.data.objects.new('l', me); sc.collection.objects.link(o)
    o.location = (x, y, z); o.rotation_euler = (tilt, 0, a); fin(o, m); return o
def plant(x, y, z, pot, n=12, l=.42, h=.05, g='#4f9d6b'):
    cyl(x, y, z, z + .24, .13, mat(pot, .5), .17); cyl(x, y, z + .2, z + .235, .15, mat('#5b4034'), .15, bevel=0)
    for i in range(n): leaf(x, y, z + .22, i * 2.4 + random.random() * .5, .35 + .9 * random.random(), l * (.75 + random.random() * .5), l * .36, mat(random.choice([g, '#3f8a5a', '#6bb381']), .55))
def slab(pts, y0, y1, m, bevel=0):
    """a flat shape, its corners in x and z, as thick as from y0 to y1"""
    n = len(pts); v = [(x, y0, z) for x, z in pts] + [(x, y1, z) for x, z in pts]; me = bpy.data.meshes.new('s'); me.from_pydata(v, [], [tuple(range(n)), tuple(range(2 * n - 1, n - 1, -1))] + [(i, i + n, (i + 1) % n + n, (i + 1) % n) for i in range(n)]); me.update()
    o = bpy.data.objects.new('s', me); sc.collection.objects.link(o); return fin(o, m, bevel, smooth=False)
def ring(x, y, z, r, t, m, rot=(math.pi / 2, 0, 0)): bpy.ops.mesh.primitive_torus_add(major_radius=r, minor_radius=t, major_segments=40, minor_segments=8, location=(x, y, z), rotation=rot); return fin(bpy.context.object, m)
def paw(cx, y, cz, r, m):
    for a, b, q in ((0, 0, 1.25), (-1.5, 1.35, .55), (-.55, 2.05, .6), (.55, 2.05, .6), (1.5, 1.35, .55)): cyl(cx + a * r, y, cz + b * r - .004, cz + b * r + .004, r * q, m, bevel=0, rot=(math.pi / 2, 0, 0))
SPOTS = []
QUIET = []   # things too small for a line round them
def mark(): return set(bpy.data.objects)
def quiet(was): QUIET.extend(o for o in bpy.data.objects if o not in was)
def one(was):
    new = [o for o in bpy.data.objects if o not in was]
    for o in new: o['one'] = new[0].name
def spot(surf, x, y, z, kind=''): SPOTS.append((surf, x, y, z, kind))

# ---- the shell: floor boards, back wall with a dado, skirting
box(-.6, 11.7, -.7, 5.2, -.2, -.012, mat('#a87449', .8), 0)
BACK = 5.0; wood = ['#d9a878', '#d2a071', '#deb084', '#cf9a6a', '#d8a97c']; GX = 11.7
if TH == 'home':
    y = -.6
    while y < BACK:
        x = -.5 - random.random() * 1.5
        while x < GX - .06:
            l = 1.5 + random.random() * 1.4; x1 = min(x + l, GX - .06); box(x, x1 - .012, y, y + .388, -.1, 0, mat(random.choice(wood), .42), .008); x += l
        y += .4
elif TH == 'cafe':
    for i in range(21):
        for j in range(10): box(-.6 + i * .6, min(GX - .06, i * .6 - .012), -.6 + j * .6, min(BACK, -.012 + j * .6), -.1, 0, mat(('#efe2cb', '#d3b995')[(i + j) % 2], .4), 0)
elif TH == 'japan':   # tatami: long mats, a dark band along each
    for j in range(4):
        x = -.6 - (j % 2) * 1.45; yy = -.62 + j * 1.45
        while x < GX - .06:
            x1 = min(x + 2.9, GX - .06); box(x, x1, yy, min(BACK, yy + 1.45), -.1, 0, mat(('#d3cf96', '#cac78c')[(int(round(x / 2.9)) + j) % 2], .8), 0); [box(x, x1, min(BACK - .05, yy + q), min(BACK, yy + q + .07), -.09, .006, mat('#5f7350', .9), 0) for q in (0, 1.38)]; x += 2.9
else:
    y = -.6
    while y < BACK:
        x = -.5 - random.random() * 1.5
        while x < GX - .06: l = 1.5 + random.random() * 1.4; x1 = min(x + l, GX - .06); box(x, x1 - .012, y, y + .388, -.1, 0, mat(random.choice(['#e6d9c4', '#dfd1ba', '#eadfcc', '#dbccb3']), .42), .008); x += l
        y += .4
box(-.5, GX, BACK, BACK + .2, 0, 4.6, mat('#f9dbe4', .9), 0)
if TH == 'home':
    for i in range(int(GX / .3) + 1): box(i * .3 + .06, i * .3 + .14, BACK - .006, BACK, 1.0, 4.6, mat('#f8d5df', .9), 0)
elif TH == 'cafe':   # bricks, whitewashed
    for j in range(17):
        for i in range(-1, 21): box(max(-.5, i * .6 + (j % 2) * .3 + .02), min(GX, i * .6 + (j % 2) * .3 + .58), BACK - .004, BACK, 1.02 + j * .22, 1.2 + j * .22, mat('#f8d5df', .9), 0) if (i * 7 + j * 5) % 11 in (0, 4) and i * .6 + (j % 2) * .3 < GX - .4 else None
elif TH == 'sea':
    for j in range(12): box(-.5, GX, BACK - .006, BACK, 1.05 + j * .32, 1.09 + j * .32, mat('#f8d5df', .9), 0)
else:   # posts and a lintel of dark wood
    for x in (2.95, 4.12, 8.62): box(x, x + .14, BACK - .05, BACK, .1, 4.6, mat('#7a4e35', .6), .01)
    box(-.5, GX, BACK - .06, BACK, 3.86, 4.0, mat('#7a4e35', .6), .01)
if TH == 'home':
    box(-.5, GX, BACK - .05, BACK, 0, .95, mat('#fff6f2', .6), 0); box(-.5, GX, BACK - .11, BACK, .93, 1.0, mat('#ffffff', .5), .02); box(-.5, GX, BACK - .09, BACK, 0, .14, mat('#ffffff', .5), .02)
    for i in range(18):
        x = .1 + i * .66
        if x < GX - .6: box(x, x + .5, BACK - .075, BACK - .04, .22, .84, mat('#fffaf7', .6), .02)
elif TH == 'japan':   # paper panels along the foot of the wall
    box(-.5, GX, BACK - .05, BACK, 0, .95, mat('#fbf6ea', .8), 0); box(-.5, GX, BACK - .1, BACK, .93, 1.0, mat('#fff6f2', .6), .01); box(-.5, GX, BACK - .1, BACK, 0, .12, mat('#fff6f2', .6), .01)
    for i in range(27): box(-.1 + i * .44, -.1 + i * .44 + (.07 if i % 4 == 0 else .028), BACK - .075, BACK - .04, .1, .95, mat('#8a5a3e', .6), 0)
    box(-.5, GX, BACK - .072, BACK - .04, .5, .53, mat('#8a5a3e', .6), 0)
else:
    box(-.5, GX, BACK - .05, BACK, 0, .95, mat('#fff6f2', .6), 0); cap = '#5f8f7b' if TH == 'cafe' else '#ffffff'; box(-.5, GX, BACK - .11, BACK, .93, 1.0, mat('#4d7a68' if TH == 'cafe' else '#ffffff', .5), .02); box(-.5, GX, BACK - .09, BACK, 0, .14, mat('#4d7a68' if TH == 'cafe' else '#ffffff', .5), .02)
    for i in range(18 if TH == 'cafe' else 38):
        x = .1 + i * .66 if TH == 'cafe' else i * .31
        if x < GX - (.6 if TH == 'cafe' else .1): box(x, x + (.5 if TH == 'cafe' else .02), BACK - .075, BACK - .04, .22 if TH == 'cafe' else .14, .84 if TH == 'cafe' else .93, mat('#fffaf7' if TH == 'cafe' else '#d6e6ec', .6), .01)
# ---- 1 the living room: a sofa, a lamp, a bookcase, a rug
pink, cream = mat('#e88fae', .95, sheen=.5), mat('#fff1e6', .9, sheen=.3)
SX, SY = .75, 3.35
if TH == 'home':
    for lx in (SX + .1, SX + 2.3): cyl(lx, SY + .1, 0, .16, .035, mat('#8a5a3c'), .05); cyl(lx, SY + 1.0, 0, .16, .035, mat('#8a5a3c'), .05)
    soft(SX - .02, SX + 2.42, SY, SY + 1.12, .14, .42, pink, .5)
    for i in range(2): soft(SX + .2 + i * 1.0, SX + 1.2 + i * 1.0, SY - .06, SY + .8, .38, .6, mat('#f0a3be', .95, sheen=.5), .6)
    soft(SX - .02, SX + 2.42, SY + .74, SY + 1.16, .3, 1.24, pink, .5)
    for i in (0, 1): soft(SX - .1 + i * 2.2, SX + .24 + i * 2.2, SY - .04, SY + 1.1, .16, .86, pink, .6)
    soft(SX + .28, SX + .74, SY + .3, SY + .56, .56, 1.0, mat('#fff1e6', .95, sheen=.3), .7, (-.3, 0, .15)); soft(SX + 1.68, SX + 2.12, SY + .32, SY + .56, .56, .98, mat('#7cc4ba', .95, sheen=.3), .7, (-.3, 0, -.2))
elif TH == 'cafe':   # a long seat of buttoned leather
    box(SX - .1, SX + 2.5, SY + .06, SY + 1.12, 0, .3, mat('#6a4129', .6), .02); soft(SX - .1, SX + 2.5, SY - .06, SY + .82, .28, .6, pink, .5); soft(SX - .1, SX + 2.5, SY + .74, SY + 1.16, .4, 1.24, pink, .4)
    _m = mark()
    for i in range(6): [ball(SX + .15 + i * .42 + (k % 2) * .2, SY + .73, .78 + k * .24, .035, mat('#8d4527'), sub=2) for k in range(2)]
    quiet(_m); soft(SX + .02, SX + .5, SY + .3, SY + .56, .58, 1.02, mat('#7cc4ba', .95), .7, (-.3, 0, .15)); soft(SX + 1.92, SX + 2.36, SY + .32, SY + .56, .58, 1.0, mat('#f2c14e', .95), .7, (-.3, 0, -.2))
elif TH == 'japan':   # a warm table with its quilt, a chest of drawers behind
    box(SX - .05, SX + 2.45, SY + .66, SY + 1.2, 0, 1.2, mat('#b9794d', .6), .02); box(SX - .1, SX + 2.5, SY + .6, SY + 1.22, 1.17, 1.24, mat('#8f5b38', .6), .01)
    for i in range(3): box(SX + .03 + i * .8, SX + .77 + i * .8, SY + .64, SY + .68, .72, 1.1, mat('#d9a878', .6), .01); ball(SX + .4 + i * .8, SY + .62, .91, .035, mat('#2c2422'), sub=2)
    soft(SX - .28, SX + 2.66, SY - .42, SY + .64, .0, .5, mat('#4a6aa8', .95), .35)
    _m = mark()
    for i in range(7): [cyl(SX + .02 + i * .39 + (k % 2) * .2, SY - .4, .15 + k * .15 - .004, .15 + k * .15 + .004, .05, mat('#e9edf4'), bevel=0, rot=(math.pi / 2, 0, 0)) for k in range(2)]
    quiet(_m); box(SX - .06, SX + 2.44, SY - .24, SY + .56, .5, .59, mat('#d79f68', .5), .02)
    for x, yy, z in ((2.2, .34, .66), (2.32, .22, .66), (2.27, .3, .77)): ball(SX + x, SY + yy, z, .085, mat('#f08c2e', .7), sub=2)
else:   # a boat for a sofa
    slab([(SX - .34, .5), (SX + 2.74, .5), (SX + 2.36, .1), (SX + .04, .1)], SY - .06, SY + 1.1, mat('#ffffff', .5), .03); slab([(SX - .42, .58), (SX + 2.82, .58), (SX + 2.72, .44), (SX - .32, .44)], SY - .13, SY - .04, mat('#e2574c', .5), .02); slab([(SX - .02, .22), (SX + 2.42, .22), (SX + 2.36, .1), (SX + .04, .1)], SY - .08, SY + 1.1, mat('#2f7fa8', .5), 0)
    box(SX - .4, SX + 2.8, SY + 1.0, SY + 1.12, .4, .72, mat('#e2574c', .5), .03)
    for lx in (SX + .4, SX + 2.0): box(lx - .12, lx + .12, SY + .1, SY + 1, 0, .12, mat('#a98a62'), .02)
    soft(SX - .16, SX + 2.56, SY - .05, SY + .84, .44, .6, mat('#8fd0c6', .95), .5); soft(SX - .02, SX + 2.42, SY + .76, SY + 1.16, .5, 1.24, mat('#fdf6e8', .95), .5)
    for i in range(5): box(SX + .2 + i * .48, SX + .38 + i * .48, SY + .745, SY + .8, .66, 1.16, mat('#4f9fc4', .95), .02)
    soft(SX + .02, SX + .46, SY + .36, SY + .6, .62, 1.04, mat('#e88fae', .95), .7, (-.3, 0, .15)); soft(SX + 1.96, SX + 2.38, SY + .36, SY + .6, .62, 1.02, mat('#f2c14e', .95), .7, (-.3, 0, -.2))
spot('sofa', SX + .98, SY + .06, .6); spot('sofa', SX + 1.62, SY - .02, .6); spot('sofaback', SX + .75, SY + .9, 1.24); spot('sofaback', SX + 1.72, SY + .9, 1.24)
if TH == 'home':
    LX = .33; cyl(LX, 4.2, 0, .05, .2, mat('#c9995a', .35)); cyl(LX, 4.2, .05, 1.95, .022, mat('#c9995a', .35)); LAMP = (LX, 4.2, 2.12)
    sh = cyl(LX, 4.2, 1.88, 2.34, .3, mat('#ffe9c9', .9, .5), .19, bevel=0)
elif TH == 'cafe':
    LX = .42; LAMP = (LX, 4.0, 3.3); tube([(LX, 4.0, 3.5), (LX, 4.0, 4.6)], .012, mat('#4a3226')); sh = cyl(LX, 4.0, 3.2, 3.52, .32, mat('#ffe2b0', .9, .5), .1, bevel=0); cyl(.32, 4.3, 0, .3, .2, mat('#c0703f'), .24); ball(.32, 4.3, .62, .34, mat('#5a9a6c'), (1, 1, 1.15), 2); ball(.42, 4.2, .95, .22, mat('#74b083'), sub=2)
elif TH == 'japan':
    LX = .3; LAMP = (LX, 3.4, .75); sh = box(LX - .2, LX + .2, 3.2, 3.6, .22, 1.04, mat('#ffedc8', .9, .5), .01); [box(LX + a - .02, LX + a + .02, 3.17 if b < 0 else 3.6, 3.2 if b < 0 else 3.63, 0, 1.12, mat('#5b3827')) for a in (-.2, .2) for b in (-1, 1)]; box(LX - .23, LX + .23, 3.16, 3.64, 1.06, 1.12, mat('#5b3827'), .01); box(LX - .2, LX + .2, 3.165, 3.19, .6, .625, mat('#5b3827'), 0)
else:   # a lighthouse
    LX = .33; LAMP = (LX, 4.2, 2.0)
    for i in range(5): cyl(LX, 4.2, .06 + i * .34, .06 + (i + 1) * .34, .25 - i * .022, mat('#e2574c' if i % 2 else '#ffffff', .6), .25 - (i + 1) * .022, bevel=0)
    cyl(LX, 4.2, 0, .07, .3, mat('#a98a62')); cyl(LX, 4.2, 1.76, 1.82, .22, mat('#33566b')); sh = cyl(LX, 4.2, 1.82, 2.12, .13, mat('#ffe9a9', .9, .5), bevel=0); cyl(LX, 4.2, 2.12, 2.34, .19, mat('#e2574c'), .01, bevel=0)
BX = 3.42; bw = mat('#b9794d', .6)
box(BX, BX + .06, 4.4, 4.94, 0, 2.3, bw); box(BX + 1.04, BX + 1.1, 4.4, 4.94, 0, 2.3, bw); box(BX, BX + 1.1, 4.88, 4.94, 0, 2.3, mat('#8f5b38', .7), 0)
for z in (.08, .62, 1.16, 1.7, 2.26): box(BX, BX + 1.1, 4.4, 4.94, z, z + .05, bw)
if TH == 'home':
    _m = mark()
    for s, z in enumerate((.13, .67, 1.21)):
        x = BX + .1
        while x < BX + .82:
            w = .06 + random.random() * .06; h = .28 + random.random() * .14; box(x, x + w - .008, 4.5, 4.84, z, z + h, mat(random.choice(['#e4457e', '#2e8c82', '#f2c14e', '#6c8bd6', '#f7efe6', '#e98a5b', '#9a6fc0']), .7), .008); x += w
            if random.random() < .16: x += .1
    quiet(_m); plant(BX + .3, 4.66, 1.75, '#ffffff', 9, .24); box(BX + .62, BX + .92, 4.6, 4.66, 1.76, 2.06, mat('#ffffff', .5), .01)
else:
    _m = mark()
    if TH == 'cafe':   # cups, jars of beans, cakes under the glass
        for i in range(4): x = BX + .19 + i * .23; cyl(x, 4.55, 1.21, 1.39, .075, mat(['#ffffff', '#c8443c', '#5f8f7b', '#e3ad48'][i]), .09); ring(x + .1, 4.55, 1.3, .045, .014, mat(['#ffffff', '#c8443c', '#5f8f7b', '#e3ad48'][i]))
        for i in range(3): x = BX + .23 + i * .32; cyl(x, 4.6, .67, .92, .11, mat(['#7a4a2e', '#d9a878', '#a8683f'][i])); cyl(x, 4.6, .92, 1.0, .115, mat('#f3dfc0'))
        for i in range(2): x = BX + .32 + i * .47; cyl(x, 4.55, .13, .3, .17, mat(['#f6d9c9', '#6a4129'][i])); cyl(x, 4.55, .3, .34, .18, mat(['#d95f5f', '#fff1e6'][i])); ball(x, 4.52, .38, .045, mat('#c8443c'), sub=2)
        cyl(BX + .3, 4.62, 1.75, 1.98, .13, mat('#ffffff'), .16); ring(BX + .48, 4.62, 1.87, .06, .02, mat('#ffffff')); cyl(BX + .78, 4.62, 1.75, 1.84, .1, mat('#c0703f')); ball(BX + .78, 4.62, 1.98, .16, mat('#5a9a6c'), sub=2)
    elif TH == 'japan':
        for i in range(3): x = BX + .22 + i * .32; cyl(x, 4.58, 1.21, 1.4, .07, mat(['#4a6a9c', '#e9edf4', '#7d9f5f'][i]), .11)
        for x, r, z in ((BX + .3, .17, .67), (BX + .72, .2, .67)): ball(x, 4.6, z + r * .9, r, mat('#d03a34'), sub=3); cyl(x, 4.6 - r * .97, z + r * 1.1 - .01, z + r * 1.1 + .01, r * .55, mat('#fbf0dc'), bevel=0, rot=(math.pi / 2, 0, 0)); [cyl(x + d * r * .24, 4.6 - r * 1.05, z + r * 1.14 - .006, z + r * 1.14 + .006, r * .12, mat('#2c2422'), bevel=0, rot=(math.pi / 2, 0, 0)) for d in (-1, 1)]   # two daruma
        for i in range(4): box(BX + .12, BX + .98, 4.5, 4.84, .14 + i * .1, .22 + i * .1, mat(['#c5473f', '#e9edf4', '#4a6a9c', '#dba640'][i]), .02)
        cyl(BX + .3, 4.62, 1.75, 2.0, .06, mat('#4a6a9c'), .12); tube([(BX + .3, 4.62, 1.98), (BX + .36, 4.6, 2.12), (BX + .5, 4.58, 2.2)], .012, mat('#5b3827')); [ball(BX + .3 + a, 4.55, 2.02 + b, .035, mat('#f2a3b5'), sub=1) for a, b in ((.03, .06), (.1, .13), (.2, .17))]
        ball(BX + .78, 4.6, 1.87, .13, mat('#ffffff'), (1, .9, .95)); ball(BX + .78, 4.56, 2.04, .11, mat('#ffffff')); [cyl(BX + .78 + d * .07, 4.56, 2.11, 2.18, .035, mat('#ffffff'), 0, bevel=0) for d in (-1, 1)]; box(BX + .7, BX + .86, 4.45, 4.5, 1.93, 1.96, mat('#d03a34'), 0)   # a lucky cat
    else:   # shells, a bottle with a ship's sail, stars of the sea
        for i in range(4): cyl(BX + .2 + i * .23, 4.58, 1.21, 1.42, .075, mat(['#9ed3ee', '#f6cf63', '#ef8b70', '#7fc7bd'][i]), .06)
        cyl(BX + .55, 4.6, .8 - .3, .8 + .3, .12, mat('#c9e9f2'), rot=(0, math.pi / 2, 0)); slab([(BX + .42, .76), (BX + .62, .76), (BX + .52, .9)], 4.46, 4.47, mat('#ffffff')); box(BX + .4, BX + .68, 4.45, 4.47, .72, .76, mat('#a5673a'), 0)
        for x, c in ((BX + .28, '#ef8b70'), (BX + .76, '#f6cf63')): slab([(x + math.cos(math.pi / 2 + k * math.pi / 5) * (.17 if k % 2 == 0 else .075), .31 + math.sin(math.pi / 2 + k * math.pi / 5) * (.17 if k % 2 == 0 else .075)) for k in range(10)], 4.5, 4.55, mat(c))
        ball(BX + .3, 4.6, 1.86, .14, mat('#fbe1d2'), (1.15, .8, .9)); [box(BX + .2 + i * .065, BX + .215 + i * .065, 4.45, 4.5, 1.78, 1.94, mat('#e2a68e'), 0) for i in range(4)]; plant(BX + .78, 4.66, 1.75, '#4fa9c9', 9, .24)
    quiet(_m)
spot('case', BX + .55, 4.5, 2.31)
if TH == 'home':
    cyl(1.95, 1.75, 0, .025, 1.55, mat('#f7e3cf', .98, sheen=.4), bevel=.01, seg=96); cyl(1.95, 1.75, .02, .032, 1.3, mat('#f3b8c9', .98, sheen=.4), bevel=0, seg=96); cyl(1.95, 1.75, .03, .04, 1.1, mat('#fbeadb', .98, sheen=.4), bevel=0, seg=96)
    for i, (x, z, w, h, c) in enumerate(((.95, 3.0, .56, .7, '#7cc4ba'), (1.98, 1.62, .5, .56, '#f2c14e'), (2.75, 1.78, .44, .56, '#e88fae'))):
        box(x, x + w, BACK - .05, BACK, z, z + h, mat('#ffffff', .4), .012); box(x + .06, x + w - .06, BACK - .056, BACK - .04, z + .06, z + h - .06, mat(c, .8), 0)
        # a paw print in each frame
        cx, cz, r = x + w / 2, z + h * .44, min(w, h) * .13
        for a, b, q in ((0, 0, 1.25), (-1.5, 1.35, .55), (-.55, 2.05, .6), (.55, 2.05, .6), (1.5, 1.35, .55)): cyl(cx + a * r, BACK - .06, cz + b * r - .004, cz + b * r + .004, r * q, mat('#ffffff', .8), bevel=0, rot=(math.pi / 2, 0, 0))
elif TH == 'cafe':   # a rug with a paw, a board with the day's menu, a clock, a cup
    cyl(1.95, 1.75, 0, .025, 1.5, mat('#7a4a2e', .98), seg=96); cyl(1.95, 1.75, .02, .032, 1.36, mat('#e9cfa4', .98), bevel=0, seg=96)
    for a, b, q in ((0, -.25, .5), (-.62, .3, .21), (-.23, .62, .23), (.23, .62, .23), (.62, .3, .21)): cyl(1.95 + a, 1.75 + b * 1.1, .03, .04, q, mat('#a8683f', .98), bevel=0)
    box(.8, 1.44, BACK - .06, BACK, 2.86, 3.86, mat('#8a5a3c', .6), .012); box(.87, 1.37, BACK - .07, BACK - .05, 2.93, 3.79, mat('#35453f', .9), 0)
    _m = mark(); [box(.93, .93 + w, BACK - .075, BACK - .06, z, z + .035, mat(c), 0) for w, z, c in ((.28, 3.64, '#f6cf63'), (.37, 3.5, '#f3ecdc'), (.3, 3.4, '#f3ecdc'), (.35, 3.3, '#f3ecdc'))]; quiet(_m); paw(1.12, BACK - .08, 3.04, .06, mat('#f2a3b5'))
    cyl(2.98, BACK - .04, 2.02 - .03, 2.02 + .03, .3, mat('#8a5a3c'), rot=(math.pi / 2, 0, 0)); cyl(2.98, BACK - .08, 2.02 - .012, 2.02 + .012, .24, mat('#fffaf0'), bevel=0, rot=(math.pi / 2, 0, 0)); box(2.965, 2.995, BACK - .11, BACK - .1, 2.02, 2.2, mat('#3a2a22'), 0); box(2.98, 3.1, BACK - .11, BACK - .1, 2.005, 2.035, mat('#3a2a22'), 0)
    box(1.86, 2.4, BACK - .05, BACK, 1.6, 2.16, mat('#ffffff', .4), .012); box(1.92, 2.34, BACK - .056, BACK - .04, 1.66, 2.1, mat('#e3ad48'), 0); slab([(2.0, 1.96), (2.22, 1.96), (2.19, 1.74), (2.03, 1.74)], BACK - .07, BACK - .05, mat('#ffffff')); ring(2.24, BACK - .06, 1.87, .045, .016, mat('#ffffff'))
elif TH == 'japan':   # a square of red felt, a hanging scroll, a fan
    box(.62, 3.3, .75, 2.75, 0, .025, mat('#b83c38', .98), .01); box(.74, 3.18, .84, 2.66, .02, .032, mat('#f0d9a8', .98), 0); box(.8, 3.12, .9, 2.6, .03, .038, mat('#cf5148', .98), 0)
    box(.72, 1.42, BACK - .05, BACK - .03, 2.62, 3.72, mat('#4a6a9c', .9), 0); box(.8, 1.34, BACK - .06, BACK - .04, 2.76, 3.58, mat('#fbf6ea', .9), 0); [cyl(1.07, BACK - .06, z - .4, z + .4, .035, mat('#5b3827'), rot=(0, math.pi / 2, 0)) for z in (2.6, 3.74)]; paw(1.07, BACK - .07, 3.02, .1, mat('#2c2422')); box(1.02, 1.12, BACK - .07, BACK - .06, 2.8, 2.88, mat('#d03a34'), 0)
    slab([(2.32, 1.62)] + [(2.32 + math.cos(a) * .52, 1.62 + math.sin(a) * .52) for a in [math.pi * (.14 + .72 * i / 12) for i in range(13)]], BACK - .05, BACK - .03, mat('#d8705d')); slab([(2.32, 1.62)] + [(2.32 + math.cos(a) * .24, 1.62 + math.sin(a) * .24) for a in [math.pi * (.14 + .72 * i / 12) for i in range(13)]], BACK - .06, BACK - .04, mat('#f0e3c8'))
else:   # rings of blue, a life ring, a porthole
    for i, (r, c) in enumerate(((1.55, '#2f7fa8'), (1.34, '#fdf6e8'), (1.1, '#4fa9c9'), (.84, '#fdf6e8'), (.5, '#ef8b70'))): cyl(1.95, 1.75, i * .008, .024 + i * .008, r, mat(c, .98), bevel=0, seg=96)
    for k in range(8): a0 = k * math.pi / 4 + .2; tube([(1.15 + math.cos(a0 + q) * .3, BACK - .08, 3.3 + math.sin(a0 + q) * .3) for q in (0, .27, .53, .79)], .085, mat('#e2574c' if k % 2 else '#ffffff'))
    cyl(2.14, BACK - .04, 1.87 - .04, 1.87 + .04, .29, mat('#c9a877'), rot=(math.pi / 2, 0, 0)); cyl(2.14, BACK - .09, 1.87 - .012, 1.87 + .012, .22, mat('#8fcfe6'), bevel=0, rot=(math.pi / 2, 0, 0)); ball(2.08, BACK - .11, 1.84, .07, mat('#ef8b70'), (1.4, .2, .8), 2); slab([(2.17, 1.84), (2.27, 1.91), (2.27, 1.77)], BACK - .13, BACK - .11, mat('#ef8b70'))
    slab([(2.72, 1.7), (3.2, 1.7), (3.12, 1.6), (2.8, 1.6)], BACK - .05, BACK - .03, mat('#a5673a')); slab([(2.98, 1.74), (3.2, 1.74), (2.98, 2.22)], BACK - .05, BACK - .03, mat('#ffffff')); slab([(2.94, 1.74), (2.76, 1.74), (2.94, 2.08)], BACK - .05, BACK - .03, mat('#e2574c'))
def perch(x, z, w, pad, name):
    box(x - w / 2, x + w / 2, 4.46, BACK, z - .07, z, mat('#d9a878', .45), .03); soft(x - w / 2 + .03, x + w / 2 - .03, 4.48, 4.94, z - .02, z + .06, mat(pad, .95, sheen=.4), .7); spot(name, x, 4.6, z + .06)
    for d in (-1, 1): tube([(x + d * w * .36, 4.9, z - .07), (x + d * w * .36, 4.86, z - .2), (x + d * w * .36, 4.97, z - .3)], .018, mat('#c9995a', .35))
perch(1.3, 2.42, .95, '#8fd0c6', 'l1'); perch(2.62, 2.72, .95, '#f0a3be', 'l2'); perch(1.95, 3.42, .95, '#f2c14e', 'l3')

# ---- 2 the window: a deep seat under it, curtains, plants, floor cushions
X0, X1 = 5.0, 7.75; ZB, ZT = 1.02, 3.35
sky = box(X0 - .1, X1 + .1, BACK - .012, BACK - .004, ZB, ZT, mat('#a9d8f7', 1, .62), 0); SKY = sky
fr = mat({'cafe': '#6a4129', 'japan': '#7a4e35'}.get(TH, '#ffffff'), .45)
for x in (X0 - .08, (X0 + X1) / 2 - .04, X1): box(x, x + .08, BACK - .12, BACK, ZB, ZT, fr)
for z in (ZB, ZB + 1.45, ZT): box(X0 - .09, X1 + .09, BACK - .135, BACK - .01, z, z + .075, fr)
if TH == 'home':
    HILL = [ball(X0 + .55, BACK + .16, ZB - .1, .62, mat('#9ed6a3', 1, .55), (1.5, .28, .8)), ball(X0 + 1.9, BACK + .16, ZB - .16, .62, mat('#86c893', 1, .5), (1.7, .28, .72))]
    for h in HILL: h.location.y = BACK - .06; h.scale.y = .06
elif TH == 'cafe':   # the street over the way
    HILL = []; x = X0 + .02
    for i, (w, h, c, a) in enumerate(((.52, 1.35, '#e9b9a0', '#c8443c'), (.6, 1.75, '#f3dfa8', '#5f8f7b'), (.5, 1.2, '#b9d3c8', '#e3ad48'), (.6, 1.6, '#e8c9d0', '#8a6fb0'), (.48, 1.3, '#d9c4a4', '#c8443c'))):
        HILL.append(box(x, x + w, BACK - .03, BACK - .013, ZB, ZB + h, mat(c, 1, .5), 0)); HILL.append(slab([(x - .02, ZB + h), (x + w + .02, ZB + h), (x + w / 2, ZB + h + .24)], BACK - .034, BACK - .014, mat('#a8583f' if i % 2 else '#7c5a6a', 1, .5)))
        HILL.append(slab([(x + .03, ZB + .46), (x + w - .03, ZB + .46), (x + w, ZB + .34), (x, ZB + .34)], BACK - .05, BACK - .03, mat(a, 1, .5))); HILL += [box(x + w * q - .06, x + w * q + .06, BACK - .036, BACK - .03, z, z + .17, mat('#fff3cf', 1, .7), 0) for q in (.3, .7) for z in ([ZB + .62, ZB + .95, ZB + 1.28] if h > 1.5 else [ZB + .62, ZB + .95])]; HILL.append(box(x + w * .34, x + w * .66, BACK - .036, BACK - .03, ZB, ZB + .3, mat('#6a4129', 1, .4), 0)); x += w
elif TH == 'japan':   # the mountain, snow on it
    M = X0 + 1.5; HILL = [slab([(M - 1.35, ZB), (M + 1.4, ZB), (M + .26, ZB + 1.42), (M + .1, ZB + 1.36), (M - .06, ZB + 1.45), (M - .2, ZB + 1.4)], BACK - .03, BACK - .013, mat('#7f9cc4', 1, .5)), slab([(M - .2, ZB + 1.4), (M - .06, ZB + 1.45), (M + .1, ZB + 1.36), (M + .26, ZB + 1.42), (M + .62, ZB + .96), (M + .42, ZB + 1.04), (M + .28, ZB + .88), (M + .08, ZB + 1.04), (M - .12, ZB + .86), (M - .3, ZB + 1.02), (M - .52, ZB + .93)], BACK - .036, BACK - .03, mat('#ffffff', 1, .8))]
    HILL += [ball(X0 + a, BACK - .06, ZB - .12, .5, mat(c, 1, .6), (1.6, .1, .8)) for a, c in ((.3, '#e6eef6'), (1.35, '#f7fafd'), (2.45, '#e6eef6'))] + [slab([(X0 + a - .13, ZB + .12), (X0 + a + .13, ZB + .12), (X0 + a, ZB + .62)], BACK - .13, BACK - .1, mat('#5d8f78', 1, .4)) for a in (.42, .66, 2.3)]
else:   # the sea, an island, a boat
    HILL = [box(X0 - .1, X1 + .1, BACK - .03, BACK - .013, ZB, ZB + .82, mat('#4fa9d3', 1, .55), 0), box(X0 - .1, X1 + .1, BACK - .034, BACK - .03, ZB, ZB + .34, mat('#6cc3dd', 1, .55), 0), ball(X0 + 2.2, BACK - .035, ZB + .82, .3, mat('#7fc08a', 1, .5), (1.5, .03, .7))]
    HILL += [box(X0 + a, X0 + a + .26, BACK - .038, BACK - .034, ZB + b, ZB + b + .03, mat('#e8f8fb', 1, .7), 0) for a, b in ((.2, .24), (1.0, .5), (1.6, .16), (.7, .68), (2.2, .42))] + [slab([(X0 + .5, ZB + .7), (X0 + 1.06, ZB + .7), (X0 + .96, ZB + .58), (X0 + .6, ZB + .58)], BACK - .05, BACK - .04, mat('#c8443c', 1, .5)), slab([(X0 + .8, ZB + .74), (X0 + 1.06, ZB + .74), (X0 + .8, ZB + 1.26)], BACK - .05, BACK - .04, mat('#ffffff', 1, .8)), slab([(X0 + .76, ZB + .74), (X0 + .55, ZB + .74), (X0 + .76, ZB + 1.1)], BACK - .05, BACK - .04, mat('#f6cf63', 1, .6))]
CLOUDS = []
_m = mark()
for cx, cz, r in ((X0 + .6, 2.95, .13), (X0 + .78, 3.02, .17), (X0 + .98, 2.94, .12), (X0 + 1.95, 2.75, .12), (X0 + 2.13, 2.8, .16), (X0 + 2.33, 2.74, .11)): CLOUDS.append(ball(cx, BACK - .05, cz, r, mat('#ffffff', 1, .9), (1, .12, .8), 2))
quiet(_m); quiet_h = HILL; QUIET.extend(HILL)
box(X0 - .5, X1 + .5, 4.05, BACK, 0, .62, mat('#fff6f2', .6), .03); box(X0 - .56, X1 + .56, 3.98, BACK, .6, .68, mat('#d9a878', .45), .02)
for i in range(3): box(X0 - .36 + i * 1.18, X0 + .72 + i * 1.18, 4.03, 4.07, .12, .5, mat('#fffaf7', .6), .02); ball(X0 + .18 + i * 1.18, 4.0, .42, .03, mat('#c9995a', .35))
soft(X0 - .42, X1 + .42, 4.02, 4.86, .66, .82, mat('#8fd0c6', .95, sheen=.4), .7)
spot('seat', X0 + .05, 4.2, .82); spot('seat', X0 + 1.0, 4.2, .82); spot('seat', X0 + 1.95, 4.2, .82); spot('seat', X0 + 2.75, 4.2, .82)
for hx, hz, hc, hn in ((X0 + .68, 1.98, '#f0a3be', 'h1'), (X0 + 2.06, 2.62, '#f2c14e', 'h2')):
    for d in (-1, 1): tube([(hx + d * .43, 4.62, hz + .02), (hx + d * .43, 4.84, 3.6)], .012, mat('#ffffff', .6)); tube([(hx + d * .43, 4.24, hz + .02), (hx + d * .43, 4.84, 3.6)], .012, mat('#ffffff', .6))
    soft(hx - .48, hx + .48, 4.2, 4.7, hz - .09, hz + .02, mat(hc, .95, sheen=.5), .8); spot(hn, hx, 4.36, hz + .02)
if TH == 'home':
    tube([(X0 - .75, BACK - .22, 3.62), (X1 + .75, BACK - .22, 3.62)], .028, mat('#c9995a', .35))
    for side in (0, 1):
        for i in range(7):
            x = (X0 - .68 + i * .095) if side == 0 else (X1 + .68 - i * .095); d = .05 if i % 2 else 0; pull = (i * .035) * (1 if side == 0 else -1)
            tube([(x + pull * 1.0, BACK - .2 - d, 3.6), (x + pull * .3, BACK - .22 - d, 2.4), (x - pull * 1.4, BACK - .24 - d, 1.55), (x - pull * .4, BACK - .24 - d, .92)], .062, mat('#fff3ea' if i % 2 else '#fbe3d6', .95, sheen=.3))
        tx = X0 - .47 if side == 0 else X1 + .47; box(tx - .2, tx + .2, BACK - .36, BACK - .1, 1.5, 1.58, mat('#e4457e', .8), .03)
elif TH == 'cafe':   # a striped blind with a scalloped edge, two baskets of green
    for i in range(12):
        x = X0 - .3 + i * .28; c = mat('#c8443c' if i % 2 else '#fff6ea', .9); slab([(x, 3.72), (x + .28, 3.72), (x + .28, 3.3), (x, 3.3)], BACK - .42, BACK - .1, c); cyl(x + .14, BACK - .42, 3.3 - .012, 3.3 + .012, .14, c, bevel=0, rot=(math.pi / 2, 0, 0))
    for x in (X0 - .5, X1 + .54): tube([(x, BACK - .3, 3.1), (x, BACK - .3, 4.6)], .01, mat('#4a3226')); cyl(x, BACK - .3, 2.72, 2.96, .1, mat('#c0703f'), .18); [ball(x + a, BACK - .34, z, .13, mat(c), sub=2) for a, z, c in ((-.12, 3.02, '#5a9a6c'), (.1, 3.06, '#74b083'), (.18, 2.86, '#5a9a6c'), (-.2, 2.8, '#74b083'), (.2, 2.62, '#74b083'))]
elif TH == 'japan':   # paper doors slid open to the sides, a rolled blind
    for x in (X0 - .72, X1 + .1): box(x, x + .62, BACK - .2, BACK - .12, 1.0, 3.62, mat('#fbf6ea', .9), 0); [box(x + a, x + a + (.06 if a in (0, .56) else .025), BACK - .22, BACK - .19, 1.0, 3.62, mat('#7a4e35'), 0) for a in (0, .19, .37, .56)]; [box(x, x + .62, BACK - .22, BACK - .19, z, z + (.06 if z in (1.0, 3.58) else .025), mat('#7a4e35'), 0) for z in (1.0, 1.5, 2.0, 2.5, 3.0, 3.58)]
    cyl((X0 + X1) / 2 + .04, BACK - .3, 3.5 - 1.52, 3.5 + 1.52, .1, mat('#cdb56c'), rot=(0, math.pi / 2, 0)); [box(X0 + a, X0 + a + .05, BACK - .42, BACK - .2, 3.38, 3.62, mat('#c5473f'), 0) for a in (.5, 2.2)]
elif TH == 'sea':
    tube([(X0 - .75, BACK - .22, 3.62), (X1 + .75, BACK - .22, 3.62)], .028, mat('#c9995a', .35))
    for side in (0, 1):
        for i in range(7): x = (X0 - .68 + i * .095) if side == 0 else (X1 + .68 - i * .095); d = .05 if i % 2 else 0; k = 1 if side == 0 else -1; tube([(x, BACK - .2 - d, 3.6), (x + k * i * .012, BACK - .22 - d, 2.4), (x + k * i * .03, BACK - .24 - d, .92)], .062, mat('#fff3ea' if i % 2 else '#fbe3d6', .95))
plant(4.35 + .28, 3.35, 0, '#e98a5b', 16, .62); plant(8.35, 4.35, 0, '#6cb7ac', 14, .55)
if TH == 'home':
    for x, yy, c in ((5.55, 2.35, '#f2c14e'), (7.35, 2.6, '#e88fae')):
        bpy.ops.mesh.primitive_cylinder_add(vertices=48, radius=.52, depth=.2, location=(x, yy, .1)); o = bpy.context.object; b = o.modifiers.new('b', 'BEVEL'); b.width = .09; b.segments = 5; o.data.materials.append(mat(c, .95, sheen=.5)); [setattr(p, 'use_smooth', True) for p in o.data.polygons]
        ball(x, yy, .2, .035, mat('#ffffff')); spot('pouf', x, yy - .16, .2)
else:
    for x, yy, c, c2 in ((5.55, 2.35, '#f2c14e', '#ffffff'), (7.35, 2.6, '#e88fae', '#fff1e6')):
        if TH == 'japan': soft(x - .56, x + .56, yy - .5, yy + .5, 0, .2, mat('#8a6fb0' if x < 6 else '#7d9f5f', .95), .6); ball(x, yy, .2, .035, mat('#f0e3c8'))
        else:
            cyl(x, yy, 0, .19, .52, mat(c, .95), .5, bevel=.05)
            if TH == 'cafe': cyl(x, yy, .185, .2, .4, mat('#f3dfc0'), bevel=0); cyl(x, yy, .195, .207, .17, mat(c, .95), bevel=0)   # a ring of dough
            else: [cyl(x, yy, .185 + i * .006, .194 + i * .006, r, mat('#fdf6e8' if i % 2 == 0 else c), bevel=0) for i, r in enumerate((.36, .22))]
        spot('pouf', x, yy - .16, .2)
# ---- 3 the towers
rope, plush, plush2, rim = mat('#d8b98c', .95), mat('#fbe9da', .98, sheen=.5), mat('#e88fae', .98, sheen=.5), mat('#c88d5d', .6)
def post(x, y, z0, z1, r=.085):
    if PIX:
        for i in range(int((z1 - z0) / .07)): cyl(x, y, z0 + i * .07, z0 + i * .07 + .0701, r, mat('#d8b98c' if i % 2 else '#c39f6c', .95), bevel=0); QUIET.append(bpy.context.object)
        return
    cyl(x, y, z0, z1, r, rope, bevel=0); n = int((z1 - z0) / .035)
    for i in range(n): bpy.ops.mesh.primitive_torus_add(major_radius=r, minor_radius=.013, major_segments=20, minor_segments=5, location=(x, y, z0 + .02 + i * .035)); fin(bpy.context.object, rope)
def deck(x, y, z, w, d, m=plush): soft(x - w / 2, x + w / 2, y - d / 2, y + d / 2, z - .1, z, m, .8); box(x - w / 2 + .03, x + w / 2 - .03, y - d / 2 + .03, y + d / 2 - .03, z - .15, z - .07, rim, .03)
TX = 9.55; TY = 4.0
box(TX - .85, TX + .85, TY - .5, TY + .6, 0, .1, rim, .04); soft(TX - .84, TX + .84, TY - .49, TY + .59, .06, .15, plush, .7)
# a house on the first floor
if TH == 'cafe': cyl(TX - .4, TY + .09, .15, .82, .36, mat('#fffaf0', .5), .42); ring(TX - .85, TY + .05, .5, .15, .045, mat('#fffaf0', .5)); cyl(TX - .4, TY + .09, .7, .76, .418, mat('#5f8f7b', .5), .424, bevel=0)   # a cup to live in
elif TH == 'sea':   # a castle of sand
    box(TX - .78, TX - .02, TY - .3, TY + .45, .15, .82, mat('#ecd29b', 1), .03); [(cyl(TX - .4 + d * .43, TY - .1, .12, .86, .13, mat('#e3c587', 1), .12, bevel=0), cyl(TX - .4 + d * .43, TY - .1, .86, 1.1, .15, mat('#ef8b70'), .01, bevel=0)) for d in (-1, 1)]
elif TH == 'japan': box(TX - .76, TX - .04, TY - .28, TY + .45, .15, .8, mat('#f3e8cf', .9), .02); [box(TX - .4 + d * .37 - .035, TX - .4 + d * .37 + .035, TY - .33, TY - .27, .15, .82, mat('#c5473f'), .01) for d in (-1, 1)]; box(TX - .84, TX + .04, TY - .34, TY - .27, .74, .81, mat('#c5473f'), .01)
else: box(TX - .78, TX - .02, TY - .3, TY + .45, .15, .82, plush2, .07)
o = cyl(TX - .4, TY - .31, .44, .47, .22, mat('#5b3242', .9), bevel=0, rot=(math.pi / 2, 0, 0)); o.location.y -= .04 if TH == 'cafe' else 0; deck(TX - .4, TY + .06, .95, .92, .95)
post(TX + .5, TY + .2, .15, 1.42); deck(TX + .5, TY + .08, 1.55, .92, .85, plush2)
post(TX - .45, TY + .3, .95, 2.05); deck(TX - .42, TY + .12, 2.18, .95, .85)
post(TX + .45, TY + .3, 1.55, 2.68); deck(TX + .42, TY + .14, 2.82, .95, .85, plush2)
spot('t1', TX - .4, TY - .22, .95); spot('t2', TX + .5, TY - .2, 1.55); spot('t3', TX - .42, TY - .16, 2.18); spot('t4', TX + .42, TY - .14, 2.82)
tube([(TX + .8, TY - .2, 1.42), (TX + .82, TY - .2, 1.15)], .008, mat('#ffffff')); ball(TX + .82, TY - .2, 1.1, .06, mat('#e4457e', .9, sheen=.5))
# steps up the wall
for i, (x, z) in enumerate(((8.72, 2.95), (10.98, 1.5), (11.08, 2.45))): box(x - .42, x + .42, 4.5, BACK, z - .07, z, mat('#d9a878', .45), .03); soft(x - .38, x + .38, 4.52, 4.94, z - .02, z + .05, mat('#8fd0c6', .95, sheen=.4), .7); spot('w%d' % i, x, 4.62, z + .05)
# a tunnel, bowls, a ball of wool
for i in range(9): bpy.ops.mesh.primitive_torus_add(major_radius=.3, minor_radius=.066, major_segments=36, minor_segments=8, location=(10.45 + i * .1, 2.75, .3), rotation=(0, math.pi / 2, .0)); fin(bpy.context.object, mat('#6cb7ac' if i % 2 else '#fff1e6', .95, sheen=.4))
for i, (x, c, f) in enumerate(((8.35, '#e4457e', '#a5673a'), (8.8, '#ffffff', '#9ed3ee'))): cyl(x, 2.55, 0, .11, .2, mat(c, .4), .17); cyl(x, 2.55, .1, .115, .145, mat(f, .3 if i else .9), bevel=0)
ball(9.75, 1.15, .14, .14, mat('#e4457e', .95, sheen=.4)); 
for k in range(5): bpy.ops.mesh.primitive_torus_add(major_radius=.135, minor_radius=.012, location=(9.75, 1.15, .14), rotation=(k * .7, k * 1.1, 0)); fin(bpy.context.object, mat('#f07aa3', .95))
tube([(9.86, 1.08, .02), (10.15, .95, .012), (10.3, 1.2, .012), (10.6, 1.05, .012)], .012, mat('#f07aa3', .95))

if TH == 'japan': cyl(10.4, 2.42, .42 - .01, .42 + .01, .075, mat('#ffffff'), bevel=0, rot=(math.pi / 2, 0, 0)); cyl(10.4, 2.4, .42 - .01, .42 + .01, .04, mat('#2c2422'), bevel=0, rot=(math.pi / 2, 0, 0)); slab([(11.24, .3), (11.56, .56), (11.56, .04)], 2.6, 2.7, mat('#c5473f'))   # the tunnel is a carp
# ---- 4 the garden, through a wide opening
box(GX - .1, GX + .1, -.6, BACK + .2, -.1, .012, mat('#f4e6da', .7), .01); box(GX - .12, GX + .12, BACK - .55, BACK + .2, 0, 4.6, mat('#ffffff', .5), .02)
box(GX, 17, -.8, 9, -.2, -.02, mat('#8ccf86', 1), 0)
if TH == 'cafe':   # a terrace of boards, the grass behind it
    for i in range(16): box(GX + .1, 17, -.8 + i * .4, -.412 + i * .4, -.1, 0, mat(['#c08a5e', '#b98055', '#c79468'][i % 3], .7), .008)
SKY2 = box(GX, 17.5, 8.8, 8.9, -.5, 9, mat('#c9e9ff', 1, 1.0), 0)
verts, faces = [], []
for i in range(3 if PIX else 9000):
    x, yy = GX + .16 + random.random() * 4.2, -.5 + random.random() * 6.6; h = .05 + random.random() * .075; a = random.random() * 6.3; dx, dy = math.cos(a) * .014, math.sin(a) * .014; n = len(verts)
    verts += [(x - dx, yy - dy, -.02), (x + dx, yy + dy, -.02), (x + (random.random() - .5) * .05, yy + (random.random() - .5) * .05, h)]; faces.append((n, n + 1, n + 2))
for k in range(3):
    me = bpy.data.meshes.new('g'); f = faces[k::3]; used = [i for q in f for i in q]; me.from_pydata([verts[i] for i in used], [], [(j, j + 1, j + 2) for j in range(0, len(used), 3)]); o = bpy.data.objects.new('g', me); sc.collection.objects.link(o); me.materials.append(mat(('#7cc777', '#93d58a', '#6bb96c')[k], .9))
if TH == 'home':
    for i in range(9): x = GX + .22 + i * .46; box(x, x + .3, 5.55, 5.61, 0, 1.15 + .04 * (i % 2), mat('#ffffff', .6), .03)
    for z in (.35, .85): box(GX, 16.4, 5.61, 5.67, z, z + .1, mat('#ffffff', .6), .02)
    for i in range(16): a = random.random(); x = GX + .2 + a * 4; ball(x, 6.5 + random.random() * .4, .2 + random.random() * .35, .4 + random.random() * .22, mat(random.choice(['#6db87a', '#7fc98a', '#5ea56c']), 1), sub=2)
elif TH == 'cafe':   # a low wall of brick with boxes of flowers on it
    box(GX, 17, 5.6, 5.8, 0, 1.0, mat('#b56a4c'), 0); box(GX, 17, 5.55, 5.85, 1.0, 1.08, mat('#f3dfc0'), .01); _m = mark(); [box(GX + .1 + i * .5 + (j % 2) * .25, GX + .52 + i * .5 + (j % 2) * .25, 5.59, 5.61, .06 + j * .19, .2 + j * .19, mat('#c47b5b'), 0) for i in range(9) for j in range(5)]; quiet(_m)
    for i in range(9): ball(GX + .3 + i * .5, 5.7, 1.2, .2 + random.random() * .06, mat(['#6db87a', '#5ea56c'][i % 2], 1), sub=2)
    for i in range(12): a = random.random(); ball(GX + .2 + a * 4, 6.6 + random.random() * .4, 1.1 + random.random() * .5, .4 + random.random() * .22, mat(random.choice(['#e2a04a', '#d98544', '#c9b04f']), 1), sub=2)
elif TH == 'japan':
    for i in range(26): cyl(GX + .18 + i * .18, 5.58, 0, 1.12, .08, mat(['#a9bb72', '#9caf63'][i % 2]), bevel=0); QUIET.append(bpy.context.object)
    for z in (.3, .85): box(GX, 16.6, 5.44, 5.5, z, z + .08, mat('#5b3827'), .01)
    box(GX, 16.6, 5.46, 5.7, 1.1, 1.2, mat('#ffffff'), .05)
    for i in range(14): ball(GX + .2 + i * .33, 6.7, .55 + random.random() * .45, .4 + random.random() * .2, mat(random.choice(['#eef4fa', '#ffffff', '#dfeaf4']), 1), sub=2)
else:   # the sea comes up to the sand
    box(GX, 17, 5.2, 8.7, -.1, .0, mat('#5fc0db', 1), 0); box(GX, 17, 6.3, 8.75, -.05, .01, mat('#3f9ec8', 1), 0)
    _m = mark(); [ball(GX + .2 + i * .42, 5.2 + math.sin(i * 1.7) * .08, .0, .26, mat('#f4fcfd', 1), (1, .55, .12), 2) for i in range(12)]; [box(GX + a, GX + a + .5, b, b + .05, .01, .02, mat('#d9f2f8', 1), 0) for a, b in ((.4, 6.0), (1.9, 6.7), (3.0, 5.95), (.9, 7.5), (2.7, 7.9))]; quiet(_m)
    for i in range(5): cyl(GX + .35 + i * .95, 5.0, 0, .62, .05, mat('#a98a62'))
    tube([(GX + .35 + i * .475, 5.0, .55 - (.13 if i % 2 else 0)) for i in range(9)], .02, mat('#e9dcc0'))
    slab([(13.35, .3), (14.05, .3), (13.95, .14), (13.45, .14)], 7.6, 7.7, mat('#ffffff')); slab([(13.72, .34), (14.02, .34), (13.72, 1.0)], 7.6, 7.7, mat('#ef8b70')); slab([(13.68, .34), (13.42, .34), (13.68, .84)], 7.6, 7.7, mat('#ffffff'))
tx, ty = 14.55, 4.2; bark = mat('#9a6a48', .95)
tube([(tx, ty, -.05), (tx + .06, ty, .9), (tx - .06, ty, 1.8), (tx + .1, ty, 3.35)], .15, bark); tube([(tx - .02, ty, 1.55), (tx - .5, ty - .1, 1.8), (tx - 1.1, ty - .15, 1.86), (tx - 1.5, ty - .15, 1.95)], .085, bark); tube([(tx + .02, ty, 2.1), (tx + .45, ty - .05, 2.35), (tx + .95, ty - .05, 2.42)], .07, bark)
_m = mark()
for i in range(150):
    a, r = random.random() * 6.3, random.random() ** .5; ball(tx + math.cos(a) * r * 1.2 - .05, ty - .1 + random.random() * .8, 3.22 + math.sin(a) * r * .62 + .12, .17 + random.random() * .17, mat(random.choice({'home': ['#f7b6cb', '#fbcad9', '#f49fbc', '#ffe0ea'], 'cafe': ['#e88a3e', '#f0a24c', '#d96f3a', '#f4bd5f'], 'japan': ['#ffffff', '#eef4fb', '#e2ecf6', '#f6c3cf'], 'sea': ['#6fbf7b', '#83cd8c', '#5aac6b', '#9bd99a']}[TH]), 1, sheen=.2), sub=2)
one(_m); _m = mark()
if TH == 'home':
    for i in range(60): cyl(GX + .3 + random.random() * 3.6, .1 + random.random() * 4.6, .055, .06, .022, mat('#fbcad9', 1), seg=6, bevel=0)
else:
    for i in range(60 if TH == 'cafe' else 0): cyl(GX + .3 + random.random() * 3.6, .1 + random.random() * 4.6, .015, .02, .03, mat(random.choice(['#e88a3e', '#f4bd5f', '#d9553a']), 1), seg=5, bevel=0)
    for i in range(34 if TH in ('sea', 'japan') else 0): a, r = random.random() * 6.3, random.random() ** .5; x, z = tx + math.cos(a) * r * 1.2 - .05, 3.34 + math.sin(a) * r * .62; ball(x, ty - .62, z, .05, mat('#ffffff' if TH == 'sea' else '#e9718f', 1), (1, .5, 1), 1); ball(x, ty - .66, z, .022, mat('#f6cf63', 1), sub=1) if TH == 'sea' else None
quiet(_m); spot('bough', tx - 1.05, ty - .16, 1.94); spot('bough2', tx + .72, ty - .06, 2.47)
bx = 12.35
for z in (.42, .47): pass
for k in range(3): box(bx, bx + 1.5, 3.5 + k * .17, 3.64 + k * .17, .42, .48, mat('#d9a878', .55), .015)
for k in range(2): box(bx, bx + 1.5, 4.02, 4.06, .66 + k * .2, .8 + k * .2, mat('#d9a878', .55), .015)
for x in (bx + .12, bx + 1.32): box(x, x + .07, 3.52, 4.06, 0, .42, mat('#5e4a42', .5), .015); box(x, x + .07, 4.02, 4.09, .4, 1.02, mat('#5e4a42', .5), .015)
spot('bench', bx + .4, 3.55, .48); spot('bench', bx + 1.12, 3.55, .48)
_m = mark()
if TH == 'home':
    for x, yy, c in ((GX + .3, 5.1, '#f2c14e'), (14.0, 5.1, '#e4457e'), (15.4, 4.9, '#ffffff'), (15.35, 2.9, '#f2c14e'), (12.0, 2.4, '#e4457e')):
        for k in range(5):
            fx, fy, h = x + random.random() * .4 - .1, yy + random.random() * .3, .22 + random.random() * .2; tube([(fx, fy, 0), (fx + .02, fy, h)], .008, mat('#4f9d6b', .8))
            for p in range(5): ball(fx + .02 + math.cos(p * 1.257) * .036, fy - .01, h + math.sin(p * 1.257) * .036, .026, mat(c, .8), (1, .5, 1), 1)
            ball(fx + .02, fy - .03, h, .018, mat('#f7d76a' if c != '#f2c14e' else '#a5673a', .8), sub=1)
elif TH == 'cafe':   # pumpkins, a board on the pavement
    for x, yy, r in ((12.12, 4.6, .24), (12.02, 4.2, .17), (15.28, 3.2, .25), (15.02, 2.8, .16)): [ball(x + math.cos(k * 1.05) * r * .45, yy + math.sin(k * 1.05) * r * .45, r * .75, r * .72, mat('#e5822f' if k % 2 else '#ee9540'), (1, 1, 1.05), 2) for k in range(6)]; cyl(x, yy, r * 1.4, r * 1.9, r * .16, mat('#6b7d3f'))
    slab([(14.94, 0), (15.56, 0), (15.5, .92), (15.0, .92)], 4.5, 4.56, mat('#8a5a3c')); slab([(15.02, .12), (15.48, .12), (15.44, .84), (15.06, .84)], 4.47, 4.5, mat('#35453f')); [box(15.11, 15.11 + w, 4.45, 4.47, z, z + .035, mat(c), 0) for w, z, c in ((.26, .7, '#f6cf63'), (.28, .58, '#f3ecdc'), (.22, .48, '#f3ecdc'))]; paw(15.25, 4.45, .24, .05, mat('#f2a3b5'))
elif TH == 'japan':   # a stone lantern, a cat of snow
    st = mat('#a9adb5'); X = 12.08; cyl(X, 4.6, 0, .12, .3, st); cyl(X, 4.6, .12, .7, .11, st); cyl(X, 4.6, .7, .8, .26, st); box(X - .17, X + .17, 4.43, 4.77, .8, 1.08, st, .01); LG = box(X - .1, X + .1, 4.41, 4.44, .85, 1.04, mat('#ffdf9a', 1, .7), 0); cyl(X, 4.6, 1.08, 1.3, .38, st, .06, bevel=0, seg=6); ball(X, 4.6, 1.3, .3, mat('#ffffff'), (1.1, 1.1, .35), 2)
    sn = mat('#fdfeff'); X = 15.2; ball(X, 2.5, .24, .3, sn, (1, .9, .9)); ball(X, 2.42, .62, .22, sn, (1.1, 1, .92)); [cyl(X + d * .14, 2.42, .74, .94, .08, sn, 0, bevel=0) for d in (-1, 1)]; [ball(X + d * .08, 2.21, .65, .025, mat('#2c2422'), sub=1) for d in (-1, 1)]; ball(X, 2.2, .59, .022, mat('#e9718f'), sub=1); ring(X, 2.44, .45, .19, .045, mat('#c5473f'), (0, 0, 0))
else:   # a parasol by the seat, stars and shells on the sand, a crab
    X = 12.72; tube([(X, 4.35, 0), (X, 4.35, 1.9)], .03, mat('#ffffff')); [slab([(X, 2.26), (X - .84 + k * .28, 1.7), (X - .7 + k * .28, 1.64), (X - .56 + k * .28, 1.7)], 4.2, 4.3, mat('#f0876b' if k % 2 else '#fffdf8', 1, .5)) for k in range(6)]
    for x, yy, c in ((15.2, 2.9, '#ef8b70'), (12.1, 1.5, '#f6b95f')): [cyl(x + math.cos(k * 1.257) * q, yy + math.sin(k * 1.257) * q * 1.3, 0, .03, .07 - q * .2, mat(c), bevel=0) for k in range(5) for q in (.02, .09, .16)]
    ball(15.3, .9, .08, .11, mat('#fbe1d2'), (1.2, 1, .7), 2); X = 15.0; ball(X, 4.7, .13, .15, mat('#e2574c'), (1.3, .9, .8), 2); [ball(X + d * .24, 4.6, .22, .06, mat('#e2574c'), sub=2) for d in (-1, 1)]; [ball(X + d * .06, 4.58, .26, .025, mat('#2c2422'), sub=1) for d in (-1, 1)]
    ball(12.05, 3.2, .2, .2, mat('#ffffff'), sub=3); ball(12.05, 3.14, .2, .18, mat('#e2574c'), (.5, 1, 1), 3)
quiet(_m)
for x, yy, r in ((13.35, 1.95, .3), (14.0, 1.55, .26), (14.7, 1.85, .31)) if TH in ('home', 'japan') else (): cyl(x, yy, -.02, .045, r, mat('#e9e2dc', .9), r * .92, bevel=.015)
LANTERN = []
STARS = [ball(x, 8.7, z, .022, mat('#fff6cf', 1, 1.0), sub=1) for x, z in ((12.0, 5.5), (12.6, 4.75), (13.1, 5.9), (12.25, 6.4), (15.45, 4.4), (15.2, 5.0), (13.5, 5.1), (12.9, 4.1))] + [ball(x, BACK - .03, z, .016, mat('#fff6cf', 1, 1.0), sub=1) for x, z in ((5.3, 2.4), (5.75, 1.95), (6.1, 2.3), (6.75, 2.15), (7.3, 2.35), (7.05, 1.85), (6.0, 3.2), (6.7, 3.15))]
for i in range(7):
    x = GX + .25 + i * .62; z = 3.3 - math.sin((i + .5) / 7 * math.pi) * .42; LANTERN.append((x, 3.9, z))
tube([(GX, 3.9, 3.45)] + [(x, 3.9, z + .1) for x, _, z in LANTERN] + [(16.4, 3.9, 3.45)], .008, mat('#6b5a52'))
BULB = mat('#ffe6a8', .6, .5); [ball(x, 3.9, z, .065, BULB) for x, _, z in LANTERN]

# places on the floor, in three rows, clear of what stands there
for row, yy in (('f3', 2.5), ('f2', 1.45), ('f1', .35)):
    x = .55 + {'f3': .1, 'f2': .5, 'f1': .15}[row]
    while x < W - .4:
        if not (row == 'f3' and (abs(x - 5.55) < .8 or abs(x - 7.35) < .8 or 8.0 < x < 9.15 or 9.95 < x < 11.75)) and abs(x - GX) > .35: spot(row, x, yy, .03 if x < GX else 0, 'floor')
        x += 1.02

# ---- camera, light, picture
cam = bpy.data.cameras.new('c'); co = bpy.data.objects.new('c', cam); sc.collection.objects.link(co); sc.camera = co; cam.type = 'ORTHO'; cam.ortho_scale = W
co.rotation_euler = (math.pi / 2 - TILT, 0, 0); D = Vector((0, math.cos(TILT), -math.sin(TILT)))
# the foot of the picture is the floor at y = -.35
up = Vector((0, math.sin(TILT), math.cos(TILT))); foot = Vector((W / 2, -.35, 0)); co.location = foot + up * (H / 2) - D * 14; cam.clip_end = 60
sc.render.resolution_x, sc.render.resolution_y = int(W * 100 * SC), int(H * 100 * SC); sc.render.resolution_percentage = 100
sc.render.engine = 'CYCLES'; sc.cycles.samples = SPP; sc.cycles.use_denoising = True; sc.cycles.max_bounces = 6
pr = bpy.context.preferences.addons['cycles'].preferences
try:
    pr.compute_device_type = 'METAL'; pr.get_devices(); [setattr(d, 'use', True) for d in pr.devices]; sc.cycles.device = 'GPU'
except Exception as e: print('no gpu', e)
sc.view_settings.view_transform = 'Standard'; sc.view_settings.look = 'None'
wd = bpy.data.worlds.new('w'); sc.world = wd; wd.use_nodes = True; bg = wd.node_tree.nodes['Background']
def light(kind, loc, e, col, size=1, rot=None):
    l = bpy.data.lights.new('l', kind); l.energy = e; l.color = srgb(col)[:3]; o = bpy.data.objects.new('l', l); o.location = loc; sc.collection.objects.link(o)
    if kind == 'AREA': l.size = size
    if kind == 'SUN': l.angle = size
    if kind == 'POINT': l.shadow_soft_size = size
    if rot: o.rotation_euler = rot
    return o
def look(loc, at): return (Vector(at) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
bpy.context.view_layer.update()
pts = []
for s, x, yy, z, k, *more in SPOTS:
    v = world_to_camera_view(sc, co, Vector((x, yy, z))); pts.append({'s': s, 'x': round(v.x * W * 100), 'y': round((1 - v.y) * H * 100), 'd': round(yy, 2), **({'floor': 1} if k else {}), **(more[0] if more else {})})
os.makedirs(OUT, exist_ok=True); json.dump({'w': int(W * 100), 'h': int(H * 100), 'spots': pts, **globals().get('META', {})}, open(os.path.join(OUT, 'spots.json'), 'w'))
def setmat(o, col, e): b = o.data.materials[0].node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = srgb(col); b.inputs['Emission Color'].default_value = srgb(col); b.inputs['Emission Strength'].default_value = e
NIGHTS = globals().get('NIGHTS') or [((6.2, 1.2, 4.6), 70, '#ffcf9a', (6.2, 3, 0)), ((9.8, 1.0, 4.6), 75, '#ffc890', (9.8, 3.4, .6)), ((2.4, .8, 4.6), 45, '#ffcf9a', (2.4, 3, .3))]   # a room of cat-rooms.py brings its own
def lights(n):
    for o in [o for o in bpy.data.objects if o.type == 'LIGHT']: bpy.data.objects.remove(o)
    light('SUN', (0, 0, 8), .55 if n else 2.5, '#9fb0ff' if n else '#fff1dc', .12, look((-3, -5, 8.5), (0, 0, 0)))
    if n:
        light('POINT', LAMP, 60, '#ffc983', .18); [light('AREA', a, w, c, 2.4, look(a, t)) for a, w, c, t in NIGHTS]
        for x, yy, z in LANTERN: light('POINT', (x, yy - .1, z), 7, '#ffcf87', .08)
    else: light('AREA', (6.4, 4.5, 2.4), 38, '#fff6de', 2.2, look((6.4, 4.5, 2.4), (6.4, 1.6, 0)))
def pixel():
    import numpy as np, zlib, struct
    w, h = 672, 256; sc.render.resolution_x, sc.render.resolution_y = w, h; sc.cycles.pixel_filter_type = 'BOX'; sc.cycles.filter_width = .01
    sc.render.image_settings.file_format = 'OPEN_EXR'; sc.render.image_settings.color_depth = '32'; sc.render.image_settings.color_mode = 'RGB'
    def shoot(name, spp, dn):
        sc.cycles.samples = spp; sc.cycles.use_denoising = dn; sc.render.filepath = os.path.join(OUT, '_' + name + '.exr'); bpy.ops.render.render(write_still=True)
        im = bpy.data.images.load(sc.render.filepath, check_existing=False); im.colorspace_settings.name = 'Non-Color'; a = np.empty(w * h * 4, np.float32); im.pixels.foreach_get(a); bpy.data.images.remove(im); os.remove(sc.render.filepath); return a.reshape(h, w, 4)[::-1, :, :3].copy()
    vl = bpy.context.view_layer; objs = [o for o in bpy.data.objects if o.type in ('MESH', 'CURVE')]; num = {o.name: i + 1 for i, o in enumerate(objs)}
    for o in objs: o.pass_index = num[o.get('one', o.name)]
    soft_ids = {num[o.get('one', o.name)] for o in QUIET if o.name in num}; glow = [m for m in bpy.data.materials if m.use_nodes and 'Principled BSDF' in m.node_tree.nodes and m.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value > 0]
    # which thing, and how far
    m = bpy.data.materials.new('id'); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear(); oi, cd, cb, em, ou = [nt.nodes.new(k) for k in ('ShaderNodeObjectInfo', 'ShaderNodeCameraData', 'ShaderNodeCombineXYZ', 'ShaderNodeEmission', 'ShaderNodeOutputMaterial')]
    nt.links.new(oi.outputs['Object Index'], cb.inputs[0]); nt.links.new(cd.outputs['View Z Depth'], cb.inputs[1]); nt.links.new(cb.outputs[0], em.inputs[0]); nt.links.new(em.outputs[0], ou.inputs[0])
    for q in STARS: q.hide_render = True
    for o in [o for o in bpy.data.objects if o.type == 'LIGHT']: bpy.data.objects.remove(o)
    vl.material_override = m; I = shoot('id', 1, False); ID = np.rint(I[..., 0]).astype(int); Z = I[..., 1]
    # the light on a white model
    wm = bpy.data.materials.new('white'); wm.use_nodes = True; b = wm.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (.7, .7, .7, 1); b.inputs['Specular IOR Level'].default_value = 0; b.inputs['Roughness'].default_value = 1; vl.material_override = wm; L = {}
    for n in (0, 1): lights(n); bg.inputs[0].default_value = srgb('#2b2a5c' if n else '#fff4ee'); bg.inputs[1].default_value = .35 if n else .62; L[n] = shoot('light%d' % n, 48, True).mean(-1)
    # the plain colours
    vl.material_override = None; bg.inputs[1].default_value = 0
    for o in [o for o in bpy.data.objects if o.type == 'LIGHT']: bpy.data.objects.remove(o)
    G = {x.name for x in glow}
    for x in bpy.data.materials:
        if x.use_nodes and 'Principled BSDF' in x.node_tree.nodes: b = x.node_tree.nodes['Principled BSDF']; b.inputs['Emission Color'].default_value = b.inputs['Base Color'].default_value[:]; b.inputs['Emission Strength'].default_value = 1; b.inputs['Base Color'].default_value = (0, 0, 0, 1); b.inputs['Specular IOR Level'].default_value = 0; b.inputs['Sheen Weight'].default_value = 0
    sc.cycles.max_bounces = 0; C = np.clip(shoot('col', 1, False), 0, 1); C = np.where(C <= .0031308, C * 12.92, 1.055 * np.power(np.maximum(C, 1e-6), 1 / 2.4) - .055)
    np.savez_compressed(os.path.join(OUT, 'layers.npz'), id=ID, z=Z, day=L[0], night=L[1], col=C, kind=np.array(TH), wall=np.array([[int(RE.get(c, c)[i:i + 2], 16) / 255 for i in (1, 3, 5)] for c in globals().get('WALL', ('#f9dbe4', '#f8d5df'))]), pan=np.array([[int(RE.get(c, c)[i:i + 2], 16) / 255 for i in (1, 3, 5)] for c in globals().get('PAN', ('#fff6f2', '#fffaf7'))]), floor=np.array([num[o.name] for o in objs if (TH in ('cafe', 'japan') or 'FLOOR' in globals()) and o.data.materials and o.data.materials[0] and o.data.materials[0].name.startswith(globals().get('FLOOR', ('#efe2cb', '#d3b995', '#d3cf96', '#cac78c')))], int), lit=np.array([num[o.name] for o in objs if o.data.materials and o.data.materials[0] and o.data.materials[0].name.startswith(('#fff3cf', '#ffdf9a'))], int), soft=np.array(sorted(soft_ids)), glow=np.array([num[o.get('one', o.name)] for o in objs if o.data.materials and o.data.materials[0] and o.data.materials[0].name in G]),
        ground=np.array([num[o.name] for o in objs if o.data.materials and o.data.materials[0] and o.data.materials[0].name.startswith('#8ccf86')]), sky=np.array([num[o.name] for o in globals().get('SKIES', [q for q in (globals().get('SKY'), globals().get('SKY2')) if q])], int), neon=np.array([num[o.name] for o in globals().get('NEON', [])], int), beam=np.array(json.dumps(globals().get('BEAM', []))), lamp=np.array([num[q.name] for q in globals().get('SHADES', [globals().get('sh')])] + [num[o.name] for o in objs if o.data.materials and o.data.materials[0] == BULB]))
if PIX: pixel(); print('spots', len(pts)); sys.exit()
for when in (('day', 'night') if WHEN == 'both' else (WHEN,)):
    for o in [o for o in bpy.data.objects if o.type == 'LIGHT']: bpy.data.objects.remove(o)
    n = when == 'night'
    bg.inputs[0].default_value = srgb('#2b2a5c' if n else '#fff4ee'); bg.inputs[1].default_value = .35 if n else .62
    light('SUN', (0, 0, 8), .55 if n else 2.5, '#9fb0ff' if n else '#fff1dc', .12, look((-3, -5, 8.5), (0, 0, 0)))
    setmat(SKY, '#27306b' if n else '#9fd2f5', .7 if n else .6); setmat(SKY2, '#27306b' if n else '#b5dff8', .7 if n else .75)
    for h in HILL: setmat(h, '#2f4a63' if n else '#93d09b', .3 if n else .55)
    setmat(CLOUDS[0], '#5a639c' if n else '#ffffff', .4 if n else .9)
    setmat(sh, '#ffc987' if n else '#ffe9c9', .95 if n else .35); b = BULB.node_tree.nodes['Principled BSDF']; b.inputs['Emission Strength'].default_value = 1.1 if n else .6
    for q in STARS: q.hide_render = not n
    if n:
        light('POINT', LAMP, 60, '#ffc983', .18); light('AREA', (6.2, 1.2, 4.6), 70, '#ffcf9a', 2.4, look((6.2, 1.2, 4.6), (6.2, 3, 0))); light('AREA', (9.8, 1.0, 4.6), 75, '#ffc890', 2.4, look((9.8, 1, 4.6), (9.8, 3.4, .6))); light('AREA', (2.4, .8, 4.6), 45, '#ffcf9a', 2.4, look((2.4, .8, 4.6), (2.4, 3, .3)))
        for x, yy, z in LANTERN: light('POINT', (x, yy - .1, z), 7, '#ffcf87', .08)
    else: light('AREA', (6.4, 4.5, 2.4), 38, '#fff6de', 2.2, look((6.4, 4.5, 2.4), (6.4, 1.6, 0)))
    sc.render.filepath = os.path.join(OUT, f'room-{when}.png'); bpy.ops.render.render(write_still=True)
print('spots', len(pts))
