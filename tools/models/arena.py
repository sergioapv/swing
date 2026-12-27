"""The duelling terrace shared by Saber Duel and Saber Versus. python3 tools/models/arena.py [--prev]
Pieces are separate objects so the game can place and instance them: floor, pillar, gate, lantern, isle, and one set of props per theme (set_*)."""
from blades_lib import *
PREV = '--prev' in sys.argv; W = '/home/claude/qa/work/blades/'; reset(); rs = np.random.RandomState(7)
st = mat('stone', '#8f8aa6', rough=.62); sd = mat('stoned', '#565270', rough=.7); gd = mat('gold', '#e8b850', rough=.28, metal=1); gl = mat('glow', '#ffffff', emit=2); wd = mat('wood', '#7a4a2c', rough=.6); cl = mat('cloth', '#b8304a', rough=.85); lf = mat('leaf', '#3f7a4a', rough=.9); fl = mat('petal', '#ff8ab0', rough=.7); br = mat('brass', '#c8783a', rough=.35, metal=1); gr = mat('ground', '#4a5a4a', rough=.95)
O = {}; keep = lambda n, objs: O.__setitem__(n, join([apply(o) for o in objs], n)) or O[n]
# floor: rings of separate slabs with bevels, a gold inlay star, a stepped rim
P = []
def slab(r0, r1, a0, a1, h, z, m, n=5): A_ = np.linspace(a0, a1, n); pts = [(math.cos(a) * r1, math.sin(a) * r1) for a in A_] + [(math.cos(a) * r0, math.sin(a) * r0) for a in A_[::-1]]; o = extrude('s', pts, h, at=(0, 0, z), mat=m, bevel=.022); o.modifiers['bevel'].segments = 1; [setattr(p, 'use_smooth', False) for p in o.data.polygons]; return o
for r0, r1, n, off in ((.95, 1.75, 10, 0), (1.95, 2.95, 16, .1), (3.1, 4.1, 20, .05), (4.1, 5.1, 26, 0)):
    for i in range(n): g = .024 / r1; a0 = off + i / n * math.tau + g; P.append(slab(r0 + .02, r1 - .02, a0, a0 + math.tau / n - 2 * g, .2, -.2 + rs.uniform(-.006, .003), [st, st, sd][rs.randint(3)] if r0 < 4 else sd))
