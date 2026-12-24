"""The house the Santy Factory booths share, and the small things dressed on it (24 Dec 2026). santy-booths.py builds the booths with it;
Santy Sprinkle Party!, the first one made, has a script of its own. Sizes follow house() in lib/three/booths.js."""
from kit import *
HW, WH, RISE = 2.5, 3.3, 1.6; TH = math.atan(RISE / HW); SL = (HW + .42) / math.cos(TH); CX = [-1.52, 0, 1.52]
SNOW, DRIFT, RED, GOLD, INK, WOOD, WOOD2, DARK = '#E9EDF7', '#EDF1FA', '#C81F30', '#F4C04A', '#2B2024', '#9C6238', '#BF8455', '#4A2C22'
BULB = ['#E23B46', '#F4C25B', '#3FA067', '#5BA8DC', '#FFF1CC']; PINES = ['#4B7A38', '#5F9147', '#3C6630']
out, tree = [], []; R = random.Random(24); U = R.uniform
def H(o, g, c, sm=50, crisp=False):
    f = sys._getframe(1); out.append(finish(o, g, c, sm, crisp)); o['l'] = f.f_lineno + (1000 if 'santy-booths' in f.f_code.co_filename else 0); return o
def lbox(w, h, d, r=.02, step=2): return rbox(w, h, d, r, step, lite=True)
def bar(w, h, d): x, y, z = w / 2, h / 2, d / 2; return add(np.array([(i, j, k) for i in (-x, x) for j in (-y, y) for k in (-z, z)]), [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)])
def ring(c, R, r, n=32, k=8, flat=False):
    """a hoop with no seam: standing, or lying flat"""
    a, b = np.meshgrid(np.arange(n) * TAU / n, np.arange(k) * TAU / k, indexing='ij'); q = R + r * np.cos(b); x, y, z = q * np.cos(a), q * np.sin(a), r * np.sin(b); V = np.stack([x, z, y] if flat else [x, y, z], -1).reshape(-1, 3)
    return add(V + c, [(i * k + j, i * k + (j + 1) % k, (i + 1) % n * k + (j + 1) % k, (i + 1) % n * k + j) for i in range(n) for j in range(k)])
LIGHT = lambda c: isinstance(c, str) and lin(c).min() > .62
def since(n, **k): move(out[n:], **k)
def jsrnd(seed):
    """the page's own rnd(), so a thing made here lies where the page will put its label"""
    s = [seed]
    def f(): s[0] = s[0] * 16807 % 2147483647; return s[0] / 2147483647
    return f
def shade(c, k): return np.clip(lin(c) * k, 0, 1)
def grain(a=WOOD, b=WOOD2, f=46, axis=2, along=0):
    return lambda P: lin(a) * (1 - (t := (np.sin(P[:, axis] * f + np.sin(P[:, along] * 2.3) * 1.5) * .5 + .5)[:, None])) + lin(b) * t
def uneven(c, seed=1, k=.1): return lambda P: lin(c) * (1 - k / 2 + k * (np.sin(P @ [5.1, 3.7, 4.3] + seed) * np.sin(P @ [-2.9, 6.1, 3.1]) * .5 + .5))[:, None]
def slope(s, u, v, z): return np.stack(np.broadcast_arrays(s * (u * math.cos(TH) + v * math.sin(TH)), WH + RISE + .02 - u * math.sin(TH) + v * math.cos(TH), z), -1).astype(float)
def aim(V, n): q = Vector((0, 1, 0)).rotation_difference(Vector(n)); return np.array([q @ Vector(v) for v in V])
def stick(a, b, r, c, g='matte', k=8, n=2): return H(tube(np.linspace(a, b, max(2, n)), r, k), g, c, 180 if k > 5 else 40)
def snowy(eggs, voxel=.045, keep=.3, c=SNOW, sm=5): return H(blend(eggs, voxel, sm, keep), 'snow', c, 180)
def bore(o, holes):
    """holes cut right through o"""
    for c in holes: b = o.modifiers.new('x', 'BOOLEAN'); b.operation = 'DIFFERENCE'; b.solver = 'EXACT'; b.object = c
    for x in bpy.context.selected_objects: x.select_set(False)
    o.select_set(True); bpy.context.view_layer.objects.active = o; bpy.ops.object.convert(target='MESH'); return bpy.context.view_layer.objects.active
