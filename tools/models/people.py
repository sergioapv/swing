"""The people on stage in Conductor and Air Drums: body parts with their origin at the joint, so the game can pose them, plus every instrument.
Blender axes: z up, −y is the way they face. Output: conductor/people.glb"""
import sys; sys.path.insert(0, 'tools'); from bl import *
import numpy as np
reset()
def loft(name, rings, mat, seg=20, p=2.0, cap=True, sub=0):
    """rings: [(z, rx, ry, cx, cy)] bottom to top; p: roundness of the section (2 ellipse, 3 squarer)"""
    V, F = [], []
    for z, rx, ry, cx, cy in rings:
        for i in range(seg):
            a = i / seg * math.tau; c, s = math.cos(a), math.sin(a); V.append((cx + rx * math.copysign(abs(c) ** (2 / p), c), cy + ry * math.copysign(abs(s) ** (2 / p), s), z))
    n = len(rings)
    for k in range(n - 1):
        for i in range(seg): j = (i + 1) % seg; F.append((k * seg + i, k * seg + j, (k + 1) * seg + j, (k + 1) * seg + i))
    if cap: F += [tuple(reversed(range(seg))), tuple(range((n - 1) * seg, n * seg))]
    o = mesh(name, V, F, mat=mat)
    if sub: m = o.modifiers.new('s', 'SUBSURF'); m.levels = m.render_levels = sub; apply(o); sharp(o, 60)
    return o
def fuse(objs, name, mat, voxel=.008, smooth=4, tris=1200):
    o = join(objs, name); m = o.modifiers.new('r', 'REMESH'); m.mode = 'VOXEL'; m.voxel_size = voxel; m = o.modifiers.new('sm', 'SMOOTH'); m.iterations = smooth; m.factor = .5; apply(o); n = len(o.data.polygons) * 2
    if n > tris: m = o.modifiers.new('d', 'DECIMATE'); m.ratio = tris / n; apply(o)
    o.data.materials.clear(); o.data.materials.append(mat); [setattr(q, 'use_smooth', True) for q in o.data.polygons]; return o
