"""What stands on and round a stage in the 3D plans (lib/three/halls.js), modelled once and set down wherever a hall has it:
speakers, hung arrays, monitors, moving lamps, truss, chairs, belts on posts, a sound desk, ladders and tripods. No make in particular.
  Blender -b --factory-startup --python scripts/blender/stage-kit.py -- lib/three/stage-kit-1.bin
Metres, y up. Gear looks at the crowd (+z); chairs, ladders and cameras look at the stage (-z). Each part stands on y = 0 unless it says."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
OUT = sys.argv[sys.argv.index('--') + 1:]
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
PARTS, cur, floor_ = {}, [], {}
def part(name, floor=True):
    global cur; cur = PARTS[name] = []; floor_[name] = floor
def T(o, group, color, smooth=40): cur.append(finish(o, group, color, smooth)); return o
def outward(o, L):
    """a tube's faces looking away from its line L"""
    L = np.asarray(L, float); m = o.data; c = back(np.array([p.center for p in m.polygons])); n = back(np.array([p.normal for p in m.polygons])); q = L[np.argmin(((c[:, None] - L[None]) ** 2).sum(-1), 1)]
    if ((c - q) * n).sum() < 0: flip(o); m.update()
    return o
def rod(a, b, r, k=8, cap=True):
    """a straight tube; a ring near either end keeps the shade of what it is set into from running along the whole of it"""
    a, b = np.asarray(a, float), np.asarray(b, float); q = min(.3, .05 / max(.05, np.linalg.norm(b - a))); return outward(tube(np.array([a + (b - a) * t for t in ((0, q, 1 - q, 1) if k > 5 else (0, 1))]), r, k, cap=cap), np.linspace(a, b, 60))
def bend(P, r, k=8, n=None): P = curve(P, n or len(P) * 5); return outward(tube(P, r, k), P)
def disc(r, seg=16, z=0):
    V = [(0, 0, z)] + [(math.cos(TAU * j / seg) * r, math.sin(TAU * j / seg) * r, z) for j in range(seg)]; return add(np.array(V), [(0, 1 + j, 1 + (j + 1) % seg) for j in range(seg)], up=1)
def face(prof, seg=24, x=0, y=0, z=0):   # a turned shape looking at the crowd
    return move(lathe(prof, seg), x, y, z, rx=math.pi / 2)
CASE, LIP, CONE, ROLL, RING, METAL = '#45424C', '#302D36', '#625E6A', '#28252E', '#827E8A', '#B4B8BF'

def driver(x, y, z, r, seg=26):
    """a cone in its ring, on the board behind it"""
    T(face([(r, 0), (r, .05), (r * .97, .058), (r * .9, .058)], seg, x, y, z), 'gear', RING)
    T(face([(r * .9, .058), (r * .86, .07), (r * .8, .07), (r * .75, .05)], seg, x, y, z), 'gear', ROLL, 180)
    T(face([(r * .75, .05), (r * .52, .032), (r * .3, .012)], seg, x, y, z), 'gear', CONE, 180)
    T(face([(r * .3, .012), (r * .27, .03), (r * .16, .042), (0, .047)], 18, x, y, z), 'gear', '#8A8692', 180)
def horn(x, y, z, w, h):
    """a flare: from a slot out to a wide mouth"""
    R = [(w / 2, h / 2, .055), (w * .46, h * .43, .058), (w * .3, h * .27, .03), (w * .1, h * .16, .004), (w * .06, h * .1, .002)]; V = []
    for a, b, q in R:
        for j in range(24):
            t = TAU * (j + .5) / 24; c, s = math.cos(t), math.sin(t); m = (abs(c) ** 5 + abs(s) ** 5) ** (-1 / 5); V.append((x + a * c * m, y + b * s * m, z + q))
    F = grid(5, 24, True); T(add(np.array(V), F + [tuple(range(96, 120))]), 'gear', lambda P: np.where((P[:, 2:] > z + .04), lin('#6B6773'), lin('#312E37')), 60)
