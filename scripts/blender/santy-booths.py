"""The other seven booths of the Santy Factory, modelled in Blender (the owner's word, 24 Dec 2026: to match Santy Sprinkle Party!).
  /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --python scripts/blender/santy-booths.py -- <key> lib/three/booth-<key>-1.bin [out.blend]
key: snap snapx stamp tap snowball roll hachi merch. Everything with a picture or lettering on it, the members' cards and their names are put
in by the page (lib/three/booths.js, PROPS), so a thing made here has to stay where the page expects it."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import santy_parts; from santy_parts import *
KEY, *OUT = sys.argv[sys.argv.index('--') + 1:]
bpy.ops.wm.read_factory_settings(use_empty=True)

def stamp():
    """a woodcarver's cabin: honey boards, bark-brown shingles"""
    shell(dict(wall='board', wg='matte', wc=['#EBC795', '#E4BC86', '#F0D0A2'], front=['#C98F5C', '#BF8450', '#D29A68'], trim='#8A5530', frame='#4F7A3E', under='#5E3520', tiles='shingle', roofs=['#A8653C', '#97572F', '#B87448', '#8C4F2B'],
               edge='point', edgec='#F1DFC4', warm=True, chimney=(), gorn='star', orn='#D8232F'))
    n0 = len(out)   # the great stamp: ink pad in its tin, block, band, turned handle
    H(move(rbox(1.5, .16, 1.06, .06, .3), 0, .1, 0), 'gloss', '#2F3440'); H(move(rbox(1.34, .06, .9, .025, .3), 0, .19, 0), 'matte', uneven('#A81626', 3, .2))
    H(move(rbox(1.26, .09, .82, .03, .3), 0, .245, 0), 'matte', '#8E3A2B'); H(move(rbox(1.3, .32, .86, .07, .16), 0, .45, 0), 'matte', grain('#C58A5E', '#DDAA7E', 30, 1, 0)); H(move(rbox(1.33, .09, .89, .03, .4), 0, .61, 0), 'gloss', GOLD)
    H(lathe([(0, .64), (.36, .64), (.37, .69), (.31, .75), (.22, .84), (.165, .98), (.15, 1.16), (.165, 1.34), (.235, 1.5), (.33, 1.68), (.365, 1.86), (.33, 2.04), (.21, 2.17), (.08, 2.215), (0, 2.22)], 36), 'gloss', lambda P: lin('#B97A50') + (lin('#DBA47A') - lin('#B97A50')) * (np.sin(P[:, 1] * 30 + np.sin(P[:, 0] * 9) * 1.6) * .5 + .5)[:, None], 180)
    H(lathe([(.17, 1.05), (.195, 1.07), (.195, 1.11), (.17, 1.13)], 28), 'gloss', GOLD, 180); star(0, .45, .425, .13, '#F6C044'); [flake(x, .45, .44, .09, '#FFF6E8', .13) for x in (-.42, .42)]
    move(out[n0:], rz=-.05); since(n0, x=3.3, z=.9, ry=-.4)
    n0 = len(out)   # the board of tattoos on its easel; the drawings are the page's, at z .052
    H(move(rbox(1.27, 1.65, .06, .02, .4), 0, 1.12, 0), 'matte', '#D9B48A')
    for x in (-.66, .66): H(move(rbox(.13, 2.12, .13, .04, .5), x, 1.02, 0), 'matte', grain('#8A5530', '#A86C40', 40, 0, 1))
    for y in (.27, 1.97): H(move(rbox(1.32, .13, .125, .04, .4), 0, y, 0), 'matte', grain('#8A5530', '#A86C40', 40, 1, 0))
    stick((0, 1.9, -.05), (0, -.03, -.75), .045, '#7A4726')
    snowy([egg((x, 2.06, 0), (.13, .075 * U(.8, 1.2), .1), 10, 6) for x in np.linspace(-.62, .62, 10)], .04, .35); bow(0, 2.1, .1, .8)
    since(n0, x=-3.2, z=.9, ry=.32); snowpile((-3.2, 1), (.6, .2), .09); snowpile((3.3, .95), (.8, .6), .1, 13); ground()

