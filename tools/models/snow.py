# Models for Powder: the rider (separate limbs, each with its pivot at the joint), board, trees, rocks, and the things on the mountain.
import sys, math, random; sys.path.insert(0, 'tools'); from bl import *
OUT = '/home/claude/qa/work/air/'; random.seed(5)
def bar(n, a, b, w, m, bev=0): a, b = Vector(a), Vector(b); d = b - a; o = box(n, (w, w, d.length), mat=m, bevel=bev); o.rotation_euler = d.to_track_quat('Z', 'Y').to_euler(); o.location = (a + b) / 2; return o
def origin(o): apply(o); o.data.transform(o.matrix_world); o.matrix_world = Matrix(); return o
def piece(n, P, s=.55, d=.5): o = join(P, n); origin(o); ao([o], s, 14, d); return o
reset(); coat = mat('coat', '#f2603e', rough=.75); coat2 = mat('coat2', '#ffd27a', rough=.75); pant = mat('pant', '#2f4a7c', rough=.8); glove = mat('glove', '#23315a', rough=.7); hat = mat('hat', '#ffc83a', rough=.95); hat2 = mat('hat2', '#ffffff', rough=.95); skin = mat('skin', '#f0b48c', rough=.6); gog = mat('gog', '#3a2a6a', rough=.05, metal=.8, coat=1); gogf = mat('gogf', '#ffffff', rough=.4); boot = mat('boot', '#e8ecf6', rough=.5); bmat = mat('bmat', '#7a5af0', rough=.25, coat=.8); bm2 = mat('bm2', '#5ff0d8', rough=.25, coat=.8); hair = mat('hair', '#5a3420', rough=.9)
R = []
R.append(piece('torso', [ball('b', .23, (0, 0, .12), (1.0, .82, .8), mat=pant), ball('c', .25, (0, .0, .34), (1.05, .82, 1.15), mat=coat), torus('w', .215, .045, (0, 0, .15), mat=coat, seg=32, seg2=10), cyl('col', .125, .11, (0, 0, .62), mat=coat2, bevel=.035, seg=24), box('zip', (.035, .02, .36), (0, -.207, .36), (8, 0, 0), coat2, .008), box('pk', (.1, .03, .08), (.12, -.19, .24), (0, 0, 14), coat2, .012), ball('hood', .15, (0, .13, .56), (1.1, .8, .75), mat=coat), ball('s1', .11, (.22, 0, .5), mat=coat), ball('s2', .11, (-.22, 0, .5), mat=coat)]))
R.append(piece('head', [ball('h', .165, (0, 0, .17), (1, 1, 1.06), mat=skin), ball('ht', .182, (0, .012, .225), (1, 1, .92), mat=hat), torus('br', .17, .036, (0, .004, .215), (-8, 0, 0), hat2, 32, 10), ball('pp', .062, (0, .03, .42), mat=hat2, seg=14), box('gf', (.27, .08, .125), (0, -.135, .145), mat=gogf, bevel=.045), box('g', (.235, .05, .092), (0, -.163, .145), mat=gog, bevel=.036), ball('ns', .028, (0, -.17, .07), mat=skin, seg=10), torus('st', .168, .016, (0, 0, .15), mat=gogf, seg=28, seg2=6), ball('hr', .14, (0, .07, .07), (1.05, .8, .9), mat=hair, seg=16)], .4))
def limb(n, L, r0, r1, m, extra=()): return piece(n, [lathe('l', [(0, .0 + r0 * .9), (r0 * .75, r0 * .6), (r0, 0), (r0 * .97, -L * .4), (r1 * 1.04, -L * .9), (r1 * .9, -L - r1 * .5), (0, -L - r1 * .85)], mat=m, seg=18), *extra], .3)
R += [limb('uarm', .27, .088, .076, coat), limb('larm', .25, .08, .068, coat, (torus('cf', .066, .022, (0, 0, -.235), mat=coat2, seg=20, seg2=8), ball('gl', .078, (0, 0, -.315), (.9, 1.05, 1.15), mat=glove, seg=16), ball('th', .034, (0, -.075, -.29), mat=glove, seg=10))), limb('uleg', .4, .125, .102, pant), limb('lleg', .38, .108, .098, pant, (torus('cf', .095, .025, (0, 0, -.34), mat=pant, seg=20, seg2=8),))]
R.append(piece('boot', [box('b', (.15, .29, .13), (0, -.045, .065), mat=boot, bevel=.05), cyl('s', .088, .17, (0, .03, .16), mat=boot, bevel=.03, seg=18), box('st', (.17, .09, .06), (0, -.06, .13), mat=bm2, bevel=.02), box('hb', (.2, .06, .25), (0, .13, .15), (-8, 0, 0), glove, .02), box('bp', (.2, .32, .03), (0, -.02, .012), mat=glove, bevel=.01)], .5))
# board: a rounded plank turned up at both ends (long axis = y)
n = 36; V, F = [], []
for i in range(n + 1):
    t = i / n * 2 - 1; y = t * .82; w = .15 * (1 - .12 * math.cos(t * math.pi * .5)); e = max(0, abs(t) - .74) / .26; w *= math.sqrt(max(0, 1 - e ** 2.4)) if e else 1; z = .15 * max(0, (abs(t) - .66) / .34) ** 1.7
    for x in (-1, -.5, .5, 1): V.append((x * max(w, .004), y, z))