def box_case(w, h, d, lip=.022, taper=0, deep=.07):
    """a case with its front set back inside a lip"""
    o = rbox(w, h, d - deep, .014, .5); P = pts(o)
    if taper: P[:, 0] *= 1 - taper * np.clip((P[:, 2] + (d - deep) / 2) / (d - deep) * -1 + 1, 0, 1)
    P += [0, h / 2, -deep / 2]; put(o, P); T(o, 'gear', CASE)
    for sx in (-1, 1): T(move(rbox(lip, h, deep, .009, .8, lite=True), sx * (w - lip) / 2, h / 2, (d - deep) / 2), 'gear', LIP)
    for y in (lip / 2, h - lip / 2): T(move(rbox(w - lip * 1.4, lip, deep, .009, .8, lite=True), 0, y, (d - deep) / 2), 'gear', LIP)
    return d / 2 - deep
def grip(x, y, z, w=.12, ry=0):
    T(move(rbox(w * 1.5, .1, .012, .005, .3, lite=True), x, y, z, ry=ry), 'gear', '#1D1B21'); b = move(bend([(-w / 2, 0, 0), (-w / 2.6, 0, .024), (w / 2.6, 0, .024), (w / 2, 0, 0)], .009, 6, 9), 0, 0, 0); T(move(b, x, y, z, ry=ry), 'steel', METAL)
def corners(w, h, d):
    for sx in (-1, 1):
        for sy in (0, 1): T(move(rbox(.05, .05, .05, .016, .5, lite=True), sx * (w / 2 - .019), sy * h + (.019 if sy == 0 else -.019), d / 2 - .019), 'steel', '#8E929A')

# ---- a speaker for a pole or the top of a stack: a big cone and a flare
part('top'); z = box_case(.6, .78, .5, taper=.2); driver(0, .3, z, .225); horn(0, .64, z, .44, .17); corners(.6, .78, .5)
for s in (-1, 1): grip(s * .285, .42, -.04, ry=s * (math.pi / 2 - .14))
# ---- a sub: one big cone, a slot either side for the air
part('sub'); z = box_case(.6, .6, .6); driver(0, .3, z, .235); corners(.6, .6, .6)
for x in (-.2, .2):
    for y in (.075, .525): T(face([(.045, 0), (.045, .02), (.036, .024), (.034, .002), (0, .002)], 14, x, y, z), 'gear', lambda P: np.where(np.hypot(P[:, :1] - x, P[:, 1:2] - y) < .0355, lin('#0E0D10'), lin(RING)))
for s in (-1, 1): grip(s * .3, .34, 0, ry=s * math.pi / 2)
# ---- a sub lying down: two cones and the slot between them
part('sub2'); z = box_case(1.35, .65, .75); [driver(s * .34, .325, z, .255) for s in (-1, 1)]; corners(1.35, .65, .75)
T(move(rbox(.05, .5, .05, .01, .5, lite=True), 0, .325, z + .025), 'gear', LIP)
# ---- one box of a hung array: two cones either side of a tall slit; its middle at the origin
part('line', False); w, h, d = .6, .27, .44
P = pts(o := rbox(w, h, d, .02, (.12, .3, .5))); P[:, 1] *= 1 - .22 * np.clip(-P[:, 2] / d + .5, 0, 1); P[:, 2] -= .05 * (P[:, 0] / (w / 2)) ** 2 * (P[:, 2] > 0); put(o, P); T(o, 'gear', CASE)
for s in (-1, 1):
    T(move(rbox(.02, h * .96, d * .9, .008, .6, lite=True), s * (w / 2 + .008), 0, -.02), 'steel', '#7E828A')
    T(move(face([(.098, 0), (.098, .018), (.088, .022), (.078, .014), (.03, -.012 + .014), (0, .008)], 18), s * .165, 0, d / 2 - .012, ry=s * .12), 'gear', lambda P, s=s: np.where(np.hypot(P[:, :1] - s * .165, P[:, 1:2]) < .08, lin(CONE), lin(RING)))
