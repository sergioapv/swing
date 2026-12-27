# Marble Maze: brass fittings for the board, and the desk it stands on.   python3 tools/models/maze.py
import sys, math, random; sys.path.insert(0, 'tools'); from bl import *
def brass(): return mat('brass', '#d8a24a', rough=.24, metal=1)
# ---------- fittings (1 unit = 1 maze cell) ----------
reset(); B = brass(); ST = mat('steel', '#d4d8de', rough=.18, metal=1); RED = mat('red', '#c8281c', rough=.28, coat=.8); IV = mat('ivory', '#f4e8d0', rough=.35, coat=.5); BLK = mat('ebony', '#1c1512', rough=.35, coat=.5); GEM = mat('gem', '#ff9a1a', rough=.12, coat=1, emit=.35)
O = []
# corner bracket: L-shaped plate that wraps the outside corner (corner at the origin, board towards -x/-y)
a = box('cn', (1.0, .5, .05), at=(-.4, -.17, .02), mat=B, bevel=.02); b = box('cn2', (.5, 1.0, .05), at=(-.17, -.4, .02), mat=B, bevel=.02); parts = [a, b]
for x, y in ((-.72, -.17), (-.17, -.17), (-.17, -.72)): parts += [ball('sc', .055, at=(x, y, .05), scale=(1, 1, .5), mat=ST, seg=14)]
parts += [box('s1', (.05, .8, .5), at=(.085, -.33, -.26), mat=B, bevel=.02), box('s2', (.8, .05, .5), at=(-.33, .085, -.26), mat=B, bevel=.02)]; O.append(join(parts, 'corner'))
# knob: turned wood grip on a brass shaft, along +x
k = lathe('kg', [(0, 0), (.30, 0), (.40, .05), (.42, .14), (.36, .24), (.35, .3), (.42, .38), (.44, .5), (.40, .6), (.28, .66), (0, .68)], mat=BLK, seg=40); r1 = torus('kr', .36, .035, at=(0, 0, .27), mat=B, seg=40, seg2=10); s = cyl('ks', .12, .5, at=(0, 0, -.2), mat=B, bevel=.02); cap = lathe('kc', [(0, .67), (.16, .67), (.15, .70), (.08, .725), (0, .73)], mat=B, seg=24)
fl = [cyl('kf', .03, .2, at=(.425 * math.cos(i * math.tau / 14), .425 * math.sin(i * math.tau / 14), .49), mat=B, seg=8, bevel=.01) for i in range(14)]
K = join([k, r1, s, cap] + fl, 'knob'); K.rotation_euler = (0, math.radians(90), 0); apply(K); O.append(K)
# pinball mushroom
O.append(join([lathe('b1', [(0, 0), (.30, 0), (.30, .05), (.22, .07), (.19, .22), (0, .22)], mat=B, seg=36), lathe('b2', [(.14, .2), (.31, .22), (.33, .27), (.29, .34), (.16, .40), (0, .42)], mat=RED, seg=36), torus('b3', .235, .035, at=(0, 0, .13), mat=IV, seg=36, seg2=10), lathe('b4', [(0, .41), (.09, .41), (.07, .45), (0, .465)], mat=B, seg=20)], 'bumper'))
# horseshoe magnet standing up
vs = []; N = 22
def shoe(z0, z1, y0, y1): pass
pts = [(-.24, .02), (-.24, .28)] + [(.24 * -math.cos(i / 12 * math.pi), .28 + .24 * math.sin(i / 12 * math.pi)) for i in range(1, 12)] + [(.24, .28), (.24, .02)]; inn = [(-.10, .02), (-.10, .28)] + [(.10 * -math.cos(i / 12 * math.pi), .28 + .10 * math.sin(i / 12 * math.pi)) for i in range(1, 12)] + [(.10, .28), (.10, .02)]
m1 = extrude('m1', pts + inn[::-1], .17, at=(0, .085, 0), rot=(90, 0, 0), mat=RED, bevel=.02); tips = [box('mt', (.15, .18, .12), at=(x, 0, .05), mat=ST, bevel=.015) for x in (-.17, .17)]
O.append(join([m1] + tips + [cyl('mb', .34, .05, at=(0, 0, .015), mat=B, bevel=.015)], 'magnet'))
# rotor arm: one bar through a hub, along x, length 1 (scaled in the game)
O.append(join([box('r1', (1.9, .1, .16), at=(0, 0, .14), mat=B, bevel=.045)] + [ball('r2', .1, at=(x, 0, .14), mat=RED, seg=18) for x in (-.95, .95)], 'arm')); O.append(join([lathe('h1', [(0, 0), (.2, 0), (.2, .05), (.13, .08), (.13, .26), (.10, .3), (0, .31)], mat=ST, seg=30), ball('h2', .07, at=(0, 0, .32), mat=RED, seg=18)], 'hub'))
# goal cup, a rosette of brass leaves set in the board
g = [lathe('g1', [(.34, .0), (.36, .018), (.44, .022), (.46, .0)], mat=B, seg=48)]
for i in range(12): a = i * math.tau / 12; g.append(ball('gl', .06, at=(.52 * math.cos(a), .52 * math.sin(a), .0), scale=(1, .42, .25), rot=(0, 0, math.degrees(a)), mat=B, seg=14))
O.append(join(g, 'goal'))
# flag for the goal
def flag():
    n = 8; V = []; 
    for i in range(n + 1): x = i / n * .42; w = .035 * math.sin(i / n * 5); V += [(x, w, .86 - i / n * .02), (x, w, .60 + i / n * .09)]
    return mesh('fl', V + [(x, y + .008, z) for x, y, z in V], [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(n)] + [(2 * i + 18, 2 * i + 20, 2 * i + 21, 2 * i + 19) for i in range(n)], mat=RED)