def disc(r, h, seg=24, b=.02): return lathe([(0, 0), (r - b, 0), (r, b), (r, h - b), (r - b, h), (0, h)], seg)

# ---- walls: boards, blocks or plaster, every face with its grooves so the shade has something to lie in ----
def roofline(x): return RISE * np.maximum(0, 1 - np.abs(x) / HW)
def boards(w, h, pw, cols, gro=.022, d=.08, gable=False, rows=8, seed=0, g='matte'):
    n = max(1, round(w / pw)); pw = w / n; e = min(.03, pw / 5); X, Z = [], []
    for i in range(n): x = -w / 2 + i * pw; X += [x, x + e, x + pw / 2, x + pw - e]; Z += [d - gro, d, d, d]
    X.append(w / 2); Z.append(d - gro); X = np.array(X + X[::-1]); Z = np.array(Z + [-z for z in Z[::-1]]); m = len(X)
    T = np.linspace(0, 1, rows); T = np.sort(np.r_[T, .02, .98]); hh = roofline(X) if gable else np.full(m, h)
    V = np.concatenate([np.stack([X, t * hh, Z], -1) for t in T]); F = grid(len(T), m, True) + [tuple(range(m))[::-1], tuple((len(T) - 1) * m + j for j in range(m))]
    k = np.random.RandomState(seed + 5).uniform(.93, 1.05, n); C = [lin(c) for c in cols]
    def f(P): i = np.clip(((P[:, 0] + w / 2) / pw).astype(int), 0, n - 1); return np.array([C[q % len(C)] * k[q] for q in i])
    return finish(add(V, F, up=True), g, f, 35, True)
def blocks(w, h, bw, bh, cols, gro=.03, d=.08, gable=False, seed=0, g='matte'):
    """blocks laid in running bond"""
    V, F, C = [], [], []; rs = np.random.RandomState(seed); n = max(1, round((RISE if gable else h) / bh)); bh = (RISE if gable else h) / n
    for r in range(n):
        xs = np.arange(-w / 2 - (bw / 2 if r % 2 else 0), w / 2, bw); X, Z, col = [], [], []
        for x in xs: c = lin(cols[rs.randint(len(cols))]) * rs.uniform(.95, 1.04); X += [x, x + .045, x + bw - .045]; Z += [gro, 0, 0]; col += [c] * 3
        X.append(xs[-1] + bw); Z.append(gro); col.append(col[-1]); m = len(X); X = np.array(X + X[::-1]); Z = np.array(Z + Z[::-1]); sg = np.r_[np.ones(m), -np.ones(m)]; m2 = 2 * m; o = len(V)
        for y, q in ((0, gro), (.045, 0), (bh - .045, 0), (bh, gro)):
            lim = HW * (1 - (r * bh + y) / RISE) if gable else w / 2; V += list(np.stack([np.clip(X, -lim, lim), np.full(m2, r * bh + y), sg * (d - np.maximum(Z, q))], -1))
        F += [tuple(o + i for i in f) for f in grid(4, m2, True)]
        for _ in range(3): C += col + col[:-1][::-1] + [col[-1]] * (m2 - 2 * m + 1)
    o = add(np.array(V), F, up=True); P = pts(o); cs = {}
    def f(P):
        q = []
        for p in P:
            r = min(n - 1, int(p[1] / bh)); i = math.floor((p[0] + w / 2 + (bw / 2 if r % 2 else 0)) / bw); key = (r, i)
            if key not in cs: rr = np.random.RandomState((seed * 7919 + r * 131 + i * 17 + 99) % 99991); cs[key] = lin(cols[rr.randint(len(cols))]) * rr.uniform(.94, 1.05)
            q.append(cs[key])
        return np.array(q)
    return finish(o, g, f, 40, True)
