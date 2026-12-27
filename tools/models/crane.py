"""Sky Crane models: the tower crane kit, the building modules it lifts, and the blimp.  python3 tools/models/crane.py"""
import sys; sys.path.insert(0, 'tools'); from bl import *
import random
def rod(name, p, q, r, m, seg=6):
    p, q = Vector(p), Vector(q); d = q - p; o = cyl(name, r, d.length, at=tuple((p + q) / 2), mat=m, seg=seg); o.rotation_euler = d.to_track_quat('Z', 'Y').to_euler(); return o
def bar(name, p, q, w, h, m, bevel=0.02):
    p, q = Vector(p), Vector(q); d = q - p; o = box(name, (w, h, d.length), at=tuple((p + q) / 2), mat=m, bevel=bevel); o.rotation_euler = d.to_track_quat('Z', 'Y').to_euler(); return o
def ibeam(name, p, q, w, h, m, t=.09):
    """an I-section between two points (horizontal or vertical)"""
    p, q = Vector(p), Vector(q); d = q - p; L = d.length; a = w / 2; b = h / 2; s = t / 2; T = t * 1.3
    o = extrude(name, [(-a, -b), (a, -b), (a, -b + T), (s, -b + T), (s, b - T), (a, b - T), (a, b), (-a, b), (-a, b - T), (-s, b - T), (-s, -b + T), (-a, -b + T)], L, mat=m)
    up = 'Y'; o.location = p; o.rotation_euler = d.to_track_quat('Z', up).to_euler(); return o
W = 10.0