for i in range(n): F += [(i * 4 + k, i * 4 + k + 1, i * 4 + k + 5, i * 4 + k + 4) for k in range(3)]
b = mesh('board', V, F, mat=bmat); b.data.materials.append(bm2)
for i, p in enumerate(b.data.polygons): row = i // 3; p.material_index = 1 if (row // 3) % 4 == (i % 3) % 4 or row < 3 or row > n - 4 else 0
s = b.modifiers.new('s', 'SOLIDIFY'); s.thickness = .022; s.offset = 1; R.append(origin(b))
# show it standing together
def show(o, at, rot=(0, 0, 0)): c = o.copy(); bpy.context.collection.objects.link(c); c.location = at; c.rotation_euler = [math.radians(r) for r in rot]; return c
N = {o.name: o for o in R}; tmp = [show(N['torso'], (0, 0, .82)), show(N['head'], (0, -.02, 1.47)), show(N['board'], (0, 0, 0), (0, 0, 90))]
for s in (-1, 1): tmp += [show(N['uleg'], (s * .11, 0, .84), (-18, -s * 22, 0)), show(N['lleg'], (s * .26, -.12, .48), (20, -s * 4, 0)), show(N['boot'], (s * .27, 0, .03)), show(N['uarm'], (s * .25, 0, 1.32), (0, -s * 50, 0)), show(N['larm'], (s * .46, 0, 1.15), (-30, -s * 30, 0))]
for o in R: o.hide_render = True
preview(OUT + 'p_rider.png', (1.3, -2.7, 1.5), (0, 0, .8), (420, 520), 20)
for o in tmp: bpy.data.objects.remove(o)
for o in R: o.hide_render = False
export('snow/rider.glb', R)

