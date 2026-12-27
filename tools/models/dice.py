"""Dice Dash: a painted wooden board game on a sunny table. Output: assets/models/dice/{board,bits,pawns}.glb
Blender axes: z up, −y towards the camera (= +z in the game)."""
import sys; sys.path.insert(0, 'tools'); from bl import *
import random, numpy as np
LOOK = '--look' in sys.argv; random.seed(4)
def P(n, c, **k): return mat(n, c, **{'rough': .42, 'coat': .5, **k})
def tube(name, pts, r, m, res=3, taper=None):
    c = bpy.data.curves.new(name, 'CURVE'); c.dimensions = '3D'; s = c.splines.new('POLY'); s.points.add(len(pts) - 1); c.bevel_depth = r; c.bevel_resolution = res; c.use_fill_caps = True
    for i, q in enumerate(pts): s.points[i].co = (*q, 1); s.points[i].radius = taper[i] if taper else 1
    o = bpy.data.objects.new(name, c); bpy.context.collection.objects.link(o); apply(o); o = bpy.context.object; o.name = o.data.name = name; o.data.materials.clear(); o.data.materials.append(m); sharp(o, 50); return o
def group(objs, name, origin=(0, 0, 0)):
    o = join(objs, name); bpy.context.view_layer.update(); o.data.transform(o.matrix_world); o.matrix_world = Matrix(); o.data.transform(Matrix.Translation([-q for q in origin])); [o.data.uv_layers.remove(u) for u in list(o.data.uv_layers)]; o.location = origin; return o
def zero(o): o.location = (0, 0, 0); return o
# ---------- the path: three rows, two bends. Same numbers as in js/dice.js ----------
HALF, R, ROWZ, ROWY = 3.75, 1.02, (1.55, -.49, -2.53), (.0, .42, .84)
def path(s):      # s 0..1 → game x, y, z, heading
    st = 2 * HALF; b = math.pi * R; L = 3 * st + 2 * b; d = s * L; sm = lambda u: (lambda k: k * k * (3 - 2 * k))(min(1, u / .44))
    if d < st: return (-HALF + d, ROWY[0], ROWZ[0])
    d -= st
    if d < b: a = d / R; return (HALF + math.sin(a) * R, ROWY[0] + (ROWY[1] - ROWY[0]) * sm(d / b), ROWZ[0] - R + math.cos(a) * R)
    d -= b
    if d < st: return (HALF - d, ROWY[1], ROWZ[1])
    d -= st
    if d < b: a = d / R; return (-HALF - math.sin(a) * R, ROWY[1] + (ROWY[2] - ROWY[1]) * sm(d / b), ROWZ[1] - R + math.cos(a) * R)
    d -= b; return (-HALF + d, ROWY[2], ROWZ[2])
def slab(pts, z0, z1, m, bevel, name='s'): return extrude(name, pts, z1 - z0, (0, 0, z0), mat=m, bevel=bevel)
def rounded(x0, x1, y0, y1, r, n=8):
    out = []
    for cx, cy, a0 in ((x1 - r, y1 - r, 0), (x0 + r, y1 - r, 90), (x0 + r, y0 + r, 180), (x1 - r, y0 + r, 270)): out += [(cx + r * math.cos(math.radians(a0 + 90 * i / n)), cy + r * math.sin(math.radians(a0 + 90 * i / n))) for i in range(n + 1)]
    return out
def tree(x, y, z, s, c, kind=0):
    if kind: return [cyl('t', .05 * s, .3 * s, (x, y, z + .13 * s), mat=bark, seg=10), lathe('c', [(.0, .2 * s), (.3 * s, .22 * s), (.33 * s, .27 * s), (.17 * s, .55 * s), (.24 * s, .56 * s), (.25 * s, .6 * s), (.1 * s, .87 * s), (.16 * s, .88 * s), (.0, 1.22 * s)], (x, y, z), mat=c, seg=18)]
    return [cyl('t', .05 * s, .4 * s, (x, y, z + .18 * s), mat=bark, seg=10), ball('c', .29 * s, (x, y, z + .62 * s), (1, 1, 1.08), mat=c, seg=18), ball('c', .19 * s, (x + .2 * s, y - .05, z + .5 * s), mat=c, seg=14), ball('c', .17 * s, (x - .19 * s, y - .06, z + .53 * s), mat=c, seg=14)]
