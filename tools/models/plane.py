"""Sky Pilot (js/plane.js): the little red aeroplane, its cockpit, and everything on the island. python3 tools/models/plane.py [craft|cockpit|props]
Blender axes here: x right, y FORWARD, z up  →  the game's x right, y up, −z forward. Colours and contact shadows are baked into the vertices, one mesh per finish."""
import sys, os, math; A = sys.argv[1:]; sys.argv = sys.argv[:1]
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from outdoor_lib import *
import outdoor_lib as OL, racer as RC
OUT = '/home/claude/qa/work/field/'; lerp = RC.lerp; tube = RC.tube
C = dict(red='#d8261c', cream='#f6eedc', navy='#1d2f55', dark='#1b1d24', black='#0d0e12', steel='#b9c0ca', leather='#7a4526', tan='#c98f52', panel='#30343e', brass='#d9a441', white='#fbfaf4', yellow='#ffc52e')
def k(c, f='matte'): return M(C.get(c, c), f)
def loft(name, secs, m, n=20, sub=1):
    """secs: (y, half width, bottom z, top z, squareness) → a closed skin"""
    V, F = [], []
    for y, w, a, b, q in secs:
        for i in range(n): t = i / n * math.tau; c, s = math.cos(t), math.sin(t); V.append((math.copysign(abs(c) ** q, c) * w, y, (a + b) / 2 + math.copysign(abs(s) ** q, s) * (b - a) / 2))
    L = len(secs)
    for j in range(L - 1):
        for i in range(n): F.append((j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i))
    F += [tuple(range(n)), tuple(range((L - 1) * n, L * n))]; o = mesh(name, V, F, mat=m); RC.fixn(o)
    if sub: q = o.modifiers.new('ss', 'SUBSURF'); q.levels = q.render_levels = sub; apply(o); sharp(o, 50)
    return o
def wing(name, secs, m, n=9):
    """secs: (x, y of leading edge, chord, z, thickness) → an aerofoil skin"""
    P = [(0, 0), (.04, .42), (.14, .8), (.32, 1), (.6, .7), (1, .06), (1, -.04), (.6, -.3), (.3, -.45), (.1, -.42)]; V, F, n = [], [], len(P)
    for x, y, c, z, t in secs: V += [(x, y - u * c, z + v * t * c * .5) for u, v in P]
    for j in range(len(secs) - 1):
        for i in range(n): F.append((j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i))
    F += [tuple(range(n)), tuple(range((len(secs) - 1) * n, len(secs) * n))]; o = mesh(name, V, F, mat=m); RC.fixn(o); return sharp(o, 45)

