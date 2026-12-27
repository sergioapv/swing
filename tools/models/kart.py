# Kart Party: one kart, eight drivers and all the toys, sweets and garden things.   python3 tools/models/kart.py
import sys, math, random; sys.path.insert(0, 'tools'); from bl import *; from bl import _lin; import bmesh
PV = '/home/claude/qa/work/kart/'; prev = '--preview' in sys.argv; R = random.Random(4)
def rod(name, a, b, r, m, r2=None, seg=12, caps=True):
    a, b = Vector(a), Vector(b); d = b - a; o = cyl(name, r, d.length, mat=m, seg=seg, r2=r2); o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = Vector((0, 0, 1)).rotation_difference(d); o.location = (a + b) / 2
    if not caps: return [o]
    return [o, ball(name + 'a', r, at=a, mat=m, seg=seg), ball(name + 'b', r2 if r2 is not None else r, at=b, mat=m, seg=seg)]
def piv(o, p):
    apply(o); bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o; bpy.ops.object.transform_apply(location=True, rotation=True, scale=True); o.data.transform(Matrix.Translation(-Vector(p))); o.location = p; return o
def half(name, prof, at, mat, a0=-12, a1=192, n=14):      # part of a turned shape, closed at both ends (the seat)
    k = len(prof); V = [(r * math.cos(math.radians(a0 + (a1 - a0) * i / n)), r * math.sin(math.radians(a0 + (a1 - a0) * i / n)), z) for i in range(n + 1) for r, z in prof]
    F = [(i * k + j, (i + 1) * k + j, (i + 1) * k + (j + 1) % k, i * k + (j + 1) % k) for i in range(n) for j in range(k)] + [tuple(range(k)), tuple(n * k + j for j in reversed(range(k)))]
    o = mesh(name, V, F, at=at, mat=mat); bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(o.data); bm.free(); return o
KEEP = {'lollyR': .34, 'lollyB': .34, 'lollyP': .34, 'gumR': .42, 'gumG': .42, 'gumY': .42, 'donut': .4, 'cupcake': .5, 'cane': .75, 'flowerP': .42, 'flowerW': .4, 'flowerV': .42, 'tree': .6, 'balloon': .85, 'coin': .3, 'gift': .45, 'choco': .35, 'blockP': .5, 'blockR': .4, 'sail': .5, 'mill': 1, 'crayR': 1, 'crayB': 1, 'crayG': 1, 'cone': 1, 'paint': .6, 'trim': .5, 'tyre': .55, 'horn': 1}
def out(path, objs=None, keep=.62):                            # smaller files: no texture coordinates, one colour per corner point, fewer faces
    for o in bpy.data.objects:
        if o.type == 'MESH':
            bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o; bpy.ops.geometry.color_attribute_convert(domain='POINT', data_type='BYTE_COLOR'); k = KEEP.get(o.name, keep)
            if k < 1: m = o.modifiers.new('dec', 'DECIMATE'); m.ratio = k; apply(o)
            for u in list(o.data.uv_layers): o.data.uv_layers.remove(u)
    export(path, objs)
_ball = ball
def ball(name, r, seg=24, **k): return _ball(name, r, seg=max(6, round(seg * (.72 if seg > 12 else .86))), **k)
def J(objs, name, p=(0, 0, 0)):
    for o in objs:
        for m in o.modifiers:
            if m.type == 'BEVEL': m.segments = 2
    return piv(join(objs, name), p)

# ================= the kart =================
reset(); P = mat('paint', '#ffffff', rough=.22, coat=1); W = mat('cream', '#fff4e2', rough=.35); D = mat('dark', '#23242e', rough=.7); S = mat('steel', '#d8dde6', rough=.25, metal=1); Y = mat('gold', '#ffc83a', rough=.28, metal=.7); L = mat('lamp', '#fff2b8', rough=.2, emit=1); T = mat('tail', '#ff4040', rough=.3, emit=1)
p = [ball('nose', .5, at=(0, -.78, .36), scale=(.86, 1.05, .5), mat=P, seg=22), box('hull', (.92, 1.5, .26), at=(0, 0, .3), mat=P, bevel=.11)]
for s in (-1, 1): p += [ball('pod', .3, at=(s * .55, -.02, .36), scale=(.62, 1.42, .62), mat=P, seg=16), ball('fend', .3, at=(s * .6, .62, .56), scale=(.62, 1.0, .5), mat=P, seg=14)]
p.append(half('seat', [(.33, .0), (.44, .0), (.47, .16), (.46, .34), (.40, .44), (.34, .36), (.35, .16)], at=(0, .36, .42), mat=P))
p += [box('wing', (1.28, .28, .07), at=(0, .98, .96), rot=(-12, 0, 0), mat=P, bevel=.03)]
kp = J(p, 'paint')
q = [box('floor', (.9, 1.75, .1), at=(0, 0, .17), mat=D, bevel=.03), ball('grille', .2, at=(0, -1.25, .34), scale=(1.35, .35, .6), mat=D, seg=14), box('stripe', (.2, .5, .05), at=(0, -.82, .6), rot=(14, 0, 0), mat=W, bevel=.02), torus('bumpf', .5, .05, at=(0, -.84, .25), mat=S, seg=22, seg2=7), rod('ax', (-.62, -.72, .3), (.62, -.72, .3), .05, S, seg=7, caps=False)[0], rod('ax2', (-.62, .62, .34), (.62, .62, .34), .06, S, seg=7, caps=False)[0]]
for s in (-1, 1):
    q += [ball('lamp', .115, at=(s * .27, -1.13, .47), scale=(1, .6, 1), mat=L, seg=12), torus('lr', .115, .025, at=(s * .27, -1.14, .47), rot=(90, 0, 0), mat=Y, seg=14, seg2=6), ball('tl', .075, at=(s * .6, .92, .56), scale=(1, .5, 1), mat=T, seg=10), rod('st', (s * .4, .92, .5), (s * .46, .98, .94), .035, S, seg=7, caps=False)[0]]
    q += [cyl('ex', .085, .5, at=(s * .22, .95, .5), rot=(74, 0, 0), mat=S, seg=12, r2=.12), cyl('exi', .08, .02, at=(s * .22, 1.2, .572), rot=(74, 0, 0), mat=D, seg=12)]
