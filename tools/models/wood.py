"""Woodshop: the lathe, the turner's tools and the room.  python3 tools/models/wood.py [preview]
Written in game axes: G(x, y up, z towards the viewer) -> Blender (x, -z, y)."""
import sys, random; sys.path.insert(0, 'tools'); from bl import *
PRE = 'preview' in sys.argv; W = '/home/claude/qa/work/workshop/'; random.seed(4)
G = lambda x, y, z: (x, -z, y)
def bx(n, s, at, m, b=.03, rot=(0, 0, 0)): return box(n, (s[0], s[2], s[1]), G(*at), rot, m, b)
def cx(n, r, h, at, m, b=.0, seg=40, r2=None): return cyl(n, r, h, G(*at), (0, 90, 0), m, b, seg, r2)      # along x
def cy(n, r, h, at, m, b=.0, seg=32, r2=None): return cyl(n, r, h, G(*at), (0, 0, 0), m, b, seg, r2)      # upright
def cz(n, r, h, at, m, b=.0, seg=32, r2=None): return cyl(n, r, h, G(*at), (90, 0, 0), m, b, seg, r2)     # towards the viewer (r2 = front)
def ltx(n, prof, at, m, seg=48): return lathe(n, prof, G(*at), (0, 90, 0), m, seg)                        # profile along +x

