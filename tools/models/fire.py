"""Fire Crew kit: toy-town house pieces, townsfolk, pets, the crew, the engine, a windmill, a helicopter and the hose nozzle.
Every top object is one named part; the game turns material colours (x baked AO) into vertex colours and welds. Materials 'tint' and 'tint2' are recoloured by the game."""
import sys, math, random; sys.path.insert(0, 'tools'); from bl import *
reset(); random.seed(5)
COL = dict(tint='#ffffff', tint2='#fefefe', white='#fdf6ea', cream='#f4e4c0', glass='#2c4a6a', glint='#8fc4e8', wood='#b5793f', wood2='#74461f', iron='#2a3342', gold='#ffc12e', brass='#f0a818', red='#e0281c', red2='#8f150f', black='#14141c', tyre='#1c1c22',
  steel='#c9d3e0', skin='#f2b58c', hair='#5a3018', blue='#2f6fd0', yellow='#ffd21e', leaf='#3f9a44', leaf2='#78c83e', hay='#e8b83c', hay2='#b98a24', stone='#b8ac9a', glove='#d8a02a', coat='#e89018', navy='#2b3a55', stripe='#e8ff5a', cat='#f08a2a', catw='#fff0dc', pink='#ff7a9a', wool='#f6f0e4', face='#3a2c30')
P = {k: mat(k, v, rough=.6) for k, v in COL.items()}
def one(o):
    for q in o.modifiers:
        if q.type == 'BEVEL': q.segments = 1
    return o
B = lambda s, at, m, r=(0, 0, 0), bv=0: one(box('b', s, at, r, P[m], bv))
C = lambda r, h, at, m, rot=(0, 0, 0), r2=None, seg=10, bv=0: one(cyl('c', r, h, at, rot, P[m], bv, seg, r2))
S = lambda r, at, m, sc=(1, 1, 1), seg=8, rot=(0, 0, 0): ball('s', r, at, sc, rot, P[m], seg)
L = lambda pr, at, m, seg=10, rot=(0, 0, 0): lathe('l', pr, at, rot, P[m], seg)
R = lambda a, b, at, m, rot=(0, 0, 0), s1=14, s2=6: torus('t', a, b, at, rot, P[m], s1, s2)
def item(name, objs, shade=.5, d=.35):
    o = join(objs, name)
    for u in list(o.data.uv_layers): o.data.uv_layers.remove(u)
    ao([o], strength=shade, samples=12, dist=d)
    return o
ALL = []
def add(*a, **k): ALL.append(item(*a, **k))
# ---- house pieces: origin on the wall, the wall faces -y; z up ----
add('win', [B((1.16, .06, 1.36), (0, -.03, 0), 'glass'), B((.16, .16, 1.5), (-.62, -.08, 0), 'white', bv=.03), B((.16, .16, 1.5), (.62, -.08, 0), 'white', bv=.03), B((1.4, .16, .16), (0, -.08, .72), 'white', bv=.03), B((1.55, .34, .14), (0, -.14, -.74), 'cream', bv=.03),
  B((.07, .07, 1.36), (0, -.08, 0), 'white'), B((1.16, .07, .07), (0, -.08, .12), 'white'), B((.12, .02, .7), (-.3, -.07, .2), 'glint', (0, 35, 0))])
add('shut', [q for s in (-1, 1) for q in [B((.62, .09, 1.45), (s * .34, -.2, 0), 'tint', bv=.02)] + [B((.46, .04, .09), (s * .34, -.26, -.5 + i * .25), 'tint2') for i in range(5)] + [B((.08, .06, .2), (s * .08, -.27, 0), 'iron')]])
aw = []
for i in range(8):
    m = 'tint' if i % 2 == 0 else 'white'; x = -1.4 + i * .4
    pts = [(x - .2, 0, .5), (x + .2, 0, .5), (x + .2, -.95, .06), (x - .2, -.95, .06), (x + .2, -.98, -.18), (x, -.98, -.3), (x - .2, -.98, -.18)]
    aw.append(mesh('aw', pts, [(0, 3, 2, 1), (3, 6, 5, 4, 2), (1, 2, 3, 0)], mat=P[m], smooth=False))
