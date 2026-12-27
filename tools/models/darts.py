"""Darts: a cosy pub corner around the board. Output: assets/models/darts/{pub,bits}.glb. The board's middle is the origin; game x,y,z = Blender x, z, −y."""
import sys; sys.path.insert(0, 'tools'); from bl import *
import random; random.seed(3); LOOK = '--look' in sys.argv; reset(); FL = -2.35
def group(objs, name):
    o = join(objs, name); bpy.context.view_layer.update(); o.data.transform(o.matrix_world); o.matrix_world = Matrix(); [o.data.uv_layers.remove(u) for u in list(o.data.uv_layers)]; o.data.validate(); return o
def tube(name, pts, r, m, res=2, taper=None):
    c = bpy.data.curves.new(name, 'CURVE'); c.dimensions = '3D'; s = c.splines.new('POLY'); s.points.add(len(pts) - 1); c.bevel_depth = r; c.bevel_resolution = res; c.use_fill_caps = True
    for i, q in enumerate(pts): s.points[i].co = (*q, 1); s.points[i].radius = taper[i] if taper else 1
    o = bpy.data.objects.new(name, c); bpy.context.collection.objects.link(o); apply(o); o = bpy.context.object; o.data.materials.clear(); o.data.materials.append(m); sharp(o, 50); return o
oak = mat('oak', '#7a4522', rough=.45, coat=.3); oak2 = mat('oak2', '#5a2f16', rough=.5, coat=.25); beam = mat('beam', '#3c2113', rough=.7); plaster = mat('plaster', '#1f6455', rough=.95); brass = mat('brass', '#f0b24a', rough=.25, metal=1); cream = mat('cream', '#ffe9c4', rough=.7); bulb = mat('bulb', '#ffcf80', emit=2.6); slate = mat('slate', '#20302c', rough=.9); brick = mat('brick', '#a34a30', rough=.9); brick2 = mat('brick2', '#87382a', rough=.9); black = mat('black', '#17130f', rough=.5); red = mat('red', '#c23a2c', rough=.4, coat=.4); steel = mat('steel', '#c9ced6', rough=.25, metal=1); green = mat('green', '#2f8a4c', rough=.15, coat=.8); amber = mat('amber', '#c86a1a', rough=.12, coat=.9); blue = mat('blue', '#2f6fb0', rough=.2, coat=.8); foam = mat('foam', '#fff6e0', rough=.8); beer = mat('beer', '#ff5468', rough=.12, coat=1); leaf = mat('leaf', '#3f9a4a', rough=.7)
P = [box('wall', (22, .2, 8), (0, .32, 1.6), mat=plaster)]
# wainscot with raised panels and a rail
P += [box('w', (22, .12, 1.62), (0, .18, FL + .81), mat=oak, bevel=.02), box('r', (22, .22, .12), (0, .12, -.72), mat=oak2, bevel=.03), box('s', (22, .2, .24), (0, .12, FL + .12), mat=oak2, bevel=.03)]
for i in range(-8, 9): P += [box('p', (.92, .06, 1.08), (i * 1.25, .11, FL + .86), mat=oak2, bevel=.05), box('p', (.74, .06, .9), (i * 1.25, .085, FL + .86), mat=oak, bevel=.04)]
# timbers
for x in (-7.6, -4.15, 4.15, 7.6): P += [box('t', (.34, .26, 5.6), (x, .16, 2.05), mat=beam, bevel=.04)]
P += [box('t', (22, .3, .36), (0, .12, 2.45), mat=beam, bevel=.05), box('c', (22, 9, .1), (0, -4, 4.0), mat=cream)] + [box('cb', (.32, 9, .4), (x, -4.2, 3.8), mat=beam, bevel=.05) for x in (-6, -3, 0, 3, 6)]
# floor boards
P += [box('f', (.86, 10, .1), (i * .9, -4.6, FL - .05), mat=random.choice((oak, oak2)), bevel=.015) for i in range(-10, 11)]
# the cabinet: back board, frame, open doors with slates
P += [box('cb', (3.62, .12, 3.62), (0, .17, 0), mat=oak2, bevel=.03)] + [box('fr', (3.8, .26, .17), (0, .09, s * 1.8), mat=oak, bevel=.045) for s in (-1, 1)] + [box('fr', (.17, .26, 3.77), (s * 1.82, .09, 0), mat=oak, bevel=.045) for s in (-1, 1)] + [box('crn', (4.1, .42, .12), (0, .03, 1.94), mat=oak, bevel=.045)]
for s in (-1, 1):
    P += [box('dr', (1.6, .12, 3.4), (s * 2.78, .07, 0), mat=oak, bevel=.04), box('sl', (1.36, .03, 2.3), (s * 2.78, .0, .35), mat=slate, bevel=.01), box('dp', (1.3, .05, .62), (s * 2.78, .0, -1.27), mat=oak2, bevel=.04)] + [cyl('hg', .05, .2, (s * 1.96, -.02, z), mat=brass, bevel=.01, seg=14) for z in (-1.2, 1.2)]
    # brass wall lamps over the doors
    P += [cyl('lb', .13, .05, (s * 2.78, .16, 2.08), (90, 0, 0), brass, .01, 24), tube('la', [(s * 2.78, .14, 2.08), (s * 2.78, -.12, 2.2), (s * 2.78, -.3, 2.14)], .025, brass), lathe('ls', [(.04, .1), (.08, .08), (.22, -.12), (.23, -.13), (.2, -.12)], (s * 2.78, -.3, 2.06), mat=green, seg=28), ball('lu', .09, (s * 2.78, -.3, 1.95), mat=bulb, seg=16)]