def shroom(x, y, z, s, c): return [lathe('st', [(.09 * s, 0), (.06 * s, .1 * s), (.05 * s, .22 * s)], (x, y, z), mat=cream, seg=12), lathe('cp', [(.03 * s, .16 * s), (.17 * s, .17 * s), (.19 * s, .22 * s), (.13 * s, .33 * s), (0, .38 * s)], (x, y, z), mat=c, seg=18)] + [ball('d', .03 * s, (x + math.cos(a) * .125 * s, y + math.sin(a) * .125 * s, z + .315 * s), (1, 1, .5), mat=white, seg=8) for a in (0.4, 2.2, 3.8, 5.2)]
exec_parts = [a for a in sys.argv[1:] if not a.startswith('--')] or ['board', 'bits', 'pawns']
def mats():
    global bark, cream, white, grass, grass2, sand, red, blue, gold, leaf, leaf2, pine, wood, dark, water, roof, stone, black, pink, tealm, yellow
    bark = P('bark', '#7a4a2a', rough=.6, coat=0); cream = P('cream', '#fff0d2'); white = P('white', '#fffaf0'); grass = P('grass', '#7cc84a', rough=.55, coat=.25); grass2 = P('grass2', '#5fae3e', rough=.55, coat=.25); sand = P('sand', '#f0cf94', rough=.6, coat=.1)
    red = P('red', '#ec3b45'); blue = P('blue', '#2f93ea'); gold = mat('gold', '#ffc23a', rough=.22, metal=1); leaf = P('leaf', '#3da85a'); leaf2 = P('leaf2', '#a7d544'); pine = P('pine', '#1f8a6a'); wood = P('wood', '#c98d4e', rough=.5, coat=.3); dark = P('dark', '#8c5528', rough=.45, coat=.4); water = P('water', '#46c5f2', rough=.12, coat=1); roof = P('roof', '#f2593c'); stone = P('stone', '#e9dcc6', rough=.6, coat=.15); black = P('black', '#15131c', rough=.12, coat=1); pink = P('pink', '#ff8fb0'); tealm = P('teal', '#1fb8a6'); yellow = P('yellow', '#ffd23e')
