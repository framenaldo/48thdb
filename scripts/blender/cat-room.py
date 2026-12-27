"""The cats' shared room (ห้องรวมแมว): one long room in four parts — living room, window seat, cat towers, garden — seen from the side and a little from
above by a flat camera, so a pixel cat keeps her size wherever she is. 1 unit = 100 px on the page.
  Blender -b --factory-startup --python scripts/blender/cat-room.py -- <out dir> [day|night|both] [scale] [samples]
With 'pixel' in place of day/night it writes the room as pixel art instead (room-px-day.png, room-px-night.png, 672 x 256): the colours, the light and the
edges are taken from the model apart and put together in a few flat tones, so its dots are the cat's own.
Writes room-day.png, room-night.png and spots.json: every place a cat can be, in page pixels, by the surface it is on."""
import bpy, math, random, json, sys, os
from mathutils import Vector
from bpy_extras.object_utils import world_to_camera_view
A = sys.argv[sys.argv.index('--') + 1:]; OUT = A[0]; WHEN = A[1] if len(A) > 1 else 'both'; SC = float(A[2]) if len(A) > 2 else 2; SPP = int(A[3]) if len(A) > 3 else 96
PIX = WHEN == 'pixel'; W, H, TILT = 15.6, (15.6 * 256 / 672 if PIX else 5.2), math.radians(20)   # pixel: a picture of 672 x 256, one dot of it one dot of a cat
random.seed(48)
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
def srgb(h):
    h = h.lstrip('#'); c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple((v / 12.92 if v <= .04045 else ((v + .055) / 1.055) ** 2.4) for v in c) + (1,)
MATS = {}
def mat(col, rough=.75, emit=0, sheen=0, alpha=1, spec=.3):
    k = (col, rough, emit, sheen, alpha)
    if k in MATS: return MATS[k]
    m = bpy.data.materials.new(col); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = srgb(col); b.inputs['Roughness'].default_value = rough
    b.inputs['Specular IOR Level'].default_value = spec
    if emit: b.inputs['Emission Color'].default_value = srgb(col); b.inputs['Emission Strength'].default_value = emit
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
    return fin(o, m, min(bevel, (x1 - x0) * .49, (y1 - y0) * .49, (z1 - z0) * .49))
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
y = -.6
while y < BACK:
    x = -.5 - random.random() * 1.5
    while x < GX - .06:
        l = 1.5 + random.random() * 1.4; x1 = min(x + l, GX - .06); box(x, x1 - .012, y, y + .388, -.1, 0, mat(random.choice(wood), .42), .008); x += l
    y += .4
box(-.5, GX, BACK, BACK + .2, 0, 4.6, mat('#f9dbe4', .9), 0)
for i in range(int(GX / .3) + 1): box(i * .3 + .06, i * .3 + .14, BACK - .006, BACK, 1.0, 4.6, mat('#f8d5df', .9), 0)
box(-.5, GX, BACK - .05, BACK, 0, .95, mat('#fff6f2', .6), 0); box(-.5, GX, BACK - .11, BACK, .93, 1.0, mat('#ffffff', .5), .02); box(-.5, GX, BACK - .09, BACK, 0, .14, mat('#ffffff', .5), .02)
for i in range(18):
    x = .1 + i * .66
    if x < GX - .6: box(x, x + .5, BACK - .075, BACK - .04, .22, .84, mat('#fffaf7', .6), .02)

