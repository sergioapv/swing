import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from outdoor_lib import *; from party_slim import slim
OUT = '/home/claude/qa/work/trick'; ONLY = sys.argv[1:]
# game axes: x right, y up (Blender z), the archer looks along -z (Blender +y); "front" faces the archer = Blender -y
_t, _c, _b = torus, cyl, ball
def torus(n, R, r, seg=36, seg2=8, **k): return _t(n, R, r, seg=min(seg, 44), seg2=min(seg2, 8), **k)
def boxes(name, L, m, bevel=.02):
    V, F = [], []
    for (sx, sy, sz), (x, y, z), *rot in L:
        R = Euler([math.radians(a) for a in (rot[0] if rot else (0, 0, 0))]).to_matrix(); b = len(V)
        for k in range(8): V.append(tuple(R @ Vector(((k & 1) - .5, (k >> 1 & 1) - .5, (k >> 2) - .5)) * 1 if 0 else R @ Vector((((k & 1) - .5) * sx, ((k >> 1 & 1) - .5) * sy, ((k >> 2) - .5) * sz)) + Vector((x, y, z))))
        F += [tuple(b + i for i in f) for f in ((0, 2, 3, 1), (4, 5, 7, 6), (0, 1, 5, 4), (2, 6, 7, 3), (0, 4, 6, 2), (1, 3, 7, 5))]
    o = mesh(name, V, F, mat=m, bevel=bevel)
    if bevel: o.modifiers['bevel'].segments = 1
    return o
def tint(sc=(2.2, .15, .15), amt=.22, warm=0, seed=0):
    def f(co, n, c):
        h = math.sin(math.floor(co.x * sc[0] + .001) * 127.1 + math.floor(co.y * sc[1]) * 311.7 + math.floor(co.z * sc[2]) * 74.7 + seed) * 43758.5; h -= math.floor(h); k = 1 - amt + 2 * amt * h; return (c[0] * k, c[1] * k * (1 - warm * h), c[2] * k * (1 - warm * h))
    return f
def gearO(r, teeth, depth, w):  # outline
    P = []
    for i in range(teeth):
        for a, q in ((-.27, r), (-.16, r + depth), (.16, r + depth), (.27, r)): t = (i + a) / teeth * math.tau; P.append((math.cos(t) * q, math.sin(t) * q))
    return P
def gear(name, r, teeth, th, m, spokes=5, hub=None, at=(0, 0, 0)):
    g = extrude(name, gearO(r, teeth, r * .13, 0), th, at=(0, 0, -th / 2), mat=m, bevel=.012); bev1(g)
    if spokes:
        for i in range(spokes):
            a = (i + .5) / spokes * math.tau; h = cyl('h', r * .235 if spokes > 4 else r * .3, th * 3, at=(math.cos(a) * r * .55, math.sin(a) * r * .55, 0), mat=m, seg=14); cut(g, h)
    g.data.transform(Matrix.Rotation(math.radians(90), 4, 'X')); g.location = at; return crisp(g)
def bev1(o):
    for m in o.modifiers:
        if m.type == 'BEVEL': m.segments = 1
    return apply(o)
def crisp(o):
    bpy.context.view_layer.objects.active = o
    if o.data.has_custom_normals: bpy.ops.mesh.customdata_custom_splitnormals_clear()
    for p in o.data.polygons: p.use_smooth = False
    return o
