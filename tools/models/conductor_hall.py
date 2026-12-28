"""The concert hall for Conductor. Written in the game's axes (x right, y up, −z towards the back of the stage), turned into Blender's by P().
conductor/stage.glb: risers, wooden shell, organ, canopy · conductor/house.glb: balconies, boxes, ceiling, chandelier"""
import sys; sys.path.insert(0, 'tools'); from bl import *
import numpy as np
P = lambda x, y, z: (x, -z, y); CZ = 2.0
reset()
wood = mat('wood', '#9a5a2c', rough=.42, coat=.35); woodD = mat('woodD', '#5e3118', rough=.45, coat=.3); woodL = mat('woodL', '#c08448', rough=.4, coat=.35); gold = mat('gold', '#e8b04a', rough=.26, metal=1); pipe = mat('pipe', '#e9d8a8', rough=.22, metal=1); red = mat('red', '#8e1622', rough=.85); cream = mat('cream', '#e8d6b4', rough=.7); creamD = mat('creamD', '#b89a70', rough=.75); dark = mat('dark', '#1c0f0c', rough=.8); bulb = mat('bulb', '#ffd9a0', emit=5); glassy = mat('glassy', '#ffe9c8', rough=.1, emit=1.6)
S = []
def arc(name, r0, r1, a0, a1, y0, y1, m, n=24, cz=CZ, bevel=0):
    V = []; F = []
    for i in range(n + 1):
        a = math.radians(a0 + (a1 - a0) * i / n); s, c = math.sin(a), math.cos(a)
        V += [P(s * r, y, cz - c * r) for r, y in ((r0, y0), (r1, y0), (r1, y1), (r0, y1))]
    for i in range(n):
        for k in range(4): F.append((i * 4 + k, i * 4 + (k + 1) % 4, (i + 1) * 4 + (k + 1) % 4, (i + 1) * 4 + k))
    F += [(3, 2, 1, 0), tuple(n * 4 + k for k in range(4))]; o = mesh(name, V, F, mat=m, bevel=bevel); bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(o.data); bm.free(); return o
def at(a, r, y, cz=CZ): a = math.radians(a); return P(math.sin(a) * r, y, cz - math.cos(a) * r)
# risers with a bright nosing
for i, (r0, r1, h) in enumerate(((5.55, 6.75, .22), (6.75, 7.95, .46), (7.95, 9.6, .72))):
    S += [arc('riser', r0, r1, -47, 47, 0, h, woodL if i % 2 == 0 else wood, 30), arc('nose', r0 - .025, r0 + .03, -47, 47, h - .05, h + .006, gold, 30)]
# the shell: tall panels that lean and turn, each with a raised frame, a slim gold strip and a warm lamp
R = 10.4
for i in range(-6, 7):
    a = i * 14.2; ry = -a; big = (2.5, .22, 6.6)
    p = box('panel', big, at(a, R, 3.3), (5, 0, ry), wood if i % 2 else woodL, .05); S.append(p)
    for w, d, h, y, m in ((2.1, .1, 2.6, 1.85, woodD), (1.86, .14, 2.36, 1.85, wood), (2.1, .1, 2.5, 4.75, woodD), (1.86, .14, 2.26, 4.75, woodL)): S.append(box('inlay', (w, d, h), at(a, R - .13 - (y - 3.3) * .087, y), (5, 0, ry), m, .03))
    c = a + 7.1
    if i < 6: S += [cyl('col', .16, 6.7, at(c, R - .22, 3.35), (4, 0, -c), woodD, .02, 16), torus('ct', .18, .035, at(c, R, .5), (0, 0, 0), gold, 18, 6), lathe('cap', [(.15, 0), (.17, .05), (.2, .1), (.29, .24), (.31, .3), (.2, .31)], at(c, R - .4, 6.35), (0, 0, 0), gold, 18), ball('lamp', .085, at(c, R - .52, 2.75), (1, 1, 1.5), mat=bulb, seg=8), lathe('sc', [(.02, -.16), (.06, -.1), (.1, .0), (.09, .01)], at(c, R - .52, 2.68), mat=gold, seg=14)]
