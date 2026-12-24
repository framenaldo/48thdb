#!/usr/bin/env python3
"""The people in the 3D plans (lib/three/people-2.bin): plain figures modelled here from smooth solids, nobody in particular.
Each is drawn as a distance field a part at a time (skin, top, bottoms, shoes, hair, thing in the hand), meshed and thinned.
  pip install numpy scikit-image scipy pyfqmr;  python3 scripts/make-people.py lib/three/people-2.bin lib/three/people-near-2.bin
File: uint32 count, then for each figure: uint32 vertices, uint32 triangles, int16 xyz (metres * S),
int8 normal x3 + uint8 (part + 8 * how open the spot is, 0-15), uint16 index."""
import sys, struct, numpy as np
from skimage.measure import marching_cubes
import pyfqmr
H = .0075; S = 12000   # grid step in metres; positions are stored as metres * S
SKIN, TOP, BOT, SHOE, HAIR, THING = range(6)
xs = np.arange(-.48, .48, H); ys = np.arange(-.03, 2.0, H); zs = np.arange(-.62, .34, H)
X, Y, Z = np.meshgrid(xs, ys, zs, indexing='ij', sparse=False); X = X.astype('f4'); Y = Y.astype('f4'); Z = Z.astype('f4')

def cone(a, b, r0, r1):
    a = np.array(a, 'f4'); b = np.array(b, 'f4'); d = b - a; t = np.clip(((X - a[0]) * d[0] + (Y - a[1]) * d[1] + (Z - a[2]) * d[2]) / (d @ d), 0, 1)
    return np.sqrt((X - a[0] - t * d[0]) ** 2 + (Y - a[1] - t * d[1]) ** 2 + (Z - a[2] - t * d[2]) ** 2) - (r0 + (r1 - r0) * t)
def egg(c, r):
    q = np.sqrt(((X - c[0]) / r[0]) ** 2 + ((Y - c[1]) / r[1]) ** 2 + ((Z - c[2]) / r[2]) ** 2); return (q - 1) * min(r)
def box(c, h, r, ry=0, rx=0):
    x, y, z = X - c[0], Y - c[1], Z - c[2]
    if ry: s, k = np.sin(ry), np.cos(ry); x, z = x * k - z * s, x * s + z * k
    if rx: s, k = np.sin(rx), np.cos(rx); y, z = y * k + z * s, -y * s + z * k
    q = [np.abs(x) - h[0] + r, np.abs(y) - h[1] + r, np.abs(z) - h[2] + r]
    return np.sqrt(sum(np.maximum(a, 0) ** 2 for a in q)) + np.minimum(np.maximum(np.maximum(q[0], q[1]), q[2]), 0) - r
def tube(P, n=2.3):   # a body by its cross sections: (height, half width, half depth, how far back)
    P = np.array(P, 'f4'); y = np.clip(Y, P[0, 0], P[-1, 0]); w, d, o = (np.interp(y, P[:, 0], P[:, i]) for i in (1, 2, 3))
    q = (np.abs(X / w) ** n + np.abs((Z - o) / d) ** n) ** (1 / n); return np.maximum((q - 1) * np.minimum(w, d), np.maximum(P[0, 0] - Y, Y - P[-1, 0])).astype('f4')
def u(k, *a):   # joined smoothly
    o = a[0]
    for b in a[1:]: h = np.clip(.5 + .5 * (b - o) / k, 0, 1); o = b + (o - b) * h - k * h * (1 - h)
    return o
def cut(a, b, k=.006): return -u(k, -a, b)
def folds(seed, amp, fy=26, fx=17):
    r = np.random.RandomState(seed); o = 0
    for _ in range(5): p = r.rand(3) * 6; s = r.uniform(.6, 1.5, 3); o = o + np.sin(X * fx * s[0] + p[0] + 2.2 * np.sin(Y * 5 * s[1] + p[2])) * np.sin(Y * fy * s[1] + Z * fx * s[2] + p[1])
    return (o * amp / 2.2).astype('f4')

