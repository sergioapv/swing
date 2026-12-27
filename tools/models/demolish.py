# Wrecking Ball: crawler crane, ball, greenhouse frame, cat, site crew and street things.   python3 tools/models/demolish.py [--preview]
import sys, math; sys.path.insert(0, 'tools'); from bl import *; import bmesh
PV = '/home/claude/qa/work/demolish/'; prev = '--preview' in sys.argv
def rod(name, a, b, r, m, seg=8):
    a, b = Vector(a), Vector(b); d = b - a; o = cyl(name, r, d.length, mat=m, seg=seg); o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = Vector((0, 0, 1)).rotation_difference(d); o.location = (a + b) / 2; return o
def J(objs, name):
    for o in objs:
        for m in o.modifiers:
            if m.type == 'BEVEL': m.segments = 2
    o = join(objs, name); bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o; bpy.ops.object.transform_apply(location=True, rotation=True, scale=True); return o
def out(path, keep=1):
    for o in bpy.data.objects:
        if o.type == 'MESH':
            bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
            if o.data.color_attributes: bpy.ops.geometry.color_attribute_convert(domain='POINT', data_type='BYTE_COLOR')
            for u in list(o.data.uv_layers): o.data.uv_layers.remove(u)
    export(path)

# ================= the crane (building side is +y here, −z in the game) =================
reset(); O = mat('orange', '#e8631a', rough=.38, coat=.5); D = mat('dark', '#22252b', rough=.75); S = mat('steel', '#9aa3ab', rough=.35, metal=1); C = mat('cream', '#f1e3c4', rough=.45); G = mat('glass', '#16323c', rough=.06, coat=1); Y = mat('hazard', '#f7b81c', rough=.45); L = mat('beacon', '#ff9a20', emit=5); R = mat('tail', '#ff3a20', emit=2)
u = []
for s in (-1, 1):                                                     # tracks: a belt of plates around rollers
    x = s * 1.75; u += [box('fr', (.62, 4.4, .55), at=(x, 0, .62), mat=O, bevel=.08)]
    for i in range(6): u.append(cyl('ro', .27, .74, at=(x, -1.75 + i * .7, .36), rot=(0, 90, 0), mat=S, bevel=.03, seg=14))
    for y in (-2.25, 2.25): u.append(cyl('sp', .5, .7, at=(x, y, .62), rot=(0, 90, 0), mat=S, bevel=.04, seg=16)); u.append(cyl('hub', .2, .84, at=(x, y, .62), rot=(0, 90, 0), mat=O, bevel=.03, seg=12))
    n = 17
    for i in range(n): y = -2.25 + 4.5 * i / (n - 1); u += [box('pl', (.86, .24, .09), at=(x, y, 1.17), mat=D, bevel=.02), box('pl', (.86, .24, .09), at=(x, y, .06), mat=D, bevel=.02)]
    for e in (-1, 1):
        for i in range(1, 7): a = math.pi * i / 7; u.append(box('pl', (.86, .25, .09), at=(x, e * (2.25 + math.sin(a) * .56), .615 + math.cos(a) * .56), rot=(-e * math.degrees(a), 0, 0), mat=D, bevel=.02))
