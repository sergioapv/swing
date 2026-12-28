"""Toy-town kit for Sniper: house parts, square furniture, townsfolk (bone name after __) and kitchen robots. The game welds them into a few meshes.
Materials called shirt/hat/skin/pants/hair/wall/tint are recoloured by the game; glass and lamp light up in the evening; water shimmers."""
import sys, random; sys.path.insert(0, 'tools'); from bl import *
reset(); random.seed(4); T = math.tau; OUT = []
P = {k: mat(k, *v[:1], rough=v[1] if len(v) > 1 else .7) for k, v in dict(shirt=['#ffffff'], hat=['#ffffff'], skin=['#ffffff'], pants=['#ffffff'], hair=['#ffffff'], tint=['#ffffff'], wall=['#ffffff'], glass=['#6fa6cc'], lamp=['#ffefb0'], water=['#4db4e0'],
  cream=['#fbf3e0'], stone=['#cfc4b0'], stone2=['#a89c8a'], wood=['#c08048'], wood2=['#8a5630'], iron=['#2c3644'], gold=['#ffc23a'], leaf=['#4f9a3c'], leaf2=['#7cc04a'], white=['#ffffff'], black=['#16161e'], red=['#ff2f3f'], orange=['#ff8a2a'], pink=['#ff6a9a'], yellow=['#ffd84a'], shoe=['#4a2c20'], dark=['#33262c'], mouth=['#a83a3a'],
  mint=['#8fe0c8'], blue=['#4a90e8'], steel=['#d4deea'], steel2=['#8a98b0'], eye=['#7affea'], toast=['#d89a4a'], crust=['#9a5a24'], cloth=['#e8403a'], goldb=['#ffb81e'], goldl=['#ffe48a']).items()}
def item(name, objs, a=True, sub=0, st=None, dist=None):
    if name[0] == 'r' and name != 'roof' and name != 'rail': st, dist = .4, .22
    elif '__head' in name: st, dist = .3, .12
    st = .6 if st is None else st; dist = .45 if dist is None else dist
    o = join(objs, name); 
    for u in list(o.data.uv_layers): o.data.uv_layers.remove(u)
    if a: ao([o], strength=st, samples=16, dist=dist, subdiv=sub)
    OUT.append(o); o.location.x += 0; return o
B = lambda s, at, m, r=(0, 0, 0), bv=0: _seg(box('b', s, at, r, P[m], bv))
def _seg(o):
    for q in o.modifiers: q.segments = 1
    return o
C = lambda r, h, at, m, rot=(0, 0, 0), r2=None, seg=12, bv=0: _seg(cyl('c', r, h, at, rot, P[m], bv, seg, r2))
S = lambda r, at, m, sc=(1, 1, 1), seg=12, rot=(0, 0, 0): ball('s', r, at, sc, rot, P[m], seg)
L = lambda pr, at, m, seg=16, rot=(0, 0, 0): lathe('l', pr, at, rot, P[m], seg)
R = lambda a, b, at, m, rot=(0, 0, 0), s1=16, s2=6: torus('t', a, b, at, rot, P[m], s1, s2)

# ---- house parts (origin on the wall, wall faces −y) ----
def arch(w, h, d, at, m, n=8): # flat panel with a round top, extruded towards −y
    pts = [(-w/2, 0), (w/2, 0)] + [(w/2 * math.cos(i / n * math.pi), h - w/2 + w/2 * math.sin(i / n * math.pi)) for i in range(n + 1)]
    return extrude('a', pts, d, (at[0], at[1], at[2]), (90, 0, 0), P[m])
