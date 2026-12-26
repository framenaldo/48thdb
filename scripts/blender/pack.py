"""The card pack, simulated: two sheets of foil sealed flat all the way round like a sachet (the owner, 27 Dec 2026), blown up round a stack of cards (cloth), then read back
as maps over the flat sheet, which is how lib/three/card3d.js draws and tears it.
  Blender -b --factory-startup --python scripts/blender/pack.py -- <work.npz>     then scripts/blender/pack-maps.py work.npz
The pack on the page is the numbers written here (about a minute); RES=60 for a rough try. More SLACK, HAND or VOL crumples it more. x right, y up, z towards the reader; the sheet is 1 wide."""
import bpy, sys, os, math, time
import numpy as np
out = sys.argv[sys.argv.index('--') + 1]; E = lambda k, d: type(d)(os.environ.get(k, d))
RES, SEED, FRAMES, PRESS = E('RES', 84), E('SEED', 4), E('FRAMES', 36), E('PRESS', 2.); W, H, TOP, BOT, SIDE = 1., 1.43, .085, .085, .088
rs = np.random.RandomState(SEED); s = W / RES; rows = int(round(H / (s * math.sqrt(3) / 2)))
P = []; ids = []
for j in range(rows + 1):
    y = -H / 2 + H * j / rows; odd = j % 2; xs = np.r_[-W / 2, -W / 2 + s * (np.arange(RES) + .5), W / 2] if odd else -W / 2 + s * np.arange(RES + 1); ids.append(range(len(P), len(P) + len(xs))); P += [(x, y) for x in xs]
P = np.array(P); inner = (np.abs(P[:, 0]) < W / 2 - 1e-6) & (np.abs(P[:, 1]) < H / 2 - 1e-6); P[inner] += rs.uniform(-.16, .16, (inner.sum(), 2)) * s      # no straight rows for the creases to follow
for ax, at in ((1, H / 2 - TOP), (1, -H / 2 + BOT), (0, W / 2 - SIDE), (0, -W / 2 + SIDE)): q = inner & (np.abs(P[:, ax] - at) < s * .5); P[q, ax] = at      # but the seals end on a straight line
T = []
for a, b in zip(ids[:-1], ids[1:]):
    i = k = 0
    while i < len(a) - 1 or k < len(b) - 1:
        if k == len(b) - 1 or (i < len(a) - 1 and P[a[i + 1], 0] <= P[b[k + 1], 0]): T.append((a[i], a[i + 1], b[k])); i += 1
        else: T.append((a[i], b[k + 1], b[k])); k += 1
T = np.array(T); n = len(P); seal = (P[:, 1] > H / 2 - TOP - 1e-6) | (P[:, 1] < -H / 2 + BOT + 1e-6) | (np.abs(P[:, 0]) > W / 2 - SIDE - 1e-6); one = seal | (np.abs(P[:, 0]) > W / 2 - 1e-6)
back = np.arange(n); free = np.where(~one)[0]; back[free] = n + np.arange(len(free))
edge = np.minimum(W / 2 - SIDE - np.abs(P[:, 0]), np.minimum(H / 2 - TOP - P[:, 1], P[:, 1] + H / 2 - BOT)).clip(0)
lift = .016 * np.minimum(1, edge / .06); f = np.c_[P, lift + rs.uniform(-1, 1, n) * s * .03]; f[one, 2] = rs.uniform(-1, 1, one.sum()) * s * .01; b = np.c_[P[free], -lift[free] + rs.uniform(-1, 1, len(free)) * s * .03]
V = np.r_[f, b]; Tb = back[T][:, ::-1]; keep = ~seal[T].all(1); F = np.r_[T, Tb[keep]]
me = bpy.data.meshes.new('pack'); me.from_pydata(V.tolist(), [], F.tolist()); me.update(); o = bpy.data.objects.new('pack', me); bpy.context.collection.objects.link(o)
air = o.vertex_groups.new(name='air'); stiff = o.vertex_groups.new(name='stiff')
for i in np.r_[np.where(~one)[0], np.arange(n, len(V))]: air.add([int(i)], 1, 'REPLACE')
for i in np.where(seal)[0]: stiff.add([int(i)], 1, 'REPLACE')
hold = o.vertex_groups.new(name='hold')      # the seals are held flat, softly enough for the blown-up middle to draw them in
for i in np.where(seal)[0]: hold.add([int(i)], E('PIN', .15), 'REPLACE')
# the cards in it: a thin block with round corners, sunk a little towards the bottom as cards do
cw, ch, ct = .73, 1.035, .013; bpy.ops.mesh.primitive_cube_add(size=1, location=(0, -.03, 0)); c = bpy.context.object; c.scale = (cw, ch, ct * 2); bpy.ops.object.transform_apply(scale=True); m = c.modifiers.new('b', 'BEVEL'); m.width = .008; m.segments = 3
c.modifiers.new('c', 'COLLISION'); c.collision.thickness_outer = .004; c.collision.cloth_friction = 3
sc = bpy.context.scene; sc.gravity = (0, 0, 0); sc.frame_start = 1; sc.frame_end = FRAMES
m = o.modifiers.new('cloth', 'CLOTH'); q = m.settings; q.quality = 8; q.mass = .05; q.air_damping = 2.5; q.bending_model = 'ANGULAR'
q.tension_stiffness = q.compression_stiffness = 90; q.shear_stiffness = 60; q.bending_stiffness = E('BEND', .2); q.vertex_group_bending = 'stiff'; q.bending_stiffness_max = 60; q.tension_damping = q.compression_damping = q.shear_damping = 12; q.bending_damping = .6
q.use_pressure = True; q.uniform_pressure_force = 0; q.use_pressure_volume = True; q.target_volume = E('VOL', .09); q.pressure_factor = PRESS; q.vertex_group_pressure = 'air'; q.vertex_group_mass = 'hold'; q.pin_stiffness = E('PINK', 1.)
q.shrink_min = -E('SLACK', .008)      # a little more foil than the bag needs, or it blows up as smooth as a balloon
# handled while it fills: a hand's push here and there, gone well before the end
bpy.ops.object.effector_add(type='TURBULENCE', location=(0, 0, 0)); w = bpy.context.object; w.field.size = E('SIZE', .35); w.field.noise = 1.5; w.field.seed = SEED; w.field.flow = 0
for k, v in ((1, E('HAND', .6)), (int(FRAMES * .45), E('HAND', .6)), (int(FRAMES * .6), 0)): w.field.strength = v; w.field.keyframe_insert('strength', frame=k)
m.collision_settings.distance_min = .004; m.collision_settings.collision_quality = 3; m.point_cache.frame_start = 1; m.point_cache.frame_end = FRAMES
t = time.time()
for k in range(1, FRAMES + 1): sc.frame_set(k)
g = o.evaluated_get(bpy.context.evaluated_depsgraph_get()); X = np.empty(len(V) * 3); g.data.vertices.foreach_get('co', X); X = X.reshape(-1, 3)
print('points', len(V), 'sim', round(time.time() - t, 1), 's  z', X[:, 2].min().round(3), X[:, 2].max().round(3), ' x', X[:, 0].min().round(3), X[:, 0].max().round(3), ' y', X[:, 1].min().round(3), X[:, 1].max().round(3))
np.savez(out, P=P, T=T, front=X[:n], rear=X[back], seal=seal)