def tap():
    """a toy arcade: lilac boards, a purple roof, round lights all over"""
    shell(dict(wall='board', wc=['#D9CCF3', '#CDBDEC', '#E3D9F8'], pw=.42, front=['#9B7FD6', '#8E70CC'], trim='#6A48B0', frame='#F4C04A', bar='#6A48B0', under='#4B2F86', roofs=['#8A5FCB', '#7A4FB8', '#9A72D6'], edgec='#F6C95A', warm=True, gorn='star', orn='#F6C044'))
    def button(s, x, y, z, big):
        n0 = len(out); H(lathe([(0, 0), (.7, 0), (.735, .03), (.735, .08), (.66, .32), (.62, .35), (0, .35)], 40 if big else 24), 'gloss', '#5B3E9E', 50); H(lathe([(0, .33), (.59, .33), (.615, .36), (.605, .42), (.57, .47), (.5, .485), (0, .485)], 40 if big else 24), 'gloss', '#F4BE45', 50)
        H(lathe([(0, .8), (.13, .793), (.26, .765), (.37, .71), (.44, .63), (.455, .55), (.455, .47), (0, .47)][::-1], 40 if big else 24), 'gloss', '#E5202F', 180)
        if big:
            for i in range(14): a = i / 14 * TAU; H(egg((.695 * math.cos(a), .2, .695 * math.sin(a)), .05, 10, 7), 'b4', BULB[4], 180)
        since(n0, x=x, y=y, z=z, s=s)
    button(1.15, -3.1, 0, 1.05, True); [button(.3, x, 1.012, .56, False) for x in CX]; snowpile((-3.1, 1.05), (.86, .86), .1, 15)
    n0 = len(out)   # the machine: two cheeks cut in one curve, desk, screen in its hood, a lit top; screen and lettering are the page's
    prof = np.array([(-.5, 0), (.5, 0), (.5, .95), (.62, 1.02), (.62, 1.14), (.2, 1.26), (.17, 1.98), (.3, 2.06), (.3, 2.44), (.18, 2.5), (-.42, 2.5), (-.5, 2.42)])
    for s in (-1, 1):
        V = [(s * .62 + dx, y, z) for dx in (-.045, .045) for z, y in prof]; m = len(prof); F = [tuple(range(m)), tuple(m + i for i in range(m))[::-1]] + [(i, i + m, (i + 1) % m + m, (i + 1) % m) for i in range(m)]
        o = add(np.array(V), F); b = o.modifiers.new('b', 'BEVEL'); b.width = .025; b.segments = 2; b.limit_method = 'ANGLE'; bpy.context.view_layer.objects.active = o; o.select_set(True); bpy.ops.object.convert(target='MESH'); H(o, 'gloss', '#7E5CC6', 40)
    H(move(rbox(1.18, 1, .92, .03, .3), 0, .5, 0), 'matte', '#A78EDD'); H(move(rbox(1.18, .9, .5, .03, .3), 0, 1.6, -.14), 'matte', '#5A3E9A'); H(move(rbox(1.18, .5, .62, .04, .3), 0, 2.24, -.08), 'gloss', '#9ACB3C')
    for y in (1.17, 2.03): H(move(rbox(1.1, .07, .09, .02, .5), 0, y, .15), 'gloss', '#EFE7FB')
    for x in (-.515, .515): H(move(rbox(.07, .9, .09, .02, .5), x, 1.6, .15), 'gloss', '#EFE7FB')
    d = len(out); H(rbox(1.16, .1, .56, .03, .3), 'gloss', '#E3D9F8'); H(lathe([(0, .05), (.09, .05), (.08, .08), (0, .09)], 16), 'gloss', INK); move(out[-1], -.36, 0, .02); stick((-.36, .07, .02), (-.36, .25, .04), .022, '#C9CCD3', 'gloss'); H(egg((-.36, .29, .04), .07, 14, 10), 'gloss', '#E5202F', 180)
    for i, (x, z) in enumerate(((-.05, .06), (.14, -.02), (.33, .06), (.1, .16), (.3, .2))): H(move(lathe([(0, .05), (.075, .05), (.075, .075), (.055, .095), (0, .1)], 16), x, 0, z - .04), 'gloss', ['#E5202F', '#F4C04A', '#3FA067', '#5BA8DC', '#EE7FA0'][i], 60)
    move(out[d:], 0, 1.12, .37, rx=.2)
    for x in (-.2, .2): H(move(rbox(.2, .3, .04, .02, .5), x, .52, .47), 'gloss', '#3A2A66'); H(move(rbox(.05, .13, .03, .008, 1), x, .55, .495), 'gloss', '#F4C04A')
    for i in range(7):
        for y in (2.05, 2.43): H(egg((-.51 + i * .17, y, .25), .033, 8, 6), 'b4', BULB[4], 180)
    snowy([egg((x, 2.55, z), (.17, .08 * U(.8, 1.2), .17), 10, 6) for x in np.linspace(-.55, .55, 7) for z in (-.34, -.1, .14)], .045, .3); since(n0, x=3.3, z=.8, ry=-.38); snowpile((3.3, .85), (.8, .7), .1, 13); ground()