item('win', [B((1.3, .1, .14), (0, -.06, .88), 'cream'), B((1.5, .3, .12), (0, -.1, -.9), 'cream', bv=.03), B((.13, .1, 1.8), (-.6, -.06, 0), 'cream'), B((.13, .1, 1.8), (.6, -.06, 0), 'cream'), B((.06, .06, 1.7), (0, -.05, 0), 'cream'), B((1.1, .06, .06), (0, -.05, .2), 'cream'), B((1.5, .2, .1), (0, -.08, 1.0), 'cream', bv=.03), B((1.1, .03, 1.7), (0, -.01, 0), 'glass')])
item('winarch', [arch(1.36, 2.05, .1, (0, 0, -.95), 'cream'), arch(1.1, 1.8, .03, (0, -.1, -.83), 'glass'), B((.06, .06, 1.75), (0, -.12, 0), 'cream'), B((1.1, .06, .06), (0, -.12, .3), 'cream'), B((1.5, .3, .12), (0, -.1, -.95), 'cream', bv=.03)])
item('shut', [q for s in (-1, 1) for q in [B((.5, .07, 1.8), (s * .95, -.05, 0), 'tint', bv=.02)] + [B((.38, .05, .1), (s * .95, -.1, -.66 + i * .22), 'tint', (30, 0, 0)) for i in range(7)]])
fl = [B((1.4, .36, .26), (0, -.22, 0), 'wood', bv=.03)] + [S(.17, (-.55 + i * .22, -.24 + random.uniform(-.06, .06), .2), 'leaf', seg=6) for i in range(6)] + [S(.11, (-.58 + i * .165, -.27 + random.uniform(-.1, .06), .32 + random.uniform(-.03, .06)), ['pink', 'yellow', 'white', 'red'][i % 4], seg=6) for i in range(8)]
item('fbox', fl)
item('balc', [B((2.3, 1.4, .16), (0, -.7, 0), 'cream', bv=.04), B((.2, .9, .2), (-.8, -.45, -.16), 'cream'), B((.2, .9, .2), (.8, -.45, -.16), 'cream'), arch(1.5, 2.25, .08, (0, 0, .06), 'cream'), arch(1.2, 2.02, .03, (0, -.08, .08), 'dark'), B((.3, .06, 1.6), (-.5, -.12, .95), 'tint', (0, 0, 14)), B((.3, .06, 1.6), (.5, -.12, .95), 'tint', (0, 0, -14))])
item('rail', [C(.03, .74, (-1.05 + i * .21, -1.33, .42), 'iron', seg=5) for i in range(11)] + [B((2.26, .08, .08), (0, -1.33, .8), 'iron'), B((2.2, .05, .05), (0, -1.33, .16), 'iron')] + [B((.06, 1.3, .07), (s * 1.1, -.7, .8), 'iron') for s in (-1, 1)] + [S(.08, (s * 1.1, -1.33, .88), 'gold', seg=8) for s in (-1, 1)], a=False)
item('door', [arch(1.7, 2.75, .14, (0, 0, 0), 'stone'), arch(1.3, 2.45, .1, (0, -.12, .06), 'tint'), B((.05, .05, 2), (0, -.23, 1.1), 'dark'), B((.4, .05, .7), (-.32, -.22, .75), 'tint', bv=.03), B((.4, .05, .7), (.32, -.22, .75), 'tint', bv=.03), B((.4, .05, .5), (-.32, -.22, 1.65), 'glass'), B((.4, .05, .5), (.32, -.22, 1.65), 'glass'), S(.07, (.1, -.28, 1.1), 'gold', seg=8), B((2, .7, .16), (0, -.3, .06), 'stone2', bv=.03)])
item('shop', [B((3.3, .14, 2.3), (0, -.04, 1.35), 'tint', bv=.03), B((2.9, .05, 1.6), (0, -.12, 1.45), 'glass'), B((.08, .08, 1.6), (0, -.14, 1.45), 'cream'), B((2.9, .4, .1), (0, -.2, .62), 'wood')] + [S(.17, (-1.2 + i * .34, -.25, .78), ['orange', 'yellow', 'pink', 'leaf2'][i % 4], seg=8) for i in range(8)])
aw = []
for i in range(9):
    m = 'tint' if i % 2 == 0 else 'white'; x = -1.6 + i * .4; pts = [(x - .2, 0, .62), (x + .2, 0, .62), (x + .2, -.7, .4), (x - .2, -.7, .4), (x + .2, -1.25, .05), (x - .2, -1.25, .05), (x + .15, -1.27, -.2), (x, -1.27, -.28), (x - .15, -1.27, -.2)]
    aw.append(mesh('aw', pts, [(0, 3, 2, 1), (3, 5, 4, 2), (5, 8, 7, 6, 4), (1, 2, 3, 0), (2, 4, 5, 3)], mat=P[m], smooth=False))