def legs(kind, w=.098):
    f = folds(7, .0035); z = lambda s: .012 * s
    if kind == 'skirt':
        b = tube([(.50, .235, .195, .0), (.62, .215, .178, 0), (.84, .182, .142, 0), (.96, .152, .118, 0), (1.05, .138, .104, 0)], 2.05) + (np.sin(np.arctan2(Z, X) * 15) * .010 * np.clip((1.0 - Y) / .5, 0, 1)).astype('f4')
        skin = u(.02, *[cone((s * .078, .62, 0), (s * .082, .40, .008), .062, .053) for s in (-1, 1)]); skin = np.minimum(skin, np.minimum(*[u(.02, cone((s * .082, .42, .01), (s * .085, .31, .014), .052, .054), cone((s * .085, .31, .014), (s * .088, .1, .02), .053, .034)) for s in (-1, 1)])); return b, skin
    e = {'jeans':(.071, .060), 'wide':(.092, .098), 'slim':(.063, .046)}[kind]
    L = [u(.03, cone((s * .083, .90, .005), (s * w, .50, -.008 + z(s)), .094, e[0]), cone((s * w, .50, -.008 + z(s)), (s * w * 1.06, .075, .016 + z(s)), e[0], e[1])) for s in (-1, 1)]
    amp = np.clip(1.6 - np.abs(Y - .12) * 6, .55, 1.6) * np.clip((.86 - Y) * 8, 0, 1); o = u(.022, *L, egg((0, .92, .012), (.146, .105, .104))) + f * amp; o = np.maximum(o, .022 - Y); return o, None
def shoes(w=.1):
    o = np.minimum(*[u(.02, egg((s * w * 1.06, .045, -.085), (.047, .05, .085)), egg((s * w * 1.06, .06, .02), (.043, .062, .062)), box((s * w * 1.06, .018, -.04), (.046, .018, .128), .016)) for s in (-1, 1)]); return np.maximum(o, -Y)
def head(fem):
    f = 1 if fem else 0
    h = u(.03, egg((0, 1.628, .002), (.074, .094, .092)), egg((0, 1.572, -.026), (.055 - .004 * f, .062, .062)), cone((0, 1.44, .018), (0, 1.56, .008), .052 - .006 * f, .048 - .006 * f)); h = u(.012, h, egg((0, 1.588, -.092), (.011, .02, .014)), *[egg((s * .076, 1.597, .004), (.011, .027, .018)) for s in (-1, 1)]); return h
def torso(fem, hem=.86, loose=1.):
    a = .94 if fem else 1.; l = loose
    b = tube([(hem, .172 * l * a, .122 * l, .006), (1.02, .158 * l * a, .115 * l, .0), (1.16, .165 * l * a, .118 * l, -.004), (1.27, .176 * a, .128, -.008), (1.355, .180 * a, .115, .004), (1.41, .150 * a, .095, .012), (1.452, .098 * a, .074, .016), (1.485, .066, .06, .016)]); return b + folds(3 + f_seed, .0045, 13, 13) * np.clip((1.38 - Y) * 5, 0, 1)
f_seed = 0
SH = lambda fem: .146 if fem else .160
def arm(s, el, ha, fem, sleeve=.55, r=1.):   # shoulder to elbow to hand: skin and its sleeve
    k = .88 if fem else 1.; a = np.array((s * SH(fem), 1.375, .01)); el = np.array(el); ha = np.array(ha); d = (ha - el) / np.linalg.norm(ha - el)
    sk = u(.018, cone(a, el, .049 * k, .038 * k), cone(el, el + (ha - el) * .4, .039 * k, .039 * k), cone(el + (ha - el) * .4, ha, .038 * k, .026 * k)); c = ha + d * .045; sk = u(.016, sk, cone(ha, c, .027 * k, .032 * k), cone(c, c + d * .05, .028 * k, .018 * k))
    e = a + (el - a) * min(sleeve, 1); sl = cone(a, e, .062 * k * r, .062 * k * r)
    if sleeve > 1: q = el + (ha - el) * (sleeve - 1); sl = u(.02, sl, cone(el, q, .06 * k * r, .046 * k * r))
    return sk, sl + folds(11, .003, 30, 24)