def snowman():
    H(lathe([(0, 0), (.52, .0), (.68, .2), (.745, .5), (.7, .85), (.52, 1.12), (0, 1.25)], 30), 'snow', DRIFT, 180); H(egg((0, 1.6, 0), (.54, .5, .52), 48, 28), 'snow', '#F1F4FC', 180)
    H(ring((0, 1.18, 0), .43, .115, 64, 10, True), 'matte', lambda Q: np.where((np.sin(np.arctan2(Q[:, 2], Q[:, 0]) * 16) > .55)[:, None], lin('#F7E9E4'), lin('#C81F30')), 180)
    for k, (rx, rz) in enumerate(((-.2, -.14), (-.12, .2))):
        d = len(out); H(move(rbox(.2, .6, .07, .03, .3), 0, -.3, 0), 'matte', lambda Q: np.where((np.abs((Q[:, 1] * 6) % 1 - .5) < .16)[:, None], lin('#F7E9E4'), lin('#C81F30'))); [stick((x, -.58, 0), (x, -.7, 0), .014, '#C81F30', k=4) for x in (-.07, -.02, .03, .08)]; move(out[d:], .16 + k * .14, 1.16, .47 - k * .05, rx=rx, rz=rz)
    H(lathe([(0, 1.93), (.5, 1.93), (.55, 1.95), (.555, 1.985), (.5, 1.99), (.36, 1.99), (.345, 2.1), (.35, 2.42), (.375, 2.5), (.34, 2.53), (0, 2.51)], 32), 'matte', '#2B2A33', 60); H(lathe([(.355, 2.0), (.375, 2.02), (.372, 2.14), (.355, 2.16)], 32), 'gloss', '#C81F30', 60)
    H(egg((.2, 2.12, .32), (.05, .05, .05), 8, 6), 'gloss', '#D8232F', 180); [H(move(egg((0, 0, 0), (.13, .04, .055), 8, 5), .2 + s * .13, 2.13, .3 - .02 * s, rz=s * .4, ry=-.5), 'matte', '#3F7A3A', 180) for s in (-1, 1)]
    for x in (-.18, .18): H(egg((x, 1.72, .475), (.058, .068, .04), 10, 8), 'gloss', '#1E1B22', 180); H(egg((x * 1.9, 1.55, .4), (.08, .055, .04), 10, 6), 'matte', '#F3A9AE', 180)
    for i in range(7): a = (i - 3) * .27; H(egg((.24 * math.sin(a), 1.52 - .16 * math.cos(a) + .02, .5 - .03 * abs(i - 3) / 3), .028, 7, 5), 'gloss', '#1E1B22', 180)
    H(tube(np.array([(0, 1.6, .46), (0, 1.6, .56), (.004, 1.595, .68), (.012, 1.585, .8), (.02, 1.57, .88)]), [.075, .068, .052, .034, .012], 10), 'matte', lambda Q: lin('#F08A3C') * (.9 + .1 * np.sin(Q[:, 2] * 60))[:, None], 180)
    for y in (.86, .62, .38): H(egg((0, y, .69 if y < .8 else .65), (.06, .06, .04), 10, 7), 'gloss', '#1E1B22', 180)
    for s in (-1, 1):
        for a, b, r in (((.62, .95, 0), (1.22, 1.38, .05), .03), ((1.0, 1.21, .03), (1.08, 1.45, .1), .018), ((1.08, 1.27, .04), (1.32, 1.28, .0), .018)): stick((s * a[0], a[1], a[2]), (s * b[0], b[1], b[2]), r, '#5A3A26', k=6)
def snowball():
    """a house of snow blocks, blue tiles, snowflakes"""
    shell(dict(wall='block', wc=['#E3EDF9', '#D5E4F5', '#EDF3FB', '#CADDF2'], front=['#7DB7E3', '#6CA9DA', '#8FC3EA'], trim='#F3F7FD', frame='#2F6FAE', bar='#2F6FAE', under='#1F5E8E', roofs=['#3F93CF', '#2F7FBC', '#57A6DC'], edgec='#F3F8FE', orn='#5BA8DC', top='flake', chimney=(1.3, ('#A9C8E6', '#93B7DB', '#BDD6EE'), '#DCE8F5')))
    n0 = len(out); d = len(out)   # the board, three holes cut through it; its numbers are the page's, at z .1
    HO = [([0, -.3, .3][i], .62 - i * .6, r * .6) for i, r in enumerate((.32, .38, .44))]; pins = lambda: [move(lathe([(0, -.3), (r, -.3), (r, .3), (0, .3)], 28), x, y, 0, rx=math.pi / 2) for x, y, r in HO]
    a, b = pins(), pins(); H(bore(rbox(1.7, 2.1, .13, .06, .3), a), 'gloss', '#4E9ED6', 40); H(bore(move(rbox(1.54, 1.94, .05, .02, .22), 0, 0, .058), b), 'flat', '#EFF6FC', 40); [bpy.data.objects.remove(o) for o in a + b]
    for i, (x, y, r) in enumerate(HO):
        H(move(lathe([(0, -.22), (r + .03, -.22), (r + .03, .05), (r - .002, .05), (r - .002, -.19), (0, -.19)], 28), x, y, 0, rx=math.pi / 2), 'matte', '#3F6FA6', 40)
        H(ring((x, y, .1), r + .012, .05, 36, 10), 'gloss', ['#C81F30', '#F4C04A', '#3FA067'][i], 180)
    for x, y in ((-.74, .94), (.74, .94), (-.74, -.94), (.74, -.94)): star(x, y, .07, .075, '#F6C044', n=20)
    move(out[d:], 0, .72, 0, rx=-.95)
    for x in (-.7, .7): stick((x, 1.22, -.72), (x * 1.05, -.03, -.98), .055, '#9C6238'); stick((x, .2, .72), (x, -.03, .74), .05, '#9C6238')
    since(n0, x=-3.4, z=1.45, ry=.36, s=.9)
    n0 = len(out); snowman(); since(n0, x=3.25, z=.95, ry=-.3)
    def balls(q, sd): 
        for i, (x, y, z, r) in enumerate(q): H(move(egg((0, 0, 0), r, 20, 12), 0, 0, 0), 'snow', '#F4F7FD', 180); o = out[-1]; V = pts(o); V += V / r * wobble(V * (1.9 / r), .05 * r, sd + i)[:, :1]; put(o, V + [x, y, z])
    for x in CX: balls([(x - .135, 1.142, .5, .135), (x + .135, 1.142, .5, .135), (x, 1.142, .7, .13), (x, 1.345, .57, .13)], int(x * 9) + 40)
    balls([(-1.62, .24, 2.5, .24), (-1.2, .2, 2.72, .2), (-1.28, .22, 2.32, .22), (-1.38, .5, 2.5, .19)], 3); snowpile((-1.38, 2.5), (.42, .34), .05, 9); snowpile((3.25, .95), (.75, .6), .08, 13); ground()