item('awn', aw, a=False)
item('sign', [B((.06, .9, .06), (0, -.45, .5), 'iron'), C(.42, .1, (0, -.75, 0), 'wood', (0, 90, 0), seg=16, bv=.02), C(.33, .13, (0, -.75, 0), 'tint', (0, 90, 0), seg=16)], a=False)
# unit roof: ridge along x, 1 wide, 1 deep, 1 high, two slopes of round-ended tiles
def roof():
    V, F = [], []; rows, cols, n = 7, 11, 3
    for side in (-1, 1):
        for r in range(rows):
            v0 = r / rows; v1 = (r + 1.3) / rows
            for c in range(cols + r % 2):
                w = 1 / cols; x = -.5 + (c + (.5 if r % 2 == 0 else 0)) * w; b = len(V); pts = [(x - w / 2, 1 - v0, 0), (x + w / 2, 1 - v0, 0)] + [(x + w / 2 * math.cos(i / n * math.pi), 1 - (v1 - .3 / rows) - .3 / rows * math.sin(i / n * math.pi), 1) for i in range(n + 1)]
                for (px, t, up) in pts:
                    px = max(-.5, min(.5, px)); V.append((px, side * (1 - t) * .5 * 1.0 + side * up * .012, t + up * .05))
                V += [(q[0], q[1] - side * .004, q[2] - .05) for q in V[b + 2:b + 3 + n]]
                f = tuple(range(b, b + 3 + n)); F.append(f if side < 0 else f[::-1])
                for i in range(n): q = (b + 2 + i, b + 3 + n + i, b + 4 + n + i, b + 3 + i); F.append(q[::-1] if side > 0 else q)
    return mesh('roof', V, F, mat=P['tint'], smooth=False)
rf = roof(); item('roof', [rf, B((1.0, .07, .07), (0, 0, 1.03), 'tint', bv=.02)] , st=.45, dist=.12)
item('chim', [B((.75, .75, 1.7), (0, 0, .5), 'tint'), B((.95, .95, .2), (0, 0, 1.4), 'stone', bv=.03), C(.16, .5, (-.18, 0, 1.7), 'orange', r2=.12, seg=8), C(.16, .4, (.2, 0, 1.65), 'orange', r2=.12, seg=8)])
# ---- square ----
item('fount', [L([(0, 0), (2.75, 0), (2.8, .15), (2.6, .3), (2.55, .7), (2.8, .8), (2.8, .95), (2.35, .95), (2.3, .7)], (0, 0, 0), 'stone', 28), C(2.34, .05, (0, 0, .74), 'water', seg=28), L([(.7, .7), (.45, .95), (.25, 1.3), (.3, 1.75), (.2, 1.9), (1.2, 2.2), (1.3, 2.35), (1.1, 2.35), (.3, 2.15)], (0, 0, 0), 'stone', 20), C(1.1, .04, (0, 0, 2.29), 'water', seg=20), L([(.2, 2.2), (.15, 2.7), (.55, 2.95), (.6, 3.05), (.4, 3.05), (.0, 2.9)], (0, 0, 0), 'stone', 14), S(.16, (0, 0, 3.1), 'gold', seg=10)], st=.6)
item('duck', [S(.3, (0, 0, .14), 'yellow', (1, 1.25, .75), 10), S(.2, (0, -.26, .48), 'yellow', seg=10), C(.08, .16, (0, -.48, .45), 'orange', (90, 0, 0), .03, 8), S(.035, (.09, -.42, .54), 'black', seg=6), S(.035, (-.09, -.42, .54), 'black', seg=6), C(.1, .2, (0, .34, .3), 'yellow', (-50, 0, 0), 0, 8)], a=False)
st = [B((3.4, 1.3, .12), (0, 0, 1.12), 'wood', bv=.03), B((3.2, .1, 1), (0, -.55, .6), 'wood2')] + [B((.24, .06, .95), (-1.45 + i * .29, -.62, .6), 'wood') for i in range(11)] + [C(.07, 2.9, (s * 1.62, y, 1.45), 'wood2', seg=8) for s in (-1, 1) for y in (-.6, .6)]
for i in range(3):
    st += [B((.95, .9, .16), (-1.08 + i * 1.08, -.1, 1.25), 'wood2', (14, 0, 0))]
    for a in range(4):
        for b in range(3): st += [S(.13, (-1.42 + i * 1.08 + a * .23, -.38 + b * .25, 1.35 + b * .07), [['red', 'orange', 'leaf2'], ['yellow', 'pink', 'orange']][(b + a) % 2 * 0 + (i % 2)][i % 3 if i % 2 == 0 else 0], seg=6)]
item('stall', st)
sa = []
for i in range(9):
    m = 'tint' if i % 2 == 0 else 'white'; x = -1.84 + i * .46; pts = [(x - .23, .95, 3.35), (x + .23, .95, 3.35), (x + .23, -.9, 2.85), (x - .23, -.9, 2.85), (x + .16, -.93, 2.6), (x, -.93, 2.5), (x - .16, -.93, 2.6)]
    sa.append(mesh('sa', pts, [(0, 3, 2, 1), (3, 6, 5, 4, 2), (1, 2, 3, 0)], mat=P[m], smooth=False))
