"""Heavy Thoughts (js/games/force.js): props, robots, the boss and the hero. python3 tools/models/force.py [props|bots|boss|hero]
Every top-level object is one rigid piece with its pivot at the joint (robots) or in the middle (props). Colours live in the materials; the game melts them into vertex colours."""
import sys, os; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')); from bl import *
OUT = '/home/claude/qa/work/force'; ONLY = sys.argv[1:]
M = {}
def m(name, c=None, **k):
    if name not in M: M[name] = mat(name, c, **k)
    return M[name]
def pal():
    M.clear()
    for n, c, k in [('dark', '#23263a', dict(rough=.55, metal=.5)), ('steel', '#aab4c8', dict(rough=.32, metal=.8)), ('gun', '#4a5068', dict(rough=.4, metal=.8)), ('orange', '#ff7a1f', dict(rough=.35)), ('teal', '#16b8a8', dict(rough=.35)), ('yellow', '#ffc21f', dict(rough=.35)), ('red', '#e8283c', dict(rough=.3)), ('cream', '#f6ead0', dict(rough=.5)), ('white', '#ffffff', dict(rough=.3)), ('black', '#0b0c14', dict(rough=.3)), ('wood', '#c98a48', dict(rough=.75)), ('wood2', '#8a5628', dict(rough=.8)), ('rub', '#1b1c22', dict(rough=.9)), ('stone', '#c4c0d0', dict(rough=.85)), ('gold', '#ffb52e', dict(rough=.25, metal=.9)), ('purple', '#6a34d8', dict(rough=.5)), ('pink', '#ff3d8f', dict(rough=.45)), ('skin', '#f0b088', dict(rough=.6)), ('hair', '#3a1c2e', dict(rough=.6)), ('navy', '#26307a', dict(rough=.55)), ('glass', '#12243c', dict(rough=.08, metal=.4)), ('lampW', '#ffe2a0', dict(emit=4)), ('lampR', '#ff3040', dict(emit=4)), ('lampC', '#48e8ff', dict(emit=4)), ('lampO', '#ff9a2a', dict(emit=4)), ('lampV', '#b06aff', dict(emit=4))]: m(n, c, **k)
def J(name, pivot, objs, ground=False):
    for o in objs:
        for b in o.modifiers:
            if b.type == 'BEVEL': b.segments = min(b.segments, 2)
    o = join(objs, name) if len(objs) > 1 else apply(objs[0]); o.name = o.data.name = name; bpy.context.view_layer.update(); o.data.transform(Matrix.Translation(-Vector(pivot)) @ o.matrix_world); o.matrix_world = Matrix.Translation(pivot); return o
def fin(path, objs, eye, look, dist=.8):
    ao(objs, .75, 12, dist); export('force/' + path, objs); T = sum(len(p.vertices) - 2 for o in objs for p in o.data.polygons); print(path, 'tris', T); g = box('floor', (80, 80, .1), (0, 0, -3), mat=mat('fl', '#50506a')); preview(OUT + '/' + path[:-4] + '.png', eye, look, (1100, 620), 12)
def ring(n, R, f): return [f(math.cos(i / n * math.tau) * R, math.sin(i / n * math.tau) * R, i / n * math.tau) for i in range(n)]
def eyes(x, y, z, r, look=(.0, 0), sep=1.05):
    L = []
    for s in (-1, 1): L += [ball('e', r, (x + s * r * sep, y, z), (1, .45, 1), mat=M['white'], seg=16), ball('p', r * .52, (x + s * r * (sep - .2) + look[0], y - r * .3, z + look[1]), (1, .5, 1), mat=M['black'], seg=12), cyl('rim', r * 1.12, r * .3, (x + s * r * sep, y + r * .12, z), (90, 0, 0), M['dark'], seg=18)]
    return L