# ---------------- lathe ----------------
def make_lathe():
    reset()
    paint = mat('paint', '#1f5a52', rough=.38, coat=.5); dark = mat('dark', '#23282b', rough=.55, metal=.3); steel = mat('steel', '#c3c8cc', rough=.26, metal=1); iron = mat('iron', '#8b9094', rough=.36, metal=1); brass = mat('brass', '#d2a04a', rough=.28, metal=1); red = mat('red', '#d0281e', rough=.35, coat=.6); cream = mat('cream', '#efe4c8', rough=.5); wood = mat('w_handle', '#a8683a', rough=.45, coat=.4)
    S = []
    # bed: two ground ways on a painted casting
    for z in (-.34, .34): S += [bx('way', (8.6, .16, .3), (.35, -1.12, z), iron, .035), bx('web', (8.5, .46, .16), (.35, -1.4, z * 1.1), paint, .04)]
    for x in (-3.2, -1.2, .8, 2.8, 4.3): S.append(bx('rib', (.18, .4, .6), (x, -1.42, 0), paint, .04))
    S += [bx('foot1', (1.5, .7, 1.5), (-3, -1.95, 0), paint, .12), bx('foot2', (1.2, .7, 1.4), (4, -1.95, 0), paint, .12)]
    # headstock
    hs = extrude('head', [(-.72, -1.02), (.72, -1.02), (.7, -.1), (.6, .45), (.38, .74), (0, .84), (-.38, .74), (-.6, .45), (-.7, -.1)], 1.55, G(-3.55, 0, 0), (90, 0, 90), paint, .1); S.append(hs)
    S += [bx('belt', (.5, 2.0, 1.3), (-3.78, -.1, 0), dark, .2), cz('badge', .3, .05, (-2.78, .2, .72), brass, .015), cz('badge2', .24, .06, (-2.78, .2, .735), paint, .01)]
    S += [cz('dialb', .2, .1, (-3.3, -.32, .74), dark, .02), cz('dial', .14, .16, (-3.3, -.32, .8), steel, .03), bx('dialm', (.02, .1, .02), (-3.3, -.26, .885), red, 0)]
    S += [cz('stopb', .19, .1, (-2.55, -.45, .75), cream, .02), cz('stop', .14, .15, (-2.55, -.45, .84), red, .05), cz('goB', .1, .1, (-2.88, -.5, .75), mat('green', '#3aa04a', rough=.35, coat=.5), .03)]
    S += [ltx('bear', [(0, 0), (.44, 0), (.44, .08), (.36, .16), (.3, .16)], (-2.02, 0, 0), steel), ltx('wheel', [(0, -.1), (.2, -.1), (.2, .02), (.46, .02), (.56, -.03), (.6, .04), (.56, .12), (.46, .09), (.2, .09), (.2, .16), (0, .16)], (-4.2, 0, 0), steel)]
    for a in (0, 90, 180, 270): S.append(cz('bolt', .055, .06, (-2.9 + .55 * math.cos(math.radians(a + 45)), .2 + .4 * math.sin(math.radians(a + 45)), .7), steel, .015, 6))
    # chuck (spins)
    C = [ltx('ck', [(0, 0), (.36, 0), (.4, .03), (.4, .12), (.62, .14), (.66, .18), (.66, .36), (.62, .4), (.1, .4), (0, .4)], (-2.1, 0, 0), steel)]
    for k in range(4):
        a = k * 90 + 45; c, s = math.cos(math.radians(a)), math.sin(math.radians(a)); j = box('jaw', (.2, .22, .3), (-1.62, 0, 0), (0, 0, 0), iron, .03); j.data.transform(Matrix.Translation((0, 0, .34))); j.rotation_euler = (math.radians(a), 0, 0); C.append(j)
        h = cyl('hole', .05, .02, (0, 0, 0), (0, 0, 0), dark, 0, 12); h.data.transform(Matrix.Translation((-1.83, 0, .66))); h.rotation_euler = (math.radians(a + 45), 0, 0); C.append(h)
    # tailstock (slides away)
    T = [extrude('tail', [(-.5, -1.02), (.5, -1.02), (.46, -.6), (.32, -.3), (.36, .1), (.26, .36), (0, .44), (-.26, .36), (-.36, .1), (-.32, -.3), (-.46, -.6)], 1.05, G(2.35, 0, 0), (90, 0, 90), paint, .07), bx('tplate', (1.25, .12, 1.0), (2.9, -1, 0), iron, .03),
         cx('quill', .17, 1.1, (2.66, 0, 0), steel, .02), ltx('live', [(0, -.34), (.02, -.33), (.13, -.14), (.24, -.13), (.26, -.1), (.26, .1), (.2, .14), (0, .14)], (1.98, 0, 0), steel), ltx('twheel', [(0, -.08), (.16, -.08), (.16, 0), (.42, .0), (.5, -.04), (.54, .02), (.5, .09), (.42, .07), (.16, .07), (.16, .14), (0, .14)], (3.62, 0, 0), steel), cz('tcrankb', .05, .1, (3.7, .36, .0), steel, .01)]
    T += [ltx('tcrank', [(0, 0), (.05, 0), (.09, .08), (.1, .22), (.06, .36), (0, .4)], (3.7, .36, 0), wood, 20), cy('tlock', .05, .5, (2.7, .5, 0), steel, .01), ball('tball', .1, G(2.7, .8, 0), mat=red, seg=20)]
    # tool rest (own node: follows the wood)
    R = [bx('rbar', (3.7, .16, .16), (0, 0, 0), steel, .05), cy('rpost', .12, .9, (0, -.45, 0), steel, .01), bx('rban', (.5, .24, 1.3), (0, -.98, -.35), paint, .08), cy('rcol', .22, .34, (0, -.82, 0), paint, .04), cy('rlv', .035, .3, (.3, -.75, .1), steel, .01), ball('rlb', .07, G(.3, -.58, .1), mat=red, seg=16)]
    ao(S + C + T + R, strength=.65, samples=24, dist=.8)
    a = join(S, 'lathe'); b = join(C, 'chuck'); c = join(T, 'tail'); d = join(R, 'rest')
    for o in (a, b, c, d): bpy.context.view_layer.objects.active = o; bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.scene.cursor.location = (0, 0, 0); bpy.ops.object.origin_set(type='ORIGIN_CURSOR')
    if PRE: d.location = G(0, -.75, 1.1); preview(W + 'lathe.png', eye=G(1, 4.6, 8), look=G(0, -.3, 0), size=(900, 560), samples=16); d.location = (0, 0, 0)
    export('wood/lathe.glb')