item('stalltop', sa, a=False)
def crate(x, y, s, r): return [B((s, s, s), (x, y, s / 2), 'wood', (0, 0, r), .04)] + [q for q in [B((s * 1.03, s * 1.03, s * .13), (x, y, z * s), 'wood2', (0, 0, r)) for z in (.12, .88)]]
item('crates', crate(0, 0, 1.0, 0) + crate(1.0, .2, .8, 23) + [L([(0, 0), (.36, 0), (.47, .3), (.49, .55), (.47, .8), (.36, 1.1), (.3, 1.1), (.3, 1.02), (0, 1.02)], (-.98, 0, 0), 'wood', 14), R(.47, .03, (-.98, 0, .28), 'iron'), R(.47, .03, (-.98, 0, .84), 'iron')] + [S(.17, (.75 + i % 3 * .22, .1 + i // 3 * .2, .87), 'orange', (1, 1, .85), 8) for i in range(6)])
item('lampp', [L([(0, 0), (.24, 0), (.2, .2), (.09, .35), (.07, 2), (.1, 2.1), (.06, 2.2), (.06, 3.5), (.16, 3.6), (0, 3.62)], (0, 0, 0), 'iron', 10), C(.2, .5, (0, 0, 3.88), 'lamp', r2=.28, seg=6), C(.36, .24, (0, 0, 4.24), 'iron', r2=.05, seg=6), S(.07, (0, 0, 4.4), 'gold', seg=6), R(.3, .05, (0, 0, 2.7), 'leaf', s1=12), ] + [S(.09, (.3 * math.cos(i), .3 * math.sin(i), 2.72), ['pink', 'yellow', 'white'][i % 3], seg=6) for i in range(6)], a=False)
def blobtree(n, seed, cone=False):
    random.seed(seed); o = [C(.16, 1.6, (0, 0, .8), 'wood2', r2=.1, seg=7)]
    if cone: o += [C(1.15 - i * .28, 1.5, (0, 0, 1.6 + i * .85), 'leaf', r2=.02, seg=11, bv=0) for i in range(4)]
    else: o += [S(1.15, (0, 0, 2.6), 'leaf', seg=12)] + [S(random.uniform(.6, .8), (.8 * math.cos(i * 1.26), .8 * math.sin(i * 1.26), 2.2 + (i % 2) * .8), 'leaf' if i % 2 else 'leaf2', seg=9) for i in range(5)]
    return o
item('tree1', blobtree(0, 1)); item('tree2', blobtree(0, 2, True)); item('bush', [S(.5, (0, 0, .3), 'leaf', seg=9), S(.4, (.45, .1, .25), 'leaf2', seg=9), S(.36, (-.42, -.05, .22), 'leaf2', seg=8)] + [S(.08, (.45 * math.cos(i * 1.1), -.42 + .1 * math.sin(i), .3 + .3 * math.sin(i * 2.2) ** 2), 'pink', seg=6) for i in range(5)])
item('bench', [B((2, .14, .08), (0, y, .55), 'wood') for y in (-.18, 0, .18)] + [B((2, .07, .13), (0, .3, .8 + i * .18), 'wood') for i in range(2)] + [B((.1, .5, .55), (s * .8, 0, .27), 'iron') for s in (-1, 1)] + [B((.1, .08, .6), (s * .8, .34, .75), 'iron') for s in (-1, 1)])
# ---- clock tower ----
tw = [B((5.4, 5.4, 13), (0, 0, 6.5), 'wall'), B((6.2, 6.2, 1.2), (0, 0, .4), 'stone', bv=.12), B((6.2, 6.2, .3), (0, 0, 8), 'stone', bv=.06), B((6.7, 6.7, .5), (0, 0, 13.1), 'stone', bv=.1), C(2.1, .3, (0, -2.75, 10.5), 'gold', (90, 0, 0), seg=28, bv=.06), C(1.8, .36, (0, -2.76, 10.5), 'white', (90, 0, 0), seg=28), B((.26, .1, 1.05), (.42, -2.98, 10.75), 'black', (0, 58, 0))]
for i in range(12): a = i / 12 * T; tw.append(B((.12, .06, .34 if i % 3 == 0 else .2), (1.5 * math.sin(a), -2.95, 10.5 + 1.5 * math.cos(a)), 'black', (0, math.degrees(a), 0)))
for x in (-1, 1):
    for y in (-1, 1): tw += [B((.8, .8, 4), (x * 2.35, y * 2.35, 15.2), 'wall')]
    tw.append(B((.7, .2, 13), (x * 2.6, -2.7, 6.5), 'stone'))
tw += [B((6.4, 6.4, .5), (0, 0, 17.3), 'stone', bv=.1), L([(0, 16.9), (.2, 16.8), (.7, 16.5), (.85, 15.6), (1.2, 15.1), (1.2, 15.0), (0, 15.0)], (0, 0, 0), 'gold', 16), C(4.7, 1.4, (0, 0, 18.1), 'tint', (0, 0, 45), 3.0, 4), C(3.05, 4, (0, 0, 20.7), 'tint', (0, 0, 45), .12, 4), S(.3, (0, 0, 22.8), 'gold', seg=10), C(.05, 1.6, (0, 0, 23.5), 'gold', seg=6), B((1.3, .06, .12), (0, 0, 23.6), 'gold'), S(.28, (.55, 0, 23.95), 'gold', (1, .4, .8), 8), arch(1.5, 2.6, .2, (0, -2.75, .9), 'wood')]
for z in (3.6, 6): tw.append(arch(1, 1.7, .1, (0, -2.72, z), 'glass'))
item('tower', tw, st=.3, dist=.8); item('hand', [B((.18, .06, 1.5), (0, 0, .6), 'black'), S(.17, (0, 0, 0), 'gold', seg=8)], a=False)
# ---- windmill, balloon ----
item('mill', [L([(0, 0), (2.4, 0), (1.5, 6.2), (1.7, 6.3), (0, 6.3)], (0, 0, 0), 'white', 14), C(1.8, 1.7, (0, 0, 7.1), 'cloth', r2=.1, seg=14), arch(1, 1.8, .3, (0, -2.05, .2), 'wood'), arch(.7, 1.1, .3, (0, -1.7, 3.6), 'glass'), C(.18, 1.4, (0, -1.9, 5.9), 'wood2', (90, 0, 0), seg=8)])
item('blades', [q for i in range(4) for a in [i * math.pi / 2] for q in [B((.14, .1, 4.4), (2.2 * math.sin(a), 0, 2.2 * math.cos(a)), 'wood2', (0, math.degrees(a), 0)), B((1, .05, 3.2), (2.7 * math.sin(a) + .45 * math.cos(a), 0, 2.7 * math.cos(a) - .45 * math.sin(a)), 'cream', (0, math.degrees(a), 0))]], a=False)
bl_ = []
for i in range(12):
    prof = [(.55, 2.2), (1.1, 3), (2.1, 4.2), (2.75, 5.6), (2.7, 6.9), (1.9, 8.1), (.8, 8.7), (0, 8.8)]; V = []; F = []
    for r, z in prof:
        for k in range(3): a = (i + k / 2) / 12 * T; q = r * (1 + (.05 if k == 1 else 0)); V.append((q * math.cos(a), q * math.sin(a), z))
    for k in range(len(prof) - 1):
        for j in range(2): F.append((k * 3 + j, k * 3 + j + 1, k * 3 + j + 4, k * 3 + j + 3))
    bl_.append(mesh('bl', V, F, mat=P[['cloth', 'cream', 'yellow'][i % 3]]))
item('hotair', bl_ + [B((1.6, 1.3, .8), (0, 0, .3), 'wood', bv=.08), B((1.7, 1.4, .14), (0, 0, .72), 'wood2', bv=.04)] + [C(.03, 1.7, (x * .6, y * .5, 1.5), 'iron', seg=5) for x in (-1, 1) for y in (-1, 1)], a=False)

# ---- townsfolk: 1.85 m toys with big heads. bones: hip legs, shoulder arms, head ----
def face(z=1.42):
    o = [S(.36, (0, 0, z), 'skin', (1, .95, .95), 16), S(.075, (0, -.36, z - .03), 'skin', (1.1, 1, .9), 8), S(.07, (.35, .01, z), 'skin', (.6, 1, 1), 6), S(.07, (-.35, .01, z), 'skin', (.6, 1, 1), 6)]
    for s in (-1, 1): o += [S(.085, (s * .13, -.285, z + .07), 'white', (.85, .6, 1.1), 8), S(.05, (s * .125, -.335, z + .07), 'black', (.9, .5, 1.1), 8)]
    m = [( .13 * math.cos(math.pi + i / 6 * math.pi), .09 * math.sin(math.pi + i / 6 * math.pi)) for i in range(7)]; o += [extrude('m', m, .04, (0, -.3, z - .1), (90, 0, 0), P['mouth'])]
    return o + [S(.375, (0, .085, z + .075), 'hair', (1, .92, .96), 12)]
def limbs(n, leg):
    for s, b in ((-1, 'R'), (1, 'L')):
        item(n + '__leg' + b, [C(.12, .36, (s * .16, 0, .27), leg, r2=.14, seg=9), S(.15, (s * .16, -.06, .08), 'shoe', (.9, 1.35, .62), 9)], a=False)
        item(n + '__arm' + b, [C(.085, .42, (s * .46, 0, .82), 'shirt', (0, -s * 18, 0), .115, 8), S(.115, (s * .4, 0, 1.0), 'shirt', seg=8), S(.1, (s * .53, 0, .59), 'skin', seg=8)], a=False)
item('bodya', [L([(0, .4), (.3, .4), (.34, .55)], (0, 0, 0), 'pants', 12), L([(.345, .53), (.37, .75), (.34, .95), (.22, 1.08), (.1, 1.12), (0, 1.12)], (0, 0, 0), 'shirt', 14), R(.345, .03, (0, 0, .55), 'shoe', s1=12, s2=4)] + [S(.03, (0, -.36, .7 + i * .13), 'white', seg=6) for i in range(3)], sub=0); limbs('bodya', 'pants')
item('bodyb', [L([(0, .3), (.5, .3), (.52, .34), (.36, .68), (.33, .8), (.34, .95), (.22, 1.08), (.1, 1.12), (0, 1.12)], (0, 0, 0), 'shirt', 14), R(.5, .035, (0, 0, .34), 'white', s1=16, s2=4), R(.345, .035, (0, 0, .76), 'white', s1=12, s2=4), R(.17, .05, (0, 0, 1.09), 'white', s1=10, s2=4)]); limbs('bodyb', 'skin')
item('bodya__head', face()); item('bodyb__head', face() + [S(.15, (s * .37, .1, 1.3), 'hair', (.8, .9, 1.2), 7) for s in (-1, 1)])
H = lambda n, o: item('hat' + n + '__head', o, a=False)
H('none', [S(.17, (.2 * math.cos(i * 1.26), .05 + .2 * math.sin(i * 1.26), 1.74), 'hair', seg=7) for i in range(5)] + [S(.17, (0, .02, 1.82), 'hair', seg=7)])
H('cap', [S(.385, (0, .03, 1.55), 'hat', (1, 1, .85), 12), S(.3, (0, -.33, 1.6), 'hat', (.95, .95, .16), 10), S(.05, (0, .03, 1.89), 'white', seg=6)])
H('top', [L([(.56, 1.64), (.58, 1.68), (.33, 1.72), (.33, 1.8), (.36, 2.28), (.34, 2.32), (0, 2.32)], (0, 0, 0), 'hat', 16), C(.345, .13, (0, 0, 1.79), 'black', seg=16)])
H('cone', [C(.36, .85, (0, 0, 2.06), 'hat', r2=.02, seg=14), S(.13, (0, 0, 2.5), 'white', seg=8)] + [S(.06, (.27 * math.cos(i * 1.6 - 1.6), .27 * math.sin(i * 1.6 - 1.6), 1.86 + i % 2 * .1), 'white', seg=6) for i in range(5)])
H('straw', [L([(.72, 1.6), (.74, 1.63), (.4, 1.68), (.36, 1.9), (.2, 1.98), (0, 1.99)], (0, 0, 0), 'hat', 18), C(.395, .1, (0, 0, 1.73), 'white', seg=16)])
H('beanie', [S(.39, (0, .02, 1.58), 'hat', (1, 1, .95), 12), R(.36, .075, (0, .01, 1.6), 'white', s1=14, s2=6), S(.15, (0, .02, 2.0), 'white', seg=8)])
H('chef', [C(.34, .32, (0, 0, 1.78), 'hat', r2=.36, seg=14)] + [S(.23, (.22 * math.cos(i * 1.05), .22 * math.sin(i * 1.05), 2.02), 'hat', seg=8) for i in range(6)] + [S(.25, (0, 0, 2.1), 'hat', seg=8)])
item('exballoon', [C(.012, 1.9, (.62, -.04, 1.55), 'white', seg=4), S(.4, (.62, -.04, 2.8), 'pink', (1, 1, 1.18), 14), C(.06, .08, (.62, -.04, 2.32), 'pink', r2=.02, seg=6)], a=False)
item('exscarf', [R(.23, .1, (0, 0, 1.1), 'orange', s1=14, s2=6), B((.17, .09, .5), (.14, -.37, .84), 'orange', (-6, 0, 6), .02), B((.17, .1, .08), (.14, -.38, .68), 'white', (-6, 0, 6))], a=False)
um = [C(.025, 1.7, (.6, -.05, 1.35), 'wood2', seg=5)]
for i in range(8):
    a0, a1 = i / 8 * T, (i + 1) / 8 * T; c = [(.6 + r * math.cos(a), -.05 + r * math.sin(a), z) for r, z in ((.95, 2.12), (.6, 2.38), (0, 2.5)) for a in (a0, a1)]; um.append(mesh('u', c, [(0, 1, 3, 2), (2, 3, 5), (2, 3, 1, 0), (5, 3, 2)], mat=P['mint' if i % 2 else 'white'], smooth=False))
item('exumbrella', um, a=False)
item('exbasket', [L([(0, .38), (.2, .38), (.28, .62), (.25, .62), (0, .5)], (-.62, -.05, 0), 'wood', 10), R(.24, .025, (-.62, -.05, .64), 'wood2', (90, 0, 0), 12, 4), S(.11, (-.7, -.08, .66), 'red', seg=7), S(.11, (-.55, -.1, .66), 'leaf2', seg=7), S(.11, (-.62, .06, .67), 'yellow', seg=7)], a=False)

# ---- kitchen robots: bulb at 2.02, head 1.42, body .7 (the hit areas of the game) ----
def rbase(n, c, c2):
    for s, b in ((-1, 'R'), (1, 'L')):
        item(n + '__leg' + b, [C(.07, .3, (s * .2, 0, .28), 'steel2', seg=8), S(.17, (s * .22, -.06, .08), c2, (.9, 1.35, .7), 10)], a=False)
        item(n + '__arm' + b, [R(.1, .035, (s * .5, 0, .98 - i * .1), 'steel2', s1=10, s2=5) for i in range(4)] + [S(.13, (s * .5, 0, 1.02), c, seg=8), S(.14, (s * .5, -.02, .54), c2, seg=8), C(.05, .16, (s * .45, -.06, .43), c2, (0, 20, 0), seg=6), C(.05, .16, (s * .56, -.06, .43), c2, (0, -20, 0), seg=6)], a=False)
def reyes(y, z, s=.13): return [q for k in (-1, 1) for q in [C(.105, .06, (k * s, y, z), 'white', (90, 0, 0), seg=14), C(.075, .08, (k * s, y - .01, z), 'eye', (90, 0, 0), seg=12), C(.035, .1, (k * s * .9, y - .015, z), 'black', (90, 0, 0), seg=8)]]
bulb = lambda z=2.02: [C(.09, .1, (0, 0, z - .16), 'steel2', seg=8), S(.15, (0, 0, z), 'red', seg=12)]
item('rtoast', [_seg(box('b', (.8, .56, .66), (0, 0, .73), (0, 0, 0), P['orange'], .1)), C(.2, .06, (0, -.29, .75), 'cream', (90, 0, 0), seg=16), B((.03, .05, .15), (.03, -.33, .79), 'red', (0, 25, 0)), B((.8, .5, .06), (0, 0, .42), 'steel2')]); rbase('rtoast', 'orange', 'steel')
item('rtoast__head', [_seg(box('b', (.88, .58, .56), (0, 0, 1.4), (0, 0, 0), P['steel'], .13)), B((.62, .1, .03), (0, -.12, 1.685), 'dark'), B((.62, .1, .03), (0, .12, 1.685), 'dark'), B((.5, .07, .3), (-.03, .12, 1.74), 'toast', (0, 4, 0), .05), B((.08, .12, .1), (.48, 0, 1.45), 'orange', bv=.02), B((.3, .03, .05), (0, -.3, 1.25), 'dark')] + reyes(-.29, 1.45) + bulb())
item('rtea', [L([(0, .4), (.34, .4), (.46, .6), (.46, .85), (.3, 1.03), (0, 1.05)], (0, 0, 0), 'blue', 18), R(.465, .03, (0, 0, .72), 'yellow', s1=18, s2=5), S(.06, (0, -.44, .88), 'yellow', seg=8)]); rbase('rtea', 'blue', 'white')
item('rtea__head', [L([(0, 1.12), (.3, 1.12), (.45, 1.3), (.46, 1.5), (.33, 1.7), (.28, 1.72)], (0, 0, 0), 'white', 20), L([(.32, 1.7), (.3, 1.76), (.12, 1.84), (0, 1.86)], (0, 0, 0), 'blue', 18), C(.09, .42, (.56, 0, 1.5), 'blue', (0, 40, 0), .05, 10), R(.17, .045, (-.5, 0, 1.44), 'blue', (90, 0, 0), 14, 6), R(.455, .02, (0, 0, 1.3), 'blue', s1=18, s2=4), S(.05, (0, -.47, 1.36), 'pink', (1.5, .5, .8), 8)] + reyes(-.42, 1.52) + bulb())
item('rclock', [_seg(box('b', (.7, .5, .6), (0, 0, .72), (0, 0, 0), P['mint'], .14)), C(.05, .06, (-.15, -.26, .8), 'red', (90, 0, 0), seg=8), C(.05, .06, (0, -.26, .8), 'yellow', (90, 0, 0), seg=8), C(.05, .06, (.15, -.26, .8), 'blue', (90, 0, 0), seg=8), R(.13, .04, (0, .3, .75), 'gold', (90, 0, 0), 12, 5)]); rbase('rclock', 'mint', 'red')
item('rclock__head', [C(.45, .4, (0, 0, 1.4), 'red', (90, 0, 0), seg=24, bv=.05), C(.37, .44, (0, 0, 1.4), 'cream', (90, 0, 0), seg=24), S(.2, (-.3, 0, 1.83), 'gold', (1, 1, .75), 12, (0, -28, 0)), S(.2, (.3, 0, 1.83), 'gold', (1, 1, .75), 12, (0, 28, 0)), B((.03, .03, .2), (.05, -.235, 1.28), 'black', (0, 60, 0)), B((.03, .03, .16), (-.06, -.235, 1.27), 'black', (0, -60, 0))] + [B((.03, .03, .07), (.31 * math.sin(i * T / 8), -.225, 1.4 + .31 * math.cos(i * T / 8)), 'black', (0, i * 45, 0)) for i in range(8)] + reyes(-.23, 1.45) + bulb())
item('rgold', [L([(0, .4), (.34, .4), (.46, .6), (.46, .85), (.3, 1.03), (0, 1.05)], (0, 0, 0), 'goldb', 18), R(.465, .04, (0, 0, .72), 'red', s1=18, s2=5)]); rbase('rgold', 'goldb', 'goldl')
item('rgold__head', [L([(0, 1.12), (.3, 1.12), (.45, 1.3), (.46, 1.5), (.33, 1.7), (0, 1.75)], (0, 0, 0), 'goldl', 20), C(.3, .14, (0, 0, 1.78), 'goldb', seg=16)] + [C(.07, .2, (.26 * math.cos(i * T / 7), .26 * math.sin(i * T / 7), 1.92), 'goldb', r2=0, seg=6) for i in range(7)] + [C(.09, .42, (.56, 0, 1.5), 'goldb', (0, 40, 0), .05, 10), R(.17, .045, (-.5, 0, 1.44), 'goldb', (90, 0, 0), 14, 6), B((.2, .04, .06), (0, -.46, 1.3), 'red', bv=.02)] + reyes(-.42, 1.52) + bulb())
export('sniper/kit.glb')
tri = {}
for o in OUT: o.data.calc_loop_triangles(); tri[o.name] = len(o.data.loop_triangles)
print(tri)
# contact sheet
if '-p' in sys.argv:
    import re
    from bpy import data
    # line everything up in rows
    fam = {}
    for o in OUT: fam.setdefault(o.name.split('__')[0], []).append(o)
    people = ['bodya', 'bodyb', 'hatnone', 'hatcap', 'hattop', 'hatcone', 'hatstraw', 'hatbeanie', 'hatchef', 'exballoon', 'exscarf', 'exumbrella', 'exbasket', 'rtoast', 'rtea', 'rclock', 'rgold']; big = ['tower', 'mill', 'blades', 'hotair']
    for o in OUT: o.location.x += 500
    W = [('bodya', 'hatcap', 'exscarf'), ('bodyb', 'hatstraw', 'exbasket'), ('bodya', 'hattop', 'exumbrella'), ('bodyb', 'hatbeanie', 'exballoon'), ('rtoast',), ('rtea',), ('rclock',), ('rgold',)]
    x = 0
    for g in W:
        for f in g:
            for o in fam[f]: q = o.copy(); q.location.x = x; bpy.context.collection.objects.link(q)
        x += 1.9
    x = -2
    for f in fam:
        if f in people + big or f == 'hand': continue
        for o in fam[f]: q = o.copy(); w = o.dimensions.x; x += w / 2 + .3; q.location = (x - 6, 5, 3.6 if o.location.z == 0 and f in ('win', 'winarch', 'shut', 'fbox', 'balc', 'rail', 'awn', 'sign', 'roof') else 2.6); x += w / 2 + .3; bpy.context.collection.objects.link(q)
    preview('/home/claude/qa/work/sniper/kit.png', eye=(6.5, -13, 3.6), look=(6.5, 0, 1.9), size=(1500, 700), samples=12)