# ------------------------------------------------------------------ props (middle at zero, laid out in a row)
def props():
    reset(); pal(); P = []; X = [0]
    def put(name, objs, w): o = J(name, (0, 0, 0), objs); o.location.x = X[0] + w / 2; X[0] += w + .5; P.append(o)
    s = 1.25; L = [box('c', (s * .9,) * 3, mat=M['wood'])]
    for a in (-1, 1):
        for b in (-1, 1): L += [box('b', (s, .16, .16), (0, a * (s / 2 - .06), b * (s / 2 - .06)), mat=M['wood2'], bevel=.02), box('b', (.16, s, .16), (a * (s / 2 - .06), 0, b * (s / 2 - .06)), mat=M['wood2'], bevel=.02), box('b', (.16, .16, s), (a * (s / 2 - .06), b * (s / 2 - .06), 0), mat=M['wood2'], bevel=.02)]
        L += [box('d', (.15, .07, s * 1.2), (0, a * s * .465, 0), (0, 45, 0), M['wood2'], .015), box('d', (.07, .15, s * 1.2), (a * s * .465, 0, 0), (45, 0, 0), M['wood2'], .015)]
    put('crate', L, s)
    for nm, c, band in (('barrel', 'teal', 'steel'), ('keg', 'red', 'yellow')):
        L = [lathe('b', [(0, -.7), (.44, -.7), (.5, -.66), (.5, -.26), (.54, -.22), (.5, -.18), (.5, .18), (.54, .22), (.5, .26), (.5, .66), (.44, .7), (.4, .64), (0, .64)], mat=M[c], seg=24), cyl('r', .515, .16, (0, 0, 0), mat=M[band], seg=24), cyl('cap', .09, .08, (.2, .1, .68), mat=M['steel'], seg=10)]
        if nm == 'keg': L += [extrude('z', [(-.12, -.02), (.02, .2), (.0, .04), (.12, .04), (-.02, -.2), (.0, -.02)], .03, (0, -.53, 0), (90, 0, 0), M['black']), torus('g', .5, .035, (0, 0, .45), mat=M['lampO'], seg=24, seg2=6), torus('g', .5, .035, (0, 0, -.45), mat=M['lampO'], seg=24, seg2=6)]
        put(nm, L, 1.1)
    for nm, c in (('car', 'pink'), ('taxi', 'yellow')):       # long along y, front at -y
        body = extrude('b', [(-2.05, -.35), (-2.1, .05), (-1.95, .22), (-1.0, .34), (1.5, .36), (2.0, .3), (2.1, .05), (2.02, -.35)], 1.7, (.85, 0, 0), (90, 0, -90), M[c], .09); body.rotation_euler = (math.radians(90), 0, math.radians(90)); body.location = (-.85, 0, 0)
        cab = extrude('k', [(-1.15, .3), (-.55, .86), (.75, .88), (1.35, .34)], 1.42, (-.71, 0, 0), (90, 0, 90), M['glass'], .06); roof = box('r', (1.36, 1.3, .1), (0, .1, .88), mat=M[c], bevel=.045)
        L = [body, cab, roof, box('bf', (1.74, .18, .18), (0, -2.1, -.22), mat=M['steel'], bevel=.06), box('bb', (1.74, .18, .18), (0, 2.1, -.22), mat=M['steel'], bevel=.06), box('st', (1.73, 3.3, .06), (0, 0, .0), mat=M['cream'])]
        for a in (-1, 1): L += [box('hl', (.36, .1, .17), (a * .58, -2.06, .06), mat=M['lampW'], bevel=.03), box('tl', (.3, .1, .13), (a * .6, 2.07, .1), mat=M['lampR'], bevel=.02), box('pl', (.06, .1, .6), (a * .69, .1, .6), mat=M[c])]
        for a in (-1, 1):
            for b in (-1.28, 1.28): L += [cyl('w', .4, .26, (a * .8, b, -.36), (0, 90, 0), M['rub'], .05, 20), cyl('h', .22, .28, (a * .8, b, -.36), (0, 90, 0), M['steel'], .02, 12)]
        if nm == 'taxi': L += [box('ts', (.7, .25, .22), (0, .1, 1.03), mat=M['lampO'], bevel=.05)] + [box('ck', (.02, .14, .14), (a * .87, -1.1 + i * .28, .0 + (i % 2) * .13), mat=M['black']) for a in (-1, 1) for i in range(9)]
        put(nm, L, 2.0)
    L = [box('pl', (1.1, 1.1, .5), (0, 0, -1.35), mat=M['stone'], bevel=.05), box('pl2', (.9, .9, .16), (0, 0, -1.04), mat=M['stone'], bevel=.03), box('pq', (.6, .04, .2), (0, -.56, -1.35), mat=M['gold'], bevel=.01), lathe('robe', [(0, -.98), (.4, -.98), (.34, -.6), (.27, -.1), (.36, .3), (.32, .52), (.12, .62), (0, .62)], mat=M['stone'], seg=20), ball('hd', .25, (0, -.02, .86), (1, 1, 1.12), mat=M['stone'], seg=18), torus('wr', .25, .05, (0, 0, .98), (12, 0, 0), M['gold'], 20, 6), cyl('ar', .085, .75, (.36, -.12, .72), (18, 28, 0), M['stone'], seg=10), ball('hn', .11, (.53, -.24, 1.08), mat=M['stone'], seg=10), ball('orb', .17, (.55, -.26, 1.3), mat=M['gold'], seg=14), cyl('al', .085, .6, (-.36, -.08, .22), (0, 24, 0), M['stone'], seg=10)]
    put('statue', L, 1.2)
    g = 4.2; L = [box('w', (.1, g, .5), mat=M['orange'])] + [box('f', (.5, g, .09), (0, 0, z), mat=M['orange'], bevel=.015) for z in (-.25, .25)] + [cyl('rv', .05, .13, (0, y, z), (0, 90, 0), M['dark'], seg=8) for y in (-1.9, -1.7, 1.7, 1.9) for z in (-.12, .12)] + [box('st', (.36, .04, .36), (0, y, 0), mat=M['orange']) for y in (-1.4, 0, 1.4)]
    put('girder', L, .8)
    L = [cyl('b', .32, .22, (0, 0, -2.15), mat=M['dark'], bevel=.04, seg=14, r2=.22), cyl('p', .085, 4.0, (0, 0, -.1), mat=M['gun'], seg=12), torus('t', .11, .04, (0, 0, -1.6), mat=M['gold'], seg=14, seg2=6), cyl('a', .06, .9, (0, -.38, 1.85), (90, 0, 0), M['gun'], seg=8), cyl('hood', .3, .3, (0, -.8, 1.78), mat=M['dark'], seg=16, r2=.1), ball('bulb', .22, (0, -.8, 1.6), mat=M['lampW'], seg=14)]
    put('lamp', L, .8)
    put('cone', [cyl('c', .28, .78, (0, 0, .03), mat=M['orange'], seg=18, r2=.05), cyl('s', .215, .16, (0, 0, -.02), mat=M['white'], seg=18, r2=.17), box('b', (.68, .68, .08), (0, 0, -.38), mat=M['orange'], bevel=.03)], .7)
    put('tyre', [torus('t', .42, .19, rot=(0, 90, 0), mat=M['rub'], seg=24, seg2=10), cyl('h', .27, .16, rot=(0, 90, 0), mat=M['steel'], bevel=.03, seg=16), torus('g', .43, .05, (.15, 0, 0), (0, 90, 0), M['lampO'], 24, 5)], .6)
    put('bolt', [cyl('h', .46, .3, (0, 0, .42), mat=M['steel'], bevel=.05, seg=6), cyl('s', .22, .8, (0, 0, -.12), mat=M['steel'], seg=14)] + [torus('th', .22, .035, (0, 0, -.45 + i * .13), mat=M['gun'], seg=14, seg2=5) for i in range(5)] + [torus('g', .3, .05, (0, 0, .24), mat=M['lampO'], seg=16, seg2=5)], .9)
    put('bench', [box('s', (2.0, .16, .09), (0, -.2 + i * .2, 0), mat=M['wood'], bevel=.02) for i in range(3)] + [box('k', (2.0, .07, .16), (0, .36, .28 + i * .22), mat=M['wood'], bevel=.02) for i in range(2)] + [box('l', (.1, .6, .4), (a * .8, .02, -.22), mat=M['dark'], bevel=.02) for a in (-1, 1)] + [box('l2', (.1, .1, .8), (a * .8, .42, .1), mat=M['dark'], bevel=.02) for a in (-1, 1)], 2)
    put('bin', [cyl('b', .36, .95, (0, 0, 0), mat=M['purple'], bevel=.03, seg=20, r2=.42), ball('l', .43, (0, 0, .47), (1, 1, .5), mat=M['steel'], seg=18), box('m', (.4, .1, .12), (0, -.38, .5), mat=M['black'], bevel=.02)], .9)
    w = X[0]; fin('props.glb', P, (w / 2, -17, 7), (w / 2, 0, -.3), .7)
