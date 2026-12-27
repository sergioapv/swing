"""Whip: raccoon bandits, a frontier street and the runaway pie train. python3 tools/models/whip.py [preview dir] [set…]"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from outdoor_lib import *
import outdoor_lib as OL
from party_slim import slim
_melt = OL.melt; R = random.Random(5)
def melt(objs, name, **k):      # contact shadows only from the part's own pieces
    rest = [o for o in bpy.data.objects if o not in objs and not o.hide_render]
    for o in rest: o.hide_render = True
    k.setdefault('origin', (0, 0, 0)); r = _melt(objs, name, **k)
    for o in rest: o.hide_render = False
    return r
_box, _text, SEG = box, text, 1
def box(*a, **k): o = _box(*a, **k); [setattr(m, 'segments', SEG) for m in o.modifiers]; return o
def text(name, s, size=1., depth=.1, at=(0, 0, 0), rot=(0, 0, 0), mat=None, bevel=0):
    bpy.ops.object.text_add(); o = bpy.context.object; d = o.data; d.body = s; d.size = size; d.extrude = depth / 2; d.resolution_u = 3; d.align_x = d.align_y = 'CENTER'; bpy.ops.object.convert(target='MESH'); o = bpy.context.object; o.name = o.data.name = name; o.location = at; o.rotation_euler = [math.radians(r) for r in rot]; o.data.materials.append(mat); return o
WD = ['#a8703c', '#946030', '#b98048', '#86542a']
def planks(nm, w, h, d, at, n, cols=WD, vert=True, gap=.012, bv=.012, k='matte'):
    L = []; s = (w if vert else h) / n
    for i in range(n):
        o = -(w if vert else h) / 2 + s * (i + .5); j = R.uniform(-.008, .008); L.append(box(f'{nm}{i}', (s - gap, d + j, h) if vert else (w, d + j, s - gap), at=(at[0] + (o if vert else 0), at[1], at[2] + (0 if vert else o)), mat=M(cols[R.randrange(len(cols))], k), bevel=bv))
    return L
def small():
    P = []; G, D, W = M('#8f8a96'), M('#3a3440'), M('#f4ecdc'); eye = M('#0a0a12', 'gloss')
    # raccoon: head and shoulders, arms; the hat is its own thing so the whip can steal it
    b = [ball('rb', .3, at=(0, .02, .3), scale=(1, .85, 1.25), mat=G, seg=26), ball('rbb', .24, at=(0, -.1, .28), scale=(.85, .75, 1.2), mat=W, seg=20), torus('rbn', .19, .05, at=(0, -.01, .6), rot=(8, 0, 0), mat=M('#e0402a', 'satin'), seg=24, seg2=8), cyl('rbn2', .12, .2, at=(0, -.2, .5), rot=(24, 0, 0), mat=M('#e0402a', 'satin'), seg=3, r2=.002, bevel=.01)]
    b += [ball('rh', .27, at=(0, 0, .86), scale=(1.16, .95, .92), mat=G, seg=30), *[ball(f'rc{s}', .15, at=(s * .19, -.1, .79), scale=(1.05, .8, .8), mat=W, seg=18) for s in (-1, 1)], ball('rmz', .11, at=(0, -.25, .79), scale=(.95, 1.1, .75), mat=W, seg=18), ball('rn', .045, at=(0, -.37, .82), scale=(1.2, .8, .85), mat=eye, seg=14), ball('rfh', .12, at=(0, -.18, .98), scale=(.5, .7, .9), mat=W, seg=14)]
    for s in (-1, 1): c = Vector((s * .115, -.2, .895)); b += [ball(f'rm{s}', .108, at=c + Vector((s * .02, .025, -.005)), scale=(1.2, .75, .85), rot=(0, s * 22, 0), mat=D, seg=18), ball(f'rw{s}', .062, at=c + Vector((0, -.045, .005)), scale=(1, .6, 1.12), mat=M('#ffffff', 'gloss'), seg=16), ball(f'rp{s}', .038, at=c + Vector((-s * .008, -.078, .003)), scale=(1, .55, 1.2), mat=eye, seg=14), ball(f'rg{s}', .013, at=c + Vector((.01, -.1, .025)), mat=M('#ffffff', 'gloss'), seg=8), ball(f're{s}', .1, at=(s * .235, .03, 1.06), scale=(1, .5, 1.1), mat=G, seg=16), ball(f'ri{s}', .065, at=(s * .235, -.015, 1.06), scale=(1, .4, 1.1), mat=D, seg=12)]
    b += [torus('rsm', .05, .011, at=(0, -.335, .745), rot=(70, 0, 0), mat=D, seg=16, seg2=6)]
    P.append(melt(b, 'raccoon', dist=.2))
    for s, n in ((-1, 'rac_l'), (1, 'rac_r')): P.append(melt([curve(n + 'a', [(0, 0, 0), (s * .1, -.05, .1), (s * .13, -.08, .26)], .06, .05, G, seg=12), ball(n + 'h', .07, at=(s * .13, -.08, .3), mat=D, seg=16), *[ball(n + f'f{i}', .026, at=(s * .13 + (i - 1) * .042, -.1, .365), scale=(.8, .8, 1.3), mat=D, seg=10) for i in range(3)]], n, dist=.1, origin=(0, 0, 0))); P[-1].location = (s * .25, -.03, .42)
    P.append(melt([curve('tl', [(0, .22, .1), (.22, .34, .18), (.38, .32, .42), (.4, .26, .68)], .075, .085, G, seg=14, res=6), *[ball(f'tl{i}', .098, at=p, scale=(1, 1, .42), rot=r, mat=D, seg=16) for i, (p, r) in enumerate([((.2, .335, .16), (0, 60, 0)), ((.34, .335, .32), (0, 30, 0)), ((.395, .3, .5), (0, 8, 0))])], ball('tle', .09, at=(.4, .25, .72), scale=(1, 1, 1.2), mat=D, seg=16)], 'rac_tail', dist=.1))
    for n, c, c2 in (('hat_red', '#c8342a', '#ffd23a'), ('hat_blue', '#2f6fc8', '#fff0d0'), ('hat_gold', '#ffc02a', '#c8342a')):
        V = []; brim = grid(n + 'b', lambda u, v: ((.1 + v * .24) * math.cos(u * math.tau) * 1.05, (.1 + v * .24) * math.sin(u * math.tau) * 1.05, .02 + (v ** 2) * .13 * math.cos(u * math.tau) ** 2 - v * .02), 40, 6, M(c, 'satin' if n != 'hat_gold' else 'metal'), closeu=True); so = brim.modifiers.new('s', 'SOLIDIFY'); so.thickness = .022; apply(brim)
        cr = lathe(n + 'c', [(.19, 0), (.2, .03), (.185, .16), (.165, .24), (.12, .27), (.05, .245), (0, .235)], mat=M(c, 'satin' if n != 'hat_gold' else 'metal'), seg=36)
        for v in cr.data.vertices: k = max(0, v.co.z - .12) / .15; v.co.x *= 1 - .22 * k * (v.co.y < 0) * 1.0; v.co.z -= .05 * k * math.exp(-(v.co.x / .05) ** 2)
        P.append(melt([brim, cr, torus(n + 't', .197, .02, at=(0, 0, .035), mat=M(c2, 'satin'), seg=32, seg2=8), *([cyl(n + 's', .045, .02, at=(0, -.205, .09), rot=(80, 0, 0), mat=M('#ffd23a', 'metal'), seg=5)] if n != 'hat_gold' else [])], n, dist=.15))
    # whip handle: braided grip, brass ends
    H = [cyl('wh', .021, .3, at=(0, 0, 0), mat=M('#5a3018', 'satin'), r2=.017, seg=20), ball('wk', .031, at=(0, 0, -.16), mat=M('#d8a030', 'metal'), seg=20), cyl('wr', .025, .02, at=(0, 0, -.135), mat=M('#d8a030', 'metal'), bevel=.004, seg=20), cyl('wr2', .021, .018, at=(0, 0, .15), mat=M('#d8a030', 'metal'), bevel=.004, seg=20)]
    for k in range(4):
        for d in (-1, 1): H.append(curve(f'wb{k}{d}', [(math.cos(a) * r, math.sin(a) * r, z) for i in range(17) for a, r, z in [(k * math.pi / 2 + d * i * .55, .0215 - i * .0002, -.12 + i * .0162)]], .0048, m=M('#8a4a20' if d > 0 else '#6a3616', 'satin'), seg=6, res=2))
    P.append(melt(H, 'handle', dist=.03, strength=.9))
    # cow bell, piñata, lantern, mail sack, pie, horseshoe, barrel, crate, cactus
    P.append(melt([lathe('cb', [(.0, .3), (.05, .3), (.075, .26), (.15, .04), (.165, 0), (.15, 0), (.13, .04), (.0, .2)], mat=M('#e0a830', 'metal'), seg=32), torus('cbt', .05, .014, at=(0, 0, .33), rot=(90, 0, 0), mat=M('#c08a20', 'metal'), seg=20, seg2=8), torus('cbr', .158, .014, at=(0, 0, .015), mat=M('#c08a20', 'metal'), seg=32, seg2=8), ball('cbc', .045, at=(0, 0, -.02), mat=M('#5a4020', 'metal'), seg=14)], 'bell'))
    pc = ['#ff4f8a', '#ffd23a', '#2fc4b2', '#ff8a2a', '#8a5af0']; pn = []
    def frill(nm, r0, r1, z0, z1, n, at=(0, 0, 0), rot=(0, 0, 0), sc=(1, 1, 1), off=0):
        L = []
        for i in range(n): t0, t1 = i / n, (i + 1) / n; ra, rb = r0 + (r1 - r0) * t0, r0 + (r1 - r0) * t1; o = lathe(f'{nm}{i}', [(rb * .92, z0 + (z1 - z0) * t1 + .01), (ra * 1.0, z0 + (z1 - z0) * (t0 * .6 + t1 * .4)), (ra * 1.13, z0 + (z1 - z0) * t0 - .012), (ra * .9, z0 + (z1 - z0) * t0)], at=at, rot=rot, mat=M(pc[(i + off) % 5]), seg=18); o.data.transform(Matrix.Diagonal((*sc, 1))); L.append(o)
        return L
    pn += frill('pb', .2, .2, -.32, .32, 8, at=(0, 0, 0), rot=(90, 0, 0)); pn += [ball(f'pe{s}', .195, at=(0, s * .3, 0), mat=M(pc[1 if s > 0 else 3]), seg=18) for s in (-1, 1)]
    for x in (-1, 1):
        for y in (-1, 1): pn += frill(f'pl{x}{y}', .075, .07, -.45, -.1, 5, at=(x * .1, y * .24, 0), off=x + 2)
    pn += frill('pn', .11, .1, .02, .42, 5, at=(0, -.3, .02), rot=(14, 0, 0), off=2); pn += [ball('phd', .115, at=(0, -.42, .47), scale=(.9, 1.45, .95), mat=M(pc[0]), seg=18), ball('pmz', .085, at=(0, -.56, .44), scale=(.95, 1, .9), mat=M(pc[1]), seg=14)]
    for s in (-1, 1): pn += [cyl(f'pea{s}', .035, .17, at=(s * .06, -.36, .64), rot=(-8, s * 12, 0), mat=M(pc[2]), r2=.008, seg=10), ball(f'pey{s}', .032, at=(s * .09, -.5, .52), mat=M('#ffffff', 'gloss'), seg=12), ball(f'pep{s}', .018, at=(s * .108, -.523, .522), mat=eye, seg=10)]
    pn += [curve('ptl', [(0, .47, .05), (0, .6, .12), (0, .66, -.05)], .045, .02, M(pc[4])), torus('prg', .035, .009, at=(0, 0, .23), rot=(90, 0, 0), mat=M('#c8ccd4', 'metal'), seg=16, seg2=6)]; P.append(melt(pn, 'pinata', dist=.12))
    P.append(melt([cyl('l1', .1, .03, at=(0, 0, .015), mat=M('#c8342a', 'gloss'), bevel=.008), cyl('l2', .1, .05, at=(0, 0, .29), mat=M('#c8342a', 'gloss'), r2=.045, bevel=.008), torus('l3', .06, .008, at=(0, 0, .35), rot=(90, 0, 0), mat=M('#c8ccd4', 'metal'), seg=20, seg2=6), *[cyl(f'l4{i}', .007, .25, at=(math.cos(i * 1.571) * .088, math.sin(i * 1.571) * .088, .15), mat=M('#c8342a', 'gloss'), seg=6) for i in range(4)]], 'lantern')); g = ball('lglow', .072, at=(0, 0, .15), scale=(1, 1, 1.35), mat=mat('lglowm', '#ffc860', emit=1), seg=16); P.append(g)
    P.append(melt([lathe('sk', [(0, 0), (.16, .01), (.21, .1), (.205, .28), (.13, .42), (.06, .46), (.09, .54), (.1, .56), (0, .53)], mat=M('#d8c49a'), seg=24), torus('sk2', .066, .016, at=(0, 0, .465), mat=M('#7a4a24'), seg=18, seg2=6), box('sk3', (.2, .03, .13), at=(0, -.2, .2), mat=M('#2f6fc8', 'satin'), bevel=.012), box('sk4', (.15, .034, .015), at=(0, -.203, .22), mat=M('#ffffff')), box('sk5', (.15, .034, .015), at=(0, -.203, .18), mat=M('#ffffff'))], 'sack'))
    P.append(melt([lathe('pi', [(0, 0), (.13, 0), (.19, .06), (.205, .065), (.2, .085), (.17, .09), (.1, .125), (0, .14)], mat=M('#d8903c', 'satin'), seg=32), *[ball(f'pic{i}', .03, at=(math.cos(i * math.tau / 14) * .185, math.sin(i * math.tau / 14) * .185, .08), scale=(1, 1, .7), mat=M('#e8a850', 'satin'), seg=10) for i in range(14)], *[ball(f'pib{i}', .045, at=(math.cos(i * 1.257) * .07, math.sin(i * 1.257) * .07, .135), scale=(1, 1, .7), mat=M('#fff8ec', 'gloss'), seg=12) for i in range(5)], ball('pih', .04, at=(0, 0, .19), mat=M('#e0202a', 'gloss'), seg=14)], 'pie'))
    hs = [(math.sin(a) * .17, -math.cos(a) * .19 + (.05 if abs(a) > 2.2 else 0)) for a in [-2.55 + i * 5.1 / 20 for i in range(21)]]; P.append(melt([curve('hs', [(x, 0, z) for x, z in hs], .04, m=M('#ffc83a', 'metal'), seg=10), *[box(f'hn{i}', (.02, .1, .02), at=(hs[i][0], 0, hs[i][1]), mat=M('#a87818', 'metal')) for i in (3, 6, 14, 17)]], 'horseshoe', strength=.3))
    bs = [box(f'ba{i}', (.17, .03, .92), at=(0, 0, 0), mat=M(WD[i % 4]), bevel=.008) for i in range(16)]
    P.append(melt([lathe('bar', [(.0, 0), (.3, 0), (.36, .2), (.385, .46), (.36, .72), (.3, .92), (.27, .92), (.26, .84), (0, .84)], mat=M('#a06a36'), seg=36), *[torus(f'bh{z}', r, .016, at=(0, 0, z), mat=M('#5a5a66', 'metal'), seg=36, seg2=6) for z, r in ((.1, .335), (.28, .375), (.64, .375), (.82, .335))]], 'barrel', dist=.3)); [bpy.data.objects.remove(o) for o in bs]
    P.append(melt([*planks('cr', .8, .8, .8, (0, 0, .4), 5, vert=False), *[box(f'cf{x}{z}', (.12, .86, .12), at=(x * .38, 0, .4 + z * .38), mat=M('#7a4a24'), bevel=.012) for x in (-1, 1) for z in (-1, 1)], *[box(f'cg{x}{y}', (.12, .06, .84), at=(x * .38, y * .42, .4), mat=M('#7a4a24'), bevel=.012) for x in (-1, 1) for y in (-1, 1)], box('ch', (.08, .05, 1.0), at=(0, -.415, .4), rot=(0, 45, 0), mat=M('#7a4a24'), bevel=.01)], 'crate', dist=.4))
    def ribbed(nm, pts, r, n=11):
        cu = Vector(); L = []; q = [Vector(p) for p in pts]; K = 13; V, F = [], []; seg = n * 2
        def at(t): i = min(len(q) - 2, int(t * (len(q) - 1))); f = t * (len(q) - 1) - i; p0, p1, p2, p3 = q[max(0, i - 1)], q[i], q[i + 1], q[min(len(q) - 1, i + 2)]; return .5 * ((2 * p1) + (p2 - p0) * f + (2 * p0 - 5 * p1 + 4 * p2 - p3) * f * f + (3 * p1 - p0 - 3 * p2 + p3) * f ** 3)
        for k in range(K + 1):
            t = k / K; p = at(t); d = (at(min(1, t + .01)) - at(max(0, t - .01))).normalized(); a = d.cross(Vector((0, 1, 0))).normalized(); b = d.cross(a); rr = r * (math.sqrt(max(0, 1 - ((t - .88) / .12) ** 2)) if t > .88 else 1) + .001
            for j in range(seg): w = rr * (1 + .1 * math.cos(j * math.pi)); an = j / seg * math.tau; V.append(tuple(p + a * w * math.cos(an) + b * w * math.sin(an)))
        F = [(k * seg + j, k * seg + (j + 1) % seg, (k + 1) * seg + (j + 1) % seg, (k + 1) * seg + j) for k in range(K) for j in range(seg)]; return mesh(nm, V, F, mat=M('#4f9a4a'))
    ca = [ribbed('c1', [(0, 0, 0), (0, 0, 1), (.02, 0, 2), (0, 0, 3)], .27), ribbed('c2', [(0, 0, 1.15), (-.45, 0, 1.2), (-.72, 0, 1.5), (-.74, 0, 2.35)], .17), ribbed('c3', [(0, 0, 1.5), (.42, .05, 1.52), (.64, .05, 1.75), (.66, .05, 2.3)], .15), *[ball(f'cfl{i}', .07, at=p, scale=(1, 1, .7), mat=M('#ff6a9a' if i % 2 else '#ffd23a'), seg=12) for i, p in enumerate([(0, 0, 3.02), (.12, -.05, 2.99), (-.74, 0, 2.38), (.66, .05, 2.33)])]]; P.append(melt(ca, 'cactus', dist=.4, paint=lambda co, n, c: tuple(v * (.72 + .5 * (math.sin(co.x * 40) * .1 + .5)) for v in c) if c[1] > .25 and c[0] < .2 else None))
    return P
def street():
    P = []; tr = M('#f4e4c4')
    def front(nm, x, w, h, wall, trim, sign, cols, up=True, door=True, awn=None):
        n = int(w / .34); L = planks(nm + 'w', w, h, .3, (x, 0, h / 2), n, cols=wall); L += [box(nm + 'c', (w + .35, .5, .22), at=(x, -.05, h + .05), mat=M(trim), bevel=.03), box(nm + 'c2', (w + .15, .4, .12), at=(x, -.05, h - .2), mat=M(trim), bevel=.02), box(nm + 'bk', (w, 3.2, h - .9), at=(x, 1.7, (h - .9) / 2), mat=M(wall[0]))]
        L += [box(nm + 'sg', (w * .78, .12, .72), at=(x, -.24, h - .8), mat=M(trim, 'satin'), bevel=.03), box(nm + 'sg2', (w * .74, .13, .62), at=(x, -.25, h - .8), mat=M('#2a1c18', 'satin'), bevel=.02), text(nm + 't', sign, .5, .06, at=(x, -.34, h - .8), rot=(90, 0, 0), mat=M('#ffd86a', 'satin'), bevel=.008)]
        ho = []
        for c in cols: ho.append((x + c, 1.0 if not up else 3.05)); L += [box(f'{nm}wi{c}', (1.15, .2, 1.45), at=(x + c, -.1, ho[-1][1] + .55), mat=M('#1e1420'), bevel=.01), box(f'{nm}wf{c}', (1.4, .3, .13), at=(x + c, -.16, ho[-1][1] - .2), mat=tr, bevel=.02), box(f'{nm}wt{c}', (1.4, .26, .13), at=(x + c, -.14, ho[-1][1] + 1.32), mat=tr, bevel=.02), *[box(f'{nm}ws{c}{s}', (.12, .24, 1.6), at=(x + c + s * .63, -.14, ho[-1][1] + .56), mat=tr, bevel=.015) for s in (-1, 1)]]
        if door: L += [box(nm + 'dh', (1.25, .16, 2.1), at=(x, -.1, 1.05), mat=M('#1e1420')), *[box(f'{nm}do{s}', (.56, .08, 1.15), at=(x + s * .31, -.24, 1.15), rot=(0, 0, s * 14), mat=M('#c8783a', 'satin'), bevel=.02) for s in (-1, 1)], *[box(f'{nm}ds{s}{k}', (.4, .1, .05), at=(x + s * .31, -.245, .8 + k * .16), rot=(0, 0, s * 14), mat=M('#8a4a20')) for s in (-1, 1) for k in range(5)], *[box(f'{nm}dp{s}', (.12, .24, 2.2), at=(x + s * .7, -.14, 1.1), mat=tr, bevel=.015) for s in (-1, 1)]]
        if awn: L += [box(nm + 'aw', (w + .2, 1.7, .1), at=(x, -.95, 2.45), rot=(7, 0, 0), mat=M(awn), bevel=.02), *[cyl(f'{nm}ap{k}', .07, 2.35, at=(x - w / 2 + .15 + k * (w - .3) / 3, -1.65, 1.18), mat=tr, seg=12) for k in range(4)], box(nm + 'bw', (w + .3, 1.9, .16), at=(x, -.95, .08), mat=M('#8a5a30'), bevel=.02)]
        return L
    P.append(melt(front('sa', 0, 7.4, 5.9, ['#c8543a', '#b84a32', '#d0603e', '#bc5036'], '#f4e4c4', 'PIE SALOON', (-2.2, 0, 2.2), awn='#8a3a2a'), 'saloon', dist=1))
    P.append(melt(front('st', 0, 5.2, 5.7, ['#3f8a8a', '#357a7c', '#4a9896', '#3a8284'], '#f4e4c4', 'STORE', (-1.4, 1.4), awn='#2a5a60'), 'store', dist=1))
    P.append(melt(front('ba', 0, 4.8, 5.8, ['#d8a040', '#c89238', '#e0ac4c', '#cc983c'], '#6a3a2a', 'BANK', (-1.1, 1.1), awn='#6a3a2a'), 'bank', dist=1))
    tw = [lathe('t1', [(0, 0), (1.5, 0), (1.62, .1), (1.62, 2.3), (1.55, 2.4), (0, 2.4)], at=(0, 0, 3.6), mat=M('#a06a36'), seg=28), cyl('t2', 1.85, 1.0, at=(0, 0, 6.5), mat=M('#8a3a2a'), r2=.05, seg=28), *[torus(f't3{k}', 1.64, .04, at=(0, 0, 3.9 + k * .85), mat=M('#5a5a66', 'metal'), seg=32, seg2=6) for k in range(3)], *[cyl(f't4{a}', .1, 3.9, at=(math.cos(a * 1.571 + .78) * 1.35, math.sin(a * 1.571 + .78) * 1.35, 1.8), rot=(math.sin(a * 1.571 + .78) * 5, -math.cos(a * 1.571 + .78) * 5, 0), mat=M('#7a4a24'), seg=10) for a in range(4)], *[box(f't5{a}', (.09, 2.6, .12), at=(math.cos(a * 1.571) * 1.05, math.sin(a * 1.571) * 1.05, 1.8), rot=(42, 0, a * 90), mat=M('#7a4a24')) for a in range(4)], curve('t6', [(0, -1.55, 4.0), (0, -2.1, 4.1), (0, -2.35, 3.6)], .13, .1, M('#5a5a66', 'metal'))]; P.append(melt(tw, 'tower', dist=.8))
    P.append(melt([box('f1', (2.5, .13, .13), at=(0, 0, .98), mat=M('#946030'), bevel=.025), box('f2', (2.5, .1, .12), at=(0, 0, .5), rot=(0, 1.5, 0), mat=M('#a8703c'), bevel=.025), *[box(f'f3{s}', (.17, .17, 1.2), at=(s * .625, .03, .55), mat=M('#7a4a24'), bevel=.03) for s in (-1, 1)]], 'fence', dist=.3))
    P.append(melt([cyl('po', .09, 3.4, at=(0, 0, 1.7), mat=M('#7a4a24'), seg=14, bevel=.015), box('po2', (1.5, .12, .12), at=(.55, 0, 3.2), mat=M('#86542a'), bevel=.02), box('po3', (.7, .08, .09), at=(.32, 0, 2.95), rot=(0, 45, 0), mat=M('#86542a'), bevel=.015)], 'post', dist=.3))
    P.append(melt([cyl('v1', .03, 1.1, at=(0, 0, .55), mat=M('#3a3440', 'metal'), seg=10), *[box(f'v2{a}', (.62, .03, .03), at=(0, 0, .62), rot=(0, 0, a * 90), mat=M('#3a3440', 'metal')) for a in (0, 1)]], 'vane_pole'))
    P.append(melt([extrude('vr', [(-.55, .02), (-.62, .3), (-.44, .44), (-.36, .25), (-.12, .2), (.12, .34), (.17, .62), (.27, .7), (.3, .8), (.38, .7), (.5, .6), (.38, .55), (.36, .3), (.2, .04), (.04, -.06), (-.3, -.06)], .06, at=(0, .03, .18), rot=(90, 0, 0), mat=M('#e0a830', 'metal'), bevel=.012), box('vr2', (1.4, .03, .03), at=(0, 0, .06), mat=M('#e0a830', 'metal')), cyl('vr3', .08, .16, at=(.76, 0, .06), rot=(0, 90, 0), mat=M('#e0a830', 'metal'), r2=.002, seg=4)], 'vane', strength=.4)); P[-1].location = (0, 0, 1.1)
    return P
def train():
    P = []; ir, br, rd = M('#2a2c38', 'satin'), M('#e0a830', 'metal'), M('#c8302a', 'gloss')
    def wheel(nm, r): return melt([torus(nm + 'a', r * .88, r * .11, rot=(90, 0, 0), mat=ir, seg=32, seg2=8), cyl(nm + 'b', r * .24, .16, rot=(90, 0, 0), mat=M('#c8302a', 'gloss'), seg=16, bevel=.01), *[box(nm + f's{i}', (r * .09, .06, r * 1.55), rot=(0, i * 180 / 5, 0), mat=M('#c8302a', 'gloss')) for i in range(5)]], nm, dist=.1)
    P += [wheel('wheel', .42), wheel('bigwheel', .72)]
    def base(nm, L): return [box(nm + 'fr', (L, 1.7, .24), at=(0, 0, .82), mat=ir, bevel=.03), *[box(f'{nm}bg{x}{y}', (1.5, .12, .3), at=(x * L * .3, y * .82, .55), mat=ir, bevel=.02) for x in (-1, 1) for y in (-1, 1)], *[cyl(f'{nm}bf{x}{y}', .11, .22, at=(x * (L / 2 + .1), y * .5, .84), rot=(0, 90, 0), mat=br, seg=14) for x in (-1, 1) for y in (-1, 1)]]
    # the body side facing the player is −y
    def coach(nm, L, wall, trim, wins, sign=None, open_=False, roof='#5a4a5a', H=2.3):
        o = base(nm, L); n = int(L / .28); z = .95
        if open_: o += [*planks(nm + 'fl', L, .16, 2.0, (0, 0, z + .05), n), *planks(nm + 'sd', L, .5, .1, (0, -1.0, z + .3), 3, cols=wall, vert=False)]; return o
        ww = .95; edges = [-L / 2] + sum([[w - ww / 2, w + ww / 2] for w in wins], []) + [L / 2]
        for i in range(0, len(edges), 2): a, b = edges[i], edges[i + 1]; b - a > .05 and o.extend(planks(f'{nm}w{i}', b - a, H, .1, ((a + b) / 2, -1.02, z + H / 2), max(1, round((b - a) / .28)), cols=wall))
        for i, w in enumerate(wins): o += [box(f'{nm}lo{i}', (ww, .1, .85), at=(w, -1.02, z + .42), mat=M(wall[0]), bevel=.01), box(f'{nm}hi{i}', (ww, .1, .35), at=(w, -1.02, z + H - .17), mat=M(wall[0]), bevel=.01), box(f'{nm}si{i}', (ww + .2, .24, .09), at=(w, -1.1, z + .88), mat=M(trim, 'satin'), bevel=.015), box(f'{nm}hd{i}', (ww + .2, .18, .09), at=(w, -1.08, z + H - .36), mat=M(trim, 'satin'), bevel=.015), *[box(f'{nm}sd{i}{s}', (.08, .18, 1.1), at=(w + s * (ww / 2 + .03), -1.08, z + 1.42), mat=M(trim, 'satin'), bevel=.01) for s in (-1, 1)]]
        o += [box(nm + 'bk', (L, .1, H), at=(0, 1.0, z + H / 2), mat=M('#4a3430')), box(nm + 'fl', (L, 2, .06), at=(0, 0, z), mat=M('#6a4a34')), *[box(f'{nm}en{s}', (.1, 2, H), at=(s * (L / 2 - .05), 0, z + H / 2), mat=M(wall[1])) for s in (-1, 1)], box(nm + 'tr', (L + .1, .16, .12), at=(0, -1.05, z + .06), mat=M(trim, 'satin'), bevel=.02), box(nm + 'tr2', (L + .1, .2, .14), at=(0, -1.06, z + H), mat=M(trim, 'satin'), bevel=.02)]
        rf = grid(nm + 'rf', lambda u, v: ((u - .5) * (L + .5), (v - .5) * 2.7, z + H + .05 + .42 * math.cos((v - .5) * math.pi)), 6, 14, M(roof, 'satin')); so = rf.modifiers.new('s', 'SOLIDIFY'); so.thickness = .09; apply(rf); o.append(rf)
        if sign: o += [text(nm + 't', sign, .34, .05, at=(0, -1.12, z + .45), rot=(90, 0, 0), mat=M('#ffe08a', 'satin'), bevel=.006)]
        return o
    P.append(melt(coach('ca', 5.4, ['#c8302a', '#b82a26', '#d03a30'], '#ffd86a', (-1.6, 0, 1.6), 'RATTLE & CO', roof='#3a3440'), 'caboose', dist=.7))
    P.append(melt(coach('bx', 6.2, ['#a86a34', '#985c2c', '#b4783e'], '#5a3018', (-1.9, 1.9), None, roof='#6a4a34') + [text('bxt', 'PIES', .62, .05, at=(0, -1.1, 2.1), rot=(90, 0, 0), mat=M('#ffe9c0', 'satin'), bevel=.006), text('bxt2', 'HANDLE WITH FORK', .2, .04, at=(0, -1.1, 1.62), rot=(90, 0, 0), mat=M('#ffe9c0', 'satin'), bevel=.003)], 'boxcar', dist=.7))
    P.append(melt(coach('ch', 7.2, ['#2f7a6a', '#286c5e', '#368474'], '#ffd86a', (-2.7, -.9, .9, 2.7), 'GRAND PIE EXPRESS', roof='#8a7a5a'), 'coach', dist=.7))
    P.append(melt(coach('fl', 5.6, ['#a86a34', '#985c2c', '#b4783e'], '#5a3018', (), open_=True), 'flatcar', dist=.7))
    tn = base('te', 3.4) + [box('te1', (3.3, 1.9, 1.25), at=(0, 0, 1.55), mat=M('#26508a', 'gloss'), bevel=.08), box('te2', (3.4, 2, .1), at=(0, 0, 2.18), mat=br, bevel=.02), *[ball(f'tc{i}', R.uniform(.18, .3), at=(R.uniform(-1.3, 1.3), R.uniform(-.7, .7), 2.25 + R.uniform(0, .15)), mat=M('#3a2a20' if i % 3 else '#6a4a2a'), seg=8) for i in range(22)], text('tet', 'No. 7', .5, .04, at=(0, -.98, 1.55), rot=(90, 0, 0), mat=M('#ffe08a', 'metal'), bevel=.006)]; P.append(melt(tn, 'tender', dist=.6))
    # locomotive, heading −x
    lo = base('lo', 6.4) + [cyl('l1', .82, 3.7, at=(-1.1, 0, 1.95), rot=(0, 90, 0), mat=M('#26508a', 'gloss'), seg=40, bevel=.05), *[torus(f'l2{x}', .835, .035, at=(x, 0, 1.95), rot=(0, 90, 0), mat=br, seg=40, seg2=8) for x in (-2.7, -1.6, -.4, .6)], cyl('l3', .84, .22, at=(-3.0, 0, 1.95), rot=(0, 90, 0), mat=ir, seg=40, bevel=.05), cyl('l3b', .5, .06, at=(-3.13, 0, 1.95), rot=(0, 90, 0), mat=br, seg=30, bevel=.02), lathe('l4', [(.2, 0), (.2, .7), (.42, 1.15), (.44, 1.3), (.36, 1.32), (.3, 1.2), (0, 1.1)], at=(-2.45, 0, 2.6), mat=ir, seg=30), torus('l4b', .43, .035, at=(-2.45, 0, 3.86), mat=br, seg=30, seg2=8), ball('l5', .4, at=(-1.2, 0, 2.75), scale=(1, 1, .9), mat=br, seg=24), cyl('l6', .16, .3, at=(-.2, 0, 2.95), mat=br, seg=18, bevel=.02), ball('l6b', .17, at=(-.2, 0, 3.12), mat=br, seg=18), box('l7', (2.0, 2.1, .1), at=(1.9, 0, 3.75), mat=rd, bevel=.04), box('l7c', (2.4, 2.5, .1), at=(1.9, 0, 3.82), mat=rd, bevel=.05), box('l8', (1.8, .1, 1.1), at=(1.9, -.98, 1.5), mat=rd, bevel=.03), box('l8b', (1.8, .1, 2.7), at=(1.9, .98, 2.35), mat=rd, bevel=.03), *[box(f'l9{x}', (.13, .13, 2.7), at=(x, -.98, 2.35), mat=M('#ffd86a', 'satin'), bevel=.02) for x in (1.05, 2.75)], box('l10', (.12, 1.9, 2.7), at=(1.0, 0, 2.35), mat=rd, bevel=.02), cyl('l11', .22, .3, at=(-2.95, 0, 3.05), rot=(0, 90, 0), mat=br, seg=24, bevel=.03), box('l12', (.3, .3, .3), at=(-2.9, 0, 2.8), mat=ir)]
    for i in range(9): t = (i - 4) / 4; lo.append(curve(f'lc{i}', [(-3.25, t * .3, .95), (-4.0 + abs(t) * .5, t * .95, .22)], .05, m=rd, seg=8))
    lo += [box('lr', (3.6, .06, .1), at=(-.6, -1.02, .75), mat=M('#c8ccd4', 'metal'), bevel=.02), box('lcy', (.8, .4, .5), at=(-2.6, -.95, .75), mat=ir, bevel=.05)]; P.append(melt(lo, 'loco', dist=.8))
    P.append(cyl('headlamp', .19, .06, at=(-3.12, 0, 3.05), rot=(0, 90, 0), mat=mat('headm', '#fff0c0', emit=1), seg=24))
    P.append(melt([box('bl1', (.09, .09, 1.0), at=(0, 0, .5), mat=rd, bevel=.02), ball('bl2', .15, at=(0, 0, 1.05), mat=M('#ffd23a', 'gloss'), seg=20), cyl('bl3', .14, .1, at=(0, 0, 0), rot=(90, 0, 0), mat=ir, seg=18, bevel=.02)], 'brake'))
    # rails (2 m pieces) and the hand car you stand on
    P.append(melt([*[box(f'sl{i}', (.24, 2.5, .12), at=(-.75 + i * .5, 0, .06), mat=M(['#6a4a30', '#5a3c26', '#7a563a'][i % 3])) for i in range(4)], *[box(f'ra{y}', (2.0, .07, .14), at=(0, y * .75, .19), mat=M('#9a96a0', 'metal')) for y in (-1, 1)]], 'rails', dist=.2))
    P.append(melt([*planks('hc', 3.6, .14, 1.9, (0, 0, .75), 11), box('hc2', (3.8, .16, .2), at=(0, 1.0, .72), mat=M('#5a3018'), bevel=.03), *[cyl(f'hp{x}', .045, .95, at=(x, .95, 1.25), mat=br, seg=12) for x in (-1.7, 1.7)], cyl('hr', .05, 3.5, at=(0, .95, 1.72), rot=(0, 90, 0), mat=rd, seg=14), *[ball(f'hb{x}', .075, at=(x, .95, 1.74), mat=br, seg=14) for x in (-1.7, 1.7)]], 'handcar', dist=.4))
    return P
out = sys.argv[1] if len(sys.argv) > 1 else None; only = sys.argv[2:]
for nm, f, cols, sp, eye in (('small', small, 6, 1.25, (0, -9, 2)), ('street', street, 4, 9, (4, -34, 9)), ('train', train, 3, 8.4, (0, -30, 9))):
    if only and nm not in only: continue
    fresh(); P = f(); slim(export(f'whip/{nm}.glb', P))
    if out:
        for i, o in enumerate(P): o.location = ((i % cols - (cols - 1) / 2) * sp, 0, -(i // cols) * sp * (.95 if nm == 'small' else .62)) if nm != 'small' else ((i % cols - 2.5) * 1.15, 0, .9 - (i // cols) * 1.15)
        preview(f'{out}/{nm}.png', eye=eye if nm != 'small' else (0, -9, .6), look=(0, 0, -.6 if nm == 'small' else -3), size=(1200, 760), samples=10)