for j in range(5): T(move(rbox(.1, .012, .02, .004, .6, lite=True), 0, -.09 + j * .045, d / 2 + .004), 'gear', RING)
# ---- the frame an array hangs from
part('fly', False)
for s in (-1, 1): T(move(rbox(.04, .05, .56, .012, .8, lite=True), s * .28, .02, -.02), 'steel', METAL)
for zz in (-.24, .2): T(move(rbox(.6, .04, .04, .012, .1, lite=True), 0, .02, zz), 'steel', METAL)
T(rod((0, .03, 0), (0, .3, 0), .012), 'steel', METAL); T(bend([(-.28, .04, 0), (0, .14, 0), (.28, .04, 0)], .01, 6, 9), 'steel', METAL)
# ---- a monitor on the edge of the stage: its cone looks up at whoever sings, its back is what the crowd sees
part('wedge'); w, h, d = .55, .3, .42
prof = [(-d / 2, .0), (-d / 2, .05), (d * .1, h), (d / 2 - .03, h), (d / 2, h - .03), (d / 2, 0)]; n = len(prof)
V = [(s * w / 2 * (1 if q else .985), y, zz) for s in (-1, 1) for q in (1,) for zz, y in prof]; o = add(np.array(V), [tuple(range(n)), tuple(range(2 * n - 1, n - 1, -1))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)])
b = o.modifiers.new('b', 'BEVEL'); b.width = .012; b.segments = 2; bpy.context.view_layer.objects.active = o; o.select_set(True); bpy.ops.object.convert(target='MESH'); T(o, 'gear', CASE)
sl = math.atan2(h - .05, d * .6); mid = (0, (h + .05) / 2, -d * .2)
T(move(rbox(w * .88, .008, .3, .003, .6, lite=True), mid[0], mid[1] + .004, mid[2] - .004, rx=-sl), 'gear', '#55515C')
T(move(rbox(.2, .11, .008, .003, .6, lite=True), .1, .13, d / 2 + .003), 'gear', '#1D1B21'); grip(-.13, .17, d / 2 + .004, .1)
for a in range(2): T(face([(.016, 0), (.016, .012), (.008, .013), (0, .004)], 10, .06 + a * .07, .13, d / 2 + .006), 'steel', METAL)
# ---- a moving lamp in three pieces: what it stands on, the arms that go round, the head that tips (its middle at the origin, looking +z)
part('mbase'); T(move(rbox(.36, .11, .28, .028, .3), 0, .07, 0), 'gear', CASE); T(move(rbox(.09, .04, .006, .002, .5, lite=True), 0, .075, .141), 'glow', '#7FC8FF')
[T(move(rbox(.05, .03, .05, .01, .6, lite=True), x, .015, zz), 'gear', '#1D1B21') for x in (-.14, .14) for zz in (-.1, .1)]; [T(bend([(s * .18, .05, -.05), (s * .205, .07, -.02), (s * .205, .07, .02), (s * .18, .05, .05)], .009, 6, 9), 'gear', LIP) for s in (-1, 1)]
part('mclamp', False); [T(move(rbox(.03, .1, .05, .01, .6, lite=True), x, -.03, 0), 'steel', METAL) for x in (-.09, .09)]; [T(bend([(x - .0, .0, .03), (x, .05, .035), (x, .07, 0), (x, .05, -.035), (x, 0, -.03)], .011, 6, 12), 'steel', METAL) for x in (-.09, .09)]
part('myoke', False); T(move(rbox(.36, .05, .16, .022, .3), 0, .15, 0), 'gear', CASE)
for s in (-1, 1): T(move(rbox(.045, .24, .15, .02, .3), s * .162, .265, 0), 'gear', CASE); T(move(face([(.05, 0), (.05, .01), (.04, .014), (0, .014)], 14), s * .184, .32, 0, ry=s * math.pi / 2), 'gear', LIP)
part('mhead', False)
T(face([(0, -.17), (.07, -.168), (.1, -.14), (.112, -.08), (.115, .02), (.108, .08), (.12, .1), (.122, .15), (.112, .162), (.1, .16), (.094, .13)], 22), 'gear', lambda P: np.where(P[:, 2:] > .09, lin(LIP), lin(CASE)))
for zz in (-.11, -.085, -.06, -.035): T(face([(.114, zz - .006), (.124, zz), (.114, zz + .006)], 22), 'gear', LIP)
# ---- a lamp with its bracket (its middle at the origin, looking +z), and the bar four of them share
part('lamp', False); T(face([(0, -.12), (.06, -.118), (.085, -.1), (.09, -.04), (.128, .03), (.132, .1), (.12, .104), (.112, .07)], 22), 'gear', CASE)
for zz in (-.09, -.07, -.05): T(face([(.088, zz - .005), (.1, zz), (.088, zz + .005)], 22), 'gear', LIP)
for s in (-1, 1): T(move(rbox(.012, .19, .035, .005, .5, lite=True), s * .143, -.075, 0), 'steel', METAL)
T(move(rbox(.3, .012, .035, .005, .5, lite=True), 0, -.17, 0), 'steel', METAL)
part('tbar', False); T(rod((-.82, 0, 0), (.82, 0, 0), .024, 10), 'steel', METAL); T(rod((0, -.2, 0), (0, .02, 0), .034, 10), 'steel', METAL); [T(move(rbox(.035, .06, .06, .01, .6, lite=True), x, 0, 0), 'gear', CASE) for x in (-.63, -.21, .21, .63)]
part('sleeve')   # white cloth pulled over a stand, a metre tall and one wide at the foot
T(lathe([(.5, 0), (.49, .03), (.45, .3), (.43, .6), (.42, .985), (.38, 1)], 30, lambda i, a: 1 + (.035 if i < 5 else 0) * math.sin(a * 10)), 'cloth', '#F7F4EF', 60)
# ---- box truss: one piece a metre long up y, a square of .3
part('truss', False); a = .125; C = [(a, a), (-a, a), (-a, -a), (a, -a)]
for i, (x, zz) in enumerate(C):
    T(rod((x, 0, zz), (x, 1, zz), .025, 8, False), 'steel', METAL); x2, z2 = C[(i + 1) % 4]
    for y in (.035, .965): T(rod((x, y, zz), (x2, y, z2), .011, 5, False), 'steel', METAL)
    for j in range(3): p, q = ((x, zz), (x2, z2))[::1 if j % 2 else -1]; T(rod((p[0], .035 + j * .31, p[1]), (q[0], .035 + (j + 1) * .31, q[1]), .0105, 5, False), 'steel', METAL)
    T(move(lathe([(.026, 0), (.034, .012), (.034, .045), (.026, .057)], 8), x, 0, zz), 'steel', '#C9CDD4')