S += [arc('frieze', R - .75, R + .1, -92, 92, 6.62, 6.95, woodD, 40), arc('fg', R - .8, R - .68, -92, 92, 6.7, 6.78, gold, 40), arc('dado', R - .42, R - .2, -92, 92, 0, .5, woodD, 40)]
# the organ, high at the back: three round towers, two fields between them
oz = CZ - R + .5
S += [box('case', (6.6, .9, .5), P(0, 7.1, oz), mat=woodD, bevel=.04), box('case2', (6.9, 1.0, .12), P(0, 7.38, oz + .05), mat=gold, bevel=.02), box('back', (6.6, .3, 5.2), P(0, 9.6, oz - .45), mat=dark)]
def pipes(xs, base, hs, z, r):
    for x, h in zip(xs, hs): S.append(lathe('pp', [(r * .35, 0), (r, .34), (r, h), (r * .9, h + .001)], P(x, base, z(x) if callable(z) else z), mat=pipe, seg=10)); S.append(box('mouth', (r * 1.1, .02, .1), P(x, base + .48, (z(x) if callable(z) else z) + r * .97), mat=dark))
for tx, tw, th in ((-2.7, .62, 3.0), (0, .85, 3.7), (2.7, .62, 3.0)):
    k = 7; xs = np.linspace(-tw, tw, k) * .82; pipes([tx + x for x in xs], 7.45, [th - abs(i - 3) * .22 for i in range(k)], lambda x, tx=tx, tw=tw: oz + .25 + .32 * math.sqrt(max(0, 1 - ((x - tx) / tw) ** 2)), .105)
    S += [lathe('crown', [(tw * .95, 0), (tw * 1.08, .08), (tw * 1.02, .2), (tw * .5, .42), (tw * .12, .6), (0, .72)], P(tx, 7.45 + th + .05, oz + .12), mat=gold, seg=24), ball('fin', .1, P(tx, 7.45 + th + .82, oz + .12), mat=gold, seg=12)]
    for s in (-1, 1): S.append(box('pil', (.1, .3, th + .25), P(tx + s * (tw + .02), 7.45 + th / 2, oz + .22), mat=woodD, bevel=.02))
for s in (-1, 1): xs = [s * (1.0 + i * .118) for i in range(10)]; pipes(xs, 7.45, [2.7 - .9 * math.sin((i + .5) / 10 * math.pi) for i in range(10)], oz + .2, .055)
# canopy: curved wooden reflectors with lights
for j, (z, y, w, t) in enumerate(((-.4, 7.7, 9.5, 14), (-3.6, 8.3, 8.6, 10))):
    for i in (-1, 0, 1):
        o = arc('refl', 5.2, 5.28, -16, 16, 0, 2.2, woodL, 12, 0); o.data.transform(Matrix.Rotation(math.radians(90), 4, 'X')); o.matrix_world = Matrix.Translation(P(i * 3.1, y + 5.0 - abs(i) * .22, z)) @ Matrix.Rotation(math.radians(-i * 9), 4, 'Y') @ Matrix.Rotation(math.radians(180), 4, 'Y') @ Matrix.Scale(1, 4); S.append(o)
        for q in (-.8, 0, .8): S += [cyl('can', .1, .22, P(i * 3.1 + q, y - .15 - abs(i) * .3, z + 1.2), mat=dark, bevel=.02, seg=14), cyl('lens', .08, .02, P(i * 3.1 + q, y - .27 - abs(i) * .3, z + 1.2), mat=bulb, seg=14)]
# side drapes at the front of the stage
for s in (-1, 1):
    V, F = [], []; n = 60
    for k in range(n + 1): u = k / n; x = s * (8.2 + u * 3.6); d = .16 * math.sin(u * 46); V += [P(x, 0, 3.0 + d), P(x, 9, 3.0 + d * .8)]
    for k in range(n): F.append((k * 2, k * 2 + 2, k * 2 + 3, k * 2 + 1))
    S.append(mesh('drape', V, F, mat=red)); S.append(tube := torus('tie', .5, .05, P(s * 8.9, 2.2, 3.0), (90, 0, 0), gold, 24, 8))
def finish(objs, path, dist=1.2):
    G = {}
    for o in objs:
        for m in o.modifiers:
            if m.type == 'BEVEL': m.segments = 1
    for o in objs: apply(o); o.data.uv_layers and [o.data.uv_layers.remove(u) for u in list(o.data.uv_layers)]; G.setdefault(o.data.materials[0].name, []).append(o)
    J = [join(v, k) for k, v in G.items()]; ao(J, .8, 12, dist); export(path, J); return J