def wall(T, w, h, gable=False, seed=0):
    k = T['wall']; c = T['wc']
    if k == 'block': return blocks(w, h, .66, .42 if not gable else .4, c, .036, gable=gable, seed=seed, g='snow')
    if k == 'plaster': return boards(w, h, .34, c, 0, gable=gable, rows=10, seed=seed, g='pale')
    return boards(w, h, T.get('pw', .31), c, gable=gable, seed=seed, g=T.get('wg', 'pale'))

# ---- green things ----
def needle(p, d, L, r): 
    d = np.array(d, float); d /= np.linalg.norm(d); a = np.cross(d, [0, 1, 0] if abs(d[1]) < .9 else [1, 0, 0]); a /= np.linalg.norm(a); b = np.cross(d, a); p = np.asarray(p, float); m = p + d * L * .4
    return [p] + [m + r * (math.cos(t) * a + math.sin(t) * b) for t in (0, TAU / 4, TAU / 2, 3 * TAU / 4)] + [p + d * L]
def garland(P, r=.075, per=70, bulbs=.24, L=.12, berries=False, ball=.042):
    """a fir garland along P: needles standing off a cord, lights hung in it"""
    Q, N, B = frames(P); s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(Q, axis=0), axis=1))]; V, F, C = [], [], []
    H(tube(Q, r * .55, 6), 'matte', '#2F5227', 180); pal = [lin(c) for c in PINES]
    for i in range(int(s[-1] * per)):
        u = U(0, s[-1]); p = np.array([np.interp(u, s, Q[:, k]) for k in range(3)]); j = min(len(Q) - 1, int(np.searchsorted(s, u))); a = U(0, TAU); t = np.gradient(Q, axis=0)[j]; t = t / np.linalg.norm(t)
        d = math.cos(a) * N[j] + math.sin(a) * B[j] + t * U(-.7, .7); o = len(V); V += needle(p + d * r * .2, d, L * U(.8, 1.15), .02); c = pal[R.randrange(3)]
        F += [(o, o + 1 + (k + 1) % 4, o + 1 + k) for k in range(4)] + [(o + 5, o + 1 + k, o + 1 + (k + 1) % 4) for k in range(4)]; C += [c] * 6
    o = add(np.array(V), F); C = np.array(C); H(o, 'matte', lambda M: C, 180)
    n = int(s[-1] / bulbs)
    for i in range(n): u = (i + .5) / n * s[-1]; p = np.array([np.interp(u, s, Q[:, k]) for k in range(3)]); H(egg(p + [0, -r * .75, r * .75], ball, 9, 6), 'gloss' if berries else f'b{i % 4}', '#D8232F' if berries else BULB[i % 4], 180)
def swag(a, b, dip, n=14): t = np.linspace(0, 1, n); a, b = np.array(a, float), np.array(b, float); return a + (b - a) * t[:, None] - np.array([0, 1, 0]) * (np.sin(t * math.pi) * dip)[:, None]
def bow(x, y, z, s, c=RED, tails=True, ry=0):
    n0 = len(out); hi = mix(c, '#FFFFFF', .12)
    for k in (-1, 1):
        H(blend([egg((k * .16, .02, 0), (.13, .1, .06), 12, 8), egg((k * .24, .03, 0), (.07, .12, .065), 12, 8), egg((k * .05, 0, 0), (.08, .045, .05), 10, 6)], .024, 3, .3), 'gloss', c, 180)
        if tails: H(tube(curve([(0, 0, 0), (k * .07, -.13, .01), (k * .15, -.27, 0)], 7), [.03, .036, .044, .05, .054, .058, .06], 7), 'gloss', c, 180)
    H(egg((0, 0, .03), (.062, .068, .06), 10, 7), 'gloss', lambda P: np.tile(hi, (len(P), 1)), 180); since(n0, x=x, y=y, z=z, s=s, ry=ry)