# ------------------------------------------------------------------ robots: feet at z=0, facing -y
def bots():
    reset(); pal(); A = []
    def leg(n, c, at, h, x):
        return J(n, (at[0], at[1], h), [cyl('l', .09, h * .75, (at[0], at[1], h * .55), mat=M['gun'], seg=10), torus('k', .1, .035, (at[0], at[1], h * .55), mat=M['dark'], seg=12, seg2=6), box('f', (.3, .5, .2), (at[0], at[1] - .08, .1), mat=M[c], bevel=.07)])
    def arm(n, c, at, L, r=.08):      # hangs down, from the shoulder
        x, y, z = at; return J(n, at, [ball('s', r * 2, at, mat=M[c], seg=12), cyl('a', r, L, (x, y, z - L / 2), mat=M['gun'], seg=10), cyl('c', r * 1.9, .18, (x, y, z - L), mat=M[c], bevel=.03, seg=12)] + [box('g', (.06, .12, .22), (x + s * .1, y, z - L - .18), (0, -s * 14, 0), M['steel'], .02) for s in (-1, 1)])
    # Tin: a dustbin with a bucket on its head
    x = -4.5; T = [J('tin_body', (x, 0, .95), [lathe('b', [(0, .5), (.34, .5), (.46, .62), (.52, 1.1), (.48, 1.3), (.3, 1.38), (0, 1.38)], (x, 0, 0), mat=M['orange'], seg=22), torus('r', .5, .045, (x, 0, .8), mat=M['dark'], seg=24, seg2=6), cyl('dial', .16, .08, (x, -.5, 1.05), (90, 0, 0), M['cream'], .02, 16), box('nd', (.03, .03, .13), (x + .02, -.55, 1.08), (0, 30, 0), M['red'])]),
        J('tin_head', (x, 0, 1.42), [cyl('n', .1, .2, (x, 0, 1.45), mat=M['gun'], seg=10), cyl('h', .3, .56, (x, 0, 1.8), mat=M['steel'], bevel=.04, seg=20, r2=.42), torus('h2', .42, .04, (x, 0, 2.08), mat=M['gun'], seg=22, seg2=6), torus('hd', .3, .025, (x, .28, 2.0), (60, 0, 0), M['gun'], 18, 5), cyl('mo', .05, .3, (x, -.31, 1.62), (0, 90, 0), M['black'], seg=8)] + eyes(x, -.36, 1.86, .15, (.0, -.02))),
        arm('tin_arm', 'orange', (x + .58, 0, 1.2), .5), leg('tin_leg', 'orange', (x + .22, 0), .55, 1)]
    # Lob: tall catapult arm
    x = -1.6; T += [J('lob_body', (x, 0, 1.3), [box('b', (.9, .7, 1.0), (x, 0, 1.4), mat=M['teal'], bevel=.16), box('pl', (.62, .1, .5), (x, -.35, 1.45), mat=M['cream'], bevel=.05), box('gr', (.46, .05, .05), (x, -.41, 1.33), mat=M['dark']), box('gr', (.46, .05, .05), (x, -.41, 1.45), mat=M['dark']), box('gr', (.46, .05, .05), (x, -.41, 1.57), mat=M['dark']), box('bp', (.66, .34, .8), (x, .48, 1.5), mat=M['gun'], bevel=.08), cyl('ex', .08, .5, (x + .2, .5, 2.05), mat=M['steel'], seg=10), cyl('ex', .08, .4, (x - .2, .5, 2.0), mat=M['steel'], seg=10)]),
        J('lob_head', (x, -.05, 1.95), [cyl('n', .12, .2, (x, -.05, 1.97), mat=M['gun'], seg=10), box('h', (.95, .55, .5), (x, -.05, 2.3), mat=M['teal'], bevel=.16), box('j', (.7, .2, .1), (x, -.3, 2.08), mat=M['dark'], bevel=.03), cyl('at', .025, .4, (x + .3, 0, 2.7), mat=M['gun'], seg=6), ball('ab', .08, (x + .3, 0, 2.92), mat=M['lampO'], seg=10)] + eyes(x, -.36, 2.34, .19, (0, .03))),
        J('lob_arm', (x + .62, 0, 1.75), [ball('s', .2, (x + .62, 0, 1.75), mat=M['yellow'], seg=14), box('a', (.16, .16, .95), (x + .62, 0, 1.3), mat=M['gun'], bevel=.03), cyl('cup', .16, .24, (x + .62, 0, .78), mat=M['yellow'], bevel=.03, seg=16, r2=.3), torus('cr', .3, .035, (x + .62, 0, .66), mat=M['steel'], seg=18, seg2=6)]), leg('lob_leg', 'yellow', (x + .27, 0), .9, 1)]
    # Zip: a flying soup bowl with a propeller
    x = 1.3; T += [J('zip_body', (x, 0, 0), [lathe('b', [(0, -.34), (.3, -.32), (.62, -.12), (.72, .02), (.66, .1), (.3, .2), (0, .22)], (x, 0, 0), mat=M['yellow'], seg=26), torus('r', .7, .05, (x, 0, .02), mat=M['lampO'], seg=30, seg2=6), ball('dm', .42, (x, 0, .16), (1, 1, .8), mat=M['glass'], seg=20), cyl('ms', .04, .4, (x, 0, .62), mat=M['gun'], seg=8), cyl('nz', .16, .16, (x, 0, -.4), mat=M['dark'], seg=14)] + eyes(x, -.42, .3, .17, (0, -.05))),
        J('zip_prop', (x, 0, .84), [ball('hb', .1, (x, 0, .84), mat=M['red'], seg=10)] + [box('bl', (.85, .16, .03), (x + s * .46, 0, .84), (s * 14, 0, 0), M['cream'], .01) for s in (-1, 1)])]
    # Tub: a boiler with a shield
    x = 4.6; T += [J('tub_body', (x, 0, 1.45), [lathe('b', [(0, .55), (.7, .55), (.98, .8), (1.08, 1.5), (.95, 2.2), (.6, 2.55), (0, 2.6)], (x, 0, 0), mat=M['purple'], seg=26), torus('r', 1.04, .06, (x, 0, 1.1), mat=M['gold'], seg=30, seg2=6), torus('r', 1.0, .06, (x, 0, 1.95), mat=M['gold'], seg=30, seg2=6), cyl('win', .36, .1, (x, -1.02, 1.52), (90, 0, 0), M['lampO'], .02, 20), torus('wr', .37, .06, (x, -1.05, 1.52), (90, 0, 0), M['gold'], 22, 6)] + [cyl('ch', .14, .7, (x + s * .5, .5, 2.6), mat=M['gun'], seg=12, r2=.18) for s in (-1, 1)] + ring(10, 1.05, lambda a, b, t: ball('rv', .05, (x + a, b, 1.52), mat=M['gold'], seg=6))),
        J('tub_head', (x, -.2, 2.5), [lathe('h', [(.5, 2.45), (.52, 2.6), (.42, 2.9), (.2, 3.03), (0, 3.05)], (x, -.2, 0), mat=M['steel'], seg=22), box('br', (.8, .16, .1), (x, -.62, 2.98), (-20, 0, 0), M['dark'], .03)] + eyes(x, -.62, 2.76, .16, (0, -.02))),
        J('tub_arm', (x + 1.1, 0, 1.95), [ball('s', .3, (x + 1.1, 0, 1.95), mat=M['gold'], seg=14), cyl('a', .15, .8, (x + 1.14, 0, 1.5), mat=M['gun'], seg=12), ball('f', .36, (x + 1.16, 0, .98), (1, 1, .95), mat=M['purple'], seg=16), torus('fr', .3, .06, (x + 1.16, 0, 1.2), mat=M['gold'], seg=18, seg2=6)]), leg('tub_leg', 'gold', (x + .42, 0), .7, 1)]
    fin('bots.glb', T, (0, -11, 4), (0, 0, 1.2))