# ---- 1 the living room: a sofa, a lamp, a bookcase, a rug
pink, cream = mat('#e88fae', .95, sheen=.5), mat('#fff1e6', .9, sheen=.3)
SX, SY = .75, 3.35
for lx in (SX + .1, SX + 2.3): cyl(lx, SY + .1, 0, .16, .035, mat('#8a5a3c'), .05); cyl(lx, SY + 1.0, 0, .16, .035, mat('#8a5a3c'), .05)
soft(SX - .02, SX + 2.42, SY, SY + 1.12, .14, .42, pink, .5)
for i in range(2): soft(SX + .2 + i * 1.0, SX + 1.2 + i * 1.0, SY - .06, SY + .8, .38, .6, mat('#f0a3be', .95, sheen=.5), .6)
soft(SX - .02, SX + 2.42, SY + .74, SY + 1.16, .3, 1.24, pink, .5)
for i in (0, 1): soft(SX - .1 + i * 2.2, SX + .24 + i * 2.2, SY - .04, SY + 1.1, .16, .86, pink, .6)
soft(SX + .28, SX + .74, SY + .3, SY + .56, .56, 1.0, mat('#fff1e6', .95, sheen=.3), .7, (-.3, 0, .15)); soft(SX + 1.68, SX + 2.12, SY + .32, SY + .56, .56, .98, mat('#7cc4ba', .95, sheen=.3), .7, (-.3, 0, -.2))
spot('sofa', SX + .98, SY + .06, .6); spot('sofa', SX + 1.62, SY - .02, .6); spot('sofaback', SX + .75, SY + .9, 1.24); spot('sofaback', SX + 1.72, SY + .9, 1.24)
LX = .33; cyl(LX, 4.2, 0, .05, .2, mat('#c9995a', .35)); cyl(LX, 4.2, .05, 1.95, .022, mat('#c9995a', .35)); LAMP = (LX, 4.2, 2.12)
sh = cyl(LX, 4.2, 1.88, 2.34, .3, mat('#ffe9c9', .9, .5), .19, bevel=0)
BX = 3.42; bw = mat('#b9794d', .6)
box(BX, BX + .06, 4.4, 4.94, 0, 2.3, bw); box(BX + 1.04, BX + 1.1, 4.4, 4.94, 0, 2.3, bw); box(BX, BX + 1.1, 4.88, 4.94, 0, 2.3, mat('#8f5b38', .7), 0)
for z in (.08, .62, 1.16, 1.7, 2.26): box(BX, BX + 1.1, 4.4, 4.94, z, z + .05, bw)
_m = mark()
for s, z in enumerate((.13, .67, 1.21)):
    x = BX + .1
    while x < BX + .82:
        w = .06 + random.random() * .06; h = .28 + random.random() * .14; box(x, x + w - .008, 4.5, 4.84, z, z + h, mat(random.choice(['#e4457e', '#2e8c82', '#f2c14e', '#6c8bd6', '#f7efe6', '#e98a5b', '#9a6fc0']), .7), .008); x += w
        if random.random() < .16: x += .1
quiet(_m); plant(BX + .3, 4.66, 1.75, '#ffffff', 9, .24); box(BX + .62, BX + .92, 4.6, 4.66, 1.76, 2.06, mat('#ffffff', .5), .01)
spot('case', BX + .55, 4.5, 2.31)
cyl(1.95, 1.75, 0, .025, 1.55, mat('#f7e3cf', .98, sheen=.4), bevel=.01, seg=96); cyl(1.95, 1.75, .02, .032, 1.3, mat('#f3b8c9', .98, sheen=.4), bevel=0, seg=96); cyl(1.95, 1.75, .03, .04, 1.1, mat('#fbeadb', .98, sheen=.4), bevel=0, seg=96)
for i, (x, z, w, h, c) in enumerate(((.95, 3.0, .56, .7, '#7cc4ba'), (1.98, 1.62, .5, .56, '#f2c14e'), (2.75, 1.78, .44, .56, '#e88fae'))):
    box(x, x + w, BACK - .05, BACK, z, z + h, mat('#ffffff', .4), .012); box(x + .06, x + w - .06, BACK - .056, BACK - .04, z + .06, z + h - .06, mat(c, .8), 0)
    # a paw print in each frame
    cx, cz, r = x + w / 2, z + h * .44, min(w, h) * .13
    for a, b, q in ((0, 0, 1.25), (-1.5, 1.35, .55), (-.55, 2.05, .6), (.55, 2.05, .6), (1.5, 1.35, .55)): cyl(cx + a * r, BACK - .06, cz + b * r - .004, cz + b * r + .004, r * q, mat('#ffffff', .8), bevel=0, rot=(math.pi / 2, 0, 0))