def flake(x, y, z, r, c='#FFFFFF', w=.1, ry=0):
    n0 = len(out); g = 'snow' if c == '#FFFFFF' else 'gloss'
    for i in range(6):
        a = i * TAU / 6; d = np.array([math.sin(a), math.cos(a), 0]); stick(d * 0, d * r, r * w, c, g, 6)
        for q, L in ((.45, .34), (.72, .24)):
            for s in (-1, 1): e = np.array([math.sin(a + s * 1.0), math.cos(a + s * 1.0), 0]); stick(d * r * q, d * r * q + e * r * L, r * w * .8, c, g, 6)
    since(n0, x=x, y=y, z=z, ry=ry)
def star(x, y, z, r, c='#F6C044', ry=0, n=50, g='gloss'):
    V = []
    for zz, k in ((-.15, .9), (0, 1), (.15, .9), (.33, .5), (.38, 0)):
        for j in range(n): a = TAU * j / n; f = 5 * a / TAU % 1; q = r * (1 - .46 * (1 - abs(2 * f - 1) ** .9)); V.append((math.sin(a) * q * k, math.cos(a) * q * k, zz * r))
    o = add(np.array(V), grid(5, n, True) + [tuple(range(n))]); return H(move(o, x, y, z, ry=ry), g, c, 60)
def gift(x, z, s, c, rib, ry=0, y=0, dots=None):
    """a parcel: soft-edged paper, a lid, the ribbon crossing it and a bow"""
    n0 = len(out); rg = 'white' if LIGHT(rib) else 'gloss'; H(move(rbox(1, .82, 1, .05, .35), 0, .41, 0), 'matte', uneven(c, x)); H(move(rbox(1.1, .17, 1.1, .045, .5), 0, .86, 0), 'matte', c)
    for w, d in ((.19, 1.125), (1.125, .19)): H(move(rbox(w, .19, d, .02, .6), 0, .862, 0), rg, rib)
    for w, d in ((.19, 1.02), (1.02, .19)): H(move(rbox(w, .8, d, .015, .6), 0, .41, 0), rg, rib)
    if dots:
        for f in range(4):
            for i in range(3):
                for j in range(3):
                    a = -.34 + i * .34 + (.12 if j % 2 else 0); 
                    if abs(a) < .14 or abs(a) > .42: continue
                    o = egg((a, .16 + j * .24, .5), (.045, .045, .008), 8, 4); H(move(o, ry=f * math.pi / 2), 'matte', dots, 180)
    n1 = len(out)
    for k in (-1, 1):
        for q, l in ((.5, 1), (-.5, .82)):
            P = np.array([(k * (math.sin(t) * .34 * l), .95 + math.sin(t / 2) ** 2 * .02 + (1 - math.cos(2 * t)) * .11 * l, 0) for t in np.linspace(0, math.pi, 11)]); P[:, 1] = .95 + np.array([math.sin(t) * .2 * l * (1.4 if i > 5 else .5) for i, t in enumerate(np.linspace(0, math.pi, 11))])
            o = tube(P, .055, 6); V = pts(o); V[:, 2] *= 1.7; put(o, V); H(move(o, ry=q * k), rg, rib, 180)
    H(egg((0, .99, 0), (.085, .07, .085), 10, 6), rg, rib, 180); since(n0, x=x, y=y, z=z, s=s, ry=ry)
def snowpile(c, r, h, n=9, seed=0, c2=DRIFT): 
    return snowy([egg((c[0] + r[0] * math.cos(a), .02, c[1] + r[1] * math.sin(a)), (.2 * U(.8, 1.2), h * U(.8, 1.2), .2 * U(.8, 1.2)), 10, 6) for a in np.linspace(0, TAU, n + 1)[:-1]], .05, .3, c2, 4)

