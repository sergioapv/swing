# Wellspring (js/games/bend.js): everything in the valley that isn't water, ground or leaves. One file: assets/models/bend/bend.glb
import sys, math, random; sys.path.insert(0, 'tools'); from bl import *
import bpy, bmesh
from mathutils import noise, Vector
random.seed(7); reset()
stone = mat('stone', '#b9a88c', rough=.82); stone2 = mat('stone2', '#8d7c68', rough=.9); bronze = mat('bronze', '#c08a3e', rough=.32, metal=1.); wood = mat('wood', '#7c4f2c', rough=.7); wood2 = mat('wood2', '#5a371f', rough=.8)
teal = mat('inlay', '#2fd0c8', rough=.25, emit=.6); bark = mat('bark', '#4a372c', rough=.95); crust = mat('crust', '#4b3f46', rough=.85); crust2 = mat('crust2', '#5d4c50', rough=.8); lava = mat('lava', '#ff6a1c', rough=.5, emit=3.)
white = mat('white', '#fff4e4', rough=.18, coat=.6); iris = mat('iris', '#ff9a24', rough=.2, emit=.7); black = mat('black', '#140c10', rough=.12, coat=.8); mouthm = mat('mouth', '#ff8a2c', emit=2.2); leafm = mat('leafm', '#6cbf4a', rough=.6); leafd = mat('leafd', '#3f8a3c', rough=.7)
pipm = mat('pip', '#f4e2b8', rough=.5, coat=.3); blush = mat('blush', '#f0937a', rough=.6); coral = mat('coral', '#ff7a6b', rough=.45, coat=.2); gold = mat('gold', '#ffce4a', rough=.4); violet = mat('violet', '#a884ff', rough=.45, coat=.2); cryst = mat('crystal', '#7ff4ff', rough=.08, emit=.5, coat=1.)

def rough_up(o, amp, freq, seed=0, flat=0.):
    apply(o)
    for v in o.data.vertices:
        n = noise.noise(v.co * freq + Vector((seed, seed * 2, 0))) + .5 * noise.noise(v.co * freq * 2.3 + Vector((seed, 0, 7))); v.co += v.normal * n * amp
    o.data.update(); return o
def hull(name, pts, m, bevel=.05):
    bm = bmesh.new(); [bm.verts.new(p) for p in pts]; r = bmesh.ops.convex_hull(bm, input=bm.verts); bmesh.ops.delete(bm, geom=list({g for g in r['geom_interior'] + r['geom_unused'] if isinstance(g, bmesh.types.BMVert)}), context='VERTS')
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o); o.data.materials.append(m)
    if bevel: b = o.modifiers.new('b', 'BEVEL'); b.width = bevel; b.segments = 2; b.limit_method = 'ANGLE'
    apply(o)
    for p in o.data.polygons: p.use_smooth = True
    return sharp(o, 35)
def plates(name, c, s, n, th=.3, skip=None, cover=1.):          # a crust of separate rock plates over a glowing ball
    out = []; g = math.pi * (3 - math.sqrt(5)); size = cover * 1.72 / math.sqrt(n)
    for i in range(n):
        z = 1 - 2 * (i + .5) / n; r = math.sqrt(1 - z * z); a = i * g + random.uniform(-.12, .12); d = Vector((math.cos(a) * r, math.sin(a) * r, z))
        if skip and skip(d): continue
        t = d.orthogonal().normalized(); b = d.cross(t); k = random.randint(5, 7); a0 = random.random() * 6; pts = []
        for j in range(k):
            q = a0 + j / k * math.tau; w = size * random.uniform(.88, 1.1); e = (d + (t * math.cos(q) + b * math.sin(q)) * w).normalized(); f = (d + (t * math.cos(q) + b * math.sin(q)) * w * .68).normalized(); h = 1 + th * random.uniform(.55, 1.)
            for u, l in ((e, .93), (e, 1 + th * .3), (f, h)): pts.append(Vector((c[0] + u.x * s[0] * l, c[1] + u.y * s[1] * l, c[2] + u.z * s[2] * l)))
        out.append(hull('p', pts, random.choice([crust, crust, crust2]), .035 * s[0]))
    return join(out, name)
