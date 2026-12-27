import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from outdoor_lib import *
OUT = sys.argv[1] if len(sys.argv) > 1 else '/tmp'
# ---------- bow: riser + two limbs (each limb its own object, hinged at its root, so the game can flex it) ----------
# game axes: string plane x=0, up = +y (Blender z), shooting direction −z (Blender +y)
def bow():
    fresh(); wd = M('#6a3418', 'gloss'); dk = M('#2a1a14', 'satin'); lt = M('#d9a45a', 'gloss'); gd = M('#e8b84a', 'metal'); lea = M('#3a2018', 'matte')
    def riser(u, v):
        z = (v - .5) * .46; a = u * math.tau; k = abs(v - .5) * 2; w = .021 + .010 * k * k; d = .034 + .012 * math.cos(k * 3.1) * (1 if k > .35 else 0) + (.010 if k < .3 else 0); y = .012 * math.cos((v - .5) * 9) + .03 * k * k
        c, s = math.cos(a), math.sin(a); e = .75; return (w * math.copysign(abs(c) ** e, c), y + d * math.copysign(abs(s) ** e, s), z)
    parts = [grid('r', riser, 20, 30, wd, True)]; parts.append(grid('lam', lambda u, v: (lambda p: (p[0] * 1.04, p[1] * .55 + .002, p[2]))(riser(u, .06 + v * .88)), 20, 24, lt, True))
    for i in range(9): parts.append(torus('g%d' % i, .029, .0055, at=(0, .012, -.055 + i * .0125), mat=lea, seg=20, seg2=8)); parts[-1].data.transform(Matrix.Diagonal((.82, 1.28, 1, 1)))
    parts.append(box('rest', (.03, .02, .008), at=(-.02, .01, .064), mat=gd, bevel=.003))
    for z in (-.225, .225): parts.append(cyl('b', .012, .05, at=(0, .045, z), rot=(90, 0, 0), mat=gd, bevel=.003, seg=16)); parts.append(torus('bt', .026, .004, at=(0, .035, z), mat=gd, seg=20, seg2=8))
    parts.append(cyl('stab', .006, .2, at=(0, .15, -.02), rot=(90, 0, 0), mat=dk, seg=12)); parts.append(ball('stabw', .014, at=(0, .25, -.02), mat=gd, seg=16))
    r = melt(parts, 'riser', dist=.08)
    limbs = []
    for s, n in ((1, 'limb_top'), (-1, 'limb_bot')):
        def lim(u, v):
            L = .56; w = .021 * (1 - v * .62); th = .0068 * (1 - v * .5); a = u * math.tau; z = .22 + v * L - .05 * v * v; y = .035 - .17 * v ** 1.6 + (.20 * max(0, v - .62) ** 1.35 if v > .62 else 0); c, q = math.cos(a), math.sin(a); return (w * math.copysign(abs(c) ** .5, c), y + th * math.copysign(abs(q) ** .5, q), s * z)
        l = grid('l', lim, 14, 36, wd, True); st = grid('st', lambda u, v: (lambda p: (p[0] * .55, p[1] + .0035, p[2]))(lim(u, .08 + v * .84)), 14, 30, lt, True); tip = lim(0, 1); nk = ball('nk', .010, at=(0, tip[1], tip[2]), mat=gd, seg=12)
        wr = [torus('w', .017 - k * .0006, .0032, at=(0, lim(.25, .80 + k * .022)[1], lim(0, .80 + k * .022)[2]), mat=lea, seg=16, seg2=6) for k in range(3)]
        limbs.append(melt([l, st, nk] + wr, n, dist=.05, origin=(0, .035, s * .22)))
        if s < 0:
            bm = bmesh.new(); bm.from_mesh(limbs[-1].data); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(limbs[-1].data); bm.free()
    preview(OUT + '/bow.png', eye=(1.9, -1.1, .35), look=(0, .05, 0), size=(300, 500), samples=16); export('archery/bow.glb', [r] + limbs)