P.append(cyl('c', .9, .2, at=(0, 0, -.1), mat=sd, bevel=.02, seg=48)); P.append(cyl('under', 6.2, .3, at=(0, 0, -.22), mat=sd, seg=64))
for i in range(40): a0 = i / 40 * math.tau + .008; P.append(slab(5.2, 6.1, a0, a0 + math.tau / 40 - .016, .4, -.24, st, 3))
for R, r in ((1.85, .03), (3.02, .024), (5.14, .035)): t = torus('g', R, r, at=(0, 0, -.012), mat=gd, seg=96, seg2=6); P.append(t)
for i in range(8): a = i / 8 * math.tau; L = .72 if i % 2 == 0 else .44; P.append(extrude('star', [(0, -.1), (L, 0), (0, .1), (-.06, 0)], .012, at=(math.cos(a) * .1, math.sin(a) * .1, -.002), rot=(0, 0, math.degrees(a)), mat=gd))
for i in range(12): a = i / 12 * math.tau + .13; P.append(extrude('dia', [(-.09, 0), (0, -.045), (.09, 0), (0, .045)], .008, at=(math.cos(a) * 2.45, math.sin(a) * 2.45, -.002), rot=(0, 0, math.degrees(a)), mat=gd))
keep('floor', P)
# pillar
F = lathe('sh', [(.3, .5), (.29, 1.2), (.27, 3.4), (.3, 3.6)], mat=st, seg=36); 
for v in F.data.vertices: a = math.atan2(v.co.y, v.co.x); k = 1 - .07 * (.5 + .5 * math.cos(a * 9)); v.co.x *= k; v.co.y *= k
keep('pillar', [F, box('b0', (.95, .95, .22), at=(0, 0, .11), mat=sd, bevel=.04), cyl('b1', .4, .16, at=(0, 0, .3), mat=st, bevel=.05), torus('b2', .32, .06, at=(0, 0, .44), mat=gd, seg=32, seg2=8), torus('b3', .31, .045, at=(0, 0, 3.55), mat=gd, seg=32, seg2=8), cyl('c1', .3, .2, at=(0, 0, 3.72), r2=.46, mat=st, seg=32), box('c2', (1., 1., .16), at=(0, 0, 3.9), mat=sd, bevel=.04), lathe('bowl', [(0, 3.98), (.2, 3.98), (.36, 4.14), (.4, 4.22), (.34, 4.2), (0, 4.12)], mat=gd, seg=30)])
flame = lathe('fl', [(0, 4.1), (.24, 4.16), (.27, 4.3), (.17, 4.55), (.06, 4.8), (0, 4.9)], mat=gl, seg=14); keep('pillar_fire', [flame])
# gate: a moon gate, 4.6 m across, standing at the edge
G = [torus('g0', 2.55, .34, at=(0, 0, 2.5), rot=(90, 0, 0), mat=st, seg=72, seg2=10), torus('g1', 2.2, .055, at=(0, -.2, 2.5), rot=(90, 0, 0), mat=gd, seg=72, seg2=8), torus('g2', 2.9, .06, at=(0, -.12, 2.5), rot=(90, 0, 0), mat=gd, seg=72, seg2=8)]
for i in range(24): a = i / 24 * math.tau; G.append(box('v', (.1, .12, .52), at=(math.cos(a) * 2.55, -.29, 2.5 + math.sin(a) * 2.55), rot=(0, 90 - math.degrees(a), 0), mat=sd, bevel=.02))
for s in (-1, 1): G += [box('p', (1.0, 1.1, 1.0), at=(s * 2.5, 0, .3), mat=sd, bevel=.06), box('p2', (.8, .9, .7), at=(s * 2.65, 0, 1.0), mat=st, bevel=.06), ball('o', .26, at=(s * 2.65, 0, 1.55), mat=gd, seg=20)]
G.append(box('step', (4.2, 1.0, .24), at=(0, 0, -.06), mat=st, bevel=.04)); keep('gate', G); keep('gate_glow', [torus('gg', 2.24, .018, at=(0, -.27, 2.5), rot=(90, 0, 0), mat=gl, seg=72, seg2=6)])
# hanging lantern (origin at the top of the cord)
keep('lantern', [cyl('cord', .008, .6, at=(0, 0, -.3), mat=wd, seg=6), cyl('t', .12, .05, at=(0, 0, -.62), mat=wd, bevel=.01, seg=18), cyl('bo', .12, .05, at=(0, 0, -1.02), mat=wd, bevel=.01, seg=18), cyl('ta', .02, .22, at=(0, 0, -1.16), mat=cl, seg=8, r2=.01)] ); L = lathe('lb', [(.1, -1.0), (.19, -.94), (.225, -.82), (.19, -.7), (.1, -.64)], mat=gl, seg=20); keep('lantern_glow', [L])
# floating isle
def rock(n, r, h, seg=18):
    V, Fc = [(0, 0, -h)], []; RR = [(.25, -.8), (.55, -.5), (.85, -.2), (1.0, 0.), (.96, .06)]
    for k, z in RR:
        for i in range(seg): a = i / seg * math.tau; q = r * k * (1 + .18 * math.sin(a * 3 + n) + rs.uniform(-.09, .09)); V.append((math.cos(a) * q, math.sin(a) * q, z * h + rs.uniform(-.05, .05) * r * (k < 1)))
    V.append((0, 0, .09 * h)); 
    for i in range(seg):
        j = (i + 1) % seg; Fc.append((0, 1 + j, 1 + i))
        for k in range(4): Fc.append((1 + k * seg + i, 1 + k * seg + j, 1 + (k + 1) * seg + j, 1 + (k + 1) * seg + i))
        Fc.append((1 + 4 * seg + i, 1 + 4 * seg + j, len(V) - 1))
    o = mesh('rock', V, Fc, mat=sd, smooth=False); o.data.materials.append(gr); [setattr(p, 'material_index', 1) for p in o.data.polygons if p.normal.z > .5]; return o