q += [box('motor', (.56, .36, .3), at=(0, .78, .46), mat=D, bevel=.05)] + [box('fin', (.6, .04, .24), at=(0, .66 + i * .08, .56), mat=S, bevel=.01) for i in range(4)] + [torus('wheel', .17, .032, at=(0, -.42, .74), rot=(-58, 0, 0), mat=D, seg=18, seg2=7), rod('col', (0, -.42, .72), (0, -.62, .5), .03, S, seg=6, caps=False)[0], ball('cap', .06, at=(0, -.42, .745), mat=Y, seg=8), box('cush', (.5, .5, .12), at=(0, .16, .42), mat=W, bevel=.05)]
kq = J(q, 'trim')
def tyre(): return J([lathe('ty', [(.17, -.13), (.27, -.13), (.32, -.08), (.33, 0), (.32, .08), (.27, .13), (.17, .13)], rot=(0, 90, 0), mat=D, seg=20), lathe('rim', [(0, .10), (.05, .15), (.08, .11), (.18, .08), (.19, .13), (.17, .135)], rot=(0, 90, 0), mat=W, seg=16), lathe('rim2', [(0, -.1), (.18, -.1), (.17, -.13)], rot=(0, -90, 0), mat=W, seg=12)] + [ball('nut', .035, at=(.115, .125 * math.cos(a), .125 * math.sin(a)), mat=Y, seg=6) for a in [i * math.tau / 5 for i in range(5)]], 'tyre')
ty = tyre(); ty.location = (6, 0, 0); ao([kp, kq, ty], .75, 20, .7); ty.location = (0, 0, 0); out('kart/kart.glb')
kT = sum(len(o.data.loop_triangles) or len(o.data.polygons) for o in (kp, kq, ty)); print('kart faces', kT)
if prev:
    for x, y, r in ((.62, -.72, .92), (-.62, -.72, .92), (.62, .62, 1.05), (-.62, .62, 1.05)): c = ty.copy(); bpy.context.collection.objects.link(c); c.location = (x, y, .33 * r); c.scale = (r if x > 0 else -r, r, r)
    kp.data.materials[0].node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = _lin('#ff6a3a'); ty.hide_render = True; _ = 0; preview(PV + 'kart.png', eye=(3, -4, 2.4), look=(0, 0, .5), size=(560, 400), samples=12)

# ================= drivers: each has a body, a head and two arms, all with the same joints =================
reset(); BLK = mat('ink', '#15141c', rough=.15, coat=1); WH = mat('white', '#ffffff', rough=.3); PK = mat('tongue', '#ff6a7a', rough=.4); NECK = (0, .12, .9); SH = lambda s: (s * .27, .1, .8); HC = (0, .06, 1.27)
def eyes(x=.16, y=-.36, z=1.33, r=.095, white=False, X=0, pup=.7, lid=None):
    o = []
    for s in (-1, 1):
        if white: o += [ball('ew', r, at=(X + s * x, y, z), scale=(1, .55, 1.12), mat=WH, seg=14)]; o += [ball('ep', r * pup, at=(X + s * x * .92, y - r * .32, z), scale=(1, .5, 1.15), mat=BLK, seg=12), ball('eh', r * .22, at=(X + s * x * .92 + r * .2, y - r * .66, z + r * .3), mat=WH, seg=6)]
        else: o += [ball('ep', r, at=(X + s * x, y, z), scale=(.85, .5, 1.15), mat=BLK, seg=12), ball('eh', r * .3, at=(X + s * x + r * .25, y - r * .45, z + r * .4), mat=WH, seg=6)]
    return o
def smile(X, y, z, w=.1): return [ball('mo', w, at=(X, y, z), scale=(1.1, .4, .75), mat=BLK, seg=12), ball('to', w * .6, at=(X, y - w * .13, z - w * .3), scale=(1.1, .4, .6), mat=PK, seg=8)]
def arms(X, m, hand, r=.085, hr=.12, name='', wing=False):
    out = []
    for s, n in ((-1, 'armL'), (1, 'armR')):
        sh = (X + s * .27, .1, .8); el = (X + s * .4, -.12, .7); ha = (X + s * .17, -.38, .76); o = rod('ar', sh, el, r, m, seg=9) + rod('ar2', el, ha, r, m, r2=r * .9, seg=9) + [ball('ha', hr, at=ha, scale=(1, 1.1, 1) if not wing else (.7, 1.4, 1.1), mat=hand, seg=12)]; out.append(J(o, name + '_' + n, sh))
    return out
