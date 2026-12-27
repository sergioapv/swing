# Models for Drone Rush: the racing drone, gate, tower crane, and the things standing around on a building site.
import sys, math; sys.path.insert(0, 'tools'); from bl import *
OUT = '/home/claude/qa/work/air/'
def M():
    return dict(teal=mat('teal', '#1aa79c', rough=.35, coat=.5), org=mat('org', '#f08a24', rough=.4, coat=.4), yel=mat('yel', '#f2b01e', rough=.42, coat=.4), dark=mat('dark', '#20262c', rough=.5), carbon=mat('carbon', '#15181c', rough=.28, coat=.6),
        steel=mat('steel', '#9aa6ae', rough=.35, metal=1), rust=mat('rust', '#8a4a30', rough=.7, metal=.3), conc=mat('conc', '#a8a49c', rough=.9), white=mat('white', '#e8e6de', rough=.5), glass=mat('glass', '#16343c', rough=.08, metal=.4), wood=mat('wood', '#b98a54', rough=.8), rub=mat('rub', '#17181a', rough=.9),
        lamp=mat('lamp', '#ffd9a0', emit=7), led=mat('led', '#2af0dc', emit=6), red=mat('redl', '#ff4028', emit=6), copper=mat('copper', '#c86a34', rough=.3, metal=1))
def bar(n, a, b, w, m): a, b = Vector(a), Vector(b); d = b - a; o = box(n, (w, w, d.length), mat=m); o.rotation_euler = d.to_track_quat('Z', 'Y').to_euler(); o.location = (a + b) / 2; return o

# ---- drone (about .9 m across, chunky so it reads from afar) ----
reset(); m = M(); P = []
P += [box('b1', (.2, .52, .025), (0, 0, .0), mat=m['carbon'], bevel=.01), box('b2', (.17, .46, .02), (0, 0, .11), mat=m['carbon'], bevel=.008)]
for x in (-.075, .075):
    for y in (-.19, 0, .19): P.append(cyl('st', .012, .1, (x, y, .055), mat=m['org'], seg=10))
P.append(box('esc', (.11, .2, .07), (0, .02, .05), mat=m['dark'], bevel=.01))
P.append(box('bat', (.115, .3, .085), (0, .03, .17), mat=m['org'], bevel=.022)); P += [box('strap', (.13, .035, .1), (0, y, .17), mat=m['dark'], bevel=.01) for y in (-.05, .11)]
cam = box('cam', (.1, .1, .1), (0, -.235, .06), (28, 0, 0), m['teal'], .018); P.append(cam); P.append(cyl('lens', .037, .06, (0, -.3, .1), (118, 0, 0), m['glass'], .006, 20)); P.append(torus('lr', .038, .008, (0, -.325, .113), (118, 0, 0), m['steel'], 20, 8))
for sx in (-1, 1):
    P.append(box('side', (.012, .16, .11), (sx * .075, -.23, .055), mat=m['carbon'], bevel=.004))
    P.append(bar('ant', (sx * .05, .23, .1), (sx * .13, .36, .27), .014, m['dark'])); P.append(cyl('antt', .02, .05, (sx * .137, .37, .285), (-35, sx * 25, 0), m['org'], .006, 10))
    for sy in (-1, 1):
        e = (sx * .31, sy * .3, .01); P.append(bar('arm', (sx * .06, sy * .08, .0), e, .046, m['carbon'])); P.append(box('as', (.02, .22, .02), (sx * .2, sy * .2, .03), (0, 0, -sx * sy * 45), m['led' if sy < 0 else 'red']))
        P.append(cyl('mot', .055, .06, (e[0], e[1], .05), mat=m['org'], bevel=.01, seg=20)); P.append(cyl('mot2', .05, .025, (e[0], e[1], .085), mat=m['steel'], bevel=.006, seg=20)); P.append(cyl('nut', .014, .05, (e[0], e[1], .11), mat=m['teal'], bevel=.004, seg=8)); P.append(cyl('foot', .022, .06, (e[0], e[1], -.03), mat=m['rub'], bevel=.008, seg=10))