I = [rock(1, 2.6, 3.2)]
for z, s in ((0, 1.), (.95, .78), (1.75, .58)): I += [box('w', (1.3 * s, 1.3 * s, .7), at=(0, 0, z + .5), mat=wd, bevel=.02), cyl('rf', 1.45 * s, .42, at=(0, 0, z + 1.0), rot=(0, 0, 45), mat=cl, seg=4, r2=.55 * s)]
I.append(cyl('sp', .07, .9, at=(0, 0, 3.2), mat=gd, seg=8, r2=.01)); keep('isle', I); keep('isle_glow', [box('wi', (.3, 1.34, .3), at=(0, 0, .5), mat=gl), box('wi', (1.34, .3, .3), at=(0, 0, .5), mat=gl), box('wi', (.22, 1.04, .22), at=(0, 0, 1.45), mat=gl), box('wi', (1.04, .22, .22), at=(0, 0, 1.45), mat=gl)])
# ---- theme props, in place (centre of the terrace = origin, gate towards +y in Blender = -z in the game) ----
def gear(R, n, at, m, w=.35, tilt=0):
    pts = []; 
    for i in range(n): a = i / n * math.tau; s = math.tau / n; pts += [(math.cos(a + s * f) * R * k, math.sin(a + s * f) * R * k) for f, k in ((0, .86), (.18, 1), (.42, 1), (.6, .86))]
    o = extrude('gear', pts, w, at=(0, 0, 0), mat=m, bevel=.03); H = []
    for i in range(5): a = i / 5 * math.tau; H.append(cyl('h', R * .2, w * 3, at=(math.cos(a) * R * .5, math.sin(a) * R * .5, w / 2), seg=20))
    for h in H: cut(o, h)
    q = join([o, cyl('hub', R * .2, w * 1.6, at=(0, 0, w / 2), mat=gd, bevel=.04, seg=28), torus('rr', R * .76, .05, at=(0, 0, w), mat=gd, seg=48, seg2=6)], 'gear'); q.rotation_euler = (math.radians(90 + tilt), 0, 0); q.location = at; return q
for i, (R, n, at, m) in enumerate(((3.4, 20, (-6.6, 8.6, 3.2), br), (2.3, 14, (6.2, 8.2, 2.6), sd), (1.6, 11, (8.9, 7.6, 5.6), br))): O[f'gear{i}'] = gear(R, n, at, m); O[f'gear{i}'].name = f'gear{i}'
X = [cyl('pipe', .16, 7, at=(x, 7.2, 2.6), mat=br, seg=18) for x in (-4.4, 4.3)] + [torus('pj', .2, .07, at=(x, 7.2, z), mat=gd, seg=24, seg2=8) for x in (-4.4, 4.3) for z in (.6, 2.4, 4.2)] + [cyl('tank', .7, 1.8, at=(s * 4.9, 5.6, .9), mat=br, bevel=.2, seg=28) for s in (-1, 1)] + [cyl('gau', .26, .1, at=(s * 4.9, 4.88, 1.2), rot=(90, 0, 0), mat=st, bevel=.02, seg=24) for s in (-1, 1)]; keep('set_rusty', X)
def flag(x, y, h, a):
    V = []; n = 10
    for i in range(n): t = i / (n - 1); V += [(-.42 + .42 * t * (i == n - 1), .1 * math.sin(t * 5), -t * 2.5), (0, .1 * math.sin(t * 5 + .5) - .04, -t * 2.5 - (.35 if i == n - 1 else 0)), (.42 - .42 * t * (i == n - 1), .1 * math.sin(t * 5 + 1), -t * 2.5)]
    f = mesh('f', V, [(i * 3 + j, i * 3 + j + 1, i * 3 + j + 4, i * 3 + j + 3) for i in range(n - 1) for j in (0, 1)], at=(x, y - .1, h - .15), rot=(0, 0, a), mat=cl); return [f, cyl('po', .05, h, at=(x, y, h / 2), mat=wd, seg=10), cyl('cr', .035, 1.1, at=(x, y, h - .15), rot=(0, 90, a), mat=gd, seg=8), ball('kn', .1, at=(x, y, h + .06), mat=gd, seg=12)]
