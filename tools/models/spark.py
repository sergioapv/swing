"""High Voltage: art deco power station with its Tesla coil, a kit of miniature buildings, and the things lying on the table.
python3 tools/models/spark.py   → assets/models/spark/{station,kit}.glb"""
import sys, os; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')); from bl import *
from math import cos, sin, pi, tau
def mats():
    g = {}
    for n, c, r, m in [('wall_brick', '#8a4a3c', .8, 0), ('wall_cream', '#c9b48e', .75, 0), ('wall_teal', '#3f6a70', .7, 0), ('wall_slate', '#5a6278', .6, .1), ('wall_plum', '#6a4460', .7, 0), ('stone', '#b9ab92', .7, 0), ('dark', '#1c2230', .5, .3), ('roof', '#54303a', .6, .1), ('roofteal', '#2c5a58', .45, .5), ('brass', '#d8a044', .28, 1), ('copper', '#d4744a', .25, 1), ('steel', '#8d97a8', .35, .9), ('neon', '#ff5aa0', .4, 0), ('white', '#ece4d4', .35, 0), ('red', '#b8322a', .4, .1), ('green', '#2c6a3c', .9, 0), ('ceramic', '#6a3420', .15, .1), ('wood', '#7a4a28', .5, 0), ('glassy', '#7fc8d8', .08, .2), ('bulb', '#ffe2a0', .3, 0)]: g[n] = mat(n, c, rough=r, metal=m)
    return g
def slim(L):      # one bevel segment and no texture coordinates: a third of the download, looks the same from table distance
    for o in L:
        for m in o.modifiers:
            if m.type == 'BEVEL': m.segments = 1
    return L
def nouv(os_):
    for o in os_:
        while o.data.uv_layers: o.data.uv_layers.remove(o.data.uv_layers[0])
def fin(L, w, h, x, y, z, m): L.append(box('f', (w, w, h), at=(x, y, z + h / 2), mat=m, bevel=.012))

# ---------- the power station ----------
reset(); M = mats(); L = []; A = L.append
A(box('b0', (7.2, 3.4, .35), at=(0, 0, .175), mat=M['stone'], bevel=.05)); A(box('b1', (6.6, 2.8, 1.5), at=(0, 0, 1.0), mat=M['wall_cream'], bevel=.04)); A(box('c1', (6.8, 3.0, .12), at=(0, 0, 1.78), mat=M['brass'], bevel=.03))
for s in (-1, 1):
    A(box('t', (1.3, 2.4, 2.6), at=(s * 2.35, 0, 1.5), mat=M['wall_cream'], bevel=.04)); A(box('t2', (1.0, 1.9, .5), at=(s * 2.35, 0, 3.0), mat=M['stone'], bevel=.04)); A(box('t3', (.7, 1.4, .35), at=(s * 2.35, 0, 3.4), mat=M['roofteal'], bevel=.04))
    A(lathe('chim', [(.0, 0), (.3, 0), (.24, 1.9), (.3, 1.95), (.3, 2.08), (.2, 2.08), (.2, 1.9)], at=(s * 2.95, .7, 1.8), mat=M['wall_brick'], seg=20))
    for k in range(5): fin(L, .09, 2.5, s * 2.35 + (k - 2) * .24, -1.24, .35, M['stone'])
    for k in range(3): A(lathe('ins', sum([[(.07, i * .13), (.17, i * .13 + .03), (.17, i * .13 + .06), (.07, i * .13 + .1)] for i in range(5)], []), at=(s * (1.1 + k * .32), -1.15, 1.84), mat=M['ceramic'], seg=14)); A(ball('kb', .1, at=(s * (1.1 + k * .32), -1.15, 2.55), mat=M['copper'], seg=12))