add('awn', aw, shade=.3)
add('door', [B((1.5, .1, 2.4), (0, -.05, 1.2), 'stone', bv=.05), B((1.14, .1, 2.12), (0, -.12, 1.08), 'tint', bv=.03), B((.36, .04, .55), (-.27, -.18, 1.55), 'glass'), B((.36, .04, .55), (.27, -.18, 1.55), 'glass'), B((.8, .04, .55), (0, -.18, .6), 'tint2', bv=.03), S(.075, (.36, -.22, 1.1), 'gold'), B((1.8, .6, .14), (0, -.26, .05), 'stone', bv=.03)])
add('shop', [B((2.9, .16, 1.9), (0, -.06, 1.12), 'tint', bv=.04), B((2.55, .05, 1.35), (0, -.16, 1.2), 'glass'), B((.09, .07, 1.35), (0, -.2, 1.2), 'white'), B((2.7, .42, .12), (0, -.24, .48), 'wood', bv=.02), B((.14, .02, .9), (-.7, -.19, 1.3), 'glint', (0, 35, 0))]
  + [S(.17, (-.98 + i * .4, -.24, .66), ['hay', 'brass', 'hay2', 'hay'][i % 4], (1.15, .8, .72)) for i in range(6)])
add('balc', [B((2.1, .9, .18), (0, -.45, 0), 'cream', bv=.05), B((.2, .6, .24), (-.75, -.3, -.2), 'stone'), B((.2, .6, .24), (.75, -.3, -.2), 'stone'), B((2.1, .09, .1), (0, -.86, .72), 'iron')] + [C(.035, .66, (-.99 + i * .22, -.86, .4), 'iron', seg=5) for i in range(10)])
add('sign', [B((3.2, .14, .72), (0, -.14, 0), 'tint', bv=.08), B((3.38, .09, .9), (0, -.07, 0), 'gold', bv=.08)])
add('loaf', [S(.5, (0, 0, 0), 'brass', (1.35, .5, .62), 12)] + [B((.09, .06, .3), (x, -.24, .14), 'cream', (0, 30, 0), .02) for x in (-.3, 0, .3)])
add('chim', [B((.62, .62, 1.2), (0, 0, .6), 'tint', bv=.04), B((.8, .8, .18), (0, 0, 1.25), 'stone', bv=.03)])
add('crate', [B((.9, .9, .9), (0, 0, .45), 'wood', bv=.06)] + [B((.95, .95, .11), (0, 0, z), 'wood2') for z in (.14, .76)] + [B((.12, .04, .95), (0, -.47, .45), 'wood2', (0, 45, 0))])
add('barrel', [L([(0, 0), (.36, 0), (.47, .3), (.47, .7), (.36, 1.02), (0, 1.02)], (0, 0, 0), 'tint', 12), R(.455, .035, (0, 0, .25), 'iron', s1=12, s2=4), R(.455, .035, (0, 0, .77), 'iron', s1=12, s2=4)])
add('tree', [C(.17, 1.5, (0, 0, .75), 'wood2', r2=.12, seg=7), S(.95, (0, 0, 2.15), 'leaf', seg=9), S(.66, (-.6, -.15, 1.8), 'leaf2', seg=8), S(.62, (.62, -.2, 2.0), 'leaf', seg=8), S(.55, (.1, -.35, 2.75), 'leaf2', seg=8)], shade=.6, d=.8)
add('pine', [C(.14, .8, (0, 0, .4), 'wood2', seg=6)] + [C(1.0 - i * .26, 1.15, (0, 0, 1.15 + i * .68), 'leaf', r2=.03, seg=9) for i in range(3)])
add('lamp', [C(.09, 3.2, (0, 0, 1.6), 'iron', seg=7), C(.2, .2, (0, 0, .1), 'iron', seg=8), C(.3, .2, (0, 0, 3.55), 'iron', r2=.06, seg=8)])
add('bulb', [C(.15, .34, (0, 0, 3.3), 'yellow', r2=.21, seg=8)], shade=0)
add('hydrant', [C(.2, .55, (0, 0, .28), 'red', seg=10), S(.21, (0, 0, .56), 'red', (1, 1, .7)), C(.09, .5, (0, 0, .34), 'brass', (0, 90, 0), seg=8), C(.26, .08, (0, 0, .06), 'red2', seg=10)])
add('hay', [C(.75, 1.2, (0, 0, .75), 'hay', (90, 0, 0), seg=12, bv=.1), R(.6, .05, (0, -.62, .75), 'hay2', (90, 0, 0)), R(.32, .05, (0, -.63, .75), 'hay2', (90, 0, 0))])
add('fence', [B((2, .07, .11), (0, 0, z), 'white') for z in (.35, .72)] + [B((.16, .06, .95), (-.84 + i * .42, -.05, .48), 'white', bv=.02) for i in range(5)])
add('flower', [B((.9, .3, .24), (0, -.18, 0), 'wood', bv=.03)] + [S(.12, (-.33 + i * .22, -.2, .17), 'leaf', seg=6) for i in range(4)] + [S(.09, (-.3 + i * .15, -.28, .24 + (i % 2) * .07), ['pink', 'yellow', 'white', 'red'][i % 4], seg=6) for i in range(5)])
# ---- people (feet at origin, face -y). arm: origin at the shoulder, hanging down ----
def head(z, hat=None):
    o = [S(.26, (0, 0, z), 'skin', seg=10), S(.045, (-.09, -.235, z + .03), 'face', seg=6), S(.045, (.09, -.235, z + .03), 'face', seg=6), S(.05, (0, -.265, z - .05), 'pink', seg=6), B((.13, .02, .035), (0, -.245, z - .13), 'face')]
    return o