keep('set_mira', [o for x, y, a in ((-3.6, 5.0, 25), (3.6, 5.0, -25), (-5.4, 3.0, 50), (5.4, 3.0, -50), (-6.0, .6, 80), (6.0, .6, -80)) for o in flag(x, y, 4.2, a)])
def tree(x, y, s, m): T = [cap_obj([(x, y, 0), (x + .15 * s, y, 1.2 * s), (x - .1 * s, y + .1, 2.3 * s)], [.22 * s, .15 * s, .09 * s])]; T[0].data.materials.append(wd); return T + [ball('lf', r * s, at=(x + a * s, y + b * s, z * s), scale=(1, 1, .72), mat=m, seg=14) for a, b, z, r in ((0, 0, 3.0, 1.05), (.8, .1, 2.5, .75), (-.8, -.1, 2.6, .8), (.2, -.6, 2.5, .7), (-.2, .4, 3.5, .65))]
def flower(x, y, h, m, r=.34): T = [cyl('stem', .035, h, at=(x, y, h / 2), mat=lf, seg=8)]; c = Vector((x, y - .1, h)); T.append(ball('ce', r * .4, at=c, scale=(1, .6, 1), mat=gd, seg=12)); return T + [ball('pe', r * .5, at=c + Vector((math.cos(i * math.tau / 7) * r * .75, .04, math.sin(i * math.tau / 7) * r * .75)), scale=(1, .35, 1), mat=m, seg=10) for i in range(7)]
keep('set_brumble', tree(-5.2, 5.2, 1.35, fl) + tree(5.4, 5.0, 1.2, lf) + tree(-6.6, 1.5, 1.1, lf) + tree(6.8, 1.0, 1.3, fl) + [o for x, y, h in ((-3.5, 5.3, 1.5), (-4.0, 4.6, 1.0), (3.6, 5.3, 1.3), (4.2, 4.5, 1.7), (3.1, 5.8, .9), (-3.0, 5.8, .8)) for o in flower(x, y, h, cl if h > 1.2 else fl)] + [box('pl', (1.8, .7, .5), at=(s * 3.9, 4.95, .2), rot=(0, 0, -s * 38), mat=wd, bevel=.04) for s in (-1, 1)])
def ship(at, s, a):
    T = [ball('env', 1, at=(0, 0, 2.3), scale=(3.2, 1.05, 1.05), mat=cl, seg=28)] + [torus('rib', 1.06 * math.sqrt(1 - (x / 3.2)**2), .04, at=(x, 0, 2.3), rot=(0, 90, 0), mat=gd, seg=32, seg2=6) for x in (-2, -.7, .7, 2)]
    hull = ball('hull', 1, at=(0, 0, .5), scale=(1.7, .5, .55), mat=wd, seg=20); T.append(hull); T += [box('deck', (3.0, .8, .08), at=(0, 0, .7), mat=wd, bevel=.02), box('fin', (1.0, .06, 1.3), at=(-2.9, 0, 2.4), mat=gd, bevel=.02), box('fin', (1.0, 1.5, .06), at=(-2.9, 0, 2.3), mat=gd, bevel=.02)] + [cyl('ro', .015, 1.4, at=(x, y, 1.3), mat=wd, seg=5) for x in (-1.2, 0, 1.2) for y in (-.35, .35)] + [box('pr', (.05, .16, 1.2), at=(-1.8, 0, .5), rot=(r, 0, 0), mat=gd) for r in (0, 90)]
    o = join([apply(q) for q in T], 'ship'); o.scale = (s, s, s); o.rotation_euler = (0, 0, math.radians(a)); o.location = at; return o