B = []
# ---- vessels and bases ----
urn = lathe('urn', [(0, 0), (.42, 0), (.5, .06), (.46, .16), (.62, .4), (.86, .8), (.93, 1.1), (.84, 1.42), (.7, 1.56), (.72, 1.64), (.86, 1.72), (.86, 1.8), (.7, 1.8), (.6, 1.66), (.7, 1.4), (.78, 1.1), (.7, .8), (0, .5)], mat=stone, seg=40)
band = [torus('t', .9, .045, at=(0, 0, .98), mat=bronze), torus('t', .885, .03, at=(0, 0, 1.24), mat=bronze)] + [ball('g', .075, at=(math.cos(a) * .93, math.sin(a) * .93, 1.11), mat=teal, seg=10) for a in [i / 12 * math.tau for i in range(12)]]
for s in (-1, 1): band.append(torus('h', .26, .055, at=(s * .92, 0, 1.36), rot=(90, 0, 0), mat=bronze, seg=24, seg2=8))
urn = join([urn] + band, 'urn')
pl = [cyl('p', 1.35, .5, at=(0, 0, .25), mat=stone2, bevel=.07, seg=12), cyl('p', 1.08, .45, at=(0, 0, .7), mat=stone, bevel=.06, seg=12), torus('p', 1.09, .05, at=(0, 0, .72), mat=bronze, seg=36, seg2=8), cyl('p', 1.7, 2.2, at=(0, 0, -1.08), mat=stone2, bevel=.1, seg=9)]
plinth = join(pl, 'plinth')
# ---- water wheel ----
W = [torus('w', 2.05, .1, at=(0, y, 0), rot=(90, 0, 0), mat=wood, seg=36, seg2=6) for y in (-.42, .42)] + [torus('w', 1.6, .05, at=(0, y, 0), rot=(90, 0, 0), mat=bronze, seg=40, seg2=8) for y in (-.44, .44)] + [cyl('w', .3, 1.2, rot=(90, 0, 0), mat=bronze, bevel=.05), cyl('w', .12, 1.9, rot=(90, 0, 0), mat=bronze)]
for i in range(12):
    a = i / 12 * 360; r = math.radians(a); W.append(box('w', (.08, .8, .78), at=(math.sin(r) * 1.98, 0, math.cos(r) * 1.98), rot=(0, a + 12, 0), mat=wood, bevel=.02))
    if i % 2 == 0: W += [box('w', (.13, .1, 2.0), at=(math.sin(r) * 1., y, math.cos(r) * 1.), rot=(0, a, 0), mat=wood2, bevel=.02) for y in (-.4, .4)]
wheel = join(W, 'wheel')
S = [box('s', (.5, .3, 3.4), at=(sx * .75, .85, -1.55), rot=(0, sx * 16, 0), mat=stone, bevel=.06) for sx in (-1, 1)] + [box('s', (.8, .36, .7), at=(0, .86, 0), mat=stone, bevel=.08), cyl('s', .22, .2, at=(0, .64, 0), rot=(90, 0, 0), mat=bronze, bevel=.03)]
stand = join(S, 'stand')
# ---- sluice arch ----
A = []
for s in (-1, 1): A += [box('a', (1., 1.2, 1.3), at=(s * 1.9, 0, .65 + k * 1.32), rot=(0, 0, random.uniform(-2, 2)), mat=random.choice([stone, stone2]), bevel=.07) for k in range(3)] + [box('a', (1.3, 1.5, .5), at=(s * 1.9, 0, -.1), mat=stone2, bevel=.06)]
for k in range(7): r = math.radians(-90 + (k + .5) * 180 / 7); A.append(box('a', (.92, 1.2, 1.05), at=(math.sin(r) * 1.95, 0, 3.95 + math.cos(r) * 1.75), rot=(0, math.degrees(r), 0), mat=stone if k % 2 else stone2, bevel=.07))
A.append(ball('a', .3, at=(0, -.62, 5.72), scale=(1, .5, 1), mat=teal, seg=16)); arch = join(A, 'arch')
sluice = join([box('g', (2.9, .3, 4.6), at=(0, .1, 2.3), mat=wood, bevel=.05)] + [box('g', (2.95, .4, .22), at=(0, .1, z), mat=bronze, bevel=.03) for z in (.5, 2.1, 3.7)] + [torus('g', .5, .07, at=(0, -.12, 2.9), rot=(90, 0, 0), mat=bronze, seg=28, seg2=8), ball('g', .3, at=(0, -.12, 2.9), scale=(1, .4, 1), mat=teal, seg=14)], 'sluice')
# ---- tree that burnt ----
def limb(pts, r0, r1, seg=8):
    V, F = [], []
    for i, p in enumerate(pts):
        d = (Vector(pts[min(i + 1, len(pts) - 1)]) - Vector(pts[max(i - 1, 0)])).normalized(); t = d.orthogonal().normalized(); b = d.cross(t); r = r0 + (r1 - r0) * i / (len(pts) - 1)
        V += [tuple(Vector(p) + (t * math.cos(j / seg * math.tau) + b * math.sin(j / seg * math.tau)) * r * (1 + .16 * math.sin(j * 2.4 + i))) for j in range(seg)]
    for i in range(len(pts) - 1): F += [(i * seg + j, i * seg + (j + 1) % seg, (i + 1) * seg + (j + 1) % seg, (i + 1) * seg + j) for j in range(seg)]
    return mesh('l', V, F, mat=bark)