def perch(x, z, w, pad, name):
    box(x - w / 2, x + w / 2, 4.46, BACK, z - .07, z, mat('#d9a878', .45), .03); soft(x - w / 2 + .03, x + w / 2 - .03, 4.48, 4.94, z - .02, z + .06, mat(pad, .95, sheen=.4), .7); spot(name, x, 4.6, z + .06)
    for d in (-1, 1): tube([(x + d * w * .36, 4.9, z - .07), (x + d * w * .36, 4.86, z - .2), (x + d * w * .36, 4.97, z - .3)], .018, mat('#c9995a', .35))
perch(1.3, 2.42, .95, '#8fd0c6', 'l1'); perch(2.62, 2.72, .95, '#f0a3be', 'l2'); perch(1.95, 3.42, .95, '#f2c14e', 'l3')

# ---- 2 the window: a deep seat under it, curtains, plants, floor cushions
X0, X1 = 5.0, 7.75; ZB, ZT = 1.02, 3.35
sky = box(X0 - .1, X1 + .1, BACK - .012, BACK - .004, ZB, ZT, mat('#a9d8f7', 1, .62), 0); SKY = sky
fr = mat('#ffffff', .45)
for x in (X0 - .08, (X0 + X1) / 2 - .04, X1): box(x, x + .08, BACK - .12, BACK, ZB, ZT, fr)
for z in (ZB, ZB + 1.45, ZT): box(X0 - .09, X1 + .09, BACK - .135, BACK - .01, z, z + .075, fr)
HILL = [ball(X0 + .55, BACK + .16, ZB - .1, .62, mat('#9ed6a3', 1, .55), (1.5, .28, .8)), ball(X0 + 1.9, BACK + .16, ZB - .16, .62, mat('#86c893', 1, .5), (1.7, .28, .72))]
for h in HILL: h.location.y = BACK - .06; h.scale.y = .06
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
tube([(X0 - .75, BACK - .22, 3.62), (X1 + .75, BACK - .22, 3.62)], .028, mat('#c9995a', .35))
for side in (0, 1):
    for i in range(7):
        x = (X0 - .68 + i * .095) if side == 0 else (X1 + .68 - i * .095); d = .05 if i % 2 else 0; pull = (i * .035) * (1 if side == 0 else -1)
        tube([(x + pull * 1.0, BACK - .2 - d, 3.6), (x + pull * .3, BACK - .22 - d, 2.4), (x - pull * 1.4, BACK - .24 - d, 1.55), (x - pull * .4, BACK - .24 - d, .92)], .062, mat('#fff3ea' if i % 2 else '#fbe3d6', .95, sheen=.3))
    tx = X0 - .47 if side == 0 else X1 + .47; box(tx - .2, tx + .2, BACK - .36, BACK - .1, 1.5, 1.58, mat('#e4457e', .8), .03)
plant(4.35 + .28, 3.35, 0, '#e98a5b', 16, .62); plant(8.35, 4.35, 0, '#6cb7ac', 14, .55)
for x, yy, c in ((5.55, 2.35, '#f2c14e'), (7.35, 2.6, '#e88fae')):
    bpy.ops.mesh.primitive_cylinder_add(vertices=48, radius=.52, depth=.2, location=(x, yy, .1)); o = bpy.context.object; b = o.modifiers.new('b', 'BEVEL'); b.width = .09; b.segments = 5; o.data.materials.append(mat(c, .95, sheen=.5)); [setattr(p, 'use_smooth', True) for p in o.data.polygons]
    ball(x, yy, .2, .035, mat('#ffffff')); spot('pouf', x, yy - .16, .2)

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
box(TX - .78, TX - .02, TY - .3, TY + .45, .15, .82, plush2, .07); o = cyl(TX - .4, TY - .31, .44, .47, .22, mat('#5b3242', .9), bevel=0, rot=(math.pi / 2, 0, 0)); deck(TX - .4, TY + .06, .95, .92, .95)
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