def arrow():
    fresh(); sh = M('#caa06a', 'satin'); st = M('#d8dce4', 'metal'); rd = M('#e8402f', 'matte'); wh = M('#f8f4e8', 'matte'); dk = M('#2a2430', 'satin')
    # tip towards +y (game −z), nock at y = −.38
    P = [cyl('s', .0055, .74, at=(0, 0, 0), rot=(90, 0, 0), mat=sh, seg=10), cyl('t', .0105, .06, at=(0, .395, 0), rot=(-90, 0, 0), mat=st, seg=12, r2=.0008), cyl('t2', .0072, .03, at=(0, .357, 0), rot=(90, 0, 0), mat=st, seg=12), cyl('n', .0075, .025, at=(0, -.375, 0), rot=(90, 0, 0), mat=rd, seg=10)]
    for y in (-.22, -.215 - .115): P.append(cyl('b', .0066, .01, at=(0, y, 0), rot=(90, 0, 0), mat=dk, seg=10))
    for i in range(3):
        a = i * math.tau / 3 + math.pi / 2; c, s = math.cos(a), math.sin(a); prof = [(-.335, .004), (-.33, .034), (-.29, .036), (-.225, .004)]; V = [(c * r, y, s * r) for y, r in prof]; V += [(v[0] - s * .0014, v[1], v[2] + c * .0014) for v in V]; P.append(mesh('f%d' % i, V, [(0, 1, 2, 3), (7, 6, 5, 4), (1, 5, 6, 2), (2, 6, 7, 3), (0, 4, 5, 1)], mat=rd if i == 0 else wh, smooth=False))
    o = melt(P, 'arrow', dist=.03, strength=.5); preview(OUT + '/arrow.png', eye=(.35, -.7, .3), look=(0, -.1, 0), size=(500, 350), samples=12); export('archery/arrow.glb', [o])
# ---------- round straw target, face towards −y (game +z) , radius 1 (scaled in the game) ----------
def target():
    fresh(); cols = ['#f4efe0', '#22242c', '#2f86d8', '#e23a2e', '#ffd21f']; straw = ['#d9b25e', '#c79c48', '#e4c274']; P = []
    for i, c in enumerate(cols):
        r1 = 1 - i * .2; r0 = max(0, r1 - .2); P.append(lathe('f%d' % i, [(r0, .172 + i * .0006), (r1, .172 + i * .0006)] if r0 else [(0, .1744), (.2, .1744)], rot=(90, 0, 0), mat=M(c), seg=48)); P.append(torus('l%d' % i, r1 - .004, .006, at=(0, -.172, 0), rot=(90, 0, 0), mat=M('#f4efe0' if i == 1 else '#33302c'), seg=48, seg2=4))
    R = random.Random(3)
    for k in range(4): P.append(torus('s%d' % k, 1.0 + .012 * (k % 2), .058, at=(0, -.13 + k * .085, 0), rot=(90, 0, 0), mat=M(straw[k % 3]), seg=56, seg2=8))
    P.append(cyl('b', 1.0, .3, rot=(90, 0, 0), mat=M('#c9a050'), seg=48)); 
    for a in range(8): P.append(box('t%d' % a, (.05, .37, .13), at=(math.cos(a * math.tau / 8) * 1.03, 0, math.sin(a * math.tau / 8) * 1.03), rot=(0, -a * 45, 0), mat=M('#7a4a28'), bevel=.012))
    for i in range(36): a, r = R.random() * math.tau, 1.03 + R.random() * .04; P.append(cyl('h', .006, .16, at=(math.cos(a) * r, -.14 + R.random() * .28, math.sin(a) * r), rot=(R.random() * 90 - 45, R.random() * 180, R.random() * 90), mat=M(straw[2]), seg=4))
    for f in P[:10:2]:
        bm = bmesh.new(); bm.from_mesh(f.data); [bmesh.ops.reverse_faces(bm, faces=[q]) for q in list(bm.faces) if (q.normal.z < 0)]; bm.to_mesh(f.data); bm.free()
    t = melt(P, 'target', dist=.2, strength=.6)
    legs = []
    for s in (-1, 1): legs.append(cyl('leg', .055, 2.7, at=(s * .72, .1, -1.02), rot=(6, s * 13, 0), mat=M('#7a5230'), seg=10, bevel=.01))
    legs.append(cyl('back', .05, 2.6, at=(0, .62, -1.05), rot=(-24, 0, 0), mat=M('#6a4526'), seg=10)); legs.append(cyl('bar', .045, 1.5, at=(0, .16, -.92), rot=(0, 90, 0), mat=M('#8a6038'), seg=10)); st = melt(legs, 'stand', dist=.4)
    preview(OUT + '/target.png', eye=(1.8, -4.4, .6), look=(0, 0, -.5), size=(500, 500), samples=16); export('archery/target.glb', [t, st])
