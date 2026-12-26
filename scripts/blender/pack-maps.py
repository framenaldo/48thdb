"""python3 scripts/blender/pack-maps.py <pack.npz> <studio.exr.npy, or - to leave the room as it is> lib/three/pack-2      (needs numpy and Pillow)
Writes pack-2.webp: three grey pictures over the flat sheet, one under another (the creases' slope across, their slope up, the shade in them);
pack-2.bin: how far each point of a 49 x 69 net has moved, sixteen bits, across, up and out; pack-2-room.webp: the studio, light / (1 + light); the page still reads pack-1-room.webp, the same studio."""
import sys, gzip, numpy as np
from PIL import Image
d = np.load(sys.argv[1]); P, T, X, seal = d['P'], d['T'], d['front'], d['seal']; W, H, S = 512, 732, 1.43; NX, NY = 49, 69; K = 1.1
def draw(v, w, h):      # points of the flat sheet onto a picture, y down
    q = np.c_[(P[:, 0] + .5) * w - .5, (S / 2 - P[:, 1]) / S * h - .5]; out = np.zeros((h, w, v.shape[1])); A, B, C = q[T[:, 0]], q[T[:, 1]], q[T[:, 2]]
    det = (B[:, 0] - A[:, 0]) * (C[:, 1] - A[:, 1]) - (C[:, 0] - A[:, 0]) * (B[:, 1] - A[:, 1]); lo = np.floor(np.minimum(np.minimum(A, B), C)).astype(int).clip(0); hi = np.ceil(np.maximum(np.maximum(A, B), C)).astype(int)
    for k in range(len(T)):
        x, y = np.meshgrid(np.arange(lo[k, 0], min(hi[k, 0] + 1, w)), np.arange(lo[k, 1], min(hi[k, 1] + 1, h)))
        if not x.size: continue
        u = ((x - A[k, 0]) * (C[k, 1] - A[k, 1]) - (C[k, 0] - A[k, 0]) * (y - A[k, 1])) / det[k]; s = ((B[k, 0] - A[k, 0]) * (y - A[k, 1]) - (x - A[k, 0]) * (B[k, 1] - A[k, 1])) / det[k]; m = (u >= -.02) & (s >= -.02) & (u + s <= 1.02)
        if m.any(): u, s = u[m, None], s[m, None]; out[y[m], x[m]] = v[T[k, 0]] * (1 - u - s) + v[T[k, 1]] * u + v[T[k, 2]] * s
    return out
def soft(a, r):      # a gaussian blur, the edge carried on outwards
    n = int(r * 3 + 1); g = np.exp(-.5 * (np.arange(-n, n + 1) / r) ** 2); g /= g.sum()
    for ax in (0, 1): p = np.pad(a, [(n, n) if k == ax else (0, 0) for k in range(3)], mode='edge'); a = sum(w * np.take(p, np.arange(k, k + a.shape[ax]), ax) for k, w in enumerate(g))
    return a
a, b, c = X[T[:, 0]], X[T[:, 1]], X[T[:, 2]]; fn = np.cross(b - a, c - a); N = np.zeros_like(X)
for k in range(3): np.add.at(N, T[:, k], fn)
N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-12; n = draw(N, W, H); n = soft(n, .7); D = X - np.c_[P, np.zeros(len(P))]; D[:, 1] -= (D[P[:, 1] > S / 2 - .04, 1].mean() + D[P[:, 1] < -S / 2 + .04, 1].mean()) / 2; D[:, 2] = D[:, 2].clip(0) ; full = draw(D, W, H)
net = soft(full, 7); gx, gy = np.linspace(0, W - 1, NX), np.linspace(0, H - 1, NY)
def pick(a, x, y): x, y = np.broadcast_arrays(np.clip(x, 0, a.shape[1] - 1), np.clip(y, 0, a.shape[0] - 1)); i, j = np.minimum(x.astype(int), a.shape[1] - 2), np.minimum(y.astype(int), a.shape[0] - 2); u, v = (x - i)[..., None], (y - j)[..., None]; return (a[j, i] * (1 - u) + a[j, i + 1] * u) * (1 - v) + (a[j + 1, i] * (1 - u) + a[j + 1, i + 1] * u) * v
G = pick(net, *np.meshgrid(gx, gy)); q = np.round(G * 32767 / .25).clip(-32767, 32767).astype('<i2'); open(sys.argv[3] + '.bin', 'wb').write(gzip.compress(q.transpose(2, 0, 1).tobytes(), 9))
# the slope the net alone has at each of its points, as the page works it out; the pictures keep only what it lacks
px, py = np.meshgrid(np.arange(W) / (W - 1) * (NX - 1), np.arange(H) / (H - 1) * (NY - 1)); e = 1.; ix, iy = np.meshgrid(np.arange(NX), np.arange(NY)); f = lambda x, y: np.c_[(np.clip(x, 0, NX - 1) / (NX - 1) - .5).ravel(), (S / 2 - np.clip(y, 0, NY - 1) / (NY - 1) * S).ravel(), np.zeros(x.size)].reshape(NY, NX, 3) + pick(G, x.astype(float), y.astype(float))
c = np.cross(f(ix + e, iy) - f(ix - e, iy), f(ix, iy - e) - f(ix, iy + e)); c /= np.linalg.norm(c, axis=-1, keepdims=True); m = pick(c, px, py)
hi, lo = -n[..., :2] / n[..., 2:].clip(.3), -m[..., :2] / m[..., 2:].clip(.3); g = hi - lo; z = full[..., 2:]
shade = 1 - (np.clip(soft(z, 5) - z, 0, None) * 26 + np.clip(soft(z, 16) - z, 0, None) * 12); shade = soft(shade, .8).clip(.25, 1)
g = soft(g, .6); k = np.sign(g) * np.sqrt(np.abs(g).clip(0, K) / K)      # fine steps where the foil is nearly flat, or a highlight's edge shows stairs
t = np.concatenate([.5 + .5 * k[..., :1], .5 + .5 * k[..., 1:], shade], 0)[..., 0]; Image.fromarray((t.clip(0, 1) * 255 + .5).astype('uint8')).convert('RGB').save(sys.argv[3] + '.webp', quality=90, method=6)
if sys.argv[2] != '-': r = np.load(sys.argv[2]); r = np.roll(r, 256, 1); Image.fromarray(((r / (1 + r)) * 255 + .5).clip(0, 255).astype('uint8')).save(sys.argv[3] + '-room.webp', quality=92, method=6)
import os; print({k: os.path.getsize(sys.argv[3] + k) for k in ('.webp', '.bin')}, 'slope', np.abs(g).mean().round(3), 'out', z.max().round(3))