# ---------------------------------------------------------------- props
def props():
    fresh(); st = M('#c9d2de', 'metal'); dkst = M('#4a5262', 'metal'); br = M('#d99a3a', 'metal'); cop = M('#c0683a', 'metal'); wd = M('#9a6236', 'satin'); wd2 = M('#6b4022', 'satin'); stone = M('#8d93a8'); red = M('#d8382c', 'gloss'); straw = M('#e0b95e'); sack = M('#c9a26a'); iron = M('#343a48', 'metal'); out = []
    def add(P, n, **k): out.append(melt(P, n, dist=k.pop('dist', .3), samples=12, **k))
    # saw blade shield, radius 1
    g = extrude('saw', [(math.cos(t) * r, math.sin(t) * r) for i in range(28) for t, r in ((i / 28 * math.tau, .9), ((i + .75) / 28 * math.tau, 1.0))], .04, at=(0, 0, -.02), mat=st, bevel=.006); bev1(g); g.data.transform(Matrix.Rotation(math.radians(90), 4, 'X'))
    add([g, torus('r1', .74, .02, rot=(90, 0, 0), at=(0, -.02, 0), mat=st), torus('r2', .5, .014, rot=(90, 0, 0), at=(0, -.02, 0), mat=dkst), cyl('hub', .2, .14, rot=(90, 0, 0), mat=br, bevel=.02), cyl('hub2', .08, .2, rot=(90, 0, 0), mat=iron, bevel=.02, seg=6), cyl('back', .1, .35, at=(0, .18, 0), rot=(90, 0, 0), mat=iron, seg=12)], 'shield')
    # gong, radius 1
    prof = [(0, .10), (.2, .095), (.26, .04), (.5, .02), (.52, .034), (.56, .034), (.58, .02), (.9, 0), (.99, -.03), (1.0, -.12), (.96, -.12), (.9, -.03), (0, -.02)]
    add([lathe('g', prof[::-1], rot=(90, 0, 0), mat=br), torus('e', .985, .03, at=(0, .05, 0), rot=(90, 0, 0), mat=cop), *[ball('s', .025, at=(math.cos(a) * .75, -.015, math.sin(a) * .75), mat=cop, seg=8) for a in [i * math.tau / 12 for i in range(12)]]], 'gong')
    # hoop, inner radius 1 → drawn a touch larger, wrapped
    add([torus('h', 1.02, .055, rot=(90, 0, 0), mat=br, seg2=12), *[torus('w', .07, .022, at=(math.cos(a) * 1.02, 0, math.sin(a) * 1.02), rot=(0, 90 - math.degrees(a) + 90, 0), mat=red, seg=14, seg2=6) for a in [i * math.tau / 10 for i in range(10)]], torus('ey', .08, .02, at=(0, 0, 1.15), rot=(90, 0, 0), mat=iron, seg=14, seg2=6)], 'hoop')
    # brazier: flame sits at the origin
    add([lathe('b', [(0, -.52), (.2, -.5), (.38, -.36), (.46, -.16), (.5, -.14), (.5, -.1), (.42, -.12), (.33, -.3), (0, -.34)], mat=iron, seg=32), torus('rim', .48, .03, at=(0, 0, -.12), mat=br), *[boxes('sp', [((.03, .03, .22), (math.cos(a) * .47, math.sin(a) * .47, -.04), (0, 0, math.degrees(a)))], br, .006) for a in [i * math.tau / 8 for i in range(8)]], *[ball('coal', .1, at=(math.cos(i * 2.4) * .2, math.sin(i * 2.4) * .2, -.26), mat=M('#30202a'), seg=8) for i in range(7)], cyl('p', .05, 1.6, at=(0, 0, -1.3), mat=iron, seg=12), *[boxes('lg', [((.05, .6, .05), (math.cos(a) * .22, math.sin(a) * .22, -2.0), (-32, 0, math.degrees(a) - 90))], iron, .01) for a in (.5, 2.6, 4.7)]], 'brazier')
    # torch: bowl at the origin on a post
    add([lathe('b', [(0, -.32), (.1, -.3), (.24, -.12), (.3, .02), (.27, .03), (.2, -.08), (0, -.12)], mat=br, seg=28), torus('ri', .285, .025, at=(0, 0, .02), mat=cop, seg=32, seg2=8), cyl('p', .06, 2.6, at=(0, 0, -1.55), mat=wd2, seg=12, bevel=.01), torus('c1', .075, .02, at=(0, 0, -.42), mat=br, seg=20, seg2=8), torus('c2', .075, .02, at=(0, 0, -.9), mat=br, seg=20, seg2=8), ball('w', .17, at=(0, 0, -.02), scale=(1, 1, .7), mat=M('#4a3a34'), seg=14)], 'torch')
    # apple radius 1
    add([lathe('a', [(0, -.72), (.22, -.86), (.5, -.82), (.8, -.45), (.98, .1), (.92, .5), (.66, .78), (.34, .82), (.12, .68), (0, .55)], mat=red, seg=28), curve('stem', [(0, 0, .55), (.04, 0, .85), (.16, 0, 1.15)], .06, .04, wd2, seg=8), mesh('leaf', [(.1, 0, .95), (.4, -.22, 1.12), (.85, 0, 1.0), (.4, .22, 1.12), (.42, 0, 1.2)], [(0, 1, 4), (1, 2, 4), (2, 3, 4), (3, 0, 4), (0, 3, 1), (1, 3, 2)], mat=M('#4fa838', 'satin'))], 'apple')
    # straw dummy, 0 → 1.74 m
    R = random.Random(5); P = [cyl('post', .045, 1.5, at=(0, .06, .6), mat=wd2, seg=10), cyl('arm', .04, 1.15, at=(0, .02, 1.12), rot=(0, 90, 0), mat=wd2, seg=10), lathe('body', [(0, .42), (.2, .44), (.27, .62), (.24, .95), (.27, 1.18), (.12, 1.3), (0, 1.31)], mat=sack, seg=20), lathe('head', [(0, 1.27), (.13, 1.3), (.19, 1.45), (.18, 1.58), (.1, 1.69), (0, 1.71)], mat=M('#dcb87e'), seg=20), torus('nk', .1, .025, at=(0, 0, 1.29), mat=red, seg=20, seg2=8), torus('bl', .255, .022, at=(0, 0, .8), mat=wd2, seg=24, seg2=6), boxes('patch', [((.16, .02, .16), (.08, -.25, 1.02), (0, 8, 0))], M('#4a78b8'), .006)]
    for x in (-.065, .065): P.append(cyl('eye', .024, .02, at=(x, -.18, 1.52), rot=(90, 0, 0), mat=M('#2a2024', 'gloss'), seg=12))
    P.append(curve('sm', [(-.07, -.178, 1.43), (0, -.196, 1.4), (.07, -.178, 1.43)], .008, .008, M('#2a2024'), seg=6)); 
    for x, z, n in ((-.58, 1.12, 14), (.58, 1.12, 14), (0, .42, 22)):
        for i in range(n): d = Vector((R.uniform(-1, 1) * (.5 if x == 0 else .4) + (x and math.copysign(1, x)), R.uniform(-1, 1) * .4, R.uniform(-1, 1) * .4 - (1 if x == 0 else .1))).normalized() * R.uniform(.14, .24); P.append(cyl('st', .008, d.length, at=(x + d.x / 2 + (R.uniform(-.14, .14) if x == 0 else 0), d.y / 2, z + d.z / 2), mat=straw, seg=4)); P[-1].rotation_euler = d.to_track_quat('Z', 'Y').to_euler()
    add(P, 'dummy')
    # iron weight in a unit cube, ring on top
    add([lathe('w', [(0, -.5), (.44, -.5), (.5, -.44), (.5, .05), (.4, .2), (.2, .28), (.14, .4), (0, .4)], mat=iron, seg=8), torus('e', .1, .035, at=(0, 0, .46), rot=(90, 0, 0), mat=st, seg=20, seg2=8), torus('b', .49, .03, at=(0, 0, -.2), mat=br, seg=8, seg2=6)], 'weight', dist=.4)
    # clay pot radius 1 with a painted face target band
    add([lathe('p', [(0, -.9), (.5, -.9), (.62, -.82), (.95, -.3), (1.0, .1), (.82, .5), (.52, .68), (.5, .8), (.62, .9), (.56, .92), (.42, .8), (.4, .6), (0, .5)], mat=M('#c8603a', 'satin'), seg=36), torus('b1', .985, .035, at=(0, 0, .0), mat=M('#f4e4c0'), seg=36, seg2=6), torus('b2', .9, .03, at=(0, 0, .34), mat=M('#2f7f8f'), seg=36, seg2=6), torus('b3', .84, .03, at=(0, 0, -.5), mat=M('#f4e4c0'), seg=36, seg2=6)], 'pot')
    # clock gear with three holes: radius 1.9, holes at 1.15, radius .52+ (game: hd/r .6053, hr/r .2737) → drawn for r=1
    g = extrude('wg', gearO(.9, 26, .1, 0), .09, at=(0, 0, -.045), mat=br, bevel=.008); bev1(g)
    for i in range(3): a = i / 3 * math.tau; cut(g, cyl('h', .285, 1, at=(math.cos(a) * .6053, math.sin(a) * .6053, 0), mat=br, seg=24))
    for i in range(3): a = (i + .5) / 3 * math.tau; cut(g, cyl('h', .085, 1, at=(math.cos(a) * .7, math.sin(a) * .7, 0), mat=br, seg=16))
    g.data.transform(Matrix.Rotation(math.radians(90), 4, 'X')); crisp(g); add([g, *[torus('hr', .29, .018, at=(math.cos(i / 3 * math.tau) * .6053, -.045, math.sin(i / 3 * math.tau) * .6053), rot=(90, 0, 0), mat=M('#5fe0c8', 'gloss'), seg=32, seg2=8) for i in range(3)], cyl('hb', .2, .16, rot=(90, 0, 0), mat=cop, bevel=.02), cyl('hc', .08, .22, rot=(90, 0, 0), mat=st, bevel=.015, seg=6), torus('or', .86, .015, at=(0, -.045, 0), rot=(90, 0, 0), mat=cop)], 'wheel', strength=.1)
    # fan: ring + blades (blades separate, faces +z in Blender = blows up; the game turns it)
    add([torus('f', 1.0, .07, mat=cop), torus('f2', 1.0, .07, at=(0, 0, .25), mat=cop), *[boxes('s', [((.06, .06, .3), (math.cos(a), math.sin(a), .12))], iron, .01) for a in [i * math.tau / 8 for i in range(8)]], *[boxes('x', [((2, .05, .04), (0, 0, -.02), (0, 0, k))], iron, .008) for k in (0, 60, 120)]], 'fan')
    bl = [mesh('b', [(.1, -.08, .06), (.3, -.24, .02), (.9, -.3, .04), (.94, .1, .2), (.3, .12, .16), (.1, .08, .1)], [(0, 1, 2, 3, 4, 5)], mat=st) for i in range(5)]
    for i, b in enumerate(bl): b.rotation_euler = (0, 0, i * math.tau / 5); s = b.modifiers.new('s', 'SOLIDIFY'); s.thickness = .02
    add(bl + [ball('h', .16, at=(0, 0, .13), mat=br, seg=16)], 'blades')
    # horseshoe magnet, about 1 m, opening downwards/forwards
    def arc(a0, a1, m): return curve('m', [(math.cos(a) * .42, 0, math.sin(a) * .42 + .1) for a in [a0 + (a1 - a0) * i / 6 for i in range(7)]], .16, .16, m, seg=16)
    add([arc(0, math.pi, red), cyl('l1', .16, .3, at=(-.42, 0, -.05), mat=red, seg=20), cyl('l2', .16, .3, at=(.42, 0, -.05), mat=red, seg=20), cyl('t1', .165, .22, at=(-.42, 0, -.3), mat=st, seg=20, bevel=.02), cyl('t2', .165, .22, at=(.42, 0, -.3), mat=st, seg=20, bevel=.02)], 'magnet')
    # switch: a round stone button in a brass frame, radius 1
    add([cyl('f', 1, .3, at=(0, .15, 0), rot=(90, 0, 0), mat=stone, seg=28, bevel=.06), torus('r', .8, .07, at=(0, 0, 0), rot=(90, 0, 0), mat=br, seg=36), ball('b', .62, at=(0, .05, 0), scale=(1, .45, 1), mat=M('#5fe0c8', 'gloss'), seg=24)], 'switch')
    # powder keg launcher (fuse end at the origin) and rocket
    add([lathe('k', [(0, -1.0), (.36, -1.0), (.44, -.62), (.38, -.24), (0, -.24)], mat=wd, seg=24), torus('k1', .42, .03, at=(0, 0, -.8), mat=iron, seg=28, seg2=6), torus('k2', .42, .03, at=(0, 0, -.44), mat=iron, seg=28, seg2=6), curve('fu', [(0, 0, -.26), (.05, -.05, -.1), (0, 0, .06)], .035, .03, M('#e8dcc0'), seg=8), ball('ft', .09, at=(0, 0, .08), mat=red, seg=12)], 'keg')
    add([cyl('b', .11, .5, mat=red, seg=16, bevel=.01), cyl('n', .14, .22, at=(0, 0, .36), mat=M('#ffd84a', 'gloss'), seg=16, r2=.005), torus('r', .112, .015, at=(0, 0, .1), mat=M('#f8f4e8'), seg=20, seg2=6), torus('r', .112, .015, at=(0, 0, -.1), mat=M('#f8f4e8'), seg=20, seg2=6), cyl('s', .015, 1.0, at=(.11, 0, -.4), mat=wd, seg=6)], 'rocket')
    P2 = out[:]; 
    for i, o in enumerate(P2): o.location = ((i % 6) * 2.4, 0, -(i // 6) * 2.9)
    preview(OUT + '/props.png', eye=(6, -21, -2.6), look=(6, 0, -3.1), size=(1000, 640), samples=12)
    for o in P2: o.location = (0, 0, 0)
    slim(export('trick/props.glb', out))
# ---------------------------------------------------------------- the workshop
def workshop():
    fresh(); R = random.Random(2); fl = M('#a9723f', 'satin'); wl = M('#8a5a34'); bm = M('#5a3820', 'satin'); st = M('#c4ccd8', 'metal'); br = M('#d9a040', 'metal'); red = M('#c8402e', 'satin'); teal = M('#2f7f86', 'satin'); cream = M('#efe2c4'); dk = M('#3a2a22')
    floor = boxes('fl', [((.68, 3.9, .1), (-7.2 + .7 * i, -3 + 4 * j + (i % 2) * 1.9, -.05)) for i in range(22) for j in range(7)], fl, .012); floor = melt([floor], 'floor', dist=.5, samples=10, paint=tint((1.4286, .25, 1), .2, .12, 3))
    # side and back walls: upright boards; windows left open on the right side and at the back
    L = []; win = [(-6, 2.6), (-12, 2.6), (-18, 2.6)]
    for i in range(35):
        y = -2.4 + i * .72
        for s in (-1, 1):
            hole = s > 0 and any(abs(y + w[0]) < 1.1 for w in win)
            if hole: L += [((.1, .7, 2.0), (s * 7.05, y, 1.0)), ((.1, .7, 3.4), (s * 7.05, y, 6.6))]
            else: L.append(((.1, .7, 8.3), (s * 7.05, y, 4.1)))
    for i in range(21):
        x = -7.0 + i * .7; h = abs(x) < 2.79; 
        if h: zc = 4.9; q = math.sqrt(max(0, 2.8 ** 2 - x * x)); L += [((.68, .1, zc - q), (x, 22.05, (zc - q) / 2)), ((.68, .1, 9 - zc - q), (x, 22.05, (9 + zc + q) / 2))]
        else: L.append(((.68, .1, 9), (x, 22.05, 4.5)))
    back = [((a if a < .2 else .74, b if b < .2 else .74, c), (x + (math.copysign(.07, x) if a < .2 else 0), y + (.07 if b < .2 else 0), z)) for (a, b, c), (x, y, z) in L]; walls = melt([boxes('w', L, wl, .012), boxes('wb', back, M('#4a2f1e'), 0)], 'walls', dist=1.2, samples=10, paint=tint((1.4286, 1.389, .01), .2, .1, 9))
    P = []
    for y in range(0, 23, 4):
        for s in (-1, 1): P.append(boxes('post', [((.34, .34, 8), (s * 6.8, y - .6, 4)), ((.26, .26, 2.6), (s * 5.95, y - .6, 7.0), (0, s * 45, 0))], bm, .03))
        P.append(boxes('beam', [((14.2, .36, .44), (0, y - .6, 7.85))], bm, .04))
    P.append(boxes('ridge', [((.3, 24, .3), (x, 10, 8.15)) for x in (-3.5, 0, 3.5)], bm, .03)); P.append(boxes('skirt', [((.12, 25, .4), (s * 6.95, 10, .2)) for s in (-1, 1)] + [((14, .12, .4), (0, 21.95, .2))], bm, .02))
    P.append(lathe('rwa', [(2.4, -.08), (3.2, -.08), (3.2, .02), (2.4, .02)][::-1], at=(0, 21.95, 4.9), rot=(90, 0, 0), mat=bm, seg=48)); P.append(torus('rw', 2.5, .16, at=(0, 21.95, 4.9), rot=(90, 0, 0), mat=bm)); P.append(boxes('rw2', [((.1, .1, 4.9), (0, 21.98, 4.9)), ((4.9, .1, .1), (0, 21.98, 4.9))], bm, .02)); P.append(torus('rw3', 1.25, .05, at=(0, 21.98, 4.9), rot=(90, 0, 0), mat=bm, seg2=8))
    for wy, wz in win: P.append(boxes('wf', [((.24, 2.5, .14), (6.95, -wy, 2.0)), ((.24, 2.5, .14), (6.95, -wy, 4.95)), ((.2, .12, 3), (6.95, -wy - 1.15, 3.45)), ((.2, .12, 3), (6.95, -wy + 1.15, 3.45)), ((.08, .06, 3), (6.98, -wy, 3.45)), ((.08, 2.3, .06), (6.98, -wy, 3.45))], cream, .015))
    # long bench with tools on the left
    P.append(boxes('bench', [((1.3, 9, .16), (-6.1, 11, 1.1)), *[((.18, .18, 1.05), (-6.1 + a, 11 + b, .52)) for a in (-.5, .5) for b in (-4.2, 0, 4.2)], ((1.1, 8.6, .08), (-6.1, 11, .35))], fl, .025))
    P.append(boxes('vise', [((.3, .5, .34), (-5.5, 7.4, 1.32)), ((.12, .5, .34), (-5.2, 7.4, 1.32))], teal, .03)); P.append(cyl('vh', .025, .5, at=(-5.0, 7.4, 1.25), mat=st, seg=8))
    P.append(boxes('plane', [((.22, .7, .2), (-6.0, 9.2, 1.28))], fl, .04)); P.append(boxes('blk', [((.3, .3, .3), (-6.2 + R.uniform(-.2, .2), 12.2 + i * .42, 1.33 + (.3 if i == 1 else 0)), (0, 0, R.uniform(-30, 30))) for i in range(5)], red, .03)); P.append(boxes('blk2', [((.26, .26, .26), (-5.8, 12.4 + i * .5, 1.31), (0, 0, R.uniform(-30, 30))) for i in range(4)], teal, .03))
    P.append(boxes('peg', [((.06, 7.6, 2.3), (-6.95, 11, 3.2))], cream, .02))
    for i in range(6): y = 8 + i * 1.2; P += [boxes('hd', [((.06, .08, .95), (-6.86, y, 3.1))], fl if i % 2 else red, .02), boxes('hh', [((.09, .46 if i % 2 else .16, .2), (-6.85, y, 3.62))], st, .02)] if i % 3 else [mesh('saw', [(-6.87, y - .1, 2.5), (-6.87, y - .55, 3.8), (-6.87, y + .1, 3.95)], [(0, 1, 2)], mat=st), torus('sh', .16, .045, at=(-6.86, y - .2, 4.0), rot=(0, 90, 0), mat=fl, seg=18, seg2=8)]
    # lumber, shelves with paint tins, barrels on the right and at the back
    P.append(boxes('lum', [((.28, 5.6, .14), (5.7 + .31 * i, 19 - 3 + R.uniform(-.2, .2), .08 + .16 * j), (0, 0, R.uniform(-1.2, 1.2))) for i in range(4) for j in range(5)], fl, .015)); P.append(boxes('lum2', [((.24, .1, 4.2 + .4 * (i % 3)), (-6.4 + i * .3, 21.7, 2.1), (4, 0, 0)) for i in range(6)], fl, .015))
    P.append(boxes('shelf', [((3.2, .5, .1), (4.8, 21.65, z)) for z in (1.6, 2.7, 3.8)] + [((.1, .5, 2.6), (x, 21.65, 2.7)) for x in (3.25, 6.35)], bm, .015))
    for z in (1.65, 2.75, 3.85):
        for k in range(6): c = R.choice(['#c8402e', '#2f7f86', '#e0b040', '#efe2c4', '#5a7a3a', '#7a4a8a']); h = R.uniform(.3, .5); P.append(cyl('tin', .17, h, at=(3.6 + k * .48, 21.6, z + h / 2), mat=M(c, 'satin'), seg=16, bevel=.015))
    for x, y in ((-6.1, 18.2), (-5.2, 19.0), (6.2, 2.6)): P += [lathe('brl', [(0, 0), (.42, 0), (.54, .5), (.54, .7), (.42, 1.2), (.36, 1.2), (.36, 1.1), (0, 1.1)], at=(x, y, 0), mat=wl, seg=20), torus('bh', .5, .025, at=(x, y, .3), mat=dk, seg=24, seg2=6), torus('bh', .5, .025, at=(x, y, .9), mat=dk, seg=24, seg2=6)]
    furn = melt(P, 'furniture', dist=.8, samples=10)
    # a wooden toy plane hung from the beams (turns slowly in the game)
    p = [lathe('f', [(0, -1.3), (.16, -1.28), (.26, -.7), (.24, .0), (.12, 1.0), (0, 1.1)], rot=(90, 0, 0), mat=red, seg=20), boxes('w', [((3.4, .55, .06), (0, .35, .22)), ((3.4, .55, .06), (0, .35, -.24)), ((1.2, .32, .05), (0, -1.0, .06))], cream, .02), boxes('f2', [((.05, .36, .42), (0, -1.0, .24))], red, .015), boxes('st', [((.04, .04, .46), (x, .35, 0)) for x in (-1.3, -.7, .7, 1.3)], bm, .008), cyl('no', .1, .12, at=(0, 1.36, 0), rot=(90, 0, 0), mat=br, seg=14), boxes('pr', [((1.0, .03, .11), (0, 1.43, 0), (0, 24, 0))], bm, .01), *[cyl('wh', .14, .07, at=(x, .7, -.55), rot=(0, 90, 0), mat=dk, seg=18) for x in (-.36, .36)], boxes('ax', [((.8, .04, .04), (0, .7, -.55))], bm, .006)]
    toy = melt(p, 'toyplane', dist=.4, samples=10, origin=(0, 0, 0)); toy.location = (2.8, 8.2, 6.0); toy.rotation_euler = (0, .12, .6)
    preview(OUT + '/workshop.png', eye=(0, -.5, 1.7), look=(0, 12, 2.6), size=(800, 450), samples=12); slim(export('trick/workshop.glb', [floor, walls, furn, toy]))
# ---------------------------------------------------------------- moonlit ruins
def ruins():
    fresh(); R = random.Random(8); sA = M('#8a90ac'); sB = M('#6c7390'); sC = M('#a8a4b0'); br = M('#c88a3a', 'metal'); iv = M('#3a7a5a'); iv2 = M('#5aa070'); dk = M('#3a3f58'); L = []
    for i in range(12):
        for j in range(16): L.append(((1.24 + R.uniform(-.03, 0), 1.72, .2), (-7 + 1.27 * i + (j % 2) * .6 - .3, -3 + 1.75 * j, -.1 + R.uniform(-.03, .012)), (R.uniform(-.6, .6), R.uniform(-.6, .6), 0)))
    floor = melt([boxes('f', L, sB, .03)], 'floor', dist=.5, samples=10, paint=tint((.7874, .5714, .1), .2, 0, 4)); P = []
    def column(x, y, h, broken=False):
        q = [lathe('c', [(.62, 0), (.62, .28), (.54, .34), (.5, .42), (.44, .5), (.40, h * .5), (.37, h - .3)] + ([(0, h - .1)] if broken else [(.42, h - .22), (.5, h - .1), (.5, h)]), at=(x, y, 0), mat=sA, seg=14), boxes('cb', [((1.36, 1.36, .24), (x, y, .1))], sB, .04)]
        if not broken: q.append(boxes('ct', [((1.2, 1.2, .26), (x, y, h + .13))], sC, .04))
        return q
    for k, y in enumerate((3, 7.5, 12, 16.5)):
        for s in (-1, 1):
            b = (k, s) in ((1, 1), (2, -1)); h = 3.0 + k * .4 if b else 6.2; P += column(s * 6.3, y, h, b)
            if not b and k < 3 and not (k + 1, s) in ((1, 1), (2, -1)): P.append(boxes('ar', [((1.0, 5.2, .5), (s * 6.3, y + 2.25, 6.75))], sC, .05))
    P.append(boxes('fallen', [((.8, .8, .8), (5.1, 9.2, .36), (12, 30, 20)), ((.6, .7, .5), (4.6, 10.4, .24), (0, 10, 50)), ((1.1, .6, .5), (-5.0, 13.6, .22), (4, 0, 30)), ((.5, .5, .5), (-4.4, 14.3, .22), (10, 20, 10))], sA, .06)); c = cyl('drum', .4, 1.5, at=(-4.9, 10.8, .4), rot=(90, 0, 35), mat=sA, seg=14, bevel=.04); P.append(c)
    # back: steps, wall with a great round moon gate
    P.append(boxes('steps', [((15, 1.0, .22), (0, 19.6 + i * .5, .11 + i * .22)) for i in range(4)], sC, .03)); W = []
    for j in range(17):
        for i in range(12):
            x = -7.6 + 1.38 * i + (j % 2) * .69; z = .45 + j * .5; d = math.hypot(x, z - 4.0)
            if d < 3.45 or (j > 12 and R.random() < (j - 12) * .28) : continue
            W.append(((1.33, .7, .47), (x, 21.9 + R.uniform(-.04, .04), z)))
    P.append(boxes('wall', W, sA, .04)); P.append(lathe('back', [(2.95, -.2), (4.35, -.2), (4.35, .2), (2.95, .2)][::-1], at=(0, 22.0, 4.0), rot=(90, 0, 0), mat=sB, seg=48)); P.append(boxes('moonring', [((.86, .95, .5), (math.cos(a) * 3.1, 21.8, 4.0 + math.sin(a) * 3.1), (0, 90 - math.degrees(a) + 180 * 0, 0)) for a in [i / 24 * math.tau for i in range(24)]], sC, .05)); P.append(torus('inlay', 3.12, .06, at=(0, 21.3, 4.0), rot=(90, 0, 0), mat=br, seg=64, seg2=8))
    # low side walls and ivy
    P.append(boxes('low', [((.5, 1.5, .42), (s * 7.2, -2 + i * 1.55, .2 + .44 * j)) for s in (-1, 1) for i in range(15) for j in range(2) if R.random() < .85 or j == 0], sB, .04))
    V, F = [], []
    def leaf(p, n, s):
        n = Vector(n).normalized(); t = n.orthogonal().normalized(); t.rotate(Matrix.Rotation(R.uniform(0, 6), 3, n)); u = n.cross(t); b = len(V); p = Vector(p) + n * R.uniform(.02, .12); V.extend(tuple(p + a) for a in (-t * s, u * s * .7 + n * s * .3, t * s * 1.2, -u * s * .7 + n * s * .3)); F.append((b, b + 1, b + 2, b + 3))
    for x, y, h, n in ((-6.3, 3, 5, 260), (6.3, 12, 6, 300), (-6.3, 16.5, 5, 200), (6.3, 7.5, 3.2, 160)):
        for i in range(n): a = R.uniform(0, 6.28); z = h * R.random() ** .7; k = .5 + .5 * math.sin(a * 2 + z * 1.6); leaf((x + math.cos(a) * .42, y + math.sin(a) * .42, z), (math.cos(a), math.sin(a), .4), .13 + .08 * k)
    for i in range(420): x = R.choice((-1, 1)) * R.uniform(3.4, 7.2); z = 7.6 - abs(R.gauss(0, 1.9)); leaf((x, 21.5, max(.8, z)), (0, -1, .3), .17)
    for i in range(260): s = R.choice((-1, 1)); leaf((s * 7.0, R.uniform(-2, 20), R.uniform(.1, .95)), (-s, 0, .5), .14)
    I = mesh('ivy', V, F, mat=iv, smooth=False); P.append(I); 
    def paint(co, n, c): 
        if c[1] > c[0] * 1.8 and c[1] > c[2] * 1.3: k = .55 + .9 * (math.sin(co.x * 91 + co.y * 57 + co.z * 133) * .5 + .5); return (c[0] * k, c[1] * k, c[2] * k * .9)
        h = math.sin(math.floor(co.x * 1.45) * 12.9 + math.floor(co.z * 2) * 78.2 + math.floor(co.y * .7) * 37.7) * 43758.5; h -= math.floor(h); k = .84 + .32 * h; return (c[0] * k, c[1] * k, c[2] * k)
    walls = melt(P, 'walls', dist=1.0, samples=10, paint=paint)
    preview(OUT + '/ruins.png', eye=(0, -.5, 1.7), look=(0, 12, 2.6), size=(800, 450), samples=12); slim(export('trick/ruins.glb', [floor, walls]))
# ---------------------------------------------------------------- the clock tower
def tower():
    fresh(); R = random.Random(4); br = M('#d99a3a', 'metal'); cop = M('#b8623a', 'metal'); iron = M('#3b4258', 'metal'); wd = M('#6b4a3a', 'satin'); cr = M('#fbeccb'); dk = M('#2a2438', 'satin'); teal = M('#2f8f8a', 'satin'); P = []
    fl = melt([boxes('fl', [((13.9, .56, .12), (0, -2.6 + .6 * i, -.06)) for i in range(42)], wd, .015)], 'floor', dist=.5, samples=10, paint=tint((.4, 1.667, 1), .18, .1, 2))
    P.append(boxes('edge', [((.4, 25, .3), (s * 7.0, 10, -.02)) for s in (-1, 1)] + [((14, .4, .3), (0, 22, -.02))] + [((.12, 25, .03), (s * 2.6, 10, .012)) for s in (-1, 1)], br, .03))
    for y in range(0, 22, 5):
        for s in (-1, 1): P.append(boxes('col', [((.36, .5, 6.4), (s * 6.9, y, 3.2))], iron, .04)); P.append(boxes('cb', [((.6, .8, .5), (s * 6.9, y, .25)), ((.5, .7, .2), (s * 6.9, y, 5.6))], br, .04))
        arc = [(math.cos(a) * 6.9, y, 5.9 + math.sin(a) * 2.7) for a in [math.pi * i / 10 for i in range(11)]]; P.append(curve('arch', arc, .13, .13, iron, seg=8)); P.append(curve('arch2', [(x * .94, yy, 5.9 + (z - 5.9) * .9) for x, yy, z in arc], .05, .05, br, seg=6))
    for s in (-1, 1):
        for z in (.55, 1.05): P.append(cyl('rail', .045, 22, at=(s * 6.9, 9.5, z), rot=(90, 0, 0), mat=br, seg=8))
        P.append(boxes('bal', [((.05, .05, 1.0), (s * 6.9, -.8 + .8 * i, .5)) for i in range(28)], iron, .01)); P.append(cyl('pipe', .16, 23, at=(s * 6.5, 10, 6.1), rot=(90, 0, 0), mat=cop, seg=14))
        for y in range(1, 22, 4): P.append(torus('pj', .19, .05, at=(s * 6.5, y, 6.1), rot=(90, 0, 0), mat=br, seg=18, seg2=8))
    P.append(cyl('ridge', .1, 23, at=(0, 10, 8.6), rot=(90, 0, 0), mat=iron, seg=10))
    # the great clock behind everything
    P.append(torus('cr', 4.1, .28, at=(0, 21.6, 4.6), rot=(90, 0, 0), mat=br, seg=72)); P.append(torus('cr2', 3.0, .05, at=(0, 21.5, 4.6), rot=(90, 0, 0), mat=dk, seg=64, seg2=8)); P.append(boxes('num', [((.16 if i % 3 else .3, .08, .62), (math.sin(i / 12 * math.tau) * 3.45, 21.45, 4.6 + math.cos(i / 12 * math.tau) * 3.45), (0, i * 30, 0)) for i in range(12)], dk, .02)); P.append(boxes('sup', [((.3, .4, 2.2), (s * 3.4, 21.8, 1), (0, s * 14, 0)) for s in (-1, 1)] + [((9, .5, .5), (0, 21.9, .25))], iron, .05))
    P.append(cyl('hub', .3, .3, at=(0, 21.35, 4.6), rot=(90, 0, 0), mat=br, seg=24, bevel=.04))
    frame = melt(P, 'frame', dist=.8, samples=10); face = melt([cyl('face', 4.05, .1, at=(0, 21.75, 4.6), rot=(90, 0, 0), mat=cr, seg=64)], 'clockface', samples=6)
    h1 = melt([boxes('h', [((.16, .06, 2.7), (0, 0, 1.1)), ((.4, .06, .4), (0, 0, 2.2), (0, 45, 0))], dk, .02)], 'hand_m', samples=8); h2 = melt([boxes('h', [((.24, .06, 1.7), (0, 0, .7)), ((.5, .06, .5), (0, 0, 1.4), (0, 45, 0))], dk, .02)], 'hand_h', samples=8)
    h1.location = (0, 21.3, 4.6); h2.location = (0, 21.38, 4.6); gs = []
    for n, r, t, m, a in (('gear_a', 1.7, 24, br, 5), ('gear_b', 1.0, 14, cop, 5), ('gear_c', .62, 10, iron, 4)): g = gear('g', r, t, .18, m, a); gs.append(melt([g, cyl('hb', r * .2, .4, rot=(90, 0, 0), mat=iron, seg=20, bevel=.03), torus('rr', r * .88, .03, at=(0, -.09, 0), rot=(90, 0, 0), mat=cop if m is br else br, seg=40, seg2=6)], n, dist=.3, samples=10, strength=.1))
    gs[0].location = (-4.9, 20.2, 2.2); gs[1].location = (-2.6, 20.6, .9); gs[2].location = (4.4, 20.2, 1.5)
    preview(OUT + '/tower.png', eye=(0, -.5, 1.7), look=(0, 12, 2.6), size=(800, 450), samples=12)
    for g in gs + [h1, h2]: g.location = (0, 0, 0)
    slim(export('trick/tower.glb', [fl, frame, face, h1, h2] + gs))
for f in (props, workshop, ruins, tower):
    if not ONLY or f.__name__ in ONLY: f()
sheet([OUT + '/' + n + '.png' for n in ('props', 'workshop', 'ruins', 'tower') if os.path.exists(OUT + '/' + n + '.png')], OUT + '/sheet.png', 760, 480, 2)