# ---------- windmill ----------
def windmill():
    fresh(); W = M('#f3ead8'); P = [lathe('tower', [(0, 0), (2.5, 0), (2.5, .5), (2.32, .6), (1.75, 5.6), (1.85, 5.7), (1.85, 5.95), (1.6, 6.0)], mat=W, seg=36), lathe('base', [(2.7, 0), (2.7, .35), (2.5, .45)], mat=M('#9a8a78'), seg=36), lathe('roof', [(2.05, 5.95), (1.9, 6.1), (1.2, 7.5), (.4, 8.2), (0, 8.35)], mat=M('#b8452f', 'satin'), seg=36), ball('fin', .16, at=(0, 0, 8.45), mat=M('#e8b84a', 'metal'))]
    for z in (6.35, 6.85, 7.3): P.append(torus('rr', 1.93 - (z - 6.1) * .5, .05, at=(0, 0, z), mat=M('#8a3020', 'satin'), seg=36, seg2=6))
    for a, z in ((-90, 1.0), ): P += [box('door', (1.0, .3, 2.0), at=(0, -2.28, z), rot=(-7, 0, 0), mat=M('#3a6a86', 'satin'), bevel=.05), box('fr', (1.24, .2, 2.24), at=(0, -2.24, z), rot=(-7, 0, 0), mat=M('#7a5230'), bevel=.04)]
    for a in (0, 90, 180, 270, 40, 140):
        for z in (3.2, 4.8) if a % 90 == 0 else (2.4,): r = 2.32 - (z - .6) * .114; x, y = math.sin(math.radians(a)), -math.cos(math.radians(a)); P += [box('w', (.62, .14, .86), at=(x * r, y * r, z), rot=(-6, 0, a), mat=M('#7a5230'), bevel=.03), box('g', (.44, .18, .66), at=(x * r, y * r, z), rot=(-6, 0, a), mat=M('#2a4a66', 'gloss'), bevel=.02)]
    P.append(cyl('axle', .16, 1.2, at=(0, -2.1, 6.55), rot=(90, 0, 0), mat=M('#5a3a22'), seg=16)); tw = melt(P, 'tower', dist=.8)
    B = [cyl('hub', .34, .4, at=(0, -2.72, 6.55), rot=(90, 0, 0), mat=M('#7a5230'), seg=20, bevel=.05), ball('cap', .2, at=(0, -2.95, 6.55), mat=M('#e8b84a', 'metal'))]
    for i in range(4):
        a = i * math.pi / 2 + .4; c, s = math.cos(a), math.sin(a); at = lambda r, t: (c * r - s * t, -2.72, 6.55 + s * r + c * t); rot = (0, -math.degrees(a), 0)
        B.append(box('arm', (4.4, .12, .14), at=at(2.3, 0), rot=rot, mat=M('#6a4526'), bevel=.02)); B.append(box('sail', (3.1, .03, .82), at=at(2.85, .46), rot=(8, -math.degrees(a), 0), mat=M('#fbf4e4'), bevel=.01))
        for k in range(7): B.append(box('rb', (.05, .07, .9), at=at(1.4 + k * .48, .46), rot=rot, mat=M('#8a6038')))
        B.append(box('ed', (3.1, .07, .06), at=at(2.85, .9), rot=rot, mat=M('#8a6038')))
    bl = melt(B, 'blades', dist=.4, origin=(0, -2.72, 6.55)); preview(OUT + '/mill.png', eye=(5, -17, 5), look=(0, 0, 4.6), size=(560, 640), samples=16); export('archery/windmill.glb', [tw, bl])
# ---------- hot-air balloon ----------
def balloon():
    fresh(); cols = ['#f0523a', '#fff0d0', '#f7b32b', '#fff0d0']; prof = [(0.45, 0), (.62, .35), (1.5, 1.4), (2.35, 2.7), (2.6, 3.9), (2.3, 5.1), (1.4, 6.0), (.5, 6.35), (0, 6.4)]; P = []; n = 16
    for i in range(n):
        a0, a1 = i / n * math.tau, (i + 1) / n * math.tau
        def f(u, v, a0=a0, a1=a1):
            k = v * (len(prof) - 1); j = min(int(k), len(prof) - 2); t = k - j; t = t * t * (3 - 2 * t) * .5 + t * .5; r = prof[j][0] * (1 - t) + prof[j + 1][0] * t; z = prof[j][1] * (1 - t) + prof[j + 1][1] * t; r *= 1 + .045 * math.sin(u * math.pi); a = a0 + (a1 - a0) * u; return (r * math.cos(a), r * math.sin(a), z + 1.6)
        P.append(grid('g', f, 4, 22, M(cols[i % 4], 'satin')))
    for k in range(4): a = k * math.pi / 2 + .78; P.append(curve('r', [(.42 * math.cos(a), .42 * math.sin(a), .55), (.46 * math.cos(a), .46 * math.sin(a), 1.65)], .018, m=M('#5a4230')))
    P += [box('bk', (.84, .84, .62), at=(0, 0, .3), mat=M('#9a6a3a'), bevel=.08), box('in', (.7, .7, .1), at=(0, 0, .6), mat=M('#4a2e1a'), bevel=.02)] + [torus('rim', .47, .06, at=(0, 0, z), mat=M('#c08a50'), seg=24, seg2=8) for z in (.08, .62)]
    o = melt(P, 'balloon', dist=.6, strength=.6); preview(OUT + '/balloon.png', eye=(5, -12, 4), look=(0, 0, 4), size=(450, 600), samples=12); export('archery/balloon.glb', [o])