part('foot'); T(move(rbox(.62, .025, .62, .008, .8, lite=True), 0, .0125, 0), 'steel', '#8E929A'); [T(move(lathe([(.045, 0), (.045, .02), (.03, .05), (0, .05)], 10), x, .025, zz), 'steel', METAL) for x, zz in C]
# ---- a bar of small lamps, a metre long
part('batten'); T(move(rbox(1, .07, .11, .02, .5), 0, .075, 0), 'gear', CASE); [T(egg((-.44 + j * .08, .108, 0), (.028, .014, .028), 9, 5), 'glow', '#FFFFFF', 180) for j in range(12)]; [T(move(rbox(.03, .06, .14, .01, .6, lite=True), x, .03, 0), 'gear', LIP) for x in (-.36, .36)]
# ---- the skirt of a stage: .6 of a metre of pleated cloth hung from its edge, a metre tall; the edge is a metal strip
part('skirt', False); V, nx = [], 25
for y, k_ in ((1, .25), (.97, .6), (.5, .9), (0, 1.25)):
    for i in range(nx): t = i / (nx - 1); s = .5 - .5 * math.cos(t * TAU * 4); V.append((-.3 + t * .6 + .012 * math.sin(t * TAU * 8) * k_, y, .008 + .034 * k_ * s ** .7))