A(box('ent', (1.9, .5, 1.9), at=(0, -1.5, 1.1), mat=M['stone'], bevel=.04)); A(box('ent2', (1.4, .5, .35), at=(0, -1.5, 2.2), mat=M['stone'], bevel=.04)); A(box('door', (.6, .1, .95), at=(0, -1.76, .8), mat=M['dark'], bevel=.02))
for k in range(7): a = pi * k / 6; A(box('ray', (.05, .06, .62), at=(cos(a) * .45, -1.77, 1.42 + sin(a) * .35), rot=(0, 90 - math.degrees(a), 0), mat=M['brass'], bevel=.01))
for s in (-1, 1): A(box('col', (.16, .16, 1.75), at=(s * .72, -1.78, 1.05), mat=M['brass'], bevel=.03))
for i in range(3): A(box('stp', (2.2 - i * .3, .22, .12 * (i + 1)), at=(0, -2.15 + i * .16, .06 * (i + 1)), mat=M['stone'], bevel=.02))
A(cyl('ped', 1.35, .5, at=(0, .1, 2.05), mat=M['stone'], bevel=.05, seg=40)); A(cyl('ped2', 1.15, .2, at=(0, .1, 2.38), mat=M['brass'], bevel=.04, seg=40))
A(torus('prim', .98, .06, at=(0, .1, 2.6), mat=M['copper'])); A(torus('prim', .92, .06, at=(0, .1, 2.78), mat=M['copper'])); A(torus('prim', .86, .06, at=(0, .1, 2.96), mat=M['copper']))
sec = [(.0, 0), (.42, 0)]
for i in range(24): z = .05 + i * .094; sec += [(.42, z), (.465, z + .047)]
A(lathe('second', sec + [(.42, 2.35), (0, 2.35)], at=(0, .1, 2.45), mat=M['copper'], seg=24))
A(cyl('neck', .2, .5, at=(0, .1, 4.95), mat=M['brass'], bevel=.03)); A(torus('top1', .95, .3, at=(0, .1, 5.2), mat=M['steel'], seg=44, seg2=14)); A(cyl('disc', .95, .1, at=(0, .1, 5.2), mat=M['steel'], seg=40)); A(torus('top2', .5, .19, at=(0, .1, 5.62), mat=M['steel'], seg=36, seg2=12)); A(cyl('disc2', .5, .08, at=(0, .1, 5.62), mat=M['steel'])); A(lathe('spike', [(.0, 0), (.16, 0), (.1, .25), (.13, .3), (.03, .7), (0, .75)], at=(0, .1, 5.7), mat=M['brass'], seg=20))
st = join(slim(L), 'station'); ao([st], strength=.85, dist=1.2, samples=16); preview('/home/claude/qa/work/night/station.png', eye=(5, -11, 7), look=(0, 0, 2.6), size=(520, 480), samples=12); nouv([st]); export('spark/station.glb', [st])

# ---------- the kit ----------
reset(); M = mats(); K = []
def done(n, L): o = join(slim(L), n); bpy.context.view_layer.update(); o.data.transform(o.matrix_world); o.matrix_world = Matrix.Identity(4); K.append(o); return o
def gable(n, w, d, h, r, wall, roof):
    L = [box('b', (w, d, h), at=(0, 0, h / 2), mat=M[wall], bevel=.012), extrude('r', [(-w / 2 - .06, 0), (w / 2 + .06, 0), (0, r)], d + .12, at=(0, d / 2 + .06, h), rot=(90, 0, 0), mat=M[roof], bevel=.01), box('c', (.13, .13, .35), at=(w * .26, d * .15, h + r * .75), mat=M['wall_brick'], bevel=.01), box('dr', (.16, .04, .26), at=(0, -d / 2 - .01, .13), mat=M['dark']), box('bs', (w + .06, d + .06, .06), at=(0, 0, .03), mat=M['stone'])]; return done(n, L)
