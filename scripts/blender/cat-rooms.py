"""More rooms for the cats (the owner, 29 Dec 2026: more looks, and places to climb and things to do of each room's own).
  Blender -b --factory-startup --python scripts/blender/cat-rooms.py -- <out dir> pixel 2 96 <thai|space|library|stage|bakery|green|deep|arcade|fair|train|castle|cabin>
The tools, the camera, the light and the way to pixels are cat-room.py's; here is only what stands in each room. Where the first four rooms keep every place
to the dot, each of these has its own: a spot says its name, where it is and, once a name, what it is reached from (`via`) and what she does there (`do`, the plans of
worker/catlife.js). `run` ties spots on one level she walks between (a beam, a roof, a gallery); `fd` is how far in on the floor she stands to jump up.
All of it goes into spots.json with META. Things that move (a swing, a boat, a cart) are drawn by catroom.js; '@' marks where."""
import os, sys
_src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'cat-room.py')).read(); _want = sys.argv[-1]; sys.argv[-1] = 'home'
exec(compile(_src[:_src.index('# ---- the shell')], 'cat-room.py', 'exec')); TH = _want
WALL, PAN, FLOOR, LANTERN, STARS, CLOUDS, HILL, NEON, BEAM, SHADES, SKIES = (), (), (), [], [], [], [], [], [], [], []
BACK = 5.0; LAMP = (3, 4, 3); BULB = mat('#ffe6a8', .6, .5); META = {'via': {}, 'do': {}}
P = math.pi / 2
def px(x, y, z): return (x * W / W * 672 / 15.6, 256 - (y + .35) * 14.73 - z * 40.48)
def place(name, x, y, z, via=None, do=None, **more):
    SPOTS.append((name, x, y, z, '', more))
    if via: META['via'][name] = via
    if do: META['do'][name] = do.split()
def own(name, x, y, do, **more): SPOTS.append((name, x, y, .02, 'floor', {'own': 1, **more})); META['do'][name] = do.split()
def anchor(name, x, y, z): SPOTS.append(('@' + name, x, y, z, ''))
def floor(rows, blocks, x1=15.4, name='f'):
    """places on the floor in rows, clear of what stands there"""
    for i, yy in enumerate(rows):
        x = .6 + (i * .47) % 1.0
        while x < x1:
            if not any(a < x < b and c < yy < d for a, b, c, d in blocks): SPOTS.append((name, x, yy, .02, 'floor', {}))
            x += 1.04
def planks(x0, x1, y0, y1, cols, w=.4, long=1.5, z=0, up=False):
    y = y0
    if up:   # boards that run away from us
        x = x0
        while x < x1 - .02: box(x, min(x + w - .012, x1), y0, y1, z - .1, z, mat(random.choice(cols), .5), .008); x += w
        return
    while y < y1 - .02:
        x = x0 - random.random() * long
        while x < x1 - .06: l = long + random.random() * long; box(max(x, x0), min(x + l, x1) - .012, y, min(y + w - .012, y1), z - .1, z, mat(random.choice(cols), .5), .008); x += l
        y += w
def panel(x0, x1, z0, z1, c, y=BACK, d=.01, e=0): return box(x0, x1, y - d, y, z0, z1, mat(c, .9, e), 0)
def disc(x, y, z, r, c, e=0, d=.012, seg=40): return cyl(x, y, z - d, z + d, r, mat(c, .8, e), bevel=0, rot=(P, 0, 0), seg=seg)
def cushion(x, y, r, c, c2, h=.18): cyl(x, y, 0, h, r, mat(c, .95), r * .96, bevel=.05); cyl(x, y, h - .005, h + .012, r * .68, mat(c2), bevel=0); cyl(x, y, h, h + .02, r * .3, mat(c), bevel=0)
def bowls(x, y, a, b): [(cyl(x + i * .45, y, 0, .11, .2, mat(c, .4), .17), cyl(x + i * .45, y, .1, .115, .145, mat(f), bevel=0)) for i, (c, f) in enumerate(((a, '#a5673a'), (b, '#9ed3ee')))]; own('eat', x - .23, y - .08, 'eat', dir=1); own('drink', x + .68, y - .08, 'eat', dir=-1)
def clouds(x, z, y, k=1): _m = mark(); [ball(x + a * k, y, z + b * k, r * k, mat('#ffffff', 1, .9), (1, .12, .8), 2) for a, b, r in ((0, 0, .13), (.18, .06, .17), (.38, 0, .12))]; quiet(_m)
def shelf(x, z, w, c, name, via, do=None, board='#a8683a'): box(x - w / 2, x + w / 2, 4.46, BACK, z - .13, z - .06, mat(board), .02); soft(x - w / 2 + .03, x + w / 2 - .03, 4.48, 4.94, z - .08, z, mat(c, .95), .7); place(name, x, 4.6, z, via, do)
def books(x0, x1, y0, y1, z, h, cols):
    _m = mark(); x = x0
    while x < x1 - .05:
        w = .07 + random.random() * .07; t = h * (.7 + random.random() * .3)
        if random.random() < .1: x += .1; continue
        box(x, min(x + w - .008, x1), y0, y1, z, z + t, mat(random.choice(cols), .8), .006); x += w
    quiet(_m)
def bush(x0, x1, y, z, cols, n=12, r=.42):
    for i in range(n): ball(x0 + (x1 - x0) * (i + random.random() * .7) / n, y + random.random() * .3, z + random.random() * r, r * (.8 + random.random() * .5), mat(random.choice(cols), 1), sub=2)