def roll():
    """one big booth in three lanes of ten squares: a games hall in mint, its roof chequered"""
    shell(dict(wall='board', wc=['#CFE8E0', '#C1DFD6', '#DCF0EA'], front=[], trim='#F4ECDD', frame='#C81F30', bar='#8E1F27', under='#1D5F5B', roofs=['#2E8C82', '#3FA398'], mix='check', edge='point', edgec='#F6EFE2', gorn='star', orn='#F6C044'), counter=False)
    Z1, dz = 4.15, .5; H(move(rbox(5.36, .15, 4.36, .045, .16), 0, .068, 2.62), 'matte', grain('#B97C50', '#D2996B', 19, 0, 2))
    for x in CX:
        H(move(rbox(1.16, .03, 5.14, .012, .5), x, .16, Z1 - 4.5 * dz), 'pale', '#F6E9D3')
        for i in range(10): H(move(rbox(1.06, .08, .46, .028, .3), x, .18, Z1 - i * dz), 'gloss' if i == 9 else 'matte', uneven(['#7A4632', '#C2202F'][i % 2] if i < 9 else '#F4C04A', i + x, .12))
    ends = [Z1 + .42, .62]
    for k, x in enumerate((-2.32, -.76, .76, 2.32)):
        zs = np.linspace(ends[0], ends[1], 4)
        for i, z in enumerate(zs):
            y = np.linspace(.1, .6, 12); out.append(candy(np.stack([np.full(12, x), y, np.full(12, z)], -1), .058, turns=13, k=12)); H(egg((x, .655, z), .09, 14, 9), 'gloss' if i == 0 else 'snow', '#F4C04A' if i == 0 else SNOW, 180)
            if i < 3: garland(swag((x, .53, z), (x, .53, zs[i + 1]), .13, 12), .038, 62, .3, .075, ball=.034)
    for q in (-1, 1):   # the flags, blown a little
        stick((q * 2.86, -.03, 1), (q * 2.86, 1.95, 1), .028, '#F4ECDD', 'gloss'); H(egg((q * 2.86, 1.98, 1), .055, 10, 7), 'gloss', '#F4C04A', 180); X, Y = np.meshgrid(np.linspace(0, .78, 17), np.linspace(1.36, 1.88, 9)); Z = 1 + .06 * np.sin(X * 8 + Y * 2) * X / .5; V = np.stack([q * (2.87 + X), Y - X * X * .08, Z], -1).reshape(-1, 3)
        for t in (1, -1): f = grid(9, 17); H(add(V + [0, 0, t * .006], f if t * q > 0 else [g[::-1] for g in f], up=True), 'matte', lambda P, q=q: np.where((((np.floor((np.abs(P[:, 0]) - 2.87) / .195) + np.floor((P[:, 1] + (np.abs(P[:, 0]) - 2.87) ** 2 * .08 - 1.36) / .1733)) % 2) > 0)[:, None], lin('#FFFFFF'), lin('#1D1D22')), 180, True)
    n0 = len(out); H(rbox(1, 1, 1, .15, .2), 'gloss', '#EDF4F4', 180)   # the die as on the poster: orange six, blue four, green one
    for n, c, f in ((4, '#2F6FB8', lambda u, v: ((u, v, .497), (0, 0, 1))), (6, '#E5502A', lambda u, v: ((u, .497, v), (0, 1, 0))), (1, '#4FA83A', lambda u, v: ((.497, v, u), (1, 0, 0)))):
        for u, v in {1:[(0, 0)], 4:[(-1, -1), (1, 1), (-1, 1), (1, -1)], 6:[(-1, -1), (1, 1), (-1, 1), (1, -1), (-1, 0), (1, 0)]}[n]: p, m = f(u * .24, v * .26); o = egg((0, 0, 0), (.13 if n == 1 else .1, .014, .13 if n == 1 else .1), 18, 6); put(o, aim(pts(o), m) + p); H(o, 'gloss', c, 180)
    since(n0, x=-3.42, y=.5, z=2.35, ry=.5); snowpile((-3.42, 2.35), (.6, .6), .09, 12); gift(3.65, 1.25, .72, '#7FB2DC', '#F4F1EA', -.3, dots='#FFFFFF'); snowpile((3.65, 1.25), (.5, .5), .08, 10)
    ground(2.75, -1.9, 4.8, 5, 4.9, 1.5, (2.6, 4.7), 56, 52, .075, .5)