# ------------------------------------------------------------------ the boss: Baron Von Clank, about 11 m
def boss():
    reset(); pal(); B = []; R = 'red'
    B.append(J('pelvis', (0, 0, 3.6), [box('p', (2.5, 1.7, 1.0), (0, 0, 3.6), mat=M['gun'], bevel=.25), cyl('sp', .55, 1.0, (0, 0, 4.3), mat=M['dark'], seg=16)] + [torus('v', .6, .1, (0, 0, 4.05 + i * .25), mat=M['steel'], seg=22, seg2=6) for i in range(3)] + [box('bk', (.8, .2, .7), (0, -.85, 3.6), mat=M['gold'], bevel=.1)]))
    B.append(J('torso', (0, 0, 5.9), [box('t', (4.4, 2.4, 2.9), (0, 0, 6.2), mat=M['gun'], bevel=.5), cyl('co', .85, .5, (0, -1.1, 6.2), (90, 0, 0), M['lampV'], .1, 28), torus('cr', .95, .16, (0, -1.25, 6.2), (90, 0, 0), M['gold'], 30, 8), box('nk', (1.6, 1.3, .5), (0, 0, 7.75), mat=M['dark'], bevel=.15)] + [cyl('st', .3, 1.7, (s * 1.3, 1.1, 8.0), (-12, 0, 0), M['steel'], .05, 14, .38) for s in (-1, 1)] + [box('rb', (.9, .1, .12), (s * 1.6, -1.22, 5.4 + i * .5), mat=M['dark'], bevel=.03) for s in (-1, 1) for i in range(4)]))
    B.append(J('plate', (0, -1.35, 6.2), [extrude('pl', [(-1.7, 1.25), (1.7, 1.25), (1.95, .5), (1.2, -1.3), (0, -1.65), (-1.2, -1.3), (-1.95, .5)], .35, (0, -1.35, 6.2), (90, 0, 0), M[R], .12), cyl('mb', .62, .2, (0, -1.8, 6.35), (90, 0, 0), M['cream'], .05, 24), extrude('mk', [(-.3, -.36), (.3, -.36), (.3, -.2), (.1, -.2), (.1, .36), (-.1, .36), (-.1, -.2), (-.3, -.2)], .12, (0, -1.86, 6.35), (90, 180, 0), M['dark'])] + [ball('rv', .12, (a, -1.7, z), mat=M['gold'], seg=8) for a, z in ((-1.4, 7.1), (1.4, 7.1), (-1.05, 5.1), (1.05, 5.1), (0, 4.85))]))
    B.append(J('head', (0, -.1, 8.0), [box('h', (2.5, 1.9, 1.75), (0, -.2, 9.0), mat=M[R], bevel=.38), box('br', (2.6, .4, .3), (0, -1.15, 9.62), (-14, 0, 0), M['dark'], .1), cyl('nose', .22, .5, (0, -1.35, 8.85), (90, 0, 0), M['gold'], .06, 14), box('ear', (.3, .8, .8), (1.35, -.1, 9.0), mat=M['gold'], bevel=.12), box('ear', (.3, .8, .8), (-1.35, -.1, 9.0), mat=M['gold'], bevel=.12)] + eyes(0, -1.15, 9.18, .42, (0, .0), 1.15) + [ball('mst', .32, (s * (.3 + i * .32), -1.3, 8.52 + i * i * .07), (1.2, .6, .7), mat=M['hair'], seg=12) for s in (-1, 1) for i in range(3)]))
    B.append(J('jaw', (0, -.3, 8.2), [box('j', (1.9, 1.5, .5), (0, -.45, 8.0), mat=M['steel'], bevel=.16)] + [box('th', (.24, .12, .3), (-.72 + i * .36, -1.16, 8.24), mat=M['cream'], bevel=.04) for i in range(5)]))
    B.append(J('hat', (0, -.1, 9.85), [cyl('br', 1.65, .18, (0, -.1, 9.9), mat=M['dark'], bevel=.06, seg=32), cyl('tp', 1.05, 1.5, (0, -.1, 10.7), mat=M['dark'], bevel=.08, seg=30, r2=1.2), cyl('bd', 1.09, .32, (0, -.1, 10.15), mat=M['lampV'], seg=30, r2=1.12), cyl('gr', .4, .2, (.75, -.95, 10.3), (75, 0, 25), M['gold'], .04, 10)]))
    B.append(J('shoulder', (2.35, 0, 7.1), [ball('sh', 1.05, (2.75, 0, 7.15), (1, 1, .95), mat=M[R], seg=24), torus('sr', 1.03, .12, (2.75, 0, 6.95), mat=M['gold'], seg=30, seg2=6)] + [cyl('sp', .22, .7, (2.75 + a * .5, b * .5, 8.1), (-b * 25, a * 25, 0), M['steel'], .02, 10, .02) for a, b in ((0, 0), (1, 0), (0, 1), (0, -1))]))
    B.append(J('arm', (2.9, 0, 6.7), [cyl('u', .4, 1.9, (2.95, 0, 5.8), mat=M['dark'], seg=16), ball('el', .6, (3.0, 0, 4.75), mat=M['gold'], seg=18), cyl('fa', .62, 1.7, (3.0, -.1, 3.85), mat=M[R], bevel=.1, seg=20, r2=.55), torus('cf', .66, .13, (3.0, -.1, 3.05), mat=M['steel'], seg=24, seg2=6), box('fs', (1.35, 1.35, 1.0), (3.0, -.15, 2.35), mat=M['steel'], bevel=.28), box('tb', (.35, .5, .75), (2.25, -.5, 2.45), (0, 0, 20), M['gun'], .12)] + [box('fg', (.28, .4, .85), (2.54 + i * .31, -.78, 2.2), mat=M['gun'], bevel=.1) for i in range(4)]))
    B.append(J('leg', (1.0, 0, 3.4), [cyl('t', .5, 1.5, (1.05, 0, 2.6), mat=M['dark'], seg=16), ball('kn', .62, (1.05, -.1, 1.95), mat=M['gold'], seg=16), cyl('s', .55, 1.3, (1.05, 0, 1.25), mat=M[R], bevel=.08, seg=20, r2=.62), box('ft', (1.5, 2.3, .7), (1.05, -.35, .35), mat=M['gun'], bevel=.22), box('toe', (1.2, .4, .4), (1.05, -1.45, .3), mat=M['gold'], bevel=.12)]))
    fin('boss.glb', B, (4, -19, 9), (0, 0, 5.4), 1.6)