def crane():
    reset(); Y = mat('paint', '#f6ae12', rough=.38, coat=.5); D = mat('dark', '#23262d', rough=.5, metal=.6); S = mat('steel', '#9aa3ae', rough=.32, metal=1); C = mat('concrete', '#a9a59b', rough=.9); G = mat('glass', '#8fd0e0', rough=.06, metal=.1, coat=1); R = mat('red', '#d63a22', rough=.4, coat=.4); L = mat('lamp', '#fff0c8', emit=4)
    # mast section 2.2 x 2.2 x 6
    o = []; a = 1.0
    for x in (-a, a):
        for y in (-a, a): o.append(box('m', (.2, .2, 6), at=(x, y, 3), mat=Y, bevel=.02))
    for k in range(4):
        z = k * 1.5
        for i, (p, q) in enumerate((((-a, -a), (a, -a)), ((a, -a), (a, a)), ((a, a), (-a, a)), ((-a, a), (-a, -a)))):
            A, B = (p, q) if (k + i) % 2 else (q, p); o.append(rod('m', (*A, z), (*B, z + 1.5), .055, Y)); o.append(rod('m', (*p, z), (*q, z), .05, Y))
    for z in range(12): o.append(rod('m', (-.25, .72, z * .5 + .2), (.25, .72, z * .5 + .2), .02, S, 5))
    for x in (-.25, .25): o.append(rod('m', (x, .72, 0), (x, .72, 6), .025, S, 5))
    for x in (-a, a):
        for y in (-a, a): o.append(box('m', (.34, .34, .16), at=(x, y, .08), mat=D, bevel=.02))
    mast = join(o, 'mast')
    # slewing head: turntable, cab, jib along -y (forward), counter-jib along +y, cat head
    o = [cyl('h', 1.5, .5, at=(0, 0, .25), mat=D, bevel=.06, seg=36), cyl('h', 1.3, .5, at=(0, 0, .75), mat=Y, bevel=.05, seg=36), box('h', (2.2, 2.4, 1.5), at=(0, 0, 1.7), mat=Y, bevel=.12)]
    for i in range(24): t = i / 24 * math.tau; o.append(box('h', (.12, .16, .3), at=(1.52 * math.cos(t), 1.52 * math.sin(t), .25), rot=(0, 0, math.degrees(t)), mat=S))
    # cat head (tower top)
    T = (0, .3, 9.2)
    for x in (-.9, .9):
        for y in (-.9, 1.1): o.append(rod('h', (x, y, 2.4), T, .11, Y, 8))
    for k in range(1, 5):
        f = k / 5; z = 2.4 + f * 6.8; w = .9 * (1 - f)
        for p, q in (((-w, -.9 + 1.2 * f), (w, -.9 + 1.2 * f)), ((w, -.9 + 1.2 * f), (w, 1.1 - .8 * f)), ((w, 1.1 - .8 * f), (-w, 1.1 - .8 * f)), ((-w, 1.1 - .8 * f), (-w, -.9 + 1.2 * f))): o.append(rod('h', (*p, z), (*q, z), .05, Y))
    o += [cyl('h', .3, .5, at=T, rot=(0, 90, 0), mat=D, seg=20, bevel=.04), ball('lamp', .16, at=(0, .3, 9.7), mat=R, seg=12)]
    # jib: triangular truss, apex up, 34 m
    n = 17; bay = 2.0; y0 = -1.2; zb, zt = 1.5, 2.9; w = .75
    for x in (-w, w): o.append(bar('h', (x, y0, zb), (x, y0 - n * bay, zb), .16, .16, Y))
    o.append(rod('h', (0, y0, zt), (0, y0 - n * bay + 1, zt), .09, Y, 8))
    for k in range(n):
        y = y0 - k * bay
        for s in (-1, 1):
            o.append(rod('h', (s * w, y, zb), (0, y - 1, zt), .05, Y)); o.append(rod('h', (s * w, y - bay, zb), (0, y - 1, zt), .05, Y))
        o.append(rod('h', (-w, y, zb), (w, y, zb), .045, Y)); o.append(rod('h', (-w, y, zb), (w, y - bay, zb), .035, Y))
    o.append(box('h', (1.8, .2, .5), at=(0, y0 - n * bay, zb + .1), mat=R, bevel=.04))
    for y in (-13, -26): 
        for x in (-.12, .12): o.append(rod('h', (x, .3, 9.1), (x, y, zt), .035, D, 6))
    # counter-jib with weights, winch and railings
    o += [box('h', (1.9, 11, .22), at=(0, 6.6, 1.5), mat=Y, bevel=.03), box('h', (1.4, 1.6, 1.1), at=(0, 6.2, 2.15), mat=D, bevel=.08), cyl('h', .48, 1.5, at=(0, 4.4, 2.1), rot=(0, 90, 0), mat=S, bevel=.04, seg=24), box('h', (1.7, .16, .5), at=(0, 5.4, 2.2), mat=R, bevel=.03)]
    for i in range(4): o.append(box('h', (2.3, .62, 2.6), at=(0, 9.2 + i * .7, .9), mat=C, bevel=.06))
    for x in (-.12, .12): o.append(rod('h', (x, .3, 9.1), (x, 11.6, 1.7), .035, D, 6))
    for x in (-.95, .95):
        for i in range(8): o.append(rod('h', (x, 1.6 + i * 1.4, 1.6), (x, 1.6 + i * 1.4, 2.6), .025, Y, 5))
        o.append(rod('h', (x, 1.6, 2.6), (x, 11.4, 2.6), .025, Y, 5)); o.append(rod('h', (x, 1.6, 2.1), (x, 11.4, 2.1), .02, Y, 5))
    # cab at the side, hanging a little
    cx, cy, cz = 1.95, -1.6, .55
    o += [box('h', (1.5, 2.1, 1.9), at=(cx, cy, cz + .5), mat=Y, bevel=.16), box('h', (1.36, .08, 1.35), at=(cx, cy - 1.04, cz + .62), mat=G, bevel=.05), box('h', (.08, 1.6, 1.0), at=(cx + .74, cy - .1, cz + .82), mat=G, bevel=.05), box('h', (.08, 1.6, 1.0), at=(cx - .74, cy - .1, cz + .82), mat=G, bevel=.05), box('h', (1.7, 2.4, .12), at=(cx, cy - .1, cz + 1.52), mat=D, bevel=.05), box('h', (.9, .1, .16), at=(cx, cy - 1.28, cz + 1.5), mat=L, bevel=.02)]
    head = join(o, 'head')
    # trolley
    o = [box('t', (1.9, 1.5, .22), at=(0, 0, 1.12), mat=R, bevel=.05), box('t', (1.1, .9, .3), at=(0, 0, .95), mat=D, bevel=.05)]
    for x in (-.75, .75):
        for y in (-.5, .5): o.append(cyl('t', .2, .14, at=(x, y, 1.4), rot=(0, 90, 0), mat=S, seg=20, bevel=.02))
    trolley = join(o, 'trolley')
    # hook block: striped cheeks, sheaves, hook. Origin where the cables arrive
    o = [box('k', (.16, .9, 1.1), at=(x, 0, -.45), mat=Y, bevel=.07) for x in (-.32, .32)] + [cyl('k', .42, .1, at=(x, 0, -.3), rot=(0, 90, 0), mat=S, seg=28, bevel=.03) for x in (-.14, .14)] + [cyl('k', .12, .9, at=(0, 0, -.3), rot=(0, 90, 0), mat=D, seg=16), cyl('k', .2, .35, at=(0, 0, -1.1), mat=D, seg=20, bevel=.04)]
    for x in (-.41, .41):
        for i in (-1, 0, 1): o.append(box('k', (.02, .2, .12), at=(x, i * .26, -.62), rot=(35, 0, 0), mat=D))
    pts = [(-.02, -1.25), (0, -1.5)] + [(.28 * math.sin(t) * 1.0, -1.78 - .28 * math.cos(t) * -1) for t in [math.radians(v) for v in range(20, 250, 23)]]
    pts = [(0, -1.2), (0, -1.42)] + [(.27 * math.cos(math.radians(v)), -1.72 + .27 * math.sin(math.radians(v))) for v in range(80, -170, -25)]
    for i in range(len(pts) - 1): p, q = pts[i], pts[i + 1]; r = .085 * (1 - .5 * max(0, i - 6) / 5); o.append(rod('k', (0, p[0], p[1]), (0, q[0], q[1]), r, S, 10)); o.append(ball('k', r, at=(0, q[0], q[1]), mat=S, seg=10))
    hook = join(o, 'hook')
    ao([mast, head, trolley, hook], .7, dist=1.2); export('crane/crane.glb'); return [mast, head, trolley, hook]