# string lights along the beam
import math
for k in range(4):
    x0 = -8 + k * 4; pts = [(x0 + 4 * i / 16, -.14, 2.62 - .3 * math.sin(math.pi * i / 16)) for i in range(17)]; P += [tube('sl', pts, .012, black, 1)] + [ball('sb', .055, (pts[i][0], -.15, pts[i][2] - .07), (1, 1, 1.25), mat=bulb, seg=10) for i in range(1, 17, 3)]
# left: fireplace with a mantel
fx = -6.0; P += [box('fb', (2.7, .9, 3.0), (fx, -.12, FL + 1.5), mat=brick2, bevel=.03), box('fc', (2.0, .7, 3.6), (fx, .0, 2.2), mat=brick2, bevel=.03)]; hole = box('h', (1.5, .8, 1.5), (fx, -.45, FL + .85)); P[-2] = cut(P[-2], hole)
for r in range(12):
    for c in range(6):
        x = fx - 1.35 + .23 + c * .46 + (.12 if r % 2 else -.05); z = FL + .13 + r * .245
        if abs(x - fx) < .98 and z < FL + 1.72: continue
        P.append(box('b', (.42, .06, .2), (min(fx + 1.2, x), -.585, z), mat=brick if (r * 7 + c * 3) % 4 else brick2, bevel=.02))
P += [box('mt', (3.1, .75, .16), (fx, -.42, FL + 3.02), mat=oak, bevel=.04), box('bk', (1.5, .05, 1.5), (fx, .1, FL + .8), mat=black)] + [cyl('lg', .11, 1.0, (fx + d, -.25, FL + .16 + h), (0, 90, a), oak2, .02, 12) for d, h, a in ((-.1, 0, 8), (.1, .02, -14), (0, .2, 25))]
P += [lathe('vs', [(.0, 0), (.1, 0), (.15, .15), (.07, .36), (.1, .42)], (fx - 1.0, -.45, FL + 3.1), mat=blue, seg=20), cyl('ckb', .27, .12, (fx, -.45, FL + 3.4), (90, 0, 0), oak2, .03, 28), cyl('ckf', .22, .13, (fx, -.46, FL + 3.4), (90, 0, 0), cream, .01, 28), lathe('cup', [(0, 0), (.12, 0), (.03, .08), (.03, .16), (.15, .28), (.16, .42)], (fx + .95, -.45, FL + 3.1), mat=brass, seg=22)]
# right: the bar with taps and shelves of bottles
bx = 6.3; P += [box('br', (3.4, 1.1, 2.3), (bx, -1.6, FL + 1.15), mat=oak, bevel=.04), box('bt', (3.7, 1.4, .12), (bx, -1.6, FL + 2.36), mat=oak2, bevel=.05), tube('rl', [(bx - 1.8, -2.38, FL + .4), (bx + 1.8, -2.38, FL + .4)], .05, brass)] + [box('bp', (.95, .06, 1.5), (bx - 1.08 + i * 1.08, -2.17, FL + 1.2), mat=oak2, bevel=.05) for i in range(3)]
for i in range(3): x = bx - .95 + i * .3; P += [cyl('tp', .035, .5, (x, -1.5, FL + 2.65), mat=brass, bevel=.01, seg=14), box('th', (.09, .07, .26), (x, -1.5, FL + 3.0), mat=(red, green, blue)[i], bevel=.03), tube('ts', [(x, -1.52, FL + 2.75), (x, -1.72, FL + 2.75), (x, -1.74, FL + 2.66)], .022, brass)]
for r in range(3):
    z = -.1 + r * .85; P.append(box('sh', (2.9, .42, .07), (bx - .2, .0, z), mat=oak2, bevel=.02))
    for i in range(11): h = random.uniform(.32, .5); x = bx - 1.5 + i * .26; P.append(lathe('bo', [(0, 0), (.085, 0), (.09, .02), (.09, h * .55), (.035, h * .74), (.033, h), (.04, h + .015), (0, h + .015)], (x, .0, z + .035), mat=random.choice((green, amber, blue, red, cream, amber)), seg=12))
