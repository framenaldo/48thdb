"""Shapes, ambient-shade baking and the small file format shared by the booth models (Santy Factory, 24 Dec 2026).
Everything is written in the page's own axes (x right, y up, z towards the visitor); at() turns that into Blender's."""
import bpy, bmesh, sys, os, gzip, json, struct, math, random
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
TAU = math.pi * 2
_n = [0]

def lin(h):
    c = np.array([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]); return np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)
def mix(a, b, t): return lin(a) * (1 - t) + lin(b) * t if isinstance(a, str) else a * (1 - t) + b * t
def at(p): p = np.asarray(p, float); return np.stack([p[..., 0], -p[..., 2], p[..., 1]], -1)
def back(p): p = np.asarray(p, float); return np.stack([p[..., 0], p[..., 2], -p[..., 1]], -1)

def add(V, F, up=None):
    """a mesh object from points in page axes"""
    _n[0] += 1; m = bpy.data.meshes.new(f'm{_n[0]}'); m.from_pydata(at(V).tolist(), [], [list(map(int, f)) for f in F])
    b = bmesh.new(); b.from_mesh(m); bmesh.ops.remove_doubles(b, verts=b.verts, dist=1e-5)
    if up is None: bmesh.ops.recalc_face_normals(b, faces=b.faces)
    b.to_mesh(m); b.free(); m.update(); o = bpy.data.objects.new(m.name, m); bpy.context.collection.objects.link(o); return o

def pts(o): a = np.empty(len(o.data.vertices) * 3); o.data.vertices.foreach_get('co', a); return back(a.reshape(-1, 3))
def put(o, V): o.data.vertices.foreach_set('co', at(V).ravel()); o.data.update()
def rot(V, rx=0, ry=0, rz=0):
    V = np.asarray(V, float)
    for a, (i, j) in ((rx, (1, 2)), (ry, (2, 0)), (rz, (0, 1))):
        if a: c, s = math.cos(a), math.sin(a); W = V.copy(); W[:, i] = V[:, i] * c - V[:, j] * s; W[:, j] = V[:, i] * s + V[:, j] * c; V = W
    return V
def move(o, x=0, y=0, z=0, rx=0, ry=0, rz=0, s=1):
    for q in (o if isinstance(o, (list, tuple)) else [o]): put(q, rot(pts(q) * s, rx, ry, rz) + [x, y, z])
    return o

def finish(o, group, color, smooth=50, crisp=False):
    """color: '#hex', or f(points) -> linear rgb rows, taken at each point (crisp: at each face's middle, so an edge stays sharp)"""
    m = o.data; L = len(m.loops); vi = np.empty(L, int); m.loops.foreach_get('vertex_index', vi); P = pts(o)
    if isinstance(color, str): C = np.tile(lin(color), (L, 1))
    elif crisp:
        C = np.empty((L, 3)); mid = np.array([P[list(p.vertices)].mean(0) for p in m.polygons]); c = np.asarray(color(mid))
        for p in m.polygons: C[p.loop_start:p.loop_start + p.loop_total] = c[p.index]
    else: C = np.asarray(color(P))[vi]
    a = m.color_attributes.new('Col', 'FLOAT_COLOR', 'CORNER'); a.data.foreach_set('color', np.c_[C, np.ones(L)].astype('f4').ravel())
    for s in bpy.context.selected_objects: s.select_set(False)
    o.select_set(True); bpy.context.view_layer.objects.active = o
    if smooth >= 180: bpy.ops.object.shade_smooth()
    elif smooth: bpy.ops.object.shade_smooth_by_angle(angle=math.radians(smooth))
    o['g'] = group; f = sys._getframe(1)
    while f and f.f_lineno and (f.f_code.co_name not in ('<module>', 'dress', 'bow', 'bag')): f = f.f_back
    o['l'] = f.f_lineno if f else 0; return o

# ---- shapes ----
def grid(nu, nv, wrap=False): 
    F = []
    for i in range(nu - 1):
        for j in range(nv if wrap else nv - 1): F.append((i * nv + j, i * nv + (j + 1) % nv, (i + 1) * nv + (j + 1) % nv, (i + 1) * nv + j))
    return F