O['ship0'] = ship((-9, 14, 3.2), 1.5, 14); O['ship0'].name = 'ship0'; O['ship1'] = ship((12, 22, 6), 1.3, 170); O['ship1'].name = 'ship1'
keep('set_saffron', [cyl('mast', .12, 6.4, at=(s * 4.5, 4.6, 3.2), mat=wd, seg=14, r2=.07) for s in (-1, 1)] + [cyl('yard', .06, 2.6, at=(s * 4.5, 4.6, 5), rot=(0, 90, -s * 30), mat=wd, seg=10) for s in (-1, 1)] + [mesh('sail', [(x * (1.15 - .1 * z / 2.2), -.35 * math.cos(x * 1.3) * math.sin(z / 2.2 * 3.1), -z) for z in np.linspace(0, 2.2, 7) for x in np.linspace(-1, 1, 7)], [(i * 7 + j, i * 7 + j + 1, i * 7 + j + 8, i * 7 + j + 7) for i in range(6) for j in range(6)], at=(s * 4.5, 4.55, 4.95), rot=(0, 0, -s * 30), mat=cl) for s in (-1, 1)] + [cyl('barrel', .32, .8, at=(s * x, y, .4), mat=wd, bevel=.06, seg=18) for s, x, y in ((-1, 5.0, 3.6), (1, 5.2, 3.7), (1, 4.7, 3.2))] + [torus('ho', .325, .025, at=(s * x, y, z), mat=gd, seg=24, seg2=6) for s, x, y in ((-1, 5.0, 3.6), (1, 5.2, 3.7), (1, 4.7, 3.2)) for z in (.18, .62)])
def crystal(x, y, h, r, t): return cyl('cr', r, h, at=(x, y, h * .4), rot=(t, t * .7, 0), mat=gl, seg=6, r2=r * .15)
keep('set_regent', [o for s in (-1, 1) for o in [cyl('ob', .42, 5.4, at=(s * 4.4, 4.9, 2.7), mat=sd, seg=4, r2=.2), cyl('obt', .2, .5, at=(s * 4.4, 4.9, 5.65), mat=gd, seg=4, r2=.0), torus('orb1', .85, .04, at=(s * 4.4, 4.9, 5.9), rot=(70, 20 * s, 0), mat=gd, seg=48, seg2=6), torus('orb2', 1.1, .03, at=(s * 4.4, 4.9, 5.9), rot=(20, 60 * s, 0), mat=gd, seg=48, seg2=6)]]); keep('set_regent_glow', [crystal(s * x, y, h, r, t * s) for s in (-1, 1) for x, y, h, r, t in ((5.3, 3.6, 1.6, .2, 12), (5.7, 3.3, 1.0, .15, 26), (5.1, 3.2, .8, .12, -14), (6.1, .8, 1.4, .19, -10), (6.4, 1.2, .9, .13, 20))])
ao([o for n, o in O.items() if 'glow' not in n and 'fire' not in n], samples=12, dist=.6, strength=.7)
for o in O.values():          # one shade per vertex: far fewer split vertices in the file
    if not o.data.color_attributes: continue
    d = o.data; L = np.empty(len(d.loops), int); d.loops.foreach_get('vertex_index', L); a = d.color_attributes[0]; v = np.empty(len(L) * 4); a.data.foreach_get('color', v); v = v.reshape(-1, 4); k = np.zeros(len(d.vertices)); np.add.at(k, L, v[:, 0]); k /= np.maximum(np.bincount(L, minlength=len(k)), 1); v[:, :3] = k[L][:, None]; a.data.foreach_set('color', v.ravel())
for o in O.values(): bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o; bpy.ops.object.transform_apply(location=not o.name.startswith(('gear', 'ship')), rotation=True, scale=True)
print({n: sum(len(p.vertices) - 2 for p in o.data.polygons) for n, o in O.items()})
if PREV:
    X0 = {'pillar': (-2.6, 5.4, 0), 'pillar_fire': (-2.6, 5.4, 0), 'gate': (0, 5.9, 0), 'gate_glow': (0, 5.9, 0), 'isle': (-14, 18, -1), 'isle_glow': (-14, 18, -1), 'lantern': (1.4, 1, 3.4), 'lantern_glow': (1.4, 1, 3.4)}
    for n, p in X0.items(): O[n].location = p
    for th, extra in (('rusty', ('gear0', 'gear1', 'gear2')), ('mira', ()), ('brumble', ()), ('saffron', ('ship0', 'ship1')), ('regent', ('set_regent_glow',))):
        for n, o in O.items(): o.hide_render = (n.startswith(('set_', 'gear', 'ship'))) and n != 'set_' + th and n not in extra
        preview(W + 'ar_' + th + '.png', eye=(0, -4.2, 1.9), look=(0, 6, 1.9), size=(640, 400), samples=10)
else: export('duel/arena.glb')