def modules():
    reset(); P = mat('primer', '#c8482a', rough=.45, metal=.25); C = mat('concrete', '#c9c3b6', rough=.85); D = mat('dark', '#2b2f38', rough=.5, metal=.5); S = mat('steel', '#b9c1cb', rough=.3, metal=1); E = mat('ceil', '#e8e2d4', rough=.8); B = mat('bolt', '#e6d9b8', rough=.4, metal=.8); W1 = mat('wood', '#b98246', rough=.7); GR = mat('green', '#4f8f3a', rough=.95); GR2 = mat('green2', '#86b84a', rough=.95); Yl = mat('yellow', '#f6ae12', rough=.4); WA = mat('water', '#3fc0dc', rough=.04, coat=1); A = mat('alu', '#46515e', rough=.35, metal=.85); GL = mat('pane', '#7fc4d8', rough=.05, metal=.1); L = mat('lamp', '#ffd890', emit=5); GO = mat('gold', '#e8b04a', rough=.22, metal=1)
    h = W / 2 - .45
    # steel frame, two storeys, 7 m
    o = []
    for x in (-h, 0, h):
        for y in (-h, 0, h):
            if x == 0 and y == 0: continue
            o.append(ibeam('f', (x, y, 0), (x, y, 7), .42, .42, P, .07)); o.append(box('f', (.62, .62, .08), at=(x, y, .04), mat=D)); o.append(box('f', (.56, .56, .06), at=(x, y, 6.97), mat=D))
    for z in (3.3, 6.72):
        for s in (-h, h):
            o.append(ibeam('f', (-h, s, z), (h, s, z), .3, .44, P, .06)); o.append(ibeam('f', (s, -h, z), (s, h, z), .3, .44, P, .06))
        o.append(ibeam('f', (-h, 0, z), (h, 0, z), .26, .38, P, .06)); o.append(ibeam('f', (0, -h, z), (0, h, z), .26, .38, P, .06))
        for x in (-h, 0, h):
            for y in (-h, 0, h):
                if (x or y): o.append(box('f', (.5, .5, .5), at=(x, y, z), mat=D, bevel=.03))
    o.append(box('f', (W - .5, W - .5, .16), at=(0, 0, 3.6), mat=C, bevel=.03))
    for s in (-1, 1):
        o.append(rod('f', (-h, s * h, .3), (0, s * h, 3.1), .07, S)); o.append(rod('f', (h, s * h, .3), (0, s * h, 3.1), .07, S)); o.append(rod('f', (s * h, -h, 3.8), (s * h, 0, 6.5), .07, S)); o.append(rod('f', (s * h, h, 3.8), (s * h, 0, 6.5), .07, S))
    o.append(box('f', (2.6, 2.6, 7), at=(0, 0, 3.5), mat=C, bevel=.05))
    frame = join(o, 'frame')
    # glass sleeve: mullions + panes (panes are one box so the game can draw rooms behind them)
    o = []; w = W / 2 + .12; H = 7
    for i in range(6):
        t = -w + i * 2 * w / 5
        for s in (-1, 1): o.append(box('g', (.12, .22, H), at=(t, s * w, H / 2), mat=A)); o.append(box('g', (.22, .12, H), at=(s * w, t, H / 2), mat=A))
    for z in (.12, 3.5, H - .12):
        for s in (-1, 1): o.append(box('g', (2 * w + .3, .26, .24), at=(0, s * w, z), mat=A, bevel=.03)); o.append(box('g', (.26, 2 * w + .3, .24), at=(s * w, 0, z), mat=A, bevel=.03))
    mull = join(o, 'mullions')
    q = w - .02; V = []; F = []
    for (ax, ay), (bx, by) in ((((-q, -q)), (q, -q)), ((q, -q), (q, q)), ((q, q), (-q, q)), ((-q, q), (-q, -q))): n = len(V); V += [(ax, ay, .1), (bx, by, .1), (bx, by, H - .1), (ax, ay, H - .1)]; F.append((n, n + 1, n + 2, n + 3))
    panes = mesh('panes', V, F, mat=GL, smooth=False)
    # deck A: concrete floor plate with a planted edge; deck B: pool terrace; C: plain site deck
    def deckbase(tag):
        o = [box(tag, (W + .9, W + .9, .5), at=(0, 0, .25), mat=C, bevel=.08), box(tag, (W + 1.1, W + 1.1, .16), at=(0, 0, .56), mat=E, bevel=.05)]
        for s in (-1, 1): o.append(box(tag, (W + 1.0, .1, .2), at=(0, s * (W / 2 + .5), .2), mat=D)); o.append(box(tag, (.1, W + 1.0, .2), at=(s * (W / 2 + .5), 0, .2), mat=D))
        return o
    plain = deckbase('dp')
    for i in range(9): plain.append(box('dp', (W - .4, .1, .1), at=(0, -W / 2 + .9 + i * 1.02, .68), mat=S))
    for x in (-h, 0, h):
        for y in (-h, 0, h):
            if (x or y): plain.append(box('dp', (.6, .6, .1), at=(x, y, .69), mat=Yl))
    deck = join(plain, 'deck')
    random.seed(4); gar = deckbase('dg'); e = W / 2 + .28
    for s in (-1, 1):
        gar.append(box('dg', (W + .9, .5, .42), at=(0, s * e, .8), mat=W1, bevel=.03)); gar.append(box('dg', (.5, W - .1, .42), at=(s * e, 0, .8), mat=W1, bevel=.03))
        for i in range(13):
            t = -W / 2 - .1 + i * (W + .2) / 12
            for x, y in ((t, s * e), (s * e, t)): r = random.uniform(.28, .5); b = ball('dg', r, at=(x, y, 1.05 + r * .35), scale=(1, 1, random.uniform(.7, 1.2)), mat=random.choice((GR, GR2)), seg=8); gar.append(b)
    garden = join(gar, 'garden')
    # crown: stepped top with fins, ring lights and a spire (14 m)
    o = [box('c', (W + .9, W + .9, .6), at=(0, 0, .3), mat=C, bevel=.08), box('c', (W - 1, W - 1, 2.6), at=(0, 0, 1.9), mat=A, bevel=.1), box('c', (W - .6, W - .6, .3), at=(0, 0, 3.3), mat=GO, bevel=.06), box('c', (W - 3.4, W - 3.4, 2.2), at=(0, 0, 4.5), mat=A, bevel=.1), box('c', (W - 3, W - 3, .26), at=(0, 0, 5.7), mat=GO, bevel=.06), cyl('c', 2.3, 1.6, at=(0, 0, 6.6), mat=A, seg=32, bevel=.1), torus('c', 2.3, .13, at=(0, 0, 7.4), mat=L), torus('c', W / 2 - .2, .01, at=(0, 0, .1), mat=L, seg=8, seg2=4), cyl('c', 1.4, 1.2, at=(0, 0, 7.9), mat=GO, seg=32, r2=.7, bevel=.05), cyl('c', .5, 5.5, at=(0, 0, 11), mat=S, seg=20, r2=.06), ball('c', .32, at=(0, 0, 13.8), mat=L, seg=16)]
    for i in range(7):
        t = -W / 2 + 1 + i * (W - 2) / 6
        for s in (-1, 1): o.append(box('c', (.14, .3, 2.7), at=(t, s * (W / 2 - .45), 1.95), mat=GO)); o.append(box('c', (.3, .14, 2.7), at=(s * (W / 2 - .45), t, 1.95), mat=GO))
    for s in (-1, 1): o.append(box('c', (W - 1.4, .06, .1), at=(0, s * (W / 2 - .28), .75), mat=L)); o.append(box('c', (.06, W - 1.4, .1), at=(s * (W / 2 - .28), 0, .75), mat=L))
    crown = join(o, 'crown')
    # spreader: slings are drawn by the game, this is the beam they hang from
    o = [bar('s', (-2.4, 0, 0), (2.4, 0, 0), .26, .34, Yl), box('s', (.5, .3, .5), at=(0, 0, .22), mat=D, bevel=.05)] + [box('s', (.2, .4, .44), at=(x, 0, 0), mat=D, bevel=.04) for x in (-2.3, 2.3)]
    spr = join(o, 'spreader')
    ao([frame, mull, deck, garden, crown, spr], .75, dist=1.6)
    export('crane/modules.glb'); return dict(frame=frame, mull=mull, panes=panes, deck=deck, garden=garden, crown=crown, spr=spr)