def hachi():
    """a tea house: plaster between dark timbers, paper windows, a roof of round green tiles, lanterns at the eaves"""
    T = dict(wall='plaster', wc=['#F3E8D2'], front=['#5E8F6B', '#558562', '#689A76'], trim='#5A3826', frame='#5A3826', bar='#5A3826', shoji=True, under='#1D4F33', tiles='barrel', roof='#4C9A6C', roof2='#8CC49B', roof3='#2B6646', edge='board', edgec='#5A3826', warm=True, orn='#5E8F6B')
    shell(T); D = '#5A3826'
    for x in (-2.3, -.76, .76, 2.3): H(move(rbox(.1, WH, .06, .02, .6), x, WH / 2, -1.4), 'matte', D)
    for y in (1.9, 2.9): H(move(rbox(4.7, .1, .06, .02, .6), 0, y, -1.4), 'matte', D)
    for s in (-1, 1):   # a paper lantern hung from each eave
        x, z = s * 2.86, 1.0; stick((x, 3.05, z), (x, 2.72, z), .012, DARK, k=5); H(move(lathe([(.09, 0), (.17, .03), (.225, .11), (.245, .22), (.225, .33), (.17, .41), (.09, .44)][::1], 20, lambda i, a: 1), x, 2.26, z), 'glass', '#FFD9A0', 180)
        for y in (2.24, 2.69): H(move(disc(.1, .04, 16, .01), x, y, z), 'matte', DARK)
        for y, r in ((2.31, .196), (2.4, .238), (2.48, .249), (2.56, .238), (2.65, .196)): H(ring((x, y, z), r, .007, 24, 4, True), 'matte', '#B5483A', 180)
        stick((x, 2.24, z), (x, 2.06, z), .02, '#C81F30', k=6)
    def bowl(s, x, y, z, big):
        n0 = len(out); g1 = lambda P: lin('#2F4B3B') + (lin('#56806A') - lin('#2F4B3B')) * np.clip((P[:, 1] - .3) / .45 + .16 * np.sin(np.arctan2(P[:, 2], P[:, 0]) * 7), 0, 1)[:, None]
        H(lathe([(0, .02), (.24, .02), (.26, 0), (.31, 0), (.32, .08), (.42, .12), (.56, .24), (.65, .42), (.69, .62), (.7, .73), (.68, .755), (.655, .74), (.63, .56), (.55, .4), (0, .36)], 44 if big else 24), 'gloss', g1, 180)
        H(lathe([(0, .585), (.3, .585), (.5, .59), (.635, .605)][::-1], 44 if big else 24), 'matte', lambda P: mix(lin('#8FB648'), lin('#BBD67A'), np.clip(.5 + .5 * np.sin(np.hypot(P[:, 0], P[:, 2]) * 26 + np.arctan2(P[:, 2], P[:, 0])), 0, 1)[:, None]), 180)
        rr = random.Random(int(x * 10)); [H(egg((.5 * math.sqrt(rr.random()) * math.cos(a), .598, .5 * math.sqrt(rr.random()) * math.sin(a)), (q := rr.uniform(.02, .045), .02, q), 8, 5), 'gloss', '#D3E6A0', 180) for a in [rr.uniform(0, TAU) for _ in range(26 if big else 7)]]
        since(n0, x=x, y=y, z=z, s=s)
    bowl(1.05, -3.15, .02, 1.05, True); snowpile((-3.15, 1.05), (.5, .48), .1, 12)
    for x in CX: H(move(lathe([(0, 0), (.235, 0), (.25, .012), (.252, .036), (.236, .038), (.23, .022), (0, .022)], 28), x, 1.01, .56), 'gloss', '#6E4226', 40); bowl(.27, x, 1.031, .56, False)
    n0 = len(out)   # the whisk: a bamboo handle, its tines bound with green thread and curling in at the tips
    H(lathe([(0, 1.96), (.19, 1.96), (.205, 1.94), (.2, 1.72), (.212, 1.7), (.2, 1.68), (.205, 1.22), (.215, 1.15)][::-1], 24), 'gloss', lambda P: lin('#CFAE6E') * (.9 + .12 * np.sin(np.arctan2(P[:, 2], P[:, 0]) * 14))[:, None], 60)
    for i in range(3): H(ring((0, 1.15 + i * .035, 0), .222, .02, 26, 6, True), 'gloss', '#2F6E47', 180)
    for row, n, k in ((0, 32, .4), (1, 20, .25)):
        for i in range(n): a = (i + row * .5) / n * TAU; q = curve([(.2 - row * .05, 1.13, 0), (k * .78, .82, 0), (k, .42, 0), (k * .93, .13, 0), (k * .74, .07, 0)], 9); H(tube(np.stack([q[:, 0] * math.cos(a), q[:, 1], q[:, 0] * math.sin(a)], -1), np.linspace(.021, .011, 9), 4), 'matte', '#E4CC94' if i % 2 else '#D8BD80', 180)
    move(out[n0:], rz=-.1); since(n0, x=3.25, z=1, ry=-.2); snowpile((3.25, 1), (.5, .5), .13, 11); ground()

