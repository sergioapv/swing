"""Safecracker: black and gold safe doors, brass clockwork, the round vault and what's inside it.
python3 tools/models/safe.py   → assets/models/safe/safe.glb"""
import sys, os; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')); from bl import *
from math import cos, sin, pi, tau
reset(); K = []
M = {n: mat(n, c, rough=r, metal=m, coat=k) for n, c, r, m, k in [('black', '#14161c', .28, .35, .6), ('gold', '#e0a83e', .24, 1, 0), ('brass', '#c98f3c', .3, 1, 0), ('copper', '#c8683a', .3, 1, 0), ('steel', '#a9b2c0', .28, 1, 0), ('dark', '#23262e', .5, .7, 0), ('velvet', '#4a1224', .95, 0, 0), ('white', '#efe6d2', .4, 0, 0), ('red', '#c0302a', .3, .1, .5), ('duck', '#ffc21e', .18, .75, .6), ('orange', '#ff7a1a', .3, .1, .4), ('glass', '#9fe0ff', .06, .1, .5)]}
def done(n, L, seg=1):
    for o in L:
        for m in o.modifiers:
            if m.type == 'BEVEL': m.segments = seg
    o = join(L, n) if len(L) > 1 else apply(L[0]); o.name = o.data.name = n; bpy.context.view_layer.update(); o.data.transform(o.matrix_world); o.matrix_world = Matrix.Identity(4); K.append(o); return o
F = (90, 0, 0)      # drawn flat, facing the player
def ring(o, y, w): return o
def gearline(r, n, h):
    P = []
    for i in range(n):
        for k, q in ((0, r - h), (.22, r - h), (.34, r), (.66, r), (.78, r - h)): a = (i + k) / n * tau; P.append((cos(a) * q, sin(a) * q))
    return P
def gear(name, r, n, th, spokes, m, hub='steel'):
    h = r * .32 if n < 10 else tau * r / n * .45; o = extrude('g', gearline(r, n, h), th, rot=F, at=(0, 0, 0), mat=M[m], bevel=.012); apply(o)
    ri = r - h - r * .13
    if spokes:
        for i in range(spokes): a = (i + .5) / spokes * tau; w = min(ri * .34, ri * sin(pi / spokes) * .62); cut(o, cyl('c', w, 1, at=(cos(a) * ri * .62, 0, sin(a) * ri * .62), rot=F, seg=16))
    sharp(o, 30)
    return done(name, [o, cyl('h', r * .2, th * 1.7, at=(0, -th / 2, 0), rot=F, mat=M[hub], bevel=.015, seg=24), cyl('s', r * .08, th * 2.3, at=(0, -th / 2, 0), rot=F, mat=M['gold'], bevel=.01, seg=16)])
gear('gear_a', .95, 26, .16, 6, 'brass'); gear('gear_b', .62, 17, .14, 5, 'copper'); gear('gear_c', .4, 12, .14, 0, 'brass'); gear('gear_d', 1.35, 38, .14, 7, 'steel', 'gold')
# safe door with a window onto the works
W, H, w, h = 8.6, 5.3, 7.1, 3.9
p = box('p', (W, .5, H), at=(0, 0, 0), mat=M['black'], bevel=.07); apply(p); cut(p, box('c', (w, 2, h), bevel=.0)); L = [p, box('bk', (w + .1, .08, h + .1), at=(0, .7, 0), mat=M['velvet'])]
for s in (-1, 1): L += [box('i', (.1, .55, h + .2), at=(s * (w / 2 + .05), .2, 0), mat=M['dark']), box('i', (w + .2, .55, .1), at=(0, .2, s * (h / 2 + .05)), mat=M['dark']), box('t', (.07, .07, h + .16), at=(s * (w / 2 + .04), -.27, 0), mat=M['gold'], bevel=.02), box('t', (w + .15, .07, .07), at=(0, -.27, s * (h / 2 + .04)), mat=M['gold'], bevel=.02), box('o', (.05, .06, H - .28), at=(s * (W / 2 - .14), -.26, 0), mat=M['gold'], bevel=.015), box('o', (W - .28, .06, .05), at=(0, -.26, s * (H / 2 - .14)), mat=M['gold'], bevel=.015)]
for x in (-1, 1):
    for z in (-1, 1):
        for k in range(5): a = k / 4 * pi / 2; L.append(box('f', (.6, .05, .035), at=(x * (W / 2 - .2 - cos(a) * .32), -.265, z * (H / 2 - .2 - sin(a) * .32)), rot=(0, x * z * math.degrees(a), 0), mat=M['gold']))