T(add(np.array(V), [tuple(reversed(f)) for f in grid(4, nx)], up=1), 'cloth', lambda P: lin('#FFFFFF') * (.55 + .45 * np.clip(P[:, 2:] / .042, 0, 1)), 180)
part('edge', False); T(move(rbox(1, .055, .03, .008, 2, lite=True), 0, -.026, .016), 'steel', '#B9BDC5'); T(move(rbox(1, .012, .036, .004, 2, lite=True), 0, -.004, .012), 'steel', '#D7DAE0')
# ---- a post and its belt's head
part('post'); T(lathe([(.175, 0), (.175, .012), (.165, .022), (.07, .045), (.036, .06), (.031, .08)], 28), 'steel', '#C5C9D0'); T(rod((0, .07, 0), (0, .9, 0), .029, 14, False), 'steel', '#C5C9D0')
T(lathe([(.029, .82), (.041, .826), (.041, .925), (.034, .94), (0, .945)], 18), 'gear', CASE); [T(move(rbox(.014, .07, .034, .004, .5, lite=True), s * .043, .874, 0), 'gear', LIP) for s in (-1, 1)]
# ---- the sound desk: a console with its faders, two screens, a lamp on a thin neck; whoever mixes stands behind it (+z)
part('console'); P = pts(o := rbox(1.7, .16, .74, .03, (.4, .3, .3))); P[:, 1] += .08 + .09 * np.clip(-P[:, 2] / .74 + .5, 0, 1) * (P[:, 1] > 0); put(o, P); T(o, 'gear', CASE)
f = surface(cur[0]); up = lambda x, zz: .16 + .09 * (-zz / .74 + .5)
for x in (-.56, 0, .56):
    T(move(rbox(.5, .006, .24, .002, .6, lite=True), x, up(x, .2) + .001, .2, rx=.12), 'gear', LIP)
    for j in range(8): xx = x - .21 + j * .06; zz = .15 + .1 * ((j * 7 + int(x * 10)) % 5) / 4; T(move(rbox(.026, .02, .03, .005, .5, lite=True), xx, up(xx, zz) + .01, zz), 'gear', ['#D8D5DE', '#D8D5DE', '#E4457E', '#D8D5DE'][j % 4]); T(egg((xx, up(xx, 0) + .008, .02), (.012, .012, .012), 6, 4), 'glow', ['#8FF0B4', '#FFD27A', '#8FD8FF'][j % 3])
    T(move(rbox(.5, .3, .03, .012, .6, lite=True), x, .42, -.3, rx=-.2), 'gear', LIP); T(move(rbox(.46, .26, .004, .001, .6, lite=True), x, .423, -.283, rx=-.2), 'glow', '#6FB5D8'); T(rod((x, .2, -.31), (x, .34, -.33), .018, 8), 'gear', LIP)
    for j in range(7): T(move(rbox(.03, .05 + .13 * abs(math.sin(j * 1.9 + x * 5)), .003, .001, .6, lite=True), x - .16 + j * .053, .33 + .5 * (.05 + .13 * abs(math.sin(j * 1.9 + x * 5))), -.272, rx=-.2), 'glow', ['#9FF0C0', '#FFE08A'][j % 2])
T(bend([(.82, .2, -.2), (.84, .5, -.22), (.76, .62, -.1), (.66, .56, .02)], .008, 6, 16), 'gear', LIP); T(egg((.65, .55, .03), (.03, .022, .03), 9, 5), 'glow', '#FFE9C4')
# ---- step ladder (its second step at .584) and the photographer's stand, where the people already stand and hold
part('ladder')
for s in (-1, 1):
    T(rod((s * .235, .012, .25), (s * .17, .88, -.108), .02, 8), 'alu', '#D9DCE0'); T(rod((s * .225, .012, -.33), (s * .165, .85, -.13), .016, 8), 'alu', '#C5C9CE')
    T(move(rbox(.05, .03, .06, .01, .6, lite=True), s * .236, .015, .252), 'gear', '#2A2730'); T(move(rbox(.045, .03, .055, .01, .6, lite=True), s * .226, .015, -.332), 'gear', '#2A2730'); T(rod((s * .21, .36, .11), (s * .2, .36, -.26), .007, 5), 'alu', '#C5C9CE')
for y in (.29, .57):
    zz = .25 - y * .407; T(move(rbox(.41, .026, .15, .008, .6, lite=True), 0, y, zz), 'alu', '#D9DCE0'); [T(move(rbox(.38, .006, .012, .002, .6, lite=True), 0, y + .015, zz - .054 + j * .027), 'gear', '#3A3740') for j in range(5)]