def tube(name, pts, r, mat, seg=8, taper=None):
    c = bpy.data.curves.new(name, 'CURVE'); c.dimensions = '3D'; s = c.splines.new('POLY'); s.points.add(len(pts) - 1); c.bevel_depth = r; c.bevel_resolution = max(1, seg // 4); c.use_fill_caps = True
    for i, q in enumerate(pts): s.points[i].co = (*q, 1); s.points[i].radius = taper[i] if taper else 1
    o = bpy.data.objects.new(name, c); bpy.context.collection.objects.link(o); apply(o); o = bpy.context.object; o.name = o.data.name = name; o.data.materials.clear(); o.data.materials.append(mat); sharp(o, 50); return o
cloth = mat('cloth', '#ffffff', rough=.85); white = mat('white', '#f4efe6', rough=.7); skin = mat('skin', '#ffffff', rough=.55); hairM = mat('hair', '#ffffff', rough=.6); black = mat('black', '#101014', rough=.3, coat=.4); shoe = mat('shoe', '#0c0c10', rough=.2, coat=.8)
eye = mat('eye', '#fbfaf6', rough=.2); iris = mat('iris', '#2c1c12', rough=.12); lip = mat('lip', '#a8544a', rough=.6); wood = mat('wood', '#b05418', rough=.22, coat=.8); wood2 = mat('wood2', '#6a2c10', rough=.28, coat=.6); ebony = mat('ebony', '#17120f', rough=.35); gold = mat('gold', '#f2b83c', rough=.2, metal=1); silver = mat('silver', '#dfe3ea', rough=.18, metal=1); copper = mat('copper', '#c8703a', rough=.26, metal=1); hairbow = mat('bowhair', '#efe4c8', rough=.8); stick = mat('stick', '#7a3a16', rough=.35, coat=.4); drumhead = mat('drumhead', '#efe6d2', rough=.7); velvet = mat('velvet', '#7c1420', rough=.9); steel = mat('steel', '#22242a', rough=.35, metal=.7)
OUT = []
def keep(o, *more):
    for m in more: apply(m)
    if more: o = join([o, *more], o.name)
    apply(o); bpy.context.view_layer.update(); o.data.transform(o.matrix_world); o.matrix_world = Matrix(); [o.data.uv_layers.remove(u) for u in list(o.data.uv_layers)]; OUT.append(o); return o        # origin back at the joint
# ---------- lower halves (origin: middle of the hips) ----------
def leg(x, seat):
    if seat: return [tube('l', [(x * .8, 0, 0), (x, -.2, .0), (x * 1.05, -.4, .0), (x * 1.06, -.45, -.05), (x * 1.06, -.44, -.22), (x * 1.06, -.43, -.4)], .075, cloth, 14, [1.16, 1.08, .92, .9, .74, .72])]
    return [tube('l', [(x * .85, 0, .02), (x, 0, -.2), (x * 1.05, -.01, -.44), (x * 1.08, .0, -.68), (x * 1.1, .0, -.84)], .082, cloth, 14, [1.15, 1.05, .82, .76, .74])]
def shoes(x, y, z, seat): return [ball('s', .06, (x, y - .05, z), (.75, 1.9, .62), mat=shoe, seg=10), box('sole', (.085, .22, .02), (x, y - .05, z - .035), mat=shoe, bevel=.01)]
hip = lambda: ball('h', .16, (0, .01, .02), (1.08, .86, .8), mat=cloth)
for nm, seat in (('legsSeat', 1), ('legsStand', 0)):
    b = fuse([hip()] + leg(-.095, seat) + leg(.095, seat), nm, cloth, .012, 6, 760); sy, sz = (-.45, -.44) if seat else (-.02, -.88); keep(b, *shoes(-.103, sy, sz, seat), *shoes(.103, sy, sz, seat))
g = fuse([ball('h', .17, (0, 0, .02), (1.12, .95, .8), mat=cloth), loft('a', [(-.46, .25, .13, 0, -.4), (-.3, .23, .15, 0, -.36), (-.06, .2, .22, 0, -.24), (.03, .17, .2, 0, -.14)], cloth, 24), tube('k', [(-.08, -.05, 0), (-.1, -.42, .0)], .09, cloth, 12), tube('k', [(.08, -.05, 0), (.1, -.42, .0)], .09, cloth, 12)], 'gownSeat', cloth, .014, 8, 760); keep(g)
# ---------- upper halves (origin: waist; shoulders at x ±.185, z .43; neck at z .5) ----------
def torso(w=1., bust=0):
    P = [loft('t', [(-.03, .145 * w, .1, 0, .005), (.08, .135 * w, .095, 0, 0), (.2, .158 * w, .108, 0, -.005), (.32, .182 * w, .115, 0, -.002), (.42, .185 * w, .098, 0, .008), (.475, .12 * w, .075, 0, .015), (.51, .058, .056, 0, .015)], cloth, 24, 2.3), ball('s', .066, (-.178 * w, .008, .405), mat=cloth), ball('s', .066, (.178 * w, .008, .405), mat=cloth), tube('tr', [(-.18 * w, .01, .418), (-.09 * w, .014, .456), (0, .016, .474), (.09 * w, .014, .456), (.18 * w, .01, .418)], .055, cloth, 14)]
    if bust: P += [ball('b', .07, (-.07, -.07, .29), (1, .8, 1), mat=cloth), ball('b', .07, (.07, -.07, .29), (1, .8, 1), mat=cloth)]
    return P
t = fuse(torso(1.03), 'torsoTail', cloth, .011, 6, 760)
sh = mesh('shirt', [(-.05, -.118, .43), (.05, -.118, .43), (.044, -.139, .3), (-.044, -.139, .3), (0, -.142, .13), (-.03, -.095, .487), (.03, -.095, .487)], [(5, 6, 1, 0), (0, 1, 2, 3), (3, 2, 4)], mat=white); s = sh.modifiers.new('s', 'SOLIDIFY'); s.thickness = .012; apply(sh)
def lapel(x): o = mesh('lap', [(x * .03, -.1, .492), (x * .082, -.103, .44), (x * .1, -.128, .37), (x * .066, -.14, .345), (x * .012, -.15, .12), (x * .03, -.148, .24)], [(0, 1, 2, 3, 5, 4)] if x > 0 else [(4, 5, 3, 2, 1, 0)], mat=black, smooth=False); s = o.modifiers.new('s', 'SOLIDIFY'); s.thickness = .012; apply(o); return o
collar = torus('col', .052, .012, (0, .012, .505), mat=white, seg=20, seg2=8)
keep(t, sh, lapel(1), lapel(-1), collar, ball('bt', .02, (-.024, -.096, .49), (1.1, .5, .8), mat=white, seg=10), ball('bt', .02, (.024, -.096, .49), (1.1, .5, .8), mat=white, seg=10))
g = fuse(torso(.86, 1), 'torsoGown', cloth, .011, 6, 760); keep(g, torus('neck', .07, .008, (0, -.005, .468), (12, 0, 0), silver, 24, 6))
c = fuse(torso(1.02), 'torsoTee', cloth, .011, 6, 760); keep(c, torus('col', .06, .013, (0, .008, .492), (8, 0, 0), white, 20, 8))
# ---------- arms (origin at the joint, pointing along −z; hand at the wrist) ----------
keep(loft('armUp', [(-.275, .037, .037, 0, 0), (-.14, .046, .046, 0, 0), (-.03, .056, .054, 0, 0), (.03, .046, .046, 0, 0), (.052, .02, .02, 0, 0)], cloth, 14)); keep(loft('armLow', [(-.225, .031, .029, 0, 0), (-.1, .038, .036, 0, 0), (.0, .038, .038, 0, 0), (.03, .022, .022, 0, 0)], cloth, 14), loft('cuff', [(-.243, .031, .029, 0, 0), (-.215, .033, .031, 0, 0)], white, 14))
def limb(name, m, r): return keep(loft(name, r, m, 14))
limb('armUpSkin', skin, [(-.275, .03, .03, 0, 0), (-.14, .038, .037, 0, 0), (-.03, .044, .043, 0, 0), (.04, .03, .03, 0, 0)]); limb('armLowSkin', skin, [(-.24, .022, .02, 0, 0), (-.1, .032, .031, 0, 0), (0, .032, .032, 0, 0), (.025, .02, .02, 0, 0)])
fing = [ball('p', .034, (0, 0, -.045), (.95, .55, 1.25), mat=skin, seg=14)] + [tube('f', [((i - 1.5) * .016, 0, -.07), ((i - 1.5) * .017, -.012, -.105), ((i - 1.5) * .016, -.036, -.118)], .0095, skin, 8) for i in range(4)] + [tube('f', [(-.024, -.005, -.035), (-.036, -.022, -.062), (-.026, -.04, -.08)], .0105, skin, 8), tube('w', [(0, 0, .02), (0, 0, -.03)], .02, skin, 10)]
keep(fuse(fing, 'hand', skin, .0045, 2, 260))
# ---------- heads (origin: base of the skull, on the neck) ----------
def headshape(): return [ball('h', .105, (0, -.002, .135), (.93, 1.02, 1.06), mat=skin), ball('j', .078, (0, -.03, .066), (.95, .95, .85), mat=skin), tube('n', [(0, .012, -.05), (0, .004, .05)], .047, skin, 14), ball('nose', .017, (0, -.112, .098), (.85, 1.1, 1), mat=skin), tube('br', [(0, -.1, .128), (0, -.113, .102)], .011, skin, 8), ball('e', .024, (-.098, .008, .112), (.45, .8, 1.2), mat=skin), ball('e', .024, (.098, .008, .112), (.45, .8, 1.2), mat=skin), ball('ck', .035, (-.045, -.075, .085), mat=skin), ball('ck', .035, (.045, -.075, .085), mat=skin), ball('ch', .024, (0, -.088, .03), mat=skin)]
keep(fuse(headshape(), 'head', skin, .0062, 3, 1000))
fp = []
for x in (-1, 1): fp += [ball('ew', .0165, (x * .037, -.093, .123), (1, .55, 1.12), mat=eye, seg=14), ball('ei', .0095, (x * .036, -.1015, .123), (1, .45, 1.1), mat=iris, seg=12), tube('bw', [(x * .018, -.1055, .149), (x * .04, -.1055, .156), (x * .061, -.093, .15)], .0045, hairM, 6)]
fp += [tube('m', [(-.024, -.104, .06), (0, -.1115, .055), (.024, -.104, .06)], .0045, lip, 6)]; keep(join(fp, 'face'))
cap = lambda r=.119, y=.014, z=.146, s=(.98, 1.04, 1.03): ball('hc', r, (0, y, z), s, mat=hairM, seg=24)
def hair(name, parts, tris=700, v=.009):
    o = fuse(parts, name, hairM, v, 3, 4000); q = cut(o, box('c', (.3, .2, .2), (0, -.152, .05), (-16, 0, 0))); q = cut(q, box('c', (.3, .12, .12), (0, -.135, .12), (-24, 0, 0))); n = len(q.data.polygons) * 2.2; m = q.modifiers.new('d', 'DECIMATE'); m.ratio = min(1, tris / n); apply(q); q.data.materials.clear(); q.data.materials.append(hairM); [setattr(f, 'use_smooth', True) for f in q.data.polygons]; sharp(q, 50); q.name = q.data.name = name; return keep(q)
hair('hairShort', [cap(), ball('t', .06, (.03, -.06, .225), (1.2, 1, .6), mat=hairM), ball('b', .08, (0, .05, .09), (1.05, .8, .9), mat=hairM)])
hair('hairBun', [cap(.119), ball('b', .05, (0, .105, .19), mat=hairM), ball('bb', .085, (0, .05, .1), (1.05, .7, .8), mat=hairM)])
hair('hairLong', [cap(.119), loft('l', [(-.1, .1, .04, 0, .07), (.0, .118, .055, 0, .06), (.12, .115, .085, 0, .03)], hairM, 20)])
hair('hairCurly', [cap(.119)] + [ball('c', .036, (math.cos(a) * .088 * math.cos(e), .02 + math.sin(a) * .09 * math.cos(e), .15 + .09 * math.sin(e)), mat=hairM, seg=10) for e in (-.25, .35, .95) for a in np.linspace(0, math.tau, 11)[:-1]], 1100, .008)
hair('hairBald', [torus('r', .088, .026, (0, .024, .115), mat=hairM, seg=24, seg2=10), ball('b', .07, (0, .06, .1), (1.2, .7, .7), mat=hairM)], 500)
hair('hairPony', [cap(.119), tube('p', [(0, .1, .19), (0, .16, .17), (0, .175, .08), (0, .15, -.02)], .034, hairM, 12, [.7, 1.1, 1, .3])])
keep(join([tube('g', [(x * .012, -.112, .125), (x * .02, -.113, .14), (x * .05, -.108, .142), (x * .062, -.1, .125), (x * .05, -.106, .106), (x * .022, -.112, .108), (x * .012, -.112, .125)], .0022, black, 6) for x in (-1, 1)] + [tube('g', [(-.012, -.113, .13), (.012, -.113, .13)], .002, black, 6)] + [tube('g', [(x * .062, -.1, .128), (x * .1, 0, .128)], .002, black, 6) for x in (-1, 1)], 'glasses'))
bd = fuse([ball('b', .07, (0, -.055, .035), (1.05, .85, .8), mat=hairM), ball('b', .03, (0, -.103, .078), (1.35, .5, .45), mat=hairM)], 'beard', hairM, .007, 3, 420); keep(bd)
# ---------- instruments ----------
def fiddle(name, L, deep, m=wood):
    """body length L lying along y (neck towards −y), top facing +z, origin at the end pin"""
    n = 40; prof = []
    for i in range(n + 1):
        u = i / n; w = .30 * math.sin(math.pi * min(1, u / .5 + .06) ** .8) if u < .42 else 0; prof.append(u)
    key = [(0, 0), (.02, .17), (.08, .255), (.2, .29), (.31, .265), (.36, .235), (.385, .225), (.44, .165), (.5, .15), (.56, .165), (.61, .205), (.64, .205), (.7, .222), (.8, .235), (.9, .2), (.97, .11), (1, 0)]
    xs = np.interp(np.linspace(0, 1, 46), [k[0] for k in key], [k[1] for k in key]); ys = np.linspace(0, 1, 46); pts = [(x * L, -y * L) for x, y in zip(xs, ys)] + [(-x * L, -y * L) for x, y in list(zip(xs, ys))[-2:0:-1]]
    b = extrude('b', pts, deep, (0, 0, 0), mat=m, bevel=L * .02); P = [b]
    P += [box('nk', (L * .07, L * .62, L * .05), (0, -L * 1.22, deep * .9), mat=m, bevel=L * .01), box('fb', (L * .075, L * .9, L * .03), (0, -L * 1.06, deep + L * .06), (1.5, 0, 0), ebony, L * .008), torus('scr', L * .035, L * .02, (0, -L * 1.6, deep * .8), (0, 90, 0), m, 14, 8), box('pb', (L * .06, L * .17, L * .06), (0, -L * 1.5, deep * .85), mat=m, bevel=L * .01), box('br', (L * .13, L * .012, L * .1), (0, -L * .44, deep + L * .045), mat=hairbow, bevel=.001), box('tp', (L * .09, L * .3, L * .02), (0, -L * .2, deep + L * .03), (4, 0, 0), ebony, L * .006)]
    for i in range(4): x = (i - 1.5) * L * .018; P += [tube('s', [(x, -L * .32, deep + L * .05), (x * 1.3, -L * .44, deep + L * .1), (x * .8, -L * 1.46, deep + L * .08)], L * .0028, silver, 4), cyl('pg', L * .012, L * .16, (0, -L * (1.44 + i * .035), deep * .85), (0, 90, 0), ebony, 0, 8)]
    for s in (-1, 1): P += [tube('f', [(s * L * .1, -L * .36, deep + .0005), (s * L * .085, -L * .42, deep + .001), (s * L * .1, -L * .5, deep + .001), (s * L * .075, -L * .55, deep + .0005)], L * .008, ebony, 4)]
    return P
v = fiddle('v', .35, .038); v.append(ball('cr', .04, (-.055, -.02, .045), (1.2, .8, .3), mat=ebony, seg=12)); keep(join(v, 'violin')); keep(join(fiddle('c', .76, .12), 'cello')); bs = fiddle('d', 1.12, .2, wood2); keep(join(bs, 'bass'))
def bow(name, L): return keep(join([tube('b', [(0, 0, .018), (0, -L * .5, .012), (0, -L, .022)], .0035, stick, 6), box('h', (.008, L * .97, .0016), (0, -L * .5, 0), mat=hairbow), box('f', (.011, .05, .02), (0, -.03, .009), mat=ebony, bevel=.003), box('t', (.006, .02, .022), (0, -L + .005, .011), mat=ebony, bevel=.003)], name))
bow('bow', .72); bow('bowBig', .7)
# winds: origin at the mouthpiece, pointing along −y (forward) — the game tilts them
def pipe(name, L, r0, r1, m, keys, bell=0, mouth=None):
    P = [lathe('p', [(r0 * .7, 0), (r0, .02)] + [(r0 + (r1 - r0) * k / 6, .02 + (L - .02 - bell) * k / 6) for k in (1, 6)] + ([(r1 * 1.3, L - bell * .5), (r1 * 2.1, L)] if bell else []) + [(r1 * .5, L)], (0, 0, 0), (90, 0, 0), m, 12)]
    for i in range(keys): y = -L * (.25 + .6 * i / max(1, keys - 1)); P += [cyl('k', r1 * .75, .006, (0, y, r1 + .003), (0, 0, 0), silver, 0, 7)]
    P += [tube('rod', [(r1 * .9, -L * .22, r1 * .8), (r1 * .9, -L * .88, r1 * .8)], .0022, silver, 5)]; P += [torus('jt', r1 * 1.05, .0035, (0, -L * q, 0), (90, 0, 0), silver, 10, 5) for q in (.3, .6)]
    if mouth: P += mouth
    return keep(join(P, name))
pipe('clarinet', .62, .011, .014, ebony, 9, .07); pipe('oboe', .58, .008, .012, ebony, 9, .05, [tube('rd', [(0, 0, 0), (0, .04, 0)], .003, hairbow, 6)])
f = join([cyl('fl', .0095, .66, (-.2, 0, 0), (0, 90, 0), silver, .001, 14), ball('lp', .014, (0, -.002, .005), (1.4, 1, .6), mat=silver, seg=10)] + [cyl('k', .0085, .006, (-.17 - i * .03, 0, .011), mat=silver, seg=7) for i in range(12)], 'flute'); keep(f)
bsn = join([lathe('p', [(.02, 0), (.026, .02), (.026, 1.1), (.019, 1.16), (.022, 1.22), (.016, 1.22)], (0, 0, -.6), mat=wood2, seg=16), lathe('q', [(.02, 0), (.022, .02), (.018, .8), (.012, .82)], (.045, 0, -.6), mat=wood2, seg=16), tube('bo', [(.045, 0, .22), (.045, -.03, .27), (.03, .06, .26), (0, .14, .2)], .004, silver, 6)] + [torus('r', .028, .004, (0, 0, z), mat=silver, seg=16, seg2=6) for z in (-.55, -.1, .35, .6)] + [cyl('k', .011, .006, (.0, -.027, -.4 + i * .1), (90, 0, 0), silver, .001, 10) for i in range(8)], 'bassoon'); keep(bsn)
bellp = lambda R, L, r=.007: [(r, 0), (r * 1.1, L * .35), (r * 1.6, L * .6), (r * 2.6, L * .78), (R * .5, L * .9), (R * .8, L * .97), (R, L), (R * .985, L + .001), (R * .78, L * .965), (R * .46, L * .885), (r * 1.4, L * .6)]
tp = [lathe('bl', bellp(.062, .3), (0, -.18, 0), (90, 0, 0), gold, 28), tube('ld', [(0, .02, .0), (0, -.36, .0), (0, -.39, -.025), (0, -.36, -.055), (0, -.1, -.055), (0, -.07, -.03), (0, -.1, 0), (0, -.18, 0)], .0062, gold, 8), lathe('mp', [(.004, 0), (.012, .02), (.0125, .026), (.006, .027)], (0, 0, 0), (-90, 0, 0), silver, 14)] + [cyl('v', .0105, .115, (.012, -.17 - i * .027, -.03), mat=gold, bevel=.002, seg=12) for i in range(3)] + [cyl('vt', .007, .02, (.012, -.17 - i * .027, .04), mat=silver, seg=10) for i in range(3)]; keep(join(tp, 'trumpet'))
tb = [lathe('bl', bellp(.105, .42, .009), (.055, -.1, .02), (90, 0, 0), gold, 32), tube('ma', [(.055, -.12, .02), (.055, .28, .02), (.04, .33, .02), (.0, .33, .015), (-.0, .28, .01)], .008, gold, 8), tube('ld', [(0, 0, 0), (0, -.5, 0)], .006, silver, 8), lathe('mp', [(.005, 0), (.014, .03), (.015, .036), (.007, .037)], (0, 0, 0), (-90, 0, 0), silver, 14), box('bc', (.055, .008, .008), (.027, -.1, .01), mat=gold)]; keep(join(tb, 'trombone')); keep(join([tube('sl', [(0, 0, 0), (0, -.62, 0), (0, -.655, -.03), (0, -.62, -.075), (0, .0, -.075)], .0078, gold, 8), box('br', (.007, .007, .075), (0, 0, -.037), mat=silver)], 'slide'))
hr = [lathe('bl', bellp(.15, .36, .011), (-.1, .02, -.12), (62, 0, -28), gold, 36)] + [torus('t', R, .0085, (0, -.12, -.1), (0, 90, -8), gold, 36, 8) for R in (.135, .118, .098)] + [tube('ld', [(0, 0, 0), (0, -.06, -.0), (0, -.17, .025), (0, -.24, -.05)], .0055, gold, 8), lathe('mp', [(.004, 0), (.0115, .024), (.0055, .025)], (0, 0, 0), (-90, 0, 0), silver, 14)] + [cyl('v', .017, .03, (-.02, -.1 - i * .036, -.06), (0, 90, 0), silver, .003, 14) for i in range(3)]; keep(join(hr, 'horn'))
tm = [lathe('k', [(.05, 0), (.2, .03), (.31, .13), (.36, .3), (.37, .42), (.385, .43), (.385, .45), (.36, .455)], (0, 0, .36), mat=copper, seg=40), cyl('h', .365, .012, (0, 0, .815), mat=drumhead, bevel=.004, seg=40), torus('r', .378, .012, (0, 0, .81), mat=silver, seg=40, seg2=8)] + [tube('l', [(math.cos(a) * .37, math.sin(a) * .37, .72), (math.cos(a) * .3, math.sin(a) * .3, .4), (math.cos(a) * .34, math.sin(a) * .34, 0)], .012, steel, 6) for a in np.linspace(0, math.tau, 5)[:-1] + .5] + [cyl('lg', .008, .12, (math.cos(a) * .392, math.sin(a) * .392, .77), mat=silver, seg=8) for a in np.linspace(0, math.tau, 9)[:-1]]; keep(join(tm, 'timpani'))
keep(join([tube('m', [(0, .06, 0), (0, -.32, 0)], .0055, hairbow, 6), ball('mh', .024, (0, -.33, 0), mat=white, seg=12)], 'mallet'))
# furniture
ch = [box('s', (.42, .4, .05), (0, .02, .44), mat=velvet, bevel=.02), box('b', (.38, .035, .3), (0, .22, .8), (-8, 0, 0), velvet, .015)] + [tube('l', [(x, y, .43), (x * 1.08, y * 1.1, 0)], .012, steel, 6) for x in (-.18, .18) for y in (-.15, .19)] + [tube('u', [(x, .2, .42), (x, .235, .95)], .011, steel, 6) for x in (-.17, .17)]; keep(join(ch, 'chair'))
st = [box('d', (.5, .012, .34), (0, 0, 1.0), (-22, 0, 0), steel, .004), box('lp', (.5, .05, .01), (0, -.085, .84), (-22, 0, 0), steel), box('pp', (.42, .004, .29), (0, .012, 1.005), (-22, 0, 0), white), tube('p', [(0, -.01, .95), (0, 0, .06)], .012, steel, 8)] + [tube('l', [(0, 0, .12), (math.cos(a) * .24, math.sin(a) * .24, 0)], .009, steel, 6) for a in (.5, 2.6, 4.7)]; keep(join(st, 'stand'))
hp = [tube('n', [(0, .28, .2), (0, .36, .8), (0, .3, 1.35), (0, .12, 1.55), (0, -.12, 1.5), (0, -.32, 1.72), (0, -.42, 1.75)], .035, gold, 10, [1.6, 1.4, 1, .9, 1, 1.1, .7]), tube('p', [(0, -.42, 1.74), (0, -.4, .15)], .03, gold, 12), box('bs', (.34, .8, .13), (0, -.05, .1), mat=gold, bevel=.03), ball('cr', .05, (0, -.43, 1.79), mat=gold, seg=14)] + [tube('s', [(0, .27 - i * .035, .25 + i * .0), (0, .27 - i * .035, 1.5 - .02 * abs(i - 7))], .0016, white, 4) for i in range(1, 19)]; keep(join(hp, 'harp'))
# rock band
def gtr(name, m, L, hs):
    pts = [(math.cos(a) * (.17 + .03 * math.cos(2 * a) + .02 * math.cos(3 * a + .6)), math.sin(a) * (.21 + .035 * math.sin(3 * a))) for a in np.linspace(0, math.tau, 41)[:-1]]
    P = [extrude('b', pts, .045, (0, 0, -.0225), mat=m, bevel=.012), box('n', (.05, L, .022), (0, -.12 - L / 2, .02), mat=stick, bevel=.006), box('fb', (.05, L + .06, .008), (0, -.1 - L / 2, .034), mat=ebony), box('hd', (.085, .17, .02), (.01, -.18 - L, .012), (-8, 0, 4), m, .008), box('pk', (.07, .035, .014), (0, -.03, .028), mat=ebony, bevel=.004), box('pk', (.07, .035, .014), (0, .05, .028), mat=ebony, bevel=.004), box('br', (.08, .03, .014), (0, .12, .028), mat=silver, bevel=.004), extrude('pg', [(x * .62 + .03, y * .55) for x, y in pts], .004, (0, 0, .0235), mat=white)]
    for i in range(hs): x = (i - (hs - 1) / 2) * .04 / max(1, hs - 1) * 1.0; P += [tube('s', [(x, .12, .04), (x * .8, -.16 - L, .042)], .0011 if hs > 4 else .0018, silver, 4)]
    return keep(join(P, name))
body1 = mat('gtr1', '#e8342a', rough=.18, coat=1); body2 = mat('gtr2', '#2a7ae8', rough=.18, coat=1); gtr('guitar', body1, .48, 6); gtr('bassgtr', body2, .66, 4)
keep(join([box('b', (1.0, .3, .09), (0, 0, 0), mat=mat('keys', '#b8202c', rough=.3, coat=.8), bevel=.02), box('k', (.94, .14, .02), (0, .06, .048), mat=white, bevel=.003)] + [box('bk', (.012, .085, .014), (-.45 + i * .0276, .035, .064), mat=ebony) for i in range(33) if i % 7 not in (2, 6)] + [cyl('kn', .012, .015, (-.3 + i * .08, -.09, .05), mat=silver, seg=12) for i in range(8)] + [tube('lg', [(x, -.1, -.04), (-x, .1, -.86)], .014, steel, 8) for x in (-.4, .4)], 'keyboard'))
keep(join([tube('p', [(0, 0, 0), (0, 0, 1.35)], .01, steel, 8), cyl('b', .15, .02, (0, 0, .01), mat=steel, bevel=.006, seg=28), tube('bm', [(0, 0, 1.33), (0, .28, 1.47)], .007, steel, 6), ball('mh', .032, (0, .34, 1.5), (1, 1.15, 1), mat=silver, seg=16), cyl('mb', .018, .14, (0, .25, 1.455), (63, 0, 0), black, .003, 14, .012)], 'mic'))
if '--look' in sys.argv:
    from bl import _lin
    D = {o.name: o for o in OUT}
    def tint(m, c): [n.inputs['Base Color'].__setattr__('default_value', _lin(c)) for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED']
    for m, c in ((cloth, '#23232c'), (skin, '#d89a70'), (hairM, '#5a3018')): tint(m, c)
    def put(n, x, y, z, r=(0, 0, 0)): o = D[n].copy(); bpy.context.collection.objects.link(o); o.location = (x, y, z); o.rotation_euler = [math.radians(a) for a in r]
    for i, (t, h, e) in enumerate((('torsoTail', 'hairShort', 0), ('torsoGown', 'hairBun', 0), ('torsoTail', 'hairBald', 'beard'), ('torsoGown', 'hairLong', 0), ('torsoTee', 'hairCurly', 'glasses'), ('torsoTail', 'hairPony', 0))):
        x = i * .62 - 1.55; put(t, x, 0, 0); put('head', x, .0, .56); put('face', x, 0, .56); put(h, x, 0, .56); e and put(e, x, 0, .56)
        for s_ in (-1, 1): put('armUp', x + s_ * .185, 0, .42, (0, -s_ * 8, 0)); put('armLow', x + s_ * .225, 0, .15, (-60, 0, 0)); put('hand', x + s_ * .225, -.21, .03, (-60, 0, 0))
        put(['legsSeat', 'gownSeat'][i % 2], x, 0, -.06)
    for i, n in enumerate(['violin', 'cello', 'trumpet', 'trombone', 'slide', 'horn', 'timpani', 'bow']): put(n, i * .5 - 1.7, -1.1 if i != 6 else -1.0, -.3 if i != 6 else -1, (0, 0, 40) if i > 1 else (70, 0, 0))
    for o in OUT: o.hide_render = True
    preview('/home/claude/qa/work/stage/people.png', (0, -5.2, 1.0), (0, 0, .15), (1500, 760), 20)
else:
    ao(OUT, .75, 16, .35); BAND = {'guitar', 'bassgtr', 'keyboard', 'mic', 'torsoTee', 'armUpSkin', 'armLowSkin'}; HEADS = {'head', 'face', 'hand', 'armUp', 'armLow', 'hairShort', 'hairLong', 'hairCurly', 'hairPony', 'hairBun', 'glasses', 'beard'}
    export('conductor/people.glb', [o for o in OUT if o.name not in BAND]); export('drums/band.glb', [o for o in OUT if o.name in BAND | HEADS | {'legsStand'}]); print({o.name: len(o.data.polygons) for o in OUT})