for i in range(9):
    for z in (-1, 1): L.append(ball('r', .055, at=((i - 4) * .8, -.25, z * (H / 2 - .36)), scale=(1, .6, 1), mat=M['gold'], seg=12))
for z in (-1.4, 1.4): L.append(cyl('hg', .16, .9, at=(-W / 2 - .06, -.05, z), mat=M['gold'], bevel=.03, seg=24))
done('panel', L)
# dial: knurled brass rim, enamel face (numbers are drawn in the game), grip
n = 60; P = []
for i in range(n): a = i / n * tau; b = (i + .5) / n * tau; P += [(cos(a) * 1.3, sin(a) * 1.3), (cos(b) * 1.24, sin(b) * 1.24)]
done('dial', [extrude('k', P, .2, rot=F, mat=M['gold'], bevel=.012), cyl('f', 1.17, .06, at=(0, -.21, 0), rot=F, mat=M['black'], seg=64), torus('r', 1.17, .035, at=(0, -.23, 0), rot=F, mat=M['gold'], seg=64, seg2=8), lathe('g', [(0, 0), (.62, 0), (.56, .1), (.42, .16), (.42, .42), (.36, .5), (.2, .5), (.16, .46), (0, .46)], at=(0, -.2, 0), rot=F, mat=M['brass'], seg=40), box('m', (.05, .05, .22), at=(0, -.71, .27), mat=M['red'], bevel=.01)] + [cyl('kn', .035, .3, at=(cos(i / 20 * tau) * .425, -.5, sin(i / 20 * tau) * .425), rot=F, mat=M['brass'], seg=6) for i in range(20)])
# wheel with three gates cut in its rim at 0, and the angles are set by turning separate copies: rim, spokes, one notch per 'notch'
o = extrude('g', [(cos(i / 72 * tau) * .74, sin(i / 72 * tau) * .74) for i in range(72)], .16, rot=F, mat=M['brass'], bevel=.012); apply(o)
for d in (90, 210, 330): a = math.radians(d); cut(o, box('c', (.17, 1, .3), at=(cos(a) * .7, 0, sin(a) * .7), rot=(0, 90 - d, 0)))
for d in (30, 150, 270): a = math.radians(d); cut(o, cyl('c', .17, 1, at=(cos(a) * .4, 0, sin(a) * .4), rot=F, seg=20))
sharp(o, 30)
done('disc', [o, torus('r', .56, .018, at=(0, -.165, 0), rot=F, mat=M['gold'], seg=48, seg2=6), cyl('h', .16, .26, at=(0, -.08, 0), rot=F, mat=M['steel'], bevel=.02, seg=24), cyl('h2', .07, .34, at=(0, -.08, 0), rot=F, mat=M['gold'], seg=16)])
done('fence', [box('b', (.13, .14, .62), at=(0, -.08, .31), mat=M['steel'], bevel=.02), cyl('t', .1, .2, at=(0, -.08, .68), rot=F, mat=M['gold'], bevel=.02, seg=20), box('n', (.1, .13, .1), at=(0, -.08, -.02), mat=M['red'], bevel=.02)])
done('guide', [box('a', (.1, .2, .4), at=(s * .13, -.08, .42), mat=M['dark'], bevel=.02) for s in (-1, 1)] + [box('t', (.44, .22, .08), at=(0, -.08, .64), mat=M['gold'], bevel=.02)])
# sliding bolt
done('bolt', [cyl('b', .17, 4.2, at=(0, 0, 0), rot=(0, 90, 0), mat=M['steel'], bevel=.04, seg=28)] + [torus('r', .175, .03, at=(x, 0, 0), rot=(0, 90, 0), mat=M['gold'], seg=28, seg2=8) for x in (-1.7, -1.4, 1.4, 1.7)])
done('knob', [cyl('s', .06, .34, at=(0, -.17, 0), rot=F, mat=M['steel'], seg=14), lathe('k', [(0, 0), (.12, 0), (.2, .07), (.2, .17), (.12, .25), (0, .27)], at=(0, -.32, 0), rot=F, mat=M['red'], seg=24), torus('r', .2, .022, at=(0, -.44, 0), rot=F, mat=M['gold'], seg=24, seg2=8)])
done('bracket', [torus('r', .21, .055, at=(0, 0, 0), rot=(0, 90, 0), mat=M['gold'], seg=28, seg2=10), box('b', (.16, .3, .62), at=(0, .24, 0), mat=M['brass'], bevel=.03)])
# optics
done('mirror', [box('m', (1.1, .5, .05), at=(0, 0, 0), mat=M['glass']), box('f', (1.18, .56, .07), at=(0, 0, -.05), mat=M['gold'], bevel=.02), cyl('p', .2, .3, at=(0, .25, -.05), rot=F, mat=M['brass'], bevel=.03, seg=24)])
done('emitter', [cyl('b', .24, .9, at=(-.5, 0, 0), rot=(0, 90, 0), mat=M['black'], bevel=.04, seg=28), cyl('n', .15, .3, at=(.05, 0, 0), rot=(0, 90, 0), mat=M['gold'], bevel=.03, seg=24)] + [torus('r', .25, .025, at=(x, 0, 0), rot=(0, 90, 0), mat=M['gold'], seg=28, seg2=6) for x in (-.8, -.6, -.4, -.2)])
done('sensor', [cyl('b', .34, .2, at=(0, 0, 0), rot=F, mat=M['black'], bevel=.04, seg=32), torus('r', .29, .045, at=(0, -.11, 0), rot=F, mat=M['gold'], seg=32, seg2=8)] + [box('t', (.05, .08, .13), at=(cos(i / 8 * tau) * .38, -.02, sin(i / 8 * tau) * .38), rot=(0, 90 - i * 45, 0), mat=M['brass']) for i in range(8)])
done('gem', [mesh('g', [(0, -.16, 0)] + [(cos(i / 8 * tau) * .22, 0, sin(i / 8 * tau) * .22) for i in range(8)], [(0, i + 1, (i + 1) % 8 + 1) for i in range(8)], mat=M['white'], smooth=False)])
# lock cylinder: pins, spring, pick
done('pinkey', [lathe('p', [(0, 0), (.05, .03), (.17, .16), (.17, 1), (0, 1)], mat=M['brass'], seg=24)]); done('pindrv', [cyl('p', .17, .5, at=(0, 0, .25), mat=M['steel'], bevel=.025, seg=24)])
V, Fc = [], []; N, S = 110, 7
for i in range(N + 1):
    a = i / N * tau * 6.5; c = Vector((cos(a) * .135, sin(a) * .135, i / N)); r = Vector((cos(a), sin(a), 0))
    for j in range(S): b = j / S * tau; V.append(c + r * cos(b) * .026 + Vector((0, 0, 1)) * sin(b) * .026)