T(move(rbox(.39, .034, .24, .012, .4, lite=True), 0, .868, -.12), 'gear', '#D8432E'); T(rod((-.2, .3, -.262), (.2, .3, -.262), .009, 6), 'alu', '#C5C9CE'); T(rod((-.185, .58, -.196), (.185, .58, -.196), .009, 6), 'alu', '#C5C9CE')
part('tripod'); hub = np.array((0, 1.2, -.36))
for x, zz in ((0, -.8), (-.47, -.13), (.47, -.13)):
    b = np.array((x, .015, zz)); m1, m2 = hub * .52 + b * .48, hub * .22 + b * .78; T(rod(hub, m1, .021, 8), 'gear', CASE); T(rod(m1, m2, .016, 8), 'gear', '#55515C'); T(rod(m2, b, .011, 6), 'gear', '#77737F')
    for m in (m1, m2): T(egg(m, (.026, .024, .026), 8, 5), 'gear', LIP)
    T(egg(b, (.024, .016, .024), 8, 5), 'gear', LIP); T(rod(hub * .7 + b * .3, (0, .8, -.36), .006, 5), 'gear', '#77737F')
T(rod((0, .78, -.36), (0, 1.44, -.36), .017, 10), 'gear', '#77737F'); T(move(lathe([(.05, 0), (.06, .02), (.06, .06), (.035, .085), (0, .085)], 14), 0, 1.17, -.36), 'gear', CASE)
part('cam', False); T(move(rbox(.08, .07, .1, .018, .3), 0, 1.47, -.36), 'gear', CASE); T(move(face([(.034, 0), (.034, .018), (0, .02)], 12), .042, 1.47, -.36, ry=math.pi / 2), 'gear', RING); T(rod((.03, 1.47, -.33), (.12, 1.40, -.10), .008, 8), 'gear', '#55515C'); T(rod((.09, 1.424, -.18), (.12, 1.40, -.10), .014, 8), 'gear', LIP)
T(move(rbox(.15, .105, .075, .02, .3), 0, 1.585, -.275), 'gear', '#2F2C34'); T(move(rbox(.05, .11, .095, .018, .3), .062, 1.58, -.278), 'gear', '#26232A'); T(move(rbox(.066, .05, .065, .018, .3), 0, 1.655, -.275), 'gear', '#2F2C34'); T(move(rbox(.1, .066, .005, .002, .5, lite=True), -.01, 1.58, -.236), 'glow', '#5B87A6'); T(move(rbox(.034, .034, .02, .008, .5, lite=True), 0, 1.65, -.235), 'gear', '#17151A')
for a_, b_, r in ((-.31, -.4, .044), (-.62, -.745, .066)): T(rod((0, 1.585, a_), (0, 1.585, b_), r, 18), 'gear', '#26232A')
T(face([(.0, -.745), (.058, -.745), (.06, -.7455)], 18, 0, 1.585, 0), 'gear', '#1B1A2A')
part('lens', False)
for a_, b_, r in ((-.4, -.52, .046), (-.52, -.63, .056)): T(rod((0, 1.585, a_), (0, 1.585, b_), r, 18), 'lens', '#FFFFFF')
for zz, r in ((-.44, .049), (-.47, .049), (-.55, .059), (-.575, .059)): T(rod((0, 1.585, zz), (0, 1.585, zz - .012), r, 18), 'lens', '#8A8A8E')
T(move(rbox(.03, .06, .07, .01, .5, lite=True), 0, 1.525, -.45), 'lens', '#FFFFFF')