T = [limb([(0, 0, -.6), (.05, 0, .2), (-.12, .05, 1.), (.1, 0, 1.8), (.02, 0, 2.5)], .42, .2, 10), limb([(.05, 0, 2.3), (.4, .1, 3.), (.95, 0, 3.5), (1.25, -.1, 4.2)], .2, .05), limb([(0, 0, 2.2), (-.45, 0, 2.8), (-1.1, .15, 3.2), (-1.35, 0, 3.9)], .19, .05), limb([(.02, 0, 2.4), (-.05, -.2, 3.3), (.15, -.1, 4.5)], .17, .04), limb([(.1, 0, 1.6), (.7, -.2, 2.1), (1.3, -.15, 2.4)], .12, .03), limb([(-.1, 0, 1.3), (-.6, -.25, 1.8), (-1.0, -.2, 1.9)], .1, .03)]
for i in range(5): a = i * 1.26; T.append(limb([(0, 0, .3), (math.cos(a) * .5, math.sin(a) * .5, .0), (math.cos(a) * 1.0, math.sin(a) * 1.0, -.4)], .2, .06, 6))
tree = join(T, 'tree')
# ---- cliffs for the bridge ----
for n, sx in (('ledge', 0),):
    L = []
    for k in range(4): w = 1.75 - k * .12; pts = [(math.cos(a) * w * random.uniform(.85, 1.1), math.sin(a) * w * .9 * random.uniform(.85, 1.1), z) for a in [j / 9 * math.tau for j in range(9)] for z in (k * .95 - 1.2, k * .95 - .28)]; L.append(hull('l', pts, stone2 if k % 2 else stone, .08))
    L.append(cyl('l', 1.5, .3, at=(0, 0, 2.55), mat=stone, bevel=.08, seg=10)); L.append(torus('l', 1.42, .05, at=(0, 0, 2.7), mat=bronze, seg=30, seg2=6)); join(L, 'ledge')
# ---- pip: the little valley folk ----
pb = ball('pip', .3, at=(0, 0, .34), scale=(1, .92, 1.08), mat=pipm, seg=20); P = [pb] + [ball('e', .055, at=(s * .115, -.262, .42), scale=(.8, .5, 1.2), mat=black, seg=10) for s in (-1, 1)] + [ball('c', .05, at=(s * .2, -.232, .33), scale=(1, .4, .7), mat=blush, seg=8) for s in (-1, 1)] + [ball('f', .1, at=(s * .13, -.04, .05), scale=(1, 1.3, .6), mat=wood2, seg=10) for s in (-1, 1)]
P += [limb([(0, 0, .62), (.02, 0, .8)], .025, .018, 6)] + [ball('lf', .15, at=(s * .12, 0, .86), scale=(1, .5, .16), rot=(0, -s * 28, 0), mat=leafm, seg=10) for s in (-1, 1)]; pip = join(P, 'pip')
# ---- flowers (head and stem apart, so they can open) ----
stem = join([limb([(0, 0, -.1), (.04, 0, .5), (-.03, 0, 1.0), (0, 0, 1.4)], .05, .035, 7)] + [ball('l', .28, at=(s * .26, 0, .5 + .2 * s), scale=(1, .4, .1), rot=(0, -s * 32, 0), mat=leafm if s > 0 else leafd, seg=12) for s in (-1, 1)], 'stem'); 
for m in stem.data.materials:
    pass