# ---- mountain things ----
reset(); leaf = mat('leaf', '#2f6a6e', rough=.95); leaf2 = mat('leaf2', '#4a8a86', rough=.95); snow = mat('snow', '#fff4f2', rough=.9); bark = mat('bark', '#6a4a4a', rough=.95); rock = mat('rock', '#8a86a6', rough=.95); wood = mat('wood', '#a8623e', rough=.85); dwood = mat('dwood', '#6e4038', rough=.9); warm = mat('warm', '#ffc070', emit=4); red = mat('red', '#f0583e', rough=.5, coat=.4); steel = mat('steel', '#9aa8c8', rough=.35, metal=.8); yel = mat('yel', '#ffc83a', rough=.5); teal = mat('teal', '#37c8c0', rough=.5); A = []
def cone(z, r, h, m, k=11, sag=.16, seed=0, off=0):       # a drooping skirt with a ragged hem
    V = [(0, 0, z + h)]; F = []; q = random.Random(seed)
    for j, f in ((0, .45), (1, 1.0)):
        for i in range(k * 2): a = i / (k * 2) * math.tau + off; rr = r * f * (1 + (.1 if i % 2 else -.1) * f + q.uniform(-.05, .05)); V.append((rr * math.cos(a), rr * math.sin(a), z + h * (1 - f) * .92 - (sag * h * (1 if i % 2 else .3)) * f))
    n = k * 2; F += [(0, 1 + i, 1 + (i + 1) % n) for i in range(n)] + [(1 + i, 1 + n + i, 1 + n + (i + 1) % n, 1 + (i + 1) % n) for i in range(n)]; V.append((0, 0, z + h * .1)); F += [(len(V) - 1, 1 + n + (i + 1) % n, 1 + n + i) for i in range(n)]
    o = mesh('c', V, F, mat=m, smooth=True); sharp(o, 50); return o
def tree(n, H, R0, L, sd):
    P = [cyl('t', .16, H * .3, (0, 0, H * .12), mat=bark, seg=8, r2=.11)]
    for i in range(L): f = i / L; z = H * (.14 + .8 * f); r = R0 * (1 - f) ** .85 + .12; h = H * .34 * (1 - f * .35); P.append(cone(z, r, h, leaf if i % 2 else leaf2, 7, .2, sd + i, i * .5)); P.append(cone(z + h * .16, r * .84, h * .9, snow, 7, .1, sd + i + 50, i * .5 + .2))
    A.append(piece(n, P, .6, 1.4))
tree('tree1', 6.2, 1.75, 4, 1); tree('tree2', 8.4, 1.8, 5, 9); tree('tree3', 3.4, 1.2, 3, 20)
def boulder(n, sd, s):
    o = ball('r', 1, (0, 0, .3), s, mat=rock, seg=14); apply(o); q = random.Random(sd); d = [Vector((q.uniform(-1, 1), q.uniform(-1, 1), q.uniform(-.6, 1))).normalized() for _ in range(9)]
    for v in o.data.vertices:
        for e in d: k = v.co.dot(e) - .72 * max(s) * (.8 + .2 * e.z); v.co -= e * max(0, k) * .9
    c = o.copy(); c.data = o.data.copy(); bpy.context.collection.objects.link(c); c.data.materials.clear(); c.data.materials.append(snow)
    for v in c.data.vertices: v.co = v.co * 1.03 + Vector((0, 0, .1)) if v.co.z > .38 else v.co * .86
    A.append(piece(n, [o, c], .5, 1))