# ---- chairs: plain for a whole hall (-lo), fine for the ones round a pair of eyes (-hi). 'body' takes the zone's colour
def seat_pan(w, d, h, y, R, n=8, m=8, dish=.012, roll=.02):
    """a shaped shell: dished for the sitter, its front edge rolled down"""
    V = []
    for s in (1, -1):
        for i in range(n + 1):
            for j in range(m + 1):
                a, b = -1 + 2 * i / n, -1 + 2 * j / m; q = max(abs(a), abs(b)); r_ = math.hypot(a, b); e = R * 6
                x, zz = a * w / 2 * math.sqrt(1 - e * b ** 4 * .5), b * d / 2 * math.sqrt(1 - e * a ** 4 * .5); yy = y - dish * (1 - a * a) * (1 - b * b) * 1.6 - roll * max(0, -b - .55) ** 2 * 5; V.append((x, yy + (h / 2 if s > 0 else -h / 2) * (1 if q < 1 else .45), zz))
    g = grid(n + 1, m + 1); N = (n + 1) * (m + 1); F = [tuple(f) for f in g] + [tuple(N + v for v in reversed(f)) for f in g]; e = [i * (m + 1) for i in range(n + 1)] + [n * (m + 1) + j for j in range(1, m + 1)] + [i * (m + 1) + m for i in range(n - 1, -1, -1)] + [j for j in range(m - 1, 0, -1)]
    return add(np.array(V), F + [(e[i], e[(i + 1) % len(e)], N + e[(i + 1) % len(e)], N + e[i]) for i in range(len(e))])
def back_pan(w, h, t, y, z, lean, bow, R, n=8, m=6):
    o = seat_pan(w, h, t, 0, R, n, m, 0, 0); P = pts(o); P = np.c_[P[:, 0], -P[:, 2], P[:, 1]]; P[:, 2] += -bow * (1 - (P[:, 0] / (w / 2)) ** 2) * -1 - bow; c, s = math.cos(lean), math.sin(lean); P = np.c_[P[:, 0], P[:, 1] * c - P[:, 2] * s * -0 , P[:, 1] * s + P[:, 2]]; P += [0, y, z]; put(o, P); o.data.update()
    b = bmesh.new(); b.from_mesh(o.data); bmesh.ops.recalc_face_normals(b, faces=b.faces); b.to_mesh(o.data); b.free(); return o
W_ = '#FFFFFF'
part('event-hi'); T(seat_pan(.44, .43, .03, .462, .1, 10, 10), 'body', W_, 60); T(back_pan(.43, .3, .024, .74, .225, .17, .035, .12, 12, 8), 'body', W_, 60)
for s in (-1, 1):
    T(bend([(s * .212, .012, -.235), (s * .207, .3, -.05), (s * .203, .62, .182), (s * .192, .77, .248), (s * .186, .845, .262)], .0118, 9, 18), 'leg', '#D5D8DD', 180); T(bend([(s * .195, .012, .275), (s * .197, .24, .08), (s * .2, .448, -.1)], .0118, 9, 10), 'leg', '#D5D8DD', 180)
    for x, zz in ((.212, -.235), (.195, .275)): T(move(lathe([(.014, 0), (.019, .003), (.018, .03), (.012, .034)], 10), s * x, 0, zz), 'leg', '#4A4850')
    T(egg((s * .205, .3, .012), (.014, .014, .014), 8, 5), 'leg', '#8E929A')
for a_, b_ in (((-.21, .1, -.178), (.21, .1, -.178)), ((-.194, .12, .186), (.194, .12, .186)), ((-.2, .43, .07), (.2, .43, .07)), ((-.2, .432, -.09), (.2, .432, -.09))): T(rod(a_, b_, .009, 8), 'leg', '#D5D8DD')
part('event-lo'); T(seat_pan(.44, .43, .035, .462, .1, 4, 4), 'body', W_, 50); T(back_pan(.43, .3, .03, .74, .225, .17, .035, .12, 5, 3), 'body', W_, 50)
for s in (-1, 1): T(rod((s * .21, 0, -.235), (s * .2, .66, .2), .013, 4, False), 'leg', '#D5D8DD'); T(rod((s * .195, 0, .275), (s * .2, .448, -.1), .013, 4, False), 'leg', '#D5D8DD')
T(rod((-.2, .1, -.17), (.2, .1, -.17), .011, 3, False), 'leg', '#D5D8DD')
def cushion(w, h, d, r, st, x=0, y=0, z=0, rx=0, bow=0, puff=0, sq=0):
    P = pts(o := rbox(w, h, d, r, st));
    if sq: a, b = P[:, 0] / (w / 2), P[:, 1] / (h / 2); P[:, 0] *= np.sqrt(1 - sq * np.abs(b) ** 5); P[:, 1] *= np.sqrt(1 - sq * np.abs(a) ** 5)   # its corners drawn in
    if puff: P[:, 2] -= puff * (1 - (P[:, 0] / (w / 2)) ** 2) * (1 - (P[:, 1] / (h / 2)) ** 2) * (P[:, 2] < 0)
    if bow: P[:, 2] -= bow * (P[:, 0] / (w / 2)) ** 2
    put(o, rot(P, rx) + [x, y, z]); return o
