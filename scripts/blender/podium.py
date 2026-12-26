"""The podium of the lives page (lib/three/lives3d.js): three steps with a line of light let into them, and one pillar, its foot, its top
and the frame of a photo, set down ten times. Nearly white here: the page gives each its colour, and the shade is already in it.
  Blender -b --factory-startup --python scripts/blender/podium.py -- lib/three/podium-1.bin
The steps stand where they stand on the page; the shaft is one unit tall (stretched to a count), the rest is life size."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
OUT = sys.argv[sys.argv.index('--') + 1:]
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
def ring(w, d, r, n, st):
    """a rectangle with round corners seen from above; its straight sides cut every st"""
    r = max(r, .012); P = []; a, b = w / 2 - r, d / 2 - r
    for cx, cz, t0, (ex, ez) in ((a, b, 0, (-a, b)), (-a, b, 1, (-a, -b)), (-a, -b, 2, (a, -b)), (a, -b, 3, (a, b))):
        P += [(cx + math.cos(t0 * math.pi / 2 + math.pi / 2 * i / n) * r, cz + math.sin(t0 * math.pi / 2 + math.pi / 2 * i / n) * r) for i in range(n + 1)]
        nx = cx + math.cos((t0 + 1) * math.pi / 2) * r; nz = cz + math.sin((t0 + 1) * math.pi / 2) * r; mx = ex + math.cos((t0 + 1) * math.pi / 2) * r; mz = ez + math.sin((t0 + 1) * math.pi / 2) * r
        k = max(1, round((2 * a if t0 % 2 == 0 else 2 * b) / st)); P += [(nx + (mx - nx) * i / k, nz + (mz - nz) * i / k) for i in range(1, k)]
    return P
def slab(w, d, r, prof, n=8, st=.4, lid=(.12, .3, .55), under=False):
    """a solid of that outline: prof is (how far in, how high) from the bottom up; lid: rings across its top, for the shade to lie on"""
    top = prof[-1]; L = list(prof) + [(top[0] + q, top[1]) for q in lid if (top[0] + q) * 2 < min(w, d) - .05]; V = []
    for q, y in L: R = [(x * (w - 2 * q) / w, z * (d - 2 * q) / d) for x, z in ring(w, d, r, n, st)]; V += [(x, y, z) for x, z in R]
    m = len(V) // len(L); F = grid(len(L), m, True) + [tuple(range((len(L) - 1) * m, len(L) * m))] + ([tuple(range(m))] if under else []); return add(np.array(V), F)
def bev(q0, y0, y1, r, k=4): return [(q0, y0)] + [(q0 + r * (1 - math.cos(math.pi / 2 * i / k)), y1 - r + r * math.sin(math.pi / 2 * i / k)) for i in range(k + 1)]
P = {}
def put_(name, o, g, smooth=40): P.setdefault(name, []).append(finish(o, g, '#FFFFFF', smooth))

# the steps: a kick set back at the floor, a wall, a groove with the light in it, a lip with a round edge
Y, Z, SZ = [.16, 1.92, 3.68], [1.85, 0, -1.8], [(6.1, 2.1), (8, 1.9), (6.2, 1.9)]
for i in range(3):
    w, d = SZ[i]; t = Y[i]; lip = .055 if i == 0 else .1; gr = .044 if i == 0 else .062; lo = t - lip - gr
    wall = [(.05, 0), (.05, .03), (0, .04)] if i == 0 else [(.06, 0), (.06, .1), (.01, .11), (0, .125)] + [(0, y) for y in np.linspace(.35, lo - .05, 6)]
    put_(f'step{i}', move(slab(w, d, .5, wall + [(0, lo), (.045, lo + .002), (.045, lo + gr - .002)] + bev(0, t - lip, t, min(.045, lip * .8)), 12, .28), 0, 0, Z[i]), 'step')
    put_(f'step{i}', move(slab(w - .02, d - .02, .49, [(0, lo + .004), (0, lo + gr - .004)], 12, .6, ()), 0, 0, Z[i]), 'glow')
# a pillar: its foot, a shaft one unit tall, its top with a fine groove under the lip, a rest for the frame
put_('foot', slab(1.56, 1.44, .25, [(0, 0), (0, .05), (.012, .07), (.03, .082), (.034, .1), (.05, .122), (.07, .13)], 8, .4, ()), 'body')
put_('shaft', slab(1.42, 1.3, .2, [(0, y) for y in (0, .1, .2, .4, .65, .85, .95, 1)], 8, .36, ()), 'body')
put_('cap', slab(1.52, 1.4, .24, [(.05, 0), (.05, .016), (.004, .022), (0, .03)] + bev(0, .03, .105, .035)[1:], 8, .36, (.1, .3, .5), True), 'top')
put_('rest', move(slab(.62, .3, .14, [(0, 0)] + bev(0, 0, .035, .02)[1:], 6, .3, ()), 0, .104, 0), 'top')
# the frame: a back, and a rim standing a little proud of the photo
def rim(w, r, prof, n=9):
    R = ring(w, w, r, n, .4); V = []
    for q, z in prof: V += [(x * (w - 2 * q) / w, y * (w - 2 * q) / w, z) for x, y in R]
    m = len(R); return add(np.array(V), grid(len(prof), m, True) + [tuple(range(m)), tuple(range((len(prof) - 1) * m, len(prof) * m))])
put_('frame', rim(1.36, .31, [(.03, -.1), (.008, -.092), (0, -.07), (0, .012), (.006, .028), (.02, .036), (.034, .036), (.046, .028), (.05, .0)]), 'top')
for k in P: P[k] = merge(P[k])

steps = [o for i in range(3) for o in P[f'step{i}']]; fl = add(np.array([[-12, -.001, -12], [12, -.001, -12], [12, -.001, 12], [-12, -.001, 12]]), [(0, 3, 2, 1)])
def only(v):
    for o in bpy.data.objects: o.hide_render = o not in v
only(steps + [fl]); bake(steps, 1.3)
col = P['foot'] + P['shaft'] + P['cap']; move(P['cap'], y=.995); only(col + [fl]); bake(col, .5)
# the rest is shaded on its own, after the top it stands on: together, the points under it drew dark rays across the top
r = P.pop('rest'); move(r, y=.995); only(P['cap'] + r); bake(r, .3); move(P['cap'] + r, y=-.995); P['cap'] += r
only(P['frame']); bake(P['frame'], .3)
write(OUT[0], P, {'*':'#8E7486', 'step':'#A98A9C', 'body':'#8A6A7C', 'top':'#A08494', 'glow':'#FFFFFF'}, 3000)