# =================================================================== the board
if 'board' in exec_parts:
    reset(); mats(); B = []
    B += [slab(rounded(-6.05, 6.05, -2.75, 4.55, .7), -.42, -.2, dark, .06), slab(rounded(-5.85, 5.85, -2.55, 4.35, .6), -.22, -.1, grass, .05)]
    # terraces for the middle and back rows, like stacked layers of painted plywood
    def bank(y0, y1, z0, z1, m, wob, seed): 
        r = random.Random(seed); n = 34; top = [(-5.75 + 11.5 * i / n, y0 + math.sin(i * .8 + seed) * wob + math.sin(i * 1.9) * wob * .4) for i in range(n + 1)]; return slab(top + [(5.75, y1), (-5.75, y1)], z0, z1, m, .035)
    B += [bank(-.62, 4.3, -.12, .1, grass2, .07, 1), bank(-.5, 4.3, .08, .3, grass, .07, 2), bank(1.42, 4.3, .28, .5, grass2, .07, 3), bank(1.54, 4.3, .48, .7, grass, .06, 5)]
    # bed under the tiles, a sandy ribbon that climbs
    V, F, N = [], [], 150; w = .69
    for i in range(N + 1):
        s = -.012 + 1.024 * i / N; s = min(1, max(0, s)); x, y, z = path(s); x2, y2, z2 = path(min(1, s + .002)); x1, y1, z1 = path(max(0, s - .002)); dx, dz = x2 - x1, z2 - z1; l = math.hypot(dx, dz); nx, nz = -dz / l, dx / l; ex = (-.75 if i == 0 else .75 if i == N else 0)
        for k, h in ((-1, -.5), (-1, -.03), (1, -.03), (1, -.5)): V.append((x + nx * w * k + (dx / l) * ex, -(z + nz * w * k), y + h))
    for i in range(N):
        a, b = i * 4, i * 4 + 4; F += [(a + k, a + (k + 1) % 4, b + (k + 1) % 4, b + k) for k in range(4)]
    F += [(3, 2, 1, 0), (N * 4, N * 4 + 1, N * 4 + 2, N * 4 + 3)]; bed = mesh('bed', V, F, mat=sand, bevel=.03); bm = bmesh.new(); bm.from_mesh(bed.data); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(bed.data); bm.free(); B.append(bed)
    # pond and stream with a little bridge between rows
    B += [slab([(2.1 + math.cos(a) * (1.02 + .1 * math.sin(3 * a)), -.55 + math.sin(a) * .27) for a in np.linspace(0, math.tau, 33)[:-1]], -.12, -.085, water, .01), torus('lily', .001, .09, (1.7, -.5, -.08), mat=leaf, seg=10, seg2=6)]
    B += [ball('rk', r, (x, y, z), (1.2, 1, .7), mat=stone, seg=10) for x, y, z, r in ((3.2, -.62, -.06, .13), (3.02, -.4, -.05, .09), (.95, -.62, -.06, .1), (-4.9, -.65, -.05, .14), (5.35, 1.45, .3, .12), (-1.0, 1.42, .32, .1))]
    for x, y, z, s, c, k in ((-5.35, .6, .28, .95, leaf, 0), (-5.45, -.15, .28, .8, pine, 1), (-4.6, 3.62, .68, 1.25, pine, 1), (-3.95, 3.85, .68, .95, leaf2, 0), (-5.3, 3.4, .68, 1.0, leaf, 0), (-3.2, 3.75, .68, 1.15, pine, 1), (-1.35, 3.8, .68, 1.1, leaf, 0), (-.7, 3.9, .68, .85, leaf2, 0), (5.45, -.9, -.1, .8, leaf2, 0), (5.45, 3.2, .68, 1.0, pine, 1), (5.2, 3.85, .68, 1.2, leaf, 0), (3.1, 3.95, .68, .9, pine, 1), (5.5, -2.1, -.1, .7, pine, 1), (-5.55, -2.2, -.1, .7, leaf, 0), (0.4, 3.75, .68, 1.0, pine, 1)): B += tree(x, y, z, s, c, k)
    for x, y, z, s, c in ((-2.6, -.58, -.1, .9, red), (-2.25, -.62, -.1, .6, yellow), (-3.6, -.6, -.1, .7, blue), (.2, .98 + .5, .3, .7, red), (-3.1, 1.48, .3, .85, pink), (5.55, .3, .3, .8, red), (2.6, 1.5, .3, .6, yellow), (-5.6, 1.9, .3, .7, tealm)): B += shroom(x, y, z, s, c)
    fl = [red, yellow, pink, white, blue]
    for i in range(46):
        x, y, z = random.choice([(random.uniform(-5.5, 5.5), random.uniform(-2.5, -2.32), -.1), (random.uniform(-5.4, 5.4), random.uniform(-.55, -.4), .1 if random.random() < 0 else .3), (random.uniform(-5.4, 5.4), random.uniform(3.3, 4.2), .7)]); B += [ball('f', .035, (x, y, z + .03), (1, 1, .7), mat=random.choice(fl), seg=6)]
    # castle behind the last row
    def tower(x, y, z, r, h, c): return [cyl('tw', r, h, (x, y, z + h / 2), mat=cream, bevel=.02, seg=24), cyl('rg', r * 1.12, .07, (x, y, z + h * .98), mat=stone, bevel=.015, seg=24), lathe('rf', [(r * 1.3, 0), (r * 1.26, .03), (r * .6, r * 1.5), (.0, r * 2.6)], (x, y, z + h), mat=c, seg=24), cyl('pl', .012, .25, (x, y, z + h + r * 2.6 + .05), mat=gold, seg=8), mesh('fl', [(x, y, z + h + r * 2.6 + .17), (x + .22, y, z + h + r * 2.6 + .1), (x, y, z + h + r * 2.6 + .03)], [(0, 1, 2), (2, 1, 0)], mat=yellow)] + [box('wn', (.09, .04, .17), (x + dx, y - r, z + h * q), mat=blue, bevel=.02) for dx, q in ((0, .72), (0, .38))]
    cx, cy, cz = 1.75, 3.75, .68; B += tower(cx - .75, cy, cz, .27, 1.05, roof) + tower(cx + .75, cy, cz, .27, 1.05, roof) + tower(cx, cy + .15, cz, .4, 1.5, blue) + [box('wl', (1.3, .22, .7), (cx, cy, cz + .35), mat=cream, bevel=.02), extrude('dr', rounded(-.19, .19, -.3, .3, .17), .04, (cx, cy - .11, cz + .26), (90, 0, 0), dark, .01)] + [box('cr', (.13, .24, .11), (cx + (i - 2.5) * .21, cy, cz + .74), mat=stone, bevel=.015) for i in range(6)]
    # windmill tower (sails separate) at the far left of the middle meadow
    wx, wy = -2.15, 3.72; B += [lathe('wm', [(.42, 0), (.36, .5), (.27, 1.15), (.3, 1.18), (.3, 1.24)], (wx, wy, cz), mat=white, seg=24), lathe('wr', [(.34, 1.24), (.2, 1.5), (0, 1.62)], (wx, wy, cz), mat=red, seg=24), box('wd', (.17, .06, .3), (wx, wy - .38, cz + .16), mat=dark, bevel=.02), box('ww', (.13, .05, .13), (wx, wy - .32, cz + .72), mat=blue, bevel=.02), cyl('ax', .035, .2, (wx, wy - .35, cz + 1.15), (90, 0, 0), dark, .01, 10)]
    board = group(B, 'board'); board.data.validate()
    S = [cyl('hb', .07, .08, (0, 0, 0), (90, 0, 0), gold, .02, 14)] + [o for a in range(4) for o in (box('ar', (.035, .03, .72), (math.sin(a * math.pi / 2) * .36, -.02, math.cos(a * math.pi / 2) * .36), (0, a * 90, 0), dark, .005), box('sl', (.19, .015, .5), (math.sin(a * math.pi / 2) * .43 + math.cos(a * math.pi / 2) * .1, -.03, math.cos(a * math.pi / 2) * .43 - math.sin(a * math.pi / 2) * .1), (0, a * 90, 0), cream, .01))]
    sails = group(S, 'sails', (0, 0, 0)); sails.location = (wx, wy - .47, cz + 1.15)
    ao([board], .75, 20, .7, 0); ao([sails], .5, 12, .3); export('dice/board.glb', [board, sails]); print(len(board.data.polygons))
    if LOOK: preview('/home/claude/qa/work/stage2/d_board.png', (0, -11.5, 8.2), (0, .6, .1), (900, 560), 20)