D = join(P, 'drone'); ao([D], .7, 24, .3)
V, F = [], []
for k in range(3):
    a0 = k * math.tau / 3
    for i in range(6): r = .02 + i * .036; w = (.026, .036, .038, .034, .026, .01)[i]; tw = .5 - i * .06; [V.append((r * math.cos(a0) - s * w * math.sin(a0), r * math.sin(a0) + s * w * math.cos(a0), s * w * tw)) for s in (-1, 1)]
    F += [(k * 12 + i * 2, k * 12 + i * 2 + 2, k * 12 + i * 2 + 3, k * 12 + i * 2 + 1) for i in range(5)]
pr = mesh('prop', V, F, mat=m['teal']); s = pr.modifiers.new('s', 'SOLIDIFY'); s.thickness = .006; pr.location = (0, 0, .125)
D2 = [D, pr]; preview(OUT + 'p_drone.png', (.9, -1.1, .8), (0, 0, .05), (640, 420), 16); pr.location = (0, 0, 0); export('drone/drone.glb', D2)

# ---- gate: 1 unit = half opening; square with cut corners, truss outside, a groove for the light strip ----
reset(); m = M(); P = []; R = 2.6; c = .8; O = [(-R, -R + c), (-R + c, -R), (R - c, -R), (R, -R + c), (R, R - c), (R - c, R), (-R + c, R), (-R, R - c)]
for i in range(8):
    a, b = Vector((*O[i], 0)), Vector((*O[(i + 1) % 8], 0)); a3, b3 = (a.x, 0, a.y), (b.x, 0, b.y); a4, b4 = (a.x * 1.17, 0, a.y * 1.17), (b.x * 1.17, 0, b.y * 1.17)
    for y in (-.2, .2): P += [bar('in', (a3[0], y, a3[2]), (b3[0], y, b3[2]), .09, m['dark']), bar('out', (a4[0], y, a4[2]), (b4[0], y, b4[2]), .1, m['org'])]
    n = 5 if i % 2 else 2; n = max(2, round((b - a).length / .8))
    for k in range(n):
        p, q = a.lerp(b, k / n), a.lerp(b, (k + .5) / n) * 1.17; r = a.lerp(b, (k + 1) / n)
        for y in (-.2, .2): P += [bar('w', (p.x, y, p.y), (q.x, y, q.y), .05, m['dark']), bar('w', (q.x, y, q.y), (r.x, y, r.y), .05, m['dark'])]
    P.append(bar('x', (a4[0], -.2, a4[2]), (a4[0], .2, a4[2]), .1, m['steel']))
P += [box('sign', (1.5, .1, .5), (0, -.27, R * 1.17 + .28), mat=m['dark'], bevel=.05)]
for sx in (-1, 1): P += [box('sp', (.42, .5, .42), (sx * 2.78, 0, 2.78), (0, 45, 0), m['teal'], .06)]
G = join(P, 'gate'); L = []
for i in range(8): a, b = O[i], O[(i + 1) % 8]; k = .975; L.append(bar('l', (a[0] * k, 0, a[1] * k), (b[0] * k, 0, b[1] * k), .13, m['led']))
L.append(text('t', '>>>', .5, .02, (0, -.335, R * 1.17 + .28), (90, 0, 0), m['led'])); led = join(L, 'led'); preview(OUT + 'p_gate.png', (3, -8, 2), (0, 0, 0), (480, 480), 12); export('drone/gate.glb', [G, led])

# ---- tower crane: mast section (6 m) and the turning top ----
reset(); m = M(); P = []; w = .9
for x in (-w, w):
    for y in (-w, w): P.append(box('leg', (.2, .2, 6), (x, y, 3), mat=m['yel']))
for z in range(4):
    z0, z1 = z * 1.5, z * 1.5 + 1.5
    for (a, b) in (((-w, -w), (w, -w)), ((w, -w), (w, w)), ((w, w), (-w, w)), ((-w, w), (-w, -w))): P.append(bar('d', (*(a if z % 2 else b), z0), (*(b if z % 2 else a), z1), .1, m['yel'])); P.append(bar('h', (*a, z0), (*b, z0), .1, m['yel']))
