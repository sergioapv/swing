"""Beat Slash: blocks, bombs, gate and the player's deck. python3 tools/models/slash.py [--prev]"""
import sys, os; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')); sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from blades_lib import *
PREV = '--prev' in sys.argv; reset(); S = .38
body = mat('body', '#ffffff', rough=.22, coat=.6); frame = mat('frame', '#1a1626', rough=.35, metal=.7); glow = mat('glow', '#ffffff', emit=2); dark = mat('dark', '#1c1830', rough=.42, metal=.6); steel = mat('steel', '#8a86a8', rough=.3, metal=1); hot = mat('hot', '#ff4a1a', emit=2)
O = {}
def keep(n, objs): O[n] = join([apply(o) for o in objs], n)
# a jelly-glass cube in a dark frame: front faces −y (towards the player)
b = [box('b', (S * .93,) * 3, mat=body, bevel=.035)]; h = S / 2 - .012
for a, r in (((0, 0, 1), (0, 0, 0)), ((1, 0, 0), (0, 90, 0)), ((0, 1, 0), (90, 0, 0))):
    for u in (-1, 1):
        for v in (-1, 1): p = [0, 0, 0]; i = [k for k in range(3) if not a[k]]; p[i[0]] = u * h; p[i[1]] = v * h; b.append(box('f', (.03, .03, S * .84), at=p, rot=r, mat=frame, bevel=.007))
for u in (-1, 1):
    for v in (-1, 1):
        for w in (-1, 1): b.append(box('c', (.052,) * 3, at=(u * h, v * h, w * h), mat=steel, bevel=.012))
keep('block', b); d = S / 2 + .004
w, k = S * .33, S * .19; arrow = [(-w, k * .55), (0, -k * 1.05), (w, k * .55), (w * .6, k * 1.15), (0, k * .15), (-w * .6, k * 1.15)]
keep('arrow', [extrude('a', arrow, .02, at=(0, -S * .465, -.0), rot=(90, 0, 0), mat=glow, bevel=.006)]); keep('dot', [cyl('d', S * .15, .02, at=(0, -S * .475, 0), rot=(90, 0, 0), mat=glow, bevel=.006, seg=28), torus('d2', S * .25, .012, at=(0, -S * .47, 0), rot=(90, 0, 0), mat=glow, seg=32, seg2=6)])
B = [ball('s', .14, mat=dark, seg=24), torus('t', .143, .014, rot=(20, 0, 0), mat=hot, seg=36, seg2=6), torus('t', .143, .014, rot=(95, 0, 30), mat=hot, seg=36, seg2=6)]
g = (1 + 5 ** .5) / 2
for v in [(0, s, t * g) for s in (-1, 1) for t in (-1, 1)] + [(s, t * g, 0) for s in (-1, 1) for t in (-1, 1)] + [(t * g, 0, s) for s in (-1, 1) for t in (-1, 1)]: n = Vector(v).normalized(); e = n.to_track_quat('Z', 'Y').to_euler(); B.append(cyl('p', .034, .11, at=n * .175, rot=[math.degrees(q) for q in e], mat=steel, seg=10, r2=.002))
keep('bomb', B)
# gate: a wing on each side joined by a light bar (one piece, 9 m wide)
def wing(s):
    P = [(3.6, 0), (4.5, 0), (4.9, 2.4), (4.3, 4.9), (2.2, 6.3), (0, 6.6), (0, 6.15), (2.0, 5.85), (3.75, 4.6), (4.2, 2.4)]; L = [(3.56, .1), (3.62, .1), (4.22, 2.42), (3.79, 4.63), (2.02, 5.87), (0, 6.17), (0, 6.1), (2.0, 5.8), (3.72, 4.58), (4.13, 2.4)]
    q = [(s * x, z) for x, z in P]; l = [(s * x, z) for x, z in L]; R = [extrude('w', q, .5, at=(0, .25, 0), rot=(90, 0, 0), mat=dark, bevel=.05), extrude('l', l, .56, at=(0, .28, 0), rot=(90, 0, 0), mat=glow)]
    for z in (1.0, 2.4, 3.8): R.append(box('v', (.5, .62, .16), at=(s * (4.28 + .1 * (z == 2.4)), 0, z), rot=(0, 0, 0), mat=steel, bevel=.03))
    return R
keep('gate', wing(-1) + wing(1))
# deck under the player
D = [cyl('dk', 1.25, .16, at=(0, 0, -.1), mat=dark, bevel=.03, seg=8), torus('dg', .82, .018, at=(0, 0, -.018), mat=glow, seg=64, seg2=6), torus('dg', .5, .008, at=(0, 0, -.018), mat=glow, seg=48, seg2=6)]
for i in range(8): a = math.radians(22.5 + i * 45); D.append(box('dv', (.34, .05, .03), at=(math.cos(a) * .98, math.sin(a) * .98, -.02), rot=(0, 0, math.degrees(a)), mat=steel, bevel=.01))
for s in (-1, 1): D += [cyl('post', .05, .9, at=(s * 1.2, .5, .4), mat=dark, seg=12, bevel=.01), ball('orb', .085, at=(s * 1.2, .5, .92), mat=glow, seg=14), torus('oc', .1, .014, at=(s * 1.2, .5, .92), mat=steel, seg=24, seg2=6)]
keep('deck', D)
# floating shard for the background
V = [(0, 0, 1.6), (0, 0, -1.2)] + [(math.cos(i * math.tau / 6) * (.55 + .1 * (i % 2)), math.sin(i * math.tau / 6) * (.55 + .1 * (i % 2)), .15 * (i % 3)) for i in range(6)]; m = mesh('shard', V, [(0, 2 + i, 2 + (i + 1) % 6) for i in range(6)] + [(1, 2 + (i + 1) % 6, 2 + i) for i in range(6)], mat=body, smooth=False); O['shard'] = m
ao([O['block'], O['gate'], O['deck'], O['bomb']], samples=10, dist=.3, strength=.6)
if PREV:
    for n, p in {'bomb': (.8, 0, 0), 'dot': (-.8, 0, 0), 'deck': (0, 1.5, -.6), 'gate': (0, 8, -1), 'shard': (2.4, 3, .6)}.items(): O[n].location = p
    c = O['block'].copy(); c.data = O['block'].data.copy(); bpy.context.collection.objects.link(c); c.location = (-.8, 0, 0); preview('/home/claude/qa/work/blades/slashkit.png', eye=(.3, -2.4, .5), look=(0, 0, .1), size=(900, 500))
else: export('slash/kit.glb')