# ---- the roof ----
def tiles(s, T):
    turn = flip if s < 0 else (lambda o: o); kind = T.get('tiles', 'scallop')
    if kind == 'barrel':   # round tiles in rows running down the slope over a bed of flat ones, each lapping the next, an end cap to every row
        n = 11; o = turn(rbox(SL, .05, 2.9, .015, .4)); V = pts(o); put(o, slope(s, V[:, 0] + SL / 2, V[:, 1] + .075, V[:, 2] - .36)); H(o, 'matte', T['roof3'])
        for b in range(n):
            z = -1.72 + b * 2.72 / (n - 1); m = 8; L = (SL - .3) / m; w = U(.93, 1.07)
            for i in range(m):
                u0 = SL - .02 - i * L; V = []; k = 9
                for du, r in ((.0, .118), (.0, .128), (.035, .132), (L * .6, .121), (L + .02, .108)):
                    for j in range(k + 1): a = math.pi * j / k; V.append(slope(s, u0 - du, .085 + math.sin(a) * r, z - math.cos(a) * r * .92))
                f = grid(5, k + 1); o = add(np.array(V), f if s < 0 else [q[::-1] for q in f], up=True); c = shade(T['roof'], w * U(.9, 1.1)); H(o, 'gloss', lambda P, c=c: np.tile(c, (len(P), 1)), 50)
            e = egg((0, 0, 0), (.045, .128, .128), 14, 6); V = pts(e); H(turn(put_(e, slope(s, SL - .02 + V[:, 0], .09 + V[:, 1], z + V[:, 2]))), 'gloss', T['roof2'], 180)
        return
    for a in range(9):
        for b in range(9 + a % 2):
            u = SL - .2 - a * .375; z = -1.78 + (b + (0 if a % 2 else .5)) * .322
            if z > 1.12 or u < .45: continue
            col = T['roofs'][(a + b if T.get('mix') == 'check' else b if T.get('mix') == 'stripe' else a) % len(T['roofs'])]; c = lin(col) * U(.86, 1.1)
            if kind == 'shingle': t = turn(move(lbox(.44, .05, .3, .018), rx=U(-.05, .05), ry=U(-.05, .05))); r0 = .15
            else: t = turn(lathe([(0, .055), (.19, .045), (.27, -.01), (0, -.04)], 10)); r0 = .17
            V = rot(pts(t), rz=-.12); put(t, slope(s, V[:, 0] + u, V[:, 1] + .1, V[:, 2] + z)); m = slope(s, u, .1, z)
            H(t, 'matte', (lambda P, c=c: np.tile(c, (len(P), 1))) if kind == 'shingle' else (lambda P, c=c, m=m: c * (1.06 - .5 * np.clip((np.linalg.norm(P - m, axis=1) - .17) / .11, 0, 1))[:, None]), 60)