look = '--look' in sys.argv
if look: preview('/home/claude/qa/work/stage/hall1.png', P(0, 2.1, 2.4), P(0, 2.9, -6), (1200, 675), 12)
else: finish(S, 'conductor/stage.glb')
# ---------- the house ----------
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
S = []; HZ = 9.0                                     # centre of the horseshoe; here angle 0 points at the back of the hall (+z)
def harc(r0, r1, a, y0, y1, m, n=36, b=0): return arc('h', r0, r1, 180 - a, 180 + a, y0, y1, m, n, HZ, b)
S += [harc(15.2, 15.5, 118, -2.5, 12, creamD, 40), arc('floor', 0, 15.3, 60, 300, -1.75, -1.7, red, 40, HZ)]
for lv, (y, r) in enumerate(((2.6, 12.2), (5.6, 12.6))):
    S += [harc(r, 15.2, 112, y - .35, y - .1, cream), harc(r - .14, r, 112, y - .5, y + .62, cream), harc(r - .2, r + .05, 112, y + .6, y + .72, red), harc(r - .19, r - .12, 112, y - .5, y - .4, gold), harc(r - .19, r - .12, 112, y + .46, y + .54, gold)]
    for k in range(27):
        a = 180 - 108 + k * 8.3; S += [ball('orn', .2, at(a, r - .15, y + .03, HZ), (1.25, .5, 1.05), (0, 0, -a), gold, 8)] + ([ball('lb', .075, at(a + 4.1, r - .3, y + .12, HZ), mat=bulb, seg=6)] if k % 2 else [])
        if k % 3 == 0: S.append(cyl('pil', .13, 2.7, at(a, r + .5, y - 1.7, HZ), mat=gold if lv else cream, bevel=.02, seg=12))
    for k in range(9): a = 180 - 100 + k * 25; S += [box('door', (1.1, .1, 2.0), at(a, 15.1, y + 1.0, HZ), (0, 0, -a), red, .04), box('dfr', (1.35, .08, 2.2), at(a, 15.15, y + 1.05, HZ), (0, 0, -a), gold, .04)]
S += [cyl('ceil', 16, .3, P(0, 11.6, HZ), mat=cream, seg=48), torus('ring', 6.2, .32, P(0, 11.4, HZ - 1), mat=gold, seg=48, seg2=8), lathe('dome', [(6.1, 0), (5.4, 1.2), (3.6, 2.2), (0, 2.7)], P(0, 11.35, HZ - 1), mat=creamD, seg=32), torus('ring2', 8.4, .14, P(0, 11.42, HZ - 1), mat=gold, seg=48, seg2=6)]
c = P(0, 9.6, HZ - 1); S += [cyl('rod', .04, 2.4, P(0, 11.0, HZ - 1), mat=gold, seg=8), ball('hub', .3, c, (1, 1, 1.4), mat=gold, seg=16)]
for rr, yy, nn in ((1.7, -.25, 18), (1.15, .25, 12), (2.2, -.6, 24)):
    S.append(torus('cr', rr, .045, P(0, 9.6 + yy, HZ - 1), mat=gold, seg=28, seg2=4))
    for k in range(nn): a = k / nn * math.tau; S += [ball('cb', .085, P(math.cos(a) * rr, 9.6 + yy + .17, HZ - 1 + math.sin(a) * rr), (1, 1, 1.5), mat=bulb, seg=6)] + ([tube2 for tube2 in [mesh('drop', [P(math.cos(a) * rr, 9.6 + yy - .05, HZ - 1 + math.sin(a) * rr), P(math.cos(a) * rr + .05, 9.6 + yy - .2, HZ - 1 + math.sin(a) * rr), P(math.cos(a) * rr - .05, 9.6 + yy - .2, HZ - 1 + math.sin(a) * rr), P(math.cos(a) * rr, 9.6 + yy - .38, HZ - 1 + math.sin(a) * rr)], [(0, 1, 2), (3, 2, 1)], mat=glassy)]])
if look: preview('/home/claude/qa/work/stage/hall2.png', P(0, 2.1, 2.2), P(0, 2.6, 12), (1200, 675), 12)
else: finish(S, 'conductor/house.glb')