# ---- 4 the garden, through a wide opening
box(GX - .1, GX + .1, -.6, BACK + .2, -.1, .012, mat('#f4e6da', .7), .01); box(GX - .12, GX + .12, BACK - .55, BACK + .2, 0, 4.6, mat('#ffffff', .5), .02)
box(GX, 17, -.8, 9, -.2, -.02, mat('#8ccf86', 1), 0)
SKY2 = box(GX, 17.5, 8.8, 8.9, -.5, 9, mat('#c9e9ff', 1, 1.0), 0)
verts, faces = [], []
for i in range(3 if PIX else 9000):
    x, yy = GX + .16 + random.random() * 4.2, -.5 + random.random() * 6.6; h = .05 + random.random() * .075; a = random.random() * 6.3; dx, dy = math.cos(a) * .014, math.sin(a) * .014; n = len(verts)
    verts += [(x - dx, yy - dy, -.02), (x + dx, yy + dy, -.02), (x + (random.random() - .5) * .05, yy + (random.random() - .5) * .05, h)]; faces.append((n, n + 1, n + 2))
for k in range(3):
    me = bpy.data.meshes.new('g'); f = faces[k::3]; used = [i for q in f for i in q]; me.from_pydata([verts[i] for i in used], [], [(j, j + 1, j + 2) for j in range(0, len(used), 3)]); o = bpy.data.objects.new('g', me); sc.collection.objects.link(o); me.materials.append(mat(('#7cc777', '#93d58a', '#6bb96c')[k], .9))
for i in range(9): x = GX + .22 + i * .46; box(x, x + .3, 5.55, 5.61, 0, 1.15 + .04 * (i % 2), mat('#ffffff', .6), .03)
for z in (.35, .85): box(GX, 16.4, 5.61, 5.67, z, z + .1, mat('#ffffff', .6), .02)
for i in range(16): a = random.random(); x = GX + .2 + a * 4; ball(x, 6.5 + random.random() * .4, .2 + random.random() * .35, .4 + random.random() * .22, mat(random.choice(['#6db87a', '#7fc98a', '#5ea56c']), 1), sub=2)
tx, ty = 14.55, 4.2; bark = mat('#9a6a48', .95)
tube([(tx, ty, -.05), (tx + .06, ty, .9), (tx - .06, ty, 1.8), (tx + .1, ty, 3.35)], .15, bark); tube([(tx - .02, ty, 1.55), (tx - .5, ty - .1, 1.8), (tx - 1.1, ty - .15, 1.86), (tx - 1.5, ty - .15, 1.95)], .085, bark); tube([(tx + .02, ty, 2.1), (tx + .45, ty - .05, 2.35), (tx + .95, ty - .05, 2.42)], .07, bark)
_m = mark()
for i in range(150):
    a, r = random.random() * 6.3, random.random() ** .5; ball(tx + math.cos(a) * r * 1.2 - .05, ty - .1 + random.random() * .8, 3.22 + math.sin(a) * r * .62 + .12, .17 + random.random() * .17, mat(random.choice(['#f7b6cb', '#fbcad9', '#f49fbc', '#ffe0ea']), 1, sheen=.2), sub=2)