def hair(kind):
    cap = egg((0, 1.642, .016), (.09, .096, .104)); face = egg((0, 1.572, -.095), (.066, .088, .085)); cap = cut(np.maximum(cap, -(Y - 1.565 - np.clip(-Z, -.02, .2) * .9)), face, .012)
    st = (np.sin(np.arctan2(X, Z + .001) * 26 + Y * 14) * .0022).astype('f4')
    if kind == 'short': return u(.012, cap, egg((0, 1.70, -.045), (.066, .032, .052))) + st
    if kind == 'long': b = tube([(1.17, .052, .024, .108), (1.27, .096, .034, .112), (1.42, .112, .046, .086), (1.52, .098, .064, .048), (1.62, .092, .092, .02)], 2.2); return u(.02, cap, cut(b, egg((0, 1.56, -.085), (.075, .13, .09)), .01)) + st * 1.6
    if kind == 'bob': b = tube([(1.475, .092, .07, .03), (1.53, .101, .088, .022), (1.62, .094, .098, .016)], 2.2); return u(.02, cap, cut(b, egg((0, 1.55, -.09), (.072, .12, .09)), .01)) + st * 1.4
    if kind == 'tail': return u(.014, cap, cone((0, 1.685, .098), (0, 1.62, .148), .03, .038), cone((0, 1.62, .148), (0, 1.36, .128), .037, .014)) + st * 1.3
    if kind == 'cap': return u(.01, cap, box((0, 1.677, -.112), (.066, .008, .07), .007))

def man_phone():
    b, _ = legs('jeans'); L = [arm(s, (s * .235, 1.17, -.135), (s * .062, 1.45, -.33), 0, .62, 1.05) for s in (-1, 1)]
    return { SKIN:u(.008, head(0), L[0][0], L[1][0]), TOP:u(.045, torso(0, .84, 1.06), L[0][1], L[1][1]), BOT:b, SHOE:shoes(), HAIR:hair('short'), THING:box((0, 1.545, -.375), (.082, .04, .006), .005) }
def woman_stick():
    b, k = legs('skirt'); a = arm(-1, (-.225, 1.15, .03), (-.185, .935, -.10), 1, .5); c = arm(1, (.262, 1.21, -.11), (.225, 1.46, -.19), 1, .5)
    st = cone((.222, 1.50, -.205), (.214, 1.60, -.235), .013, .013); return { SKIN:np.minimum(u(.008, head(1), a[0], c[0]), k), TOP:u(.04, torso(1, .93, .98), a[1], c[1]), BOT:b, SHOE:shoes(.082), HAIR:hair('long'), THING:u(.004, st, cone((.213, 1.615, -.24), (.203, 1.75, -.28), .021, .021)) }
def woman_bag():
    b, _ = legs('wide', .092); a = arm(-1, (-.222, 1.15, .035), (-.205, .925, -.055), 1, 1.75, 1.12); c = arm(1, (.222, 1.15, .02), (.125, 1.06, -.185), 1, 1.75, 1.12)
    return { SKIN:u(.008, head(1), a[0], c[0]), TOP:u(.04, torso(1, .85, 1.1), a[1], c[1]), BOT:b, SHOE:shoes(.092), HAIR:hair('bob'), THING:np.minimum(box((-.235, .83, .045), (.035, .15, .16), .025), np.minimum(cone((-.2, 1.44, .03), (-.235, .96, .11), .010, .010), cone((-.2, 1.44, -.005), (-.235, .96, -.03), .010, .010))) }
def man_stand():
    b, _ = legs('slim'); a = arm(-1, (-.238, 1.13, .035), (-.225, .89, -.045), 0, .6, 1.08); c = arm(1, (.238, 1.13, .035), (.225, .89, -.045), 0, .6, 1.08)
    return { SKIN:u(.008, head(0), a[0], c[0]), TOP:u(.045, torso(0, .83, 1.06), a[1], c[1]), BOT:b, SHOE:shoes(), HAIR:hair('short'), THING:u(.03, box((0, 1.17, .185), (.135, .2, .072), .05), box((0, 1.1, .245), (.1, .1, .03), .025)) }
def woman_tail():
    b, _ = legs('jeans', .088); a = arm(-1, (-.232, 1.16, -.04), (-.05, 1.23, -.25), 1, .5); c = arm(1, (.232, 1.16, -.04), (.05, 1.25, -.26), 1, .5)
    return { SKIN:u(.008, head(1), a[0], c[0]), TOP:u(.04, torso(1, .9, 1.02), a[1], c[1]), BOT:b, SHOE:shoes(.09), HAIR:hair('tail') }