def merch():
    """a toy shop: striped paper walls, a roof in two purples, parcels and shirts"""
    shell(dict(wall='board', wc=['#F6EFE6', '#DCD6F2'], pw=.36, front=['#6E63C4', '#F3ECE2'], cw=.36, trim='#C81F30', frame='#5F55B0', under='#3B3480', roofs=['#5F55B0', '#8F86D4'], mix='stripe', edgec='#F6EFE6', chimney=(1.3, ('#A79FD9', '#958CD0', '#BBB4E4'), '#DAD5F0')))
    n0 = len(out)   # the stand: calendars above (the page's), two shirts on hangers below
    H(move(rbox(1.5, 2.2, .1, .03, .3), 0, 1.2, -.06), 'matte', boardcol := grain('#A8754C', '#C08E62', 22, 0, 1))
    for x in (-.77, .77): H(move(rbox(.1, 2.36, .16, .035, .5), x, 1.17, -.06), 'matte', '#7A4A2E'); H(move(rbox(.12, .09, .72, .03, .5), x, .05, -.06), 'matte', '#7A4A2E')
    H(move(rbox(1.64, .1, .16, .035, .5), 0, 2.33, -.06), 'matte', '#7A4A2E'); snowy([egg((x, 2.41, -.06), (.13, .07 * U(.8, 1.2), .1), 10, 6) for x in np.linspace(-.72, .72, 11)], .04, .35)
    for x in (-.36, .36): H(move(rbox(.7, .86, .03, .012, .5), x, 1.74, -.018), 'matte', '#F6EFE6')
    stick((-.7, 1.24, .1), (.7, 1.24, .1), .018, '#C9CCD3', 'gloss')
    for x, c in ((-.36, '#C81F30'), (.36, '#2F6B4C')):
        half = [(0, .335), (.07, .345), (.115, .41), (.17, .415), (.35, .325), (.31, .09), (.215, .13), (.21, -.1), (.215, -.4), (.1, -.415), (0, -.41)]; E = np.array(half + [(-a, b) for a, b in half[1:-1][::-1]]); m = len(E); V = []
        for z, k in ((-.05, .97), (-.02, 1), (.03, 1), (.055, .96)): V += [((p[0]) * k, (p[1] + .03) * k - .03, z + (.012 * math.sin(p[1] * 14 + p[0] * 5))) for p in E]
        o = add(np.array(V), grid(4, m, True) + [tuple(range(m))[::-1], tuple(3 * m + i for i in range(m))]); H(move(o, x, .8, .09), 'matte', uneven(c, x, .18), 60)
        H(tube(np.array([(x + .115 * math.cos(a), 1.19 + .075 * math.sin(a), .148) for a in np.linspace(math.pi, TAU, 11)]), .014, 5), 'matte', '#F6EFE6', 180); star(x, .84, .15, .1, '#F6EFE6', n=30); stick((x, 1.14, .1), (x, 1.27, .1), .012, '#C9CCD3', 'gloss', 5)
    since(n0, x=3.35, z=.85, ry=-.34); snowpile((3.35, .85), (.85, .4), .08, 13)
    n0 = len(out); gift(0, 0, 1.05, '#A51E2C', '#2F8C8C', .1, dots='#E8C9A0'); gift(.1, .02, .68, '#7FB2DC', '#F4F1EA', -.4, .97, dots='#FFFFFF'); gift(-.95, .1, .5, '#4B7A38', '#F4C04A', .5)
    for x, z, c, c2 in ((.1, 1.0, '#C81F30', '#F6EFE6'), (-.75, .75, '#2F6B4C', '#F4C04A')):   # paper bags, tissue at the top, cord handles
        d = len(out); V = []
        for y, w, dp in ((0, .23, .12), (.02, .245, .13), (.3, .25, .115), (.62, .255, .13), (.62, .245, .12), (.45, .235, .105)): V += [(-w, y, -dp), (0, y, -dp), (w, y, -dp), (w - (.03 if .1 < y < .6 else 0), y, 0), (w, y, dp), (0, y, dp), (-w, y, dp), (-w + (.03 if .1 < y < .6 else 0), y, 0)]
        H(add(np.array(V), grid(6, 8, True) + [tuple(range(8))]), 'matte', c, 20); [H(tube(np.array([(.1 * math.cos(a), .6 + .17 * math.sin(a), q * .115) for a in np.linspace(0, math.pi, 13)]), .012, 5), 'matte', c2, 180) for q in (-1, 1)]
        for i in range(7): o = move(add(np.array([(-.07, 0, 0), (.07, 0, 0), (.02, .17, .02)]), [(0, 1, 2), (0, 2, 1)], up=True), -.17 + i * .056, .55, U(-.06, .06), ry=U(-.6, .6), rz=U(-.4, .4)); H(o, 'pale', '#FDF6EC', 0)
        star(0, .32, .118, .1, c2, n=30); move(out[d:], x, 0, z, ry=U(-.2, .2))
    since(n0, x=-3.15, z=.95, ry=.3); snowpile((-3.2, 1), (.85, .7), .07, 15)
    # the counter: two baskets and a rack, one before each member. The page lays its labels, films and charms on them, by the same dice (jsrnd)
    Y, Z, W, DP, r = 1.017, .47, 1.14, .42, jsrnd(29)
    def basket(x, c):
        hh = .17; bg = 'white' if LIGHT(c) else 'gloss'; H(move(lbox(W - .02, .02, DP - .02, .008), x, Y + .01, Z), bg, c)
        for y, t in ((hh, .017), (hh * .52, .009), (.012, .012)): L = [(-W / 2, -DP / 2), (W / 2, -DP / 2), (W / 2, DP / 2), (-W / 2, DP / 2)]; [H(move(lbox(abs(b[0] - a[0]) + 2 * t, 2 * t, abs(b[1] - a[1]) + 2 * t, t * .6), x + (a[0] + b[0]) / 2, Y + y, Z + (a[1] + b[1]) / 2), bg, c) for a, b in zip(L, L[1:] + L[:1])]
        for i in range(23): X = x - W / 2 + i * W / 22; [H(move(bar(.017, hh, .012), X, Y + hh / 2, Z + s * DP / 2), bg, c, 0) for s in (-1, 1)]
        for i in range(1, 9): [H(move(bar(.012, hh, .017), x + s * W / 2, Y + hh / 2, Z - DP / 2 + i * DP / 9), bg, c, 0) for s in (-1, 1)]
    basket(CX[0], '#F1F3F8')
    for c in range(4):
        for n in range(7): a, b, h = r(), r(), r(); o = move(bar(.24, .3, .012), 0, .15 + h * .012, 0); move(o, rz=(b - .5) * .05); H(move(o, CX[0] + (c - 1.5) * .272 + (a - .5) * .014, Y + .02, Z - .15 + n * .048, rx=-.24), 'white', '#F3F5FA' if n % 2 else '#E6EAF3', 0)
    basket(CX[1], RED); tee = ['#C81F30', '#F4F1EA', '#2F6B4C']
    for c in range(3):
        for n in range(4): a, b = r(), r(); o = move(rbox(.31, .28, .05, .022, .5), 0, .14, 0); move(o, rz=(b - .5) * .04); H(move(o, CX[1] + (c - 1) * .362 + (a - .5) * .012, Y + .055, Z - .12 + n * .086, rx=-.3), 'matte', tee[(c + n) % 3])
    x = CX[2]; H(move(rbox(W, .035, .3, .012, .5), x, Y + .018, Z), 'matte', grain()); stick((x - .55, Y + .4, Z), (x + .55, Y + .4, Z), .015, '#E9B949', 'gloss', 10)
    for s in (-.53, .53): stick((x + s, Y + .02, Z), (x + s, Y + .41, Z), .017, '#E9B949', 'gloss', 10); H(egg((x + s, Y + .42, Z), .028, 10, 7), 'gloss', '#E9B949', 180); H(move(disc(.045, .02, 16, .006), x + s, Y + .035, Z), 'gloss', '#E9B949')
    for n in range(6): a, b = r(), r(); o = tube(np.array([(.0225 * math.cos(t), -.03 + .045 * math.sin(t), 0) for t in np.linspace(0, TAU, 13)]), .005, 4, cap=False); move(o, rz=(b - .5) * .08); H(move(o, x + (n - 2.5) * .172, Y + .4, Z + .018, ry=(a - .5) * .3), 'matte', '#F4F1EA', 180)
    ground()

