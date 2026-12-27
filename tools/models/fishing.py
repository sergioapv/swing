"""Fishing: eleven fish with character, the dock cat, rod and reel, cabin, rowboat, duck, frog. python3 tools/models/fishing.py [preview dir]"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from outdoor_lib import *
import outdoor_lib as OL
from party_slim import slim
VC = {}
_melt = OL.melt
def melt(objs, name, **k):      # contact shadows only from the part's own pieces
    rest = [o for o in bpy.data.objects if o not in objs and not o.hide_render]
    for o in rest: o.hide_render = True
    r = _melt(objs, name, **k)
    for o in rest: o.hide_render = False
    return r
R_ = random.Random(7)
def hx(h): return Vector(OL._l(h))
def mixc(a, b, k): k = max(0, min(1, k)); return a * (1 - k) + b * k
def ss(a, b, x): t = max(0, min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t)
def pw(pts, u):      # smooth curve through (u, value) points
    for i in range(len(pts) - 1):
        a, b = pts[i], pts[i + 1]
        if u <= b[0]: t = (u - a[0]) / (b[0] - a[0]); t = t * t * (3 - 2 * t) * .6 + t * .4; return a[1] + (b[1] - a[1]) * t
    return pts[-1][1]
def noise(x, y): 
    from mathutils import noise as N; return N.noise(Vector((x, y, 3.3))) * .5 + .5
def vc(o, cols): VC[o.name] = [tuple(c) for c in cols]; return o
def fuse(objs, name, strength=.6, dist=.18, samples=16):
    """like melt(), but parts listed in VC bring their own colour per vertex"""
    own = {o.name: VC.get(o.name) for o in objs}; rest = [o for o in bpy.data.objects if o not in objs]
    for o in rest: o.hide_render = True
    ao(objs, strength=strength, dist=dist, samples=samples)
    for o in rest: o.hide_render = False
    for o in objs:
        me = o.data; ca = me.color_attributes[0].data; ks = [(tuple(s.material.get('c', (1, 1, 1))), s.material.get('k', 'matte')) for s in o.material_slots]; w = own[o.name]
        for p in me.polygons:
            for li in p.loop_indices:
                v = ca[li].color[0]; q = w[me.loops[li].vertex_index] if w else ks[p.material_index][0]; ca[li].color = (q[0] * v, q[1] * v, q[2] * v, 1)
        for i, s in enumerate(o.material_slots): s.material = finish(ks[i][1])
    o = join(objs, name); seen = {}; idx = []
    for s in o.material_slots: seen.setdefault(s.material.name, len(seen)); idx.append(seen[s.material.name])
    pi = [idx[p.material_index] for p in o.data.polygons]; o.data.materials.clear()
    for n in seen: o.data.materials.append(bpy.data.materials[n])
    for p, i in zip(o.data.polygons, pi): p.material_index = i
    return o

# ---------- fish ----------
def body(nm, top, bot, wid, paint, nu=44, nv=28, sq=2.2, bend=None):
    """top/bot/wid: curves along the fish, u = 0 nose … 1 tail root. paint(u, a, s) → colour; a: −1 belly … 1 back, s: signed side"""
    V, F, C = [], [], []; y = lambda u: -.5 + u * .9
    for i in range(nu + 1):
        u = i / nu; uu = u ** 1.15; t, b, w = pw(top, uu), pw(bot, uu), pw(wid, uu); m = (t + b) / 2; h = (t - b) / 2
        for j in range(nv):
            a = j / nv * math.tau; c, s = math.cos(a), math.sin(a); e = 2 / sq; X = w * math.copysign(abs(c) ** e, c); Z = m + h * math.copysign(abs(s) ** e, s); V.append((X, y(uu), Z)); C.append(paint(uu, s, c))
    for i in range(nu):
        for j in range(nv): k = (j + 1) % nv; F.append((i * nv + j, i * nv + k, (i + 1) * nv + k, (i + 1) * nv + j))
    F.append(tuple(range(nv))[::-1]); F.append(tuple(range(nu * nv, nu * nv + nv)))
    o = mesh(nm + '_body', V, F, mat=M('#ffffff', 'gloss')); bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(o.data); bm.free(); return vc(o, C)
def fin(nm, root, tip, c0, c1, rays=7, rows=3, scal=.12, rip=.006, axis=(1, 0, 0), spot=None):
    """a fan of rays between two curves; root(t), tip(t) → Vector"""
    V, F, C = [], [], []; n = rays * 2; A = Vector(axis); a, b = hx(c0), hx(c1)
    for i in range(n + 1):
        t = i / n; r, q = Vector(root(t)), Vector(tip(t)); on = i % 2 == 0; q = r + (q - r) * (1 if on else 1 - scal)
        for j in range(rows + 1): k = j / rows; p = r.lerp(q, k) + A * (rip * (1 if on else -1) * min(1, k * 2)); V.append(tuple(p)); c = mixc(a, b, k ** .8) * (1.12 if on else .82); C.append(spot(c, t, k) if spot else c)
    for i in range(n):
        for j in range(rows): p = i * (rows + 1) + j; F.append((p, p + rows + 1, p + rows + 2, p + 1))
    return vc(mesh(nm, V, F, mat=M('#ffffff', 'satin')), C)
def tail(nm, at, h, l, c0, c1, fork=.5, root=.05, z=0, **k): return fin(nm, lambda t: (0, at, z + (t - .5) * 2 * root), lambda t: (0, at + l * (1 - fork + fork * abs(t * 2 - 1) ** 1.3), z + (t - .5) * 2 * h), c0, c1, rays=k.pop('rays', 9), **k)
def dorsal(nm, y0, y1, z0, z1, h, c0, c1, lean=.08, shape=lambda t: math.sin(min(1, t * 2.2) * 1.57) * (1 - t * .6), **k): return fin(nm, lambda t: (0, y0 + (y1 - y0) * t, z0 + (z1 - z0) * t), lambda t: (0, y0 + (y1 - y0) * t + lean * (.5 + t), z0 + (z1 - z0) * t + h * shape(t)), c0, c1, **k)
def pec(nm, x, y, z, l, w, c0, c1, drop=.4, **k):
    return [fin(nm + str(s), lambda t, s=s: (s * x, y + (t - .5) * w * .3, z + (t - .5) * w * .25), lambda t, s=s: (s * (x + l * .75), y + l * .5 + (t - .5) * w * .8, z - l * drop + (t - .5) * w), c0, c1, rays=5, rows=4, axis=(0, 0, 1), **k) for s in (-1, 1)]
def eyes(nm, x, y, z, r, iris='#f0b020', lid=None, tilt=0, look=(0, -.12), pup=.52, half=.0, out=.75):
    """big readable cartoon eyes; tilt > 0 grumpy, < 0 sad; half: how far the lid hangs"""
    L = []
    for s in (-1, 1):
        d = Vector((s * out, -.55, .1 + look[1] * 0)).normalized(); c = Vector((s * x, y, z)); L += [ball(f'{nm}w{s}', r, at=c, mat=M('#fbfaf4', 'gloss'), seg=18), ball(f'{nm}i{s}', r * .72, at=c + d * r * .36, mat=M(iris, 'gloss'), seg=16), ball(f'{nm}p{s}', r * pup, at=c + d * r * .62, mat=M('#0a0a12', 'gloss'), seg=14), ball(f'{nm}h{s}', r * .16, at=c + d * r * 1.05 + Vector((s * -.08, -.05, .3)) * r, mat=M('#ffffff', 'gloss'), seg=8)]
        if lid:
            V, F = [], []; n, m = 16, 7; q = (Euler((math.radians(38 - half * 70), math.radians(-s * tilt), 0)).to_matrix())
            for j in range(m + 1):
                e = j / m * math.pi / 2
                for i in range(n): a = i / n * math.tau; V.append(tuple(c + q @ (Vector((math.cos(a) * math.cos(e), math.sin(a) * math.cos(e), math.sin(e))) * r * 1.13)))
            for j in range(m):
                for i in range(n): F.append((j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i))
            L.append(mesh(f'{nm}l{s}', V, F, mat=M(lid, 'satin')))
    return L
def mouth(nm, y, z, w, lip, h=.35, dark='#4a1420', open_=.6): return [torus(nm + 'lip', w, w * .3, at=(0, y, z), rot=(90, 0, 0), mat=M(lip, 'gloss'), seg=22, seg2=8), ball(nm + 'in', w * .95, at=(0, y + w * .1, z), scale=(1, .5, 1), mat=M(dark, 'satin'), seg=14)] if h >= 1 else _flat(nm, y, z, w, lip, h, dark)
def _flat(nm, y, z, w, lip, h=.35, dark='#4a1420'):
    a, b = torus(nm + 'lip', w, w * .24, mat=M(lip, 'gloss'), seg=22, seg2=8), ball(nm + 'in', w * .98, scale=(1, 1, .35), mat=M(dark, 'satin'), seg=14)
    for o in (a, b): o.data.transform(Matrix.Diagonal((1, h, 1, 1))); o.data.transform(Matrix.Rotation(math.radians(78), 4, 'X')); o.location = (0, y, z)
    return [a, b]
def whisk(nm, pts, r, col): return [curve(f'{nm}{s}', [(s * x, y, z) for x, y, z in pts], r, r * .35, M(col, 'satin'), seg=6, res=3) for s in (-1, 1)]
def scales(u, a, base, dark, n=26, m=13):      # a soft scale pattern
    v = math.asin(max(-1, min(1, a))); row = v * m / 1.57; f = (u * n + (int(row + 99) % 2) * .5) % 1; g = (row + 99) % 1; d = math.hypot(f - .35, (g - .5) * .9); return mixc(base, dark, ss(.42, .62, d) * .5)

def sunny():
    o, b, g, bl = hx('#ff9a2a'), hx('#ffd24a'), hx('#2f8f8a'), hx('#1f5fc8')
    def P(u, a, s): c = mixc(b, o, ss(-.9, -.1, a)); c = mixc(c, g, ss(0, .75, a + (noise(u * 9, a * 2) - .5) * .7)); c = mixc(c, bl, ss(.52, .7, noise(u * 16, a * 6)) * ss(.5, .1, u) * .9); c = scales(u, a, c, hx('#145a5a')); return mixc(c, hx('#0a1a30'), ss(.05, .025, math.hypot((u - .34), (a - .18) * .13)))
    n = 'sunny'; return fuse([body(n, [(0, .05), (.12, .16), (.45, .31), (.8, .13), (1, .055)], [(0, -.02), (.12, -.13), (.45, -.28), (.8, -.11), (1, -.05)], [(0, .035), (.2, .1), (.45, .115), (.8, .045), (1, .014)], P), tail(n + 't', .38, .2, .22, '#ff9a2a', '#ffe07a', .35), dorsal(n + 'd', -.2, .28, .24, .11, .17, '#2f8f8a', '#ffb03a', rays=11), dorsal(n + 'a', .0, .27, -.255, -.12, -.14, '#ff8a2a', '#ffe07a', rays=7), *pec(n + 'p', .1, -.14, -.04, .19, .14, '#ffb03a', '#ffe89a'), *eyes(n, .083, -.33, .075, .062, '#ff5a2a', '#2f8f8a', -10, half=.1), *_flat(n + 'm', -.495, .0, .034, '#ffb06a', .5, '#5a1a20')], n)
def perch():
    g, y, d = hx('#7f9a2e'), hx('#f4e08a'), hx('#243c18')
    def P(u, a, s): c = mixc(y, g, ss(-.65, .25, a)); st = ss(.1, .45, math.sin(u * 40 + a * .6 + noise(u * 5, a) * 2)) * ss(-.62, -.1, a) * ss(.16, .26, u); return mixc(scales(u, a, c, d), d, st * .88)
    n = 'perch'; return fuse([body(n, [(0, .03), (.2, .13), (.38, .175), (.75, .09), (1, .045)], [(0, -.03), (.25, -.12), (.5, -.135), (.8, -.07), (1, -.04)], [(0, .04), (.25, .09), (.5, .09), (.8, .042), (1, .014)], P), tail(n + 't', .38, .16, .19, '#c84a20', '#ff8a3a', .45), dorsal(n + 'd', -.17, .1, .16, .125, .17, '#5a7a2a', '#d8c05a', rays=8, scal=.3), dorsal(n + 'e', .13, .29, .115, .075, .09, '#6a7a2a', '#d8a04a', rays=6), dorsal(n + 'a', .1, .26, -.115, -.07, -.1, '#d8401a', '#ff8a3a', rays=6), *pec(n + 'p', .083, -.13, -.05, .16, .11, '#ff7a2a', '#ffb05a'), *eyes(n, .072, -.35, .055, .052, '#f0c020', '#5a7a2a', 14, half=.25), *_flat(n + 'm', -.492, -.01, .04, '#d8c078', .4, '#4a1420')], n)
def trout():
    s_, bk, pk, sp = hx('#e8ecec'), hx('#5c7f86'), hx('#ff7a90'), hx('#20303a'); S = [(R_.random(), R_.uniform(-.1, 1), R_.uniform(.012, .02)) for _ in range(170)]
    def P(u, a, s):
        c = mixc(s_, bk, ss(.1, .85, a)); c = mixc(c, pk, math.exp(-((a - .08) / .24) ** 2) * ss(.1, .3, u) * .85)
        for x, y, r in S:
            if abs(x - u) < .03 and math.hypot(x - u, (y - a) * .13) < r * .72: return mixc(c, sp, .85)
        return c
    n = 'trout'; return fuse([body(n, [(0, .03), (.2, .095), (.45, .125), (.8, .07), (1, .045)], [(0, -.03), (.2, -.09), (.45, -.115), (.8, -.06), (1, -.04)], [(0, .035), (.25, .075), (.5, .08), (.8, .04), (1, .014)], P, nu=60, nv=34), tail(n + 't', .38, .155, .17, '#6a8a90', '#ffb0b0', .4), dorsal(n + 'd', -.06, .1, .125, .105, .12, '#5c7f86', '#ffc0b8', rays=7), dorsal(n + 'e', .25, .31, .075, .06, .05, '#5c7f86', '#ff9a90', rays=3), dorsal(n + 'a', .16, .27, -.075, -.055, -.09, '#c88a90', '#ffd0c8', rays=5), *pec(n + 'p', .07, -.18, -.055, .14, .09, '#ff9aa0', '#ffd8d0'), *eyes(n, .062, -.38, .042, .046, '#e8b84a', '#5c7f86', -14, half=.05), *_flat(n + 'm', -.493, -.012, .036, '#ffb8b0', .4)], n)
def bass():
    g, w, d = hx('#5a9a3e'), hx('#f0efc8'), hx('#1f4020')
    def P(u, a, s): c = mixc(w, g, ss(-.45, .15, a)); c = mixc(c, d, ss(.4, 1, a) * .8); return mixc(scales(u, a, c, d), d, ss(.42, .6, noise(u * 13, a * 2.6) * math.exp(-((a - .12) / .3) ** 2)) * .95 * ss(.2, .3, u))
    n = 'bass'; return fuse([body(n, [(0, .06), (.15, .12), (.4, .185), (.78, .1), (1, .05)], [(0, -.09), (.15, -.15), (.4, -.165), (.78, -.08), (1, -.045)], [(0, .07), (.2, .115), (.42, .115), (.8, .05), (1, .016)], P), tail(n + 't', .38, .175, .19, '#3f6a2a', '#a8b85a', .3), dorsal(n + 'd', -.12, .08, .175, .145, .13, '#3f6a2a', '#b0b86a', rays=8, scal=.3), dorsal(n + 'e', .1, .28, .14, .085, .13, '#3f6a2a', '#a8b85a', rays=6), dorsal(n + 'a', .12, .27, -.12, -.07, -.11, '#6a8a3a', '#c8cc7a', rays=6), *pec(n + 'p', .11, -.13, -.06, .17, .12, '#7a9a4a', '#c8d08a'), *eyes(n, .098, -.33, .085, .054, '#f0a020', '#3f6a2a', 10, half=.35), *mouth(n + 'm', -.49, -.025, .078, '#e0dca0', 1)], n)
def pike():
    g, w = hx('#4f7a4a'), hx('#e8e6b8')
    def P(u, a, s): c = mixc(w, g, ss(-.6, 0, a)); c = mixc(c, hx('#22402a'), ss(.4, 1, a) * .8); return mixc(c, hx('#e0dc8a'), ss(.56, .64, noise(u * 34, a * 7 + 5)) * ss(-.6, -.2, a) * ss(.85, .4, a) * ss(.22, .3, u) * .9)
    n = 'pike'; T = [cyl(f'{n}z{i}{s}', .0075, .026, at=(s * (.021 + i * .0075), -.485 + i * .03, .012), rot=(0, 0, 0), mat=M('#fffbe8', 'gloss'), seg=6, r2=.001) for i in range(5) for s in (-1, 1)]
    return fuse([body(n, [(0, .014), (.13, .03), (.26, .075), (.5, .095), (.85, .06), (1, .04)], [(0, -.03), (.13, -.05), (.26, -.08), (.5, -.09), (.85, -.055), (1, -.035)], [(0, .032), (.13, .04), (.28, .062), (.5, .068), (.85, .035), (1, .014)], P, nu=64), tail(n + 't', .38, .14, .17, '#8a4a20', '#e08a3a', .55), dorsal(n + 'd', .17, .31, .085, .06, .12, '#8a4a20', '#e09a4a', rays=6), dorsal(n + 'a', .19, .31, -.075, -.05, -.11, '#8a4a20', '#e09a4a', rays=5), *pec(n + 'p', .058, -.2, -.05, .12, .08, '#a0602a', '#e8a85a'), *eyes(n, .046, -.31, .066, .037, '#ffd83a', '#2f5236', 24, half=.4, pup=.42), ball(n + 'j', .036, at=(0, -.43, -.045), scale=(1, 2.6, .5), mat=M('#c8c890', 'gloss')), ball(n + 'k', .03, at=(0, -.44, -.012), scale=(1.12, 2.5, .3), mat=M('#4a1420', 'satin')), *T], n)
def carp():
    g, l, w = hx('#ff8a10'), hx('#ffd23a'), hx('#fff2d0')
    def P(u, a, s): c = mixc(w, l, ss(-.95, -.4, a)); c = mixc(c, g, ss(-.3, .6, a)); c = scales(u, a, c, hx('#b03a00'), 20, 9); return mixc(c, hx('#fffaf0'), ss(.6, .68, noise(u * 5 + 9, a * 1.6)) * .95)
    n = 'carp'; return fuse([body(n, [(0, .03), (.15, .12), (.4, .235), (.78, .11), (1, .06)], [(0, -.045), (.15, -.13), (.4, -.195), (.78, -.09), (1, -.05)], [(0, .05), (.2, .125), (.42, .145), (.8, .06), (1, .018)], P), fin(n + 't', lambda t: (0, .38, (t - .5) * .11), lambda t: (0, .38 + .36 * (.55 + .45 * abs(t * 2 - 1)), (t - .5) * .62 - .05), '#ff8a10', '#ffe9a0', rays=11, scal=.16), dorsal(n + 'd', -.12, .24, .235, .12, .19, '#ff7a10', '#ffe08a', rays=11), dorsal(n + 'a', .12, .27, -.14, -.075, -.17, '#ff8a10', '#ffe9a0', rays=6), *pec(n + 'p', .13, -.17, -.08, .22, .15, '#ff9a20', '#fff0b0'), *eyes(n, .108, -.34, .055, .05, '#7a3a10', '#ff9a20', -18, half=.35), *mouth(n + 'm', -.495, -.02, .036, '#ffc890', 1), *whisk(n + 'w', [(.035, -.48, -.04), (.08, -.52, -.09), (.1, -.5, -.16)], .009, '#ffb050')], n)
def cat():
    g, w = hx('#6a6480'), hx('#ece4e0')
    def P(u, a, s): c = mixc(w, g, ss(-.55, .05, a)); return mixc(c, hx('#38344c'), max(ss(.35, 1, a) * .7, ss(.6, .7, noise(u * 12, a * 3)) * ss(-.2, .1, a) * .7))
    n = 'catfish'; return fuse([body(n, [(0, .03), (.12, .09), (.3, .125), (.7, .085), (1, .05)], [(0, -.06), (.12, -.11), (.35, -.14), (.7, -.09), (1, -.045)], [(0, .1), (.12, .16), (.3, .14), (.7, .06), (1, .016)], P), tail(n + 't', .38, .16, .17, '#504a68', '#a89ab8', .25), dorsal(n + 'd', -.1, .02, .12, .115, .17, '#504a68', '#a89ab8', rays=5, scal=.25), dorsal(n + 'a', .05, .34, -.11, -.055, -.09, '#6a6480', '#b8a8c0', rays=11), *pec(n + 'p', .125, -.16, -.07, .19, .13, '#504a68', '#b0a0c0'), *eyes(n, .115, -.375, .06, .04, '#e8d060', '#504a68', -6, half=.55), *_flat(n + 'm', -.488, -.02, .085, '#d8b0b0', .3), *whisk(n + 'w', [(.09, -.47, 0), (.2, -.56, .03), (.33, -.5, -.02), (.4, -.38, -.1)], .013, '#38344c'), *whisk(n + 'v', [(.05, -.47, -.07), (.09, -.53, -.15), (.14, -.48, -.22)], .009, '#c8b8c0')], n)
def puffer():
    y, w = hx('#ffd02a'), hx('#fffbe8')
    def P(u, a, s): c = mixc(w, y, ss(-.35, .1, a)); c = mixc(c, hx('#ff9a1a'), ss(.4, 1, a) * .6); return mixc(c, hx('#7a4a10'), ss(.62, .68, noise(u * 11 + 3, a * 3.4 + s)) * ss(0, .3, a) * .85)
    n = 'puffer'; top, bot, wid = [(0, .05), (.15, .2), (.42, .29), (.78, .13), (1, .05)], [(0, -.04), (.15, -.2), (.42, -.31), (.78, -.12), (1, -.045)], [(0, .06), (.18, .22), (.42, .28), (.78, .1), (1, .02)]; S = []
    for i in range(10):
        for j in range(16):
            u = .16 + i * .065; a = (j + (i % 2) * .5) / 16 * math.tau; h0 = (pw(top, u) - pw(bot, u)) / 2; mid = (pw(top, u) + pw(bot, u)) / 2; p = Vector((pw(wid, u) * math.cos(a), -.5 + u * .9, mid + h0 * math.sin(a))); d = Vector((math.cos(a) / pw(wid, u), 0, math.sin(a) / h0)); d.y = -(.42 - u) * 6; d.normalize()
            if u < .3 and abs(math.sin(a)) < .55: continue
            c = cyl(f'{n}s{i}_{j}', .013, .06, mat=M('#fff0b0', 'satin'), seg=5, r2=.001); c.rotation_mode = 'QUATERNION'; c.rotation_quaternion = Vector((0, 0, 1)).rotation_difference(d); c.location = p + d * .024; S.append(c)
    return fuse([body(n, top, bot, wid, P), tail(n + 't', .37, .1, .16, '#ffa01a', '#ffe88a', .15, root=.04), dorsal(n + 'd', .1, .26, .19, .1, .12, '#ffa01a', '#ffe88a', rays=5), *pec(n + 'p', .25, -.1, 0, .17, .15, '#ffb02a', '#fff0a0'), *eyes(n, .15, -.36, .12, .078, '#2fb8a8', '#ffb82a', -16, half=.1, pup=.46, out=.6), *mouth(n + 'm', -.5, .0, .034, '#ff9a7a', 1), *S], n, dist=.1)
def eel():
    b, t, yl = hx('#1f2f6a'), hx('#3f6ad8'), hx('#ffe83a')
    def P(u, a, s): c = mixc(hx('#8ab8f0'), b, ss(-.7, 0, a)); c = mixc(c, t, ss(.5, 1, a) * .5); z = abs(((u * 7 + (0 if s > 0 else .0)) % 1) - .5) * 1.4 - .35; return mixc(c, yl, ss(.13, .06, abs(a - .05 - z)) * ss(.16, .24, u) * ss(.98, .9, u))
    n = 'eel'; o = [body(n, [(0, .025), (.08, .055), (.2, .055), (.8, .04), (1, .006)], [(0, -.025), (.08, -.05), (.2, -.055), (.8, -.04), (1, -.006)], [(0, .03), (.08, .05), (.2, .048), (.8, .03), (1, .004)], P, nu=110, nv=26), fin(n + 'd', lambda t: (0, -.28 + t * .68, .05 - t * .03), lambda t: (0, -.25 + t * .72, .11 - t * .06), '#2f4aa8', '#ffe83a', rays=26, rows=2, scal=.35), fin(n + 'a', lambda t: (0, -.1 + t * .5, -.05 + t * .035), lambda t: (0, -.07 + t * .54, -.1 + t * .06), '#2f4aa8', '#8ae0ff', rays=20, rows=2, scal=.35), *pec(n + 'p', .042, -.32, -.01, .07, .05, '#3f6ad8', '#ffe83a'), *eyes(n, .037, -.435, .035, .026, '#ffe83a', '#1f2f6a', 18, half=.2), *_flat(n + 'm', -.494, -.008, .026, '#8ab8f0', .4)]; return fuse(o, n, dist=.08)
def boot():
    n = 'boot'; m = M('#8a4a24', 'satin'); d = M('#5a2c14', 'satin'); V, F = [], []; N = 26
    path = [((0, .16, .38), .125, .0), ((0, .165, .28), .12, .0), ((0, .165, .1), .115, 0), ((0, .14, -.03), .125, .25), ((0, .04, -.12), .125, .75), ((0, -.1, -.15), .118, 1), ((0, -.23, -.165), .115, 1), ((0, -.33, -.18), .085, 1), ((0, -.37, -.19), .03, 1)]
    C = []
    for k in range(33):
        u = k / 32 * (len(path) - 1); i = min(len(path) - 2, int(u)); f = u - i; f = f * f * (3 - 2 * f); p = Vector(path[i][0]).lerp(Vector(path[i + 1][0]), f); r = path[i][1] * (1 - f) + path[i + 1][1] * f; a = (path[i][2] * (1 - f) + path[i + 1][2] * f) * math.pi / 2
        for j in range(N): t = j / N * math.tau; x, y = math.cos(t) * r, math.sin(t) * r * 1.05; V.append((p.x + x, p.y + y * math.cos(a), p.z + y * math.sin(a))); C.append(mixc(hx('#8a4a24'), hx('#c07a40'), noise(k * .4, j * .5)) * (.8 + .3 * noise(k * 1.3, j * 1.1)))
    F = [(k * N + j, k * N + (j + 1) % N, (k + 1) * N + (j + 1) % N, (k + 1) * N + j) for k in range(32) for j in range(N)]; b = vc(mesh(n + 'b', V, F, mat=M('#ffffff', 'satin')), C)
    sole = extrude(n + 's', [(math.cos(t) * (.115 + .01 * math.cos(t * 2)), math.sin(t) * .32 - .07) for t in [i / 28 * math.tau for i in range(28)]], .05, at=(0, 0, -.3), mat=M('#2f2420'), bevel=.012); heel = box(n + 'h', (.2, .16, .07), at=(0, .16, -.31), mat=M('#2f2420'), bevel=.015)
    lace = [curve(n + f'l{i}', [(-.07, -.0 - i * .045 + .06, -.005 - i * .035), (0, -.03 - i * .045 + .06, .02 - i * .035), (.07, -.0 - i * .045 + .06, -.005 - i * .035)], .011, m=M('#f0e0b8')) for i in range(4)]; cuff = torus(n + 'c', .123, .018, at=(0, .16, .38), mat=d); dark = cyl(n + 'k', .118, .01, at=(0, .16, .36), mat=M('#1a0e08'))
    crab = [ball(n + 'toe', .082, at=(0, -.325, -.178), scale=(1.05, .75, .95), mat=M('#a05a30', 'satin')), ball(n + 'cr', .085, at=(0, .15, .4), scale=(1.15, .8, .75), mat=M('#ff5a3a', 'gloss'))]
    for s in (-1, 1): crab += [cyl(n + f'e{s}', .009, .07, at=(s * .04, .12, .47), mat=M('#ff7a4a')), ball(n + f'f{s}', .026, at=(s * .04, .115, .515), mat=M('#ffffff', 'gloss'), seg=14), ball(n + f'g{s}', .014, at=(s * .04, .095, .518), mat=M('#0a0a12', 'gloss'), seg=10), ball(n + f'c1{s}', .045, at=(s * .15, .09, .45), scale=(1, .6, 1.2), mat=M('#ff5a3a', 'gloss'), seg=14), cyl(n + f'c2{s}', .02, .08, at=(s * .165, .09, .51), rot=(0, s * 20, 0), mat=M('#ff6a48', 'gloss'), r2=.004, seg=10), curve(n + f'c3{s}', [(s * .08, .14, .39), (s * .14, .12, .4), (s * .15, .09, .44)], .015, m=M('#ff6a48'))]
    return fuse([b, sole, heel, cuff, dark, *lace, *crab], n, dist=.2)
def moon():
    d, i_, gl = hx('#141c54'), hx('#3a4ac0'), hx('#9af4ff')
    def P(u, a, s): c = mixc(hx('#c8d4ff'), i_, ss(-.8, -.1, a)); c = mixc(c, d, ss(.0, .8, a)); c = scales(u, a, c, hx('#0a1034'), 17, 7); st = ss(.72, .78, noise(u * 21 + 2, a * 5 + s * 1.5)); return mixc(c, gl, max(st, ss(.05, .02, abs(a - .22 - math.sin(u * 19) * .1)) * ss(.24, .3, u)) * 1.0)
    n = 'moon'; g1, g2 = '#2f3fb0', '#a8f4ff'; return fuse([body(n, [(0, .05), (.12, .14), (.35, .215), (.75, .12), (1, .06)], [(0, -.06), (.12, -.15), (.35, -.19), (.75, -.1), (1, -.05)], [(0, .08), (.16, .15), (.38, .16), (.78, .065), (1, .018)], P, nu=60, nv=36), fin(n + 't', lambda t: (0, .37, (t - .5) * .11), lambda t: (0, .37 + .42 * (.45 + .55 * abs(t * 2 - 1)), (t - .5) * .74), g1, g2, rays=13, scal=.2), dorsal(n + 'd', -.2, .27, .2, .12, .26, g1, g2, rays=13, scal=.25), dorsal(n + 'a', .08, .27, -.15, -.09, -.2, g1, g2, rays=6), *pec(n + 'p', .145, -.18, -.08, .27, .19, g1, g2), *eyes(n, .125, -.345, .075, .05, '#ffe27a', '#26348c', 6, half=.42), *mouth(n + 'm', -.49, -.02, .055, '#8a9ae8', 1), *whisk(n + 'w', [(.05, -.49, 0), (.13, -.6, -.05), (.18, -.55, -.2), (.16, -.42, -.33)], .015, '#f0f4ff'), *whisk(n + 'v', [(.03, -.48, -.07), (.06, -.55, -.17), (.05, -.5, -.3)], .014, '#f0f4ff'), curve(n + 'g', [(0, -.47, -.08), (0, -.52, -.2), (0, -.45, -.34)], .018, .004, M('#ffffff', 'satin')), torus(n + 'cr', .05, .012, at=(0, -.24, .235), rot=(-18, 0, 0), mat=M('#ffcf3a', 'metal')), *[cyl(n + f'cs{k}', .016, .05, at=(math.cos(k * math.tau / 5) * .05, -.24 + math.sin(k * math.tau / 5) * .05, .265), rot=(-18, 0, 0), mat=M('#ffcf3a', 'metal'), r2=.002, seg=6) for k in range(5)]], n)
FISH = [sunny, perch, trout, bass, pike, carp, cat, puffer, eel, boot, moon]

# ---------- people of the lake ----------
def props():
    P = []; F1, F2, F3 = M('#e88a3a'), M('#fff0dc'), M('#c8642a')
    # the cat (sits looking along −y)
    b = lathe('cb', [(0, 0), (.15, .0), (.185, .06), (.18, .15), (.135, .27), (.095, .36), (.07, .4), (0, .41)], mat=F1, seg=28); b.data.transform(Matrix.Diagonal((1, 1.15, 1, 1)))
    st = [torus(f'cs{i}', .165 - i * .022, .014, at=(0, .025, .16 + i * .06), mat=F3, seg=28, seg2=6) for i in range(3)]
    P.append(melt([b, *st, ball('cw', .1, at=(0, -.09, .22), scale=(.8, .75, 1.35), mat=F2), *[ball(f'cl{s}', .07, at=(s * .125, -.05, .06), scale=(.8, 1.5, .9), mat=F1) for s in (-1, 1)], *[cyl(f'cf{s}', .034, .24, at=(s * .055, -.16, .12), rot=(6, 0, 0), mat=F1, r2=.03, bevel=.01) for s in (-1, 1)], *[ball(f'cp{s}', .045, at=(s * .055, -.19, .025), scale=(1, 1.3, .6), mat=F2) for s in (-1, 1)], torus('cc', .088, .016, at=(0, -.01, .375), mat=M('#2f7fe8', 'satin')), ball('cbell', .026, at=(0, -.1, .36), mat=M('#ffd23a', 'metal'))], 'cat_body', dist=.2))
    h = ball('ch', .135, at=(0, 0, .1), scale=(1.12, .95, .92), mat=F1, seg=28); L = [h, ball('cm1', .05, at=(-.032, -.115, .065), scale=(1, .7, .8), mat=F2, seg=16), ball('cm2', .05, at=(.032, -.115, .065), scale=(1, .7, .8), mat=F2, seg=16), ball('cch', .04, at=(0, -.105, .03), scale=(1, .8, .6), mat=F2, seg=14), ball('cn', .016, at=(0, -.153, .088), scale=(1.3, .7, .8), mat=M('#ff7a8a', 'gloss'), seg=12)]
    for s in (-1, 1): e = cyl(f'ce{s}', .055, .1, at=(s * .085, .01, .235), rot=(-6, s * 20, 0), mat=F1, seg=4, r2=.006, bevel=.012); e2 = cyl(f'cei{s}', .036, .075, at=(s * .083, -.018, .23), rot=(-2, s * 20, 0), mat=M('#ffb0a8'), seg=4, r2=.004); L += [e, e2]; L += [curve(f'cwh{s}{k}', [(s * .05, -.135, .07 + k * .012), (s * .12, -.14, .075 + k * .03), (s * .18, -.12, .07 + k * .045)], .0022, m=M('#ffffff'), seg=4, res=2) for k in (-1, 0, 1)]
    L += [ball(f'cst{k}', .03, at=(k * .04, -.045, .218), scale=(.35, 1.5, .4), mat=F3, seg=10) for k in (-1, 0, 1)]
    hd = melt(L, 'cat_head', dist=.12, origin=(0, 0, 0)); hd.location = (0, -.02, .39); P.append(hd)
    E = []
    for s in (-1, 1): c = Vector((s * .058, -.105, .125)); E += [ball(f'ew{s}', .036, at=c, scale=(1, .55, 1.1), mat=M('#ffe27a', 'gloss'), seg=16), ball(f'ep{s}', .024, at=c + Vector((s * .003, -.013, 0)), scale=(.75, .5, 1.15), mat=M('#0a0a12', 'gloss'), seg=14), ball(f'eh{s}', .008, at=c + Vector((.008, -.028, .013)), mat=M('#ffffff', 'gloss'), seg=8)]
    ey = melt(E, 'cat_eyes', strength=.1, origin=(0, -.105, .125)); ey.location = (0, -.125, .515); P.append(ey)
    P.append(melt([curve('ct', [(0, 0, 0), (.1, .06, .01), (.2, .02, .03), (.24, -.08, .09), (.2, -.12, .17)], .03, .022, F1, seg=12, res=6), ball('ctt', .034, at=(.2, -.12, .185), mat=F2, seg=14)], 'cat_tail', dist=.1)); P[-1].location = (0, .16, .05)
    # rod grip with reel; the crank turns on its own
    cork = lathe('gc', [(0, -.2), (.016, -.2), (.019, -.18), (.017, -.1), (.0155, 0), (.018, .1), (.013, .16), (0, .16)], rot=(90, 0, 0), mat=M('#d8a870', 'matte')); bl = M('#1a1c26', 'gloss'); gm = M('#d8b050', 'metal'); sm = M('#c8ccd8', 'metal'); rd = M('#c8302a', 'gloss')
    P.append(melt([cork, cyl('gb', .021, .03, at=(0, .205, 0), rot=(90, 0, 0), mat=bl, bevel=.006), cyl('gr', .0165, .012, at=(0, -.165, 0), rot=(90, 0, 0), mat=gm), cyl('gst', .0185, .09, at=(0, -.03, 0), rot=(90, 0, 0), mat=bl, bevel=.004), box('gf', (.014, .07, .012), at=(0, -.03, -.022), mat=sm, bevel=.004), box('gn', (.012, .02, .04), at=(0, -.03, -.045), mat=sm, bevel=.004), ball('gh', .034, at=(0, -.02, -.078), scale=(.85, 1.1, .95), mat=rd), cyl('gs', .031, .035, at=(0, -.075, -.078), rot=(90, 0, 0), mat=M('#f4f0e0', 'satin'), bevel=.003), *[torus(f'gsr{k}', .031, .0045, at=(0, -.058 - k * .034, -.078), rot=(90, 0, 0), mat=gm, seg=28, seg2=8) for k in (0, 1)], torus('gbail', .04, .0028, at=(0, -.072, -.078), rot=(20, 0, 0), mat=sm, seg=28, seg2=6)], 'grip', dist=.08))
    P.append(melt([cyl('k1', .008, .03, at=(.015, 0, 0), rot=(0, 90, 0), mat=sm, seg=14), box('k2', (.008, .012, .065), at=(.03, 0, .026), mat=sm, bevel=.003), cyl('k3', .012, .034, at=(.05, 0, .055), rot=(0, 90, 0), mat=bl, bevel=.004, seg=16)], 'crank', dist=.05)); P[-1].location = (.028, -.02, -.078)
    P.append(melt([lathe('b1', [(0, -.075), (.02, -.07), (.05, -.03), (.06, 0)], mat=M('#fbf6ea', 'gloss'), seg=26), lathe('b2', [(.06, 0), (.05, .035), (.022, .07), (.012, .085), (0, .086)], mat=M('#f0281e', 'gloss'), seg=26), torus('b3', .06, .006, mat=M('#1a1c26', 'gloss'), seg=26, seg2=8), cyl('b4', .006, .09, at=(0, 0, .12), mat=M('#ffd23a', 'gloss'), seg=10), ball('b5', .012, at=(0, 0, .168), mat=M('#ffd23a', 'gloss'), seg=10)], 'bobber', strength=.2))
    # dock: planks, posts with rope, lantern, bucket, tackle box
    D = []
    for i in range(13): D.append(box(f'd{i}', (2.5 + R_.uniform(-.09, .09), .27, .06), at=(R_.uniform(-.03, .03), -1.6 + i * .29, .0), rot=(R_.uniform(-.8, .8), 0, R_.uniform(-1.2, 1.2)), mat=M(['#a9784a', '#946638', '#b98a5a', '#87592f'][R_.randrange(4)]), bevel=.014))
    for x in (-.95, .95): D.append(box(f'dr{x}', (.12, 3.8, .14), at=(x, .1, -.1), mat=M('#6a4526'), bevel=.02))
    for x in (-1.2, 1.2):
        for y in (-1.55, .3): hh = .62 if y < 0 else .4; D += [cyl(f'dp{x}{y}', .085, 1.9 + hh, at=(x, y, hh / 2 - .95), mat=M('#7a5230'), bevel=.025, seg=16), *[torus(f'dq{x}{y}{k}', .092, .017, at=(x, y, hh * .55 + k * .032), rot=(3, 2, 0), mat=M('#e8d8b0'), seg=20, seg2=8) for k in range(3)]]
    P.append(melt(D, 'dock', dist=.5))
    z0 = .92; ln = [curve('l0', [(1.2, -1.55, .55), (1.2, -1.55, 1.25), (1.12, -1.62, 1.42), (.98, -1.72, 1.4)], .022, m=M('#3a3038', 'satin')), cyl('l1', .08, .03, at=(.98, -1.72, 1.3), mat=M('#3a3038', 'satin'), r2=.03, bevel=.006), cyl('l2', .07, .025, at=(.98, -1.72, 1.09), mat=M('#3a3038', 'satin'), bevel=.006), *[cyl(f'l3{k}', .006, .2, at=(.98 + .062 * math.cos(k * 1.571 + .78), -1.72 + .062 * math.sin(k * 1.571 + .78), 1.19), mat=M('#3a3038'), seg=6) for k in range(4)]]; P.append(melt(ln, 'lantern'))
    g = ball('lamp', .05, at=(.98, -1.72, 1.19), scale=(1, 1, 1.4), mat=mat('lampglow', '#ffcf80', emit=1), seg=16); P.append(g)
    P.append(melt([lathe('bu1', [(0, 0), (.11, 0), (.145, .24), (.152, .245), (.138, .24), (.105, .02), (0, .02)], mat=M('#8fa8b8', 'metal')), torus('bu2', .147, .008, at=(0, 0, .24), mat=M('#c8d0d8', 'metal')), curve('bu3', [(-.147, 0, .23), (-.1, -.12, .27), (.1, -.12, .27), (.147, 0, .23)], .005, m=M('#c8d0d8', 'metal')), cyl('bu4', .128, .01, at=(0, 0, .19), mat=M('#3f8aa8', 'gloss')), box('tb1', (.34, .2, .13), at=(.36, .05, .065), mat=M('#c8302a', 'gloss'), bevel=.02), box('tb2', (.35, .21, .05), at=(.36, .05, .155), mat=M('#e8483a', 'gloss'), bevel=.02), box('tb3', (.05, .02, .05), at=(.36, -.06, .13), mat=M('#ffd23a', 'metal'), bevel=.006), curve('tb4', [(.28, .05, .175), (.3, .05, .21), (.42, .05, .21), (.44, .05, .175)], .009, m=M('#1a1c26', 'satin'))], 'bucket'))
    # cabin on the far shore
    W, wd, rf = [], ['#9a6a3e', '#a87848', '#8a5c34'], M('#a8382e')
    for i in range(9): z = .35 + i * .3; W += [cyl(f'w{i}a', .16, 5.4, at=(0, -1.8, z), rot=(0, 90, 0), mat=M(wd[i % 3]), seg=12), cyl(f'w{i}b', .16, 5.4, at=(0, 1.8, z), rot=(0, 90, 0), mat=M(wd[i % 3]), seg=8), *[cyl(f'w{i}c{s}', .16, 4, at=(s * 2.45, 0, z + .12), rot=(90, 0, 0), mat=M(wd[(i + 1) % 3]), seg=10) for s in (-1, 1)]]
    W.append(extrude('gab', [(-1.8, 0), (1.8, 0), (0, 1.75)], 5.0, at=(-2.5, 0, 2.95), rot=(90, 0, 90), mat=M('#a87848')))
    for s in (-1, 1):
        for r in range(6): t = r / 5.5; W.append(box(f'rf{s}{r}', (6.3, .5, .08), at=(0, s * (2.25 - t * 2.1), 2.75 + t * 2.03), rot=(-s * 40, 0, 0), mat=M(['#a8382e', '#b8443a', '#98302a'][r % 3]), bevel=.02))
    W += [box('por', (5.6, 1.6, .16), at=(0, -2.7, .2), mat=M('#8a5c34'), bevel=.02), box('por2', (6, 1.9, .1), at=(0, -2.75, 2.75), rot=(12, 0, 0), mat=M('#98302a'), bevel=.02), *[cyl(f'pp{x}', .08, 2.4, at=(x, -3.35, 1.45), mat=M('#7a4c28'), seg=10) for x in (-2.6, -.8, .8, 2.6)], box('chim', (.7, .7, 2.4), at=(1.6, .5, 4.4), mat=M('#9a948c'), bevel=.05), box('chim2', (.85, .85, .16), at=(1.6, .5, 5.6), mat=M('#7a746c'), bevel=.03), box('dr', (.95, .1, 1.95), at=(0, -1.98, 1.25), mat=M('#3a6a5a', 'satin'), bevel=.02), ball('kn', .05, at=(.34, -2.05, 1.25), mat=M('#ffd23a', 'metal'), seg=10)]
    gl = []
    for x in (-1.65, 1.65): W += [box(f'wf{x}', (1.15, .12, 1.05), at=(x, -1.96, 1.6), mat=M('#f4ead0'), bevel=.02), box(f'wb{x}', (.05, .06, .85), at=(x, -2.06, 1.6), mat=M('#f4ead0')), box(f'wc{x}', (.95, .06, .05), at=(x, -2.06, 1.6), mat=M('#f4ead0'))]; gl.append(box(f'gl{x}', (.95, .1, .85), at=(x, -1.99, 1.6), mat=M('#ffd890')))
    P.append(melt(W, 'cabin', dist=1)); wm = mat('winglow', '#ffc060', emit=1)
    for o in gl: o.data.materials.clear(); o.data.materials.append(wm)
    P.append(join(gl, 'windows'))
    # rowing boat
    def hull(u, v, k=1): y = -1.35 + u * 2.7; w = (1 - abs(u * 2 - 1) ** 2.6) * .55 * k + .02; a = (v - .5) * math.pi; d = .42 * (1 - abs(u * 2 - 1) ** 4 * .4); return (w * math.sin(a), y, .42 - d * math.cos(a) * (1 if k == 1 else .86) + abs(u * 2 - 1) ** 3 * .16)
    B = [grid('h1', lambda u, v: hull(u, v), 24, 12, M('#2f8f9a', 'satin')), grid('h2', lambda u, v: hull(u, v, .92), 24, 12, M('#d8a868'))]
    for s in (0, 1): B.append(curve(f'rim{s}', [tuple(Vector(hull(k / 8, s)) + Vector((0, 0, .01))) for k in range(9)], .035, m=M('#fff4e0', 'satin'), seg=8))
    B += [box(f'seat{y}', (.95, .24, .05), at=(0, y, .3), mat=M('#b88048'), bevel=.012) for y in (-.5, .4)] + [curve(f'oar{s}', [(s * .3, .1, .42), (s * .75, .5, .46), (s * 1.15, .85, .2)], .02, m=M('#e8c890'), seg=8) for s in (-1, 1)] + [ball(f'ob{s}', .11, at=(s * 1.22, .92, .12), scale=(.35, 1, 1.3), mat=M('#ff6a4a', 'satin'), seg=12) for s in (-1, 1)]
    P.append(melt(B, 'boat', dist=.4))
    # duck, frog on a lily pad
    P.append(melt([ball('k1', .14, at=(0, .02, .08), scale=(.85, 1.35, .72), mat=M('#fff6e4', 'satin')), ball('k2', .08, at=(0, -.15, .24), mat=M('#2f8a5a', 'gloss')), cyl('k3', .05, .12, at=(0, -.125, .17), rot=(-15, 0, 0), mat=M('#2f8a5a', 'gloss'), seg=14), torus('k4', .052, .011, at=(0, -.118, .15), rot=(-15, 0, 0), mat=M('#ffffff'), seg=16, seg2=6), ball('k5', .045, at=(0, -.235, .23), scale=(.9, 1.3, .4), mat=M('#ff9a1a', 'gloss')), *[ball(f'k6{s}', .013, at=(s * .045, -.205, .265), mat=M('#0a0a12', 'gloss'), seg=8) for s in (-1, 1)], *[ball(f'k7{s}', .1, at=(s * .1, .04, .11), scale=(.35, 1.3, .7), mat=M('#c8a878')) for s in (-1, 1)], cyl('k8', .05, .13, at=(0, .22, .15), rot=(-60, 0, 0), mat=M('#4a5a6a'), r2=.01, seg=10)], 'duck', dist=.15))
    pad = [(0, 0)] + [(math.cos(a) * .34, math.sin(a) * .34) for a in [.35 + i / 26 * (math.tau - .7) for i in range(27)]]
    P.append(melt([extrude('p1', pad, .014, mat=M('#4f9a3a', 'satin')), extrude('p2', [(x * .9 + .01, y * .9) for x, y in pad], .003, at=(0, 0, .0145), mat=M('#7ab84a', 'satin'))], 'lily'))
    P.append(melt([*[ball(f'q{i}', .07, at=(math.cos(i * math.tau / 8) * .05, math.sin(i * math.tau / 8) * .05, .05), scale=(.45, 1, .35), rot=(35, 0, math.degrees(i * math.tau / 8) - 90), mat=M('#ffb0d0' if i % 2 else '#ffd8e8', 'satin'), seg=12) for i in range(8)], ball('qc', .03, at=(0, 0, .06), mat=M('#ffd23a'), seg=10)], 'flower', strength=.4, dist=.05))
    P.append(melt([ball('f1', .1, at=(0, 0, .075), scale=(1, 1.1, .75), mat=M('#5fc83a', 'gloss')), ball('f2', .075, at=(0, -.07, .07), scale=(1.1, .7, .5), mat=M('#e8f8b0', 'gloss')), *[ball(f'f3{s}', .034, at=(s * .05, -.05, .145), mat=M('#5fc83a', 'gloss'), seg=14) for s in (-1, 1)], *[ball(f'f4{s}', .026, at=(s * .055, -.066, .15), mat=M('#fff6d0', 'gloss'), seg=12) for s in (-1, 1)], *[ball(f'f5{s}', .015, at=(s * .059, -.084, .152), scale=(1.4, .6, 1), mat=M('#0a0a12', 'gloss'), seg=10) for s in (-1, 1)], *[ball(f'f6{s}', .055, at=(s * .1, .04, .04), scale=(.6, 1.3, .7), mat=M('#4fb02f', 'gloss'), seg=14) for s in (-1, 1)], *[ball(f'f7{s}', .03, at=(s * .075, -.09, .015), scale=(1, 1.3, .4), mat=M('#4fb02f', 'gloss'), seg=10) for s in (-1, 1)]], 'frog', strength=.5, dist=.1))
    return P

out = sys.argv[1] if len(sys.argv) > 1 else None; only = sys.argv[2:] ; files = []
if not only or 'fish' in only:
    fresh(); Os = []
    for f in FISH: Os.append(f())
    print('tris', {o.name: sum(len(p.vertices) - 2 for p in o.data.polygons) for o in Os}); slim(export('fishing/fish.glb', Os))
    if out:
        for i, o in enumerate(Os): o.location = ((i % 4) * 1.15 - 1.7, 0, -(i // 4) * .85 + .9); o.rotation_euler = (0, 0, math.radians(-62))
        preview(out + '/fish.png', eye=(0, -6, .3), look=(0, 0, .05), size=(1300, 900), samples=12)
if not only or 'props' in only:
    fresh(); P = props(); print('tris', {o.name: sum(len(p.vertices) - 2 for p in o.data.polygons) for o in P}); slim(export('fishing/props.glb', P))
    if out:
        at = {'cabin': (6, 9, -.5), 'windows': (6, 9, -.5), 'boat': (3.4, 2, 0), 'bucket': (-.7, -.9, .03), 'grip': (0, -2.6, 1), 'crank': (.028, -2.62, .92), 'bobber': (.3, -2.6, 1), 'duck': (-1.6, -1.5, .3), 'lily': (-1.9, -2.3, .2), 'frog': (-1.9, -2.3, .22), 'flower': (-2.3, -2, .3)}
        for o in P:
            if o.name in at: o.location = at[o.name]
            elif o.name.startswith('cat'): o.location += Vector((.45, -1.1, .03))
        preview(out + '/props.png', eye=(-.6, -7, 2.4), look=(.6, 0, .7), size=(1300, 800), samples=12)
