"""Football and Goalkeeper: the players (js/soccer.js). python3 tools/models/soccer.py [name…] [--prev]
Same skeleton as the fighting games. Every piece of kit is its own material (shirt, sleeve, shorts, sock, boot, skin, hair, glove, eye) painted white × contact shadow,
so the game can dress one model in any team's colours and melt it into a single skinned mesh."""
from blades_lib import *
import blades_lib as BL
PREV = '--prev' in sys.argv; ONLY = [a for a in sys.argv[1:] if not a.startswith('-')]; OUT = '/home/claude/qa/work/field/'
for n, k in dict(shirt=dict(rough=.8), sleeve=dict(rough=.8), shorts=dict(rough=.8), sock=dict(rough=.9), boot=dict(rough=.3), hair=dict(rough=.7), glove=dict(rough=.6), trim=dict(rough=.7)).items(): CLS[n] = k
W = '#ffffff'
_ball = BL.ball; BL.ball = lambda n, r, *a, seg=24, **k: _ball(n, r, *a, seg={'ew': 10, 'ei': 10, 'ep': 8, 'eg': 6, 'lid': 10}.get(n, seg), **k)      # small faces: far fewer triangles
def player(name, hair, gk=False, m=1., skin='#ffffff', fem=False):
    c = Char(h=1.80 if not fem else 1.74, sw=.19 * (.94 if fem else 1), hw=.098, arm=(.285, .26), leg=(.44, .43), head=1.12, adeg=62); J, d, T = c.J, c.d, c.T; hp, ch, sx, sz = J['hips'], J['chest'], J['armL'][0], J['armL'][2]; hw = J['legL'][0]
    # jersey: loose at the waist, short (or long) sleeves in their own colour
    c.blob('jersey', [ell((0, 0, hp[2] + .045), (.165, .118, .11), bone='hips', k=.05), ell((0, .004, J['spine'][2] + .03), (.15 * (.86 if fem else 1), .112, .16 * T), bone='spine', k=.06), ell((0, .012, ch[2] + .07 * T), (sx * .93, .125, .17 * T), bone='chest', k=.05), *sym(cap((.03, .02, sz + .045), (sx * .85, .012, sz + .012), .05, .055, bone='chest', k=.05))] + (sym(ell((sx * .4, -.08, ch[2] + .08 * T), (.07, .055, .06), bone='chest', k=.05)) if fem else []) + [rbox((0, 0, hp[2] - .16), (.4, .4, .12), .01, bone='hips', op='-', k=.012)], W, 'shirt', h=.0145, tris=1100, soft=.04)
    end = J['armL'] + d * (.185 if not gk else .28); c.blob('sleeves', sym(ell(J['armL'] + A(.004, 0, 0), A(.072, .074, .076) * m, bone='armL', k=.03), cap(J['armL'], end, .066 * m, .068 * m if not gk else .056, bone='armL', k=.03), *([cap(J['foreL'], J['handL'] - d * .03, .054, .045, bone='foreL', k=.03)] if gk else [])), W, 'sleeve', h=.0125, tris=700 if gk else 560, soft=.03)
    if not gk: c.mirror(torus('hem', .067 * m, .0085, at=end, rot=(0, 90 + 62, 0), seg=14, seg2=5), 'armL', W, 'trim')
    c.rigid(torus('coll', .068, .0125, at=J['neck'] + A(0, -.006, .018), rot=(8, 0, 0), seg=18, seg2=6), 'chest', W, 'trim')
    if not gk: c.blob('arms', sym(cap(J['armL'] + d * .12, J['foreL'], .046 * m, .04 * m, bone='armL', k=.03), cap(J['foreL'], J['handL'] - d * .01, .041 * m, .029, bone='foreL', k=.03)), W, 'skin', h=.0125, tris=520, soft=.03)
    # shorts, thighs, socks, boots
    c.blob('shorts', [ell((0, 0, hp[2] - .015), (.168, .122, .11), bone='hips', k=.04), *sym(cap(J['legL'] + A(.004, 0, -.02), J['legL'] + A(.016, -.002, -.27), .098, .112, bone='legL', k=.035)), rbox((0, 0, hp[2] - .5), (.5, .4, .16 + .0), .01, bone='hips', op='-', k=.01)], W, 'shorts', h=.015, tris=760, soft=.035)
    c.blob('thighs', sym(cap(J['legL'] + A(0, 0, -.12), J['shinL'] + A(0, 0, .03), .08 * m, .056 * m, bone='legL', k=.03), ell(J['shinL'] + A(0, -.012, .012), (.055, .058, .062), bone='shinL', k=.03), cap(J['shinL'], J['shinL'] + A(0, 0, -.09), .052, .054, bone='shinL', k=.03)), W, 'skin', h=.014, tris=560, soft=.03)
    k0, F = J['shinL'], J['footL']; c.blob('socks', sym(cap(k0 + A(0, .004, -.085), F + A(0, .0, .2), .0605, .064, bone='shinL', k=.02), ell(k0 + A(0, .022, -.16), (.056, .06, .09), bone='shinL', k=.03), cap(F + A(0, 0, .2), F + A(0, .0, .01), .06, .041, bone='shinL', k=.03)), W, 'sock', h=.013, tris=560, soft=.03); c.mirror(torus('stop', .0615, .009, at=tuple(k0 + A(0, .004, -.095)), seg=16, seg2=5), 'shinL', W, 'trim')
    c.blob('boots', sym(ell(F + A(.004, -.05, -.035), (.05, .118, .044), bone='footL', k=.03), ell(F + A(0, .03, -.025), (.042, .05, .05), bone='footL', k=.02), ell(F + A(.004, -.05, -.066), (.052, .122, .016), bone='footL', k=.008)), W, 'boot', h=.0125, tris=520, soft=.02)
    c.rigid(cyl('neckc', .052, .11, at=J['neck'] + A(0, .004, .03), seg=14), 'neck', W, 'skin')
    if gk:
        S = [ell(J['handL'] + d * .055, A(.03, .058, .055) * 1.15, bone='handL', k=.02), cap(J['handL'] - d * .05, J['handL'] + d * .01, .047, .044, bone='handL', k=.02)]; g = A(0, -1, 0)
        for i in range(4): a = J['handL'] + d * .09 + g * (.045 - i * .03); S.append(cap(a, a + d * (.085 - abs(i - 1.4) * .012) + g * (.012 - i * .008), .0185, .0165, bone='handL', k=.012))
        S.append(cap(J['handL'] + d * .03 + g * .055, J['handL'] + d * .085 + g * .1, .0185, .016, bone='handL', k=.015)); c.blob('gloves', sym(*S), W, 'glove', h=.0105, tris=1100, soft=.02)
    else: c.fist(W, 'skin', s=.95, tris=260)
    H = c.J['head']; c.face(W, r=.122, tris=900, jaw=.72 if fem else .85, brow='#201812', eye=.031, iris='#4a3a2a', blush=0, mouth=.034, lip='#8a4a44', wide=.96)
    q = lambda x, y, z: H + A(x, y, z + .128 * 1.12)
    if hair == 'short': S = [ell(q(0, .026, .036), (.122, .122, .108), bone='head', k=.02), ell(q(0, -.07, .096), (.088, .05, .04), bone='head', k=.03), ell(q(.03, -.06, .118), (.07, .05, .03), rot=(0, 14, 0), bone='head', k=.02), rbox(q(0, -.13, -.0), (.3, .115, .066), .02, bone='head', k=.02, op='-')]
    elif hair == 'curly':
        import random; R = random.Random(4); S = [ell(q(0, .03, .045), (.122, .115, .105), bone='head', k=.02)]
        for i in range(34): a = R.random() * math.tau; e = R.random() ** .7; S.append(ell(q(math.cos(a) * .112 * math.sqrt(1 - e * e * .8), .026 + math.sin(a) * .108 * math.sqrt(1 - e * e * .8), .05 + e * .1), (.034, .034, .034), bone='head', k=.012))
        S.append(rbox(q(0, -.135, -.02), (.3, .1, .07), .02, bone='head', k=.02, op='-'))
    elif hair == 'tail': S = [ell(q(0, .022, .03), (.119, .12, .104), bone='head', k=.02), ell(q(0, .135, .075), (.034, .04, .034), bone='head', k=.02), cap(q(0, .16, .07), q(0, .2, -.05), .034, .036, bone='head', k=.03), cap(q(0, .2, -.05), q(0, .175, -.16), .036, .014, bone='head', k=.03), rbox(q(0, -.14, -.0), (.3, .115, .075), .02, bone='head', k=.02, op='-')]
    else: S = [ell(q(0, .02, .03), (.119, .119, .106), bone='head', k=.01), ell(q(0, .02, .14), (.028, .1, .035), bone='head', k=.02), rbox(q(0, -.135, -.0), (.3, .11, .085), .02, bone='head', k=.02, op='-')]
    c.blob('hair', S, W, 'hair', h=.0105, tris=760, soft=.02)
    if PREV: c.finish(None, OUT + 'sc_' + name + '.png', eye=(1.5, -3.6, 1.5), look=(0, 0, .92), size=(420, 640))
    else: c.finish('soccer/' + name + '.glb')