def put_(o, V): put(o, V); return o
def roof(T):
    for s in (-1, 1):
        turn = flip if s < 0 else (lambda o: o); o = turn(rbox(SL, .1, 3, .03, .45)); V = pts(o); put(o, slope(s, V[:, 0] + SL / 2, V[:, 1] + .02, V[:, 2] - .38)); H(o, 'matte', T['under']); tiles(s, T)
        # the front edge: scallops, points or a plain board
        n = 111; u = np.linspace(0, SL + .02, n); w = .305; d = (u % w) - w / 2; e = T.get('edge', 'scallop')
        low = -.09 - np.sqrt(np.maximum(0, (w / 2) ** 2 - d * d)) * .95 if e == 'scallop' else -.07 - (1 - np.abs(d) / (w / 2)) * .17 if e == 'point' else np.full(n, -.17); V = []
        for t, z in [(0, -.035), (0, 0), (.06, .06), (.5, .062), (.94, .06), (1, 0), (1, -.035)]: V.append(slope(s, u, .15 + (low - .15) * t, 1.1 + z))
        F = grid(7, n); H(add(np.concatenate(V), F if s < 0 else [f[::-1] for f in F], up=True), 'pale' if LIGHT(T['edgec']) else 'matte', T['edgec'], 60)
        # a string of lights along it
        P = slope(s, np.linspace(.1, SL - .05, 60), 0, 1.18); P[:, 1] -= .03 * np.abs(np.sin(np.linspace(0, 9 * math.pi, 60))); H(tube(P, .012, 4), 'matte', DARK, 180)
        for i in range(9): p = slope(s, .28 + i * (SL - .4) / 8.6, -.045, 1.21); H(egg(p, (.05, .064, .05), 10, 7), f"b{4 if T.get('warm') else (i + (s > 0)) % 4}", BULB[4 if T.get('warm') else (i + (s > 0)) % 4], 180)
        q = []
        for i in range(34): uu = SL * (i + .2) / 34; q.append(egg(slope(s, uu, .15 + U(0, .03), 1.03 + U(-.02, .04)), (.15 + U(0, .05), .1 + U(0, .035), .17), 12, 8))
        for i in range(12):
            uu = .25 + i * (SL - .3) / 12 + U(0, .12); L = [.1, .2, .14, .26, .1, .18][(i * 5 + (s > 0)) % 6] * (.5 if uu > 1.9 else 1); p = slope(s, uu, .1, 1.17)
            for t in np.linspace(0, 1, 5): q.append(egg(p - [0, L * t, 0], (.066 - .034 * t, .07, .055 - .025 * t), 10, 6))
        ph = T.get('seed', 0)
        for a, z in enumerate(np.linspace(-1.75, 1, 15)):
            e = .55 + .6 * abs(math.sin(a * 1.37 + s + ph)) + (.35 if (a + ph) % 5 == 1 else 0)
            for uu in np.arange(0, e, .17): q.append(egg(slope(s, uu + U(-.03, .03), .13, z + (U(-.05, .03) if a in (0, 14) else 0)), (.21, .085 + U(-.008, .012), .17), 10, 6))
            q.append(egg(slope(s, e, .13, z), (.19, .1, .15), 10, 6))
        for z in np.linspace(-1.8, 1.0, 17): q.append(egg(slope(s, SL - .02 + U(-.03, .03), .13, z), (.17, .1 + U(0, .02), .2), 10, 6))
        for i in range(10):
            z = -1.7 + i * .29 + U(-.05, .05); L = U(.1, .34); p = slope(s, SL + .07, .06, z)
            for t in np.linspace(0, 1, 5): q.append(egg(p - [0, L * t, 0], (.052 - .024 * t, .06, .052 - .024 * t), 8, 6))
        snowy(q, .045, .2)
    snowy([egg((0, WH + RISE + .13, z), (.27, .135 + U(0, .02), .27), 12, 8) for z in np.linspace(-1.7, 1.0, 26)] + [egg((0, WH + RISE + .02 - t, 1.15), (.12 - .1 * t, .1, .07), 10, 6) for t in (0, .1, .2, .3)])
    if T.get('top') == 'flake': flake(0, 5.36, 1.02, .36, '#FFFFFF', .12); H(egg((0, 5.36, 1.04), .07, 10, 8), 'gloss', '#8CC6EC', 180)
    else: star(0, 5.33, 1.02, .33)
    snowy([egg((x, 5.08 + y, 1), (.11, .07, .1), 10, 6) for x, y in ((-.1, 0), (.1, 0), (0, .03))], .035, .4, sm=3)
def chimney(x=1.3, cols=('#C98F76', '#D8A58B', '#B97F68'), base='#EBD3BC'):
    C = (x, 4.72, -.75); H(move(rbox(.6, 1.2, .6, .05, .3), *C), 'matte', base)
    for f in (0, 1, 3):
        for i in range(5):
            for j in range(3):
                q = (-.17 if i % 2 else -.05) + j * .27 - .12
                if abs(q) < .22: H(move(move(lbox(.24, .13, .05), q, 0, .31), 0, 0, 0, ry=f * math.pi / 2), 'matte', cols[(i + j + f) % 3]); move(out[-1], C[0], C[1] - .3 + i * .19, C[2])
    H(move(rbox(.74, .14, .74, .05, .5), C[0], C[1] + .6, C[2]), 'matte', shade_hex(base, .9))
    snowy([egg((C[0] + x, C[1] + .7, C[2] + z), (.2, .1, .2), 10, 6) for x in (-.24, 0, .24) for z in (-.24, 0, .24)] + [egg((C[0] + x, C[1] + .62 - t, C[2] + .37), (.055, .08, .05), 8, 6) for x, h in ((-.26, .2), (-.04, .1), (.2, .28)) for t in np.arange(0, h, .06)], .04, .35, sm=4)