ALL = []
def driver(name, i, body, head, am, hand, **k): X = i * 4; ALL.extend([J(body, name + '_body'), J(head, name + '_head', (X, .12, .9))] + arms(X, am, hand, name=name, **k))
torso = lambda X, m, belly=None, sx=1., f=1.: [ball('to', .33, at=(X, .16, .66), scale=(sx, .86 * f, 1.0), mat=m, seg=16)] + ([ball('be', .27, at=(X, .02, .64), scale=(.95 * sx, .62 * f, .95), mat=belly, seg=14)] if belly else []) + sum([rod('leg', (X + s * .14, .02, .5), (X + s * .2, -.42, .48), .1, m, seg=8) + [ball('ft', .13, at=(X + s * .2, -.5, .5), scale=(.9, 1, 1.15), mat=belly or m, seg=10)] for s in (-1, 1)], [])
# 0 Pip, a red panda with a yellow scarf
X = 0; O = mat('rust', '#e8622a', rough=.7); CR = mat('fluff', '#fff0dc', rough=.8); BR = mat('cocoa', '#4a2418', rough=.7); YL = mat('scarf', '#ffd23a', rough=.6)
b = torso(X, O, BR) + [torus('sc', .22, .085, at=(X, .12, .92), mat=YL, seg=18, seg2=8), box('sce', (.13, .06, .34), at=(X + .2, .42, .86), rot=(-50, 20, 0), mat=YL, bevel=.02)] + [ball('tail%d' % j, .15 - .01 * j, at=(X + .1 + .05 * j, .5 + .1 * j, .62 + .13 * j), scale=(1.1, 1.1, .8), mat=O if j % 2 == 0 else BR, seg=12) for j in range(5)]
h = [ball('hd', .42, at=HC, scale=(1.12, .95, .92), mat=O, seg=22), ball('mz', .2, at=(X, -.27, 1.16), scale=(1.15, .8, .72), mat=CR, seg=14), ball('no', .055, at=(X, -.44, 1.23), scale=(1.3, .8, .9), mat=BLK, seg=8)] + eyes(.17, -.31, 1.33, .085, X=X) + smile(X, -.41, 1.1, .055)
for s in (-1, 1): h += [ball('br', .08, at=(X + s * .19, -.28, 1.5), scale=(1.2, .6, .7), mat=CR, seg=8), ball('ck', .13, at=(X + s * .36, -.16, 1.2), scale=(.8, .8, .9), mat=CR, seg=10), ball('ea', .16, at=(X + s * .34, .06, 1.62), scale=(1, .5, 1.1), mat=O, seg=12), ball('ei', .11, at=(X + s * .34, -.01, 1.62), scale=(1, .4, 1.1), mat=CR, seg=10)]
driver('pip', 0, b, h, BR, BR)
# 1 Lulu, an axolotl
X = 4; PI_ = mat('pinky', '#ff9ec4', rough=.35, coat=.6); DP = mat('frill', '#e8397e', rough=.5); LP = mat('blush', '#ffd6e6', rough=.4)
b = torso(X, PI_, LP) + rod('tl', (X, .4, .6), (X, .85, .75), .12, PI_, r2=.05, seg=10) + [ball('fin', .2, at=(X, .72, .84), scale=(.25, 1.2, .8), mat=DP, seg=10)]
h = [ball('hd', .42, at=(X, .06, 1.24), scale=(1.28, .98, .84), mat=PI_, seg=22)] + eyes(.3, -.29, 1.3, .075, X=X) + [ball('sm', .16, at=(X, -.335, 1.14), scale=(1.1, .3, .4), mat=DP, seg=12)]
for s in (-1, 1):
    h.append(ball('ch', .07, at=(X + s * .37, -.24, 1.15), scale=(1.2, .5, .7), mat=DP, seg=8))
    for a in (-22, 14, 50): d = Vector((s * math.cos(math.radians(a)), .25, math.sin(math.radians(a)))); c = Vector((X + s * .44, .12, 1.28)); h += rod('gl', c, c + d * .36, .05, DP, r2=.025, seg=7) + [ball('gf', .075, at=c + d * (.14 + .1 * j), scale=(1, .5, 1), mat=DP, seg=7) for j in range(3)]