O.append(join([cyl('fp', .018, .9, at=(0, 0, .45), mat=B, seg=12), ball('fb', .035, at=(0, 0, .91), mat=B, seg=12), flag()], 'flag'))
# amber drop (pick-up)
O.append(join([lathe('am', [(0, -.15), (.06, -.13), (.13, -.04), (.13, .02), (.08, .1), (0, .15)], mat=GEM, seg=8)], 'gem'))
# spring pad, button, seesaw plank
O.append(join([cyl('p0', .34, .04, at=(0, 0, .0), mat=B, bevel=.012), torus('p1', .2, .022, at=(0, 0, .035), mat=ST, seg=30, seg2=8), torus('p2', .2, .022, at=(0, 0, .075), mat=ST, seg=30, seg2=8), cyl('p3', .26, .035, at=(0, 0, .11), mat=RED, bevel=.012)], 'spring'))
O.append(join([lathe('q0', [(.2, 0), (.33, 0), (.31, .035), (.23, .04), (.2, .02)], mat=B, seg=36)], 'button0')); O.append(join([lathe('q1', [(0, .07), (.12, .065), (.2, .04), (.2, -.03), (0, -.03)], mat=mat('jade', '#1f9a6a', rough=.2, coat=1, emit=.25), seg=32)], 'button'))
O.append(join([cyl('e0', .07, .82, rot=(90, 0, 0), mat=B, bevel=.02)] + [cyl('e1', .13, .07, at=(0, y, 0), rot=(90, 0, 0), mat=B, bevel=.02) for y in (-.42, .42)], 'axle'))
for i, o in enumerate(O): o.location.x += (i % 6) * 1.6; o.location.y -= (i // 6) * 1.7
ao(O, strength=.6, samples=12, dist=.4)
if 'p' in sys.argv: preview('/home/claude/qa/work/wonder/maze_parts.png', eye=(4, -7.5, 6), look=(4, -1.6, .1), size=(1100, 650), samples=16)
for o in O: o.location = (0, 0, 0) if o.name != 'x' else o.location
export('maze/parts.glb')

# ---------- the desk ----------
reset(); random.seed(4); B = brass(); BLK = mat('ebony', '#1c1512', rough=.35, coat=.5); ST = mat('steel', '#d4d8de', rough=.18, metal=1); GR = mat('lampgreen', '#0f5a3c', rough=.18, coat=1); GLW = mat('bulb', '#ffd9a0', emit=5); TER = mat('terracotta', '#b8562e', rough=.85); LEAF = mat('leaf', '#3f7a34', rough=.55); SOIL = mat('soil', '#2a1a10', rough=1); CER = mat('ceramic', '#e8e0d0', rough=.15, coat=1); TEA = mat('tea', '#6a3410', rough=.08, coat=1); PAPER = mat('paper', '#f0e6cc', rough=.95); INK = mat('ink', '#2b4a7a', rough=.9); W = mat('beech', '#c89a5c', rough=.5, coat=.2)
A = []
# banker's lamp
lx, ly = -8.6, 4.4
A += [lathe('l0', [(0, 0), (1.25, 0), (1.3, .12), (1.1, .24), (.5, .34), (.2, .5), (.14, .8), (.12, 3.6), (.2, 3.7), (.12, 3.85), (0, 3.9)], at=(lx, ly, 0), mat=B, seg=40)]
V, F = [], []; n = 18
for j in range(2):
    for i in range(n + 1): a = math.pi * (i / n); R = 1.15 - .05 * j; V += [(-2.1 + .05 * j, -R * math.cos(a), R * .85 * math.sin(a)), (2.1 - .05 * j, -R * math.cos(a) , R * .85 * math.sin(a))]
o1 = 2 * (n + 1)
for i in range(n): q = 2 * i; F += [(q, q + 1, q + 3, q + 2), (o1 + q, o1 + q + 2, o1 + q + 3, o1 + q + 1)]
for e in (0, 1): F += [tuple(e + 2 * i for i in range(n + 1))[::(1 if e else -1)]]
sh = mesh('shade', V, F, at=(lx, ly - .2, 3.75), rot=(0, 0, 18), mat=GR); A += [sh, cyl('bulb', .22, 2.6, at=(lx, ly - .2, 4.1), rot=(90, 0, 108), mat=GLW, seg=16), ball('fin', .14, at=(lx, ly - .2, 4.82), mat=B, seg=16)]
# plant
px, py = 9.2, 4.6
A += [lathe('pot', [(0, 0), (.95, 0), (1.25, 1.5), (1.4, 1.52), (1.42, 1.85), (1.25, 1.87), (1.2, 1.6), (0, 1.55)], at=(px, py, 0), mat=TER, seg=40), cyl('soil', 1.18, .1, at=(px, py, 1.62), mat=SOIL)]
def leaf(a, L, up, w):
    V, F, n = [], [], 9
    for i in range(n + 1): t = i / n; r = L * t; z = up * (t * 1.9 - 1.55 * t * t); ww = w * math.sin(math.pi * min(1, .08 + t * .92)) ** .8; V += [(r, -ww, z + .10 * ww), (r, 0, z - .12 * ww), (r, ww, z + .10 * ww)]
    for i in range(n): q = 3 * i; F += [(q, q + 3, q + 4, q + 1), (q + 1, q + 4, q + 5, q + 2)]
    return mesh('leaf', V, F, at=(px, py, 1.7), rot=(0, 0, math.degrees(a)), mat=LEAF)
for i in range(16): A.append(leaf(i * 2.4 + random.random() * .5, 1.5 + random.random() * 1.6, 1.4 + 1.9 * random.random(), .3 + .16 * random.random()))
# mug of tea on a saucer
mx, my = 9.3, -3.2
A += [lathe('mug', [(0, .12), (.62, .12), (.82, .3), (.92, .9), (.95, 1.35), (.90, 1.36), (.86, .9), (.7, .32), (0, .3)], at=(mx, my, 0), mat=CER, seg=44), cyl('tea', .87, .02, at=(mx, my, 1.12), mat=TEA), torus('han', .36, .09, at=(mx + 1.12, my, .78), rot=(90, 0, 0), mat=CER, seg=30, seg2=12), lathe('sau', [(0, .03), (.9, .03), (1.45, .2), (1.5, .24), (1.4, .24), (.9, .1), (0, .1)], at=(mx, my, 0), mat=CER, seg=48), torus('band', .955, .02, at=(mx, my, 1.2), mat=INK, seg=44, seg2=8)]
# books
bx, by = -9.6, -1.6
for i, (c, w, d, h, r) in enumerate((('#7a2a24', 2.6, 3.4, .5, 8), ('#24506a', 2.3, 3.1, .42, -7), ('#b08a34', 2.0, 2.8, .36, 14))):
    z = (0, .5, .92)[i]; M = mat('book%d' % i, c, rough=.6); A += [box('bk', (w, d, .06), at=(bx, by, z + .03), rot=(0, 0, r), mat=M, bevel=.02), box('bk', (w, d, .06), at=(bx, by, z + h - .03), rot=(0, 0, r), mat=M, bevel=.02), box('pg', (w - .16, d - .14, h - .1), at=(bx, by, z + h / 2), rot=(0, 0, r), mat=PAPER)]
    v = Matrix.Rotation(math.radians(r), 3, 'Z') @ Vector((-w / 2 + .03, 0, 0)); A.append(box('sp', (.08, d, h), at=(bx + v.x, by + v.y, z + h / 2), rot=(0, 0, r), mat=M, bevel=.03))
# plan paper, pencil, ruler, spare marbles
A += [mesh('plan', [(x * .5, y * .5, .012 + .10 * max(0, (abs(x) - 5) / 1.5) ** 2) for y in range(-5, 6) for x in range(-6, 7)], [(j * 13 + i, j * 13 + i + 1, j * 13 + i + 14, j * 13 + i + 13) for j in range(10) for i in range(12)], at=(-7.4, -5.6, 0), rot=(0, 0, 14), mat=mat('blueprint', '#17365e', rough=.9))]
LN = mat('chalk', '#9fc4ea', rough=.9); rr = Matrix.Rotation(math.radians(14), 3, 'Z')
for (x, y, w, h) in [(0, i - 2, 5.2, .02) for i in range(5)] + [(i - 2.5, 0, .02, 4.4) for i in range(6)] + [(-.6, .7, 2.4, .05), (-.6, -.8, 2.4, .05), (-1.8, -.05, .05, 1.5), (.6, -.05, .05, 1.5), (1.6, .3, .05, 1.8), (1.0, 1.2, 1.2, .05)]: v = rr @ Vector((x, y, 0)); A.append(box('ln', (w, h, .006), at=(-7.4 + v.x, -5.6 + v.y, .022), rot=(0, 0, 14), mat=LN))
PC = mat('pencil', '#e8a51a', rough=.35, coat=.4)
for (x, y, r) in ((-6.2, -5.4, 38), (6.4, -6.0, -24)): A += [cyl('pc', .09, 2.6, at=(x, y, .1), rot=(90, 0, r), mat=PC, seg=6), cyl('pt', .09, .34, at=(x + 1.47 * math.sin(math.radians(r)), y - 1.47 * math.cos(math.radians(r)), .1), rot=(90, 0, r), mat=W, seg=6, r2=.015), cyl('pe', .092, .2, at=(x - 1.4 * math.sin(math.radians(r)), y + 1.4 * math.cos(math.radians(r)), .1), rot=(90, 0, r), mat=B, seg=12)]
A += [box('rul', (4.2, .55, .06), at=(2.0, 6.0, .04), rot=(0, 0, -5), mat=W, bevel=.015)] + [box('tk', (.02, .16 if i % 5 else .28, .004), at=(2.0 + (-2 + i * .16) * .996, 6.0 + .2 - (-2 + i * .16) * .087 - .3, .073), rot=(0, 0, -5), mat=BLK) for i in range(26)]
for i, c in enumerate(('#2a7ad8', '#d83a5a', '#2fae7a')): A.append(ball('mb', .3, at=(6.6 + i * .75, -4.9 + (i % 2) * .6, .3), mat=mat('mbl%d' % i, c, rough=.05, coat=1), seg=24))
ao(A, strength=.75, samples=12, dist=1.6)
by = {}
for o in A: by.setdefault(o.data.materials[0].name, []).append(o)
D = join(A, 'desk'); D.select_set(True)
if 'p' in sys.argv: preview('/home/claude/qa/work/wonder/maze_desk.png', eye=(0, -13, 14), look=(0, 0, 0), size=(1100, 650), samples=16)
export('maze/desk.glb')