one(_m); _m = mark()
for i in range(60): cyl(GX + .3 + random.random() * 3.6, .1 + random.random() * 4.6, .055, .06, .022, mat('#fbcad9', 1), seg=6, bevel=0)
quiet(_m); spot('bough', tx - 1.05, ty - .16, 1.94); spot('bough2', tx + .72, ty - .06, 2.47)
bx = 12.35
for z in (.42, .47): pass
for k in range(3): box(bx, bx + 1.5, 3.5 + k * .17, 3.64 + k * .17, .42, .48, mat('#d9a878', .55), .015)
for k in range(2): box(bx, bx + 1.5, 4.02, 4.06, .66 + k * .2, .8 + k * .2, mat('#d9a878', .55), .015)
for x in (bx + .12, bx + 1.32): box(x, x + .07, 3.52, 4.06, 0, .42, mat('#5e4a42', .5), .015); box(x, x + .07, 4.02, 4.09, .4, 1.02, mat('#5e4a42', .5), .015)
spot('bench', bx + .4, 3.55, .48); spot('bench', bx + 1.12, 3.55, .48)
_m = mark()
for x, yy, c in ((GX + .3, 5.1, '#f2c14e'), (14.0, 5.1, '#e4457e'), (15.4, 4.9, '#ffffff'), (15.35, 2.9, '#f2c14e'), (12.0, 2.4, '#e4457e')):
    for k in range(5):
        fx, fy, h = x + random.random() * .4 - .1, yy + random.random() * .3, .22 + random.random() * .2; tube([(fx, fy, 0), (fx + .02, fy, h)], .008, mat('#4f9d6b', .8))
        for p in range(5): ball(fx + .02 + math.cos(p * 1.257) * .036, fy - .01, h + math.sin(p * 1.257) * .036, .026, mat(c, .8), (1, .5, 1), 1)
        ball(fx + .02, fy - .03, h, .018, mat('#f7d76a' if c != '#f2c14e' else '#a5673a', .8), sub=1)
quiet(_m)
for x, yy, r in ((13.35, 1.95, .3), (14.0, 1.55, .26), (14.7, 1.85, .31)): cyl(x, yy, -.02, .045, r, mat('#e9e2dc', .9), r * .92, bevel=.015)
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
for s, x, yy, z, k in SPOTS:
    v = world_to_camera_view(sc, co, Vector((x, yy, z))); pts.append({'s': s, 'x': round(v.x * W * 100), 'y': round((1 - v.y) * H * 100), 'd': round(yy, 2), **({'floor': 1} if k else {})})
os.makedirs(OUT, exist_ok=True); json.dump({'w': int(W * 100), 'h': int(H * 100), 'spots': pts}, open(os.path.join(OUT, 'spots.json'), 'w'))
def setmat(o, col, e): b = o.data.materials[0].node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = srgb(col); b.inputs['Emission Color'].default_value = srgb(col); b.inputs['Emission Strength'].default_value = e
def lights(n):
    for o in [o for o in bpy.data.objects if o.type == 'LIGHT']: bpy.data.objects.remove(o)
    light('SUN', (0, 0, 8), .55 if n else 2.5, '#9fb0ff' if n else '#fff1dc', .12, look((-3, -5, 8.5), (0, 0, 0)))
    if n:
        light('POINT', LAMP, 60, '#ffc983', .18); light('AREA', (6.2, 1.2, 4.6), 70, '#ffcf9a', 2.4, look((6.2, 1.2, 4.6), (6.2, 3, 0))); light('AREA', (9.8, 1.0, 4.6), 75, '#ffc890', 2.4, look((9.8, 1, 4.6), (9.8, 3.4, .6))); light('AREA', (2.4, .8, 4.6), 45, '#ffcf9a', 2.4, look((2.4, .8, 4.6), (2.4, 3, .3)))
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
    np.savez_compressed(os.path.join(OUT, 'layers.npz'), id=ID, z=Z, day=L[0], night=L[1], col=C, soft=np.array(sorted(soft_ids)), glow=np.array([num[o.get('one', o.name)] for o in objs if o.data.materials and o.data.materials[0] and o.data.materials[0].name in G]),
        ground=np.array([num[o.name] for o in objs if o.data.materials and o.data.materials[0] and o.data.materials[0].name.startswith('#8ccf86')]), sky=np.array([num[SKY.name], num[SKY2.name]]), lamp=np.array([num[sh.name]] + [num[o.name] for o in objs if o.data.materials and o.data.materials[0] == BULB]))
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