# =================================================================== loose bits: tile, arch, tray, die, table props
if 'bits' in exec_parts:
    reset(); mats(); tint = P('tint', '#ffffff', rough=.3, coat=.8); felt = mat('felt', '#ffffff', rough=.95); pip = P('pip', '#fffdf6', rough=.35); steel = mat('steel', '#dfe4ec', rough=.2, metal=1); out = []
    tile = slab(rounded(-.55, .55, -.6, .6, .16, 5), 0, .13, tint, .045, 'tile'); tile.location = (0, 0, 0); out.append(group([tile], 'tile'))
    A = [box('p', (.12, .14, 1.75), (0, y, .87), mat=gold, bevel=.03) for y in (-.82, .82)] + [box('b', (.16, 1.95, .34), (0, 0, 1.82), mat=red, bevel=.06)] + [ball('k', .1, (0, y, 2.1), mat=gold, seg=16) for y in (-.85, .85)] + [box('c', (.17, .19, .13), (-.01, (i - 4) * .2, 1.885 - .13 * j), mat=(white if (i + j) % 2 else black), bevel=.004) for i in range(9) for j in range(2)]
    st = []
    for i in range(10): a = i / 10 * math.tau + math.pi / 2; r = .27 if i % 2 == 0 else .125; st.append((r * math.cos(a), r * math.sin(a)))
    A += [extrude('st', st, .1, (-.05, 0, 2.25), (90, 0, 90), gold, .025)]; out.append(group(A, 'arch'))
    # tray: open wooden box with a felt floor (tinted), 2.3 × 1.9
    T = [box('f', (2.34, 1.94, .1), (0, 0, -.06), mat=dark, bevel=.02)] + [box('w', (2.5, .12, .5), (0, s * 1.0, .1), mat=wood, bevel=.045) for s in (1,)] + [box('w', (2.5, .12, .34), (0, -1.0, .02), mat=wood, bevel=.045)] + [box('w', (.12, 2.0, .42), (s * 1.19, 0, .06), mat=wood, bevel=.045) for s in (-1, 1)] + [ball('c', .1, (s * 1.19, t * 1.0, .33 if t > 0 else .2), mat=gold, seg=14) for s in (-1, 1) for t in (-1, 1)]; out.append(group(T, 'tray')); fl = box('felt', (2.28, 1.9, .02), (0, 0, 0), mat=felt); out.append(group([fl], 'felt'))
    # die .62 with real dimples. faces: +x 3, −x 4, +y(game up = blender +z) 1, −z 6, game +z (= −y) 2, back 5
    d = box('die', (.62, .62, .62), mat=tint); b = d.modifiers.new('b', 'BEVEL'); b.width = .085; b.segments = 5; apply(d); q = .165; Z = .31
    PT = {1: [(0, 0)], 2: [(-1, -1), (1, 1)], 3: [(-1, -1), (0, 0), (1, 1)], 4: [(-1, -1), (1, 1), (-1, 1), (1, -1)], 5: [(-1, -1), (1, 1), (-1, 1), (1, -1), (0, 0)], 6: [(-1, -1), (1, 1), (-1, 1), (1, -1), (-1, 0), (1, 0)]}; AX = {3: ((1, 0, 0), (0, 1, 0), (0, 0, 1)), 4: ((-1, 0, 0), (0, 1, 0), (0, 0, 1)), 1: ((0, 0, 1), (1, 0, 0), (0, 1, 0)), 6: ((0, 0, -1), (1, 0, 0), (0, 1, 0)), 2: ((0, -1, 0), (1, 0, 0), (0, 0, 1)), 5: ((0, 1, 0), (1, 0, 0), (0, 0, 1))}; pips = []
    for n, (nn, u, v) in AX.items():
        for a, c in PT[n]:
            r = .1 if n == 1 else .068; ctr = Vector(nn) * (Z + r * .55) + Vector(u) * a * q + Vector(v) * c * q; pips.append(ball('p', r, ctr, mat=pip, seg=16))
    d.data.materials.append(pip); cu = join(pips, 'cut'); cu.data.materials.clear(); cu.data.materials.append(tint); cu.data.materials.append(pip); [setattr(f, 'material_index', 1) for f in cu.data.polygons]; me = cu.modifiers.new('rm', 'WELD'); apply(cu); d = cut(d, cu); sharp(d, 35); out.append(group([d], 'die'))
    # table props around the board
    mug = [lathe('m', [(0, 0), (.62, 0), (.7, .06), (.72, 1.3), (.69, 1.36), (.63, 1.3), (.6, .9), (0, .9)], (0, 0, 0), mat=roof, seg=40), cyl('co', .62, .02, (0, 0, 1.08), mat=P('cocoa', '#7a4426', rough=.25), seg=40), torus('h', .36, .09, (.95, 0, .7), (90, 0, 0), roof, 28, 12)] + [ball('mm', .15, (x, y, 1.13), (1, 1, .7), mat=(white if i % 2 else pink), seg=12) for i, (x, y) in enumerate(((-.2, .1), (.12, -.2), (.2, .2), (-.12, -.25)))]; out.append(group(mug, 'mug'))
    ck = [lathe('pl', [(0, 0), (.8, 0), (1.25, .13), (1.27, .17), (1.2, .15), (.82, .065), (.7, .055), (.4, .05), (.2, .05), (0, .05)], mat=white, seg=44)]
    for x, y, z, a in ((-.35, .1, .12, 0), (.45, .25, .12, 1), (.05, -.5, .12, 2), (.05, .05, .29, 3)): ck += [cyl('ck', .42, .15, (x, y, z), mat=P('cookie', '#d99a4e', rough=.7, coat=0), bevel=.06, seg=26)] + [ball('ch', .055, (x + math.cos(k * 2.1 + a) * .24 * (k % 3) / 2, y + math.sin(k * 2.1 + a) * .24 * (k % 3) / 2 + .02, z + .08), mat=dark, seg=8) for k in range(7)]
    out.append(group(ck, 'cookies'))
    pc = [cyl('b', .1, 2.6, (0, 0, .1), (0, 90, 0), yellow, 0, 6), cyl('t', .1, .3, (1.45, 0, .1), (0, 90, 0), cream, 0, 6, .03), cyl('n', .032, .09, (1.62, 0, .1), (0, 90, 0), black, 0, 6, .002), cyl('m', .105, .16, (-1.36, 0, .1), (0, 90, 0), steel, .01, 16), cyl('e', .1, .16, (-1.5, 0, .1), (0, 90, 0), pink, .03, 16)]; out.append(group(pc, 'pencil'))
    bk = [box('a', (.85, .85, .85), (0, 0, .43), (0, 0, 12), red, .08), box('b', (.85, .85, .85), (1.0, .15, .43), (0, 0, -8), yellow, .08), box('c', (.8, .8, .8), (.5, .1, 1.26), (0, 0, 20), blue, .08), cyl('d', .42, .8, (-1.05, .1, .4), mat=tealm, bevel=.06, seg=28), cyl('cn', .42, .75, (-1.05, .1, 1.17), mat=pink, bevel=.02, seg=28, r2=.03)]; out.append(group(bk, 'blocks'))
    ao([o for o in out if o.name not in ('die',)], .7, 16, .6); ao([o for o in out if o.name == 'die'], .6, 16, .08)
    export('dice/bits.glb', out)
    if LOOK:
        for i, o in enumerate(out): o.location = ((i % 5) * 2.7 - 5.4, (i // 5) * 3.4 - 2, 0)
        preview('/home/claude/qa/work/stage2/d_bits.png', (0, -11, 8), (0, 0, .3), (900, 560), 20)
# =================================================================== the players: turned, painted wooden animals and a tin robot
if 'pawns' in exec_parts:
    reset(); mats(); steel = mat('steel', '#cdd6e2', rough=.28, metal=.85); tint = P('tint', '#ffffff', rough=.28, coat=.9); out = []
    def base(): return [lathe('bs', [(0, 0), (.3, 0), (.33, .03), (.33, .07), (.28, .1), (0, .1)], mat=tint, seg=32), torus('rg', .29, .018, (0, 0, .1), mat=gold, seg=32, seg2=8)]
    def eyes(x, y, z, r=.05): return [q for s in (-1, 1) for q in (ball('e', r, (s * x, y, z), (.85, .55, 1.15), mat=black, seg=14), ball('h', r * .33, (s * x - r * .2, y - r * .5, z + r * .5), mat=white, seg=8))]
    def cheeks(x, y, z, c): return [ball('c', .04, (s * x, y, z), (1.1, .4, .7), mat=c, seg=10) for s in (-1, 1)]
    def smile(y, z, w=.05, c=None): return [tube('sm', [(-w, y + .012, z + .02), (-w * .5, y, z), (w * .5, y, z), (w, y + .012, z + .02)], .008, c or black)]
    pear = lambda m, r=.23, h=.5: lathe('bd', [(r * .85, .09), (r, .17), (r * .98, .27), (r * .72, h * .9), (r * .5, h + .04)], mat=m, seg=28)
    scarf = lambda: [torus('sc', .155, .05, (0, 0, .5), mat=tint, seg=28, seg2=10), box('st', (.09, .05, .2), (.1, -.185, .4), (12, 0, 12), tint, .02)]
    # fox
    fx = P('fox', '#f58238'); f = base() + [pear(fx), ball('bl', .16, (0, -.09, .28), (.85, .9, 1.1), mat=cream), ball('hd', .235, (0, 0, .72), (1.05, .95, .9), mat=fx), ball('mz', .12, (0, -.17, .66), (1, 1.05, .72), mat=cream), ball('ns', .038, (0, -.29, .69), (1.2, .8, .8), mat=black, seg=12)] + [ball('ck', .115, (s * .14, -.11, .66), (.85, .8, .75), mat=cream) for s in (-1, 1)] + [cyl('er', .095, .2, (s * .15, .02, .95), (0, s * 16, 0), fx, .01, 14, .012) for s in (-1, 1)] + [cyl('ei', .055, .13, (s * .15, -.035, .94), (8, s * 16, 0), black, 0, 12, .008) for s in (-1, 1)] + eyes(.1, -.2, .77) + smile(-.275, .625, .04) + [tube('tl', [(.06, .17, .2), (.22, .3, .24), (.3, .32, .42), (.24, .3, .6)], .085, fx, 4, [.6, 1.1, 1.25, .2]), ball('tt', .06, (.25, .3, .58), (1, 1, 1.5), mat=cream)] + scarf() + [ball('ar', .06, (s * .21, -.05, .35), (.7, .8, 1.6), (0, s * -20, 0), fx, 14) for s in (-1, 1)]; out.append(group(f, 'p0'))
    # penguin
    nv = P('navy', '#23407e'); f = base() + [pear(nv, .25), ball('bl', .2, (0, -.08, .3), (.9, .9, 1.15), mat=white), ball('hd', .23, (0, 0, .72), (1.05, .97, .95), mat=nv)] + [ball('fc', .12, (s * .085, -.125, .72), (.95, .85, 1.15), mat=white) for s in (-1, 1)] + [cyl('bk', .055, .13, (0, -.27, .68), (90, 0, 0), P('orange', '#ff9a2a'), .008, 14, .012)] + eyes(.09, -.212, .75, .046) + cheeks(.15, -.195, .66, pink) + [ball('ft', .08, (s * .11, -.2, .12), (1, 1.3, .45), mat=P('orange', '#ff9a2a'), seg=14) for s in (-1, 1)] + [ball('wg', .07, (s * .245, 0, .36), (.45, 1, 2.2), (0, s * -18, 0), nv, 16) for s in (-1, 1)] + scarf() + [ball('ht', .15, (0, .01, .9), (1.2, 1.15, .8), mat=tint), torus('hb', .165, .035, (0, .01, .87), mat=white, seg=26, seg2=8), ball('pp', .055, (0, .01, 1.05), mat=white, seg=12)]; out.append(group(f, 'p1'))
    # frog
    gr = P('frog', '#5ac94e'); f = base() + [pear(gr, .25, .44), ball('bl', .19, (0, -.09, .27), (.95, .85, 1.05), mat=P('frogb', '#dff5a0')), ball('hd', .26, (0, 0, .64), (1.12, .95, .78), mat=gr)] + [q for s in (-1, 1) for q in (ball('eb', .1, (s * .15, -.03, .83), mat=gr, seg=18), ball('ew', .078, (s * .15, -.075, .845), mat=white, seg=16), ball('ei', .046, (s * .145, -.135, .85), (.9, .6, 1.1), mat=black, seg=12), ball('eh', .014, (s * .145 - .012, -.163, .868), mat=white, seg=8))] + smile(-.235, .575, .12) + cheeks(.21, -.165, .6, pink) + [ball('fo', .1, (s * .19, -.13, .13), (1.1, 1.3, .45), mat=gr, seg=14) for s in (-1, 1)] + [ball('ar', .055, (s * .23, -.06, .32), (.75, .85, 1.7), (0, s * -22, 0), gr, 14) for s in (-1, 1)] + [torus('sc', .15, .05, (0, 0, .45), mat=tint, seg=28, seg2=10)] + [lathe('cr', [(.085, 0), (.09, .03), (.08, .035)], (0, .02, .85), mat=gold, seg=20)] + [cyl('cp', .022, .08, (math.cos(a) * .08, .02 + math.sin(a) * .08, .9), mat=gold, seg=8, r2=.003) for a in np.linspace(0, math.tau, 7)[:-1]]; out.append(group(f, 'p2'))
    # duckling
    yl = P('duck', '#ffd640'); og = P('orange', '#ff9024'); f = base() + [pear(yl, .26, .46), ball('hd', .24, (0, 0, .71), (1.02, .98, .95), mat=yl), ball('bk', .1, (0, -.25, .675), (1.15, 1.05, .32), mat=og), ball('bk', .08, (0, -.235, .645), (1.05, .95, .3), mat=P('beak2', '#e87416'))] + eyes(.105, -.2, .77) + cheeks(.17, -.175, .67, P('blush', '#ff9a5a')) + [ball('wg', .1, (s * .235, .03, .33), (.45, 1.3, .95), (15, 0, 0), yl, 16) for s in (-1, 1)] + [ball('tl', .08, (0, .25, .27), (.9, 1.2, .7), (35, 0, 0), yl, 12)] + [ball('ft', .08, (s * .11, -.21, .12), (1, 1.3, .4), mat=og, seg=14) for s in (-1, 1)] + [tube('hr', [(0, 0, .92), (.0, -.02, .99), (.05, -.03, 1.03)], .018, yl), tube('hr', [(0, .02, .92), (-.02, .03, 1.0), (-.06, .02, 1.02)], .016, yl)] + scarf(); out.append(group(f, 'p3'))
    # wind-up robot
    f = base() + [box('bd', (.4, .3, .34), (0, 0, .3), mat=steel, bevel=.05), box('pn', (.24, .03, .17), (0, -.15, .31), mat=tint, bevel=.015), cyl('nk', .06, .1, (0, 0, .5), mat=gold, bevel=.01, seg=16), box('hd', (.44, .34, .3), (0, 0, .69), mat=steel, bevel=.07), box('fc', (.34, .03, .2), (0, -.165, .69), mat=black, bevel=.04), cyl('an', .012, .16, (0, 0, .91), mat=gold, seg=8), ball('ab', .045, (0, 0, 1.0), mat=tint, seg=14)] + [ball('ey', .042, (s * .085, -.18, .7), (1, .4, 1.2), mat=mat('eye', '#8ff4ff', emit=2.5), seg=12) for s in (-1, 1)] + [cyl('er', .05, .05, (s * .24, 0, .69), (0, 90, 0), gold, .012, 16) for s in (-1, 1)] + [ball('ar', .055, (s * .25, -.03, .32), (.8, .9, 1.7), (0, s * -10, 0), tint, 14) for s in (-1, 1)] + [ball('gl', .055, (s * .27, -.06, .2), mat=gold, seg=12) for s in (-1, 1)] + [ball('dl', .025, (x, -.17, .33), mat=c, seg=8) for x, c in ((-.07, red), (0, yellow), (.07, leaf))]; out.append(group(f, 'bot'))
    k = [cyl('s', .02, .12, (0, .05, 0), (90, 0, 0), gold, 0, 10), torus('k', .055, .02, (-.06, .12, 0), (90, 0, 0), gold, 18, 8), torus('k', .055, .02, (.06, .12, 0), (90, 0, 0), gold, 18, 8)]; key = group(k, 'key'); out.append(key)
    ao(out, .7, 20, .3); key.location = (0, .15, .34); export('dice/pawns.glb', out)
    if LOOK:
        for i, o in enumerate(out): o.location = (i * .85 - 2.0, 0, 0); o.rotation_euler = (0, 0, .35)
        for i, o in enumerate(out):
            for s in o.material_slots:
                if s.material.name.startswith('tint'): pass
        preview('/home/claude/qa/work/stage2/d_pawns.png', (0, -5, 1.9), (0, 0, .5), (1000, 420), 24)