# ---------------- hand tools: the working tip is at the origin, the handle runs along +z (game) ----------------
def make_tools():
    reset(); steel = mat('steel', '#d4d8dc', rough=.2, metal=1); brass = mat('brass', '#d8a850', rough=.25, metal=1); ash = mat('w_ash', '#c98e52', rough=.4, coat=.5); wal = mat('w_walnut', '#6e4326', rough=.4, coat=.5); grit = mat('grit', '#a4472e', rough=1); paper = mat('paper', '#c8b088', rough=.9); br = mat('bristle', '#e8cf9a', rough=.9); brt = mat('bristle_tip', '#a8622a', rough=.5)
    def handle(n, z0, m, k=1.): return lathe(n, [(r * k, z) for r, z in [(0, 0), (.1, 0), (.1, .3), (.14, .36), (.125, .46), (.15, .7), (.19, 1.2), (.17, 1.7), (.135, 2.0), (.16, 2.3), (.2, 2.6), (.19, 2.75), (.1, 2.84), (0, 2.85)]], G(0, 0, z0), (90, 0, 0), m, 32)
    out = []
    # gouge: a fluted U section with a swept fingernail grind
    V, F, NZ, NA = [], [], 16, 13
    for i in range(NZ):
        z = 0 + i / (NZ - 1) * 1.6
        for j in range(NA): a = -1.5 + 3 * j / (NA - 1); sw = .24 * (abs(a) / 1.5) ** 1.6 * max(0, 1 - i / 5); V.append((.105 * math.sin(a), -(z + sw), -.105 * math.cos(a) + .0))
    for i in range(NZ - 1):
        for j in range(NA - 1): q = i * NA + j; F.append((q, q + 1, q + NA + 1, q + NA))
    g = mesh('gflute', V, F, mat=steel); m = g.modifiers.new('s', 'SOLIDIFY'); m.thickness = .035; m.offset = -1; g2 = [g, lathe('gsh', [(0, 0), (.1, 0), (.09, .5), (0, .5)], G(0, -.0, 1.45), (90, 0, 0), steel, 20), lathe('gf', [(.1, 0), (.115, .02), (.115, .28), (.1, .3)], G(0, 0, 1.82), (90, 0, 0), brass, 28), handle('gh', 1.84, ash)]; ao(g2, .5, 16, .4); out.append(join(g2, 'gouge'))
    # detail tool: a spear point
    p = extrude('sp', [(0, 0), (.075, -.17), (.075, -1.7), (-.075, -1.7), (-.075, -.17)], .06, (0, 0, -.03), (0, 0, 0), steel, .012); s2 = [p, lathe('sf', [(.085, 0), (.1, .02), (.1, .24), (.085, .26)], G(0, 0, 1.6), (90, 0, 0), brass, 28), handle('sh', 1.62, wal, .86)]; ao(s2, .5, 16, .4); out.append(join(s2, 'spear'))
    # sanding block: paper folded over cork
    s3 = [bx('cork', (.62, .3, .42), (0, 0, .3), paper, .05), bx('grit', (.66, .34, .1), (0, 0, .06), grit, .04), bx('gritu', (.66, .03, .3), (0, .165, .24), grit, .01), bx('gritd', (.66, .03, .3), (0, -.165, .24), grit, .01)]; ao(s3, .5, 16, .4, 1); out.append(join(s3, 'sander'))
    # varnish brush
    V, F = [], []; NB = 22
    bs = []
    for i in range(NB):
        x = (i / (NB - 1) - .5) * .5; L = .55 + random.uniform(-.04, .02); bs.append(box('b', (.03, L, .12 + random.uniform(-.02, .02)), (x, -L / 2, 0), (0, 0, x * 14), br if i % 3 else brt, .008))
    s4 = bs + [bx('fer', (.6, .17, .34), (0, 0, .66), steel, .03)] + [extrude('bh', [(-.28, 0), (.28, 0), (.26, -.2), (.1, -.42), (.075, -.9), (.12, -1.5), (.1, -1.85), (0, -1.95), (-.1, -1.85), (-.12, -1.5), (-.075, -.9), (-.1, -.42), (-.26, -.2)], .13, G(0, -.065, .8), (0, 0, 0), wal, .045)]; ao(s4, .5, 12, .3); out.append(join(s4, 'brush'))
    for i, o in enumerate(out): bpy.context.view_layer.objects.active = o; bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.scene.cursor.location = (0, 0, 0); bpy.ops.object.origin_set(type='ORIGIN_CURSOR'); 
    if PRE:
        for i, o in enumerate(out): o.location.x = i * 1.1
        preview(W + 'tools.png', eye=G(1.6, 4, 5.5), look=G(1.6, 0, 1.8), size=(800, 640), samples=16)
        for o in out: o.location.x = 0
    export('wood/tools.glb')