# =====================================================================================================================================================
if TH == 'thai':      # a teak house by a canal: the room, the open deck with its pavilion, the water
    WALL, PAN = ('#e3b27e', '#d9a56f'), (); teak, dark, gold, tile = '#a8683a', '#7d4a2c', '#e0a93f', '#cf7048'
    box(-.6, 5.25, -.7, 5, -.2, -.012, mat('#9a6138'), 0); box(5.25, 10.5, -.7, 4.95, -.2, -.012, mat('#b98f60'), 0); box(10.5, 17, -.7, 1.12, -.2, -.012, mat('#b98f60'), 0); box(5.1, 10.5, 4.95, 6.8, -.25, .0, mat('#8ccf86', 1), 0)
    planks(-.6, 5.25, -.6, 5, ['#bf8250', '#b87a48', '#c68a58']); planks(5.25, 10.5, -.6, 4.95, ['#dfb98a', '#d8b080', '#e4c194'], .42, up=True); planks(10.5, 16.4, -.6, 1.15, ['#d8b080', '#dfb98a', '#d2a876'], .42, up=True)
    # 1 the room: a wall of teak panels, a window with its shutters open
    panel(-.5, 5.15, 0, 4.6, '#e3b27e', 5.2, .2)
    for i in range(10): box(-.4 + i * .62, -.33 + i * .62, 4.98, 5, 0, 4.6, mat('#d9a56f'), 0)
    for i in range(9): [box(-.33 + i * .62, .22 + i * .62, 4.985, 5, z, z + .06, mat('#d9a56f'), 0) for z in ((.7, 1.5, 2.6, 3.3) if i % 2 else (.45, 1.15, 2.2, 3.0, 3.9))]
    box(-.5, 5.15, 4.9, 5, 0, .16, mat(teak), .02)
    SKIES.append(panel(1.62, 2.86, 1.4, 2.85, '#a9d8f7', 4.97, .01, .6)); [box(a, b, 4.9, 5, c, d, mat(teak), .02) for a, b, c, d in ((1.5, 1.62, 1.3, 2.95), (2.86, 2.98, 1.3, 2.95), (1.42, 3.06, 2.85, 2.98), (1.42, 3.06, 1.14, 1.4))]; [disc(1.76 + i * .24, 4.89, 1.27, .07, gold) for i in range(5)]
    for d, x in ((-1, 1.5), (1, 2.98)): slab([(x, 1.4), (x + d * .42, 1.3), (x + d * .42, 2.95), (x, 2.85)], 4.7, 4.74, mat('#b8763f')); slab([(x + d * .1, 1.55), (x + d * .33, 1.5), (x + d * .33, 2.75), (x + d * .1, 2.7)], 4.68, 4.7, mat('#c98a50'))
    _m = mark(); [tube([(2.42, 4.93, 1.4), (2.36, 4.93, 1.85), (2.42, 4.93, 2.2)], .025, mat('#8a6a48', 1, .4))]; [slab([(2.42, 2.2), (2.42 + math.cos(a) * .2, 2.2 + math.sin(a) * .2 + .05), (2.42 + math.cos(a) * .38, 2.2 + math.sin(a) * .3 - .06)], 4.91, 4.93, mat('#5f9c62', 1, .5)) for a in (.2, .9, 1.6, 2.3, 3.0, -.3, 3.5)]; box(1.62, 2.86, 4.94, 4.955, 1.4, 1.55, mat('#86c07a', 1, .5), 0); quiet(_m); clouds(1.75, 2.6, 4.94, .8)
    # a low bed with carved legs, a three-sided pillow
    box(.45, 3.35, 3.1, 4.25, .36, .48, mat(teak), .02); slab([(.5, .36), (3.3, .36), (3.1, .22), (2.2, .2), (1.9, .27), (1.6, .2), (.7, .22)], 3.12, 3.2, mat(teak)); [(box(x - .12, x + .12, y - .1, y + .1, .06, .36, mat(dark), .03), ball(x, y, .08, .13, mat(dark), (1.2, 1, .7), 2)) for x in (.62, 3.18) for y in (3.22, 4.1)]
    soft(.5, 3.3, 3.14, 4.2, .46, .6, mat('#c8443c', .95), .6); box(.52, 3.28, 3.1, 3.13, .5, .535, mat(gold), 0); slab([(2.42, .6), (3.24, .6), (2.83, 1.2)], 3.45, 4.0, mat('#2f8f7d'), .02); _m = mark(); [slab([(2.83 - .37 * k, 1.13 - k * .47 - .0), (2.83 + .37 * k, 1.13 - k * .47), (2.83 + .37 * k + .03, 1.08 - k * .47), (2.83 - .37 * k - .03, 1.08 - k * .47)], 3.43, 3.45, mat(c)) for k, c in ((.3, gold), (.62, '#f3e3c0'), (.95, gold))]; quiet(_m)
    place('tang', .95, 3.3, .6, None, 'curl side loaf knead belly groom'); place('tang', 1.85, 3.3, .6); place('khwan', 2.83, 3.5, 1.18, 'tang', 'hang hang loaf sphinx')
    # a lacquered cabinet, black and gold
    slab([(3.92, 0), (4.92, 0), (4.8, 2.0), (4.04, 2.0)], 4.4, 4.95, mat('#43303a'), .02); box(3.92, 4.92, 4.36, 4.98, 2.0, 2.1, mat(gold), .02); slab([(4.02, .3), (4.4, .3), (4.4, 1.86), (4.11, 1.86)], 4.36, 4.4, mat('#a5383a')); slab([(4.44, .3), (4.82, .3), (4.73, 1.86), (4.44, 1.86)], 4.36, 4.4, mat('#a5383a'))
    _m = mark(); [(disc(x, 4.35, z, .075, gold), disc(x, 4.34, z, .03, '#a5383a')) for x in (4.24, 4.6) for z in (.6, 1.0, 1.4, 1.7)]; quiet(_m); place('tu', 4.42, 4.45, 2.1, 'khwan', 'curl loaf hang sphinx')
    # the beam across the room, fish woven of palm leaf hanging from it
    box(-.5, 5.2, 4.3, 4.68, 3.1, 3.28, mat(teak), .02); [place('khue', x, 4.42, 3.28, 'tu', 'hang hang sphinx loaf sleep', run='khue') for x in (.75, 1.95, 3.05, 4.2)]
    _m = mark(); tube([(.72, 4.25, 3.1), (.72, 4.25, 2.62)], .01, mat(dark))
    for x, z, k, c in ((.72, 2.5, 1.5, '#ee8b3a'), (.45, 2.2, .8, '#f0b34a'), (.98, 2.2, .8, '#f0b34a'), (.72, 2.02, .8, '#e2574c')): slab([(x - .16 * k, z), (x, z + .1 * k), (x + .14 * k, z), (x, z - .1 * k)], 4.24, 4.27, mat(c)); slab([(x + .12 * k, z), (x + .24 * k, z + .08 * k), (x + .24 * k, z - .08 * k)], 4.24, 4.27, mat('#c8443c'))
    tube([(.45, 4.25, 2.3), (.72, 4.25, 2.4), (.98, 4.25, 2.3)], .008, mat(dark)); quiet(_m)
    box(.55, 3.5, .85, 2.5, 0, .02, mat('#d9b35c', .95), 0); _m = mark(); [box(.62 + i * .29, .74 + i * .29, .92, 2.43, .02, .026, mat(('#c8443c', '#2f8f7d')[i % 2]), 0) for i in range(10)]; box(.95, 3.1, 1.2, 2.15, .026, .032, mat('#ead28c'), 0); quiet(_m)
    box(5.05, 5.29, 4.5, 4.98, 0, 4.6, mat(teak), .02); LX = 3.55; SHADES.append(ball(LX, 4.1, 2.72, .2, mat('#fff0c8', .9, .5), (1, 1, 1.15))); tube([(LX, 4.1, 2.95), (LX, 4.3, 3.12)], .01, mat(dark)); LAMP = (LX, 4.0, 2.7)
    # 2 the deck: a railing, the far bank behind it, a pavilion
    SKIES.append(box(5.1, 17.5, 8.8, 8.9, -1, 9, mat('#c9e9ff', 1, 1.0), 0)); box(5.1, 17, 6.7, 8.8, -.2, .02, mat('#8ccf86', 1), 0); clouds(10.9, 2.55, 8.6, 1.9); clouds(14.9, 2.75, 8.6, 1.5)
    bush(5.3, 16, 7.9, .3, ['#6db87a', '#7fc98a', '#5ea56c', '#8dcf86'], 17, .55)
    for i in range(9): box(5.35 + i * .62, 5.43 + i * .62, 4.86, 4.94, 0, .92, mat(teak), .01)
    [box(5.3, 10.5, 4.84, 4.96, z, z + .08, mat(teak), .01) for z in (.42, .88)]; _m = mark(); [slab([(5.5 + i * .62, .54), (5.7 + i * .62, .7), (5.9 + i * .62, .54), (5.7 + i * .62, .5)], 4.9, 4.92, mat('#b8763f')) for i in range(8)]; quiet(_m)
    [box(x - .08, x + .08, y - .08, y + .08, 0, 2.9, mat(dark), .02) for x in (6.0, 9.7) for y in (4.6, 3.75)]
    R0 = [(5.42, 2.72), (10.28, 2.72), (9.25, 4.0), (6.45, 4.0)]; slab(R0, 3.42, 3.5, mat(tile)); _m = mark()
    for j in range(6): t = j / 6; z = 2.72 + 1.28 * t; a, b = 5.42 + 1.03 * t, 10.28 - 1.03 * t; box(a, b, 3.4, 3.42, z, z + .035, mat('#b85c38'), 0); [box(a + .1 + ((i + (j % 2) * .5) * .3), a + .12 + ((i + (j % 2) * .5) * .3), 3.4, 3.42, z, z + .2, mat('#bd6440'), 0) for i in range(int((b - a - .2) / .3))]
    quiet(_m); slab([(5.42, 2.72), (5.62, 2.72), (6.6, 4.0), (6.45, 4.0)], 3.38, 3.42, mat('#4f9464')); slab([(10.28, 2.72), (10.08, 2.72), (9.1, 4.0), (9.25, 4.0)], 3.38, 3.42, mat('#4f9464')); box(5.36, 10.34, 3.36, 3.46, 2.64, 2.75, mat('#4f9464'), .01); box(6.38, 9.32, 3.34, 3.52, 3.97, 4.07, mat(gold), .02)
    [tube([(x, 3.42, 4.0), (x + d * .16, 3.42, 4.12), (x + d * .14, 3.42, 4.3)], .035, mat(gold)) for x, d in ((6.4, -1), (9.3, 1))]; [tube([(x, 3.4, 2.7), (x + d * .2, 3.4, 2.74), (x + d * .26, 3.4, 2.92)], .035, mat(gold)) for x, d in ((5.4, -1), (10.3, 1))]
    [place('ridge', x, 3.4, 4.07, 'eave', 'sphinx loaf sleep hang back', run='ridge') for x in (6.95, 7.85, 8.75)]; place('eave', 9.55, 3.3, 2.8, 'hing', 'hang loaf hang'); place('eave2', 6.2, 3.3, 2.8, 'ridge', 'hang sphinx curl')
    # the swing hangs from the pavilion; a tray of fruit, water jars
    anchor('swing', 7.85, 3.7, 1.02); anchor('swingtop', 7.85, 3.7, 2.62); place('swing', 7.85, 3.6, 1.02, None, 'swing swing swing')
    cyl(6.75, 3.75, 0, .1, .16, mat(dark), .2); cyl(6.75, 3.75, .1, .16, .42, mat('#c8443c'), .46); _m = mark(); [ball(6.75 + a, 3.65 + b, .22 + c, r, mat(k), sub=2) for a, b, c, r, k in ((-.2, 0, .04, .12, '#f0a93c'), (.02, -.05, .05, .13, '#8fbf55'), (.22, 0, .03, .11, '#e2574c'), (-.08, .1, .14, .1, '#f6cf63'), (.12, .08, .14, .1, '#b5559a'))]; quiet(_m)
    def jar(x, y, r, h, c, c2): [cyl(x, y, h * a, h * b, r * p, mat(c, .6), r * q, bevel=0) for a, b, p, q in ((0, .35, .62, .95), (.35, .62, .95, 1.0), (.62, .88, 1.0, .72))]; cyl(x, y, h * .88, h, r * .78, mat(c2, .6), r * .78); cyl(x, y, h, h + .05, r * .86, mat(teak), bevel=0); one(_m)
    _m = mark(); jar(9.32, 2.85, .34, .5, '#c4693f', '#a8542f'); _m = mark(); jar(10.1, 3.6, .46, 1.0, '#b85c38', '#9c4a2a'); place('ong', 9.32, 2.72, .55, None, 'loaf sit front curl', fd=2.3); place('ong2', 10.1, 3.46, 1.05, 'ong', 'peer loaf sphinx peer')
    box(9.78, 10.4, 3.5, 3.95, 1.86, 1.93, mat(teak), .02); soft(9.8, 10.38, 3.5, 3.92, 1.9, 2.0, mat('#2f8f7d', .95), .7); place('hing', 10.08, 3.55, 2.0, 'ong2', 'hang curl loaf')
    cushion(6.15, 2.15, .5, '#2f8f7d', '#f0c55a'); cushion(8.3, 2.1, .5, '#c8443c', '#f0c55a'); place('pouf', 6.15, 2.0, .2, None, 'knead knead curl loaf belly', soft=1); place('pouf', 8.3, 1.95, .2, soft=1); bowls(6.95, 2.55, '#e2574c', '#ffffff')
    plant(8.95, 4.4, 0, '#4a78b4', 12, .45); ball(4.75, .95, .13, .14, mat('#d9a35a')); _m = mark(); [ring(4.75, .95, .13, .135, .014, mat('#a8683a'), (k * .8, k * 1.2, 0)) for k in range(4)]; quiet(_m); own('ball', 4.45, .98, 'hunt', dir=1); own('post', 5.72, 3.5, 'post', dir=1)
    # 3 the canal: lotus pads to hop along, a coconut palm leaning over, a boat
    box(10.5, 17, 1.15, 6.8, -.4, -.14, mat('#6fc3c9', 1), 0); box(10.5, 17, 4.3, 6.8, -.3, -.12, mat('#58b0bd', 1), 0); box(10.5, 17, 1.0, 1.16, -.3, -.02, mat(dark), 0); _m = mark(); [box(a, a + w, y, y + .05, -.13, -.11, mat('#c7ebec', 1), 0) for a, y, w in ((11.0, 1.6, .5), (12.9, 1.45, .6), (14.6, 2.3, .5), (11.9, 3.9, .6), (13.3, 4.7, .7), (11.0, 5.1, .5), (14.7, 5.5, .6), (12.3, 5.9, .5), (15.0, 1.5, .4))]; quiet(_m)
    for i, (x, y, r) in enumerate(((11.35, 2.35, .46), (12.35, 3.1, .5), (13.45, 3.0, .46), (11.3, 4.4, .3), (12.95, 4.2, .26))):
        _m = mark(); cyl(x, y, -.13, -.02, r, mat('#5ea56c'), r * 1.04, bevel=0); cyl(x, y, -.05, -.015, r * .9, mat('#84c97f'), bevel=0); quiet(_m); one(_m)
        if i < 3: place('pad%d' % (i + 1), x, y - .12, 0, 'pad%d' % i if i else None, ('sit loaf fish lookup' if i else 'sit fish fish look'), **({'fd': .8} if not i else {}))
    _m = mark()
    for x, y in ((10.95, 3.2), (12.0, 2.3), (14.1, 3.9), (13.0, 5.2)): [ball(x + math.cos(k * 1.05) * .09, y + math.sin(k * 1.05) * .09, .05, .1, mat('#f28ab0' if k % 2 else '#f9b9cf'), (.7, .7, 1.2), 1) for k in range(6)]; ball(x, y, .1, .05, mat('#f6cf63'), sub=1)
    quiet(_m); ball(14.95, 4.3, -.35, .75, mat('#8ccf86', 1), (1.25, .9, .6)); T = [(15.05, 4.2, 0), (15.0, 4.2, .9), (14.75, 4.2, 1.7), (14.3, 4.2, 2.5), (13.9, 4.2, 3.15)]; _m = mark(); tube(T, .13, mat('#a5794f', .95)); one(_m); _m = mark(); [ring(15.05 - .0 - (i / 9) ** 1.8 * 1.1, 4.2, .2 + i * .31, .1, .035, mat('#8a6240'), (0, -.1 - i * .07, 0)) for i in range(9)]; quiet(_m)
    for i, a in enumerate((-.35, .15, .7, 1.25, 1.9, 2.45, 2.95, 3.5)):
        cx, cz = 13.88, 3.22; L = 1.15 if i % 2 else 1.3; pts = [(cx + math.cos(a) * L * t, cz + math.sin(a) * L * t * .75 - .55 * t * t) for t in (0, .25, .5, .75, 1)]; w = [.03, .13, .15, .1, .01]; slab([(x, z + k) for (x, z), k in zip(pts, w)] + [(x, z - k) for (x, z), k in reversed(list(zip(pts, w)))], 4.1 + (i % 3) * .06, 4.13 + (i % 3) * .06, mat(['#5ea56c', '#74b97a', '#4f9460'][i % 3]))
    [ball(13.88 + a, 4.0, 3.08 + b, .13, mat(c), sub=2) for a, b, c in ((-.14, 0, '#b8863f'), (.12, -.04, '#8fae4a'), (0, -.14, '#b8863f'))]
    place('islet', 14.6, 3.75, .1, 'pad3', 'sit look up groom'); place('palm', 14.86, 4.0, 1.5, 'islet', 'hang sphinx hang'); place('palm2', 13.95, 4.0, 3.35, 'palm', 'sphinx loaf hang sleep')
    # a house over the water, far off
    box(11.5, 13.0, 7.2, 7.7, .5, 1.35, mat('#d2935c', 1), 0); [box(x, x + .08, 7.2, 7.3, -.1, .5, mat(dark), 0) for x in (11.6, 12.2, 12.85)]; slab([(11.3, 1.3), (13.2, 1.3), (12.6, 2.15), (11.9, 2.15)], 7.05, 7.15, mat(tile)); box(12.1, 12.45, 7.17, 7.2, .7, 1.15, mat('#fff3cf', 1, .5), 0)
    anchor('ride', 12.0, 1.62, -.06); anchor('ride2', 14.9, 1.62, -.06); place('ride', 12.0, 1.6, .06, None, 'ride', fd=.85)
    for i in range(7): x = 10.6 + i * .72; z = 2.9 - math.sin((i + .5) / 7 * math.pi) * .5; LANTERN.append((x, 3.3, z))
    tube([(10.3, 3.3, 2.8)] + [(x, 3.3, z + .1) for x, _, z in LANTERN] + [(16.4, 3.3, 2.9)], .008, mat('#6b5a52')); [ball(x, 3.3, z, .085, BULB, (1, 1, 1.1)) for x, _, z in LANTERN]
    floor((2.5, 1.55, .5), [(5.5, 6.8, 1.2, 2.9), (7.65, 9.75, 1.7, 3), (6.7, 7.8, 2.2, 3), (4.1, 5.1, .7, 1.7), (10.2, 16, .6, 3)], 15.2); META['land'] = [[10.4 * 672 / 15.6, .85]]; META['door'] = [1.5, .5]; META['lanes'] = [.95, 2, 1.45, .4, 2.6, .7]
    NIGHTS = [((2.4, .8, 4.4), 60, '#ffcf9a', (2.4, 3.4, .5)), ((7.8, 1.2, 4.4), 75, '#ffcf9a', (7.8, 3, .4)), ((13, 1, 5), 50, '#ffd9a8', (13, 3.2, 0))]

