"""Santy Sprinkle Party! as a gingerbread house, modelled in Blender (the owner's ask, 24 Dec 2026).
  /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --python scripts/blender/santy-sprinkle.py -- lib/three/booth-sprinkle-1.bin [house.blend]
Sizes follow house() in lib/three/booths.js: the sign, the members' cards, their name plates and the lights are still drawn there."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
OUT = sys.argv[sys.argv.index('--') + 1:]
bpy.ops.wm.read_factory_settings(use_empty=True); random.seed(24); R = random.Random(24); U = R.uniform
HW, WH, RISE = 2.5, 3.3, 1.6; TH = math.atan(RISE / HW); SL = (HW + .42) / math.cos(TH); CX = [-1.52, 0, 1.52]
COOKIE, BAKED, ICING, SNOW, RED, PINE = '#D9995A', '#8A4A20', '#FFF8EE', '#E9EDF7', '#C81F30', '#4B7A38'
SWEET = ['#E23B46', '#F4C04A', '#4FA866', '#5BA8DC', '#EE7FA0']
house, tree = [], []
def H(o, g, c, sm=50, crisp=False): house.append(finish(o, g, c, sm, crisp)); return o
def baked(edge, r=.16, base=COOKIE, seed=1):
    """gingerbread: browner towards its edges, a little uneven all over"""
    def f(P): d = np.clip(edge(P) / r, 0, 1)[:, None]; n = (np.sin(P @ [5.1, 3.7, 4.3] + seed) * np.sin(P @ [-2.9, 6.1, 3.1]) * .5 + .5)[:, None]; return lin(BAKED) * (1 - d) * .75 + lin(base) * (d + (1 - d) * .25) * (.93 + .1 * n)
    return f
def pipe(P, r=.045, c=ICING, bead=.35, every=.1, k=7): return H(tube(P, r, k, bead=bead, every=every), 'gloss', c, 180)
def drop(p, s, c, n=(0, 1, 0), g='matte'):
    """a gumdrop"""
    o = lathe([(0, 0), (.95, 0), (1, .12), (.93, .5), (.74, .86), (.4, 1.06), (0, 1.12)], 14); q = Vector((0, 1, 0)).rotation_difference(Vector(n)); V = pts(o) * s; put(o, np.array([q @ Vector(v) for v in V]) + p)
    b = lin(c); return H(o, g, lambda P: b * (.86 + .3 * np.clip(((P - p) @ np.array(n) / s)[:, None], 0, 1)) + .02, 70)
def mint(p, s, c=RED, rz=0):
    """a peppermint, facing the visitor"""
    n, V, F = 32, [], []; prof = [(0, .16), (.5, .15), (.82, .11), (1, 0), (.82, -.1)]
    for i, (r, z) in enumerate(prof):
        for j in range(n): a = TAU * (j / n + .09 * r); V.append((math.cos(a) * r, math.sin(a) * r, z))
    o = add(np.array(V), grid(len(prof), n, True)); C = np.array([lin(c if (int(round((math.atan2(m[1], m[0]) / TAU - .09 * math.hypot(m[0], m[1]) - .5 / n) * n)) % 8) < 4 else '#FFFAF2') for m in (pts(o)[list(p.vertices)].mean(0) for p in o.data.polygons)])
    move(o, *p, rz=rz, s=s); return H(o, 'gloss', lambda M: C, 180, True)
def slope(s, u, v, z): return np.stack(np.broadcast_arrays(s * (u * math.cos(TH) + v * math.sin(TH)), WH + RISE + .02 - u * math.sin(TH) + v * math.cos(TH), z), -1).astype(float)

# ---- floor, walls ----
H(rbox(5.6, .16, 3, .05, .22, .006), 'matte', baked(lambda P: .08 - np.abs(P[:, 1]), .1, '#A9714B'))
move(house[-1], 0, .08, -.35)
back_ = lambda y0, y1: (lambda P: np.minimum(2.5 - np.abs(P[:, 0]), P[:, 1] + y0))
H(move(rbox(5, WH, .16, .05, .2, .01, 3), 0, WH / 2, -1.5), 'matte', baked(lambda P: 2.5 - np.abs(P[:, 0]), .3, '#E0AC72', 3))
for s in (-1, 1):
    H(move(rbox(.16, WH, 2.14, .05, .2, .01, 5 + s), s * 2.43, WH / 2, -.45), 'matte', baked(lambda P: np.minimum(P[:, 2] + 1.52, .62 - P[:, 2]), .25, COOKIE, s))
    # the window in the side wall: a green frame, lit panes, a sill of icing
    X, Y, Z = s * 2.53, 1.62, -.45
    for w, h, y, z in ((.12, 1.1, 0, -.42), (.12, 1.1, 0, .42), (.12, .12, .52, 0), (.12, .12, -.52, 0)): H(move(rbox(.1, h if w != h else .12, .12 if h > .5 else .92, .04, .3), X, Y + y, Z + z), 'matte', '#4F7A3E')
    H(move(rbox(.04, 1, .8, .01, .3), X - s * .01, Y, Z), 'glass', '#FFE9B8')
    H(move(rbox(.05, 1, .05, .02, .5), X + s * .02, Y, Z), 'matte', '#5A3020'); H(move(rbox(.05, .05, .8, .02, .5), X + s * .02, Y, Z), 'matte', '#5A3020')
    q = [egg((X + s * .06, Y - .56 - U(0, .03), Z + z), (.11, .07, .14), 10, 6) for z in np.linspace(-.46, .46, 7)] + [egg((X + s * .08, Y - .66 - U(0, .07), Z + z), (.05, .11, .06), 8, 6) for z in (-.38, -.1, .3)]
    H(blend(q, .03, 4, .4), 'gloss', ICING, 180)
    for z in (-1.25, .3): pipe(np.array([[s * 2.53, y, z] for y in np.linspace(.2, 3.2, 50)]), .04, every=.12)
    for y in (.75, 2.55): mint((0, 0, 0), .16, [RED, '#3F9A5C'][y > 1]); V = pts(house[-1]); put(house[-1], rot(V, ry=s * math.pi / 2) + [s * 2.52, y, -.45])

# ---- the two gables: a triangle in rows, so the shade has points to lie on ----
def gable(z, seed):
    ny, nx, V, F = 12, 25, [], []
    for f in (.08, -.08):
        for i in range(ny + 1):
            t = i / ny; w = max(.02, HW * (1 - t))
            for j in range(nx): V.append((-w + 2 * w * j / (nx - 1), WH + RISE * t, z + f))
    n = (ny + 1) * nx; F = grid(ny + 1, nx) + [tuple(n + i for i in q[::-1]) for q in grid(ny + 1, nx)]
    for i in range(ny): F += [(i * nx, i * nx + nx, n + i * nx + nx, n + i * nx), (i * nx + nx - 1, n + i * nx + nx - 1, n + i * nx + 2 * nx - 1, i * nx + 2 * nx - 1)]
    F += [(j, n + j, n + j + 1, j + 1) for j in range(nx - 1)]
    return H(add(np.array(V), F), 'matte', baked(lambda P: (WH + RISE - P[:, 1]) * math.cos(TH) - np.abs(P[:, 0]) * math.sin(TH), .35, COOKIE, seed), 40)
gable(.62, 2); gable(-1.5, 4)
# piping on the front gable, in curls either side of the round window
for s in (-1, 1):
    a = np.linspace(0, 2.4 * TAU / 2, 50); sp = np.stack([s * (1.02 + (.21 - a * .022) * np.cos(a + 2.6)), 3.98 + (.21 - a * .022) * np.sin(a + 2.6), np.full(50, .72)], -1); pipe(sp, .028, bead=.15)
    pipe(curve([(s * .82, 3.8, .72), (s * 1.05, 3.66, .72), (s * 1.38, 3.68, .72), (s * 1.62, 3.8, .72)], 30), .028, bead=.15)
    drop(np.array([s * 1.02, 3.98, .7]), .085, SWEET[1 if s < 0 else 4], (0, 0, 1))
# the wreath round the window (the drawing in it is put there by the page)
W = [tube(np.array([[.5 * math.cos(a), 4.12 + .5 * math.sin(a), .72] for a in np.linspace(0, TAU, 40)]), .07, 8, cap=False)]; finish(W[0], 'matte', '#2F5227', 180); house.append(W[0])
for i in range(66):
    a = i / 66 * TAU + U(-.04, .04); k = (i % 3 - 1); o = egg((0, 0, 0), (.1, .032, .045), 6, 4); o = move(o, rz=a + math.pi / 2 + k * .75 + U(-.2, .2), rx=0); r = .5 + k * .062
    H(move(o, r * math.cos(a), 4.12 + r * math.sin(a), .775 + U(-.01, .03) - abs(k) * .03), 'matte', ['#4B7A38', '#5F9147', '#3C6630'][R.randrange(3)], 180)
for i in range(9): a = i / 9 * TAU + .5; H(egg((.52 * math.cos(a), 4.12 + .52 * math.sin(a), .83), .038, 10, 6), 'gloss', '#D8232F', 180)
def bow(x, y, z, s, c=RED, tails=True):
    q = []
    for k in (-1, 1):
        q.append(H(move(blend([egg((k * .16, .02, 0), (.13, .1, .06), 12, 8), egg((k * .24, .03, 0), (.07, .12, .065), 12, 8), egg((k * .05, 0, 0), (.08, .045, .05), 10, 6)], .022, 3, .35), x, y, z, s=s), 'gloss', c, 180))
        if tails: q.append(H(move(tube(curve([(0, 0, 0), (k * .07, -.13, .01), (k * .15, -.27, 0)], 8), [.03, .035, .042, .048, .052, .056, .058, .06], 8), x, y, z, s=s), 'gloss', c, 180))
    q.append(H(egg((x, y, z + .03 * s), (.062 * s, .068 * s, .06 * s), 12, 8), 'gloss', '#E8404F', 180)); return q
bow(0, 3.63, .82, .85)

# ---- roof: boards, scalloped tiles, the scalloped edge, and icing over it all ----
for s in (-1, 1):
    turn = flip if s < 0 else (lambda o: o)   # slope() mirrors the left side
    o = turn(rbox(SL, .1, 3, .03, .45)); V = pts(o); put(o, slope(s, V[:, 0] + SL / 2, V[:, 1] + .02, V[:, 2] - .38)); H(o, 'matte', '#8E2A33')
    for a in range(9):
        for b in range(9 + a % 2):
            t = turn(lathe([(0, .055), (.19, .045), (.27, -.01), (0, -.04)], 10)); V = rot(pts(t), rz=-.12); u = SL - .2 - a * .375; z = -1.78 + (b + (0 if a % 2 else .5)) * .322; c = lin('#CF3A45') * U(.84, 1.12)
            if z > 1.12 or u < .45: bpy.data.objects.remove(t); continue
            put(t, slope(s, V[:, 0] + u, V[:, 1] + .1, V[:, 2] + z)); m = slope(s, u, .1, z); H(t, 'matte', lambda P, c=c, m=m: c * (1.06 - .5 * np.clip((np.linalg.norm(P - m, axis=1) - .17) / .11, 0, 1))[:, None], 60)
    # the front edge, in the pink of the key visual's roof
    n = 111; u = np.linspace(0, SL + .02, n); w = .305; d = (u % w) - w / 2; low = -.09 - np.sqrt(np.maximum(0, (w / 2) ** 2 - d * d)) * .95; V, F = [], []
    prof = [(0, -.035), (0, 0), (.06, .06), (.5, .062), (.94, .06), (1, 0), (1, -.035)]
    for t, z in prof: V.append(slope(s, u, .15 + (low - .15) * t, 1.1 + z))
    F = [tuple(q) for q in grid(len(prof), n)]; H(add(np.concatenate(V), F if s < 0 else [f[::-1] for f in F], up=True), 'matte', '#E8717B', 60)
    pipe(slope(s, np.linspace(.1, SL - .05, 90), -.02, 1.178), .022, bead=.4, every=.085, k=6)
    # icing: a roll along the front edge, a sheet from the ridge with a melting border, a roll along the eaves, and drips
    q = []; 
    for i in range(34): uu = SL * (i + .2) / 34; q.append(egg(slope(s, uu, .15 + U(0, .03), 1.03 + U(-.02, .04)), (.15 + U(0, .05), .1 + U(0, .035), .17), 12, 8))
    for i in range(12):
        uu = .25 + i * (SL - .3) / 12 + U(0, .12); L = [.12, .3, .18, .38, .14, .24][(i * 5 + (s > 0)) % 6] * (.55 if uu > 1.9 else 1); p = slope(s, uu, .1, 1.17)
        for t in np.linspace(0, 1, 5): q.append(egg(p - [0, L * t, 0], (.062 - .012 * t + (.012 if t == 1 else 0), .07, .055), 10, 6))
    for a, z in enumerate(np.linspace(-1.75, 1, 15)):
        e = .55 + .55 * abs(math.sin(a * 1.37 + s)) + (.35 if a % 5 == 1 else 0)
        for uu in np.arange(0, e, .17): q.append(egg(slope(s, uu, .13, z), (.2, .085, .17), 10, 6))
        q.append(egg(slope(s, e, .13, z), (.19, .1, .15), 10, 6))
    for z in np.linspace(-1.8, 1.05, 19): q.append(egg(slope(s, SL - .02 + U(-.03, .03), .13, z), (.17, .1 + U(0, .02), .14), 10, 6))
    for i in range(10):
        z = -1.7 + i * .29 + U(-.05, .05); L = U(.08, .3); p = slope(s, SL + .07, .06, z)
        for t in np.linspace(0, 1, 5): q.append(egg(p - [0, L * t, 0], (.05, .06, .052 - .014 * t), 8, 6))
    H(blend(q, .045, 5, .2), 'snow', SNOW, 180)
    for i in range(7): drop(slope(s, .42 + i * .43, .2 + .02 * (i % 2), 1.07), .095, SWEET[(i * 2 + (s > 0)) % 5], tuple(slope(s, 0, 1, 0) - slope(s, 0, 0, 0)))
q = [egg((0, WH + RISE + .13, z), (.27, .13 + U(0, .03), .18), 12, 8) for z in np.linspace(-1.8, 1.08, 17)] + [egg((0, WH + RISE + .02 - t, 1.15), (.12 - .1 * t, .1, .07), 10, 6) for t in (0, .1, .2, .3)]
H(blend(q, .045, 5, .3), 'snow', SNOW, 180)
# a star over the front
V, F = [], []; n = 60
for z, k in ((-.05, .9), (0, 1), (.05, .9), (.11, .5), (.125, 0)):
    for j in range(n): a = TAU * j / n; f = 5 * a / TAU % 1; r = .33 * (1 - .46 * (1 - abs(2 * f - 1) ** .9)); V.append((math.sin(a) * r * k, 5.33 + math.cos(a) * r * k, 1.02 + z))
H(add(np.array(V), grid(5, n, True) + [tuple(range(n))]), 'gloss', '#F6C044', 60)
H(blend([egg((x, 5.08 + y, 1), (.11, .07, .1), 10, 6) for x, y in ((-.1, 0), (.1, 0), (0, .03))], .035, 3, .4), 'snow', SNOW, 180)
# chimney
C = (1.3, 4.72, -.75); H(move(rbox(.6, 1.2, .6, .05, .2, .01), *C), 'matte', '#EBD3BC')
for i in range(5):
    for f in range(3): V = move(rbox(.24, .13, .05, .02, .3), 0, 0, .31); x = (-.17 if i % 2 else -.05) + f * .27 - .12; (H(move(V, C[0] + x, C[1] - .3 + i * .19, C[2]), 'matte', ['#C98F76', '#D8A58B', '#B97F68'][(i + f) % 3]) if abs(x) < .22 else bpy.data.objects.remove(V))
H(move(rbox(.74, .14, .74, .05, .3), C[0], C[1] + .6, C[2]), 'matte', '#D9B79C')
H(blend([egg((C[0] + x, C[1] + .7, C[2] + z), (.2, .1, .2), 10, 6) for x in (-.24, 0, .24) for z in (-.24, 0, .24)] + [egg((C[0] + x, C[1] + .62 - t, C[2] + .37), (.055, .08, .05), 8, 6) for x, h in ((-.26, .2), (-.04, .1), (.2, .28)) for t in np.arange(0, h, .06)], .04, 4, .35), 'snow', SNOW, 180)

# ---- candy posts ----
for s in (-1, 1):
    y = np.linspace(.1, WH, 40); house.append(candy(np.stack([np.full(40, s * 2.43), y, np.full(40, .74)], -1), .13, turns=6.2, k=16))
    H(blend([egg((s * 2.43 + .17 * math.cos(a), .2, .76 + .17 * math.sin(a)), (.14, .11, .14), 10, 6) for a in np.linspace(0, TAU, 9)[:-1]], .035, 4, .35), 'snow', SNOW, 180)
    for a in (.5, 1.5, 2.6): drop(np.array([s * 2.43 + .19 * math.cos(a), .27, .76 + .19 * math.sin(a)]), .06, SWEET[int(a * 2) % 5])

# ---- counter: a gingerbread front, a wooden top, icing run over its edge ----
H(move(rbox(4.74, .86, .5, .05, .14, .008), 0, .5, .44), 'matte', baked(lambda P: np.minimum(P[:, 1] - .07, 2.37 - np.abs(P[:, 0])), .2, COOKIE, 8))
def grain(P): t = np.sin(P[:, 2] * 46 + np.sin(P[:, 0] * 2.3) * 1.5) * .5 + .5; return lin('#9C6238') * (1 - t[:, None]) + lin('#BF8455') * t[:, None]
H(move(rbox(4.92, .1, .7, .04, (.35, .1, .045)), 0, .96, .46), 'matte', grain)
q = [egg((x, .975, .8), (.09, .045, .05), 8, 6) for x in np.arange(-2.38, 2.4, .1)]
for i, x in enumerate(np.arange(-2.3, 2.35, .21)):
    x += U(-.03, .03); L = [.05, .15, .09, .18, .07][i % 5]
    for t in np.linspace(0, 1, 4): q.append(egg((x, .96 - L * t, .82), (.045 - .008 * t, .05, .035), 8, 6))
H(blend(q, .025, 3, .3), 'gloss', ICING, 180)
for x in (-2.26, -.76, .76, 2.26): mint((x, .5, .7), .1, RED if abs(x) > 1 else '#3F9A5C')
pipe(np.array([[x, .15, .7] for x in np.linspace(-2.3, 2.3, 120)]), .032, bead=.5, every=.077, k=6)

# ---- gingerbread people ----
def man(voxel, keep):
    q = [egg((0, 1.52, 0), (.45, .43, .3), 20, 12)]
    for a, b, r0, r1 in (((0, 1.15), (0, .62), .33, .37), ((.1, 1.06), (.82, 1.12), .2, .19), ((.13, .6), (.4, .14), .24, .22)):
        for s in (-1, 1):
            for t in np.linspace(0, 1, 9): r = r0 + (r1 - r0) * t; q.append(egg((s * (a[0] + (b[0] - a[0]) * t), a[1] + (b[1] - a[1]) * t, 0), (r, r, .3), 14, 10))
    o = blend(q, voxel, 7, keep); V = pts(o); k = np.abs(V[:, 2]).max(); t = np.abs(V[:, 2]) / k; V[:, 2] = np.sign(V[:, 2]) * .17 * (1 - (1 - t) ** 2); put(o, V); return o
def dress(o, G, full=True):
    """icing on one: G puts each piece down"""
    f = surface(o)
    def line(xy, r, bead=.2, every=.07, k=7): return G(tube(np.array([[x, y, f(x, y, r * .35)] for x, y in xy]), r, k, bead=bead, every=every), 'gloss', ICING, 180)
    zig = lambda a, b, w, n: [(a[0] + (b[0] - a[0]) * t - (b[1] - a[1]) * w * v, a[1] + (b[1] - a[1]) * t + (b[0] - a[0]) * w * v) for i in range(n) for t, v in [(i / (n - 1), (1 if (i // 3) % 2 else -1))]]
    q = [line([(.27 * math.sin(a), 1.47 - .2 * math.cos(a)) for a in np.linspace(-1.05, 1.05, 16)], .024 if full else .04)]
    for s in (-1, 1):
        q.append(G(egg((s * .16, 1.6, f(s * .16, 1.6)), (.05, .064, .04) if full else (.07, .08, .06), 12 if full else 6, 8 if full else 4), 'gloss', '#3A1D12' if full else ICING, 180))
        if full:
            q.append(G(egg((s * .16 + .018, 1.625, f(s * .16, 1.6) + .036), .014, 6, 4), 'gloss', '#FFFFFF', 180)); q.append(G(egg((s * .29, 1.46, f(s * .29, 1.46) - .012), (.075, .055, .03), 12, 6), 'matte', '#EE8D86', 180))
            for y0, y1, x0, x1, n in ((1.27, .93, .72, .75, 14), (.36, .2, .2, .55, 14)):   # wrists, ankles
                P = [(s * (x0 + (x1 - x0) * i / (n - 1) + (.045 if i % 2 else -.045) * (abs(y1 - y0) > .3)), y0 + (y1 - y0) * i / (n - 1) + (.045 if i % 2 else -.045) * (abs(y1 - y0) < .3)) for i in range(n)]; line(curve(P, 60)[:, :2] if False else [tuple(p[:2]) for p in curve([(x, y, 0) for x, y in P], 42)], .022, 0, k=5)
        else:
            line([(s * .72, 1.24), (s * .74, 1.1), (s * .72, .95)], .035); line([(s * .22, .3), (s * .38, .24), (s * .54, .3)], .035)
    for i, y in enumerate((.92, .68)): q.append(G(egg((0, y, f(0, y)), (.068, .068, .05) if full else (.08, .08, .06), 12 if full else 6, 8 if full else 4), 'gloss', ['#E23B46', '#3FA067'][i], 180))
    if full:   # the edge of the biscuit, piped round
        T = [];  
        for i in range(120):
            a = TAU * i / 120; c = np.array([0, .95]); d = np.array([math.sin(a), math.cos(a)]); T.append(a)
def cookie(P0, mz):
    def g(P): t = np.clip(np.abs(P[:, 2]) / mz, 0, 1)[:, None]; n = (np.sin(P @ [9.1, 7.7, 3]) * np.sin(P @ [-6.9, 8.1, 2]) * .5 + .5)[:, None]; return lin('#8F4F22') * (1 - t) + lin('#C4803F') * t * (.93 + .12 * n)
    return g
big = []
def GB(o, g, c, sm=50, crisp=False): big.append(finish(o, g, c, sm, crisp)); return o
M = man(.042, .3); GB(M, 'matte', cookie(0, .15), 180); dress(M, GB); n0 = len(house); bow(0, 1.115, .2, 1.1, RED, False); big += house[n0:]; del house[n0:]
move(big, 3.2, .06, .95, ry=-.35, s=1.12); house += big
# his feet stand in the snow
H(blend([egg((3.2 + x, .05, .95 + .1 + z), (.24, .13, .2), 10, 6) for x, z in ((-.55, .1), (-.25, .06), (.1, -.08), (.45, -.2), (.7, -.26))], .045, 4, .35), 'snow', '#EDF1FA', 180)

# ---- on the counter, one set before each member: a plate with a gingerbread, sprinkles, an icing bag ----
def bag(x, y, z, ry, tint):
    q = [lathe([(.0, .0), (.012, .0), (.016, .02), (.034, .1), (.036, .1)], 10)]; finish(q[0], 'gloss', '#D9B45A', 180)
    b = lathe([(.034, .09), (.052, .15), (.085, .25), (.092, .31), (.075, .37), (.03, .4), (.024, .42), (.05, .46), (.062, .5), (.0, .47)], 14, lambda i, a: 1 + (.1 * math.sin(5 * a + i) if i > 4 else .03 * math.sin(4 * a))); finish(b, 'matte', lambda P: np.where((P[:, 1] > .36)[:, None], lin('#FFFFFF'), lin(tint)), 180); q.append(b)
    move(q, rz=math.pi / 2 - .12); move(q, x, y + .075, z, ry=ry); house.extend(q)
for i, x in enumerate(CX):
    H(move(lathe([(0, .012), (.17, .012), (.2, .022), (.25, .04), (.255, .034), (.2, .008), (.15, 0), (0, 0)], 28), x, 1.012, .56), 'gloss', lambda P, x=x: np.where((np.hypot(P[:, 0] - x, P[:, 2] - .56) > .235)[:, None], lin(['#C81F30', '#3F8A52', '#C81F30'][i]), lin('#FFFFFF')), 60)
    small = []; GS = lambda o, g, c, sm=50, crisp=False: small.append(finish(o, g, c, sm, crisp)) or o
    m = man(.075, .22); GS(m, 'matte', cookie(0, .15), 180); dress(m, GS, False); move(small, 0, -.95, 0, s=1); move(small, x, 1.052, .555, rx=-math.pi / 2, s=.2); house += small
    bx = x - .43; H(move(lathe([(0, 0), (.06, 0), (.1, .03), (.125, .085), (.118, .088), (.1, .06), (0, .06)], 18), bx, 1.012, .6), 'gloss', ['#8FC7E8', '#F3A6BC', '#A9D59A'][i], 60)
    H(egg((bx, 1.075, .6), (.108, .035, .108), 14, 6), 'matte', '#FFF1DC', 180)
    for j in range(20): a, d = U(0, TAU), .095 * math.sqrt(U(0, 1)); o = tube(np.array([[-.017, 0, 0], [.017, 0, 0]]), .008, 5); H(move(o, bx + d * math.cos(a), 1.108 - d * d * 1.6, .6 + d * math.sin(a), ry=U(0, 3), rz=U(-.3, .3)), 'gloss', SWEET[j % 5], 180)
    bag(x + .62, 1.012, .62, -.25, ['#FBE7A6', '#D9C8F2', '#F9CBD8'][i])

# ---- the cupcake ----
cup = []; GC = lambda o, g, c, sm=50, crisp=False: cup.append(finish(o, g, c, sm, crisp)) or o
GC(lathe([(0, 0), (.47, 0), (.49, .03), (.55, .22), (.61, .42), (.665, .6), (.655, .62), (.6, .6), (0, .6)], 72, lambda i, a: 1 + (.022 * math.cos(24 * a) if 0 < i < 7 else 0)), 'matte', lambda P: lin('#A98BDB') * (.8 + .5 * np.clip((np.hypot(P[:, 0], P[:, 2]) / (.48 + .3 * P[:, 1]) - .985) * 22, 0, 1))[:, None], 180)
GC(egg((0, .62, 0), (.63, .16, .63), 28, 8), 'matte', '#C98A4E', 180)
n = 104; t = np.linspace(0, 1, n); a = t * TAU * 3.6; r = .43 * (1 - t) ** .8; sw = np.stack([r * np.cos(a), .76 + .92 * t ** .92, r * np.sin(a)], -1); fro = tube(sw, .235 * (1 - t * .78) * np.minimum(1,   .35 + t * 9), 14, twist=1.2, lobes=7, depth=.16)
core = lathe([(0, .6), (.42, .62), (.36, .95), (.2, 1.3), (.05, 1.6)], 16)
GC(core, 'gloss', '#F6E4EC', 180); GC(fro, 'gloss', lambda P: mix(lin('#F7DDE8'), lin('#FFFBF7'), np.clip((np.sin(P[:, 1] * 9) * .5 + .5), 0, 1)[:, None]), 180)
T = BVHTree.FromObject(fro, bpy.context.evaluated_depsgraph_get()); k = 0
while k < 64:
    a, y = U(0, TAU), U(.68, 1.55); d = Vector((-math.cos(a), math.sin(a), 0)); h = T.ray_cast(Vector((3 * math.cos(a), -3 * math.sin(a), y)), d)
    if not h[0] or h[1].z < .1: continue
    p = back(np.array(h[0])[None])[0]; nn = back(np.array(h[1])[None])[0]; o = tube(np.array([[-.045, 0, 0], [0, 0, 0], [.045, 0, 0]]), .017, 6); V = rot(pts(o), ry=U(0, 3)); q = Vector((0, 1, 0)).rotation_difference(Vector(nn)); put(o, np.array([q @ Vector(v) for v in V]) + p + nn * .01); GC(o, 'gloss', SWEET[k % 5], 180); k += 1
GC(egg((0, 1.78, 0), (.16, .15, .16), 20, 12), 'gloss', '#D3182B', 180); GC(egg((-.05, 1.86, .1), (.03, .02, .02), 8, 6), 'gloss', '#FF9AA4', 180)
GC(tube(curve([(0, 1.9, 0), (.03, 2.03, 0), (.12, 2.14, .02)], 8), .013, 6), 'matte', '#5B7A35', 180)
move(cup, -3.2, 0, .95, ry=.4); house += cup
H(blend([egg((-3.2 + .55 * math.cos(a), .02, .95 + .55 * math.sin(a)), (.2, .1, .2), 10, 6) for a in np.linspace(0, TAU, 12)[:-1]], .045, 4, .35), 'snow', '#EDF1FA', 180)

# ---- a candy cane and a lollipop in the snow ----
P = curve([(0, -.05, 0), (0, .5, 0), (0, .95, 0), (.05, 1.2, 0), (.22, 1.32, 0), (.39, 1.22, 0), (.44, 1.0, 0)], 46); o = candy(P, .085, turns=9, k=16); house.append(move(o, 1.72, 0, 2.3, ry=.2, s=.82)); n0 = len(house); bow(1.72, .62, 2.38, .7, '#2F7A4C')
H(move(tube(np.array([[0, y, 0] for y in np.linspace(-.05, .95, 6)]), .03, 8), -2.72, 0, 1.7), 'matte', '#FFFDF8', 180)
n = 96; V, F, C = [], [], []; rs = [(0, .07), (.12, .075), (.24, .07), (.33, .05), (.37, 0), (.33, -.05), (.2, -.07), (0, -.07)]
for i, (r, z) in enumerate(rs):
    for j in range(48): a = TAU * j / 48; V.append((r * math.cos(a + r * 5), r * math.sin(a + r * 5), z))
o = add(np.array(V), grid(len(rs), 48, True)); P = pts(o); C = []
for p in o.data.polygons: m = P[list(p.vertices)].mean(0); r = math.hypot(m[0], m[1]); C.append(lin([RED, '#FFFAF2', '#F4C04A', '#FFFAF2'][int(math.floor(((math.atan2(m[1], m[0]) - r * 5) / TAU * 48) + .02) // 4 % 4)]))
C = np.array(C); H(move(o, -2.72, 1.25, 1.7, ry=.15), 'gloss', lambda M: C, 180, True); bow(-2.72, .86, 1.75, .6, RED)
for x, z in ((1.72, 2.3), (-2.72, 1.7)): H(egg((x, 0, z), (.24, .09, .22), 16, 6), 'snow', '#EDF1FA', 180)

# ---- the snow it stands in: it drifts up against the house and thins out into the page's ground ----
nx, nz = 46, 30; X, Z = np.meshgrid(np.linspace(-5.2, 5.2, nx), np.linspace(-3.1, 3.4, nz)); e = np.maximum(np.maximum(np.abs(X) - 2.8, np.maximum(Z - 1.12, -1.9 - Z)), 0); edge = np.clip(1.25 - np.sqrt((X / 4.9) ** 2 + ((Z - .1) / 3.1) ** 2) * 1.25, 0, 1)
Y = (np.where((np.abs(X) < 2.2) & (Z < .4), .06, .2) * np.exp(-(e / .3) ** 2) * (.9 + .1 * np.sin(X * 3.1 + Z)) + .03 + .022 * np.sin(X * 1.9 + 1) * np.sin(Z * 2.3)) * np.minimum(1, edge * 5) - .012 * (edge < .02)
H(add(np.stack([X.ravel(), Y.ravel(), Z.ravel()], -1), [f[::-1] for f in grid(nz, nx)], up=True), 'snow', '#EDF1FA', 180)

# ---- the fir: ruffled skirts, loops of darker green as on the key visual, snow on its shoulders ----
def T_(o, g, c, sm=180, crisp=False): tree.append(finish(o, g, c, sm, crisp)); return o
T_(lathe([(.19, 0), (.17, .3), (.15, .6)], 10), 'matte', '#5A3322')
for i, (r, y, h) in enumerate(((1, .42, 1.02), (.8, 1.05, .95), (.58, 1.66, .85), (.36, 2.2, .66))):
    c0, c1 = lin('#3A6130'), lin('#5F9147'); lob = 9 - i
    T_(lathe([(.05, y + .16), (r * .8, y + .06), (r, y), (r * .97, y + .06), (r * .72, y + h * .34), (r * .4, y + h * .68), (.03, y + h)], lob * 5, lambda k, a, lob=lob, i=i: 1 + (.09 * abs(math.cos(lob * a / 2 + i)) - .04) * (1 if k in (1, 2, 3) else .4)), 'matte', lambda P, y=y, h=h: c0 + (c1 - c0) * np.clip(1 - (P[:, 1] - y) / h, 0, 1)[:, None])
    q = [];  hh = y + h * .5
    for j in range(7): a = j / 7 * TAU + i; q += [egg((math.cos(a) * r * k * .92, y + h * (1 - k) * .98 + .03, math.sin(a) * r * k * .92), (.17 * r + .05, .07, .17 * r + .05), 8, 6) for k in ((.28, .5, .66) if j % 2 else (.28, .45))]
    T_(blend(q, .06, 4, .3), 'snow', SNOW)
    for j in range(5 - i): a = j / (5 - i) * TAU + i * .7 + .4; T_(egg((math.cos(a) * r * .98, y + .06, math.sin(a) * r * .98), .078, 10, 8), f'b{(i + j) % 4}', SWEET[(i + j) % 4])
V, F = [], []; n = 50
for z, k in ((-.05, .8), (0, 1), (.05, .8), (.09, 0)):
    for j in range(n): a = TAU * j / n; f = 5 * a / TAU % 1; r = .26 * (1 - .5 * (1 - abs(2 * f - 1) ** .9)); V.append((math.sin(a) * r * k, 3.0 + math.cos(a) * r * k, z))
T_(add(np.array(V), grid(4, n, True) + [tuple(range(n))]), 'gloss', '#F6C044', 60)

# the trees stand well away while the shade is worked out, over a floor of their own
move(tree, 40, 0, 0); fl = add(np.array([[37, 0, -3], [43, 0, -3], [43, 0, 3], [37, 0, 3]]), [(0, 3, 2, 1)]); heavy(house); house, tree = merge(house), merge(tree)
bake(house + tree); move(tree, -40, 0, 0)
if len(OUT) > 1: bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(OUT[1]))
write(OUT[0], {'house':house, 'tree':tree}, {'*':'#7A4038', 'snow':'#8FA3D6', 'glass':'#FFFFFF'})