add('person', [C(.3, .62, (0, 0, .73), 'tint', r2=.2, seg=10), B((.17, .2, .44), (-.13, 0, .22), 'tint2', bv=.04), B((.17, .2, .44), (.13, 0, .22), 'tint2', bv=.04), B((.2, .3, .1), (-.13, -.05, .05), 'face'), B((.2, .3, .1), (.13, -.05, .05), 'face')] + head(1.3) + [S(.27, (0, .04, 1.4), 'hair', (1, 1, .75), 10)])
add('arm', [C(.085, .5, (0, 0, -.24), 'tint', seg=8), S(.1, (0, 0, -.52), 'skin'), S(.09, (0, 0, 0), 'tint')])
add('cat', [S(.27, (0, .05, .26), 'cat', (1, 1.15, .95), 10), S(.22, (0, -.12, .6), 'cat', (1.1, .95, .95), 10), C(.09, .17, (-.13, -.1, .83), 'cat', r2=.005, seg=6), C(.09, .17, (.13, -.1, .83), 'cat', r2=.005, seg=6), S(.11, (0, -.29, .55), 'catw', (1.25, .6, .8)),
  S(.04, (-.085, -.32, .66), 'face', seg=6), S(.04, (.085, -.32, .66), 'face', seg=6), S(.028, (0, -.37, .59), 'pink', seg=6), S(.16, (0, -.15, .24), 'catw', (1, .7, 1.1)), C(.06, .55, (.27, .2, .45), 'cat', (0, 25, 0), .05, 7), S(.065, (.39, .2, .71), 'catw', seg=6)])
add('sheep', [S(.42, (0, 0, .55), 'wool', (1.15, 1, .95), 10)] + [S(.19, (.34 * math.cos(i), .3 * math.sin(i) * .6, .66 + .14 * (i % 2)), 'wool', seg=7) for i in range(7)] + [S(.2, (0, -.44, .78), 'face', (1, .9, 1.1)), S(.12, (0, -.4, .98), 'wool'), S(.045, (-.08, -.62, .83), 'white', seg=6), S(.045, (.08, -.62, .83), 'white', seg=6)] + [C(.06, .3, (x, y, .15), 'face', seg=6) for x in (-.22, .22) for y in (-.16, .16)])
def fireman(x, turn):
    g = [C(.3, .66, (x, 0, .74), 'navy', r2=.22, seg=10), C(.31, .09, (x, 0, .56), 'stripe', seg=10), B((.18, .22, .45), (x - .13, 0, .22), 'navy', bv=.04), B((.18, .22, .45), (x + .13, 0, .22), 'navy', bv=.04), B((.22, .34, .14), (x - .13, -.05, .07), 'black'), B((.22, .34, .14), (x + .13, -.05, .07), 'black'),
      S(.25, (x, 0, 1.3), 'skin', seg=10), S(.042, (x - .09, -.23, 1.32), 'face', seg=6), S(.042, (x + .09, -.23, 1.32), 'face', seg=6), B((.14, .02, .04), (x, -.24, 1.2), 'face'), S(.3, (x, .02, 1.43), 'red', (1, 1, .72), 12), C(.37, .05, (x, .03, 1.41), 'red', seg=14), B((.16, .05, .14), (x, -.29, 1.55), 'gold', bv=.02),
      C(.08, .52, (x + turn * .36, -.12, .86), 'navy', (0, turn * 65, 0), seg=8), S(.1, (x + turn * .6, -.14, .76), 'glove')]
    return g