def bloom(name, n, m, L, w, tilt, rows=2):
    o = [ball('b', .17, at=(0, 0, .06), scale=(1, 1, .7), mat=gold, seg=12)]
    for r in range(rows):
        for i in range(n): a = (i + r * .5) / n * math.tau; k = 1 - r * .28; o.append(ball('b', L * k, at=(math.cos(a) * L * .85 * k, math.sin(a) * L * .85 * k, .06 + r * .09 + math.sin(math.radians(tilt)) * L * .6), scale=(1, w, .12), rot=(0, -tilt - r * 18, math.degrees(a)), mat=m, seg=12))
    return join(o, name)
bloom('bloom0', 7, coral, .34, .52, 24); bloom('bloom1', 9, violet, .32, .36, 38, 3); bloom('bloom2', 5, white, .36, .7, 14)
trough = join([box('t', (3.3, 1.3, .7), at=(0, 0, .1), mat=stone, bevel=.09), box('t', (3.5, 1.5, .18), at=(0, 0, .42), mat=stone2, bevel=.05), box('t', (3.0, 1.0, .12), at=(0, 0, .5), mat=bark, bevel=.03)] + [ball('t', .1, at=(x, -.68, .12), scale=(1, .5, 1), mat=teal, seg=10) for x in (-1.1, 0, 1.1)] + [box('t', (3.0, 1.1, 2.4), at=(0, 0, -1.2), mat=stone2, bevel=.08)], 'trough')
# ---- floating seed ----
seed = hull('seed', [(0, 0, .72), (0, 0, -.72)] + [(math.cos(a) * .34, math.sin(a) * .34, z) for a in [i / 6 * math.tau for i in range(6)] for z in (.18, -.18)], cryst, .02)
cage = join([torus('c', .62, .035, rot=(90, 0, 0), mat=bronze, seg=36, seg2=6), torus('c', .62, .035, rot=(90, 0, 90), mat=bronze, seg=36, seg2=6)], 'cage')
# ---- ruins ----
R = [cyl('r', .52, .3, at=(0, 0, .15), mat=stone2, bevel=.05, seg=16)] + [cyl('r', .4 - k * .008, .82, at=(random.uniform(-.02, .02), 0, .72 + k * .84), mat=stone if k % 2 else stone2, bevel=.045, seg=14) for k in range(5)] + [box('r', (1.05, 1.05, .28), at=(0, 0, 4.62), mat=stone, bevel=.05)]; join(R, 'pillar')
# ---- Grumble ----
body = (0, 0, 2.0); bs = (2.1, 1.75, 1.95)
core = ball('core', 1., at=body, scale=tuple(v * .985 for v in bs), mat=lava, seg=36)
face = lambda d: d.y < -.62 and -.42 < d.z < .52 and abs(d.x) < .62
plates('body', body, bs, 58, .2, face, 1.12)
fp = join([hull('f', [Vector((x, -1.42 - .22 * (1 - (x / 1.4) ** 2) + dy, z)) for x, z in ((-1.32, 1.5), (-1.28, 2.6), (-.7, 2.98), (.7, 2.98), (1.28, 2.6), (1.32, 1.5), (.75, 1.42), (-.75, 1.42), (0, 3.02), (0, 1.42)) for dy in (0, .5)], crust2, .06)], 'mask')
for n, s in (('L', -1), ('R', 1)):
    e = ball('eye' + n, .42, at=(s * .6, -1.5, 2.28), mat=white, seg=24); parts = [e, ball('i', .25, at=(s * .57, -1.8, 2.26), scale=(1, .5, 1), mat=iris, seg=18), ball('q', .14, at=(s * .56, -1.9, 2.26), scale=(1, .4, 1), mat=black, seg=14), ball('q', .05, at=(s * .56 + .08, -1.96, 2.35), scale=(1, .4, 1), mat=white, seg=8)]; join(parts, 'eye' + n)
    lid = ball('lid' + n, .47, at=(s * .6, -1.5, 2.28), mat=crust2, seg=22); apply(lid); bm = bmesh.new(); bm.from_mesh(lid.data); bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.z < -.02], context='VERTS'); bm.to_mesh(lid.data); bm.free()
    b = hull('brow' + n, [Vector((s * x, y, z)) for x, z in ((-.42, -.1), (-.46, .1), (0, .24), (.5, .16), (.52, -.04), (0, -.06)) for y in (-.22, .22)], crust, .05); b.location = (s * .62, -1.78, 2.82)
    arm = ball('arm' + n, .55, at=(s * 2.25, -.35, 2.1), mat=lava, seg=16); ac = plates('ap', (s * 2.25, -.35, 2.1), (.58, .58, .58), 14, .22, None, 1.05); f = ball('fc', .7, at=(s * 2.75, -.95, .95), mat=lava, seg=16); fp2 = plates('fp', (s * 2.75, -.95, .95), (.76, .74, .7), 18, .24, None, 1.08); m = ball('mid', .42, at=(s * 2.55, -.6, 1.55), mat=crust, seg=12); join([arm, ac, m, f, fp2], 'arm' + n)
