"""The building round a hall for a pair of eyes in it (lib/three/halls.js, "ดูจาก โซน…"): a mall's open floor, a dark hall, a cinema.
No venue in particular, and no shop has a name. Each piece is a stretch of wall set down side by side, with its light baked in.
  Blender -b --factory-startup --python scripts/blender/rooms.py -- lib/three/rooms-1.bin
A piece stands on y = 0 with its face at z = 0, looking at the hall (+z); what lies behind the face goes back into -z."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
OUT = sys.argv[sys.argv.index('--') + 1:]; random.seed(48); U = random.uniform
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
W_ = bpy.data.worlds.new('w'); bpy.context.scene.world = W_; W_.use_nodes = True; BG = W_.node_tree.nodes['Background']
cur, OUTP = [], {}
def T(o, group, color, smooth=40): cur.append(finish(o, group, color, smooth)); return o
def box(w, h, d, x, y, z, color, st=9, r=0, group='room', smooth=0, bare=False):
    """a box; st: how fine its faces are cut, for the light to fall on; bare: without the faces nobody sees, behind and below"""
    if r: return T(move(rbox(w, h, d, r, st, lite=True), x, y, z), group, color, smooth or 40)
    V, F = [], []
    for a, b, c in ((0, 1, 2), (1, 2, 0), (2, 0, 1)):
        S = (w, h, d); nb, nc = max(1, round(S[b] / st)), max(1, round(S[c] / st))
        for s in (-1, 1):
            if bare and s < 0 and a: continue
            o0 = len(V)
            for i in range(nb + 1):
                for j in range(nc + 1): p = [0, 0, 0]; p[a] = s * S[a] / 2; p[b] = -S[b] / 2 + S[b] * i / nb; p[c] = -S[c] / 2 + S[c] * j / nc; V.append(p)
            F += [tuple(o0 + q for q in (f if s < 0 else f[::-1])) for f in grid(nb + 1, nc + 1)]
    return T(move(add(np.array(V, float), F), x, y, z), group, color, 0)
def pane(w, h, x, y, z, color, st=.4, rx=0, ry=0, group='room', flipped=False):
    """a flat piece looking at +z, or up and down by rx"""
    nu, nv = max(1, round(w / st)) + 1, max(1, round(h / st)) + 1; V = np.array([(-w / 2 + w * i / (nu - 1), -h / 2 + h * j / (nv - 1), 0) for i in range(nu) for j in range(nv)])
    return T(add(rot(V, rx, ry) + [x, y, z], [f[::-1] for f in grid(nu, nv)], up=1), group, color, 0)
def lamp(x, y, z, w, d, power, color='#FFE9CF', aim=(0, -1, 0)):
    L = bpy.data.lights.new('l', 'AREA'); L.shape = 'RECTANGLE'; L.size = w; L.size_y = d; L.energy = power; L.color = lin(color); o = bpy.data.objects.new('l', L); bpy.context.collection.objects.link(o); o.location = at((x, y, z)).tolist(); o.rotation_euler = Vector(at(aim).tolist()).to_track_quat('-Z', 'Y').to_euler(); return o
def done(name, width, sky, power, extra=(), haze=0, air='#EFE8DF'):
    """light it between two more of its own, so nothing shows where one ends and the next begins"""
    global cur; objs = merge(cur); lamps = [o for o in bpy.data.objects if o.type == 'LIGHT' and not o.hide_render]; copies = []
    if width:
        for s in (-1, 1):
            for o in objs + lamps: q = bpy.data.objects.new('copy', o.data); q.matrix_world = o.matrix_world.copy(); q.location.x += s * width; bpy.context.collection.objects.link(q); copies.append(q)
    BG.inputs[0].default_value = (*lin(sky), 1); BG.inputs[1].default_value = power; lit(objs, [q for q in copies if q.type == 'MESH'] + list(extra)); OUTP[name] = objs
    for q in copies + lamps + list(extra): bpy.data.objects.remove(q)
    for o in objs:
        o.hide_render = True
        if haze: o['haze'] = haze; o['air'] = air   # what is further off is a little paler, so the stage stays the thing to look at
    cur = []

# ---------------------------------------------------------------- the mall: eight metres of one floor, 4.8 high
HH, DP = 4.8, 3.2
STONE, WHITE, DARK, WOOD = '#D8D2C8', '#F1EEE8', '#4A4742', '#B08F6C'
def shop(x, w, look, plain=False):
    """a shop behind glass: a lit room with its shelves, a frame, a door left open, a plain lit board over it"""
    wall, frame, board, goods = look; z = -DP; h = 3.05; dp = 1.9
    pane(w, h, x, h / 2, z - dp, wall, .4); [pane(dp, h, x + s * w / 2, h / 2, z - dp / 2, wall, .5, ry=-s * math.pi / 2) for s in (-1, 1)]; pane(w, dp, x, .01, z - dp / 2, WOOD if goods != 1 else '#C9C2B6', .5, rx=-math.pi / 2); pane(w, dp, x, h, z - dp / 2, '#F4F0E8', .5, rx=math.pi / 2)
    lamp(x, h - .06, z - dp * .5, w * .8, dp * .5, 95 * w / 3.7)
    n = 0 if plain else 3 if goods != 2 else 2
    for i in range(n):   # shelves along the back with things on them, or clothes on a rail
        cx = x - w / 2 + w * (i + .5) / n; sw = w / n * .8
        if goods == 2:
            box(sw, .03, .03, cx, 1.62, z - dp + .4, '#8D8A86', bare=True); [box(.03, 1.62, .03, cx + s * sw / 2, .81, z - dp + .4, '#8D8A86', bare=True) for s in (-1, 1)]
            for j in range(9): c = ['#D9A7A0', '#E8E1D6', '#7D8FA3', '#C9B79C', '#5C6470', '#E3C4C8'][(j * 5 + i) % 6]; box(.085, U(.62, .9), .34, cx - sw / 2 + sw * (j + .5) / 9, 1.18, z - dp + .4, c, st=.5, bare=True)
            box(sw, .04, .34, cx, 2.15, z - dp + .2, WOOD, bare=True); [box(.22, U(.14, .3), .2, cx - sw / 3 + j * sw / 3, 2.17 + .1, z - dp + .2, ['#E8E1D6', '#B77F72', '#8FA0AE'][j], bare=True) for j in range(3)]
        else:
            for y in (.5, 1.05, 1.6, 2.15):
                box(sw, .035, .34, cx, y, z - dp + .2, WOOD if goods == 0 else '#FFFFFF', st=.5); t = -sw / 2 + .08
                while t < sw / 2 - .16:
                    a = U(.09, .24); hh = U(.14, .38); box(a, hh, .2, cx + t + a / 2, y + .018 + hh / 2, z - dp + .2, random.choice([['#C98F7A', '#E9DCC6', '#8AA39B', '#D9B25F', '#A7586A', '#F2EDE4'], ['#F3C6D3', '#FFFFFF', '#BFD9E6', '#E7DCF2', '#F6E3B4', '#CFE5D2'], []][goods]), bare=True); t += a + U(.02, .1)
    if plain: [box(U(.5, 1.1), U(1.2, 2.2), .3, x - w / 2 + w * (j + .5) / 3, .9, z - dp + .3, random.choice(['#C9B79C', '#D9C7CE', '#8FA0AE', '#E9DCC6']), st=.6, bare=True) for j in range(3)]
    elif goods != 2: box(1.3, .82, .6, x, .41, z - .95, '#EFE9DF' if goods else WOOD, st=.9, bare=True); [box(.2, .16, .2, x - .4 + j * .4, .9, z - .95, ['#D9B25F', '#A7586A', '#8AA39B'][j], bare=True) for j in range(3)]
    else: box(1.1, .5, .7, x, .25, z - .9, '#EDE7DC', st=.9, bare=True); [box(.34, .07, .3, x - .3 + (j % 2) * .6, .54 + (j // 2) * .07, z - .9, ['#7D8FA3', '#D9A7A0', '#E8E1D6', '#5C6470'][j], bare=True) for j in range(4)]
    # its frame: uprights, a rail, the door's edge, a sill
    k = max(3, round(w / 1.15))
    for i in range(k + 1): box(.055 if 0 < i < k else .09, h, .09, x - w / 2 + w * i / k, h / 2, z, frame, st=1.2, bare=True)
    box(w, .09, .1, x, h - .02, z, frame, st=1.2, bare=True); box(w, .05, .08, x, 2.3, z, frame, st=1.2, bare=True)
    for i in range(k):
        if i != k // 2: box(w / k, .16, .08, x - w / 2 + w * (i + .5) / k, .08, z, frame, st=1.2, bare=True)
    # the board
    box(w, .74, .16, x, 3.5, z + .04, board, st=.9, bare=True); box(w * .5, .2, .03, x, 3.5, z + .14, '#FFF6E6', group='glow'); lamp(x, 3.5, z + .22, w * .5, .2, 9 * w / 3.7, '#FFF1DC', (0, -.3, 1))
LOOKS = [('#E7DAC6', '#3E3A36', '#5A4A40', 0), ('#F2ECEC', '#F4F1EC', '#EADFD8', 1), ('#DDD5CB', '#2F3338', '#38414A', 2), ('#E9E4DA', '#8C6E50', '#6E7F74', 0), ('#EFE8F0', '#FFFFFF', '#D9C7CE', 1)]
def mall(name, shops, plain=False):
    for x, w, k in shops: shop(x, w, LOOKS[k], plain)
    for x in {round(q, 2) for a, w, _ in shops for q in (a - w / 2 - .15, a + w / 2 + .15)}: box(.3, 4.3, .3, x, 2.15, -DP + .02, STONE, st=.45)
    pane(8, .45, 0, 4.08, -DP + .02, WHITE, .4)
    # the ceiling of the walk, its lamps set in, and a slot of light along the shops
    pane(8, DP, 0, 4.3, -DP / 2, WHITE, .4, rx=math.pi / 2); pane(8, .1, 0, 4.292, -DP + .3, '#FFF3DF', 2, rx=math.pi / 2, group='glow'); lamp(0, 4.27, -DP + .3, 7.9, .1, 40)
    for i in range(4):
        x = -3 + i * 2; T(move(lathe([(.1, -.004), (.135, -.02), (.145, 0)], 10), x, 4.3, -1.15), 'room', WHITE); T(flip(move(lathe([(.001, 0), (.1, 0)], 10), x, 4.291, -1.15)), 'glow', '#FFFDF6'); lamp(x, 4.28, -1.15, .2, .2, 26)
    # the edge of the floor above: a rounded band, a dark joint, a thin line of light under it
    V = [(x, y, z) for x in np.linspace(-4, 4, 11) for y, z in ((4.3, -.12), (4.24, -.1), (4.19, -.02), (4.2, .05), (4.3, .09), (4.55, .1), (4.72, .09), (4.8, .04), (4.8, -.12))]; T(add(np.array(V), [f[::-1] for f in grid(11, 9)], up=1), 'band', WHITE, 50)
    pane(8, .03, 0, 4.42, .1005, '#CFC8BC', 2, group='band'); lamp(0, 13, 8, 10, 10, 1500, '#F4F8FF', (0, -.75, -1))
    done(name, 8, '#F4F1EC', .75, haze=.2)
mall('mallA', [(-1.95, 3.6, 0), (1.95, 3.6, 2)])
mall('mallB', [(-2.6, 2.3, 4), (1.4, 4.9, 3)])
mall('mallU', [(-1.95, 3.6, 3), (1.95, 3.6, 1)], True)   # for the floors above, seen from below
# a round pillar in two shells, a storey tall, and the rail between two of them
o = lathe([(.5, 0), (.5, .16), (.46, .2), (.42, .22), (.42, .5), (.42, 1.6), (.42, 3.2), (.42, 4.12), (.45, 4.17), (.45, 4.3)], 18); T(o, 'room', lambda P: np.where(P[:, 1:2] < .18, lin('#8F8A82'), lin('#F4F2ED'))); lamp(-5, 6, 6, 5, 5, 700, '#FFF6EA', (.7, -.35, -.8)); done('column', 0, '#F6EFE6', .55, haze=.12)
for i in range(6): box(.035, 1.1, .05, -3.35 + i * 1.34, .66, .02, '#B9BCC0', st=1.2)
T(tube(np.array([(x, 1.22, .02) for x in np.linspace(-4, 4, 5)]), .032, 6), 'room', '#B7B1A8'); box(8, .05, .05, 0, .16, .02, '#B9BCC0', st=1)
pane(8, .96, 0, .7, .02, '#E4F0F3', 2, group='glass'); done('rail', 0, '#FFFFFF', .9, haze=.2)
# a planter for the foot of a pillar
box(1.5, .5, .5, 0, .25, 0, '#EFEBE3', st=.25, r=.05); box(1.38, .02, .38, 0, .5, 0, '#5B4636', st=.3); q = []
for j in range(120):
    a, x, z = U(0, TAU), U(-.62, .62), U(-.16, .16); l = U(.35, .75); d = np.array((math.cos(a) * U(.1, .4), 1, math.sin(a) * U(.1, .35))); s = np.array((-math.sin(a), 0, math.cos(a))) * U(.03, .055); b = np.array((x, .5, z)); V = [b, b + d * l * .55 + s, b + d * l + (math.cos(a) * .12, -.12, math.sin(a) * .12), b + d * l * .55 - s]; q.append(T(add(np.array(V), [(0, 1, 2, 3)], up=1), 'leaf', random.choice(['#5E8A55', '#7BA263', '#477348', '#8DB277']), 0))
lamp(-3, 5, 4, 3, 3, 160, '#FFF6EA', (.6, -.9, -.6)); done('planter', 0, '#F6F2EC', .75, haze=.1)

# ---------------------------------------------------------------- a dark hall: four metres of wall, ten high (stretched to the hall)
A, B, C_ = '#8C8692', '#6F6A76', '#4B4752'
def ribs(x, w, y0, y1, n, d, color):
    V = []; ys = np.linspace(y0, y1, max(2, round((y1 - y0) / .7)) + 1)
    for i in range(n): a = x - w / 2 + w * i / n; b = w / n; V += [(a, 0), (a + b * .2, 0), (a + b * .24, d), (a + b * .96, d)]
    V.append((x + w / 2, 0)); P = np.array([(q[0], y, q[1]) for y in ys for q in V]); return T(add(P, grid(len(ys), len(V)), up=1), 'room', color, 0)
pane(4, 10, 0, 5, 0, B, .5); box(.5, 10, .22, -1.75, 5, .11, A, st=.6); box(4, .34, .1, 0, .17, .05, C_, st=.8); box(4, .12, .16, 0, 3.5, .08, C_, st=.8); box(4, .12, .16, 0, 7.2, .08, C_, st=.8)
ribs(.27, 3.3, .4, 3.4, 13, .07, A)
for i, y in enumerate((4.4, 6.25)): [box(1.5, 1.6, .12, -.55 + j * 1.65, y, .06, A if (i + j) % 2 else B, st=.45, r=.03) for j in range(2)]
for j in range(2): box(1.5, 2.3, .12, -.55 + j * 1.65, 8.6, .06, B, st=.6, r=.03)
box(.2, .4, .14, -1.75, 3.05, .3, '#1B1720', r=.03); box(.13, .02, .09, -1.75, 3.26, .3, '#FFE3C2', group='glow'); box(.13, .02, .09, -1.75, 2.84, .3, '#FFE3C2', group='glow')
lamp(-1.75, 3.3, .42, .16, .1, 110, '#FFCFA6', (0, 1, -.18)); lamp(-1.75, 2.8, .42, .16, .1, 70, '#FFCFA6', (0, -1, -.18)); lamp(.3, 9.6, 1.6, 3, .4, 120, '#EDE6F4', (0, -1, -.5)); done('hall', 4, '#9A96A0', .3)
# the drape behind a stage, and the ceiling: girders, a duct, cables' trays, small lamps
nx = 97; ys = np.linspace(0, 10, 9); V = [(-2 + 4 * i / (nx - 1), y, .07 + .075 * math.sin(i / (nx - 1) * TAU * 14) + .03 * math.sin(i / (nx - 1) * TAU * 3)) for y in ys for i in range(nx)]; T(add(np.array(V), grid(9, nx), up=1), 'room', '#6C6672', 180); lamp(0, .2, 1.5, 3.6, .3, 130, '#F0CCDE', (0, 1, -.55)); lamp(0, 9.8, 1.5, 3.6, .3, 60, '#DAD2E6', (0, -1, -.5)); done('drape', 4, '#9A96A0', .25)
pane(5, 5, 0, 0, 0, '#4A4456', .8, rx=math.pi / 2)
for x in (-1.25, 1.25): box(.14, .5, 5, x, -.3, 0, '#7A7682', st=.7); box(.3, .05, 5, x, -.56, 0, '#7A7682', st=.7)
box(5, .3, .12, 0, -.2, -1.7, '#3E3849', st=.7); T(move(tube(np.array([(x, 0, 0) for x in np.linspace(-2.5, 2.5, 6)]), .34, 14, cap=False), 0, -.62, 1.35), 'room', '#75717C', 60); [T(move(tube(np.array([(x, 0, 0), (x + .05, 0, 0)]), .365, 14, cap=False), 0, -.62, 1.35), 'room', '#4A4456', 60) for x in (-1.9, 0, 1.9)]
for x, z in ((-2.1, -.6), (0, -.6), (2.1, -.6)): T(move(lathe([(.1, 0), (.12, -.05), (.12, -.3), (.1, -.3), (.095, -.26)], 14), x, -.35, z), 'room', '#1F1B25'); T(flip(move(lathe([(.001, 0), (.095, 0)], 14), x, -.6, z)), 'glow', '#FFE8CD'); lamp(x, -.68, z, .15, .15, 30, '#FFE0BC')
lamp(0, -2.4, 0, 5, 5, 70, '#CFCAD8', (0, 1, 0)); done('grid', 0, '#9A96A0', .5)
# ---------------------------------------------------------------- a cinema: 3.2 metres of padded wall, 7.5 high, a lamp to each
pane(3.2, 7.5, 0, 3.75, 0, '#33262F', .5); box(3.2, .3, .1, 0, .15, .05, '#1E161C', st=.8)
for i in range(3):
    for j in range(2): y0, h = ((.42, 2.2), (2.72, 2.2), (5.02, 2.3))[i]; box(1.5, h, .16 + .07 * ((i + j) % 2), -.8 + j * 1.6, y0 + h / 2, .08 + .035 * ((i + j) % 2), '#7D6468' if (i + j) % 2 else '#6A5559', st=.25, r=.05)
box(.2, .34, .12, 0, 4.0, .3, '#C9A46A', r=.03); box(.15, .02, .08, 0, 4.18, .3, '#FFE2B4', group='glow'); box(.15, .02, .08, 0, 3.82, .3, '#FFE2B4', group='glow'); lamp(0, 4.24, .62, .3, .2, 30, '#FFDDB8', (0, 1, -.2)); lamp(0, 3.76, .62, .3, .2, 30, '#FFDDB8', (0, -1, -.2)); done('cinema', 3.2, '#8A7C80', .28)

write(OUT[0], OUTP, {'*':'#000000'}, 1500)