def craft():
    fresh(); P = []; red, cream = k('red', 'gloss'), k('cream', 'gloss')
    P.append(loft('fus', [(2.62, .36, -.34, .36, 1), (2.5, .46, -.46, .44, .95), (1.7, .52, -.56, .5, .9), (.9, .55, -.62, .56, .88), (-.4, .54, -.6, .58, .9), (-1.6, .38, -.36, .56, .95), (-2.9, .2, -.02, .5, 1), (-3.75, .07, .16, .44, 1)], red, 20))
    P.append(loft('cowl', [(2.74, .3, -.3, .3, 1), (2.76, .4, -.4, .38, 1), (2.6, .5, -.5, .47, 1), (2.1, .54, -.57, .51, .95), (2.0, .52, -.55, .5, .95)], cream, 24)); P.append(cyl('int', .3, .05, at=(0, 2.76, 0), rot=(90, 0, 0), mat=k('black'), seg=24))
    for a in range(7): t = a / 7 * math.tau; P.append(cyl('cylh', .055, .1, at=(math.cos(t) * .2, 2.76, math.sin(t) * .2), rot=(90, 0, 0), mat=k('steel', 'metal'), seg=8))
    for s in (-1, 1):
        P.append(wing('wing', [(s * .35, 1.35, 1.65, -.36, .16), (s * 1.4, 1.3, 1.58, -.29, .15), (s * 3.6, 1.18, 1.36, -.08, .13), (s * 4.35, 1.08, 1.18, -.01, .12)], cream)); P.append(wing('tip', [(s * 4.35, 1.08, 1.18, -.01, .12), (s * 4.75, .96, .98, .04, .11), (s * 5.0, .72, .6, .07, .08), (s * 5.08, .5, .25, .09, .05)], red))
        P.append(wing('tail', [(s * .05, -2.95, .85, .34, .1), (s * 1.2, -3.08, .7, .38, .09), (s * 1.62, -3.22, .45, .4, .07)], cream)); P.append(wing('tailt', [(s * 1.62, -3.22, .45, .4, .07), (s * 1.74, -3.32, .28, .4, .05)], red))
        for x0, x1 in ((2.2, 4.3),): P.append(box('ail', (x1 - x0, .02, .02), at=(s * (x0 + x1) / 2, .02, -.0), rot=(0, -s * 5.4, s * -4), mat=k('dark')))
        # wheels with spats
        P.append(tube('leg', [(s * .62, .95, -.42), (s * .86, 1.0, -1.05)], .055, k('steel', 'satin'), 8)); sp = loft('spat', [(1.52, .02, -1.26, -1.14, 1), (1.35, .12, -1.36, -1.0, 1), (1.0, .16, -1.38, -.92, 1), (.6, .1, -1.3, -1.02, 1), (.3, .01, -1.2, -1.14, 1)], red, 12); sp.location.x = s * .88; apply(sp); P.append(sp); P.append(cyl('tyre', .24, .15, at=(s * .88, 1.02, -1.29), rot=(0, 90, 0), mat=k('black'), bevel=.04, seg=20))
        P.append(tube('exh', [(s * .5, 2.0, -.4), (s * .56, 1.7, -.5), (s * .56, 1.2, -.56)], .05, k('steel', 'metal'), 8)); P.append(cyl('nav', .05, .12, at=(s * 5.02, .52, .09), rot=(90, 0, 0), mat=k('#27d86a' if s > 0 else '#ff3a2a', 'gloss'), seg=8))
        P.append(box('str', (.012, 4.6, .07), at=(s * .535, .1, .05), mat=cream)); apply(P[-1]); P[-1].data.transform(Matrix.Translation((0, 0, 0)))
    fin = wing('fin', [(0, 0, 1.15, 0, .1), (.55, -.2, .95, 0, .1), (1.0, -.42, .7, 0, .09), (1.18, -.6, .4, 0, .07)], red); fin.rotation_euler = (0, math.radians(-90), 0); fin.location = (0, -2.75, .36); P.append(fin)
    P.append(cyl('twheel', .12, .07, at=(0, -3.4, -.12), rot=(0, 90, 0), mat=k('black'), bevel=.02, seg=14)); P.append(tube('tleg', [(0, -3.2, .15), (0, -3.38, -.1)], .03, k('steel', 'satin'), 8))
    # open cockpit edge, seat, pilot with a scarf
    P.append(torus('coam', .42, .055, at=(0, -.12, .545), mat=k('leather'), seg=28, seg2=8)); P[-1].scale = (1, 1.5, 1); P.append(box('seat', (.5, .12, .5), at=(0, -.62, .68), rot=(-8, 0, 0), mat=k('leather'), bevel=.05)); hole = ball('hole', .4, at=(0, -.12, .5), scale=(1, 1.5, .18), mat=k('black'), seg=16); P.append(hole)
    P += [ball('bust', .26, at=(0, -.3, .62), scale=(1.1, .8, 1), mat=k('#5a3a24')), ball('hd', .17, at=(0, -.26, .98), mat=k('#e9b48c'), seg=18), ball('helm', .185, at=(0, -.29, 1.0), scale=(1, 1, 1.02), mat=k('#6b3d1f', 'satin'), seg=18), torus('sc', .13, .055, at=(0, -.28, .82), mat=k('white'), seg=18, seg2=8), box('scarf', (.13, .75, .03), at=(.05, -.78, .86), rot=(6, 0, 4), mat=k('white'), bevel=.01)]
    for s in (-1, 1): P.append(cyl('gog', .06, .05, at=(s * .072, -.105, 1.02), rot=(90, 0, 0), mat=k('brass', 'metal'), seg=12)); P.append(cyl('gg', .046, .056, at=(s * .072, -.103, 1.02), rot=(90, 0, 0), mat=k('#234a6a', 'gloss'), seg=12))
    ws = mesh('ws', [(-.36, .52, .5), (.36, .52, .5), (.26, .3, .86), (-.26, .3, .86), (-.42, .2, .52), (.42, .2, .52), (.34, .08, .8), (-.34, .08, .8)], [(0, 1, 2, 3), (4, 0, 3, 7), (1, 5, 6, 2)], mat=k('#9fc8e0', 'gloss')); P.append(ws)
    body = melt(P, 'body', dist=.7, samples=20, origin=(0, 0, 0))
    pr = [cyl('hub', .2, .08, at=(0, 2.8, 0), rot=(90, 0, 0), mat=k('steel', 'metal'), seg=20), lathe('spin', [(.2, 0), (.18, .12), (.12, .26), (.04, .35), (0, .37)], at=(0, 2.82, 0), rot=(-90, 0, 0), mat=k('red', 'gloss'), seg=24)]
    for a in range(3):
        b = wing('bl', [(.12, .06, .12, 0, .3), (.4, .09, .2, 0, .16), (.8, .08, .17, 0, .1), (1.12, .05, .1, 0, .08)], k('dark', 'satin')); t = wing('blt', [(1.12, .05, .1, 0, .08), (1.24, .03, .05, 0, .08)], k('yellow', 'satin')); b = join([b, t], 'blade'); apply(b); b.data.transform(Matrix.Translation((0, 2.84, 0)) @ Matrix.Rotation(math.radians(a * 120), 4, 'Y') @ Matrix.Rotation(math.radians(62), 4, 'X')); pr.append(b)
    prop = melt(pr, 'prop', dist=.2, samples=8, origin=(0, 2.84, 0))
    export('plane/craft.glb', [body, prop]); print('tris', [sum(len(p.vertices) - 2 for p in o.data.polygons) for o in (body, prop)])
    preview(OUT + 'craft.png', (-6.5, 8, 3.4), (0, .2, 0), (900, 520), 16); preview(OUT + 'craft2.png', (5, -9, 3), (0, 0, .1), (900, 520), 16)