# ---------- penguin carrying a target ----------
def penguin():
    fresh(); k = M('#26303f', 'satin'); w = M('#fbfaf4', 'satin'); o = M('#ff9a2a', 'satin'); P = [ball('b', .5, at=(0, 0, .56), scale=(.86, .8, 1.08), mat=k, seg=28), ball('t', .44, at=(0, -.11, .5), scale=(.8, .74, 1.02), mat=w, seg=28), ball('h', .33, at=(0, -.02, 1.22), scale=(1, .96, .96), mat=k, seg=28)]
    for s in (-1, 1): P += [ball('f', .19, at=(s * .125, -.19, 1.24), scale=(.95, .8, 1.15), mat=w, seg=18), ball('e', .058, at=(s * .13, -.325, 1.28), scale=(1, .6, 1.2), mat=M('#10131c', 'gloss'), seg=14), ball('e2', .02, at=(s * .115, -.362, 1.305), mat=w, seg=8), ball('c', .06, at=(s * .22, -.25, 1.15), scale=(1, .5, .7), mat=M('#ff9a9a'), seg=10), ball('ft', .17, at=(s * .2, -.16, .05), scale=(.9, 1.35, .36), mat=o, seg=16)]
    P.append(cyl('bk', .085, .2, at=(0, -.4, 1.16), rot=(100, 0, 0), mat=o, seg=14, r2=.015)); P.append(torus('sc', .27, .075, at=(0, -.01, .96), mat=M('#e2483a'), seg=26, seg2=10)); P.append(box('sc2', (.13, .06, .36), at=(.17, -.36, .78), rot=(10, 0, 8), mat=M('#e2483a'), bevel=.025))
    b = melt(P, 'penguin', dist=.3); W = []
    for s, n in ((-1, 'wing_r'), (1, 'wing_l')): W.append(melt([ball('w', .3, at=(s * .5, 0, .72), scale=(.26, .55, 1.15), rot=(0, s * -16, 0), mat=k, seg=16)], n, dist=.2, origin=(s * .43, 0, .98)))
    preview(OUT + '/penguin.png', eye=(1.4, -3.6, 1.6), look=(0, 0, .75), size=(400, 480), samples=16); export('archery/penguin.glb', [b] + W)