# ------------------------------------------------------------------ the hero, seen mostly from behind (back = +y)
def hero():
    reset(); pal(); H = []
    H.append(J('h_body', (0, 0, 1.0), [lathe('t', [(0, .82), (.19, .84), (.2, .98), (.24, 1.2), (.25, 1.34), (.12, 1.46), (0, 1.47)], mat=M['navy'], seg=20), torus('blt', .205, .035, (0, 0, .93), mat=M['gold'], seg=22, seg2=6), ball('sh', .12, (.25, 0, 1.35), mat=M['navy'], seg=12), ball('sh', .12, (-.25, 0, 1.35), mat=M['navy'], seg=12), torus('col', .15, .05, (0, 0, 1.44), (6, 0, 0), M['gold'], 18, 6)]))
    H.append(J('h_leg', (.11, 0, .88), [cyl('l', .1, .5, (.12, 0, .64), mat=M['navy'], seg=12, r2=.125), cyl('b', .1, .34, (.12, 0, .27), mat=M['gold'], bevel=.02, seg=12, r2=.13), box('f', (.17, .32, .13), (.12, -.05, .07), mat=M['gold'], bevel=.05)]))
    spikes = [((0, .05, .32), (8, 0, 0), 1), ((.14, .06, .27), (15, 30, 0), .9), ((-.14, .06, .27), (15, -30, 0), .9), ((.06, .2, .2), (55, 12, 0), .9), ((-.08, .2, .18), (60, -14, 0), .85), ((.2, .1, .13), (30, 65, 0), .7), ((-.2, .1, .13), (30, -65, 0), .7), ((0, .23, .04), (95, 0, 0), .7), ((0, -.16, .28), (-35, 10, 0), .8)]
    H.append(J('h_head', (0, 0, 1.46), [cyl('n', .07, .14, (0, 0, 1.5), mat=M['skin'], seg=10), ball('h', .22, (0, 0, 1.72), (1, 1, 1.05), mat=M['skin'], seg=20), ball('hr', .245, (0, .03, 1.76), (1, 1, .98), mat=M['hair'], seg=18), box('msk', (.4, .08, .11), (0, -.2, 1.71), mat=M['lampV'], bevel=.03)] + [cyl('sp', .11 * s, .3 * s, (a, b, 1.72 + c), (-r[0], r[1], r[2]), M['hair'], seg=8, r2=.005) for (a, b, c), r, s in spikes] + [ball('er', .055, (s * .225, 0, 1.7), mat=M['skin'], seg=8) for s in (-1, 1)]))
    H.append(J('h_arm', (.27, 0, 1.36), [cyl('u', .075, .3, (.27, 0, 1.2), mat=M['navy'], seg=10), cyl('g', .07, .26, (.27, 0, .95), mat=M['gold'], bevel=.015, seg=12, r2=.095), ball('hd', .085, (.27, 0, .78), mat=M['gold'], seg=12)] + [cyl('fg', .022, .12, (.27 + (i - 1.5) * .045, -.02, .69), mat=M['gold'], seg=6) for i in range(4)]))
    fin('hero.glb', H, (1.6, 4, 2.4), (0, 0, 1.05), .4)
for f in (props, bots, boss, hero):
    if not ONLY or f.__name__ in ONLY: f()