mast = join(P, 'mast'); P = [cyl('ring', 1.5, .5, (0, 0, .25), mat=m['dark'], bevel=.08, seg=24), box('base', (2, 2.2, 1), (0, 0, 1), mat=m['yel'], bevel=.08)]
P += [box('cab', (1.5, 1.9, 1.9), (1.75, -.6, 1.5), mat=m['yel'], bevel=.12), box('cabg', (1.35, .1, 1.2), (1.75, -1.56, 1.6), mat=m['glass'], bevel=.03), box('cabs', (.1, 1.4, 1.0), (2.5, -.6, 1.7), mat=m['glass'], bevel=.03), box('cabl', (1.0, .12, .14), (1.75, -1.6, 2.35), mat=m['lamp'])]
top = (0, 0, 8.4); 
for x in (-.8, .8): P += [bar('a', (x, -.8, 1.5), top, .18, m['yel']), bar('a', (x, .8, 1.5), top, .18, m['yel'])]
def lattice(y0, y1, n, z=2.0, hw=.65, ht=1.3, taper=.55):
    for i in range(n):
        a, b = y0 + (y1 - y0) * i / n, y0 + (y1 - y0) * (i + 1) / n; ka, kb = 1 - taper * i / n, 1 - taper * (i + 1) / n; mid = (a + b) / 2
        for x in (-1, 1): P.append(bar('b', (x * hw, a, z), (x * hw, b, z), .14, m['yel'])); P.append(bar('w', (x * hw, a, z), (0, mid, z + ht * (ka + kb) / 2), .08, m['yel'])); P.append(bar('w', (x * hw, b, z), (0, mid, z + ht * (ka + kb) / 2), .08, m['yel']))
        P.append(bar('t', (0, a, z + ht * ka), (0, b, z + ht * kb), .15, m['yel'])); P.append(bar('c', (-hw, a, z), (hw, a, z), .07, m['yel']))
lattice(-1, -42, 17); lattice(1, 13, 5, taper=0)
P += [bar('tie', top, (0, -27, 2.9), .07, m['dark']), bar('tie', top, (0, -14, 3.2), .07, m['dark']), bar('tie', top, (0, 12.4, 3.3), .07, m['dark'])] + [box('cw', (1.7, .8, 2.6), (0, 10.4 + i * .9, 1.0), mat=m['conc'], bevel=.06) for i in range(3)] + [box('r1', (.3, .3, .3), (0, 0, 8.6), mat=m['red']), box('r2', (.3, .3, .3), (0, -42, 2.6), mat=m['red'])]
P += [box('ban', (.06, 7, 1.0), (-.72, -8, 2.5), mat=m['teal'], bevel=.02)]
topo = join(P, 'top'); topo.location = (0, 0, 0); preview(OUT + 'p_crane.png', (22, -40, 12), (0, -12, 3), (640, 360), 10); export('drone/crane.glb', [mast, topo])

