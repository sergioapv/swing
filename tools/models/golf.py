"""Golf models: four animal golfers in parts (posed by the game), club heads, course furniture. python3 tools/models/golf.py [preview folder]"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from outdoor_lib import *
from mathutils import noise as mn
from outdoor_lib import _l
_melt, _export = melt, export
def melt(objs, *a, **k):      # everything is made at the origin: hide the finished parts, or they darken the next one
    for o in bpy.data.objects: o.hide_render = o not in objs
    return _melt(objs, *a, **k)
def export(path, objs=None):
    for o in bpy.data.objects: o.hide_render = False
    return _export(path, objs)
OUT = sys.argv[1] if len(sys.argv) > 1 else '/tmp'; W = '#fbf8f0'; INK = '#17151c'
def eyes(z, y, dx, r=.045, lid=None):
    P = []
    for s in (-1, 1): P += [ball('e', r, at=(s * dx, y, z), scale=(1, .62, 1.18), mat=M(INK, 'gloss'), seg=16), ball('g', r * .32, at=(s * dx + r * .3, y - r * .55, z + r * .45), mat=M('#ffffff', 'matte'), seg=8)]
    return P
def visor(z, r, tilt=0, y=0):      # white visor with a band
    b = lathe('band', [(r, -.035), (r + .012, -.02), (r + .012, .02), (r, .035)], at=(0, y, z), rot=(tilt, 0, 0), mat=M(W, 'satin'), seg=32)
    p = mesh('peak', *peak(r), at=(0, y, z), rot=(tilt, 0, 0), mat=M(W, 'satin')); p.modifiers.new('s', 'SOLIDIFY').thickness = .014; return [b, p]
def peak(r):
    V, F, n = [], [], 14
    for i in range(n + 1): a = math.radians(-160 + 140 * i / n); k = math.sin(math.pi * i / n); V += [(r * math.cos(a), r * math.sin(a), -.02), ((r + .15 * k) * math.cos(a), (r + .19 * k) * math.sin(a), -.045 * k - .02)]
    for i in range(n): F.append((2 * i, 2 * i + 2, 2 * i + 3, 2 * i + 1))
    return V, F
def golfers():
    fresh(); A = []
    # legs in a relaxed stance, shorts, socks, two-tone shoes
    sh = M('#33415f', 'matte'); fur = M('#f3dcc4', 'matte'); P = [ball('hip', .2, at=(0, .05, .6), scale=(1.05, .92, .72), mat=sh)]
    for s in (-1, 1): P += [cyl('sh', .1, .27, at=(s * .125, 0, .46), rot=(-4, s * -5, 0), mat=sh, r2=.125, bevel=.015, seg=20), cyl('leg', .055, .26, at=(s * .145, -.005, .24), mat=fur, seg=14), cyl('sock', .062, .1, at=(s * .147, 0, .13), mat=M(W, 'matte'), bevel=.01, seg=16), ball('shoe', .1, at=(s * .15, -.045, .055), scale=(.78, 1.4, .62), mat=M(W, 'gloss')), box('sole', (.15, .27, .03), at=(s * .15, -.045, .015), mat=M('#c2452f', 'satin'), bevel=.012), ball('toe', .07, at=(s * .15, -.125, .05), scale=(.95, .9, .7), mat=M('#c2452f', 'gloss'), seg=16)]
    P.append(torus('belt', .19, .022, at=(0, .045, .7), mat=M(W, 'satin'), seg=28, seg2=8)); A.append(melt(P, 'legs', dist=.25))
    P = [lathe('t', [(.0, -.02), (.19, 0), (.215, .08), (.222, .2), (.2, .34), (.15, .43), (.09, .465), (0, .47)], at=(0, 0, .68), mat=M('#ffffff', 'matte'), seg=28)]; P[0].data.transform(Matrix.Diagonal((1.05, .88, 1, 1)))
    for s in (-1, 1): P.append(ball('sho', .095, at=(s * .185, 0, 1.03), mat=M('#ffffff', 'matte'), seg=18))
    A.append(melt(P, 'shirt', dist=.25)); P = [torus('col', .1, .024, at=(0, -.005, 1.135), mat=M(W, 'matte'), seg=24, seg2=8), box('pl', (.05, .03, .15), at=(0, -.178, 1.03), rot=(-14, 0, 0), mat=M(W, 'matte'), bevel=.01)] + [ball('bt', .012, at=(0, -.2 + .02 * i, .99 + .07 * i), mat=M('#c8ccd8', 'gloss'), seg=8) for i in range(2)]
    A.append(melt(P, 'collar', dist=.15))
    # arms: 1 unit long along +z of Blender, the game stretches them between joints
    A.append(melt([lathe('u', [(0, -.02), (.4, 0), (.42, .3), (.4, .7), (.46, .72), (.46, .84), (.3, .86), (.27, 1), (0, 1.02)], mat=M('#ffffff', 'matte'), seg=16)], 'upper', dist=.1)); A.append(melt([lathe('f', [(0, 0), (.27, .0), (.23, .5), (.2, 1.), (0, 1.02)], mat=M('#ffffff', 'matte'), seg=14)], 'fore', dist=.1))
    A.append(melt([ball('hand', .062, mat=M(W, 'satin'), scale=(1, 1, 1.05)), torus('cuff', .05, .014, at=(0, 0, -.045), mat=M('#c2452f', 'satin'), seg=16, seg2=6), ball('th', .026, at=(.045, -.03, .02), mat=M(W, 'satin'), seg=10)], 'hand', dist=.05))
    # heads: origin at the neck
    f = M('#f6eee6'); pk = M('#ff9fb0'); P = [ball('h', .235, at=(0, 0, .22), scale=(1, .95, .95), mat=f), ball('ch', .13, at=(0, -.155, .15), scale=(1.15, .7, .75), mat=M('#ffffff')), ball('n', .03, at=(0, -.25, .19), scale=(1.2, .7, .8), mat=pk, seg=14)] + eyes(.25, -.205, .1) + visor(.36, .205, -14)
    for s in (-1, 1): P += [grid('ear', lambda u, v, s=s: ear(u, v, s), 14, 14, f, True), ball('in', .05, at=(s * .125, -.035, .6), scale=(.62, .25, 2.6), rot=(4, s * 11, 0), mat=pk, seg=14), ball('ck', .035, at=(s * .165, -.17, .165), scale=(1, .5, .8), mat=pk, seg=10)]
    P.append(box('teeth', (.05, .02, .045), at=(0, -.245, .11), mat=M('#ffffff', 'gloss'), bevel=.008)); A.append(melt(P, 'head_0', dist=.2))
    g = M('#9aa3b8'); P = [ball('h', .24, at=(0, 0, .22), scale=(1.06, .95, .93), mat=g), ball('ch', .12, at=(0, -.15, .13), scale=(1.2, .75, .7), mat=M('#f2f0f4')), ball('n', .062, at=(0, -.23, .21), scale=(.85, .7, 1.25), mat=M('#2c2a36', 'gloss'))] + eyes(.265, -.2, .115, .038) + visor(.365, .208, -14)
    for s in (-1, 1): P += [ball('ear', .125, at=(s * .27, .01, .37), scale=(1, .45, 1), mat=g), ball('in', .085, at=(s * .275, -.035, .365), scale=(1, .4, 1), mat=M('#f6e4ea')), ball('tuft', .05, at=(s * .3, -.05, .31), scale=(1, .5, 1), mat=M('#ffffff'), seg=12)]
    A.append(melt(P, 'head_1', dist=.2))
    gr = M('#66c04a', 'satin'); P = [ball('h', .24, at=(0, 0, .19), scale=(1.12, .98, .82), mat=gr), ball('jaw', .2, at=(0, -.05, .1), scale=(1.14, .98, .55), mat=M('#d6f0a0', 'satin'))] + visor(.29, .235, -6)
    for s in (-1, 1): P += [ball('eb', .092, at=(s * .13, -.05, .39), mat=gr, seg=18), ball('ew', .074, at=(s * .13, -.095, .4), mat=M('#ffffff', 'gloss'), seg=18), ball('ep', .042, at=(s * .125, -.155, .4), scale=(1, .5, 1.1), mat=M(INK, 'gloss'), seg=14), ball('ck', .035, at=(s * .2, -.15, .15), scale=(1, .5, .8), mat=M('#ff9a8a'), seg=10), ball('nn', .01, at=(s * .03, -.236, .21), mat=M('#3c7a2c'), seg=6)]
    P.append(curve('sm', [(-.12, -.2, .15), (-.05, -.235, .125), (.05, -.235, .125), (.12, -.2, .15)], .009, m=M('#2f5a22'))); A.append(melt(P, 'head_2', dist=.2))
    y = M('#ffd23c'); o = M('#ff8a1e', 'satin'); P = [ball('h', .235, at=(0, 0, .22), scale=(1, .97, 1), mat=y), ball('b1', .1, at=(0, -.25, .18), scale=(1.15, 1.05, .34), mat=o), ball('b2', .085, at=(0, -.225, .135), scale=(1.05, 1, .32), mat=M('#e86f14', 'satin'))] + eyes(.265, -.2, .1) + visor(.375, .2, -14)
    for i, (x, r, h) in enumerate([(0, 0, .13), (-.03, -22, .1), (.03, 24, .1)]): P.append(ball('q', .028, at=(x, .02, .46 + h * .3), scale=(.8, .8, 2.4), rot=(14, r, 0), mat=y, seg=12))
    for s in (-1, 1): P.append(ball('ck', .04, at=(s * .165, -.165, .175), scale=(1, .5, .8), mat=M('#ffab4a'), seg=10))
    A.append(melt(P, 'head_3', dist=.2)); export('golf/golfers.glb')
    for n, dx in (('head_0', -.9), ('head_1', -.3), ('head_2', .3), ('head_3', .9)): bpy.data.objects[n].location = (dx, 0, 1.12)
    for n in ('upper', 'fore'): bpy.data.objects[n].location = (1.6, 0, .3)
    preview(OUT + '/p_golfers.png', eye=(.6, -3.6, 1.6), look=(.1, 0, 1.05), size=(900, 560), samples=16)
def ear(u, v, s):
    a = u * math.tau; h = v * .42; r = .066 * math.sin(math.pi * min(1, .22 + v * .8)) ** .7 + .002; return (s * (.085 + h * .2) + r * math.cos(a), r * .5 * math.sin(a) + .02 * v, .4 + h)
def clubs():
    fresh(); ch = M('#dfe4ee', 'metal'); bk = M('#23242e', 'gloss'); rd = M('#d8402c', 'gloss'); A = []
    # club origin = middle of the sole, face looks to game −z (Blender +y), shaft leaves from the heel towards the golfer (game −x)
    P = [ball('d', .07, at=(0, -.035, .038), scale=(.95, 1.0, .56), mat=bk), box('face', (.105, .012, .058), at=(0, .03, .036), mat=ch, bevel=.005), torus('ln', .05, .004, at=(0, -.035, .06), mat=rd, seg=30, seg2=6), cyl('ho', .012, .06, at=(-.05, .008, .07), rot=(0, -28, 0), mat=ch, seg=12)]; A.append(melt(P, 'driver', dist=.05))
    for n, t, w in (('iron', 22, .085), ('wedge', 42, .09)): P = [extrude('b', [(-w * .5, 0), (w * .5, 0), (w * .56, .03), (w * .5, .068), (-w * .35, .042), (-w * .5, .03)], .014, at=(0, .01, .004), rot=(90 - t, 0, 0), mat=ch, bevel=.004), cyl('ho', .011, .07, at=(-w * .56, 0, .05), rot=(0, -24, 0), mat=ch, seg=12), box('st', (w * .7, .004, .008), at=(0, -.008, .012), rot=(-t, 0, 0), mat=rd)]; A.append(melt(P, n, dist=.04))
    P = [box('b', (.12, .028, .032), at=(0, .01, .018), mat=ch, bevel=.006), box('m', (.075, .06, .016), at=(0, -.03, .01), mat=rd, bevel=.006), box('l', (.006, .06, .004), at=(0, -.03, .02), mat=M(W)), cyl('ho', .009, .05, at=(-.045, .005, .05), rot=(0, -20, 0), mat=ch, seg=12)]; A.append(melt(P, 'putter', dist=.04)); export('golf/clubs.glb')
def props():
    fresh(); A = []; w = M('#f7f2e8', 'satin'); r = M('#d8402c', 'satin'); wd = M('#9a6a42'); dw = M('#6a452c')
    P = [cyl('s%d' % i, 3.1 - i * .27, 2.4, at=(0, 0, 1.6 + i * 2.4), r2=3.1 - (i + 1) * .27, mat=r if i % 2 else w, seg=36) for i in range(6)] + [cyl('base', 3.8, .8, at=(0, 0, 0), mat=M('#8a8f9a'), bevel=.1), cyl('gal', 2.2, .3, at=(0, 0, 15), mat=dw, bevel=.05), cyl('gl', 1.15, 1.8, at=(0, 0, 16), mat=M('#ffeeb0', 'gloss'), seg=12), lathe('dome', [(1.6, 0), (1.45, .4), (.8, 1.1), (.16, 1.5), (.1, 2.2), (0, 2.3)], at=(0, 0, 16.9), mat=r)]
    P += [curve('ra', [(2.1 * math.cos(i / 8 * math.tau), 2.1 * math.sin(i / 8 * math.tau), 15.9) for i in range(9)], .05, m=dw)] + [cyl('rp', .04, .9, at=(2.1 * math.cos(i / 12 * math.tau), 2.1 * math.sin(i / 12 * math.tau), 15.5), mat=dw, seg=6) for i in range(12)] + [box('win', (.6, .3, .9), at=(0, -2.75 + i * .52, 3.2 + i * 4.6), mat=M('#34557a', 'gloss'), bevel=.05) for i in range(3)] + [box('door', (1.2, .4, 2.1), at=(0, -3., 1.3), mat=dw, bevel=.08)]
    A.append(melt(P, 'lighthouse', dist=1.5))
    # clubhouse: long veranda, warm windows, clock gable
    cr = M('#fbf0dc'); rf = M('#3f6d78', 'satin'); gl = M('#ffd890', 'gloss'); P = [box('b', (13, 6, 3.4), at=(0, 0, 2), mat=cr, bevel=.05), box('pl', (15.4, 9.4, .5), at=(0, -.6, .25), mat=wd, bevel=.05)]
    P += [mesh('rf', [(-7.3, -4.9, 3.5), (7.3, -4.9, 3.5), (7.3, 3.6, 3.5), (-7.3, 3.6, 3.5), (-5.6, 0, 6.2), (5.6, 0, 6.2)], [(0, 1, 5, 4), (1, 2, 5), (2, 3, 4, 5), (3, 0, 4), (3, 2, 1, 0)], mat=rf, smooth=False), box('g', (3.6, 5.2, 3.2), at=(0, -1.6, 4.9), mat=cr, bevel=.04), mesh('gr', [(-2.3, -4.7, 6.2), (2.3, -4.7, 6.2), (2.3, 1, 6.2), (-2.3, 1, 6.2), (0, -4.7, 8.1), (0, 1, 8.1)], [(0, 1, 4), (2, 3, 5), (0, 4, 5, 3), (1, 2, 5, 4), (3, 2, 1, 0)], mat=rf, smooth=False), cyl('ck', .85, .12, at=(0, -4.25, 5.6), rot=(90, 0, 0), mat=M(W, 'gloss')), torus('cr', .85, .08, at=(0, -4.3, 5.6), rot=(90, 0, 0), mat=wd), box('h1', (.08, .05, .55), at=(0, -4.36, 5.8), mat=M(INK)), box('h2', (.4, .05, .08), at=(.18, -4.36, 5.6), mat=M(INK)), box('door', (1.8, .2, 2.4), at=(0, -3.02, 1.7), mat=dw, bevel=.05)]
    for x in (-5.2, -3.2, 3.2, 5.2): P += [box('wf', (1.4, .12, 1.8), at=(x, -3.02, 2.1), mat=M(W, 'satin'), bevel=.03), box('w', (1.15, .16, 1.5), at=(x, -3.03, 2.1), mat=gl), box('wb', (.07, .2, 1.5), at=(x, -3.04, 2.1), mat=M(W)), box('wb', (1.15, .2, .07), at=(x, -3.04, 2.1), mat=M(W))]
    for x in (-7, -4.7, -2.3, 2.3, 4.7, 7): P.append(cyl('col', .13, 3.1, at=(x, -4.6, 2), mat=M(W, 'satin'), seg=12))
    for a, b in ((-7, -2.3), (2.3, 7)): P += [box('rl', (b - a, .1, .1), at=((a + b) / 2, -4.6, 1.4), mat=M(W, 'satin'))] + [box('bp', (.06, .06, .9), at=(a + (b - a) * i / 9, -4.6, .95), mat=M(W, 'satin')) for i in range(10)]
    A.append(melt(P, 'clubhouse', dist=1.4))
    P = [grid('deck', lambda u, v: ((u - .5) * 2.2, (v - .5) * 14, .9 * math.sin(math.pi * v) + .1), 2, 24, wd)]; P[0].modifiers.new('s', 'SOLIDIFY').thickness = .16
    for i in range(24): y = (i / 23 - .5) * 13.6; z = .9 * math.sin(math.pi * (y / 14 + .5)); P.append(box('pk', (2.3, .5, .07), at=(0, y, z + .14), rot=(math.degrees(math.atan(.9 * math.pi / 14 * math.cos(math.pi * (y / 14 + .5)))), 0, 0), mat=wd if i % 2 else M('#aa7a50'), bevel=.015))
    for s in (-1, 1): P.append(curve('rail', [(s * 1.05, (v - .5) * 14, .9 * math.sin(math.pi * v) + 1.1) for v in (0, .25, .5, .75, 1)], .07, m=M('#c2452f', 'satin'))); P += [cyl('po', .07, 1.2, at=(s * 1.05, (i / 6 - .5) * 13.8, .9 * math.sin(math.pi * i / 6) + .55), mat=M('#c2452f', 'satin'), seg=10) for i in range(7)]
    A.append(melt(P, 'bridge', dist=.6))
    def rnd(x, y, z, s, a): v = mn.noise(Vector((x * s, y * s, z * s))); return 1 + a * v
    def arch(u, v):
        t = math.pi * u; R = 11; cx, cz = -math.cos(t) * R, math.sin(t) * R * 1.05 - 1.2; th = 2.5 + 2.2 * abs(math.cos(t)) ** 2; a = v * math.tau; k = rnd(cx * .9, math.cos(a) * 3, cz + math.sin(a) * 3, .22, .55) * (1 + .1 * math.sin(cz * 2.2)); nx, nz = -math.cos(t), math.sin(t); return (cx + nx * th * k * math.cos(a), th * k * .85 * math.sin(a), cz + nz * th * k * math.cos(a))
    a = grid('arch', arch, 60, 28, M('#c96a3c')); A.append(melt([a], 'arch', dist=3, paint=lambda co, n, c: tuple(q * (.72 + .5 * abs(math.sin(co.z * .9 + mn.noise(co * .2) * 2.2))) * (1.05 if n.z > .5 else 1) for q in (c if math.sin(co.z * .55 + 1) > -.3 else _l('#e2a070')))))
    ct = M('#4f9a56'); P = [lathe('c', [(0, 0), (.26, 0), (.3, .5), (.3, 2.6), (.22, 2.95), (0, 3.08)], mat=ct, seg=12)]
    for s, z, h in ((1, 1.2, 1.1), (-1, 1.6, .8)): P.append(curve('ar', [(s * .2, 0, z), (s * .75, 0, z + .05), (s * .85, 0, z + .35), (s * .85, 0, z + h)], .19, .17, m=ct, seg=10))
    P += [ball('fl', .1, at=(.05, 0, 3.12), scale=(1, 1, .7), mat=M('#ff6a9a'), seg=10), ball('fl', .08, at=(.85, 0, 2.38), scale=(1, 1, .7), mat=M('#ff6a9a'), seg=10)]; A.append(melt(P, 'cactus', dist=.5, paint=lambda co, n, c: tuple(q * (.8 + .32 * (math.sin(math.atan2(co.y, co.x) * 12) > 0)) for q in c) if c[1] > c[0] else c))
    P = [box('hull', (1.5, 5, .7), at=(0, 0, .2), mat=w, bevel=.3), box('trim', (1.56, 5.04, .12), at=(0, 0, .5), mat=r, bevel=.05), cyl('mast', .05, 6, at=(0, -.3, 3.3), mat=wd, seg=8), mesh('sail', [(0, -.4, .9), (0, 2.3, 1.), (0, -.35, 6.1), (.35, .7, 2.6)], [(0, 1, 3), (1, 2, 3), (2, 0, 3)], mat=M(W)), mesh('jib', [(0, -.5, .9), (0, -2.4, .7), (0, -.45, 5.3), (.25, -1.1, 2.2)], [(1, 0, 3), (0, 2, 3), (2, 1, 3)], mat=r)]; A.append(melt(P, 'boat', dist=.8))
    bg = M('#2f6f8f', 'satin'); P = [lathe('bag', [(0, 0), (.17, 0), (.18, .1), (.17, .75), (.2, .8), (.19, .86), (.15, .86), (.14, .6)], rot=(-12, 0, 0), mat=bg, seg=20), box('pk', (.2, .1, .3), at=(0, -.16, .3), rot=(-12, 0, 0), mat=M(W, 'satin'), bevel=.03), curve('st', [(0, .17, .75), (0, .3, .55), (0, .2, .2)], .02, m=M(W, 'satin'))]
    for i, c in enumerate(['#d8402c', '#ffd23c', '#23242e', '#dfe4ee', '#66c04a']): x = -.09 + .045 * i; y = .17 + (i % 2) * .05; P += [cyl('sf', .008, .5, at=(x, y, .98), rot=(-12, 0, 0), mat=M('#dfe4ee', 'metal'), seg=6), ball('hc', .055, at=(x, y + .055, 1.24), scale=(.8, 1.1, .8), mat=M(c, 'matte'), seg=12)]
    A.append(melt(P, 'bag', dist=.2)); P = [ball('t', .13, at=(0, 0, .09), scale=(1, 1, .8), mat=M('#ffffff', 'gloss'), seg=18), cyl('b', .06, .06, at=(0, 0, .02), mat=dw, seg=12)]; A.append(melt(P, 'marker', dist=.1))
    export('golf/props.glb')
    for o, p in zip(A, [(-16, 10, 0), (4, 12, 0), (-6, -2, 0), (-30, 24, 0), (6, -6, 0), (12, -3, 0), (9, -9, 0), (8, -9, 0)]): o.location = p
    preview(OUT + '/p_props.png', eye=(6, -24, 9), look=(-3, 6, 4), size=(960, 560), samples=16)
golfers(); clubs(); props()