# pictures
def pic(x, z, w, h, c, k): 
    a = [box('pf', (w, .08, h), (x, .19, z), mat=brass if k % 2 else oak2, bevel=.03), box('pi', (w - .16, .1, h - .16), (x, .18, z), mat=cream)]
    if k == 0: a += [ball('m', .16, (x, .12, z - .05), (1.3, .2, 1), mat=c, seg=16), ball('m', .1, (x + .16, .12, z + .1), (1, .3, 1), mat=c, seg=12), box('m', (.05, .03, .2), (x - .1, .12, z - .22), mat=c), box('m', (.05, .03, .2), (x + .1, .12, z - .22), mat=c)]
    else: a += [box('m', (w - .3, .02, .06), (x, .12, z - .12 + q * .13), mat=c, bevel=.01) for q in range(3)]
    return a
P += pic(4.9 - .05, 1.5, .8, .95, red, 0) + pic(-4.72, 1.55, .7, .8, green, 1)
pub = group(P, 'pub'); ao([pub], .75, 18, .7); export('darts/pub.glb', [pub]); print(len(pub.data.polygons))
if LOOK: preview('/home/claude/qa/work/stage2/p_pub.png', (0, -11, .5), (0, 0, .3), (1100, 620), 24)
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
B = []; tint = mat('tint', '#ffffff', rough=.4, coat=.6); tung = mat('tung', '#b9bec8', rough=.28, metal=1); shaft = mat('shaft', '#22242c', rough=.35, coat=.5)
# dart: tip at the origin, flights towards −y (= +z in the game)
d = [cyl('n', .0015, .12, (0, -.06, 0), (90, 0, 0), steel, 0, 10, .009), lathe('br', [(.009, .1), (.016, .13), (.022, .16), (.0235, .22)] + [q for i in range(9) for q in ((.0245, .225 + i * .012), (.021, .231 + i * .012))] + [(.0235, .335), (.021, .37), (.011, .39)], (0, 0, 0), (90, 0, 0), tung, 20), lathe('sf', [(.011, .39), (.0125, .41), (.009, .45), (.0085, .56), (.006, .6)], (0, 0, 0), (90, 0, 0), shaft, 12)]
o_ = [(0, .47), (.045, .49), (.098, .56), (.1, .64), (.07, .67), (0, .645)]
for i in range(4): f = extrude('f', o_, .004, (0, 0, 0), mat=tint, bevel=.0012); f.data.transform(Matrix.Translation((0, 0, -.002))); f.data.transform(Matrix.Scale(-1, 4, (0, 1, 0))); f.data.transform(Matrix.Rotation(math.radians(45 + 90 * i), 4, 'Y')); d.append(f)
B.append(group(d, 'dart'))
mg = [lathe('g', [(0, 0), (.075, 0), (.08, .01), (.075, .17), (.07, .17), (.068, .02), (0, .02)], mat=beer, seg=20), ball('fm', .078, (0, 0, .17), (1, 1, .5), mat=foam, seg=14), ball('fm', .04, (.035, .02, .195), mat=foam, seg=10), torus('h', .045, .012, (0, -.095, .09), (0, 90, 0), beer, 16, 8)]; B.append(group(mg, 'mug'))
# cat: body, head and tail apart so that it can look around
fur = mat('fur', '#e98a3c', rough=.9); furw = mat('furw', '#fff2dc', rough=.9); eye = mat('eye', '#b8e05a', rough=.1, coat=1); pk = mat('pk', '#f08a8a', rough=.5)
c = [ball('b', .3, (0, 0, .2), (1.55, .8, .72), mat=fur, seg=24), ball('ch', .17, (-.38, -.05, .2), (1, 1, 1), mat=furw, seg=18)] + [ball('pw', .075, (-.5 + q * .02, -.13 + q * .17, .05), (1.5, .8, .6), mat=furw, seg=12) for q in (0, 1)] + [tube('sp', [(x, -.2, .34), (x, 0, .425), (x, .2, .34)], .022, amber, 2) for x in (-.1, .05, .2)]; B.append(group(c, 'cat'))
h = [ball('h', .2, (0, 0, 0), (1.08, .95, .92), mat=fur, seg=24), ball('mz', .09, (0, -.17, -.05), (1.3, .7, .75), mat=furw, seg=14), ball('ns', .024, (0, -.236, -.015), mat=pk, seg=10)] + [cyl('er', .075, .13, (s * .12, 0, .19), (0, s * 14, 0), fur, .008, 12, .008) for s in (-1, 1)] + [ball('ey', .042, (s * .085, -.17, .035), (.9, .5, 1.1), mat=eye, seg=14) for s in (-1, 1)] + [ball('pp', .022, (s * .085, -.189, .035), (.55, .4, 1.3), mat=black, seg=10) for s in (-1, 1)]; B.append(group(h, 'catHead'))
B.append(group([tube('t', [(0, 0, 0), (.05, -.02, -.15), (.02, -.03, -.34), (.1, -.03, -.5)], .045, fur, 3, [1.1, 1, .95, .7]), ball('tt', .036, (.105, -.03, -.51), mat=furw, seg=10)], 'catTail'))
ao(B, .6, 16, .12); export('darts/bits.glb', B)