def camera():
    b, _ = legs('jeans'); a = arm(-1, (-.225, 1.21, -.13), (-.045, 1.49, -.30), 0, 1.7, 1.12); c = arm(1, (.225, 1.24, -.11), (.085, 1.545, -.20), 0, 1.7, 1.12)
    cam = u(.006, box((0, 1.60, -.175), (.073, .05, .04), .014), box((0, 1.655, -.165), (.03, .018, .035), .01), cone((0, 1.592, -.21), (0, 1.592, -.33), .042, .042), cone((0, 1.592, -.33), (0, 1.592, -.44), .046, .053)); bag = u(.03, box((0, 1.17, .19), (.145, .21, .08), .05), box((0, 1.1, .26), (.11, .11, .03), .025))
    return { SKIN:u(.008, head(0), a[0], c[0]), TOP:u(.045, torso(0, .84, 1.05), a[1], c[1]), BOT:b, SHOE:shoes(), HAIR:hair('cap'), THING:np.minimum(cam, bag) }
def operator():   # behind a tripod: a hand on the lens, a hand on the camera (the tripod and the camera are drawn in halls.js)
    b, _ = legs('jeans'); a = arm(-1, (-.235, 1.25, -.17), (-.075, 1.50, -.37), 0, .62, 1.06); c = arm(1, (.235, 1.27, -.12), (.115, 1.52, -.25), 0, .62, 1.06)
    return { SKIN:u(.008, head(0), a[0], c[0]), TOP:u(.045, torso(0, .84, 1.06), a[1], c[1]), BOT:b, SHOE:shoes(), HAIR:hair('short') }

LOW = .80   # sitting on the floor: how far the upper half comes down
def upper(f):   # what is modelled standing, brought down to the floor
    global Y
    Y0 = Y; Y = Y0 + LOW
    try: return f()
    finally: Y = Y0
def crossed(r=1.):   # legs crossed on the floor: trousers, and a shoe tucked under each knee
    L = [u(.03, cone((s * .085, .125, .015), (s * .305, .135, -.265), .094 * r, .066 * r), cone((s * .305, .135, -.265), (-s * .085, .072 + (.03 if s > 0 else 0), -.335 - (.05 if s > 0 else 0)), .064 * r, .046 * r)) for s in (-1, 1)]
    b = u(.035, *L, egg((0, .115, .03), (.168 * r, .115, .125))) + folds(7, .0035); b = np.maximum(b, .006 - Y)
    return b, np.maximum(np.minimum(*[u(.02, egg((-s * .165, .055 + (.03 if s > 0 else 0), -.335 - (.05 if s > 0 else 0)), (.095, .044, .048)), egg((-s * .215, .06 + (.03 if s > 0 else 0), -.35 - (.05 if s > 0 else 0)), (.05, .042, .045))) for s in (-1, 1)]), -Y)
def man_sit():
    b, sh = crossed(); up = upper(lambda: ([arm(s, (s * .245, 1.12, -.03), (s * .10, .99, -.235), 0, .6, 1.06) for s in (-1, 1)], head(0), torso(0, .84, 1.06), hair('short'))); L, h, t, r = up
    return { SKIN:u(.008, h, L[0][0], L[1][0]), TOP:u(.045, t, L[0][1], L[1][1]), BOT:b, SHOE:sh, HAIR:r }
def woman_sit():
    b, sh = crossed(.92)
    def f():
        a = arm(-1, (-.23, 1.12, -.02), (-.09, .99, -.22), 1, 1.7, 1.08); c = arm(1, (.255, 1.19, -.12), (.215, 1.43, -.2), 1, 1.7, 1.08); st = cone((.212, 1.47, -.215), (.204, 1.57, -.245), .013, .013)
        return a, c, head(1), torso(1, .86, 1.06), hair('long'), u(.004, st, cone((.203, 1.585, -.25), (.193, 1.72, -.29), .021, .021))
    a, c, h, t, r, st = upper(f); return { SKIN:u(.008, h, a[0], c[0]), TOP:u(.04, t, a[1], c[1]), BOT:b, SHOE:sh, HAIR:r, THING:st }