def shade_hex(c, k): return '#' + ''.join(f'{min(255, int(int(c[i:i + 2], 16) * k)):02X}' for i in (1, 3, 5))

# ---- the house ----
def shell(T, counter=True):
    H(move(rbox(5.6, .16, 3, .05, .3), 0, .08, -.35), 'matte', grain('#8F5A34', '#B07A4C', 21, 0, 2))
    out.append(move(wall(T, 5, WH, seed=1), 0, 0, -1.5)); fr = T['frame']
    for s in (-1, 1):
        out.append(move(wall(T, 2.14, WH, seed=3 + s), s * 2.43, 0, -.45, ry=s * math.pi / 2)); X, Y, Z = s * 2.53, 1.62, -.45
        for h, y, z in ((1.1, 0, -.42), (1.1, 0, .42), (.12, .52, 0), (.12, -.52, 0)): H(move(rbox(.1, h, .12 if h > .5 else .92, .035, .5), X, Y + y, Z + z), 'matte', fr)
        H(move(rbox(.04, 1, .8, .01, .3), X - s * .01, Y, Z), 'glass', '#FFE9B8'); bars = [(0, .05, .8)] if not T.get('shoji') else [(-.25, .035, .8), (0, .035, .8), (.25, .035, .8)]
        for y, h, w in bars: H(move(lbox(.05, h, w, .012), X + s * .02, Y + y, Z), 'matte', T.get('bar', DARK))
        for z in ((0,) if not T.get('shoji') else (-.2, 0, .2)): H(move(lbox(.05, 1, .05 if not T.get('shoji') else .03, .012), X + s * .02, Y, Z + z), 'matte', T.get('bar', DARK))
        snowy([egg((X + s * .06, Y - .56 - U(0, .03), Z + z), (.11, .07, .14), 10, 6) for z in np.linspace(-.46, .46, 7)] + [egg((X + s * .08, Y - .66 - U(0, .07), Z + z), (.05, .11, .06), 8, 6) for z in (-.38, -.1, .3)], .035, .35, sm=4)
        for z in (-1.42, .52): H(move(rbox(.17, WH, .14, .03, .6), s * 2.48, WH / 2, z), 'white' if LIGHT(T['trim']) else 'matte', T['trim'])   # corner posts of the side wall, clear of its inner face
    for z in (.62, -1.5): out.append(move(wall(T, 5, RISE, True, seed=int(z * 9) + 20), 0, WH, z))
    # the round window's rim and the wreath on it; the drawing in it is the page's
    H(ring((0, 4.12, .72), .44, .05, 36), 'white' if LIGHT(T['trim']) else 'matte', T['trim'], 180)
    n0 = len(out); garland(np.array([[.52 * math.cos(a), 4.12 + .52 * math.sin(a), .73] for a in np.linspace(0, TAU, 40)]), .07, 62, .36, .11, berries=True, ball=.036); bow(0, 3.63, .84, .85, T.get('bow', RED))
    for s in (-1, 1): (flake(s * 1.0, 3.82, .72, .17, T.get('orn', '#FFFFFF')) if T.get('gorn', 'flake') == 'flake' else star(s * 1.0, 3.8, .71, .15, T.get('orn', GOLD)))
    roof(T)
    if T.get('chimney'): chimney(*T['chimney'])
    for s in (-1, 1):
        y = np.linspace(.1, WH, 40); out.append(candy(np.stack([np.full(40, s * 2.43), y, np.full(40, .74)], -1), .13, turns=6.2, k=16, seg_red=T.get('candy', '#C81F30')))
        snowy([egg((s * 2.43 + .17 * math.cos(a), .2, .76 + .17 * math.sin(a)), (.14, .11, .14), 10, 6) for a in np.linspace(0, TAU, 9)[:-1]], .04, .35, sm=4)
    if counter:
        n = out.append(move(boards(4.74, .86, T.get('cw', .29), T['front'], .02, .25, rows=4, seed=9), 0, .07, .44)); H(move(rbox(4.92, .1, .7, .04, (.35, .1, .045)), 0, .96, .46), 'matte', grain())
        H(move(rbox(4.78, .08, .05, .02, .5), 0, .14, .7), 'matte', T['trim'])
        for i in range(3): garland(swag((-2.3 + i * 1.533, .9, .75), (-2.3 + (i + 1) * 1.533, .9, .75), .07, 14), .036, 75, .3, .07, ball=.03)   # clear of the name plates under it