# ---- site furniture: each a joined object in one file ----
reset(); m = M(); A = []
def item(n, P, s=.75, d=1.2): o = join(P, n); ao([o], s, 12, d); A.append(o); return o
P = [box('c', (2.4, 6, 2.5), (0, 0, 1.3), mat=m['teal'], bevel=.03)] + [box('r', (.08, .14, 2.2), (sx * 1.22, -2.8 + i * .4, 1.3), mat=m['teal']) for sx in (-1, 1) for i in range(15)] + [box('f', (2.5, .16, 2.6), (0, sy * 2.95, 1.3), mat=m['dark'], bevel=.03) for sy in (-1, 1)] + [box('d', (1.05, .1, 2.2), (sx * .56, -3.03, 1.3), mat=m['teal'], bevel=.03) for sx in (-1, 1)] + [cyl('k', .035, 2.2, (x, -3.11, 1.3), mat=m['steel'], seg=8) for x in (-.8, -.3, .3, .8)]
item('container', P)
P = [box('c', (2.6, 6.4, 2.7), (0, 0, 1.6), mat=m['white'], bevel=.06), box('roof', (2.8, 6.6, .16), (0, 0, 3.02), mat=m['org'], bevel=.04), box('st', (2.62, 6.42, .3), (0, 0, .55), mat=m['org'], bevel=.02), box('dr', (.1, 1, 2.0), (1.31, 1.9, 1.5), mat=m['teal'], bevel=.03)] + [box('w', (.1, 1.5, 1.0), (1.31, y, 1.95), mat=m['lamp'], bevel=.02) for y in (-2, .1)] + [box('wf', (.14, .07, 1.0), (1.32, y, 1.95), mat=m['white']) for y in (-2, .1)] + [box('s', (.9, .9, .2), (1.7, 1.9, .2 + i * .0), mat=m['steel']) for i in range(1)]
item('cabin', P)
P = [cyl('t', .5, .5, (sx * 1.3, y, .5), (0, 90, 0), m['rub'], .1, 18) for sx in (-1, 1) for y in (-1.7, 1.7)] + [box('tr', (.55, 3.4, .95), (sx * 1.3, 0, .5), mat=m['rub'], bevel=.12) for sx in (-1, 1)] + [cyl('w', .3, .1, (sx * 1.6, y, .5), (0, 90, 0), m['steel'], .03, 14) for sx in (-1, 1) for y in (-1.5, -.75, 0, .75, 1.5)]
P += [cyl('turn', .8, .3, (0, 0, 1.1), mat=m['dark'], seg=20), box('body', (2.7, 3.2, .9), (0, .5, 1.7), mat=m['yel'], bevel=.16), box('eng', (2.6, 1.3, .9), (0, 1.5, 2.3), mat=m['yel'], bevel=.2), box('cab', (1.1, 1.7, 1.6), (-.75, -.5, 2.8), mat=m['yel'], bevel=.14), box('g1', (.95, .08, 1.2), (-.75, -1.37, 2.9), mat=m['glass'], bevel=.03), box('g2', (.08, 1.3, .95), (-1.32, -.5, 3.0), mat=m['glass'], bevel=.03)]
b0, b1, b2, b3 = (.45, -.9, 2.0), (.45, -3.4, 5.2), (.45, -6.2, 4.2), (.45, -6.6, 1.5)
P += [bar('bm', b0, b1, .5, m['yel']), bar('bm', b1, b2, .42, m['yel']), bar('st', b2, b3, .34, m['yel']), bar('hy', (.45, -1.4, 1.6), (.45, -2.9, 4.2), .16, m['steel']), bar('hy', (.45, -3.2, 5.7), (.45, -5.7, 4.9), .14, m['steel'])]
bk = box('bk', (1.3, 1.1, 1.0), (.45, -6.4, 1.0), (20, 0, 0), m['dark'], .12); P.append(bk); P += [box('th', (.12, .4, .12), (.45 + i * .28, -5.75, .55), (20, 0, 0), m['steel'], .02) for i in range(-2, 3)]; P += [box('lt', (.3, .1, .15), (-.75, -1.4, 3.65), mat=m['lamp'])]
item('digger', P)
P = [cyl('t', .55, .4, (sx * 1.05, y, .55), (0, 90, 0), m['rub'], .1, 20) for sx in (-1, 1) for y in (-3.0, 1.2, 2.5)] + [cyl('h', .25, .42, (sx * 1.06, y, .55), (0, 90, 0), m['steel'], .03, 12) for sx in (-1, 1) for y in (-3.0, 1.2, 2.5)]
P += [box('ch', (1.1, 7.6, .35), (0, 0, .85), mat=m['dark'], bevel=.05), box('cab', (2.3, 1.9, 2.1), (0, -3.2, 1.95), mat=m['org'], bevel=.22), box('ws', (2.0, .1, .95), (0, -4.14, 2.3), mat=m['glass'], bevel=.04), box('sw', (2.34, .9, .75), (0, -3.3, 2.35), mat=m['glass'], bevel=.04), box('bp', (2.3, .2, .4), (0, -4.15, .85), mat=m['white'], bevel=.06)] + [box('hl', (.35, .08, .2), (sx * .8, -4.2, 1.2), mat=m['lamp'], bevel=.02) for sx in (-1, 1)]
dr = lathe('drum', [(0, -2.4), (.75, -2.3), (1.05, -1.3), (1.3, -.1), (1.25, .7), (.75, 2.2), (.62, 2.5), (.0, 2.4)], (0, .9, 2.5), (-76, 0, 0), m['white'], 24); P.append(dr); P += [torus('b', r, .05, (0, .9 - z * .97 * -1, 2.5 + z * .24), (-76, 0, 0), m['teal'], 24, 6) for r, z in ((1.12, -1.0), (1.3, 0), (1.12, 1.1))]; P += [box('hp', (1, .7, .9), (0, 3.6, 3.3), mat=m['org'], bevel=.1), bar('ct', (0, 3.6, 2.6), (0, 4.4, 1.2), .3, m['steel'])]
item('mixer', P)
P = [box('b', (1.2, 1.8, .5), (0, 0, .5), mat=m['yel'], bevel=.08), cyl('m', .09, 7, (0, 0, 4), mat=m['steel'], seg=10), box('x', (2.4, .12, .12), (0, 0, 7.4), mat=m['dark'])] + [cyl('w', .3, .15, (sx * .7, 0, .3), (0, 90, 0), m['rub'], .04, 14) for sx in (-1, 1)] + [box('l', (.7, .25, .5), (x, -.1, z), (15, 0, 0), m['dark'], .04) for x in (-.8, .8) for z in (7.1, 7.75)] + [box('lf', (.6, .04, .4), (x, -.245, z - .03), (15, 0, 0), m['lamp']) for x in (-.8, .8) for z in (7.1, 7.75)]
item('flood', P)
P = [cyl('f', .95, .12, (0, sy * .5, .95), (90, 0, 0), m['wood'], .02, 28) for sy in (-1, 1)] + [cyl('c', .62, .9, (0, 0, .95), (90, 0, 0), m['org'], .0, 24)] + [torus('w', .63, .05, (0, -.36 + i * .12, .95), (90, 0, 0), m['org'], 24, 6) for i in range(7)] + [cyl('h', .1, 1.2, (0, 0, .95), (90, 0, 0), m['dark'], seg=12)]
item('spool', P)
P = [cyl('p', .6, 7, (x, 0, z), (90, 0, 0), m['conc'], .0, 20) for x, z in ((-1.3, .6), (0, .6), (1.3, .6), (-.65, 1.72), (.65, 1.72), (0, 2.84))]; P += [cyl('i', .5, 7.04, (x, 0, z), (90, 0, 0), m['dark'], .0, 20) for x, z in ((-1.3, .6), (0, .6), (1.3, .6), (-.65, 1.72), (.65, 1.72), (0, 2.84))]
item('pipes', P)
P = []                                                                           # scaffolding bay 2.5 × 1.2 × 2.5
for x in (-1.25, 1.25):
    for y in (-.6, .6): P.append(cyl('p', .045, 2.5, (x, y, 1.25), mat=m['steel'], seg=6))