def rbox(w, h, d, r=.05, step=.25, wob=0, seed=0, lite=False):
    H = np.array([w, h, d]) / 2; r = min(r, H.min() * .98); ax = []
    for k, q in zip(H, np.broadcast_to(step, 3)):
        n = max(1, int(math.ceil((2 * k - 2 * r) / q))); ax.append(np.r_[-k, np.linspace(-k + r, k - r, n + 1), k] if lite else np.r_[-k, -k + r * .3, np.linspace(-k + r, k - r, n + 1), k - r * .3, k])
    V, F = [], []
    for a in range(3):
        b, c = [(1, 2), (2, 0), (0, 1)][a]
        for s in (-1, 1):
            B, C = np.meshgrid(ax[b], ax[c], indexing='ij'); Q = np.empty((B.size, 3)); Q[:, a] = s * H[a]; Q[:, b] = B.ravel(); Q[:, c] = C.ravel()
            o = sum(len(v) for v in V); V.append(Q); F += [tuple(o + i for i in f) for f in grid(len(ax[b]), len(ax[c]))]
    V = np.concatenate(V); K = np.clip(V, -H + r, H - r); D = V - K; L = np.linalg.norm(D, axis=1, keepdims=True); V = K + D / np.maximum(L, 1e-9) * r
    if wob: V = V + wobble(V, wob, seed)
    return add(V, F)
def wobble(V, a, seed=0, f=1.7):
    q = np.random.RandomState(seed).uniform(0, 6, (3, 3)); return a * np.stack([np.sin(V @ np.array([f, f * 1.31, f * .83]) + q[k, 0]) * np.sin(V @ np.array([-f * .7, f, f * 1.2]) + q[k, 1]) for k in range(3)], -1)
def egg(c, r, seg=12, rings=8):
    r = np.broadcast_to(r, 3); V, F = [], []
    for i in range(rings + 1):
        t = math.pi * i / rings
        for j in range(seg): a = TAU * j / seg; V.append((math.sin(t) * math.cos(a), math.cos(t), math.sin(t) * math.sin(a)))
    return add(np.array(V) * r + np.asarray(c), grid(rings + 1, seg, True))
def lathe(prof, seg=24, ruffle=None):
    V = []
    for i, (r, y) in enumerate(prof):
        for j in range(seg): a = TAU * j / seg; q = r * (ruffle(i, a) if ruffle else 1); V.append((math.cos(a) * q, y, math.sin(a) * q))
    return add(np.array(V), grid(len(prof), seg, True))
def frames(P):
    P = np.asarray(P, float); T = np.gradient(P, axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True); n = np.cross(T[0], [0, 1, 0] if abs(T[0][1]) < .9 else [1, 0, 0]); N = []
    for t in T: n = n - t * (n @ t); n = n / np.linalg.norm(n); N.append(n)
    N = np.array(N); return P, N, np.cross(T, N)
def tube(P, r, k=8, twist=0, lobes=0, depth=0, cap=True, bead=0, every=.09):
    """r: a number or one for each point; lobes: the ridges a star nozzle leaves; bead: how far the piping swells, every so many metres"""
    P, N, B = frames(P); n = len(P); r = np.broadcast_to(r, n).astype(float); s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]
    if bead: r = r * (1 + bead * np.abs(np.sin(s / every * math.pi)))
    V = []
    for i in range(n):
        for j in range(k): a = TAU * j / k; q = r[i] * (1 + depth * math.cos(lobes * a) if lobes else 1); b = a + twist * s[i]; V.append(P[i] + q * (math.cos(b) * N[i] + math.sin(b) * B[i]))
    F = grid(n, k, True)
    if cap: V += [P[0] - (P[1] - P[0]) / max(1e-9, np.linalg.norm(P[1] - P[0])) * r[0] * .6, P[-1] + (P[-1] - P[-2]) / max(1e-9, np.linalg.norm(P[-1] - P[-2])) * r[-1] * .6]; F += [(j, (j + 1) % k, n * k) for j in range(k)] + [((n - 1) * k + j, (n - 1) * k + (j + 1) % k, n * k + 1) for j in range(k)]
    return add(np.array(V), F)
def curve(ctrl, n=40):
    """a smooth line through the points"""
    C = np.asarray(ctrl, float); E = np.vstack([2 * C[0] - C[1], C, 2 * C[-1] - C[-2]]); out = []
    for t in np.linspace(0, len(C) - 1 - 1e-6, n):
        i = int(t); u = t - i; a, b, c, d = E[i:i + 4]; out.append(.5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (3 * b - a - 3 * c + d) * u ** 3))
    return np.array(out)