for i in range(N):
    for j in range(S): Fc.append((i * S + j, i * S + (j + 1) % S, (i + 1) * S + (j + 1) % S, (i + 1) * S + j))
done('spring', [mesh('s', V, Fc, mat=M['steel'])])
done('pick', [box('b', (6, .09, .09), at=(-3.1, 0, -.12), mat=M['steel'], bevel=.02), box('t', (.3, .09, .08), at=(-.06, 0, -.05), rot=(0, -28, 0), mat=M['steel'], bevel=.02), ball('e', .07, at=(.06, 0, .01), mat=M['steel'], seg=12), box('h', (1.6, .24, .3), at=(-5.6, 0, -.12), mat=M['red'], bevel=.08)])
# clock
done('clock', [cyl('b', 1.72, .24, at=(0, .06, 0), rot=F, mat=M['black'], seg=72, bevel=.03), torus('r', 1.72, .1, at=(0, -.06, 0), rot=F, mat=M['gold'], seg=72, seg2=12), cyl('f', 1.6, .03, at=(0, -.075, 0), rot=F, mat=M['white'], seg=72)] + [box('t', (.09 if i % 3 == 0 else .05, .03, .26 if i % 3 == 0 else .16), at=(sin(i / 12 * tau) * 1.4, -.1, cos(i / 12 * tau) * 1.4), rot=(0, i * 30, 0), mat=M['black']) for i in range(12)])
def hand(n, l, w, m): done(n, [extrude('h', [(-w * .5, -.3), (w * .5, -.3), (w * .35, 0), (w, l * .62), (0, l), (-w, l * .62), (-w * .35, 0)], .05, rot=F, mat=M[m], bevel=.01), cyl('c', .13, .09, at=(0, -.03, 0), rot=F, mat=M['gold'], bevel=.02, seg=24)])
hand('hand_m', 1.3, .09, 'black'); hand('hand_h', .86, .13, 'red')
# the round vault
L = [cyl('d', 2.5, .5, at=(0, 0, 0), rot=F, mat=M['black'], bevel=.07, seg=80), torus('r', 2.3, .06, at=(0, -.25, 0), rot=F, mat=M['gold'], seg=80, seg2=8), torus('r', 1.55, .045, at=(0, -.25, 0), rot=F, mat=M['gold'], seg=72, seg2=8)] + [cyl('b', .11, .12, at=(cos(i / 16 * tau) * 1.93, -.28, sin(i / 16 * tau) * 1.93), rot=F, mat=M['gold'], bevel=.03, seg=18) for i in range(16)] + [box('ry', (.06, .05, .52), at=(cos((i + .5) / 24 * tau) * 1.28, -.26, sin((i + .5) / 24 * tau) * 1.28), rot=(0, 90 - math.degrees((i + .5) / 24 * tau), 0), mat=M['gold']) for i in range(24)] + [cyl('lb', .16, .7, at=(cos(i / 8 * tau) * 2.35, .05, sin(i / 8 * tau) * 2.35), rot=(0, 90 - i * 45, 0), mat=M['steel'], bevel=.03, seg=18) for i in range(8)]; done('vault', L)
L = [torus('r', .92, .085, at=(0, -.5, 0), rot=F, mat=M['gold'], seg=64, seg2=12), cyl('h', .3, .6, at=(0, -.35, 0), rot=F, mat=M['brass'], bevel=.05, seg=32), ball('c', .2, at=(0, -.66, 0), scale=(1, .5, 1), mat=M['gold'])]
for i in range(5): a = (i + .25) / 5 * tau; L += [cyl('s', .055, 1.25, at=(cos(a) * .62, -.5, sin(a) * .62), rot=(0, 90 - math.degrees(a), 0), mat=M['steel'], seg=14), ball('k', .13, at=(cos(a) * 1.25, -.5, sin(a) * 1.25), mat=M['red'], seg=16)]
done('wheel', L)
fr = lathe('fr', [(2.55, 0), (3.05, 0), (3.05, .5), (2.95, .6), (2.62, .6), (2.55, .5), (2.55, 0)], at=(0, .3, 0), rot=F, mat=M['black'], seg=80); L = [fr, torus('t', 2.62, .05, at=(0, -.3, 0), rot=F, mat=M['gold'], seg=80, seg2=8), torus('t', 2.98, .05, at=(0, -.27, 0), rot=F, mat=M['gold'], seg=80, seg2=8)]; done('vframe', L)
# the loot: a golden rubber duck on a cushion
b = ball('b', .62, at=(0, 0, .55), scale=(1.12, 1.0, .78), mat=M['duck'], seg=36); hd = ball('hd', .4, at=(0, -.35, 1.2), mat=M['duck'], seg=32); t = ball('tl', .26, at=(0, .62, .8), scale=(.8, 1.1, .7), rot=(35, 0, 0), mat=M['duck'], seg=20)
done('duck', [b, hd, t] + [ball('w', .36, at=(s * .6, .06, .62), scale=(.35, 1.1, .7), rot=(-14, 0, 0), mat=M['duck'], seg=20) for s in (-1, 1)] + [ball('bk', .19, at=(0, -.76, 1.13), scale=(1.15, 1, .42), mat=M['orange'], seg=20)] + [ball('e', .065, at=(s * .17, -.69, 1.32), mat=M['black'], seg=12) for s in (-1, 1)])
done('plinth', [box('c', (1.9, 1.9, .3), at=(0, 0, -.12), mat=M['velvet'], bevel=.14), cyl('p', .75, 1.6, at=(0, 0, -1.05), mat=M['black'], bevel=.05, seg=40), torus('r', .78, .05, at=(0, 0, -.32), mat=M['gold'], seg=40, seg2=8)], 3)
done('coin', [cyl('c', .17, .035, mat=M['gold'], bevel=.008, seg=20)], 1)
done('column', [box('c', (.9, .5, 6.6), at=(0, 0, 3.3), mat=M['black'], bevel=.04)] + [box('f', (.07, .06, 6.0), at=((k - 1.5) * .2, -.27, 3.2), mat=M['gold'], bevel=.015) for k in range(4)] + [box('b', (1.1, .7, .4), at=(0, 0, .2), mat=M['dark'], bevel=.05), box('b', (1.1, .7, .3), at=(0, 0, 6.5), mat=M['gold'], bevel=.05)])
ao(K, strength=.75, dist=.35, samples=12)
for o in K:
    while o.data.uv_layers: o.data.uv_layers.remove(o.data.uv_layers[0])
