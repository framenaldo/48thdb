"""The cats' room as pixel art: python3 scripts/catroom/pixel.py <folder with layers.npz> <out folder>
Takes what scripts/blender/cat-room.py wrote with 'pixel' (which thing, how far, the plain colour, the light by day and by night) and puts it together:
each colour in a few flat tones, a little dither where two tones meet, a dark line of the thing's own colour round it, and grass drawn by hand of dice."""
import sys, json, os, colorsys, random
import numpy as np
from PIL import Image, ImageFilter
src, out = sys.argv[1], sys.argv[2]; D = np.load(os.path.join(src, 'layers.npz')); ID, Z, C = D['id'], D['z'], D['col']; H, W = ID.shape; rnd = random.Random(48)
soft, glow, ground, sky, lamp, neon = (set(D[k].tolist()) if k in D else set() for k in ('soft', 'glow', 'ground', 'sky', 'lamp', 'neon')); KIND = str(D['kind']); BAY = np.array([[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]) / 16 - .47
is_ = lambda s: np.isin(ID, list(s)); GND, SKYM = is_(ground), is_(sky)
def tone(c, k):   # k: -3 deep shade .. 2 bright; a shade leans to plum, a light to cream
    h, s, v = colorsys.rgb_to_hsv(*c); t = np.array(c)
    if k < 0: a = {-1: .17, -2: .34, -3: .5}[k]; return t * (1 - a) + np.array([.36, .16, .34]) * a * (.55 + .45 * v)
    if k > 0: a = {1: .28, 2: .55}[k]; return t * (1 - a) + np.array([1, .97, .88]) * a
    return t
def paint(night):
    L = D['night' if night else 'day']; ref = np.median(L[~SKYM]); q = L / ref; bay = np.tile(BAY, (H // 4, W // 4)); lv = np.zeros((H, W), int)
    q2 = q + bay * .1; edges = [.34, .56, .84, 1.24, 1.75] if not night else [.4, .66, .95, 1.5, 2.6]
    for i, e in enumerate(edges): lv[q2 > e] = i - 2
    lv[q2 <= edges[0]] = -3; lv = np.clip(lv, -3, 2); lv[is_(glow)] = 0
    if night: b0 = np.array(Image.fromarray(np.clip(q * 60, 0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(13))) / 60.
    # the wall and the panels keep to two quiet tones, with no light spots: the cats are what is looked at
    wall = np.any([np.abs(C - w).sum(-1) < .05 for w in D['wall']], 0); pan = ((C.min(-1) > .93) | np.any([np.abs(C - w).sum(-1) < .03 for w in D['pan']], 0)) & (Z > (np.median(Z[wall]) if wall.any() else 1e9) - .35)
    lv[wall | pan] = np.where(q[wall | pan] > (.6 if not night else .8), 0, -1) if not night else np.where((b0 + bay * .16)[wall | pan] > 1.0, 0, -1)
    fl = is_(set(D['floor'].tolist())); lv[fl] = np.clip(lv[fl], -2, 1 if night else 0)   # tiles and mats have lines enough of their own
    # one lonely dot of another tone is noise: it takes its neighbours'
    for _ in range(2):
        up, dn, lf, rt = np.roll(lv, 1, 0), np.roll(lv, -1, 0), np.roll(lv, 1, 1), np.roll(lv, -1, 1); al = (up == dn) & (lf == rt) & (up == lf) & (lv != up); lv[al] = up[al]
    P = np.zeros((H, W, 3)); key = np.round(C * 255).astype(int)
    for c in {tuple(x) for x in key.reshape(-1, 3)}:
        m = (key == c).all(-1)
        for k in range(-3, 3): mm = m & (lv == k); P[mm] = tone(tuple(v / 255 for v in c), k)
    # lines: where one thing ends and another begins, on the nearer one
    E = np.zeros((H, W), int); so = is_(soft) | SKYM
    for dy, dx in ((0, 1), (1, 0), (0, -1), (-1, 0)):
        N, NZ, NS = np.roll(ID, (dy, dx), (0, 1)), np.roll(Z, (dy, dx), (0, 1)), np.roll(so, (dy, dx), (0, 1)); d = (N != ID) & ~so; near = d & (Z < NZ - .012); flat = d & ~near & (np.abs(Z - NZ) <= .012)
        E[near & (NZ - Z > .1)] = 2; E[near & (E < 1)] = 1
        if (dy, dx) in ((0, 1), (1, 0)): E[flat & (E < 1)] = 1
    E[0, :] = E[-1, :] = 0; E[:, 0] = E[:, -1] = 0; E[is_(lamp)] = np.minimum(E[is_(lamp)], 1)
    ink = np.array([.17, .1, .19]); P[E == 1] = P[E == 1] * .8 + ink * .2 * .9; P[E == 2] = P[E == 2] * .42 + ink * .58
    def dark():   # the night sky, its stars; in space at any hour
        for k in sky:
            m = ID == k; ys = np.where(m)[0]; y0, y1 = ys.min(), ys.max(); t = (np.arange(H)[:, None] - y0) / max(1, y1 - y0) + bay * .16; b = np.clip((t * 5).astype(int), 0, 4); cols = np.array([[.1, .11, .29], [.13, .14, .34], [.17, .18, .4], [.22, .22, .45], [.29, .26, .5]]); P[m] = cols[b][m]
            pts = [(y, x) for y, x in zip(*np.where(m)) if y < y0 + (y1 - y0) * .75]; r = random.Random(7)
            for y, x in r.sample(pts, max(6, len(pts) // 420)):
                P[y, x] = (1, .96, .78)
                if r.random() < .22:
                    for a, b2 in ((0, 1), (1, 0), (0, -1), (-1, 0)):
                        if 0 <= y + a < H and 0 <= x + b2 < W and m[y + a, x + b2]: P[y + a, x + b2] = (.62, .62, .78)
    def water():   # the sea: lighter up where the sun is, light coming down in slanting bands
        for k in sky:
            m = ID == k; ys, xs = np.where(m); y0, y1 = ys.min(), ys.max(); t = (np.arange(H)[:, None] - y0) / max(1, y1 - y0) + bay * .14; b = np.clip((t * 6).astype(int), 0, 5); X = np.arange(W)[None, :]; ray = ((X + np.arange(H)[:, None] * .55) % 118 < 26 - np.arange(H)[:, None] * .1) & (bay + .47 < .5)
            cols = np.array([[.2, .3, .56], [.17, .26, .51], [.15, .22, .46], [.13, .19, .41], [.12, .17, .37], [.11, .15, .33]]) if night else np.array([[.62, .88, .94], [.52, .82, .92], [.44, .76, .89], [.38, .69, .85], [.34, .63, .81], [.31, .58, .77]]); Q = cols[b]; Q = np.broadcast_to(Q if Q.shape[1] == W else np.repeat(Q, W, 1), (H, W, 3)).copy(); Q[ray] = Q[ray] * (.9 if night else .8) + np.array([.3, .4, .6] if night else [1, 1, .95]) * (.1 if night else .2); P[m] = Q[m]
    if KIND == 'space' and not night: dark()
    if KIND == 'deep' and not night: water()
    if not night:   # the sky in bands, a little darker up
        for k in sky if KIND not in ('space', 'deep') else ():
            m = ID == k; ys = np.where(m)[0]; y0, y1 = ys.min(), ys.max(); t = (np.arange(H)[:, None] - y0) / max(1, y1 - y0) + bay * .1; b = np.clip((t * 5).astype(int), 0, 4); cols = np.array([[.49, .76, .95], [.56, .81, .96], [.65, .86, .97], [.75, .91, .98], [.86, .95, .98]]); P[m] = cols[b][m]
    else:
        T = np.array([[.27, .25, .5], [.4, .35, .6], [.56, .46, .66], [.78, .66, .68], [.98, .82, .66], [1.12, .95, .72]]); P2 = P * T[lv + 3]; keep = is_(glow) & ~SKYM & ~is_(lamp) & ~is_(neon); P2[is_(neon)] = P[is_(neon)]; P2[keep] = P[keep] * np.array([.42, .44, .7]); P = P2
        water() if KIND == 'deep' else dark()
        lm = is_(lamp); P[lm] = np.clip(C[lm] * np.array([1.05, .93, .66]) + .06, 0, 1)
        lit = is_(set(D['lit'].tolist())); P[lit] = np.clip(C[lit] * np.array([1.0, .86, .55]), 0, 1)
        yy, xx = np.mgrid[0:H, 0:W]   # a glow round every lamp, in two rings of dots
        for k in lamp:
            ys, xs = np.where(ID == k)
            if len(ys) < 2: continue
            cy, cx, rr = ys.mean(), xs.mean(), max(4, (np.ptp(xs) + 1) / 2); d = np.hypot(yy - cy, xx - cx) / rr
            for lim, a in ((2.6, .16), (1.7, .2)): mm = (d < lim + bay * .7) & ~lm; P[mm] = P[mm] * (1 - a) + np.array([1, .8, .45]) * a
    if night and 'beam' in D:   # light falling from the lamps over a stage, in dots that thin out downwards
        for (x0, y0, x1, y1, w0, w1, c) in json.loads(str(D['beam'])):
            t = (yy - y0) / (y1 - y0); mid = x0 + (x1 - x0) * t; mm = (t > 0) & (t < 1) & (np.abs(xx - mid) < w0 + (w1 - w0) * t) & (bay + .47 < 1.02 - t * .72); P[mm] = P[mm] * .76 + np.array([int(c[i:i + 2], 16) / 255 for i in (1, 3, 5)]) * .24
    # grass: tufts of three dots, darker low, lighter tips; daisies here and there
    kind = {'deep': 'sea', 'cabin': 'japan'}.get(KIND, KIND); base = [np.array(x) for x in {'japan': ((.78, .85, .93), (.9, .94, .98), (.97, .985, 1), (1, 1, 1)), 'space': ((.6, .6, .7), (.74, .74, .83), (.82, .82, .9), (.92, .92, .97)), 'sea': ((.84, .73, .52), (.94, .85, .66), (.98, .91, .75), (1, .96, .85))}.get(kind, ((.36, .62, .36), (.45, .72, .41), (.58, .82, .48), (.72, .9, .56)))]; f = np.array([.52, .45, .56] if kind == 'sea' else [.36, .42, .62]) if night else np.ones(3); g = np.where(GND)
    if len(g[0]):
        P[GND] = base[1] * f * np.where(lv[GND] < 0, .84, 1)[:, None]; r = random.Random(11); pts = list(zip(*g))
        for y, x in r.sample(pts, len(pts) // (13 if kind not in ('japan', 'sea', 'space') else 30)):
            c = r.choice((0, 2, 2, 3)); sh = r.choice((((0, 0),), ((0, 0), (0, 1)))) if kind in ('japan', 'sea', 'space') else r.choice((((0, 0), (-1, 0), (-2, 1)), ((0, 0), (-1, 0)), ((0, 0), (-1, -1), (0, 2), (-1, 2)), ((0, 0), (-1, 0), (-2, -1), (0, 1))))
            for a, b in sh:
                if 0 <= y + a < H and 0 <= x + b < W and GND[y + a, x + b]: P[y + a, x + b] = base[min(3, c + (a < -1))] * f * (.86 if lv[y + a, x + b] < 0 else 1)
        for y, x in r.sample(pts, 34 if kind not in ('japan', 'sea', 'cafe', 'space') else 0):
            if 1 < y < H - 2 and 1 < x < W - 2 and GND[y - 1:y + 2, x - 1:x + 2].all():
                w = np.array(r.choice(((1, 1, 1), (1, .8, .88), (1, 1, 1)))) * f
                for a, b in ((0, 1), (1, 0), (0, -1), (-1, 0)): P[y + a, x + b] = w
                P[y, x] = np.array((.97, .78, .25)) * f
    return np.clip(P, 0, 1)
for n, name in ((0, 'day'), (1, 'night')):
    im = Image.fromarray((paint(n) * 255 + .5).astype(np.uint8)); q = im.quantize(128 if KIND in ('home', 'cafe', 'japan', 'sea') else 224, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE); f = os.path.join(out, f'room-px-{name}-1.png'); q.save(f, optimize=True); print(f, os.path.getsize(f)); im.resize((W * 3, H * 3), 0).save(os.path.join(src, f'big-{name}.png'))
# where a cat can be, from the model's own measure to the picture's dots
J = json.load(open(os.path.join(src, 'spots.json'))); k = W / J['w']
json.dump({**{a: b for a, b in J.items() if a not in ('w', 'h', 'spots')}, 'w': W, 'h': H, 'spots': [{**q, 'x': round(q['x'] * k), 'y': round(q['y'] * k)} for q in J['spots']]}, open(os.path.join(out, 'spots.json'), 'w'))