gable('town_a', .8, .8, .85, .45, 'wall_cream', 'roof'); gable('town_b', .7, .9, 1.1, .5, 'wall_brick', 'roofteal'); gable('town_c', .95, .75, .7, .4, 'wall_teal', 'roof')
def block(n, w, d, h, wall, tank):
    L = [box('b', (w, d, h), at=(0, 0, h / 2), mat=M[wall], bevel=.012), box('c', (w + .1, d + .1, .08), at=(0, 0, h), mat=M['stone'], bevel=.015), box('g', (w + .06, d + .06, .28), at=(0, 0, .14), mat=M['stone'], bevel=.015), box('p', (w * .8, d * .8, .06), at=(0, 0, h + .05), mat=M['dark'])]
    if tank: L += [cyl('t', .17, .3, at=(.2, .15, h + .38), mat=M['wood'], seg=14), cyl('tt', .19, .14, at=(.2, .15, h + .6), mat=M['roofteal'], r2=.01, seg=14)] + [box('l', (.03, .03, .22), at=(.2 + x * .1, .15 + y * .1, h + .13), mat=M['dark']) for x in (-1, 1) for y in (-1, 1)]
    else: L += [box('ac', (.3, .22, .16), at=(-.2, .1, h + .14), mat=M['steel'], bevel=.02), cyl('an', .012, .5, at=(.25, -.2, h + .3), mat=M['steel'], seg=6)]
    return done(n, L)
block('block_a', 1.0, 1.0, 1.7, 'wall_brick', 1); block('block_b', 1.15, .95, 1.35, 'wall_plum', 0); block('block_c', .95, 1.05, 2.1, 'wall_slate', 1)
def deco(n, w, tiers, wall, spire, crown):
    L = []; z = 0
    for i, (k, h) in enumerate(tiers):
        s = w * k; L.append(box('b', (s, s, h), at=(0, 0, z + h / 2), mat=M[wall], bevel=.015)); L.append(box('c', (s + .05, s + .05, .05), at=(0, 0, z + h), mat=M['brass'], bevel=.012))
        for x in (-1, -.34, .34, 1):
            for a in range(4): q = s / 2 + .015; px, py = x * s * .46, -q; ca, sa = cos(a * pi / 2), sin(a * pi / 2); L.append(box('f', (.055, .055, h + .1), at=(px * ca - py * sa, px * sa + py * ca, z + h / 2 + .05), mat=M['stone']))
        z += h
    L.append(lathe('cr', [(crown, 0), (crown * .8, .18), (crown * .45, .34), (.05, .5), (.03, .5 + spire), (0, .55 + spire)], at=(0, 0, z), mat=M['copper'], seg=8)); return done(n, L)