KW, KH, KF, KB, PW, DX = 2.24, 3.2, .74, -.68, .66, .28; D, Zc = KF - KB, (KF + KB) / 2
def drape(x, w, n, z, top, folds, c, hem, k=1):
    """cloth hung in folds, fuller towards the hem, with the two bands sewn round its foot"""
    nx, ny = folds * 8 + 1, 15; u = np.linspace(0, 1, nx); y = np.r_[np.linspace(top, .95, ny - 6), .885, .875, .755, .745, .72, .66]; V = []
    for q in y: t = min(1, max(0, (2.98 - q) / 2.2)); a = u * folds * TAU; V.append(np.stack([x + (u - .5) * w + np.sin(a * .5) * .012 * t, np.full(nx, q + .012 * math.sin(q * 3) * 0) + (np.sin(a * .5 + 1) * .008 * t), z + np.sin(a) * (.03 + .042 * t) * k + np.sin(a * .37 + 1) * .03 * t], -1))
    f = grid(len(y), nx); V = np.concatenate(V); fold = np.tile(np.sin(u * folds * TAU), len(y)); hy = np.repeat(y, nx)
    def col(P): return np.array([(shade(hem, .8 + .2 * s) if (.745 < h < .885 or h < .735) else lin('#FFFDF8') * (.86 + .14 * s)) for s, h in zip(fold, hy)])
    for t in (1, -1): H(add_(V + [0, 0, t * .004], [g[::-1] for g in f] if t > 0 else f), 'cloth', col, 180)
def cabinet(x, W, T, G1, G2=None):
    """one photo booth: W its walls, T its trim, G1 and G2 the parcels at its foot"""
    n0 = len(out); L, Rr = -KW / 2, KW / 2
    H(move(rbox(PW, KH, D, .05, .28), L + PW / 2, KH / 2, Zc), 'white', W); H(move(rbox(.1, KH, D, .035, .35), Rr - .05, KH / 2, Zc), 'white', W); H(move(rbox(KW, .2, D, .05, .28), 0, KH - .1, Zc), 'white', W); H(move(rbox(KW - PW, .1, D, .02, .28), PW / 2, .05, Zc), 'matte', '#FFF1D8')
    H(move(rbox(KW - PW - .08, .16, .05, .02, .4), DX - .01, 2.93, KF - .02), 'gloss', T)   # the pelmet over the doorway
    H(move(rbox(PW - .02, .07, .02, .008, .4), L + PW / 2, .3, KF + .008), 'gloss', T); H(move(rbox(PW - .02, .03, .02, .008, .4), L + PW / 2, .39, KF + .008), 'gloss', T)
    H(move(disc(.23, .1, 28, .035), DX + .3, .52, .05), 'gloss', T, 60); stick((DX + .3, .1, .05), (DX + .3, .53, .05), .036, '#C9CCD3', 'gloss', 12); H(move(lathe([(0, 0), (.2, 0), (.2, .02), (.1, .05), (.04, .07), (0, .07)], 24), DX + .3, .1, .05), 'gloss', '#C9CCD3', 60)
    stick((DX - .7, 2.955, .6), (DX + .7, 2.955, .6), .025, '#C9CCD3', 'gloss'); drape(DX, KW - PW - .14, 9, .36, 2.98, 9, W, T); drape(KW / 2 - .23, .3, 4, .68, 2.98, 4, W, T, .8)
    H(move(rbox(.57, .81, .035, .015, .5), L + PW / 2 + .02, 2.2, KF + .008), 'gloss', '#3A2C22'); H(move(rbox(.42, .22, .17, .045, .4), L + PW / 2, 1.36, KF + .055), 'white', '#F2EEE6'); H(move(rbox(.32, .06, .02, .01, .6), L + PW / 2, 1.41, KF + .137), 'matte', INK)
    d = len(out); H(rbox(1.9, .52, .34, .05, .3), 'gloss', T)
    for a in range(11): [H(egg((-.9 + a * .18, y, .17), .026, 7, 5), 'b4', BULB[4], 180) for y in (-.225, .225)]
    snowy([egg((-.82 + a * .235, .27, -.02 + U(-.03, .03)), (.19, .085 * U(.8, 1.3), .16), 10, 6) for a in range(8)], .04, .3); since(d, x=.12, y=KH + .24, z=.36)
    for s in (-.6, .6): stick((.12 + s, KH - .05, .36), (.12 + s, KH + .05, .36), .035, '#C9CCD3', 'gloss')
    garland(np.concatenate([swag((L + .05 + j * (KW - .1) / 3, KH - .05, KF + .04), (L + .05 + (j + 1) * (KW - .1) / 3, KH - .05, KF + .04), .12, 9)[(1 if j else 0):] for j in range(3)]), .07, 78, .2, .11, ball=.046)
    q = [egg((L + .1 + a * (KW - .2) / 13, KH + .04, z + U(-.03, .03)), (.15, .08 * U(.8, 1.3), .15), 10, 6) for a in range(14) for z in np.linspace(KB + .12, KF - .06, 7)]
    for a in range(9): xx = L + .15 + a * (KW - .3) / 8 + U(-.05, .05); ln = U(.04, .13); q += [egg((xx, KH + .02 - ln * t, KF + .02), (.05 - .02 * t, .055, .045 - .015 * t), 8, 6) for t in np.linspace(0, 1, 4)]
    snowy(q, .045, .2)
    gift(L + .3, KF + .4, .42, *G1[:2], .25, dots=G1[2])
    if G2: gift(L + .66, KF + .5, .26, *G2, -.3)
    since(n0, x=x, y=.14)