# =====================================================================================================================================================
elif TH == 'space':   # a station: bunks, the bridge before a wide window, a dome on the moon
    WALL, PAN, FLOOR = ('#dfe3f1', '#d3d8ea'), ('#f7f8fd',), ('#c9cfe2', '#bfc6dc'); steel, deep, mint, pk = '#aab1cc', '#4b4a78', '#5fc9bd', '#ef7fa6'
    box(-.6, 11.8, -.7, 5, -.2, -.012, mat('#a3abc8'), 0)
    for i in range(12): [box(-.5 + i * 1.02, .5 + i * 1.02, -.6 + j * 1.0, .39 + j * 1.0, -.1, 0, mat(('#c9cfe2', '#bfc6dc')[(i + j) % 2], .4), 0) for j in range(6)]
    panel(-.5, 11.9, 0, 4.6, '#dfe3f1', 5.2, .2); [box(-.5 + i * 1.3, -.46 + i * 1.3, 4.985, 5, 0, 4.6, mat('#d3d8ea'), 0) for i in range(10)]; box(-.5, 11.8, 4.93, 5, 0, .14, mat(steel), .01); NEON.append(box(-.5, 11.8, 4.92, 4.94, .17, .22, mat('#8fe6dc', 1, .6), 0))
    # 1 the bunks
    slab([(.2, 0), (4.25, 0), (4.25, 2.75), (4.0, 3.0), (.45, 3.0), (.2, 2.75)], 4.45, 4.98, mat('#f7f8fd'), .03)
    for i, x in enumerate((1.22, 3.22)):
        for j, z in enumerate((.36, 1.72)):
            c = ((pk, '#7f8fe0'), ('#f2c14e', mint))[j][i]; sh_ = [(x - .84, z), (x + .84, z)] + [(x + .84 - .3 + math.cos(a) * .3, z + .65 + math.sin(a) * .3) for a in (0, .5, 1.05, P)] + [(x - .84 + .3 - math.sin(a) * .3, z + .65 + math.cos(a) * .3) for a in (0, .5, 1.05, P)]
            slab([(a + (.07 if a > x else -.07), b + (.07 if b > z + .3 else -.05)) for a, b in sh_], 4.4, 4.46, mat(c)); slab(sh_, 4.36, 4.41, mat(deep)); soft(x - .8, x + .8, 4.24, 4.5, z - .04, z + .12, mat(c, .95), .7); NEON.append(box(x - .5, x + .5, 4.33, 4.35, z + .82, z + .86, mat('#ffe9a9', 1, .7), 0)); _m = mark(); [disc(x + a, 4.35, z + b, .025, '#ffe9a9', .7) for a, b in ((-.55, .6), (-.2, .5), (.3, .62), (.6, .45))]; quiet(_m)
            place(('pod', 'pod2')[j], x + (-.12 if i else .1), 4.2, z + .1, 'pod' if j else None, 'curl sleep side loaf float0'.replace(' float0', ''))
    [place('top', x, 4.5, 3.0, 'pod2', 'hang loaf sphinx curl', run='top') for x in (.95, 2.2, 3.5)]
    [box(x, x + .05, 4.3, 4.36, 0, 3.05, mat(steel), .01) for x in (4.42, 4.86)]; [box(4.42, 4.9, 4.3, 4.35, .3 + i * .36, .35 + i * .36, mat(steel), 0) for i in range(8)]
    # 2 the bridge
    X0, X1, Z0, Z1 = 5.35, 9.55, 1.42, 3.22; q = .5; rr = lambda e: [(X1 + e - q + math.cos(a) * q, Z1 + e - q + math.sin(a) * q) for a in (0, .4, .8, 1.2, P)] + [(X0 - e + q - math.sin(a) * q, Z1 + e - q + math.cos(a) * q) for a in (0, .4, .8, 1.2, P)] + [(X0 - e + q - math.cos(a) * q, Z0 - e + q - math.sin(a) * q) for a in (0, .4, .8, 1.2, P)] + [(X1 + e - q + math.sin(a) * q, Z0 - e + q - math.cos(a) * q) for a in (0, .4, .8, 1.2, P)]
    slab(rr(.16), 4.9, 5, mat('#f7f8fd')); slab(rr(.07), 4.88, 4.91, mat(steel)); SKIES.append(slab(rr(0), 4.86, 4.89, mat('#2b2a5c', 1, .5)))
    _m = _pl = mark(); disc(8.35, 4.84, 2.45, .56, '#f3a0bd', .5); [slab([(8.35 - w, z), (8.35 + w, z), (8.35 + w * .96, z + .09), (8.35 - w * .96, z + .09)], 4.81, 4.825, mat(c, 1, .5)) for z, w, c in ((2.62, .5, '#f8c3d5'), (2.38, .54, '#e27fa5'), (2.14, .44, '#f8c3d5'))]; o = ring(8.35, 4.8, 2.45, .86, .035, mat('#ffe3a8', 1, .5), (P + 1.25, .28, 0)); disc(6.35, 4.84, 2.82, .2, '#79d6cb', .5); disc(6.3, 4.82, 2.86, .07, '#a8ebe2', .5); disc(5.85, 4.84, 2.0, .09, '#ffe9a9', .7); quiet(_m); NEON.extend(o for o in bpy.data.objects if o not in _pl)
    slab([(5.0, 0), (9.9, 0), (9.9, .7), (5.0, .7)], 4.2, 4.95, mat('#8e95bb'), .02); slab([(4.9, .68), (10.0, .68), (10.0, .84), (4.9, .84)], 4.0, 4.98, mat('#f7f8fd'), .03); [box(5.2 + i * 1.55, 6.55 + i * 1.55, 4.16, 4.2, .12, .58, mat('#7a81a8'), .02) for i in range(3)]
    for i, (x, w) in enumerate(((5.4, .9), (6.95, .9), (8.5, .9))): s_ = box(x, x + w, 4.13, 4.17, .2, .5, mat('#35335f', 1), 0); _m = mark(); [NEON.append(box(x + .08 + k * .11, x + .15 + k * .11, 4.11, 4.13, .24, .27 + h, mat((mint, pk, '#ffe9a9')[i], 1, .7), 0)) for k, h in enumerate((.05, .14, .09, .2, .12, .17, .06))]; quiet(_m)
    _m = mark(); [NEON.append(ball(5.2 + i * .31, 4.06, .86, .05, mat((pk, mint, '#ffe9a9', '#7f8fe0')[i % 4], 1, .6), (1.3, 1, .7), 1)) for i in range(16)]; quiet(_m)
    [place('desk', x, 4.25, .86, None, 'back knead back loaf press press') for x in (5.35, 6.42, 8.35, 9.45)]
    cyl(7.35, 2.75, 0, .08, .42, mat(steel), .3); cyl(7.35, 2.75, .08, .36, .09, mat(steel)); soft(6.8, 7.9, 2.95, 3.25, .4, 1.5, mat('#f7f8fd', .8), .6); soft(6.92, 7.78, 2.88, 3.02, .56, 1.38, mat(pk, .95), .6); soft(6.78, 7.92, 2.3, 3.1, .34, .56, mat(pk, .95), .6); [soft(x, x + .2, 2.35, 3.05, .5, .76, mat('#f7f8fd'), .6) for x in (6.66, 7.84)]; place('chair', 7.35, 2.45, .56, None, 'front loaf curl knead salute', fd=2.0)
    # pipes along the ceiling to walk on
    for a, r, c in ((3.56, .15, steel), (3.86, .1, '#c3c9de')): cyl(7.55, 4.62, a - 3.6, a + 3.6, r, mat(c, .4), bevel=0, rot=(0, P, 0)); bpy.context.object.location.z = a
    [cyl(x, 4.6, 3.56 - .06, 3.56 + .06, .19, mat(k), bevel=0, rot=(0, P, 0)) for x, k in ((4.6, mint), (6.1, pk), (7.55, mint), (9.0, pk), (10.4, mint))]; [place('pipe', x, 4.48, 3.7, 'top', 'hang hang sphinx loaf', run='pipe') for x in (4.95, 6.3, 7.7, 9.0)]
    # the lift without weight: whoever steps in floats
    TX = 10.85; box(TX - .7, TX + .7, 4.95, 4.98, .1, 4.4, mat('#cdeef0', 1), 0); [(cyl(TX, 3.95, z, z + .16, .74, mat('#f7f8fd')), NEON.append(cyl(TX, 3.95, z + e, z + e + .05, .66, mat('#8fe6dc', 1, .7), bevel=0))) for z, e in ((0, .15), (4.05, -.05))]; _m = mark(); [tube([(TX + d * .68, 3.7, .2), (TX + d * .68, 3.7, 4.1)], .02, mat('#ffffff')) for d in (-1, 1)]; tube([(TX - .5, 3.4, .5), (TX - .5, 3.4, 3.7)], .017, mat('#ffffff')); quiet(_m); _m = mark(); [ring(TX, 3.9, z, .4, .018, mat('#9fdfe0'), (0, 0, 0)) for z in (.9, 1.7, 2.5, 3.3)]; quiet(_m)
    for i, z in enumerate((.75, 1.8, 2.85)): place('float%d' % i, TX, 3.6, z, 'float%d' % (i - 1) if i else None, 'float float float', glide=1)
    LAMP = (3.2, 4.2, 3.4); SHADES.append(box(1.6, 3.0, 4.6, 4.9, 3.72, 3.86, mat('#fff3d8', 1, .6), .02)); soft(-.2, 0, 3, 3.1, 0, .05, mat(steel))
    cyl(1.0, 1.0, 0, .02, .34, mat(deep), bevel=0); box(.55, .75, .8, 1.2, 0, .3, mat('#f7f8fd'), .03); anchor('ride', 1.0, 1.0, .02); anchor('ride2', 10.2, 1.0, .02); place('ride', 1.0, 1.0, .12, None, 'ride', fd=.8)
    for x, c, c2 in ((2.3, '#7f8fe0', '#ffe9a9'), (5.0, mint, '#ffffff')): cushion(x, 2.3, .52, c, c2); place('pouf', x, 2.15, .2, None, 'knead knead curl loaf belly', soft=1)
    bowls(9.1, 2.5, pk, '#ffffff'); ball(8.7, .55, .13, .14, mat('#ffe9a9', 1)); ring(8.7, .55, .13, .21, .02, mat(pk), (.5, .3, 0)); own('ball', 8.35, .5, 'hunt', dir=1); own('post', 4.42, 3.7, 'post', dir=1)
    # 3 the moon, under a dome
    SKIES.append(box(11.7, 17.5, 8.8, 8.9, -1, 9, mat('#2b2a5c', 1, .5), 0)); box(11.8, 17, -.8, 8.8, -.2, -.02, mat('#8ccf86', 1), 0); box(11.62, 11.92, -.6, 5.2, -.1, .015, mat(steel), .01); box(11.6, 11.94, 4.4, 5.2, 0, 4.6, mat('#f7f8fd'), .02); NEON.append(box(11.72, 11.8, 4.37, 4.4, .2, 4.4, mat('#8fe6dc', 1, .6), 0))
    _m = mark(); disc(13.25, 8.6, 2.2, .62, '#6fb7e8', .6); [ball(13.25 + a, 8.5, 2.2 + b, r, mat('#86cf95', 1, .6), (1.3, .05, .8), 2) for a, b, r in ((-.2, .2, .22), (.25, -.1, .24), (-.2, -.35, .13))]; [box(13.25 + a, 13.25 + a + w, 8.4, 8.42, 2.2 + b, 2.23 + b, mat('#ffffff', 1, .9), 0) for a, b, w in ((-.45, .02, .4), (.0, .38, .3), (.1, -.3, .3))]; quiet(_m); NEON.extend(o for o in bpy.data.objects if o not in _m)
    [ball(x, 7.4, .0, r, mat(c, 1), (1.6, .6, .8), 3) for x, r, c in ((12.6, .55, '#a9a8bd'), (14.2, .75, '#b4b3c8'), (15.6, .6, '#a09fb6'))]
    for x, y, r in ((12.75, 2.75, .56), (13.75, 1.35, .54), (15.0, 1.75, .4), (12.6, .9, .34), (14.95, .5, .3)): cyl(x, y, -.03, .05, r, mat('#cfcfdf', 1), r * .84, bevel=0); cyl(x, y, .03, .055, r * .74, mat('#a3a2b8', 1), bevel=0)
    place('crater', 12.75, 2.6, .05, None, 'curl belly loaf side', fd=2.4); place('crater', 13.75, 1.2, .05, fd=1.0)
    # a rocket and the stairs beside it
    RX = 15.0; [slab([(RX + d * .32, .75), (RX + d * .72, .2), (RX + d * .72, .0), (RX + d * .3, .3)], 3.6, 3.7, mat(pk)) for d in (-1, 1)]; cyl(RX, 3.7, .12, .3, .2, mat(deep), .3); _m = mark(); [cyl(RX, 3.7, a, b, p, mat('#f7f8fd'), r, bevel=0) for a, b, p, r in ((.3, 1.0, .34, .44), (1.0, 1.9, .44, .42), (1.9, 2.35, .42, .3))]; one(_m); cyl(RX, 3.7, 2.35, 2.95, .3, mat(pk), .06, bevel=0); cyl(RX, 3.7, .95, 1.05, .45, mat(pk), bevel=0); disc(RX, 3.24, 1.62, .27, steel); disc(RX, 3.2, 1.62, .21, deep); ball(RX, 3.7, 3.0, .07, mat('#ffe9a9', 1))
    place('port', RX, 3.1, 1.46, 'gan', 'peek peek peek'); GX = 13.95; [box(x, x + .06, 3.9, 3.96, 0, 2.3, mat(steel), .01) for x in (GX - .42, GX + .36)]; _m = mark(); [tube([(GX - .39, 3.93, z), (GX + .39, 3.93, z + .5)], .016, mat(steel)) for z in (.1, .75, 1.4)]; quiet(_m)
    for i, z in enumerate((.72, 1.4, 2.3)): k = (-.1, .05, -.05)[i]; box(GX - .45 + k, GX + .45 + k, 3.45, 4.05, z - .1, z - .03, mat(steel), .01); soft(GX - .43 + k, GX + .43 + k, 3.46, 4.0, z - .06, z, mat((mint, '#ffe9a9', pk)[i], .95), .6)
    place('gan0', GX - .1, 3.55, .72, None, 'loaf sit curl'); place('gan', GX + .05, 3.55, 1.4, 'gan0', 'hang loaf sphinx'); place('gan2', GX - .05, 3.55, 2.3, 'gan', 'hang back sphinx')
    cyl(12.55, 4.5, 0, 2.3, .06, mat(steel)); o = ball(12.55, 4.45, 2.62, .5, mat('#f7f8fd'), (1, .8, .42)); cyl(12.55, 4.35, 2.66, 2.72, .46, mat('#c9cfe2'), bevel=0); tube([(12.75, 4.6, 2.7), (12.98, 4.6, 3.15)], .02, mat(steel)); ball(12.98, 4.6, 3.17, .06, BULB); LANTERN.append((12.98, 4.4, 3.17)); place('dish', 12.5, 4.2, 2.68, 'gan2', 'curl sleep loaf')
    tube([(12.2, 3.6, 0), (12.2, 3.6, 1.35)], .022, mat('#ffffff')); slab([(12.2, .95), (12.82, .95), (12.82, 1.35), (12.2, 1.35)], 3.58, 3.6, mat(pk)); _m = mark(); paw(12.51, 3.55, 1.09, .055, mat('#ffffff')); quiet(_m)
    tube([(11.8, 5.6, 2.75), (12.7, 5.6, 3.35), (14.0, 5.6, 3.7), (15.3, 5.6, 3.4), (16.4, 5.6, 2.8)], .045, mat('#f7f8fd'))
    floor((2.5, 1.75, .45), [(1.6, 5.7, 1.9, 2.9), (6.5, 8.2, 2.0, 3), (8.6, 10.2, 2.2, 3), (11.2, 12.2, 0, 3), (12.0, 13.5, 2.0, 3.2), (13.0, 14.5, .7, 2), (8.0, 9.2, 0, .8), (14.4, 15.6, 0, 3)], 15.3); META['moon'] = 11.8 * 672 / 15.6; META['lanes'] = [2, .4, 1.75, 2.6]
    NIGHTS = [((2.4, .8, 4.6), 55, '#c9c4ff', (2.4, 4, .8)), ((7.4, 1.0, 4.6), 80, '#ffd6b8', (7.4, 3.6, .5)), ((13.6, 1.0, 5), 70, '#c4d2ff', (13.6, 3, .3))]