u += [box('xb', (3.2, 1.6, .5), at=(0, 0, .85), mat=O, bevel=.08), cyl('ring', 1.0, .3, at=(0, 0, 1.25), mat=S, bevel=.04, seg=32)]
under = J(u, 'under')
b = [box('deck', (2.9, 4.6, .34), at=(0, -.5, 1.55), mat=O, bevel=.07), box('eng', (2.7, 2.3, 1.25), at=(0, -1.6, 2.3), mat=O, bevel=.16), box('cw', (3.1, .8, 1.5), at=(0, -3.0, 2.2), mat=D, bevel=.14), box('cwh', (3.14, .12, .3), at=(0, -3.38, 2.45), mat=Y, bevel=.02)]
for i in range(8): b.append(box('st', (.2, .13, .3), at=(-1.4 + i * .4, -3.39, 2.45), rot=(0, 28, 0), mat=D, bevel=.01))
for i in range(7): b += [box('lv', (.05, 1.4, .08), at=(1.37, -1.6, 1.95 + i * .13), mat=D, bevel=.01), box('lv', (.05, 1.4, .08), at=(-1.37, -1.6, 1.95 + i * .13), mat=D, bevel=.01)]
b += [cyl('ex', .13, .9, at=(.85, -1.9, 3.2), mat=S, bevel=.03, seg=14), cyl('ex2', .17, .5, at=(.85, -1.9, 3.1), mat=D, bevel=.03, seg=14), box('rail', (2.3, .05, .05), at=(0, -.6, 3.45), mat=Y), box('r1', (.05, .05, .6), at=(-1.12, -.6, 3.2), mat=Y), box('r2', (.05, .05, .6), at=(1.12, -.6, 3.2), mat=Y)]
b += [box('cab', (1.15, 1.75, 1.75), at=(-1.0, 1.0, 2.55), mat=C, bevel=.16), box('cabf', (.95, .06, 1.15), at=(-1.0, 1.87, 2.72), mat=G, bevel=.05), box('cabl', (.06, 1.3, .95), at=(-1.57, 1.0, 2.8), mat=G, bevel=.05), box('cabr', (.06, 1.3, .95), at=(-.43, 1.0, 2.8), mat=G, bevel=.05), box('cabb', (.8, .06, .8), at=(-1.0, .13, 2.85), mat=G, bevel=.05), box('roof', (1.3, 1.95, .12), at=(-1.0, 1.0, 3.48), mat=O, bevel=.05), cyl('bc', .13, .2, at=(-1.0, .5, 3.65), mat=L, bevel=.05, seg=14)]
for s in (-1, 1): b += [cyl('dr', .42, .9, at=(.55, -.05 + s * .52, 2.15), rot=(0, 90, 0), mat=S, bevel=.03, seg=20), cyl('dc', .33, 1.02, at=(.55, -.05 + s * .52, 2.15), rot=(0, 90, 0), mat=D, bevel=.03, seg=18), box('tl', (.35, .05, .14), at=(s * 1.2, -3.42, 1.75), mat=R, bevel=.02), box('br', (.16, .7, .9), at=(s * .42 + .5, 1.5, 1.95), mat=O, bevel=.05)]
b += [rod('a1', (-.1, .3, 1.7), (.1, -1.6, 5.1), .07, O), rod('a2', (1.1, .3, 1.7), (.9, -1.6, 5.1), .07, O), rod('a3', (-.1, -2.4, 2.9), (.1, -1.6, 5.1), .06, O), rod('a4', (1.1, -2.4, 2.9), (.9, -1.6, 5.1), .06, O), cyl('ap', .16, 1.1, at=(.5, -1.6, 5.1), rot=(0, 90, 0), mat=S, seg=14)]
upper = J(b, 'upper')
# boom: a lattice along +z, 20 long, tapered at both ends
W = lambda z: .16 + .46 * min(1, z / 3) if z < 3 else .62 - .4 * max(0, (z - 15) / 5); m = []; N = 16; P = lambda i, k: (lambda z, w: (w * (1 if k in (0, 1) else -1), w * (1 if k in (0, 3) else -1), z))(20 * i / N, W(20 * i / N))
for i in range(N):
    for k in range(4): m.append(rod('c', P(i, k), P(i + 1, k), .075, O, 6)); q = (k + 1) % 4; m.append(rod('d', P(i, k if i % 2 else q), P(i + 1, q if i % 2 else k), .038, O, 5))
    if i % 2 == 0:
        for k in range(4): m.append(rod('h', P(i, k), P(i, (k + 1) % 4), .038, O, 5))
m += [box('tip', (.6, .55, .7), at=(0, 0, 19.9), mat=O, bevel=.08), cyl('shv', .42, .16, at=(0, .15, 20.1), rot=(0, 90, 0), mat=S, bevel=.03, seg=22), cyl('shh', .14, .62, at=(0, .15, 20.1), rot=(0, 90, 0), mat=D, seg=12), ball('bt', .16, at=(0, 0, 20.6), mat=L, seg=10), cyl('foot', .2, .9, at=(0, 0, 0), rot=(0, 90, 0), mat=S, bevel=.03, seg=14)]
boom = J(m, 'boom'); under.location = (-8, 0, 0); boom.location = (9, 0, 0); ao([under, upper], .75, 16, 1.0)
if prev: preview(PV + 'crane.png', eye=(3, -13, 8), look=(0, 0, 4), size=(560, 460), samples=10)
under.location = (0, 0, 0); boom.location = (0, 0, 0); out('demolish/crane.glb')

# ================= the ball: forged iron, scuffed, hazard band; radius 1.2, centre at the origin =================
reset(); I = mat('iron', '#3a3f47', rough=.38, metal=.85); Y = mat('band', '#f7a81c', rough=.4, coat=.3); D = mat('dark', '#1b1d22', rough=.6); S = mat('steel', '#aab2ba', rough=.3, metal=1)
bb = ball('b', 1.2, mat=I, seg=48)
for i, v in enumerate(bb.data.vertices):
    n = v.co.normalized(); d = 0
    for k in range(9): c = Vector((math.sin(k * 2.4) * .9, math.cos(k * 1.7) * .9, math.sin(k * 3.1 + 1))).normalized(); a = max(0, (n.dot(c) - .955) / .045); d += a * a * .05
    v.co = n * (1.2 - d)