def sticks(xs):
    for x in xs:
        y = np.linspace(.1, .16 + KH, 42); out.append(candy(np.stack([np.full(42, x), y, np.full(42, KF + .05)], -1), .06, turns=11, k=12)); snowy([egg((x + .1 * math.cos(a), .16, KF + .1 + .1 * math.sin(a)), (.11, .08, .11), 8, 6) for a in np.linspace(0, TAU, 7)[:-1]], .035, .4, sm=3)
def snap():
    """three photo booths side by side, their shape as in the owner's photo (22 Dec 2026): a solid panel at the left, a lit doorway with a white
    pleated curtain to the knee, a long lightbox on the roof. Posters, prints, lettering and the glow inside are the page's"""
    H(move(rbox(7.16, .16, 2.36, .05, .4), 0, .065, .02), 'matte', grain('#8F5A34', '#B07A4C', 21, 0, 2))
    for x, T, G1, G2 in ((-2.28, '#C01A2B', ('#4B7A38', '#F4C04A', '#DDEBCB'), ('#C81F30', '#F4C04A')), (0, '#2F7A4C', ('#C81F30', '#FFF3DC', '#F2B9B4'), None), (2.28, '#D09A2A', ('#7FB2DC', '#C81F30', '#FFFFFF'), ('#F4C04A', '#C81F30'))): cabinet(x, '#FBF8F2', T, G1, G2)
    sticks((-3.42, -1.14, 1.14, 3.42)); ground(3.6, -1.2, 1.2, 5.3, 2.9, .3, (3.4, 1), 44, 26, .16)
def snapx():
    """the special lane of 27 Dec: a fourth cabinet of its own (the owner, 26 Dec 2026), the same make in the red and gold of its poster, a star on its roof"""
    H(move(rbox(2.5, .16, 2.36, .05, .4), 0, .065, .02), 'matte', grain('#8F5A34', '#B07A4C', 21, 0, 2))
    cabinet(0, '#C4202F', '#E9AE34', ('#FFF3DC', '#C81F30', '#F2B9B4'), ('#4B7A38', '#F4C04A')); star(.98, KH + .14 + .62, .4, .3); sticks((-1.14, 1.14)); ground(1.3, -1.2, 1.2, 2.35, 2.6, .3, (1.2, 1), 26, 26, .16)
def add_(V, F):
    """as add(), the points left in their order: cloth is coloured by row"""
    m = bpy.data.meshes.new('c'); m.from_pydata(at(V).tolist(), [], [list(map(int, f)) for f in F]); m.update(); o = bpy.data.objects.new('c', m); bpy.context.collection.objects.link(o); return o

globals()[KEY]()
if KEY != 'snapx': fir()   # the fourth cabinet stands beside the three and has their trees
move(tree, 40, 0, 0); add(np.array([[37, 0, -3], [43, 0, -3], [43, 0, 3], [37, 0, 3]]), [(0, 3, 2, 1)]); heavy(out); house, trees = merge(out), merge(tree) if tree else []
bake(house + trees); trees and move(trees, -40, 0, 0)
if len(OUT) > 1: bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(OUT[1]))
write(OUT[0], {'house':house, **({'tree':trees} if trees else {})}, {'*':'#6E4650', 'snow':'#8FA3D6', 'glass':'#FFFFFF', 'white':'#AFA2AE', 'pale':'#A493A4', 'flat':'#FFFFFF', 'cloth':'#D9C2B0'}, 2300 if KEY == 'roll' else 2700)   # the lanes run further out than the other booths