# =====================================================================================================================================================
elif TH == 'library':  # shelves to the ceiling, a gallery to walk along, a great window, a corner of parcels
    WALL, PAN, FLOOR = ('#eadcc4', '#e3d3b8'), (), ('#a9744c', '#a16c45', '#b07c54'); wood, dk, brass, green = '#8a5636', '#643b25', '#d8a546', '#4f7a66'
    SPINE = ['#a3574a', '#5f7f70', '#b98c55', '#6d6a93', '#b5795f', '#d3bd92', '#7f4f63', '#5c7fa0']
    box(-.6, 16.3, -.7, 5, -.2, -.012, mat('#835433'), 0); planks(-.6, 16.2, -.6, 5, ['#a9744c', '#a16c45', '#b07c54'], .4); panel(-.5, 16.2, 0, 4.6, '#eadcc4', 5.2, .2); [box(-.4 + i * .5, -.3 + i * .5, 4.99, 5, 1, 4.6, mat('#e3d3b8'), 0) for i in range(34)]
    def case(x0, x1, z0, z1, n, y0=4.55, seed=0):
        box(x0, x1, 4.94, 4.99, z0, z1, mat(dk), 0); [box(x, x + .08, y0, 4.98, z0, z1, mat(wood), .01) for x in (x0, x1 - .08)]; h = (z1 - z0) / n
        for i in range(n): box(x0 + .06, x1 - .06, y0, 4.98, z0 + i * h, z0 + i * h + .05, mat(wood), 0); books(x0 + .1, x1 - .1, y0 + .06, 4.9, z0 + i * h + .05, h * .78, SPINE)
        box(x0 - .02, x1 + .02, y0 - .03, 4.98, z1 - .05, z1 + .03, mat(wood), .01)
    # 1 the fire, armchairs, the gallery over them
    case(-.4, 1.05, 0, 2.0, 4); case(3.75, 5.05, 0, 2.0, 4); [case(a, b, 2.3, 4.25, 4, 4.7) for a, b in ((-.4, 1.5), (1.55, 3.4), (3.45, 5.3))]
    st = '#d9cec2'; box(1.2, 3.6, 4.4, 4.98, 0, 1.12, mat(st), .02); box(1.7, 3.1, 4.36, 4.42, 0, .84, mat('#3a2630', 1, .3), 0); box(1.05, 3.75, 4.25, 4.98, 1.12, 1.24, mat(wood), .02); _m = mark(); [box(a, a + .34, 4.38, 4.4, z, z + .16, mat('#c9bcae'), 0) for a in (1.27, 3.19) for z in (.1, .36, .62, .88)]; quiet(_m)
    NEON.append(slab([(1.98, .1), (2.82, .1), (2.74, .36), (2.58, .3), (2.45, .66), (2.3, .34), (2.12, .5), (2.05, .3)], 4.3, 4.34, mat('#ef8a3c', 1, .8))); NEON.append(slab([(2.15, .1), (2.65, .1), (2.52, .28), (2.42, .42), (2.28, .24)], 4.27, 4.3, mat('#ffd66b', 1, .9))); cyl(2.4, 4.24, .02, .12, .1, mat(dk)); [box(1.9, 2.9, 4.22, 4.3, .04, .12, mat(dk), .02)]
    LAMP = (2.4, 3.5, .7); [place('mantel', x, 4.3, 1.24, 'arm', 'curl loaf hang side') for x in (1.6, 3.15)]; panel(1.95, 2.9, 1.27, 1.72, brass, 4.98, .04); panel(2.01, 2.84, 1.32, 1.67, '#f3dfc0', 4.93, .02); _m = mark(); paw(2.42, 4.9, 1.44, .06, mat('#c98a5a')); quiet(_m)
    for x, c, c2 in ((.95, '#b5564c', '#c96a5c'), (3.85, green, '#64917b')):
        soft(x - .55, x + .55, 3.0, 3.35, .2, 1.12, mat(c, .95), .6); soft(x - .55, x + .55, 2.35, 3.15, .2, .48, mat(c2, .95), .6); [soft(x + d * .52 - .14, x + d * .52 + .14, 2.35, 3.25, .16, .72, mat(c, .95), .7) for d in (-1, 1)]; [cyl(x + d * .45, 2.5, 0, .2, .04, mat(dk)) for d in (-1, 1)]; place('arm', x, 2.6, .48, None, 'curl knead side loaf belly', fd=2.1); place('armtop', x, 3.05, 1.12, 'arm', 'hang sphinx loaf')
    cyl(2.4, 2.0, 0, .025, 1.15, mat('#7f4f63', .98), seg=64); cyl(2.4, 2.0, .02, .032, .98, mat('#e9cfa4', .98), seg=64, bevel=0); cyl(2.4, 2.0, .03, .038, .82, mat('#94607a', .98), seg=64, bevel=0)
    box(-.5, 5.7, 4.0, 4.98, 2.06, 2.2, mat(wood), .02); box(-.5, 5.72, 3.97, 4.02, 2.12, 2.22, mat(brass), .01); [slab([(x, 2.06), (x + .3, 2.06), (x, 1.76)], 4.3, 4.4, mat(dk)) for x in (1.08, 3.72)]
    [place('bal', x, 4.15, 2.2, 'st3', 'loaf sit read hang curl side', run='bal') for x in (.55, 1.65, 2.75, 3.85, 4.95)]
    # great books, a stair of them
    def pile(x, y, w, d, zs, cols, name=None, via=None, do=None, fd=None, z=0):
        for i, h in enumerate(zs): k = (.05, -.04, .03, -.02)[i % 4]; box(x - w / 2 + k, x + w / 2 + k, y - d / 2, y + d / 2, z, z + h, mat(cols[i % len(cols)], .8), .02); box(x - w / 2 + k + .05, x + w / 2 + k - .0, y - d / 2 - .012, y - d / 2, z + .04, z + h - .04, mat('#f6ecd6'), 0); QUIET.append(bpy.context.object); z += h
        if name: place(name, x, y - d * .2, z, via, do, **({'fd': fd} if fd else {}))
    pile(5.45, 3.05, 1.0, .7, (.2, .2), ['#5c7fa0', '#a3574a'], 'st1', None, 'loaf curl sit', 2.5); pile(6.05, 3.5, .95, .7, (.24, .2, .24, .2), [green, '#d3bd92', '#6d6a93', '#b98c55'], 'st2', 'st1', 'loaf sphinx'); pile(6.45, 4.2, .85, .7, (.25, .25, .25, .22, .25, .25), ['#a3574a', '#5c7fa0', '#d3bd92', green, '#b5795f', '#6d6a93'], 'st3', 'st2', 'hang loaf')
    # 2 the window, its seat, a long table to read at
    X0, X1 = 7.35, 9.65; XM = (X0 + X1) / 2; arc = lambda r, n=14: [(XM + math.cos(math.pi * i / n) * r, 2.75 + math.sin(math.pi * i / n) * r) for i in range(n + 1)]
    slab([(X0 - .14, .95), (X1 + .14, .95)] + arc(1.29), 4.9, 5, mat(wood)); SKIES.append(slab([(X0, 1.0), (X1, 1.0)] + arc(1.15), 4.87, 4.91, mat('#a9d8f7', 1, .6))); _m = mark(); [ball(X0 + a, 4.86, 1.05 + b, r, mat(c, 1, .5), (1.2, .05, .8), 2) for a, b, r, c in ((.3, .05, .42, '#7fc08a'), (1.0, -.05, .4, '#93cf96'), (1.7, .02, .46, '#7fc08a'), (2.1, -.05, .3, '#93cf96'))]; box(X0 + .02, X1 - .02, 4.84, 4.86, 1.0, 1.02, mat(wood), 0); quiet(_m); clouds(7.75, 2.75, 4.85, 1); clouds(8.75, 3.1, 4.85, .8)
    box(X0 - .16, X1 + .16, 4.78, 4.95, .74, 1.0, mat(wood), .01)
    [box(x - .035, x + .035, 4.8, 4.86, 1.0, 2.8 if abs(x - XM) > .1 else 3.9, mat(wood), 0) for x in (X0 + .02, X0 + .77, XM + .38, X1 - .02)]; [box(X0, X1, 4.8, 4.86, z, z + .06, mat(wood), 0) for z in (1.75, 2.72)]
    box(X0 - .45, X1 + .45, 4.05, 4.98, 0, .56, mat(green), .02); box(X0 - .5, X1 + .5, 3.98, 4.98, .54, .62, mat(wood), .02); [box(X0 - .3 + i * .97, X0 + .57 + i * .97, 4.03, 4.06, .1, .46, mat('#5d8a75'), .02) for i in range(3)]; soft(X0 - .38, X1 + .38, 4.02, 4.86, .6, .76, mat('#b5564c', .95), .7); [place('seat', x, 4.2, .76, 'desk', 'back back back curl loaf sphinx side') for x in (7.35, 8.25, 9.15)]
    for x in (X0 - .32, X1 + .32): [tube([(x + k * .09, 4.7 - (k % 2) * .05, 4.4), (x + k * .09, 4.68, 2.4), (x + k * .07, 4.7, .72)], .06, mat('#a3574a' if k % 2 else '#b5695a', .95)) for k in (-1, 0, 1)]
    box(6.35, 9.9, 1.9, 2.75, .56, .66, mat(wood), .02); [box(x, x + .12, y, y + .12, 0, .56, mat(dk), .01) for x in (6.45, 9.68) for y in (1.95, 2.58)]; box(6.5, 9.75, 1.95, 2.0, .44, .56, mat(dk), 0)
    slab([(7.72, .69), (8.2, .66), (8.68, .69), (8.68, .73), (8.2, .7), (7.72, .73)], 1.98, 2.5, mat('#fbf4e2')); cyl(7.25, 2.5, .66, .7, .13, mat(brass)); tube([(7.25, 2.5, .7), (7.25, 2.5, 1.06)], .018, mat(brass)); SHADES.append(soft(7.0, 7.5, 2.4, 2.62, 1.02, 1.2, mat('#7fd0a0', 1, .5), .8)); LANTERN.append((7.25, 2.3, .98)); pile(9.55, 2.45, .42, .4, (.1, .09, .1), SPINE, z=.66); cyl(8.95, 2.55, .66, .82, .07, mat('#ffffff')); ring(9.03, 2.55, .75, .045, .014, mat('#ffffff'))
    [place('desk', x, 2.05, .7, None, d, fd=1.55) for x, d in ((6.72, 'read loaf sit'), (8.2, 'read loaf curl belly'), (9.2, 'read loaf sit'))]
    tube([(8.5, 3.4, 4.6), (8.5, 3.4, 3.9)], .014, mat(dk)); ring(8.5, 3.4, 3.62, .72, .035, mat(brass), (0, 0, 0)); [tube([(8.5, 3.4, 3.95), (8.5 + d * .7, 3.4, 3.64)], .012, mat(brass)) for d in (-1, 1)]; [(ball(8.5 + math.cos(k * 1.05) * .72, 3.4 + math.sin(k * 1.05) * .5, 3.74, .07, BULB), LANTERN.append((8.5 + math.cos(k * 1.05) * .72, 3.2, 3.7)) if k % 2 else 0) for k in range(6)]
    # 3 a globe, a clock, the far gallery, parcels of new books
    GX = 10.75; cyl(GX, 3.35, 0, .06, .34, mat(wood)); cyl(GX, 3.35, .06, .5, .06, mat(wood)); _m = mark(); ball(GX, 3.35, .95, .44, mat('#74b8d8', .7)); one(_m); _m = mark(); [ball(GX + a, 3.0, .95 + b, r, mat('#8fc58a'), (1.1, .25, .8), 2) for a, b, r in ((-.15, .16, .17), (.16, -.06, .17), (-.14, -.22, .1))]; quiet(_m); ring(GX, 3.35, .95, .5, .025, mat(brass), (P, .35, 0)); place('globe', GX, 3.2, 1.42, None, 'spin loaf spin', fd=2.6)
    CX = 11.62; box(CX - .32, CX + .32, 4.45, 4.95, 0, 2.5, mat(dk), .02); box(CX - .36, CX + .36, 4.4, 4.96, 0, .3, mat(wood), .02); box(CX - .4, CX + .4, 4.38, 4.97, 2.5, 2.62, mat(wood), .02); disc(CX, 4.42, 2.1, .25, '#fbf4e2'); disc(CX, 4.4, 2.1, .03, dk); _m = mark(); box(CX - .012, CX + .012, 4.38, 4.4, 2.1, 2.27, mat(dk), 0); box(CX, CX + .13, 4.38, 4.4, 2.09, 2.115, mat(dk), 0); quiet(_m); box(CX - .2, CX + .2, 4.42, 4.46, .5, 1.68, mat('#caa06e'), 0); tube([(CX, 4.4, 1.6), (CX + .05, 4.4, .95)], .014, mat(brass)); disc(CX + .05, 4.39, .88, .09, brass); place('clock', CX, 4.5, 2.62, 'globe', 'loaf curl hang')
    [case(a, b, 2.3, 4.25, 4, 4.7) for a, b in ((12.15, 13.85), (13.9, 15.75))]; box(12.05, 16.2, 4.0, 4.98, 2.06, 2.2, mat(wood), .02); box(12.03, 16.2, 3.97, 4.02, 2.12, 2.22, mat(brass), .01); box(12.1, 12.26, 4.02, 4.18, 0, 2.06, mat(wood), .01); [place('bal2', x, 4.15, 2.2, 'clock', 'read hang loaf curl sit', run='bal2') for x in (12.65, 13.75, 14.85)]
    case(14.35, 15.75, 0, 1.95, 4); disc(13.35, 4.95, 1.15, .5, wood); SKIES.append(disc(13.35, 4.93, 1.15, .42, '#a9d8f7', .6)); [box(13.33, 13.37, 4.88, 4.91, .73, 1.57, mat(wood), 0), box(12.93, 13.77, 4.88, 4.91, 1.13, 1.17, mat(wood), 0)]
    kb = mat('#d3a46c', .9); [(box(a, b, 3.6, 4.2, 0, h, kb, .01), box((a + b) / 2 - .06, (a + b) / 2 + .06, 3.58, 3.6, 0, h, mat('#e9cfa0'), 0)) for a, b, h in ((12.45, 13.2, .55),)]; place('crate', 12.82, 3.72, .55, None, 'loaf curl sit'); [own('box', x, y, 'box box box') for x, y in ((13.35, 2.45), (12.15, 1.7))]
    soft(14.1, 15.3, 2.55, 3.55, 0, .5, mat('#6d6a93', .98), .8); soft(14.2, 15.2, 3.0, 3.6, .3, .8, mat('#7f7ca6', .98), .8); place('bag', 14.7, 2.75, .46, None, 'knead curl side belly loaf', fd=2.1); plant(15.35, 3.95, 0, '#c4693f', 12, .5); own('post', 12.42, 3.72, 'post', dir=-1)
    anchor('ride', 3.6, 1.0, .02); anchor('ride2', 14.2, 1.0, .02); place('ride', 3.6, 1.0, .16, None, 'ride', fd=.8); bowls(10.35, 1.85, '#b5564c', '#ffffff'); ball(5.7, 1.95, .13, .14, mat('#e2574c')); tube([(5.8, 1.9, .02), (6.05, 1.75, .012), (6.2, 2.0, .012)], .012, mat('#e98a7c')); own('ball', 5.35, 1.95, 'hunt', dir=1)
    floor((2.5, 1.75, .45), [(.2, 1.7, 2.1, 3), (3.1, 4.6, 2.1, 3), (4.8, 6.1, 1.4, 2.9), (6.0, 10.3, 1.4, 3), (9.8, 11.4, 1.4, 3), (11.6, 12.7, 1.3, 2.2), (12.8, 15.5, 2.0, 3)], 15.2); META['door'] = [1.4, 1.4]; META['lanes'] = [1.6, .4, 1.75]
    NIGHTS = [((2.4, 1.0, 4.6), 55, '#ffc68a', (2.4, 3.6, .8)), ((8.2, 1.0, 4.6), 80, '#ffcf9a', (8.2, 3.2, .5)), ((13.4, 1.0, 4.6), 65, '#ffcf9a', (13.4, 3.6, .8))]