def cockpit():
    fresh(); I = []; X = [lerp(-.66, .66, i / 24) for i in range(25)]
    def acr(name, prof, xs, m, crown=0, z0=0):  # profile (y, z) carried across; crown bends the ends towards the pilot
        o = RC.across(name, [(-y, z) for y, z in prof], xs, m, crown); o.data.transform(Matrix.Scale(-1, 4, (0, 1, 0))); RC.fixn(o); return o
    # padded glareshield, panel, metal edge
    I.append(acr('shield', [(1.02, -.225), (1.02, -.205), (.9, -.183), (.72, -.172), (.655, -.178), (.637, -.195), (.65, -.213), (.72, -.222), (.9, -.24)], X, k('#2b211c'), .07)); I.append(acr('pipe', [(.641, -.2), (.633, -.206), (.635, -.217), (.645, -.219)], X, k('tan'), .07))
    I.append(acr('panel', [(.72, -.21), (.7, -.215), (.672, -.47), (.7, -.7), (.76, -.7)], X, k('#8a2a1e', 'satin'), .05)); 
    fp = box('fpl', (.6, .012, .2), at=(0, .684, -.312), rot=(-6, 0, 0), mat=k('#24272e', 'satin'), bevel=.012); I.append(fp)
    for s in (-1, 1): I.append(box('spl', (.2, .012, .2), at=(s * .425, .676, -.312), rot=(-6, 0, s * -4), mat=k('#24272e', 'satin'), bevel=.012)); [I.append(cyl('scr', .006, .006, at=(s * (.425 + a * .085), .668 - .002, -.312 + b * .085), rot=(84, 0, 0), mat=k('steel', 'metal'), seg=8)) for a in (-1, 1) for b in (-1, 1)]
    # gauge rims (the faces and needles are added in the game)
    G = [(-.172, .076), (0, .082), (.172, .076), (-.425, .07), (.425, .07)]
    for x, r in G: I.append(torus('rim', r, .0085, at=(x, .673 if abs(x) < .3 else .667, -.31), rot=(84, 0, 0), mat=k('brass', 'metal'), seg=36, seg2=8)); I.append(cyl('well', r, .004, at=(x, .678 if abs(x) < .3 else .672, -.311), rot=(84, 0, 0), mat=k('black'), seg=36))
    for i in range(6): x = -.15 + i * .06; I.append(cyl('sw', .009, .012, at=(x, .668, -.425), rot=(84, 0, 0), mat=k('steel', 'metal'), seg=10)); I.append(tube('swt', [(x, .668, -.425), (x, .64, -.415 if i % 2 else -.435)], .0045, k('red' if i == 5 else 'steel', 'satin'), 6))
    # windscreen: posts, bow, top edge
    for s in (-1, 1):
        I.append(tube('post', [(s * .60, .92, -.2), (s * .565, .72, .08), (s * .49, .46, .36), (s * .43, .2, .47)], .02, k('cream', 'satin'), 10)); I.append(tube('rail', [(s * .74, .75, -.2), (s * .75, .3, -.185), (s * .74, -.3, -.18)], .035, k('leather'), 10)); I.append(box('side', (.03, 1.2, .5), at=(s * .77, .15, -.44), mat=k('red', 'gloss'), bevel=.01))
    I.append(tube('bow', [(-.43, .2, .47), (0, .17, .505), (.43, .2, .47)], .02, k('cream', 'satin'), 10)); 
    # compass on the shield
    I += [box('cb', (.085, .07, .02), at=(-.3, .74, -.165), mat=k('dark', 'satin'), bevel=.006), cyl('cst', .012, .03, at=(-.3, .74, -.145), mat=k('steel', 'metal'), seg=12), ball('cg', .036, at=(-.3, .74, -.108), mat=k('dark', 'gloss'), seg=20), torus('ct', .037, .005, at=(-.3, .74, -.108), rot=(90, 0, 0), mat=k('brass', 'metal'), seg=24, seg2=6)]
    # a small globe-shaped lamp and a photo of the dog tucked in the frame
    I += [box('ph', (.075, .004, .06), at=(.44, .655, -.2), rot=(-14, 0, -7), mat=k('white')), box('ph2', (.063, .004, .042), at=(.4405, .6515, -.197), rot=(-14, 0, -7), mat=k('#7ab8d8')), ball('dog', .014, at=(.442, .649, -.203), scale=(1, .2, 1.1), mat=k('#8a5a30'), seg=12)]
    # nose: cowling with a stripe, louvres
    UP = .062; n = loft('nose', [(1.0, .56, -.9, -.265, .9), (1.4, .54, -.9, -.275, .9), (2.0, .48, -.86, -.315, .95), (2.35, .38, -.78, -.37, 1), (2.42, .3, -.7, -.42, 1)], k('red', 'gloss'), 28); n.data.transform(Matrix.Translation((0, 0, UP))); I.append(n)
    st = mesh('stripe', [v for y, z in ((1.02, -.258), (1.4, -.2685), (1.7, -.284), (2.0, -.3075), (2.2, -.332), (2.33, -.36)) for v in ((-.1, y, z + UP - .0045), (0, y, z + UP), (.1, y, z + UP - .0045))], [f for j in range(5) for i in range(2) for f in ((j * 3 + i, j * 3 + i + 1, j * 3 + i + 4, j * 3 + i + 3),)], mat=k('cream', 'gloss')); I.append(st)
    for s in (-1, 1): [I.append(box('lv', (.02, .11, .008), at=(s * .3, 1.25 + i * .15, -.285 + UP - i * .012), rot=(0, s * 18, 0), mat=k('dark'), bevel=.002)) for i in range(4)]
    I.append(torus('cap', .03, .008, at=(.2, 1.9, -.315 + UP), mat=k('steel', 'metal'), seg=16, seg2=6)); I.append(cyl('capc', .03, .02, at=(.2, 1.9, -.317 + UP), mat=k('steel', 'metal'), seg=16, bevel=.004))
    body = melt(I, 'cabin', dist=.3, samples=24, origin=(0, 0, 0))
    # the yoke in its own axes (x right, z up, +y forward): column, hub, two horns with stitched grips, hands
    Y = [cyl('col', .016, .34, at=(0, .17, 0), rot=(90, 0, 0), mat=k('steel', 'metal'), seg=14), box('hub', (.12, .035, .07), mat=k('dark', 'satin'), bevel=.014), cyl('badge', .02, .006, at=(0, -.02, .0), rot=(90, 0, 0), mat=k('brass', 'metal'), seg=20)]
    for s in (-1, 1): Y.append(tube('horn', [(s * .05, 0, -.005), (s * .11, 0, -.022), (s * .16, 0, -.012), (s * .178, 0, .04), (s * .176, 0, .1), (s * .168, -.004, .128)], .0155, k('dark', 'satin'), 12)); Y.append(ball('hend', .018, at=(s * .167, -.004, .131), mat=k('tan'), seg=14)); Y.append(cyl('ring', .0175, .006, at=(s * .1775, 0, .034), rot=(0, 0, 0), mat=k('brass', 'metal'), seg=16))
    yoke = melt(Y, 'yoke', dist=.1, samples=16, origin=(0, 0, 0))
    H = []
    mm = dict(glove=k('#c98f52'), glove2=k('#7a4526')); sl = []
    for s in (-1, 1):
        h = RC.hand(s, mm); h.data.transform(Matrix.Translation((0, 0, .072)) @ Matrix.Rotation(math.radians(90), 4, 'X')); H.append(h)     # rim axes: y up the grip, z towards the pilot
    hands = melt(H, 'hands', dist=.06, samples=16, origin=(0, 0, 0))
    arm = melt([lathe('sleeve', [(.027, -.02), (.036, 0), (.04, .02), (.043, .1), (.05, .2), (.056, .30), (.058, .42)], mat=k('#4a2c1a', 'satin'), seg=20), lathe('fur', [(.036, -.012), (.046, -.002), (.047, .018), (.04, .03)], mat=k('cream'), seg=18)], 'arm', dist=.1, samples=10, origin=(0, 0, 0))
    lev = melt([box('slot', (.02, .006, .1), at=(0, 0, 0), mat=k('black')), tube('rod', [(0, 0, 0), (0, -.05, 0)], .006, k('steel', 'metal'), 8), ball('knob', .02, at=(0, -.06, 0), mat=k('red', 'gloss'), seg=18)], 'lever', dist=.05, samples=8, origin=(0, 0, 0))
    # the charm: a wooden toy plane on a string (pivot at the top)
    ch = melt([tube('string', [(0, 0, 0), (0, 0, -.1)], .0012, k('white'), 6), loft('tb', [(.045, .006, -.122, -.108, 1), (.02, .01, -.127, -.105, 1), (-.045, .004, -.118, -.108, 1)], k('tan'), 10), box('tw', (.09, .018, .004), at=(0, .012, -.113), mat=k('red', 'satin'), bevel=.0015), box('tt', (.03, .01, .003), at=(0, -.04, -.111), mat=k('red', 'satin')), box('tf', (.003, .012, .016), at=(0, -.041, -.103), mat=k('red', 'satin'))], 'charm', dist=.03, samples=8, origin=(0, 0, 0))
    objs = [body, yoke, hands, arm, lev, ch]
    arm.hide_render = lev.hide_render = ch.hide_render = True
    for o in (yoke, hands): o.location = (0, .5, -.35)
    preview(OUT + 'pit.png', (0, 0, 0), (0, 1, -.09), (960, 540), 20); preview(OUT + 'pit2.png', (-.5, -.2, .1), (.1, .6, -.3), (800, 450), 12)
    for o in (yoke, hands): o.location = (0, 0, 0)
    arm.hide_render = lev.hide_render = ch.hide_render = False
    export('plane/cockpit.glb', objs); print('tris', [sum(len(p.vertices) - 2 for p in o.data.polygons) for o in objs])