P += [box('dk', (2.5, 1.15, .07), (0, 0, 2.42), mat=m['wood'], bevel=.01), bar('r', (-1.25, -.6, 1.2), (1.25, -.6, 1.2), .06, m['steel']), bar('r', (-1.25, .6, .1), (1.25, .6, 2.3), .05, m['org']), bar('r2', (-1.25, -.6, .7), (1.25, -.6, .7), .06, m['steel'])]
item('scaff', P)
P = [box('w', (.12, 8, .0), mat=m['rust'])]; bpy.data.objects.remove(P[0]); P = [box('w', (.1, 8, .5), mat=m['rust'])] + [box('f', (.42, 8, .08), (0, 0, z), mat=m['rust'], bevel=.01) for z in (-.27, .27)] + [box('e', (.44, .3, .56), (0, sy * 3.7, 0), mat=m['org'], bevel=.01) for sy in (-1, 1)]
item('beam', P)
P = [box('b', (.9, .5, .55), (0, 0, .9), mat=m['yel'], bevel=.1), cyl('pu', .3, .3, (0, 0, 1.1), (0, 90, 0), m['dark'], .04, 18), torus('h', .28, .07, (0, 0, .3), (90, 0, 0), m['steel'], 20, 8), cyl('s', .08, .4, (0, 0, .65), mat=m['steel'], seg=10)]
item('hook', P)
for i, o in enumerate(A): o.location = ((i % 6) * 9 - 22, (i // 6) * 13, 0)
preview(OUT + 'p_site.png', (0, -44, 22), (0, 4, 2), (1000, 480), 14)
for o in A: o.location = (0, 0, 0)
export('drone/site.glb', A)