driver('lulu', 1, b, h, PI_, PI_)
# 2 Bolt, a tin robot
X = 8; TL = mat('tin', '#25b8b0', rough=.3, metal=.55, coat=.4); GR = mat('gun', '#5a6478', rough=.35, metal=.8); GLO = mat('eye', '#8dfff0', rough=.2, emit=2.2); BU = mat('bulb', '#ffe27a', rough=.1, emit=2); RD = mat('red', '#ff4a3a', rough=.3, coat=.6)
b = [box('tb', (.56, .44, .52), at=(X, .16, .64), mat=TL, bevel=.09), box('pan', (.34, .04, .26), at=(X, -.07, .66), mat=WH, bevel=.02), ball('bt', .04, at=(X - .09, -.1, .7), mat=RD, seg=8), ball('bt2', .04, at=(X + .02, -.1, .7), mat=BU, seg=8), box('gg', (.24, .02, .05), at=(X, -.095, .6), mat=GR, bevel=.01), cyl('nk', .1, .14, at=(X, .12, .94), mat=GR, seg=12)] + sum([rod('leg', (X + s * .15, 0, .46), (X + s * .2, -.42, .46), .075, GR, seg=8) + [box('ft', (.2, .2, .26), at=(X + s * .2, -.5, .5), mat=TL, bevel=.05)] for s in (-1, 1)], [])
h = [box('hd', (.82, .66, .6), at=(X, .06, 1.27), mat=TL, bevel=.15), box('vis', (.64, .1, .36), at=(X, -.27, 1.3), mat=BLK, bevel=.09)] + [ball('ey', .085, at=(X + s * .15, -.32, 1.32), scale=(.9, .4, 1.25), mat=GLO, seg=12) for s in (-1, 1)] + [torus('ms', .07, .018, at=(X, -.318, 1.22), rot=(90, 0, 0), mat=GLO, seg=12, seg2=5), box('mk', (.2, .06, .075), at=(X, -.325, 1.265), mat=BLK), cyl('an', .022, .26, at=(X, .06, 1.68), mat=GR, seg=8), ball('bl', .095, at=(X, .06, 1.85), mat=BU, seg=14), torus('bk', .07, .02, at=(X, .06, 1.77), mat=GR, seg=12, seg2=6)] + [cyl('er', .13, .12, at=(X + s * .45, .06, 1.27), rot=(0, 90, 0), mat=RD, seg=16, bevel=.025) for s in (-1, 1)]
driver('bolt', 2, b, h, GR, TL)
# 3 Olive, an owl pilot
X = 12; PU = mat('plum', '#7a4ad8', rough=.7); LV = mat('lilac', '#d8c4ff', rough=.75); OR = mat('beak', '#ffa024', rough=.4); LE = mat('leather', '#8a4a24', rough=.5); GG = mat('goggle', '#9ae8ff', rough=.08, metal=.4)
b = torso(X, PU, LV, 1.08) + [ball('ftr', .06, at=(X + (j % 3 - 1) * .13, -.13 - .02 * (j < 3), .72 - .13 * (j // 3)), scale=(1, .4, .8), mat=PU, seg=7) for j in range(6)] + [box('tl', (.3, .3, .06), at=(X, .52, .56), rot=(25, 0, 0), mat=PU, bevel=.02)]
h = [ball('hd', .43, at=HC[:1] and (X, .06, 1.26), scale=(1.08, .95, .92), mat=PU, seg=22), cyl('bkk', .08, .16, at=(X, -.4, 1.2), rot=(115, 0, 0), mat=OR, seg=10, r2=.01)] + [ball('dsc', .2, at=(X + s * .17, -.245, 1.3), scale=(1, .55, 1.05), mat=LV, seg=16) for s in (-1, 1)] + eyes(.165, -.335, 1.31, .115, True, X, .72) + [torus('strap', .425, .04, at=(X, .06, 1.42), rot=(12, 0, 0), mat=LE, seg=24, seg2=6)]
for s in (-1, 1): h += [torus('gr', .12, .035, at=(X + s * .14, -.27, 1.57), rot=(65, 0, 0), mat=LE, seg=16, seg2=7), ball('gg', .115, at=(X + s * .14, -.27, 1.57), scale=(1, .6, 1), mat=GG, seg=12), cyl('tf', .1, .3, at=(X + s * .33, .08, 1.68), rot=(0, s * 24, 0), mat=PU, seg=9, r2=.01)]
driver('olive', 3, b, h, PU, LV, wing=True)
# 4 Gus, a walrus captain
X = 16; SL = mat('slate', '#7d8fb0', rough=.5, coat=.2); SB = mat('belly', '#c8d2e6', rough=.6); MU = mat('tash', '#f4e6d2', rough=.8); NV = mat('navy', '#1d2f6a', rough=.6)
b = torso(X, SL, SB, 1.2, 1.1) + [torus('nkc', .24, .06, at=(X, .12, .9), mat=NV, seg=18, seg2=7)]
h = [ball('hd', .43, at=(X, .06, 1.24), scale=(1.08, .98, .92), mat=SL, seg=22), ball('no', .075, at=(X, -.5, 1.24), scale=(1.3, .8, .9), mat=BLK, seg=9)] + eyes(.17, -.32, 1.36, .07, X=X)
for s in (-1, 1): h += [ball('mz', .17, at=(X + s * .12, -.34, 1.14), scale=(1.05, .85, .82), mat=MU, seg=14), cyl('tk', .045, .28, at=(X + s * .11, -.38, .94), rot=(180 + 8, 0, 0), mat=WH, seg=9, r2=.012), ball('ta', .1, at=(X + s * .27, -.37, 1.11), scale=(1.25, .6, .6), rot=(0, s * 28, 0), mat=MU, seg=10)]
h += [cyl('cap', .3, .14, at=(X, .04, 1.66), mat=WH, seg=20, r2=.38, bevel=.03), cyl('capb', .315, .09, at=(X, .04, 1.58), mat=NV, seg=20), ball('peak', .26, at=(X, -.24, 1.57), scale=(1, .8, .16), mat=NV, seg=14), ball('badge', .055, at=(X, -.32, 1.65), mat=mat('badge', '#ffc83a', rough=.25, metal=.8), seg=8)]
driver('gus', 4, b, h, SL, SL)
# 5 Tofu, a small snow monster
X = 20; SN = mat('snow', '#f6fbff', rough=.9); FC = mat('ice', '#6fc4f4', rough=.45); HN = mat('horn', '#ffb84a', rough=.4)
b = torso(X, SN, None, 1.12) + [ball('tf%d' % j, .12, at=(X + .27 * math.cos(j * 1.05), .16 + .24 * math.sin(j * 1.05), .5 + .12 * (j % 3)), mat=SN, seg=8) for j in range(6)]
h = [ball('hd', .43, at=(X, .08, 1.27), scale=(1.08, .95, 1), mat=SN, seg=20), ball('fc', .33, at=(X, -.13, 1.25), scale=(1, .78, .84), mat=FC, seg=18)] + eyes(.14, -.36, 1.32, .09, True, X, .75) + smile(X, -.375, 1.14, .085) + [box('th', (.045, .03, .05), at=(X + s * .05, -.415, 1.17), mat=WH) for s in (-1, 1)]
for j in range(15): a = j / 15 * math.tau; v = (X + .4 * math.cos(a), .02 + R.uniform(-.05, .08), 1.27 + .38 * math.sin(a)); h.append(cyl('ft', .1, .22, at=v, rot=(0, 90 - math.degrees(a), 0), mat=SN, seg=6, r2=.01))
for s in (-1, 1): h += [cyl('hn', .075, .26, at=(X + s * .22, .06, 1.72), rot=(0, s * 22, 0), mat=HN, seg=10, r2=.02)]
driver('tofu', 5, b, h, SN, FC, r=.1)
# 6 Prickle, a cactus in a pot
X = 24; GN = mat('cact', '#3fae4e', rough=.55); GD = mat('rib', '#2a8a42', rough=.6); PT = mat('pot', '#d8703a', rough=.7); FL = mat('petal', '#ff5aa0', rough=.45)
b = [lathe('pt', [(0, .4), (.27, .4), (.35, .72), (.4, .72), (.4, .84), (.33, .84), (.31, .78), (0, .78)], at=(X, .14, 0), mat=PT, seg=20), cyl('nk', .2, .3, at=(X, .12, .86), mat=GN, seg=14)] + [ball('dot', .045, at=(X + .33 * math.sin(a), .14 - .33 * math.cos(a), .6), mat=YL, seg=7) for a in (-.8, -.27, .27, .8)] + [ball('ft', .13, at=(X + s * .2, -.46, .48), scale=(.9, 1.2, .9), mat=GD, seg=10) for s in (-1, 1)]
h = [ball('hd', .4, at=(X, .08, 1.3), scale=(1, .92, 1.14), mat=GN, seg=20)] + [torus('rb', .375, .035, at=(X, .08, 1.3), rot=(90, 0, a), mat=GD, seg=24, seg2=5) for a in (35, 90, 145)] + eyes(.14, -.3, 1.34, .085, X=X) + smile(X, -.305, 1.17, .07) + [ball('ck', .05, at=(X + s * .25, -.26, 1.22), scale=(1.2, .4, .7), mat=FL, seg=8) for s in (-1, 1)]
for j in range(22): a = R.uniform(.7, 5.6) - math.pi / 2; z = R.uniform(-.3, .36); q_ = math.sqrt(max(0, 1 - (z / .456) ** 2)) * .4; d = Vector((math.cos(a) * q_, math.sin(a) * q_ * .92, z)); h += [cyl('sp', .012, .11, at=Vector((X, .08, 1.3)) + d * 1.08, mat=WH, seg=5, r2=.002)]; h[-1].rotation_euler = d.to_track_quat('Z', 'Y').to_euler()
h += [ball('pe', .1, at=(X + .1 * math.cos(a), .08 + .1 * math.sin(a), 1.79), scale=(1, .6, .45), rot=(0, -25, math.degrees(a)), mat=FL, seg=9) for a in [j * math.tau / 6 for j in range(6)]] + [ball('pc', .06, at=(X, .08, 1.82), mat=YL, seg=9)]
driver('prickle', 6, b, h, GN, GN, r=.095)
# 7 Nori, a narwhal
X = 28; BL = mat('sea', '#2f6fe0', rough=.35, coat=.6); LB = mat('foam', '#e4f2ff', rough=.5); HR = mat('spiral', '#fff0c0', rough=.3, coat=.5)
b = torso(X, BL, LB, 1.1) + rod('tl', (X, .42, .58), (X, .8, .72), .13, BL, r2=.06, seg=10) + [ball('fk', .16, at=(X + s * .13, .88, .8), scale=(1.2, .7, .3), rot=(0, 0, s * 28), mat=BL, seg=10) for s in (-1, 1)]
h = [ball('hd', .43, at=(X, .06, 1.25), scale=(1.1, 1, .9), mat=BL, seg=22), ball('jw', .33, at=(X, -.12, 1.11), scale=(1.1, .9, .7), mat=LB, seg=16)] + eyes(.26, -.27, 1.29, .08, X=X) + [ball('sm', .1, at=(X, -.415, 1.13), scale=(1.4, .3, .45), mat=BLK, seg=10), cyl('hn', .075, .56, at=(X, -.27, 1.8), rot=(24, 0, 0), mat=HR, seg=10, r2=.012)] + [torus('hr', .068 - .011 * j, .013, at=(X, -.17 - .043 * j, 1.62 + .095 * j), rot=(34, 0, 0), mat=mat('hrg%d' % j, '#f0a83a', rough=.3), seg=10, seg2=5) for j in range(5)] + [ball('ck', .05, at=(X + s * .3, -.28, 1.17), scale=(1.1, .5, .7), mat=FL, seg=8) for s in (-1, 1)]
driver('nori', 7, b, h, BL, BL, wing=True)
ao(ALL, .7, 16, .6); out('kart/drivers.glb'); print('driver faces', sum(len(o.data.polygons) for o in ALL))
if prev:
    for o in ALL: i = round((o.location.x if 'body' not in o.name else sum((v.co.x for v in o.data.vertices)) / len(o.data.vertices)) / 4); o.location.x += -i * 4 + (i % 4) * 1.5 - 2.25; o.location.z += (1 - i // 4) * 1.75
    preview(PV + 'drivers.png', eye=(1.2, -7.5, 2.6), look=(0, 0, 1.95), size=(1100, 760), samples=14)

# ================= things on and beside the tracks (metres in the game) =================
reset(); C = lambda n, c, r=.45, **k: mat(n, c, rough=r, **k); O = []
RED = C('red', '#ff4a4a', .3, coat=.6); BLU = C('blue', '#2f7bff', .35, coat=.5); YEL = C('yel', '#ffc928', .35, coat=.4); GRN = C('grn', '#35c26a', .4, coat=.3); WHT = C('wht', '#fffaf0', .45); INK = C('ink', '#20202c', .4); PNK = C('pnk', '#ff7ab8', .35, coat=.6); VIO = C('vio', '#8a5cf0', .4, coat=.4); WOOD = C('wood', '#d9a066', .6); BRN = C('choc', '#5a2c18', .4, coat=.3); GLD = C('gld', '#ffc23a', .2, metal=.85); TAN = C('tan', '#c98a4a', .9); CRM = C('crm', '#ffeccb', .6); GLS = C('gls', '#bdf4ff', .1, coat=1); STL = C('stl', '#cfd6e2', .25, metal=.8)
add = lambda n, L: O.append(J(L, n)) or O[-1]
# item present, coin
add('gift', [box('g', (1.5, 1.5, 1.3), at=(0, 0, .75), mat=VIO, bevel=.12), box('gl', (1.66, 1.66, .34), at=(0, 0, 1.42), mat=VIO, bevel=.1), box('r1', (1.7, .3, 1.66), at=(0, 0, .8), mat=YEL, bevel=.05), box('r2', (.3, 1.7, 1.66), at=(0, 0, .8), mat=YEL, bevel=.05)] + [torus('bw', .27, .1, at=(s * .28, 0, 1.86), rot=(90, 0, 0), mat=YEL, seg=16, seg2=7) for s in (-1, 1)] + [ball('kn', .16, at=(0, 0, 1.72), mat=YEL, seg=12)])
star = [(math.sin(i * math.pi / 5) * (.24 if i % 2 == 0 else .11), math.cos(i * math.pi / 5) * (.24 if i % 2 == 0 else .11)) for i in range(10)]
add('coin', [cyl('c', .5, .1, rot=(90, 0, 0), mat=GLD, seg=20, bevel=.03), torus('ct', .43, .05, rot=(90, 0, 0), mat=GLD, seg=20, seg2=6)] + [extrude('cs', star, .05, at=(0, y, 0), rot=(90, 0, 0), mat=WHT) for y in (.09, -.04)])
# items
add('bee', [ball('b%d' % i, r, at=(0, y, 0), scale=(1, .55, 1), mat=m, seg=14) for i, (y, r, m) in enumerate([(-.36, .3, YEL), (-.14, .42, INK), (.1, .44, YEL), (.32, .36, INK), (.5, .24, YEL)])] + [cyl('stg', .06, .24, at=(0, .7, 0), rot=(-90, 0, 0), mat=STL, seg=8, r2=.005), cyl('key', .035, .3, at=(0, .1, .55), mat=GLD, seg=7), torus('k1', .11, .04, at=(-.12, .1, .74), rot=(90, 0, 0), mat=GLD, seg=12, seg2=6), torus('k2', .11, .04, at=(.12, .1, .74), rot=(90, 0, 0), mat=GLD, seg=12, seg2=6)] + sum([[ball('ey', .1, at=(s * .15, -.56, .08), scale=(1, .6, 1.2), mat=INK, seg=9), ball('w', .36, at=(s * .48, .0, .32), scale=(1.2, .6, .12), rot=(0, -s * 24, s * 14), mat=GLS, seg=14), ball('an', .05, at=(s * .16, -.62, .42), mat=INK, seg=7)] for s in (-1, 1)], []))
add('ball', [ball('b', .62, mat=RED, seg=22), torus('t', .6, .06, mat=WHT, seg=26, seg2=6), torus('t2', .6, .06, rot=(90, 0, 0), mat=YEL, seg=26, seg2=6)])
add('jelly', [lathe('j', [(0, 0), (.95, 0), (1.0, .12), (.86, .55), (.7, .8), (.5, .88), (0, .86)], mat=C('jel', '#58e07a', .08, coat=1), seg=18), ball('c1', .16, at=(0, 0, .98), mat=RED, seg=12), cyl('pl', 1.15, .08, at=(0, 0, .02), mat=WHT, seg=22, bevel=.03)] + [ball('e', .1, at=(s * .26, -.78, .5), scale=(1, .5, 1.3), mat=INK, seg=9) for s in (-1, 1)])
add('fizz', [lathe('f', [(0, 0), (.26, 0), (.28, .06), (.27, .5), (.2, .66), (.1, .86), (.1, 1.0), (0, 1.0)], mat=C('soda', '#ff8a2a', .1, coat=1), seg=16), cyl('lb', .285, .26, at=(0, 0, .3), mat=WHT, seg=16), cyl('cp', .13, .09, at=(0, 0, 1.02), mat=BLU, seg=12), ball('d', .1, at=(0, -.28, .3), scale=(1, .4, 1), mat=RED, seg=8)])
add('muffin', [cyl('cupp', .42, .5, at=(0, 0, .25), mat=PNK, seg=16, r2=.56), lathe('top', [(.0, .46), (.62, .46), (.7, .6), (.6, .82), (.36, 1.0), (0, 1.06)], mat=TAN, seg=18)] + [ball('bb', .1, at=(.42 * math.cos(a), .42 * math.sin(a), .92), mat=BLU, seg=8) for a in (0, 1.3, 2.6, 3.9, 5.2)] + [ball('bt', .11, at=(0, 0, 1.06), mat=BLU, seg=8)])
add('horn', [lathe('hn', [(.05, 0), (.08, .5), (.16, .8), (.34, 1.0), (.36, 1.02), (.3, .98), (.06, .5)], rot=(68, 0, 0), mat=YEL, seg=16), torus('hb', .1, .05, at=(0, -.35, .14), rot=(-22, 0, 0), mat=RED, seg=14, seg2=6), ball('hp', .16, at=(0, .1, 0), mat=RED, seg=10)])
# bedroom
f = C('fur', '#d08a4e', .95); fl = C('fur2', '#f0c890', .95)
add('teddy', [ball('b', 6.4, at=(0, 0, 6), scale=(1, .85, 1.05), mat=f, seg=22), ball('t', 4.4, at=(0, -2.4, 5.8), scale=(1, .8, 1.05), mat=fl, seg=18), ball('h', 5.2, at=(0, -.4, 15.4), scale=(1.1, .95, .95), mat=f, seg=22), ball('m', 2.1, at=(0, -4.8, 14.4), scale=(1.1, .8, .85), mat=fl, seg=14), ball('n', .75, at=(0, -6.4, 15.1), scale=(1.3, .7, .9), mat=INK, seg=10), box('bow1', (2.6, .8, 1.8), at=(-1.6, -4.4, 11), rot=(0, 24, 0), mat=RED, bevel=.35), box('bow2', (2.6, .8, 1.8), at=(1.6, -4.4, 11), rot=(0, -24, 0), mat=RED, bevel=.35), ball('bk', .8, at=(0, -4.8, 11), mat=RED, seg=10)] + sum([[ball('e', 1.9, at=(s * 4.3, 0, 19.2), scale=(1, .55, 1), mat=f, seg=14), ball('ei', 1.2, at=(s * 4.3, -.8, 19.2), scale=(1, .4, 1), mat=fl, seg=12), ball('y', .62, at=(s * 2, -5.0, 16.2), scale=(1, .5, 1.15), mat=INK, seg=10), ball('a', 2.3, at=(s * 6.6, -2.2, 7.6), scale=(.95, .95, 1.7), rot=(-30, s * -30, 0), mat=f, seg=14), ball('l', 2.8, at=(s * 4.4, -6.2, 2.6), scale=(.95, 1.55, .95), rot=(0, 0, s * 14), mat=f, seg=14), ball('p', 1.9, at=(s * 5.3, -10.2, 2.7), scale=(1, .3, 1), rot=(0, 0, s * 14), mat=fl, seg=12)] for s in (-1, 1)], []))
for ch, m1, m2 in (('K', RED, WHT), ('P', BLU, WHT), ('A', YEL, WHT), ('R', GRN, WHT)): add('block' + ch, [box('b', (6, 6, 6), at=(0, 0, 3), mat=WOOD, bevel=.35)] + [box('f', (4.9, .3, 4.9) if k < 2 else (.3, 4.9, 4.9), at=((0, -3, 3), (0, 3, 3), (-3, 0, 3), (3, 0, 3))[k], mat=m1, bevel=.1) for k in range(4)] + [text('t', ch, 4.6, .3, at=((0, -3.2, 3), (0, 3.2, 3), (-3.2, 0, 3), (3.2, 0, 3))[k], rot=(90, 0, (0, 180, -90, 90)[k]), mat=m2, bevel=0) for k in range(4)])
def crayon(n, m): add(n, [cyl('c', .9, 9, at=(0, 0, .9), rot=(90, 0, 0), mat=m, seg=14), cyl('p', .9, 1.7, at=(0, -5.3, .9), rot=(90, 0, 0), mat=m, seg=14, r2=.28)] + [cyl('w', .94, w, at=(0, y, .9), rot=(90, 0, 0), mat=INK if w < 1 else WHT, seg=14) for y, w in ((3.3, .4), (-3.3, .4), (0, 2.6))])
crayon('crayR', RED); crayon('crayB', BLU); crayon('crayG', GRN)
add('duck', [ball('b', 4, at=(0, .4, 3.2), scale=(1, 1.25, .85), mat=YEL, seg=20), ball('h', 2.7, at=(0, -2.8, 8), mat=YEL, seg=18), ball('t', 1.6, at=(0, 5.2, 4.8), scale=(.8, 1, .9), mat=YEL, seg=10), ball('bk', 1.3, at=(0, -5.5, 7.5), scale=(1.2, 1, .45), mat=RED, seg=12)] + [ball('w', 2.1, at=(s * 3.6, 1, 3.9), scale=(.4, 1.3, .8), mat=YEL, seg=12) for s in (-1, 1)] + [ball('e', .5, at=(s * 1.3, -4.9, 8.8), scale=(1, .6, 1.2), mat=INK, seg=8) for s in (-1, 1)])
wh = lambda x, y, r, m: cyl('w', r, .5, at=(x, y, r), rot=(0, 90, 0), mat=m, seg=16, bevel=.08)
add('loco', [box('b', (3.4, 7.6, 1), at=(0, 0, 1.5), mat=INK, bevel=.2), cyl('bo', 1.45, 4.6, at=(0, -1.3, 3.3), rot=(90, 0, 0), mat=BLU, seg=18, bevel=.2), box('cb', (3.4, 2.6, 3.6), at=(0, 2.4, 3.7), mat=RED, bevel=.25), box('rf', (3.9, 3.2, .4), at=(0, 2.4, 5.7), mat=YEL, bevel=.15), box('wn', (3.5, 1.4, 1.3), at=(0, 2.4, 4.4), mat=GLS, bevel=.1), cyl('ch', .5, 1.6, at=(0, -2.6, 5.3), mat=YEL, seg=14, r2=.8), ball('dm', .7, at=(0, -.6, 4.8), mat=GLD, seg=12), ball('ns', .8, at=(0, -3.9, 3.3), scale=(1, .5, 1), mat=RED, seg=12)] + [wh(s * 1.8, y, 1.15, YEL) for s in (-1, 1) for y in (-2.4, 0, 2.4)] + [ball('ey', .42, at=(s * .65, -3.7, 4.2), scale=(1, .5, 1.2), mat=INK, seg=8) for s in (-1, 1)])
add('wagon', [box('b', (3.6, 5.6, 2.2), at=(0, 0, 2.6), mat=GRN, bevel=.25), box('i', (3, 5, .2), at=(0, 0, 3.7), mat=INK), ball('l1', 1.2, at=(-.4, -1.2, 4), mat=RED, seg=12), ball('l2', 1.1, at=(.5, 1.0, 4), mat=YEL, seg=12)] + [wh(s * 1.8, y, 1.0, YEL) for s in (-1, 1) for y in (-1.6, 1.6)])
# sweets
def lolly(n, a, b):
    L = [cyl('st', .35, 11, at=(0, 0, 5.5), mat=WHT, seg=9), cyl('d', 4, 1.3, at=(0, 0, 13.5), rot=(90, 0, 0), mat=a, seg=24, bevel=.4)]
    for y in (-.72, .72): pts = [(math.cos(t) * r, y, 13.5 + math.sin(t) * r) for t, r in [(i * .5, .35 + i * .115) for i in range(30)]]; L += [rod('s', pts[i], pts[i + 1], .32, b, seg=5, caps=False)[0] for i in range(29)]
    add(n, L)
lolly('lollyR', RED, WHT); lolly('lollyB', C('lb', '#28c8d8', .25, coat=.8), YEL); lolly('lollyP', VIO, PNK)
cc = [(0, 0, z) for z in (0, 2, 4, 6, 8, 10)] + [(2.2 - 2.2 * math.cos(a), 0, 10 + 2.2 * math.sin(a)) for a in [i * math.pi / 7 for i in range(1, 8)]] + [(4.4, 0, 8.8)]; L = []
for i in range(len(cc) - 1):
    a, b = Vector(cc[i]), Vector(cc[i + 1]); n = max(1, round((b - a).length)); L += [rod('c', a.lerp(b, j / n), a.lerp(b, (j + 1) / n), .62, RED if (i * 2 + j) % 2 else WHT, seg=10, caps=False)[0] for j in range(n)]
add('cane', L + [ball('e', .62, at=(4.4, 0, 8.8), mat=WHT, seg=10)])
for n, m in (('gumR', RED), ('gumG', GRN), ('gumY', YEL)): add(n, [lathe('g', [(0, 0), (1.9, 0), (2.05, .4), (1.7, 2.1), (1.1, 2.9), (0, 3.2)], mat=m, seg=16)] + [ball('s', .13, at=((q := 1.95 - .32 * z) * math.cos(a), q * math.sin(a), z), mat=WHT, seg=6) for a, z in [(R.uniform(0, 6.28), R.uniform(.3, 2.2)) for _ in range(16)]])
add('donut', [torus('d', 3.2, 1.5, at=(0, 0, 4.4), rot=(90, 0, 0), mat=TAN, seg=26, seg2=12), torus('i', 3.2, 1.45, at=(0, -.34, 4.4), rot=(90, 0, 0), mat=PNK, seg=26, seg2=12)] + [ball('s', .3, at=((3.2 + d) * math.cos(a), -1.68, 4.4 + (3.2 + d) * math.sin(a)), scale=(1.6, .6, .6), rot=(0, R.uniform(0, 180), 0), mat=[YEL, BLU, WHT, GRN][i % 4], seg=7) for i, (a, d) in enumerate([(i * .33, R.uniform(-.55, .55)) for i in range(19)])])
add('cupcake', [cyl('c', 2.6, 3.4, at=(0, 0, 1.7), mat=BLU, seg=18, r2=3.5)] + [torus('w%d' % i, r, .95, at=(0, 0, z), mat=CRM, seg=20, seg2=8) for i, (r, z) in enumerate([(2.7, 3.7), (1.9, 4.9), (1.05, 6.0)])] + [ball('t', 1.1, at=(0, 0, 6.8), mat=CRM, seg=12), ball('ch', .95, at=(0, 0, 8), mat=RED, seg=12)])
add('cone', [cyl('c', .2, 6, at=(0, 0, 3), mat=TAN, seg=14, r2=2.4), ball('s1', 2.7, at=(0, 0, 7), scale=(1, 1, .9), mat=PNK, seg=16), ball('s2', 2.2, at=(0, 0, 9.8), mat=C('mint', '#a8f0d0', .5), seg=14), ball('c2', .7, at=(0, 0, 12), mat=RED, seg=9)])
add('choco', [box('c', (5.6, 1.2, 8), at=(0, 0, 4), mat=BRN, bevel=.2)] + [box('q', (2.2, .5, 2.1), at=(x, y, z), mat=BRN, bevel=.25) for x in (-1.3, 1.3) for z in (1.6, 4.1, 6.6) for y in (-.7, .7)])
add('jaw', [ball('b', 2.2, mat=WHT, seg=20), torus('t1', 2.05, .4, mat=PNK, seg=24, seg2=6), torus('t2', 1.75, .38, at=(0, 0, 1.15), mat=BLU, seg=20, seg2=6), torus('t3', 1.75, .38, at=(0, 0, -1.15), mat=YEL, seg=20, seg2=6)])
# sky garden
SO = C('soil', '#8a5a3c', .95); G2 = C('leaf', '#3fa850', .8); G3 = C('leaf2', '#7ed05a', .8)
def flower(n, m, k): add(n, [rod('s', (0, 0, 0), (.3, 0, 9), .28, G2, seg=7, caps=False)[0], ball('lf', 1.7, at=(1.5, 0, 3), scale=(1, .5, .16), rot=(0, -32, 0), mat=G3, seg=10), ball('lf2', 1.7, at=(-1.2, .3, 4.4), scale=(1, .5, .16), rot=(0, 32, 0), mat=G3, seg=10), ball('c', 1.25, at=(.3, -.35, 9.4), scale=(1, .6, 1), mat=YEL, seg=12)] + [ball('p', 1.4, at=(.3 + 2.1 * math.cos(a), 0, 9.4 + 2.1 * math.sin(a)), scale=(1.1, .3, .75), rot=(0, -math.degrees(a), 0), mat=m, seg=10) for a in [i * math.tau / k for i in range(k)]])
flower('flowerP', PNK, 8); flower('flowerW', WHT, 9); flower('flowerV', VIO, 7)
add('tree', [cyl('t', .8, 5, at=(0, 0, 2.5), mat=SO, seg=9, r2=.55)] + [ball('b%d' % i, r, at=p, mat=m, seg=14) for i, (p, r, m) in enumerate([((0, 0, 8), 3.4, G2), ((2.1, -.8, 6.6), 2.2, G3), ((-2.1, .6, 6.9), 2.3, G3), ((.3, .3, 10.6), 2.2, G3)])])
add('balloon', [lathe('b%d' % i, [(1.1, 0), (3.6, 3.4), (5, 6.4), (5.2, 8.6), (4.2, 11.4), (2.2, 13.1), (0, 13.6)], mat=m, seg=1) if 0 else ball('b', 5.4, at=(0, 0, 9), scale=(1, 1, 1.1), mat=m, seg=22) for i, m in enumerate([RED])] + [torus('s%d' % i, 5.2 * math.cos(a), .5, at=(0, 0, 9 + 5.9 * math.sin(a)), mat=YEL if i % 2 else WHT, seg=26, seg2=6) for i, a in enumerate((-.5, 0, .5))] + [box('bk', (2.4, 2.4, 1.8), at=(0, 0, .4), mat=WOOD, bevel=.3)] + [rod('r', (x, y, 1.2), (x * 2.1, y * 2.1, 5), .07, INK, seg=5, caps=False)[0] for x in (-1, 1) for y in (-1, 1)])
add('mill', [lathe('t', [(0, 0), (4.4, 0), (3.2, 12), (3.4, 12.4), (0, 12.4)], mat=WHT, seg=14), lathe('r', [(3.9, 12.2), (2.2, 15.2), (0, 16.4)], mat=RED, seg=14), box('d', (2, .6, 3.4), at=(0, -4.2, 1.7), mat=BLU, bevel=.2)] + [cyl('b', .8, 1.6, at=(0, -4, 12.6), rot=(90, 0, 0), mat=GLD, seg=12)])
add('sail', [ball('h', .9, mat=GLD, seg=10)] + sum([[box('a', (.35, .3, 10.4), at=(5.2 * math.sin(a), 0, 5.2 * math.cos(a)), rot=(0, math.degrees(a), 0), mat=WOOD, bevel=.08), box('s', (2.3, .12, 7), at=(6.4 * math.sin(a) + 1.1 * math.cos(a), 0, 6.4 * math.cos(a) - 1.1 * math.sin(a)), rot=(0, math.degrees(a), 0), mat=m, bevel=.03)] for a, m in ((0, RED), (math.pi / 2, YEL), (math.pi, BLU), (math.pi * 1.5, GRN))], []))
add('plane', [ball('f', 1.3, at=(0, 0, 0), scale=(.8, 3, .85), mat=RED, seg=16), box('w1', (10, 1.9, .2), at=(0, -.6, 1.5), mat=YEL, bevel=.09), box('w2', (10, 1.9, .2), at=(0, -.6, -.6), mat=YEL, bevel=.09), box('t', (3.6, 1.1, .18), at=(0, 3.4, .2), mat=YEL, bevel=.07), box('v', (.18, 1.2, 1.5), at=(0, 3.4, .9), mat=BLU, bevel=.07), ball('n', .6, at=(0, -3.8, 0), mat=GLD, seg=10)] + [rod('s', (x, -.6, -.6), (x, -.6, 1.5), .08, INK, seg=5, caps=False)[0] for x in (-3.8, 3.8, -1.2, 1.2)])
for i, o in enumerate(O): o.location = (i % 8 * 40, i // 8 * 40, 0)
ao(O, .6, 10, 3.); out('kart/props.glb'); print('prop faces', {o.name: len(o.data.polygons) for o in O})
if prev:
    big = {'gift': 4, 'coin': 5, 'bee': 6, 'ball': 6, 'jelly': 5, 'fizz': 7, 'muffin': 6, 'horn': 7}
    for i, o in enumerate(O): o.scale = [big.get(o.name, .8)] * 3; o.location = (i % 9 * 15, -(i // 9) * 19, 0)
    preview(PV + 'props.png', eye=(60, -150, 74), look=(60, -40, 2), size=(1200, 760), samples=8)