def props():
    fresh(); O = []; X = [0]
    def put(parts, name, w=0, dist=3): 
        for q in parts:
            for md in q.modifiers:
                if md.type == 'BEVEL': md.segments = 1; md.harden_normals = False
        o = melt(parts, name, dist=dist, samples=14, origin=(0, 0, 0)); O.append(o); return o
    def gable(w, d, h, z, m, over=.6): return extrude('roof', [(-w / 2 - over, 0), (w / 2 + over, 0), (w / 2 + over, .3), (0, h + .3), (-w / 2 - over, .3)], d + over * 2, at=(0, d / 2 + over, z), rot=(90, 0, 0), mat=m)
    win = lambda x, y, z, w, h, side=0: box('w', (.12, w, h) if side else (w, .12, h), at=(x, y, z), mat=k('#33506a', 'gloss'))
    # tower
    T = [lathe('shaft', [(4.4, 0), (3.6, 4), (3.1, 16), (3.4, 21), (5.6, 23)], mat=k('white'), seg=20), cyl('band', 3.55, 2.2, at=(0, 0, 12), r2=3.42, mat=k('red'), seg=20), cyl('cab', 5.4, 3.6, at=(0, 0, 25), r2=6.3, mat=k('#2c5570', 'gloss'), seg=10), cyl('roof', 7, .8, at=(0, 0, 27.2), mat=k('white'), bevel=.2, seg=10), cyl('deck', 6.6, .4, at=(0, 0, 23.1), mat=k('#c8ccd0'), seg=20), cyl('mast', .15, 8, at=(0, 0, 31), mat=k('red'), seg=6), ball('dome', 1.6, at=(2.5, 0, 28.4), mat=k('white'), seg=14), box('base', (18, 11, 5), at=(8, 0, 2.5), mat=k('#efe6d2')), box('br', (18.8, 11.8, .6), at=(8, 0, 5.2), mat=k('red'))]
    for a in range(10): t = (a + .5) / 10 * math.tau; T.append(box('mul', (.22, .22, 3.7), at=(math.cos(t) * 5.85, math.sin(t) * 5.85, 25), rot=(0, 9, math.degrees(t)), mat=k('white')))
    T += [win(5 + i * 3.4, -5.52, 2.8, 2.2, 2) for i in range(4)] + [win(5 + i * 3.4, 5.52, 2.8, 2.2, 2) for i in range(4)]; put(T, 'tower')
    # hangar: barrel roof, open doors
    n = 14; R = [(math.cos(math.pi * i / n) * 15, math.sin(math.pi * i / n) * 8.5 + 3) for i in range(n + 1)]; RI = [(x * .955, 3 + (z - 3) * .95) for x, z in reversed(R)]
    H = [extrude('shell', [(15, 0)] + R + [(-15, 0), (-14.3, 0)] + RI + [(14.3, 0)], 34, at=(0, 17, 0), rot=(90, 0, 0), mat=k('#b8c4c8', 'satin'))] + [extrude('rib', [(x * 1.02, 3 + (z - 3) * 1.03) for x, z in R] + RI, .5, at=(0, -16 + j * 5.4, 0), rot=(90, 0, 0), mat=k('red')) for j in range(7)] + [box('back', (29, .5, 11), at=(0, 16.5, 5.4), mat=k('#8a9aa0')), box('fl', (28, 33, .2), at=(0, 0, .12), mat=k('#6a6e74'))]
    for s in (-1, 1): H.append(box('door', (7.4, .4, 8), at=(s * 11.2, -17.2, 4), mat=k('#4f8fae', 'satin')))
    H.append(text('SKY', 'ISLAND AIR', 2.4, .3, at=(0, -17.5, 9.6), rot=(90, 0, 0), mat=k('white'), bevel=0)); put(H, 'hangar')
    # houses
    def house(name, w, d, h, wall, roof, extra=False):
        P = [box('b', (w, d, h), at=(0, 0, h / 2), mat=k(wall)), gable(w, d, w * .32, h, k(roof)), box('ch', (.9, .9, 2.6), at=(w * .22, d * .2, h + w * .26), mat=k('#b8a088')), box('dr', (1.3, .2, 2.3), at=(0, -d / 2 - .03, 1.15), mat=k('#4a7a8a'))]
        P += [extrude('gb', [(-w / 2, 0), (w / 2, 0), (0, w * .32)], d, at=(0, d / 2, h), rot=(90, 0, 0), mat=k(wall))]
        for s in (-1, 1): P += [win(s * w * .3, s2 * d / 2, h * .6, 1.3, 1.4) for s2 in (-1, 1)] + [win(s * w / 2, q * d * .27, h * .6, 1.3, 1.4, 1) for q in (-1, 1)]
        if extra: P += [box('wingb', (w * .7, d * .5, h * .62), at=(w * .75, d * .1, h * .31), mat=k(wall)), box('wr', (w * .8, d * .6, .4), at=(w * .76, d * .1, h * .64), rot=(0, 8, 0), mat=k(roof))]
        put(P, name)
    house('house1', 9, 11, 6, '#f7ecd6', '#c8502e'); house('house2', 8, 9, 7.5, '#f0c9a0', '#a8432a', True); house('house3', 10, 9, 5, '#dfe9ec', '#3f6f8a')
    # chapel
    P = [box('b', (9, 18, 8), at=(0, 0, 4), mat=k('white')), gable(9, 18, 5, 8, k('#c8502e')), extrude('gb', [(-4.5, 0), (4.5, 0), (0, 5)], 18, at=(0, 9, 8), rot=(90, 0, 0), mat=k('white')), box('tw', (5, 5, 17), at=(0, -10, 8.5), mat=k('white')), cyl('sp', 3.8, 8, at=(0, -10, 21), r2=0, mat=k('#3f6f8a'), seg=4, rot=(0, 0, 45))] + [win(s * 4.5, y, 4.6, 1.1, 3, 1) for s in (-1, 1) for y in (-4, 0, 4)] + [win(0, -12.5, 13, 1.4, 2.2)]; put(P, 'chapel')
    # lighthouse
    L = [cyl('r%d' % i, 4.2 - i * .42, 5, at=(0, 0, 2.5 + i * 5), r2=3.78 - i * .42, mat=k('red' if i % 2 else 'white'), seg=20) for i in range(5)] + [cyl('gal', 3.2, .5, at=(0, 0, 25.2), mat=k('dark'), seg=20), cyl('lan', 1.7, 3, at=(0, 0, 27), mat=k('#fff0b0', 'gloss'), seg=12), cyl('top', 2.4, 2, at=(0, 0, 29.4), r2=.2, mat=k('red'), seg=16), cyl('foot', 6.5, 2, at=(0, 0, .2), mat=k('#9a9088'), seg=16), box('cot', (7, 9, 4), at=(9, 2, 2), mat=k('white'))]; g = gable(7, 9, 2.4, 4, k('red')); g.location.x = 9; g.location.y += 2; L.append(g); put(L, 'lighthouse')
    # sailboat, ferry, pier
    hull = loft('hull', [(7, .1, .4, 1.9, 1), (4.5, 1.4, -.4, 1.7, .8), (0, 2.1, -.7, 1.5, .7), (-5, 1.7, -.4, 1.5, .7), (-6, 1.5, 0, 1.5, .7)], k('white', 'gloss'), 14, 0); put([hull, box('dk', (2.8, 7, .3), at=(0, -1, 1.5), mat=k('tan')), box('cab', (1.9, 3, 1), at=(0, .6, 2), mat=k('white')), cyl('mast', .12, 16, at=(0, 1.2, 9), mat=k('#d8d0c0'), seg=6), mesh('s1', [(0, 1.0, 3), (0, -5.4, 3), (0, 1.0, 16.4), (.7, -1.8, 7)], [(0, 1, 3), (1, 2, 3), (2, 0, 3)], mat=k('white')), mesh('s2', [(0, 1.5, 15), (0, 6.6, 2.4), (0, 1.6, 3), (.6, 3, 5.6)], [(0, 1, 3), (1, 2, 3), (2, 0, 3)], mat=k('red'))], 'boat')
    # hot-air balloon (white in part: tinted per copy in the game)
    pr = [(.9, 0), (2.4, 2.4), (5.2, 6), (6.9, 10), (6.6, 13.4), (4.4, 16.2), (1.6, 17.4), (0, 17.6)]; B = []
    V, F, n = [], [], 32
    for r, z in pr: V += [(math.cos(i / n * math.tau) * r * (1 + .02 * (i % 2)), math.sin(i / n * math.tau) * r * (1 + .02 * (i % 2)), z) for i in range(n)]
    for j in range(len(pr) - 1): F += [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for i in range(n)]
    e = mesh('env', V, F, mat=k('white')); q = e.modifiers.new('ss', 'SUBSURF'); q.levels = 1; apply(e); e.data.materials.append(k('#7a7a7a'))
    for p in e.data.polygons: a = math.atan2(p.center.y, p.center.x) / math.tau * 8 % 1; p.material_index = 1 if a < .5 else 0
    B = [e, box('bask', (1.9, 1.9, 1.5), at=(0, 0, -3.6), mat=k('leather'), bevel=.1)] + [tube('rp', [(a * .85, b * .85, -2.9), (a * .7, b * .7, .1)], .05, k('dark'), 4) for a in (-1, 1) for b in (-1, 1)]; put(B, 'balloon')
    # windsock pole and sock
    S = [cyl('pole', .12, 7, at=(0, 0, 3.5), mat=k('white'), seg=8)] + [cyl('s%d' % i, .62 - i * .08, .9, at=(.55 + i * .9, 0, 6.8 - i * .06), rot=(0, 90, 0), r2=.54 - i * .08, mat=k('#ff6a1a' if i % 2 == 0 else 'white'), seg=12) for i in range(5)]; put(S, 'sock')
    # suspension bridge: one tower, one 40 m deck piece (cables are drawn in the game)
    W = [box('leg', (5, 6, 118), at=(0, s * 13, 34), mat=k('#c8402a')) for s in (-1, 1)] + [box('x', (4, 26, 5), at=(0, 0, z), mat=k('#c8402a')) for z in (38, 66, 90)] + [box('cap', (7, 8, 3), at=(0, s * 13, 93), mat=k('#a83220')) for s in (-1, 1)] + [box('ped', (18, 42, 14), at=(0, 0, -20), mat=k('#b8b0a4'))]; put(W, 'btower', dist=12)
    D = [box('deck', (40, 22, 1.6), at=(0, 0, 0), mat=k('#4a4e56'))] + [box('rail', (40, .8, 2.4), at=(0, s * 11, .8), mat=k('#c8402a')) for s in (-1, 1)] + [box('rib', (1, 22, 2.4), at=(-15 + i * 10, 0, -1.6), mat=k('#a83220')) for i in range(4)] + [box('ln', (5, .5, .1), at=(-15 + i * 10, 0, .85), mat=k('white')) for i in range(4)]; put(D, 'bdeck', dist=6)
    export('plane/props.glb', O); x = 0
    for o in O: print(o.name, sum(len(p.vertices) - 2 for p in o.data.polygons)); o.location.x += x; x += max(o.dimensions.x, 14) + 5
    preview(OUT + 'props.png', (x * .5, -190, 60), (x * .5, 0, 14), (1800, 560), 12)
for n, f in (('craft', craft), ('cockpit', cockpit), ('props', props)):
    if n in A or not A: f()