p = [bb, lathe('bandm', [(1.17, -.17), (1.215, -.15), (1.235, 0), (1.215, .15), (1.17, .17)], mat=Y, seg=48)]
for i in range(12): a = i / 12 * math.tau; p.append(box('st', (.05, .16, .34), at=(1.222 * math.cos(a), 1.222 * math.sin(a), 0), rot=(30, 0, math.degrees(a)), mat=D, bevel=.01))
p += [cyl('neck', .34, .3, at=(0, 0, 1.24), mat=S, bevel=.05, seg=20), torus('eye', .26, .075, at=(0, 0, 1.58), rot=(90, 0, 0), mat=S, seg=22, seg2=8), torus('sh', .2, .06, at=(0, 0, 1.92), rot=(90, 0, 90), mat=S, seg=20, seg2=8), cyl('sock', .13, .5, at=(0, 0, 2.3), mat=D, bevel=.03, seg=12)]
w = J(p, 'ball'); ao([w], .6, 16, .6)
if prev: preview(PV + 'ball.png', eye=(3, -4, 2.4), look=(0, 0, .5), size=(360, 460), samples=10)
out('demolish/ball.glb')

# ================= small actors and street things =================
reset(); F = mat('fur', '#ffffff', rough=.85); K = mat('ink', '#191820', rough=.3); N = mat('nose', '#ff9aa8', rough=.5); HV = mat('vest', '#ff7a1a', rough=.6); SK = mat('skin', '#c98a62', rough=.6); HT = mat('hat', '#ffd02a', rough=.3, coat=.5); BL = mat('jeans', '#2c4668', rough=.8); RF = mat('refl', '#eef6d8', rough=.3, emit=.25); WD = mat('white', '#f2f0e6', rough=.4); GR = mat('leaf', '#3f8a3a', rough=.8); PT = mat('pot', '#b9603a', rough=.7); RD = mat('petal', '#ff4a6a', rough=.6); ST = mat('metal', '#5c666e', rough=.4, metal=.8); GL = mat('lampg', '#ffe0a0', emit=4); CR = mat('car', '#ffffff', rough=.25, coat=1); CG = mat('carglass', '#14262e', rough=.05, coat=1)
def ears(X, y, z, s=1): return [mesh('ear', [(X + e * .1 - .07, y, z), (X + e * .1 + .07, y, z), (X + e * .1, y + .06, z), (X + e * .13, y, z + .15)], [(0, 1, 3), (1, 2, 3), (2, 0, 3), (0, 2, 1)], mat=F) for e in (-1, 1)]
sl = [ball('bd', .36, at=(0, 0, .2), scale=(1.15, .95, .6), mat=F, seg=18), ball('hd', .2, at=(.22, -.24, .2), scale=(1.1, .9, .85), mat=F, seg=14)] + ears(.22, -.24, .32) + [torus('tail', .34, .07, at=(0, -.02, .09), mat=F, seg=20, seg2=8), ball('n', .03, at=(.22, -.43, .2), mat=N, seg=8)] + [box('ey', (.09, .02, .018), at=(.22 + e * .09, -.4, .235), rot=(0, e * 14, 0), mat=K) for e in (-1, 1)]
J(sl, 'cat_sleep')
aw = [ball('bd', .26, at=(0, .08, .34), scale=(.9, 1, 1.35), mat=F, seg=16), ball('hd', .22, at=(0, -.06, .82), scale=(1.08, .95, .9), mat=F, seg=16)] + ears(0, -.06, .96) + [rod('l', (e * .1, -.12, 0), (e * .09, -.1, .4), .06, F) for e in (-1, 1)] + [rod('t', (.1, .3, .08), (.34, .34, .7), .055, F), ball('n', .03, at=(0, -.27, .79), mat=N, seg=8)] + [ball('ey', .05, at=(e * .09, -.24, .86), scale=(1, .5, 1.3), mat=K, seg=10) for e in (-1, 1)]
J(aw, 'cat_awake')
wk = [cyl('tr', .24, .62, at=(0, 0, 1.12), mat=HV, bevel=.09, seg=14, r2=.27), box('rf', (.56, .5, .07), at=(0, 0, 1.05), mat=RF, bevel=.03), ball('hd', .2, at=(0, 0, 1.68), mat=SK, seg=14), ball('ht', .235, at=(0, .01, 1.75), scale=(1, 1.1, .8), mat=HT, seg=16), cyl('br', .3, .035, at=(0, -.05, 1.74), mat=HT, bevel=.01, seg=18)] + [rod('lg', (e * .12, 0, 0), (e * .12, 0, .85), .105, BL, 10) for e in (-1, 1)] + [rod('am', (e * .27, 0, 1.36), (e * .5, -.12, 1.78), .075, HV, 8) for e in (-1, 1)] + [ball('hn', .09, at=(e * .52, -.13, 1.84), mat=SK, seg=8) for e in (-1, 1)] + [ball('ey', .025, at=(e * .07, -.19, 1.69), mat=K, seg=6) for e in (-1, 1)]
J(wk, 'worker')
# greenhouse frame 5 x 4, ridge 3.6; the panes are drawn by the game
gh = [box('base', (5.2, 4.2, .5), at=(0, 0, .25), mat=PT, bevel=.05)]
for x in (-2.5, -1.25, 0, 1.25, 2.5):
    for y in (-2, 2): gh += [rod('p', (x, y, .4), (x, y, 2.4), .05, WD, 6), rod('r', (x, y, 2.4), (x, 0, 3.7), .05, WD, 6)]