def extras():
    """shirt numbers 1…11, flat, about 26 cm tall, facing +y (the player's back)"""
    reset(); m = mat('num', W); O = []
    for i in range(1, 12):
        o = text('n%d' % i, str(i), .3, .004, mat=m, bevel=0); o.data.transform(Matrix.Rotation(math.radians(180), 4, 'Z') @ Matrix.Rotation(math.radians(90), 4, 'X')); d = o.modifiers.new('d', 'DECIMATE'); d.ratio = .5; apply(o); o.name = o.data.name = 'n%d' % i; O.append(o)
    BL.export('soccer/nums.glb', O)
def glove():
    """the goalkeeper's left glove as its owner sees it (back of the hand towards -y, fingers up, thumb to +x); 'fing' curls round its own origin at the knuckles"""
    reset(); lime = mat('lime', '#cdf22a', rough=.5, coat=.15); navy = mat('navy', '#16204a', rough=.55); foam = mat('foam', '#ff6a2a', rough=.5, coat=.2); white = mat('white', '#f6f8ff', rough=.5)
    def skin(n, S, m, h=.0052, tris=2600):
        V, F = surface(S, h); o = mesh(n, [tuple(v) for v in V], [tuple(int(i) for i in f) for f in F], mat=m); d = o.modifiers.new('d', 'DECIMATE'); d.ratio = min(1, tris / (2 * len(F))); apply(o)
        for q in o.data.polygons: q.use_smooth = True
        return o
    FX = [-.078, -.027, .026, .076]; FL = [.098, .128, .134, .112]; KZ = .085
    palm = skin('palmskin', [ell((0, .004, 0), (.104, .05, .112), k=.02), rbox((0, .004, .05), (.1, .043, .05), .036, k=.03), cap((0, 0, -.07), (0, 0, -.13), .068, .062, k=.03), cap((.085, -.008, -.03), (.135, -.022, .035), .036, .034, k=.03), cap((.135, -.022, .035), (.146, -.03, .078), .034, .029, k=.02)], lime)
    P = [palm]
    # padded back: a dark panel with three raised orange ribs, wrist strap with tab, cuff
    pan = skin('pan', [ell((-.006, -.03, .012), (.074, .03, .078), k=.01)], navy, .006, 700); P.append(pan)
    for i, x in enumerate((-.045, -.006, .033)): P.append(skin('rib%d' % i, [cap((x * .8, -.055, -.03), (x * 1.15, -.053, .052), .0095, .0115, k=.01)], foam, .0045, 260))
    P.append(lathe('cuff', [(.058, -.215), (.069, -.213), (.0735, -.2), (.072, -.17), (.0685, -.13), (.06, -.125)], mat=navy, seg=30)); P.append(lathe('strap', [(.069, -.168), (.0775, -.165), (.0775, -.132), (.069, -.129)], mat=foam, seg=30)); P.append(box('tab', (.05, .012, .03), at=(-.02, -.077, -.149), rot=(0, 0, -14), mat=white, bevel=.005)); P.append(torus('trim', .0735, .0045, at=(0, 0, -.203), mat=white, seg=30, seg2=6))
    F = []
    for i, x in enumerate(FX):
        a = (i - 1.6) * .06; e = (x + a * FL[i], -.012, KZ + FL[i]); m = (x + a * FL[i] * .5, -.016, KZ + FL[i] * .5); F.append(skin('f%d' % i, [cap((x, 0, KZ - .02), m, .0305, .0295, k=.01), cap(m, e, .0295, .0255, k=.01)], lime, .0052, 620))
        u = lambda q, y: (x + a * FL[i] * q, y, KZ + FL[i] * q); F.append(skin('fr%d' % i, [cap(u(.24, -.033), u(.52, -.0435), .0115, .0115, k=.01), cap(u(.52, -.0435), u(.9, -.0385), .0115, .0095, k=.01)], navy, .0045, 260))
    ao(P + F, strength=.75, samples=24, dist=.12); palm = join(P, 'palm'); fing = join(F, 'fing'); fing.data.transform(Matrix.Translation((0, 0, -KZ))); fing.location = (0, 0, KZ)
    if PREV: preview(OUT + 'glove.png', eye=(.12, -.85, .1), look=(0, 0, .02), size=(520, 560), samples=16)
    else: BL.export('soccer/glove.glb', [palm, fing])
P = dict(ace=('short',), curl=('curly',), pony=('tail', False, .92, W, True), keep=('short', True))
for n, a in P.items():
    if not ONLY or n in ONLY: player(n, *a)
if not PREV and (not ONLY or 'nums' in ONLY): extras()
if 'glove' in ONLY or (not ONLY and not PREV): glove()