part('hall-hi')
T(cushion(.46, .455, .125, .05, .12, 0, .415, -.01, -math.pi / 2 + .07, puff=-.012, sq=.12), 'body', W_, 180); T(cushion(.475, .56, .085, .036, .1, 0, .755, .235, .18, .03, puff=.014, sq=.24), 'body', W_, 180)
T(tube(curve([(-.2, .485, -.215), (0, .49, -.232), (.2, .485, -.215)], 12), .006, 6), 'body', '#D9D9D9'); T(cushion(.3, .075, .03, .014, .15, 0, .965, .245, .18, .015), 'body', '#EDEDED', 180)
T(cushion(.5, .6, .026, .011, .12, 0, .71, .3, .18, .03, sq=.24), 'leg', '#5B5964', 60); T(move(rbox(.42, .05, .36, .018, .3), 0, .335, .02), 'leg', '#4A4852')
for s in (-1, 1):
    T(move(rbox(.034, .5, .16, .014, .3), s * .264, .33, .1), 'leg', '#4A4852'); T(move(rbox(.03, .16, .34, .013, .3), s * .264, .54, .03), 'leg', '#55535D'); T(move(rbox(.06, .034, .36, .015, .3), s * .264, .636, .03), 'leg', '#77737F'); T(move(rbox(.055, .03, .4, .012, .5), s * .264, .016, .1), 'leg', '#3A3842')
    T(move(lathe([(.034, .0), (.036, .012), (.03, .014), (.028, -.03), (0, -.03)], 14), s * .264, .652, -.13), 'leg', '#2A2832')
part('hall-lo')   # drawn two thousand times over: as few faces as still read as a chair
def bar(w, h, d, x, y, z, rx=0, ch=0, bottom=False):
    """a box without its underside, its top edges cut off at a slant"""
    a, b, c = w / 2, h / 2, d / 2; V = [(-a, -b, -c), (a, -b, -c), (a, -b, c), (-a, -b, c), (-a, b - ch, -c), (a, b - ch, -c), (a, b - ch, c), (-a, b - ch, c), (-a + ch, b, -c + ch), (a - ch, b, -c + ch), (a - ch, b, c - ch), (-a + ch, b, c - ch)]
    F = [(0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0), (4, 8, 9, 5), (5, 9, 10, 6), (6, 10, 11, 7), (7, 11, 8, 4), (8, 11, 10, 9)] if ch else [(0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0), (4, 7, 6, 5)]
    return add(rot(np.array(V), rx) + [x, y, z], F, up=1)
T(bar(.46, .14, .45, 0, .41, 0, ch=.035), 'body', W_, 60); T(bar(.47, .57, .11, 0, .745, .25, .18, ch=.035), 'body', W_, 60)
for s in (-1, 1): T(bar(.05, .64, .4, s * .258, .33, .05), 'leg', '#55535D')

only = os.environ.get('ONLY', '').split(',') if os.environ.get('ONLY') else None
if only: PARTS = {k: v for k, v in PARTS.items() if k in only}
OUTP = {}
for i, (k, v) in enumerate(PARTS.items()): OUTP[k] = merge(v)
fl = add(np.array([[-3, -.001, -3], [3, -.001, -3], [3, -.001, 3], [-3, -.001, 3]]), [(0, 3, 2, 1)])
for k, v in OUTP.items():   # each alone, on a floor of its own where it stands on one
    fl.hide_render = not floor_[k]
    for q in bpy.data.objects: q.hide_render = q is not fl and q not in v or q is fl and not floor_[k]
    bake(v, .45)
write(OUT[0], OUTP, {'*':'#3E3A48', 'glow':'#FFFFFF', 'cloth':'#8A8694', 'body':'#5C5662', 'steel':'#A2A4AC', 'alu':'#8E9098'}, 6000)