# =====================================================================================================================================================
elif TH == 'stage':   # behind a concert: mirrors with bulbs, cases and a lighting truss, the stage itself
    WALL, PAN, FLOOR = ('#9a8fb3', '#9287ac'), (), ('#b9b0c8', '#b2a9c2'); case_, silver, pk, mint, gold = '#5a5378', '#c9cbdc', '#ef6f9f', '#5fc9bd', '#f2c14e'
    box(-.7, 16.4, -.7, 5, -.2, -.012, mat('#948bab'), 0)
    for i in range(16): [box(-.6 + i * 1.04, .43 + i * 1.04, -.6 + j * 1.0, .39 + j * 1.0, -.1, 0, mat(('#b9b0c8', '#b2a9c2')[(i + j) % 2], .6), 0) for j in range(6)]
    panel(-.5, 16.2, 0, 4.6, '#9a8fb3', 5.2, .2); [panel(-.5 + i * .7 + (j % 2) * .35, .12 + i * .7 + (j % 2) * .35, .12 + j * .3, .36 + j * .3, '#9287ac', 5, .006) for j in range(15) for i in range(15) if (i * 5 + j * 3) % 4 == 0]; box(-.5, 10, 4.93, 5, 0, .12, mat(case_), 0)
    # 1 the dressing table
    box(.35, 3.75, 4.05, 4.95, .6, .72, mat('#f6eef4'), .02); [box(a, b, 4.12, 4.9, 0, .6, mat('#e8dbe6'), .01) for a, b in ((.42, 1.1), (3.0, 3.68))]; [(box(a + .06, b - .06, 4.09, 4.12, z, z + .22, mat('#f6eef4'), .01), ball((a + b) / 2, 4.07, z + .11, .03, mat(gold), sub=1)) for a, b in ((.42, 1.1), (3.0, 3.68)) for z in (.05, .31)]
    for i, x in enumerate((.95, 2.05, 3.15)): box(x - .48, x + .48, 4.86, 4.98, .8, 2.05, mat('#ffffff'), .03); box(x - .36, x + .36, 4.84, 4.87, .92, 1.93, mat('#bfe0ec'), 0); _m = mark(); slab([(x - .3, 1.3), (x + .1, 1.85), (x + .22, 1.85), (x - .3, 1.14)], 4.82, 4.84, mat('#dff1f6')); quiet(_m); [(ball(x + d * .42, 4.8, z, .05, BULB, sub=2)) for d in (-1, 1) for z in (.95, 1.25, 1.55, 1.85)]; [ball(x + a, 4.8, 1.99, .05, BULB, sub=2) for a in (-.2, 0, .2)]; place('van', x, 4.2, .72, None, 'mirror mirror loaf groom')
    _m = mark(); [cyl(x, 4.6, .72, .72 + h, .05, mat(c)) for x, h, c in ((1.42, .16, pk), (1.55, .22, '#7f8fe0'), (2.55, .2, mint), (2.68, .13, gold))]; quiet(_m)
    shelf(1.0, 2.62, 1.0, pk, 'k1', 'van', 'curl loaf hang', '#6d648c'); shelf(2.6, 2.95, 1.0, mint, 'k2', 'k1', 'curl hang sphinx', '#6d648c')
    # a rail of costumes
    [box(x, x + .06, 3.9, 3.96, 0, 1.78, mat(silver), .01) for x in (4.0, 5.15)]; cyl(4.6, 3.93, 1.8 - .66, 1.8 + .66, .045, mat(silver), bevel=0, rot=(0, P, 0)); [box(x - .1, x + .16, 3.6, 4.25, 0, .08, mat(case_), .02) for x in (4.0, 5.15)]
    for i, (c, c2, h) in enumerate(((pk, '#ffffff', .62), ('#7f8fe0', '#ffe9a9', .8), (mint, '#ffffff', .62))):   # stage dresses on hangers
        x = 4.24 + i * .37; y = 3.86 - i * .02; _m = mark(); slab([(x - .1, 1.68), (x + .1, 1.68), (x + .07, 1.32), (x - .07, 1.32)], y, y + .012, mat(c)); slab([(x - .1, 1.68), (x - .17, 1.52), (x - .1, 1.48)], y, y + .012, mat(c)); slab([(x + .1, 1.68), (x + .17, 1.52), (x + .1, 1.48)], y, y + .012, mat(c)); slab([(x - .08, 1.32), (x + .08, 1.32), (x + .19, 1.1), (x + .21, h), (x - .21, h), (x - .19, 1.1)], y, y + .012, mat(c)); one(_m); _m = mark(); [box(x - w, x + w, y - .012, y, z, z + .06, mat(c2), 0) for z, w in ((h + .02, .205), (1.29, .075))]; quiet(_m); tube([(x, 3.9, 1.8), (x, 3.9, 1.68)], .01, mat(silver))
    place('rail', 4.6, 3.85, 1.86, 'van', 'hang hang sphinx'); own('post', 3.95, 3.35, 'post', dir=1)
    # 2 flight cases, a scaffold, the truss
    def flight(x0, x1, y0, y1, z0, z1, c, name=None, via=None, do=None, pad=None):
        box(x0, x1, y0, y1, z0, z1, mat(c), .02); _m = mark(); [box(a, a + .06, y0 - .015, y0, z0, z1, mat(silver), 0) for a in (x0, x1 - .06)]; [box(x0, x1, y0 - .015, y0, z, z + .05, mat(silver), 0) for z in (z0, z1 - .05, z0 + (z1 - z0) * .62)]; [box(a, a + .14, y0 - .03, y0 - .015, z0 + (z1 - z0) * .56, z0 + (z1 - z0) * .56 + .12, mat(gold), 0) for a in (x0 + (x1 - x0) * .25, x0 + (x1 - x0) * .65)]; quiet(_m)
        if pad: soft(x0 + .05, x1 - .05, y0 + .04, y1 - .04, z1 - .04, z1 + .07, mat(pad, .95), .6)
        if name: place(name, (x0 + x1) / 2, y0 + .25, z1 + (.07 if pad else 0), via, do)
    flight(5.6, 6.75, 3.3, 4.2, .08, .62, case_, 'fc1', None, 'loaf sit curl'); flight(6.55, 7.65, 3.9, 4.8, .08, .66, '#4f6c86'); flight(6.6, 7.6, 3.9, 4.8, .66, 1.2, case_, 'fc2', 'fc1', 'loaf curl sphinx', pk); flight(7.7, 8.75, 4.0, 4.9, .08, .95, '#7d5478'); flight(7.75, 8.7, 4.0, 4.9, .95, 1.85, '#4f6c86', 'fc3', 'fc2', 'hang loaf curl', gold); [cyl(x, 3.35, 0, .08, .07, mat('#3a3450'), bevel=0) for x in (5.7, 6.6)]
    _m = mark(); star = lambda x, y, z, r, c, e=0: slab([(x + math.cos(P + k * math.pi / 5) * r * (1 if k % 2 == 0 else .45), z + math.sin(P + k * math.pi / 5) * r * (1 if k % 2 == 0 else .45)) for k in range(10)], y, y + .012, mat(c, 1, e)); star(8.22, 3.95, 1.4, .17, gold); star(7.1, 3.85, .9, .12, '#ffffff'); quiet(_m)
    [box(x, x + .06, y, y + .06, 0, 3.3, mat(silver), .01) for x in (8.95, 9.75) for y in (4.1, 4.75)]; _m = mark(); [tube([(8.98, 4.08, z), (9.78, 4.08, z + .72)], .016, mat(silver)) for z in (.1, .95, 1.75)]; quiet(_m); box(8.9, 9.86, 4.05, 4.85, 2.5, 2.57, mat(silver), .01); soft(8.94, 9.82, 4.07, 4.8, 2.54, 2.64, mat(mint, .95), .6); place('scaf', 9.38, 4.2, 2.64, 'fc3', 'hang loaf sphinx')
    [cyl(10.4, y, z - 6.2, z + 6.2, .045, mat(silver), bevel=0, rot=(0, P, 0)) or setattr(bpy.context.object.location, 'z', z) for y, z in ((4.3, 3.58), (4.3, 3.24))]; _m = mark(); [tube([(4.3 + i * .35, 4.3, 3.24 if i % 2 else 3.58), (4.65 + i * .35, 4.3, 3.58 if i % 2 else 3.24)], .018, mat(silver)) for i in range(35)]; quiet(_m)
    [place('truss', x, 4.2, 3.63, 'scaf', 'hang hang sphinx loaf lookup', run='truss') for x in (5.1, 6.4, 7.7, 9.0, 10.3, 11.6, 12.9, 14.2)]
    for x, c in ((5.75, pk), (7.05, mint), (10.95, gold), (12.25, pk), (13.55, '#7f8fe0'), (14.85, mint)): cyl(x, 4.2, 2.86, 3.14, .15, mat('#3f3958'), .11, bevel=0); NEON.append(cyl(x, 4.2, 2.8, 2.87, .17, mat(c, 1, .7), .15, bevel=0)); a, b = px(x, 4.2, 2.8), px(12.6 + (x - 12.6) * .5 if x > 10 else x, 2.4, .1); BEAM.append([a[0], a[1], b[0], b[1], 5, 34, c])
    # 3 the stage
    SX = 10.35; box(SX, 16.4, 1.6, 5, 0, .36, mat('#3f3958'), .01); planks(SX, 16.4, 1.55, 4.95, ['#d9a878', '#d2a071', '#deb084'], .42, z=.42); NEON.append(box(SX, 16.4, 1.53, 1.56, .2, .27, mat('#ff9cc0', 1, .8), 0)); _m = mark(); [NEON.append(box(SX + .12 + i * .3, SX + .2 + i * .3, 1.53, 1.56, .08, .13, mat('#ffe9a9', 1, .8), 0)) for i in range(20)]; quiet(_m); box(9.8, SX, 1.75, 3.0, 0, .2, mat('#c99566'), .02); box(9.8, SX, 1.73, 1.76, .0, .13, mat('#3f3958'), 0)
    LED = box(10.55, 14.75, 4.9, 4.98, .8, 3.0, mat('#3a2f63', 1), .01); _m = mark()
    for i in range(14):
        for j in range(7): t = (i / 13 + j / 6) / 2; c = [int(a + (b - a) * t) for a, b in zip((239, 111, 159), (111, 127, 224))]; k = .84 + .1 * ((i + j) % 2); NEON.append(box(10.62 + i * .291, 10.88 + i * .291, 4.87, 4.9, .87 + j * .3, 1.14 + j * .3, mat('#%02x%02x%02x' % tuple(int(v * k) for v in c), 1, .6), 0))
    heart = lambda x, z, r, c, y=4.84: NEON.append(slab([(x + r * .062 * 16 * math.sin(t) ** 3, z + r * .062 * (13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t))) for t in [k * math.pi / 14 for k in range(28)]], y - .015, y, mat(c, 1, .9))); heart(12.65, 2.0, .62, '#fff0f6'); heart(12.65, 2.0, .42, '#ff7fae', 4.81); [heart(x, z, r, '#ffd3e2') for x, z, r in ((11.2, 2.55, .2), (14.1, 2.5, .22), (11.4, 1.5, .16), (13.95, 1.45, .17))]; quiet(_m)
    for k in range(6): x = 14.95 + k * .2; tube([(x, 4.72 - (k % 2) * .07, 4.5), (x, 4.7, 2.4), (x - .03, 4.72 - (k % 2) * .06, .46)], .12, mat('#c23f56' if k % 2 else '#ab3249', .95))
    _m = mark(); cyl(14.1, 3.75, .82 - .22, .82 + .22, .3, mat(pk), rot=(P, 0, 0)); one(_m); disc(14.1, 3.48, .82, .25, '#ffffff'); star(14.1, 3.44, .82, .13, gold); [(cyl(14.1 + d * .4, 3.7, 1.0, 1.2, .18, mat(pk)), cyl(14.1 + d * .4, 3.7, 1.2, 1.225, .18, mat('#ffffff'), bevel=0)) for d in (-1, 1)]; [(tube([(14.1 + d * .72, 3.85, .42), (14.1 + d * .72, 3.85, 1.55)], .015, mat(silver)), cyl(14.1 + d * .72, 3.85, 1.55, 1.575, .26, mat(gold), bevel=0)) for d in (-1, 1)]; place('drum', 14.1, 3.5, 1.2, 'st', 'drum drum drum loaf')
    flight(10.45, 11.35, 4.0, 4.7, .42, 1.32, '#3f3958'); [disc(10.9, 3.97, z, r, c) for z, r, c in ((.86, .27, '#6d648c'), (.86, .12, '#4a4468'))]; place('amp', 10.9, 4.15, 1.32, 'st', 'loaf hang curl'); tube([(12.2, 2.95, .42), (12.2, 2.95, 1.12)], .018, mat(silver)); ball(12.2, 2.92, 1.17, .07, mat('#3a3450')); cyl(12.2, 2.95, .42, .45, .15, mat('#3a3450'), bevel=0)
    place('step', 10.07, 2.2, .2, None, 'sit loaf wave', fd=1.6); [place('st', x, 2.15, .42, 'step', 'sing dance dance wave dance', run='st') for x in (10.85, 11.9, 12.95, 14.0, 15.0)]; anchor('swing', 12.65, 3.75, 1.75); anchor('swingtop', 12.65, 3.75, 3.24); place('swing', 12.65, 3.65, 1.75, 'amp', 'swing swing swing')
    LAMP = (2, 4, 2.2); _m = mark()
    for x, y, r, c in ((2.35, 2.35, .5, '#3f3958'), (6.6, 2.2, .52, '#c2543f')): [ring(x, y, .04 + k * .055, r - k * .05, .05, mat(c), (0, 0, 0)) for k in range(3)]; cyl(x, y, 0, .06, r * .7, mat('#8f86a8'), bevel=0); place('coil', x, y - .15, .1, None, 'curl knead loaf belly curl', soft=1)
    quiet(_m); bowls(8.35, 2.3, pk, '#ffffff'); ball(4.55, 1.9, .13, .14, mat(gold)); star(4.55, 1.74, .13, .09, '#ffffff'); own('ball', 4.2, 1.88, 'hunt', dir=1); anchor('ride', 1.0, 1.0, .02); anchor('ride2', 9.3, 1.0, .02); place('ride', 1.0, 1.0, .12, None, 'ride', fd=.8)
    _m = mark(); tube([(6.9, 2.0, .015), (7.3, 1.5, .015), (7.9, 1.6, .015), (8.6, 1.35, .015), (9.4, 1.7, .015), (9.85, 1.5, .015)], .018, mat('#c2543f')); quiet(_m)
    [own('pit', x, y, 'cheer cheer cheer lookup sit') for x, y in ((10.9, 1.15), (12.2, 1.15), (13.5, 1.15), (14.8, 1.15), (11.5, .45), (12.85, .45), (14.2, .45))]
    floor((2.5, 1.75, .45), [(1.6, 3.1, 1.6, 3.2), (3.7, 5.0, 1.4, 2.2), (5.9, 7.3, 1.5, 3), (7.8, 9.4, 2.0, 3), (9.6, 16, -1, 4)], 15.2); META['land'] = [[9.7 * 672 / 15.6, 1.2]]; META['door'] = [1.4, .6]; META['lanes'] = [2, .4, .75, 1.75, 2.6]
    NIGHTS = [((2.4, 1.0, 4.6), 60, '#ffc8a8', (2.4, 3.8, .8)), ((7.2, 1.0, 4.6), 55, '#c7b8ff', (7.2, 3.6, .8)), ((12.8, .6, 4.8), 95, '#ffc0dc', (12.8, 3, .4))]

else: exec(compile(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'cat-rooms-2.py')).read(), 'cat-rooms-2.py', 'exec'))   # the eight that came after

exec(compile(_src[_src.index('# ---- camera'):], 'cat-room.py', 'exec'))