def candy(P, r, seg_red='#C81F30', white='#FFFAF2', k=16, turns=3.2, group='gloss'):
    """a stick with its stripes going round it: the faces themselves run with the stripe, so its edge is clean"""
    o = tube(P, r, k, twist=turns); m = o.data; n = len(P); C = []
    for p in m.polygons: j = min(v % k for v in p.vertices); vs = sorted(v % k for v in p.vertices if v < n * k); j = vs[0] if vs[-1] - vs[0] < k / 2 else vs[-1]; C.append(lin(seg_red if j % (k // 2) < k // 4 else white))
    C = np.array(C); i = [0]
    return finish(o, group, lambda M: C, 180, crisp=True)

def blend(objs, voxel=.05, smooth=6, keep=.4):
    """many shapes melted into one skin: Blender's voxel remesh, smoothed, then thinned"""
    for s in bpy.context.selected_objects: s.select_set(False)
    for o in objs: o.select_set(True)
    o = objs[0]; bpy.context.view_layer.objects.active = o
    if len(objs) > 1: bpy.ops.object.join()
    a = o.modifiers.new('r', 'REMESH'); a.mode = 'VOXEL'; a.voxel_size = voxel
    if smooth: b = o.modifiers.new('s', 'SMOOTH'); b.factor = .5; b.iterations = smooth
    if keep < 1: c = o.modifiers.new('d', 'DECIMATE'); c.ratio = keep
    bpy.ops.object.convert(target='MESH'); return bpy.context.view_layer.objects.active
def flip(o): o.data.flip_normals(); return o
def surface(o):
    """f(x, y) -> z of the front of o there"""
    T = BVHTree.FromObject(o, bpy.context.evaluated_depsgraph_get())
    def f(x, y, off=0):
        h = T.ray_cast(Vector((x, -50, y)), Vector((0, 1, 0))); return (-h[0].y if h[0] else 0) + off
    return f

# ---- shade and file ----
def heavy(objs, n=14):
    """where the triangles go, by the line that made them"""
    by = {}
    for o in objs: k = o.get('l', 0); by[k] = by.get(k, 0) + sum(len(p.vertices) - 2 for p in o.data.polygons)
    print('  heaviest lines:', ', '.join(f'{k}:{v}' for k, v in sorted(by.items(), key=lambda q: -q[1])[:n]))
def merge(objs):
    """one object for each group: baking hundreds one by one is what takes the time"""
    out, by = [], {}
    for o in objs: by.setdefault(o['g'], []).append(o)
    for g, q in sorted(by.items()):
        for s in bpy.context.selected_objects: s.select_set(False)
        for o in q: o.select_set(True)
        bpy.context.view_layer.objects.active = q[0]
        if len(q) > 1: bpy.ops.object.join()
        out.append(q[0])
    return out
def bake(objs, far=1.1, samples=int(os.environ.get('SHADE', 96))):
    """how open each point is to the sky, by Cycles, kept in a second colour layer"""
    S = bpy.context.scene; S.render.engine = 'CYCLES'; S.cycles.samples = samples; S.cycles.device = 'CPU'; S.render.bake.target = 'VERTEX_COLORS'
    if not S.world: S.world = bpy.data.worlds.new('w')
    S.world.light_settings.distance = far; M = bpy.data.materials.new('b')
    for s in bpy.context.selected_objects: s.select_set(False)
    for o in objs:
        o.data.materials.clear(); o.data.materials.append(M); a = o.data.color_attributes.new('AO', 'FLOAT_COLOR', 'CORNER'); o.data.color_attributes.active_color = a; o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]; bpy.ops.object.bake(type='AO')

def lit(objs, copies=(), samples=int(os.environ.get('SHADE', 400)), bounce=4):
    """the light that falls on each point, by Cycles, from the lamps in the scene: kept in the shade's layer, in colour"""
    S = bpy.context.scene; S.render.engine = 'CYCLES'; S.cycles.samples = samples; S.cycles.device = 'CPU'; S.render.bake.target = 'VERTEX_COLORS'; S.cycles.max_bounces = bounce; S.cycles.diffuse_bounces = bounce
    M = bpy.data.materials.new('l'); M.use_nodes = True; n = M.node_tree.nodes; a = n.new('ShaderNodeVertexColor'); a.layer_name = 'Col'; M.node_tree.links.new(a.outputs[0], n['Principled BSDF'].inputs['Base Color']); n['Principled BSDF'].inputs['Roughness'].default_value = 1
    for s in bpy.context.selected_objects: s.select_set(False)
    for o in list(objs) + list(copies):
        if not o.data.materials: o.data.materials.append(M)
    for o in objs: a = o.data.color_attributes.new('AO', 'FLOAT_COLOR', 'CORNER'); o.data.color_attributes.active_color = a; o.select_set(True); o['lit'] = 1
    bpy.context.view_layer.objects.active = objs[0]; bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'})

def write(path, parts, tint, S=2700):
    """parts: {name: [objects]}, a mesh for each part and group: places, triangles, normals, colours (sRGB, the shade in them). Each is kept as
    the step from the one before, a channel at a time, low bytes then high: written so, it presses to half the size"""
    two = lambda x: x.astype('<u2').view('u1').reshape(-1, 2).T.tobytes()
    step = lambda M: np.diff(M, axis=0, prepend=0 * M[:1]).T
    head, blob = {'s':S, 'parts':{}}, bytearray(); total = [0, 0]
    for name, objs in parts.items():
        head['parts'][name] = []
        for g in sorted({o['g'] for o in objs}):
            rows, tris, n0 = [], [], 0
            for o in [o for o in objs if o['g'] == g]:
                m = o.data; m.calc_loop_triangles(); L = len(m.loops); vi = np.empty(L, int); m.loops.foreach_get('vertex_index', vi)
                nr = np.empty(L * 3); m.corner_normals.foreach_get('vector', nr); c = np.empty(L * 4, 'f4'); m.color_attributes['Col'].data.foreach_get('color', c); ao = np.empty(L * 4, 'f4'); m.color_attributes['AO'].data.foreach_get('color', ao)
                A = ao.reshape(-1, 4)[:, :1]; n = np.zeros(len(m.vertices)); q = np.zeros(len(m.vertices)); np.add.at(n, vi, 1); np.add.at(q, vi, A[:, 0]); A = (q / np.maximum(n, 1))[vi][:, None]   # one shade a point
                t = lin(tint.get(g, tint['*'])); C = c.reshape(-1, 4)[:, :3] * (ao.reshape(-1, 4)[:, :3] * (g not in ('glow', 'glass')) + (g in ('glow', 'glass')) if o.get('lit') else t + (1 - t) * np.clip(A * 1.08, 0, 1)); C = C if not o.get('haze') or g == 'glow' else np.clip(C, 0, 1) * (1 - o['haze']) + lin(o['air']) * o['haze']; C = np.where(C <= .0031308, C * 12.92, 1.055 * np.clip(C, 0, 1) ** (1 / 2.4) - .055)
                rows.append(np.c_[np.round(pts(o)[vi] * S), np.round(back(nr.reshape(-1, 3)) * 24), np.round(np.clip(C, 0, 1) * 127)].astype(int))
                t = np.empty(len(m.loop_triangles) * 3, int); m.loop_triangles.foreach_get('loops', t); tris.append(t + n0); n0 += L
            R = np.concatenate(rows); U, inv = np.unique(R, axis=0, return_inverse=True); T = inv.ravel()[np.concatenate(tris)].reshape(-1, 3); T = T[(T[:, 0] != T[:, 1]) & (T[:, 1] != T[:, 2]) & (T[:, 0] != T[:, 2])]
            # points in the order they are first used
            _, first = np.unique(T.ravel(), return_index=True); order = T.ravel()[np.sort(first)]; new = np.empty(len(U), int); new[order] = np.arange(len(order)); U = U[order]; T = new[T]; top = np.maximum.accumulate(np.r_[-1, T.ravel()])[:-1] + 1
            assert len(U) < 65536 and abs(U[:, :3]).max() < 16000
            head['parts'][name].append({'g':g, 'v':len(U), 't':len(T)}); total[0] += len(U); total[1] += len(T)
            d = step(U[:, :3]); blob += b''.join(two(np.where(q < 0, -2 * q - 1, 2 * q)) for q in d) + two(top - T.ravel())
            for M in (U[:, 3:6], U[:, 6:9]): blob += (step(M) & 255).astype('u1').tobytes()
            print(f'  {name}/{g}: {len(U)} points, {len(T)} triangles')
    h = json.dumps(head, separators=(',', ':')).encode(); h += b' ' * (-len(h) % 4)
    z = gzip.compress(struct.pack('<I', len(h)) + h + bytes(blob), 9, mtime=0)   # the page unpacks it itself: the host does not press a .bin
    with open(path, 'wb') as f: f.write(z)
    print(f'{path}: {total[0]} points, {total[1]} triangles, {(len(h) + len(blob)) / 1024:.0f} KB, {len(z) / 1024:.0f} KB pressed')