add('crew', fireman(-1.25, 1) + fireman(1.25, -1))
add('tramp', [R(.95, .11, (0, 0, .72), 'red', s1=20, s2=8), C(.9, .05, (0, 0, .7), 'black', seg=20), C(.55, .02, (0, 0, .735), 'yellow', seg=16), C(.3, .02, (0, 0, .75), 'red', seg=12)] + [C(.04, .7, (.8 * math.cos(a), .8 * math.sin(a), .36), 'steel', seg=5) for a in (.6, 2.5, 3.8, 5.6)])
def wheel(x, y): return [C(.55, .42, (x, y, .55), 'tyre', (90, 0, 0), seg=14, bv=.08), C(.26, .46, (x, y, .55), 'steel', (90, 0, 0), seg=10, bv=.02), C(.1, .5, (x, y, .55), 'brass', (90, 0, 0), seg=8)]
tr = [B((3.6, 1.8, 1.25), (-.55, 0, 1.3), 'red', bv=.14), B((1.55, 1.8, 1.85), (2.05, 0, 1.6), 'red', bv=.25), B((.9, 1.84, .7), (2.25, 0, 2.0), 'glint', bv=.08), B((.1, 1.86, .74), (2.05, 0, 2.0), 'red'), B((5.2, 1.9, .26), (.15, 0, .7), 'white', bv=.06), B((3.6, 1.84, .14), (-.55, 0, 1.55), 'gold'),
  B((.4, 1.2, .22), (2.0, 0, 2.66), 'iron', bv=.05), S(.16, (2.0, -.35, 2.8), 'blue'), S(.16, (2.0, .35, 2.8), 'red'), S(.14, (2.85, -.6, 1.2), 'yellow'), B((.3, 1.9, .3), (2.9, 0, .7), 'steel', bv=.06)]
for i in range(3): tr += [B((.92, .06, .8), (-1.75 + i * 1.12, -.92, 1.12), 'red2', bv=.03), B((.3, .05, .06), (-1.75 + i * 1.12, -.97, 1.42), 'steel')]
for z in (2.18, 2.55): tr += [B((4.4, .09, .09), (-.45, y, z), 'steel') for y in (-.45, .45)]
tr += [B((.07, .95, .07), (-2.5 + i * .42, 0, 2.18), 'steel') for i in range(11)] + wheel(-1.5, -.9) + wheel(1.85, -.9) + wheel(-1.5, .9) + wheel(1.85, .9)
add('truck', tr, shade=.55, d=.6)
# ladder section 4 m along +z with its basket floor at the top
add('ladder', [B((.11, .11, 8), (x, 0, -4), 'steel') for x in (-.55, .55)] + [B((1.1, .08, .08), (0, 0, -.3 - i * .45), 'steel') for i in range(17)])
add('basket', [B((2.6, 1.2, .14), (0, 0, 0), 'iron', bv=.04), B((2.6, .08, .09), (0, -.6, .7), 'red'), B((.09, 1.2, .09), (-1.3, 0, .7), 'red'), B((.09, 1.2, .09), (1.3, 0, .7), 'red')] + [B((.08, .08, .7), (x, -.6, .35), 'red') for x in (-1.3, -.65, 0, .65, 1.3)])
# windmill: tower, and blades around the origin in the xz plane
add('mill', [C(1.9, 6.4, (0, 0, 3.2), 'cream', r2=1.25, seg=12), C(1.55, 1.3, (0, 0, 7.05), 'red', r2=.2, seg=12), C(1.95, .3, (0, 0, .15), 'stone', seg=12), C(1.3, .22, (0, 0, 6.45), 'wood2', seg=12)], shade=.4, d=.8)
bl = [C(.32, .5, (0, 0, 0), 'wood2', (90, 0, 0), seg=10)]
for k in range(4):
    a = k * math.pi / 2; u = (math.cos(a), math.sin(a)); v = (-u[1], u[0])
    def q(r, s): return (u[0] * r + v[0] * s, -.2, u[1] * r + v[1] * s)
    bl.append(mesh('sail', [q(.7, .08), q(3.6, .08), q(3.6, .85), q(.7, .6)], [(0, 1, 2, 3), (3, 2, 1, 0)], mat=P['white'], smooth=False))
    bl.append(B((3.4, .1, .12), (u[0] * 1.9, -.18, u[1] * 1.9), 'wood', (0, -k * 90, 0)))