def ground(hx=2.8, z0=-1.9, z1=1.12, ex=4.9, ez=3.1, cz=.1, lo=(2.2, .4), nx=44, nz=28, top=.2, fall=.3):
    """the snow it stands in: drifted against the house, thinning out into the page's ground"""
    X, Z = np.meshgrid(np.linspace(-ex - .3, ex + .3, nx), np.linspace(cz - ez - .1, cz + ez + .2, nz)); e = np.maximum(np.maximum(np.abs(X) - hx, np.maximum(Z - z1, z0 - Z)), 0); edge = np.clip(1.25 - np.sqrt((X / ex) ** 2 + ((Z - cz) / ez) ** 2) * 1.25, 0, 1)
    Y = (np.where((np.abs(X) < lo[0]) & (Z < lo[1]), .06, top) * np.exp(-(e / fall) ** 2) * (.9 + .1 * np.sin(X * 3.1 + Z)) + .03 + .022 * np.sin(X * 1.9 + 1) * np.sin(Z * 2.3)) * np.minimum(1, edge * 5) - .012 * (edge < .02)
    H(add(np.stack([X.ravel(), Y.ravel(), Z.ravel()], -1), [f[::-1] for f in grid(nz, nx)], up=True), 'snow', DRIFT, 180)
def fir():
    """as in santy-sprinkle.py"""
    def T_(o, g, c, sm=180): tree.append(finish(o, g, c, sm))
    T_(lathe([(.19, 0), (.17, .3), (.15, .6)], 10), 'matte', '#5A3322'); r1 = random.Random(5)
    for i, (r, y, h) in enumerate(((1, .42, 1.02), (.8, 1.05, .95), (.58, 1.66, .85), (.36, 2.2, .66))):
        c0, c1 = lin('#3A6130'), lin('#5F9147'); lob = 9 - i
        T_(lathe([(.05, y + .16), (r * .8, y + .06), (r, y), (r * .97, y + .06), (r * .72, y + h * .34), (r * .4, y + h * .68), (.03, y + h)], lob * 5, lambda k, a, lob=lob, i=i: 1 + (.09 * abs(math.cos(lob * a / 2 + i)) - .04) * (1 if k in (1, 2, 3) else .4)), 'matte', lambda P, y=y, h=h: c0 + (c1 - c0) * np.clip(1 - (P[:, 1] - y) / h, 0, 1)[:, None]); q = []
        for j in range(7): a = j / 7 * TAU + i; q += [egg((math.cos(a) * r * k * .92, y + h * (1 - k) * .98 + .03, math.sin(a) * r * k * .92), (.17 * r + .05, .07, .17 * r + .05), 8, 6) for k in ((.28, .5, .66) if j % 2 else (.28, .45))]
        T_(blend(q, .06, 4, .3), 'snow', SNOW)
        for j in range(5 - i): a = j / (5 - i) * TAU + i * .7 + .4; T_(egg((math.cos(a) * r * .98, y + .06, math.sin(a) * r * .98), .078, 10, 8), f'b{(i + j) % 4}', BULB[(i + j) % 4])
    V, n = [], 50
    for z, k in ((-.05, .8), (0, 1), (.05, .8), (.09, 0)):
        for j in range(n): a = TAU * j / n; f = 5 * a / TAU % 1; r = .26 * (1 - .5 * (1 - abs(2 * f - 1) ** .9)); V.append((math.sin(a) * r * k, 3.0 + math.cos(a) * r * k, z))
    T_(add(np.array(V), grid(4, n, True) + [tuple(range(n))]), 'gloss', '#F6C044', 60)