# ---------- paper-dragon kite: head, one body ring, tail ----------
def dragon():
    fresh(); rd = M('#e8352a', 'satin'); gd = M('#ffc02e', 'satin'); wh = M('#fff6e0'); gn = M('#1fa88a', 'satin'); P = [ball('sk', 1, at=(0, 0, 0), scale=(.92, 1.15, .82), mat=rd, seg=30), ball('sn', .62, at=(0, -1.05, -.12), scale=(1.1, 1.0, .72), mat=rd, seg=24), ball('jaw', .55, at=(0, -1.0, -.62), scale=(1.05, 1.15, .32), rot=(-14, 0, 0), mat=gd, seg=20), ball('mouth', .5, at=(0, -.95, -.44), scale=(1.02, 1.1, .3), mat=M('#5a1018'), seg=16), ball('tongue', .22, at=(0, -1.35, -.5), scale=(.9, 1.6, .25), rot=(-10, 0, 0), mat=M('#ff7a8a'), seg=12)]
    for s in (-1, 1):
        P += [ball('ey', .34, at=(s * .5, -.62, .52), mat=wh, seg=20), ball('pu', .17, at=(s * .55, -.9, .58), scale=(1, .55, 1.1), mat=M('#14121c', 'gloss'), seg=14), torus('br', .36, .09, at=(s * .5, -.6, .56), rot=(70, 0, s * 14), mat=gd, seg=22, seg2=8), ball('no', .15, at=(s * .3, -1.62, .1), mat=gd, seg=12), curve('hn', [(s * .42, .1, .7), (s * .75, .5, 1.25), (s * .62, .9, 1.75), (s * .95, 1.1, 2.1)], .15, .03, gd), curve('hn2', [(s * .66, .45, 1.15), (s * 1.05, .4, 1.5)], .09, .02, gd), curve('wk', [(s * .45, -1.5, -.05), (s * 1.0, -1.9, .1), (s * 1.5, -1.7, -.25), (s * 2.0, -2.0, .15)], .055, .012, gd), curve('ear', [(s * .85, .1, .3), (s * 1.35, .5, .45)], .22, .02, gn)]
        for k in range(4): P.append(cyl('th', .07, .2, at=(s * (.2 + k * .11), -1.52 + k * .2, -.33), rot=(180, 0, 0), mat=wh, seg=8, r2=.005))
    for k in range(11): a = -1.5 + k * .3; P.append(curve('mn', [(math.sin(a) * .75, .55, math.cos(a) * .62), (math.sin(a) * 1.25, 1.0, math.cos(a) * 1.1), (math.sin(a) * 1.55, 1.5 + (k % 2) * .25, math.cos(a) * 1.25)], .2, .02, gn if k % 2 else gd))
    h = melt(P, 'head', dist=.5)
    S = [lathe('ring', [(.55, -.62), (.8, -.45), (.88, 0), (.8, .45), (.55, .62)], rot=(90, 0, 0), mat=rd, seg=26)]; S += [torus('b', .86, .07, at=(0, y, 0), rot=(90, 0, 0), mat=gd, seg=28, seg2=8) for y in (-.32, .32)]; S.append(cyl('fin', .4, .75, at=(0, 0, 1.12), mat=gn, seg=4, r2=.02)); S[-1].data.transform(Matrix.Diagonal((.18, 1.2, 1, 1)))
    for s in (-1, 1): S.append(curve('rb', [(s * .8, 0, -.3), (s * 1.25, .2, -.8), (s * 1.1, .5, -1.3)], .1, .02, gd))
    b = melt(S, 'ring', dist=.4); b.location = (4, 0, 0)
    T = [lathe('tl', [(.55, -.6), (.4, .4), (.12, 1.5), (0, 1.6)], rot=(-90, 0, 0), mat=rd, seg=20)] + [curve('tr', [(0, 1.4, 0), (math.sin(a) * .8, 2.4, math.cos(a) * .8), (math.sin(a) * .7, 3.6, math.cos(a) * .7 + .3)], .17, .02, gd if i % 2 else gn) for i, a in enumerate([0, .9, -.9, 2.2, -2.2])]; t = melt(T, 'tail', dist=.4); t.location = (8, 0, 0)
    preview(OUT + '/dragon.png', eye=(5, -17, 4), look=(3.8, 0, .4), size=(700, 330), samples=16); b.location = t.location = (0, 0, 0); export('archery/dragon.glb', [h, b, t])
def props():
    fresh(); P = [box('raft%d' % i, (.26, 2.0, .2), at=(-.78 + i * .26, 0, .08), mat=M(['#8a5a32', '#a06c3e', '#7a4e2a'][i % 3]), bevel=.07) for i in range(7)] + [box('rb', (1.9, .16, .1), at=(0, y, .22), mat=M('#6a4224'), bevel=.03) for y in (-.7, .7)]; r = melt(P, 'raft', dist=.3)
    fr = M('#5a2a1a', 'satin'); L = [cyl('top', .32, .12, at=(0, 0, .42), mat=fr, seg=6, r2=.12, bevel=.015), cyl('bot', .22, .08, at=(0, 0, -.4), mat=fr, seg=6, bevel=.015)] + [cyl('p', .018, .76, at=(.235 * math.cos(a), .235 * math.sin(a), 0), mat=fr, seg=6) for a in [i * math.tau / 6 for i in range(6)]] + [torus('rg', .06, .014, at=(0, 0, .54), rot=(90, 0, 0), mat=fr, seg=14, seg2=6)]; l = melt(L, 'lantern', dist=.2); g = cyl('light', .2, .7, mat=mat('lampglass', '#ffb45a', emit=3, rough=.6), seg=6); g.location = (0, 0, 0)
    l.location = (3, 0, .5); g.location = (3, 0, .5); preview(OUT + '/props.png', eye=(3, -6, 3), look=(1.5, 0, .2), size=(600, 350), samples=12); l.location = g.location = (0, 0, 0); export('archery/props.glb', [r, l, g])
W = sys.argv[2:] or ['bow', 'arrow', 'target', 'windmill', 'balloon', 'penguin', 'dragon', 'props']
for f in W: globals()[f]()

sheet([OUT + '/%s.png' % n for n in ['bow', 'arrow', 'target', 'mill', 'balloon', 'penguin', 'dragon', 'props']], OUT + '/sheet.png')