deco('deco_a', 1.35, [(1, 1.5), (.78, 1.2), (.55, .8)], 'wall_slate', .7, .32); deco('deco_b', 1.2, [(1, 1.3), (.76, 1.0), (.5, .5)], 'wall_teal', .5, .26); deco('deco_c', 1.25, [(1, 1.0), (.7, 1.6)], 'wall_cream', .4, .36)
L = [box('b', (1.7, 1.1, 1.0), at=(0, 0, .5), mat=M['wall_plum'], bevel=.02), box('f', (1.2, .16, 1.45), at=(0, -.55, .72), mat=M['stone'], bevel=.03), box('f2', (.7, .2, 1.75), at=(0, -.55, .87), mat=M['stone'], bevel=.03), box('mq', (1.35, .42, .14), at=(0, -.8, .52), mat=M['red'], bevel=.03), box('mb', (1.42, .46, .03), at=(0, -.8, .44), mat=M['brass'], bevel=.01), box('d', (.7, .05, .36), at=(0, -.64, .2), mat=M['dark'])]; done('cinema', L)
L = [box('b', (.9, .8, .75), at=(0, 0, .375), mat=M['wall_teal'], bevel=.015), box('c', (.98, .88, .08), at=(0, 0, .77), mat=M['stone'], bevel=.015)] + [box('a', (.11, .26, .02), at=(-.38 + i * .11, -.51, .47), rot=(28, 0, 0), mat=M['red' if i % 2 else 'white']) for i in range(8)]; done('shop', L)
L = [box('b', (1.8, 1.1, .7), at=(0, 0, .35), mat=M['wall_brick'], bevel=.015)] + [extrude('s', [(0, 0), (.6, 0), (0, .32)], 1.12, at=(-.9 + i * .6, .56, .7), rot=(90, 0, 0), mat=M['roofteal'], bevel=.008) for i in range(3)] + [box('d', (.45, .04, .45), at=(x, -.55, .23), mat=M['steel'], bevel=.01) for x in (-.5, .3)]; done('ware', L)
L = [lathe('b', [(.42, 0), (.42, .12), (.33, .16), (.21, 1.7), (.3, 1.74), (.3, 1.8)], mat=M['white'], seg=24), cyl('r1', .315, .28, at=(0, 0, .55), mat=M['red'], r2=.285, seg=24), cyl('r2', .27, .28, at=(0, 0, 1.2), mat=M['red'], r2=.24, seg=24), cyl('l', .15, .3, at=(0, 0, 1.95), mat=M['glassy'], seg=16), cyl('cap', .24, .2, at=(0, 0, 2.2), mat=M['roofteal'], r2=.02, seg=20), torus('rl', .28, .015, at=(0, 0, 1.92), mat=M['brass'], seg=24, seg2=6)]; done('light', L)
L = [box('l', (.07, .07, 1.5), at=(x * .3, y * .22, .75), rot=(y * 3, -x * 4, 0), mat=M['red']) for x in (-1, 1) for y in (-1, 1)] + [box('p', (.75, .6, .08), at=(0, 0, 1.5), mat=M['red'], bevel=.02), box('c', (.34, .34, .3), at=(-.1, 0, 1.7), mat=M['white'], bevel=.03), box('j', (.1, .1, 2.2), at=(.75, 0, 2.05), rot=(0, 58, 0), mat=M['red'], bevel=.02), box('jj', (.05, .05, 1.2), at=(.35, 0, 2.3), rot=(0, 100, 0), mat=M['steel']), cyl('w', .012, 1.7, at=(1.62, 0, 1.75), mat=M['steel'], seg=6), box('h', (.36, .3, .26), at=(1.62, 0, .85), mat=M['wall_teal'], bevel=.02)]; done('crane', L)
L = [extrude('h', [(-.9, -.22), (.6, -.24), (1.0, 0), (.6, .24), (-.9, .22)], .26, at=(0, 0, .02), mat=M['dark'], bevel=.03), box('c', (.5, .3, .28), at=(-.45, 0, .42), mat=M['white'], bevel=.02), cyl('f', .09, .3, at=(-.55, 0, .7), mat=M['red'], seg=12), box('b1', (.36, .3, .16), at=(.1, 0, .36), mat=M['wall_brick'], bevel=.01), box('b2', (.3, .28, .14), at=(.45, 0, .35), mat=M['wall_teal'], bevel=.01)]; done('boat', L)
# stadium: oval bowl
V, F, n = [], [], 56; pr = [(1.0, .0), (1.0, .6), (.94, .72), (.88, .7), (.6, .14), (.58, .03)]
for i in range(n): a = i / n * tau; V += [(cos(a) * 2.1 * (r if r > .7 else r), sin(a) * 1.65 * r, z) for r, z in pr]
for i in range(n): j = (i + 1) % n; F += [(i * 6 + k, j * 6 + k, j * 6 + k + 1, i * 6 + k + 1) for k in range(5)]
L = [mesh('bowl', V, F, mat=M['stone']), box('pitch', (2.05, 1.35, .05), at=(0, 0, .03), mat=M['green'], bevel=.02), box('m', (.02, 1.2, .01), at=(0, 0, .062), mat=M['white']), torus('mc', .25, .01, at=(0, 0, .062), mat=M['white'], seg=28, seg2=4)]
for i in range(28): a = i / 28 * tau; L.append(box('rib', (.08, .1, .66), at=(cos(a) * 2.13, sin(a) * 1.68, .33), rot=(0, 0, math.degrees(a)), mat=M['wall_slate'], bevel=.01))
for r, z in ((.68, .29), (.76, .45), (.84, .62)): o = torus('st', 1, .012, at=(0, 0, z + .015), mat=M['red'], seg=56, seg2=5); o.scale = (2.1 * r, 1.65 * r, 1); L.append(o)
for x in (-1, 1):
    for y in (-1, 1): L += [cyl('ms', .045, 1.9, at=(x * 1.75, y * 1.35, .95), mat=M['steel'], seg=8), box('mh', (.62, .08, .36), at=(x * 1.72, y * 1.3, 2.0), rot=(y * 18, 0, x * y * -38), mat=M['dark'], bevel=.02)]