# ---------------- the room ----------------
def make_room():
    reset()
    oak = mat('w_oak', '#b98550', rough=.6); oakd = mat('w_oakd', '#8a5a32', rough=.65); pine = mat('w_pine', '#d8ae74', rough=.7); wal = mat('w_wal', '#5e3a22', rough=.55); wallm = mat('plaster', '#d9c7a6', rough=.95); trim = mat('w_trim', '#7c5434', rough=.6); peg = mat('w_peg', '#a87848', rough=.8)
    steel = mat('steel', '#b9bec2', rough=.3, metal=1); iron = mat('iron', '#4e5559', rough=.45, metal=.8); brass = mat('brass', '#c99a48', rough=.3, metal=1); red = mat('red', '#b83426', rough=.45, coat=.4); blue = mat('blue', '#2f5f86', rough=.45, coat=.3); green = mat('green', '#4f7a4a', rough=.5); paper = mat('paper', '#efe6d0', rough=.9); cream = mat('cream', '#efe2c4', rough=.4, coat=.5); floorm = mat('w_floor', '#8d6238', rough=.75); black = mat('black', '#22201e', rough=.5); terra = mat('terra', '#b8623c', rough=.8); glassy = mat('amber', '#c8781e', rough=.12, coat=1)
    A = []; a = A.append
    BZ = -4.6; BY = -1.0                                                              # back bench: centre z, top y
    for i in range(6): a(bx('plank', (17, .3, .62), (.2, BY - .15, BZ + 1.62 - i * .65), oak if i % 2 else pine if i == 2 else oak, .03))
    a(bx('apron', (16.6, .8, .2), (.2, BY - .7, BZ + 1.7), oakd, .04))
    for x in (-7.6, -2.6, 2.9, 7.8): a(bx('leg', (.6, 5, .6), (x, BY - 2.8, BZ + 1.5), oakd, .05))
    for x in (-5.1, .1, 5.3): a(bx('drawer', (3.4, .5, .1), (x, BY - .7, BZ + 1.84), oak, .04)); a(cz('knob', .11, .14, (x, BY - .7, BZ + 1.95), brass, .04, 20))
    # floor boards
    for i in range(15): a(bx('fl', (24, .1, 1.3), (random.uniform(-.4, .4), -5.4, 9.5 - i * 1.34), floorm, .025))
    # back wall with a window opening (x -6.6 … 0.6, y 0 … 6.4)
    wz = -7.1; w = lambda s, at: a(bx('wall', s, at, wallm, 0))
    w((9.4, 18, .4), (-11.3, 3, wz)); w((13.4, 18, .4), (7.3, 3, wz)); w((7.2, 5.6, .4), (-3, -3.0, wz)); w((7.2, 6, .4), (-3, 9.4, wz))
    # window frame + bars
    X0, X1, Y0, Y1 = -6.6, .6, -.2, 6.4; cxx, cyy = (X0 + X1) / 2, (Y0 + Y1) / 2
    for x in (X0, X1): a(bx('fr', (.34, Y1 - Y0 + .5, .6), (x, cyy, wz + .1), trim, .05))
    a(bx('fr', (X1 - X0 + .8, .34, .6), (cxx, Y1, wz + .1), trim, .05)); a(bx('sill', (X1 - X0 + 1.0, .2, 1.1), (cxx, Y0, wz + .4), trim, .05))
    for k in (1, 2): a(bx('bar', (.14, Y1 - Y0, .2), (X0 + (X1 - X0) * k / 3, cyy, wz), trim, .03))
    for k in (1, 2): a(bx('bar', (X1 - X0, .14, .2), (cxx, Y0 + (Y1 - Y0) * k / 3, wz), trim, .03))
    # wainscot under the window & to the right
    for i in range(30): x = -12 + i * .85; a(bx('wain', (.8, .95, .08), (x, -.55 if False else -.62, wz + .24), oakd if i % 2 else trim, .03)) if x < X0 - .3 or x > X1 + .3 else None
    # shelves (right of the window): the game puts finished pieces here
    for y in (1.35, 3.75): a(bx('shelf', (7.4, .2, 1.25), (5.1, y, wz + .85), oak, .03)); [a(bx('brk', (.16, .6, .8), (x, y - .4, wz + .6), iron, .03)) for x in (2.2, 8)]
    # pegboard with tools between shelf and bench? -> left of the window
    a(bx('peg', (4.4, 5.2, .1), (-9.4, 2.6, wz + .26), peg, .03))
    def saw(x, y, z):
        a(extrude('blade', [(0, 0), (2.5, .22), (2.5, .42), (0, .85)], .03, G(x, y, z), (90, 0, 0), steel, .004)); a(extrude('grip', [(-.62, .1), (-.2, -.06), (.1, -.05), (.12, .86), (-.2, .95), (-.6, .86), (-.45, .5)], .14, G(x, y, z + .05), (90, 0, 0), wal, .05))
    saw(-10.6, 3.6, wz + .4)
    for i, L in enumerate((1.1, 1.0, .9, .8, .72)): x = -11 + i * .5; a(cy('ch', .05, L, (x, 1.7 - L / 2, wz + .45), steel, .01, 12)); a(lathe('chh', [(0, 0), (.08, 0), (.12, .2), (.1, .5), (.13, .72), (0, .8)], G(x, 1.7, wz + .45), (0, 0, 0), oak if i % 2 else red, 20))
    # on the bench: hand plane
    def plane_(x, z, r):
        o = [bx('ps', (1.9, .12, .5), (0, .06, 0), iron, .03), bx('pb', (1.75, .22, .46), (0, .2, 0), blue, .05), bx('pi', (.05, .75, .36), (.12, .55, 0), steel, .01, (0, -40, 0)), ball('pk', .16, G(.62, .52, 0), mat=wal, seg=20), extrude('ph', [(-.86, .28), (-.5, .28), (-.42, .55), (-.55, .95), (-.78, 1.02), (-.72, .7)], .16, G(0, 0, .08), (90, 0, 0), wal, .05)]
        for q in o: q.select_set(True)
        j = join(o, 'plane'); j.data.transform(Matrix.Translation(-Vector((0, 0, 0)))); j.rotation_euler = (0, 0, r); j.location += Vector(G(x, BY, z)) - Vector((0, 0, 0)) ; return j
    # helper: build a prop around the origin then place it
    def put(objs, x, z, ry=0, y=BY, n='prop'):
        j = join(objs, n); bpy.context.scene.cursor.location = (0, 0, 0); bpy.ops.object.origin_set(type='ORIGIN_CURSOR'); j.location = G(x, y, z); j.rotation_euler = (0, 0, math.radians(ry)); a(j)
    put([bx('ps', (1.9, .12, .5), (0, .06, 0), iron, .03), bx('pb', (1.75, .2, .46), (0, .2, 0), blue, .05), bx('pi', (.06, .8, .36), (.05, .55, 0), steel, .01, (0, -35, 0)), bx('pc', (.12, .5, .3), (.0, .42, 0), brass, .03, (0, -35, 0)), ball('pk', .17, G(.65, .47, 0), mat=wal, seg=20), cy('pks', .08, .2, (.65, .32, 0), wal), extrude('ph', [(-.86, .28), (-.5, .28), (-.42, .55), (-.55, .95), (-.78, 1.02), (-.72, .7)], .16, G(0, 0, .08), (90, 0, 0), wal, .05)], 2.6, -4.4, 24)
    # mallet
    put([bx('mh', (.62, .62, 1.15), (0, .31, 0), oak, .07), cx('mg', .11, 2.2, (1.2, .3, 0), wal, .03, 20)], -5.5, -4.2, -52)
    # jar of brushes and pencils
    put([lathe('jar', [(0, 0), (.36, 0), (.4, .05), (.4, .75), (.34, .85), (.36, .92), (.3, .92), (.3, .1), (0, .1)], G(0, 0, 0), mat=cream, seg=32)] + [cyl('st', .035, 1.4, G(math.cos(k) * .14, .85, math.sin(k) * .14), (math.sin(k * 2) * 12, math.cos(k * 1.7) * 12, 0), [red, blue, wal, green, oak][k % 5], .005, 10) for k in range(7)] + [cyl('sb', .07, .3, G(math.cos(k) * .3, 1.62, math.sin(k) * .24), (math.sin(k * 2) * 12, math.cos(k * 1.7) * 12, 0), pine, .02, 10) for k in (1, 4)], -1.9, -5.7)
    # varnish tins, glue bottle
    put([cy('tin', .42, .8, (0, .4, 0), steel, .03), cy('lab', .425, .5, (0, .4, 0), red, 0), cy('lid', .36, .06, (0, .82, 0), steel, .02), torus('hand', .4, .015, G(0, .72, .1), (70, 0, 0), steel, 24, 6)], 5.2, -5.5)
    put([cy('tin', .32, .6, (0, .3, 0), steel, .03), cy('lab', .325, .36, (0, .3, 0), green, 0), cy('lid', .27, .05, (0, .62, 0), brass, .02)], 6.1, -5.1)
    put([lathe('gl', [(0, 0), (.24, 0), (.26, .06), (.26, .6), (.18, .78), (.09, .86), (.09, .96), (.03, 1.2), (0, 1.2)], mat=glassy, seg=28)], 4.3, -5.8)
    # blueprint + pencil + folding rule
    put([bx('bp', (2.5, .015, 1.6), (0, .01, 0), paper, 0), cx('pen', .04, 1.1, (.4, .06, .3), red, .004, 8)], -.1, -3.9, 9)
    put([bx('r1', (2.4, .05, .14), (0, .03, 0), pine, .01), bx('r2', (2.3, .05, .14), (.1, .08, .26), pine, .01, (0, 0, 14))], -7, -3.6, 6)
    # vise at the left end, clamps, wood blanks at the right end
    put([bx('v1', (1.3, .5, .3), (0, -.1, .9), iron, .06), bx('v2', (1.3, .5, .3), (0, -.1, .45), iron, .06), cz('vs', .1, .9, (0, -.1, 1.3), steel, .01), cx('vh', .05, 1.4, (0, -.1, 1.75), steel, .02), ball('vb', .09, G(.7, -.1, 1.75), mat=steel, seg=12), ball('vb2', .09, G(-.7, -.1, 1.75), mat=steel, seg=12)], -6.4, -3.4)
    for i, (x, y, z, m) in enumerate([(7.4, .28, -4.0, pine), (7.5, .28, -4.75, oak), (7.45, .85, -4.4, wal), (7.4, .28, -5.5, wal)]): a(bx('blank', (2.6, .54, .54), (x, BY + y, z), m, .03, (0, 0, random.uniform(-4, 4))))
    # plant on the sill, small radio on the sill
    put([lathe('pot', [(0, 0), (.3, 0), (.42, .55), (.46, .55), (.46, .7), (.36, .7), (.34, .5), (0, .5)], mat=terra, seg=28)] + [ball('lf', .3, G(math.cos(k * 1.1) * .3, .95 + (k % 3) * .22, math.sin(k * 1.1) * .22), (.5, 1, .16), (random.uniform(-40, 40), random.uniform(-50, 50), k * 60), green, 12) for k in range(12)], -5.6, wz + .55, 0, -.1)
    # hanging lamp over the lathe is only seen in wide shots
    put([lathe('shade', [(.12, .7), (.2, .6), (.95, .0), (.98, .0), (.24, .66), (.14, .8)], mat=green, seg=36), cy('cord', .025, 6, (0, 3.7, 0), black, 0, 8), cy('cap', .12, .3, (0, .8, 0), brass, .02)], 2.6, -1.2, 0, 4.9)
    # turntable for the reveal, on the bench
    ao(A, strength=.75, samples=20, dist=1.6)
    groups = {}
    r = join(A, 'room')
    if PRE: preview(W + 'room.png', eye=G(.5, 4.2, 6.8), look=G(-.3, 0, -4), size=(960, 560), samples=16)
    export('wood/room.glb')
which = [a for a in sys.argv[1:] if a != 'preview'] or ['lathe', 'tools', 'room']
for w in which: globals()['make_' + w]()