boulder('rock1', 3, (1.5, 1.1, 1.0)); boulder('rock2', 8, (1.0, 1.2, 1.5))
P = [box('b', (7, 5, 2.6), (0, 0, 1.3), mat=wood, bevel=.05)] + [cyl('lg', .16, 7.6, (0, sy * 2.55, .3 + i * .36), (0, 90, 0), wood if i % 2 else dwood, seg=10) for sy in (-1, 1) for i in range(7)] + [box('w', (1.1, .1, 1.0), (x, -2.68, 1.6), mat=warm) for x in (-2.2, 2.2)] + [box('wf', (1.3, .12, .12), (x, -2.72, z), mat=snow, bevel=.03) for x in (-2.2, 2.2) for z in (1.05, 2.15)] + [box('wm', (.08, .14, 1.0), (x, -2.72, 1.6), mat=dwood) for x in (-2.2, 2.2)] + [box('d', (1.2, .14, 2.0), (0, -2.7, 1.1), mat=red, bevel=.05)]
P += [extrude('gab', [(-2.6, 0), (2.6, 0), (0, 2.3)], 6.9, (3.45, 0, 2.6), (90, 0, 90), wood)]; P[-1].location = (-3.45, 0, 2.6)
for s in (-1, 1): P += [box('rf', (8.4, 3.9, .16), (0, s * 1.6, 3.6), (-s * 41.5, 0, 0), dwood, .03), box('rs', (8.5, 3.9, .42), (0, s * 1.62, 3.86), (-s * 41.5, 0, 0), snow, .19)]
P += [box('ch', (.8, .8, 2.2), (2.2, 1.1, 4.6), mat=rock, bevel=.08), box('chs', (.95, .95, .22), (2.2, 1.1, 5.75), mat=snow, bevel=.1)]
A.append(piece('lodge', P, .6, 1.5))
P = [cyl('m', .24, 9, (0, 0, 4.5), mat=steel, seg=14, r2=.17), box('x', (4.6, .3, .3), (0, 0, 9), mat=red, bevel=.06)] + [cyl('w', .2, .14, (sx * 2.1 , y, 9.25), (90, 0, 90), steel, .03, 14) for sx in (-1, 1) for y in (-.6, -.2, .2, .6)] + [box('s', (4.7, .4, .14), (0, 0, 9.2), mat=snow, bevel=.06), cyl('b', .5, .6, (0, 0, .2), mat=rock, bevel=.08, seg=14)]; A.append(piece('pylon', P, .4))
P = [bar('h', (0, 0, 0), (0, .0, -1.9), .07, steel), box('s', (1.7, .5, .1), (0, -.2, -2.6), mat=red, bevel=.04), box('b', (1.7, .1, .6), (0, .08, -2.25), (-8, 0, 0), red, .04), bar('a', (-.8, .1, -1.9), (.8, .1, -1.9), .06, steel), bar('l', (-.8, .1, -1.9), (-.8, .05, -2.6), .06, steel), bar('l', (.8, .1, -1.9), (.8, .05, -2.6), .06, steel), box('sn', (1.6, .4, .08), (0, -.2, -2.52), mat=snow, bevel=.035)]; A.append(piece('chair', P, .3))
P = [box('r', (.13, 1, .1), (0, 0, 0), mat=yel, bevel=.02), box('r2', (.05, 1, .5), (0, 0, -.28), mat=steel)]; A.append(piece('rail', P, 0))
P = [cyl('p', .19, 6.4, (sx * 6.2, 0, 3.0), mat=red, bevel=.03, seg=14) for sx in (-1, 1)] + [box('b', (12.6, .22, 1.35), (0, 0, 5.7), mat=red, bevel=.08), box('b2', (12.3, .26, .95), (0, 0, 5.7), mat=snow, bevel=.05), box('sn', (12.7, .45, .28), (0, 0, 6.45), mat=snow, bevel=.13)] + [text('t', 'POWDER', 1.05, .1, (0, -.16, 5.68), (90, 0, 0), red, .015), text('t2', 'POWDER', 1.05, .1, (0, .16, 5.68), (90, 0, 180), red, .015)] + [ball('bl', .3, (sx * 6.2, 0, 6.5), mat=yel, seg=16) for sx in (-1, 1)]; A.append(piece('arch', P, .3))
P = [cyl('p', .035, 2.2, (0, 0, 1.1), mat=steel, seg=8), mesh('f', [(0, 0, 2.15), (.95, 0, 1.85), (0, 0, 1.5), (0, .02, 2.15), (.95, .02, 1.85), (0, .02, 1.5)], [(0, 2, 1), (3, 4, 5)], mat=red, smooth=False)]; A.append(piece('flag', P, 0))
star = [((.42 if i % 2 == 0 else .2) * math.sin(i * math.pi / 5), (.42 if i % 2 == 0 else .2) * math.cos(i * math.pi / 5)) for i in range(10)]; P = [extrude('s', star, .14, (0, .07, 0), (90, 0, 0), yel, .035)]; A.append(piece('star', P, 0))
for i, o in enumerate(A): o.location = ((i % 7) * 7 - 21, (i // 7) * 12, 3 if o.name == 'chair' else 1 if o.name in ('star', 'rail') else 0)
preview(OUT + 'p_mount.png', (0, -34, 14), (0, 4, 2), (1000, 480), 14)
for o in A: o.location = (0, 0, 0)
export('snow/mountain.glb', A)