def sky_things():
    reset(); H = mat('hull', '#f4efe2', rough=.35, coat=.4); R = mat('stripe', '#e2503a', rough=.35, coat=.4); T = mat('teal', '#1f8f96', rough=.35, coat=.4); D = mat('dark', '#2a2e36', rough=.5, metal=.4); G = mat('glass', '#8fd0e0', rough=.06, coat=1); L = mat('lamp', '#ffe2a0', emit=5)
    prof = [(3.0 * math.sqrt(max(0, 1 - abs(u) ** 2.3)) * (1 - .12 * u), u * 9) for u in [-1 + i / 14 for i in range(29)]]; prof[0] = (0, -9); prof[-1] = (0, 9)
    hull = lathe('b', prof, rot=(90, 0, 0), mat=H, seg=40); o = [hull]
    for i in range(8): 
        a = i / 8 * math.tau
    band = lathe('b', [(r * 1.004, z) for r, z in prof if -2.6 < z < 2.6], rot=(90, 0, 0), mat=R, seg=40); nose = lathe('b', [(r * 1.004, z) for r, z in prof if z > 6.2], rot=(90, 0, 0), mat=T, seg=40); tail = lathe('b', [(r * 1.004, z) for r, z in prof if z < -7], rot=(90, 0, 0), mat=T, seg=40); o += [band, nose, tail]
    for a in (0, 90, 180, 270): f = extrude('b', [(0, 0), (2.6, .4), (2.6, 2.2), (0, 3.6)], .18, mat=R, bevel=.05); f.rotation_euler = Euler((math.radians(0), math.radians(a), 0)); f.location = Vector((1.2 * math.cos(math.radians(a)), 5.2, -1.2 * math.sin(math.radians(a)))); o.append(f)
    o += [box('b', (1.5, 4.2, 1.2), at=(0, -.6, -3.3), mat=D, bevel=.35), box('b', (1.54, 3.2, .5), at=(0, -.7, -3.15), mat=G, bevel=.1), box('b', (.5, .1, .14), at=(0, -2.72, -3.5), mat=L)]
    for s in (-1, 1): o += [cyl('b', .34, 1.0, at=(s * 1.35, .6, -3.2), rot=(90, 0, 0), mat=D, bevel=.08, seg=16), torus('b', .7, .05, at=(s * 1.35, 1.2, -3.2), rot=(90, 0, 0), mat=H, seg=24, seg2=8), rod('b', (s * .6, .6, -3.1), (s * 1.3, .6, -3.2), .08, D)]
    b = join(o, 'blimp'); ao([b], .5, dist=2); export('crane/blimp.glb')
    return b
if __name__ == '__main__':
    out = '/home/claude/qa/work/physics/'
    w = sys.argv[1:] or ['crane', 'mod', 'sky']
    if 'crane' in w:
        m = crane(); m[0].location = (-14, 0, 0); m[2].location = (6, -8, 0); m[3].location = (9, -8, 4); preview(out + 'c1.png', (17, -26, 14), (0, -6, 2.5), samples=16); preview(out + 'c2.png', (13, -14, 4.5), (7.5, -8, 2.5), (700, 500), samples=16)
    if 'mod' in w:
        m = modules(); m['mull'].location.x = m['panes'].location.x = 14; m['deck'].location = (-14, 0, 0); m['garden'].location = (-14, 0, 4); m['crown'].location = (28, 0, 0); m['spr'].location = (0, 0, 9); preview(out + 'c3.png', (22, -34, 20), (6, 0, 3.5), (1100, 620), samples=16)
    if 'sky' in w: sky_things(); preview(out + 'c4.png', (12, -16, 3), (0, 0, 0), (700, 450), samples=16)