def woman_sit2():
    b, sh = crossed(.92); L, h, t, r = upper(lambda: ([arm(s, (s * .235, 1.12, -.04), (s * .045, 1.0, -.25), 1, .5) for s in (-1, 1)], head(1), torso(1, .86, 1.04), hair('bob')))
    return { SKIN:u(.008, h, L[0][0], L[1][0]), TOP:u(.04, t, L[0][1], L[1][1]), BOT:b, SHOE:sh, HAIR:r }

SHARE = { SKIN:.24, TOP:.27, BOT:.2, SHOE:.12, HAIR:.13, THING:.12 }
def mesh(P, big=False):
    from scipy.ndimage import map_coordinates as mc, gaussian_filter as gf
    hem = float(Y[P[TOP] < 0].min()); P[TOP] = u(.012, P[TOP], np.maximum(P[BOT] - .009, hem + .012 - Y)) if hem > .3 else P[TOP]; ALL = np.min(list(P.values()), 0)   # the shirt goes over what is under it
    out = [([], [], [], []) for _ in LODS]; n0 = [0 for _ in LODS]
    for part, f in P.items():
        v, t, *_ = marching_cubes(f.astype('f4'), 0); o = np.min([g for q, g in P.items() if q != part], 0); iv = np.clip(np.round(v).astype(int), 0, np.array(f.shape) - 1); deep = o[iv[:, 0], iv[:, 1], iv[:, 2]] < -.013; t = t[~deep[t].all(1)]   # nothing kept that is buried in another part
        used = np.unique(t); m = np.zeros(len(v), int); m[used] = np.arange(len(used)); v = v[used].astype('f4'); t = m[t]
        g = [gf(a, 1.1) for a in np.gradient(f)]
        for L, lod in enumerate(LODS):
            q = pyfqmr.Simplify(); q.setMesh(v.astype('f8'), t); q.simplify_mesh(target_count=max(24, int(lod * SHARE[part] * (2 if big and part == THING else 1))), aggressiveness=7, preserve_border=False, verbose=False, max_iterations=300); w, s, _ = q.getMesh(); w = w.astype('f4'); s = s.astype(int)
            n = np.stack([mc(a, w.T, order=1, mode='nearest') for a in g], 1); n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-9   # the field itself gives the normals
            a, b, c = w[s[:, 0]], w[s[:, 1]], w[s[:, 2]]; flip = (np.cross(b - a, c - a) * (n[s[:, 0]] + n[s[:, 1]] + n[s[:, 2]])).sum(1) < 0; s[flip] = s[flip][:, [0, 2, 1]]
            ao = np.mean([np.clip(mc(ALL, (w + n * (d / H)).T, order=1, mode='nearest') / d, 0, 1) for d in (.03, .07, .13)], 0)   # and how closed in a spot is
            for l, x in zip(out[L], (w * H + [xs[0], ys[0], zs[0]], n, part + 8 * np.round(ao * 15).astype(int), s + n0[L])): l.append(x)
            n0[L] += len(w)
    return [tuple(np.concatenate(x) for x in o) for o in out]
LODS = (1250, 5200)   # from above, and near a pair of eyes
FIGS = [man_phone, woman_stick, woman_bag, man_stand, woman_tail, camera, operator, man_sit, woman_sit, woman_sit2]
def make(i):
    global f_seed
    f_seed = i; return mesh(FIGS[i](), i == 5)
if __name__ == '__main__':
    from multiprocessing import Pool
    with Pool(3) as pool: made = pool.map(make, range(len(FIGS)))
    for L, path in enumerate(sys.argv[1:3]):
        out = b''
        for f, m in zip(FIGS, made):
            v, n, q, t = m[L]; print(f.__name__, len(v), len(t)); a = np.zeros((len(v), 4), 'u1'); a[:, :3] = np.round(n * 127).astype('i1').view('u1'); a[:, 3] = q
            out += struct.pack('<II', len(v), len(t)) + np.round(v * S).astype('<i2').tobytes() + b'\0' * (len(v) * 6 % 4) + a.tobytes() + t.astype('<u2').tobytes() + b'\0' * (len(t) * 6 % 4)
        open(path, 'wb').write(struct.pack('<I', len(FIGS)) + out); print(path, len(out))