add('blades', bl, shade=0)
add('heli', [S(1.0, (0, 0, 0), 'red', (1.6, .95, .95), 14), S(.62, (.95, -.3, .08), 'glint', (1.05, .9, .9), 12), C(.3, 2.4, (-2.3, 0, .2), 'red', (0, -90, 0), .1, 10), B((.5, .1, .9), (-3.45, 0, .5), 'yellow', bv=.05), B((2.4, .12, .18), (0, 0, -.1), 'white'), C(.1, .45, (0, 0, 1.05), 'iron', seg=8)]
  + [B((2.3, .14, .14), (0, y, -1.2), 'steel', bv=.04) for y in (-.6, .6)] + [B((.1, .1, .5), (x, y, -.95), 'steel') for x in (-.6, .6) for y in (-.6, .6)])
add('rotor', [B((5.2, .28, .04), (0, 0, 0), 'iron'), B((.28, 5.2, .04), (0, 0, 0), 'iron'), C(.2, .14, (0, 0, 0), 'yellow', seg=8)], shade=0)
# nozzle and gloves: pivot between the hands, barrel along +y (away from the player), about 0.7 long
def tube(a, b, r0, r1, m, seg=10):
    d = [b[i] - a[i] for i in range(3)]; n = math.sqrt(sum(x * x for x in d))
    o = C(r0, n, tuple((a[i] + b[i]) / 2 for i in range(3)), m, (math.degrees(math.acos(d[2] / n)), 0, math.degrees(math.atan2(d[1], d[0])) + 90), r1, seg)
    return o
def hand(y, s):
    g = [S(.082, (s * .032, y, -.055), 'glove', (1.15, 1.3, .9), 10)] + [C(.031, .15, (0, y - .065 + i * .045, -.028), 'glove', (0, 90, 0), seg=7, bv=.014) for i in range(4)] + [C(.034, .11, (-s * .05, y + .02, .05), 'glove', (60, 0, 0), seg=7, bv=.014)]
    w = (s * .09, y - .07, -.12); e = (s * .27, y - .27, -.62)
    mid = lambda k: tuple(w[i] + (e[i] - w[i]) * k for i in range(3))
    g += [tube(w, e, .072, .125, 'navy', 12), tube(mid(0), mid(.09), .083, .086, 'stripe', 12), tube(mid(.3), mid(.37), .093, .097, 'steel', 12), tube((s * .06, y - .04, -.08), w, .07, .078, 'glove')]
    return g
add('nozzle', [C(.052, .4, (0, .04, .02), 'brass', (90, 0, 0), seg=12, bv=.008), C(.075, .11, (0, .28, .02), 'red', (90, 0, 0), seg=14, bv=.012), tube((0, .34, .02), (0, .52, .02), .05, .037, 'gold', 12), tube((0, .5, .02), (0, .57, .02), .052, .062, 'steel', 14),
  C(.064, .05, (0, -.18, .02), 'steel', (90, 0, 0), seg=12, bv=.008), tube((0, -.2, .02), (0, -.7, -.45), .058, .066, 'red2'), B((.028, .2, .06), (0, .08, .1), 'red', bv=.01), S(.035, (0, -.02, .12), 'red'), R(.056, .01, (0, .15, .02), 'steel', (90, 0, 0), 14, 5), R(.056, .01, (0, .38, .02), 'brass', (90, 0, 0), 14, 5)] + hand(-.08, 1) + hand(.17, -1), shade=.45, d=.12)
export('fire/kit.glb')
for o in ALL: print(o.name, len(o.data.polygons), end='; ')