mo = ball('mouth', .6, at=(0, -1.52, 1.36), scale=(1, .35, .34), mat=mouthm, seg=20)
jaw = join([hull('jaw', [Vector((x, y, z)) for x, z in ((-.95, .2), (-.8, -.35), (0, -.5), (.8, -.35), (.95, .2), (0, .08)) for y in (-.36, .3)], crust2, .07)] + [hull('t', [Vector((x - .13, -.3, .06)), Vector((x + .13, -.3, .06)), Vector((x - .1, -.1, .06)), Vector((x + .1, -.1, .06)), Vector((x, -.24, .42))], white, .015) for x in (-.42, .42)], 'jaw'); jaw.location = (0, -1.52, 1.12)
M = []
for i in range(26):
    a = random.random() * math.tau; r = math.sqrt(random.random()) * .62; x, y = math.cos(a) * r, math.sin(a) * r; z = math.sqrt(1 - x * x - y * y); M.append(ball('m', random.uniform(.24, .5), at=(x * bs[0] * 1.1, y * bs[1] * 1.1 + .2, body[2] + z * bs[2] * 1.12), scale=(1, 1, .5), mat=random.choice([leafm, leafd]), seg=10))
for i in range(9): a = i * .7; M.append(ball('m', .12, at=(math.cos(a) * .9, math.sin(a) * .7, 4.36 - .25 * (i % 2)), scale=(1, 1, .6), mat=random.choice([coral, gold, white]), seg=8))
join(M, 'moss')
every = [o for o in bpy.data.objects if o.type == 'MESH']
for o in every: apply(o)
ao([o for o in every if o.name in ('urn', 'plinth', 'stand', 'arch', 'ledge', 'pillar', 'trough', 'body', 'mask', 'armL', 'armR', 'pip', 'wheel')], samples=12, dist=1.2)
for o in every:
    while o.data.uv_layers: o.data.uv_layers.remove(o.data.uv_layers[0])
export('bend/bend.glb')
if '--look' in sys.argv:
    for n, p in dict(urn=(-5.5, 0, 0), plinth=(-5.5, 0, -1.2), wheel=(-9.5, 0, 2.3), stand=(-9.5, 0, 2.3), arch=(5.5, 1, 0), sluice=(5.5, 1, -1.5), tree=(9, 0, 0), ledge=(13, 0, 0), pip=(12.5, -1, 2.7), stem=(-3.6, -3, 0), bloom0=(-3.6, -3, 1.4), bloom1=(-4.8, -3, .8), bloom2=(-6, -3, .8), trough=(-13, 0, 0), seed=(-13, -.5, 2), cage=(-13, -.5, 2), pillar=(3, 3, 0)).items(): bpy.data.objects[n].location = p
    bpy.data.objects['moss'].hide_render = True; preview('/home/claude/qa/work/bend/models.png', eye=(0, -24, 7), look=(0, 0, 2), size=(1500, 560), samples=12)