for y, z in ((-2, 2.4), (2, 2.4), (0, 3.7), (-2, 1.4), (2, 1.4)): gh.append(rod('h', (-2.5, y, z), (2.5, y, z), .055, WD, 6))
for x in (-2.5, 2.5): gh += [rod('g', (x, -2, 2.4), (x, 2, 2.4), .05, WD, 6), rod('g', (x, 0, .4), (x, 0, 3.7), .05, WD, 6)]
for i in range(7):
    x = -2.1 + i * .7
    for y in (-1.3, 1.3): gh += [cyl('pt', .17, .3, at=(x, y, .7), mat=PT, seg=10, r2=.22), ball('lf', .3, at=(x, y, 1.12 + .12 * (i % 3)), scale=(1, 1, 1.2), mat=GR, seg=8), ball('fl', .1, at=(x + .12, y - .22, 1.3 + .12 * (i % 3)), mat=RD, seg=6)]
J(gh, 'greenhouse')
J([cyl('b', .2, .5, at=(0, 0, .25), mat=ST, bevel=.04, seg=12), rod('p', (0, 0, .3), (0, 0, 5.2), .075, ST, 8), rod('a', (0, 0, 5.2), (0, -1.2, 5.6), .06, ST, 8), box('h', (.3, .7, .14), at=(0, -1.35, 5.6), mat=ST, bevel=.05), box('g', (.22, .55, .05), at=(0, -1.35, 5.52), mat=GL)], 'lamp')
car = [extrude('b', [(-2.1, .35), (2.1, .35), (2.15, .8), (1.3, .98), (.75, 1.48), (-1.0, 1.5), (-1.55, 1.02), (-2.12, .95)], 1.7, at=(-.85, 0, 0), rot=(90, 0, 90), mat=CR, bevel=.09), extrude('g', [(1.08, 1.0), (.68, 1.42), (-.95, 1.44), (-1.36, 1.02)], 1.74, at=(-.87, 0, 0), rot=(90, 0, 90), mat=CG, bevel=.02)] + [cyl('w', .36, .24, at=(e * .78, y, .36), rot=(0, 90, 0), mat=K, bevel=.05, seg=16) for e in (-1, 1) for y in (-1.3, 1.3)] + [cyl('wh', .2, .26, at=(e * .79, y, .36), rot=(0, 90, 0), mat=ST, seg=12) for e in (-1, 1) for y in (-1.3, 1.3)] + [box('hl', (.35, .05, .14), at=(e * .55, 2.14, .75), mat=GL, bevel=.02) for e in (-1, 1)]
J(car, 'car')
sk = [extrude('b', [(-1.7, 0), (1.7, 0), (2.4, 1.4), (-2.4, 1.4)], 1.9, at=(0, .95, .1), rot=(90, 0, 0), mat=PT, bevel=.05), box('i', (4.3, 1.6, .1), at=(0, 0, 1.46), mat=K)] + [box('rb', (.1, 2, 1.2), at=(x, 0, .8), mat=PT, bevel=.02) for x in (-1, 0, 1)]
J(sk, 'skip'); al = [o for o in bpy.data.objects if o.type == 'MESH']
for i, o in enumerate(al): o.location = (i * 7, 0, 0)
ao(al, .7, 12, .7)
if prev:
    for i, o in enumerate(al): o.location = (((-6, 0, 0), (-4.6, 0, 0), (-3, 0, 0), (0, 5, 0), (5, 2, 0), (3, -1, 0), (-6, 5, 0))[i])
    preview(PV + 'bits.png', eye=(0, -11, 6), look=(0, 1, 1), size=(800, 460), samples=10)
for o in al: o.location = (0, 0, 0)
out('demolish/bits.glb')