sizes = {'panel': (-9, 0, 5), 'dial': (-2.5, 0, 9.5), 'gear_a': (-6, 0, 10), 'gear_b': (-7.8, 0, 9.3), 'gear_c': (-8.9, 0, 9.3), 'gear_d': (-9, 0, 11), 'disc': (.2, 0, 9.5), 'fence': (1.5, 0, 9.2), 'guide': (2.2, 0, 9.2), 'bolt': (5, 0, 10), 'knob': (5, 0, 9), 'bracket': (6, 0, 9), 'mirror': (8.5, 0, 10), 'emitter': (8.5, 0, 9), 'sensor': (10, 0, 9), 'gem': (10.8, 0, 9), 'pinkey': (-3.4, 0, 6), 'pindrv': (-3.9, 0, 6), 'spring': (-4.3, 0, 6), 'pick': (3, 0, 7.6), 'clock': (-2, 0, 3), 'hand_m': (-2, -.2, 3), 'hand_h': (-2, -.25, 3), 'vault': (3.8, 0, 3.6), 'wheel': (3.8, -.1, 3.6), 'vframe': (3.8, .1, 3.6), 'duck': (9, -.5, 5), 'plinth': (9, -.5, 4.8), 'coin': (7.4, 0, 6), 'column': (11.4, 0, 1.6)}
for o in K: o.location = sizes[o.name]
bpy.context.view_layer.update(); preview('/home/claude/qa/work/night/safe.png', eye=(0, -27, 8), look=(1, 0, 6), size=(1200, 640), samples=12)
for o in K: o.location = (0, 0, 0)
export('safe/safe.glb', K); print({o.name: sum(len(p.vertices) - 2 for p in o.data.polygons) for o in K})