done('stadium', L)
L = [box('l', (.09, .09, 2.35), at=(x * .5, y * .28, 1.13), rot=(0, -x * 24.5, 0), mat=M['white']) for x in (-1, 1) for y in (-1, 1)] + [cyl('ax', .09, .76, at=(0, 0, 2.15), rot=(90, 0, 0), mat=M['brass'], seg=16), box('p', (1.7, .95, .12), at=(0, 0, .06), mat=M['red'], bevel=.03)]; done('ferris', L)
L = [torus('r', 1.8, .035, at=(0, y, 0), rot=(90, 0, 0), mat=M['white'], seg=40, seg2=5) for y in (-.17, .17)] + [torus('r', 1.25, .022, at=(0, y, 0), rot=(90, 0, 0), mat=M['white'], seg=32, seg2=4) for y in (-.17, .17)]
for i in range(10):
    for y in (-.17, .17): a = i / 10 * tau; L.append(box('s', (.03, .025, 1.8), at=(sin(a) * .9, y, cos(a) * .9), rot=(0, math.degrees(a), 0), mat=M['steel']))
done('wheel', L)
done('gondola', [lathe('g', [(0, -.3), (.12, -.29), (.17, -.2), (.17, -.12)], mat=M['white'], seg=14), cyl('p', .012, .2, at=(0, 0, -.06), mat=M['brass'], seg=6), cyl('t', .2, .1, at=(0, 0, .02), r2=.02, mat=M['red'], seg=14)])
L = [cyl('b', .62, .1, at=(0, 0, .05), mat=M['red'], bevel=.02), cyl('p', .07, .7, at=(0, 0, .45), mat=M['brass'], seg=12)] + [cyl('pp', .015, .6, at=(cos(i * pi / 4) * .5, sin(i * pi / 4) * .5, .4), mat=M['brass'], seg=6) for i in range(8)]
for i in range(16): a, b = i / 16 * tau, (i + 1) / 16 * tau; L.append(mesh('t', [(cos(a) * .7, sin(a) * .7, .72), (cos(b) * .7, sin(b) * .7, .72), (0, 0, 1.15)], [(0, 1, 2)], mat=M['red' if i % 2 else 'white']))
done('carousel', L + [ball('k', .06, at=(0, 0, 1.17), mat=M['brass'], seg=10)])
done('tram', [box('b', (1.05, .36, .2), at=(0, 0, .17), mat=M['red'], bevel=.05), box('w', (1.0, .34, .17), at=(0, 0, .35), mat=M['bulb'], bevel=.02), box('r', (1.04, .38, .07), at=(0, 0, .47), mat=M['white'], bevel=.03), box('u', (.8, .28, .08), at=(0, 0, .05), mat=M['dark']), cyl('po', .014, .34, at=(0, 0, .66), mat=M['steel'], seg=6), ball('kn', .1, at=(0, 0, .86), mat=M['copper'], seg=14)])
# conductors
L = [box('l', (.045, .045, 1.25), at=(x * .14, y * .14, .62), rot=(y * 7, -x * 7, 0), mat=M['steel']) for x in (-1, 1) for y in (-1, 1)] + [box('h', (.34 - i * .07, .34 - i * .07, .03), at=(0, 0, .25 + i * .3), mat=M['steel']) for i in range(4)] + [cyl('bs', .3, .08, at=(0, 0, .04), mat=M['stone'], bevel=.02, seg=20), lathe('i', sum([[(.05, i * .07), (.11, i * .07 + .02), (.11, i * .07 + .035), (.05, i * .07 + .06)] for i in range(3)], []), at=(0, 0, 1.2), mat=M['ceramic'], seg=14), ball('k', .19, at=(0, 0, 1.55), mat=M['copper'], seg=20)]; done('pylon', L)
L = [cyl('b', .36, .12, at=(0, 0, .06), mat=M['dark'], bevel=.03, seg=8), cyl('b2', .27, .16, at=(0, 0, .2), mat=M['brass'], bevel=.03, seg=8), cyl('g', .17, .55, at=(0, 0, .55), mat=M['glassy'], seg=20), cyl('c', .21, .07, at=(0, 0, .85), mat=M['brass'], bevel=.02, seg=20), lathe('t', [(.12, 0), (.1, .1), (.03, .18), (.02, .5), (0, .54)], at=(0, 0, .88), mat=M['copper'], seg=14)]; done('fuse', L)
sec = [(.17, 0)]
for i in range(12): sec += [(.17, i * .07), (.195, i * .07 + .035)]
done('split', [cyl('b', .42, .16, at=(0, 0, .08), mat=M['stone'], bevel=.03, seg=24), torus('p', .32, .035, at=(0, 0, .22), mat=M['copper'], seg=28, seg2=8), lathe('s', sec + [(.17, .85)], at=(0, 0, .16), mat=M['copper'], seg=20), torus('t', .34, .13, at=(0, 0, 1.16), mat=M['steel'], seg=32, seg2=14), cyl('d', .34, .05, at=(0, 0, 1.16), mat=M['steel'], seg=24)])
L = [box('b', (2.6, .3, .12), at=(0, 0, .06), mat=M['dark'], bevel=.03), box('g', (2.3, .05, 1.0), at=(0, 0, .75), mat=M['white'], bevel=.02), box('t', (2.4, .12, .06), at=(0, 0, 1.28), mat=M['brass'], bevel=.02)]
for x in (-1.2, 0, 1.2): L.append(lathe('i', sum([[(.06, i * .13), (.17, i * .13 + .03), (.17, i * .13 + .06), (.06, i * .13 + .11)] for i in range(10)], []), at=(x, 0, .1), mat=M['ceramic'], seg=14))
done('wall', L)
done('lamp', [cyl('p', .014, .5, at=(0, 0, .25), mat=M['dark'], seg=6), ball('b', .045, at=(0, 0, .52), mat=M['bulb'], seg=8)])
done('tree', [cyl('t', .03, .2, at=(0, 0, .1), mat=M['wood'], seg=6), ball('c', .2, at=(0, 0, .36), scale=(1, 1, 1.15), mat=M['green'], seg=10), ball('c', .14, at=(.1, .05, .5), mat=M['green'], seg=8)])
# things on the table that tell you how small the city is
L = [lathe('m', [(0, 0), (1.15, 0), (1.25, .1), (1.25, 2.7), (1.2, 2.76), (1.12, 2.7), (1.1, .3), (0, .25)], mat=M['white'], seg=48), torus('h', .75, .17, at=(1.5, 0, 1.4), rot=(90, 0, 0), mat=M['white'], seg=32, seg2=12), cyl('cf', 1.11, .05, at=(0, 0, 2.25), mat=M['ceramic'], seg=40), torus('rg', 1.255, .035, at=(0, 0, 2.35), mat=M['copper'], seg=48, seg2=6), torus('rg', 1.255, .035, at=(0, 0, .4), mat=M['copper'], seg=48, seg2=6)]; done('mug', L)
L = [lathe('h', [(0, 0), (.42, .05), (.5, .3), (.42, .8), (.5, 1.3), (.46, 2.2), (.28, 2.6), (.3, 2.75), (0, 2.75)], at=(0, 0, .5), rot=(0, 90, 0), mat=M['glassy'], seg=10), cyl('s', .11, 3.6, at=(4.5, 0, .5), rot=(0, 90, 0), mat=M['steel'], seg=14), box('t', (.4, .3, .06), at=(6.4, 0, .5), mat=M['steel'], bevel=.02)]; done('driver', L)
ao(K, strength=.8, dist=.5, samples=12)
for i, o in enumerate(K): o.location = (i % 9 * 3 - 12, i // 9 * 4.2, 0)
bpy.context.view_layer.update(); preview('/home/claude/qa/work/night/kit.png', eye=(0, -17, 17), look=(0, 5.5, 0), size=(1100, 700), samples=10)
for o in K: o.location = (0, 0, 0)
nouv(K); export('spark/kit.glb', K)
for o in K: print(o.name, len(o.data.loop_triangles) or sum(len(p.vertices) - 2 for p in o.data.polygons))
